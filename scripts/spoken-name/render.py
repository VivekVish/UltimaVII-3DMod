"""One optional local voice job. The launcher owns the job directory."""

import gc
import os
from pathlib import Path
import sys

from lines import plan

# Only the fixed public model is fetched. Disable implicit credentials and
# analytics before any Hugging Face imports, including transitive imports.
os.environ.update(HF_HUB_DISABLE_IMPLICIT_TOKEN='1', HF_HUB_DISABLE_TELEMETRY='1',
                  HF_HUB_DISABLE_PROGRESS_BARS='1', DO_NOT_TRACK='1',
                  TOKENIZERS_PARALLELISM='false')

CAST = Path(__file__).resolve().parents[2] / 'dist/first-person/sounds/cast'
MODEL = 'Qwen/Qwen3-TTS-12Hz-1.7B-Base'
REVISION = 'fd4b254389122332181a7c3db7f27e918eec64e3'
FILES = ['config.json', 'generation_config.json', 'merges.txt', 'model.safetensors',
         'preprocessor_config.json', 'tokenizer_config.json', 'vocab.json',
         'speech_tokenizer/config.json', 'speech_tokenizer/model.safetensors',
         'speech_tokenizer/preprocessor_config.json', 'speech_tokenizer/configuration.json']
RATE = 24000


def status(message):
    print('STATUS', message, flush=True)


def model_path():
    from huggingface_hub import snapshot_download
    from huggingface_hub.errors import LocalEntryNotFoundError

    for offline in (True, False):
        if not offline:
            status('Downloading voice model')
        try:
            folder = Path(snapshot_download(repo_id=MODEL, revision=REVISION, token=False,
                                            allow_patterns=FILES, local_files_only=offline))
        except LocalEntryNotFoundError:
            if offline:
                continue
            raise
        # A previously cancelled setup may have left a partial snapshot.
        if all((folder / file).is_file() for file in FILES):
            return folder
    raise RuntimeError('Voice model download incomplete.')


def device():
    import torch
    if torch.cuda.is_available() and torch.cuda.mem_get_info()[0] >= 6 * (1 << 30):
        dtype = torch.bfloat16 if torch.cuda.is_bf16_supported(including_emulation=False) else torch.float16
        return 'cuda:0', dtype
    # Leave cores available to play the game while the CPU synthesizes.
    torch.set_num_threads(max(1, min(6, (os.cpu_count() or 2) // 2)))
    return 'cpu', torch.float32


def load_model():
    target, dtype = device()
    folder = model_path()
    os.environ.update(HF_HUB_OFFLINE='1', TRANSFORMERS_OFFLINE='1')
    status('Loading voice model on ' + target.split(':')[0].upper())
    from qwen_tts import Qwen3TTSModel

    return Qwen3TTSModel.from_pretrained(str(folder), device_map=target, dtype=dtype,
                                        attn_implementation='sdpa', local_files_only=True,
                                        use_safetensors=True)


def clean(wave, letters, limit):
    """Reject failed takes before trimming long silences and matching dialogue levels."""
    import numpy as np
    wave = np.asarray(wave, dtype='float32')
    duration = wave.size / RATE
    if (wave.ndim != 1 or duration < max(.23, letters / 32 - .15)
            or duration > max(4, letters / 5 + 2.5) or duration >= (limit - 1) / 12.5
            or not np.isfinite(wave).all() or wave.std() < .001):
        return None
    frame = RATE // 100
    blocks = np.pad(wave, (0, -wave.size % frame)).reshape(-1, frame)
    rms = np.sqrt(np.mean(blocks ** 2, axis=1))
    live = np.flatnonzero(rms > max(.001, rms.max() * .012))
    if not len(live) or live[-1] - live[0] < 8:
        return None
    wave = wave[max(0, (live[0] - 7) * frame):(live[-1] + 15) * frame].copy()
    wave *= min(.85 / np.abs(wave).max(), .1 / np.sqrt(np.mean(wave ** 2)))
    fade = np.linspace(0, 1, frame)
    wave[:frame] *= fade
    wave[-frame:] *= fade[::-1]
    return wave


def render(model, tasks, output: Path, batch_size=6):
    import soundfile as sf
    import torch

    if batch_size < 1:
        raise ValueError('Invalid speech batch size.')
    prompts = {}
    completed = 0

    def prompt(row):
        file = row['reference']
        if file not in prompts:
            audio = sf.read(CAST / file, dtype='float32')
            prompts[file] = model.create_voice_clone_prompt(
                ref_audio=audio, ref_text=row['reference_text'], x_vector_only_mode=False)[0]
        return prompts[file]

    def batch(rows, attempt=0):
        nonlocal completed, batch_size
        phrases = [row['speech'] for row in rows]
        limit = min(450, max(60, int(max(map(len, phrases)) * 1.35 + 40)) + 36 * attempt)
        split = False
        try:
            waves, rate = model.generate_voice_clone(
                text=phrases, language=['English'] * len(rows),
                voice_clone_prompt=[prompt(row) for row in rows],
                non_streaming_mode=True, max_new_tokens=limit,
                temperature=.84 if not attempt else .76)
        except torch.cuda.OutOfMemoryError:
            if len(rows) == 1:
                raise
            # Reduce subsequent batches too, especially for GPUs with less VRAM.
            batch_size = min(batch_size, len(rows) // 2)
            split = True
        if split:
            # Leave the exception handler first so the failed tensors can be freed.
            gc.collect()
            torch.cuda.empty_cache()
            mid = len(rows) // 2
            batch(rows[:mid], attempt)
            batch(rows[mid:], attempt)
            return
        if rate != RATE or len(waves) != len(rows):
            raise RuntimeError('Unexpected voice model output.')
        retry = []
        for row, wave in zip(rows, waves):
            samples = clean(wave, len(row['speech']), limit)
            if samples is None:
                retry.append(row)
                continue
            path = output / row['file']
            sf.write(path, samples, RATE, subtype='PCM_16')
            completed += 1
            print('DONE', completed, flush=True)
        if retry:
            if attempt >= 2:
                raise RuntimeError('Voice quality check failed.')
            batch(retry, attempt + 1)

    status('Generating dialogue on CPU' if getattr(model, 'device', None) == torch.device('cpu')
           else 'Generating dialogue')
    ordered = sorted(tasks, key=lambda r: len(r['speech']))
    while ordered:
        group, ordered = ordered[:batch_size], ordered[batch_size:]
        batch(group)


def main():
    name = os.environ.pop('U7_SPOKEN_NAME')
    usecode = Path(os.environ.pop('U7_USECODE'))
    output = Path(os.environ.pop('U7_SPOKEN_OUTPUT'))
    tasks = plan(usecode, name)
    model = load_model()
    render(model, tasks, output)


if __name__ == '__main__':
    try:
        main()
    except Exception as error:
        # Third-party errors can include local paths, inputs or verbose diagnostics.
        print('Voice generation failed:', type(error).__name__, file=sys.stderr, flush=True)
        sys.exit(1)
