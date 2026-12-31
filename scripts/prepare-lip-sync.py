"""Bake the cast's mouth poses from the mod's MP3s. No game data or text required.

Developer tool only. Use Python 3.12 with torch 2.8, transformers 4.57.3,
soundfile 0.13.1 and soxr 1.0. Pass a local copy of the Charsiu English model
https://huggingface.co/charsiu/en_w2v2_fc_10ms/tree/e9bf8dd314313fc57f6e4d0b5425bde4bbeac80f
(config.json and pytorch_model.bin). Run from the mod root, for example
python scripts/prepare-lip-sync.py build/phones/model
"""
import argparse
import hashlib
import io
import itertools
from pathlib import Path
import sqlite3
import struct
from concurrent.futures import ThreadPoolExecutor

import numpy as np
import soundfile as sf
import soxr
import torch
from transformers import Wav2Vec2ForCTC


SOUNDS = Path('dist/first-person/sounds')
WEIGHTS = '6dc8a18422db7c22e951d5f72dc2afc267b942eb0b8459ac6dcc0cf412536de1'
# Output order of charsiu/tokenizer_en_cmu. Only the visible gesture and
# duration go in the game. Sounds made behind the lips can share a pose.
PHONES = ('SIL NG F M AE R UW N IY AW V UH OW AA ER HH Z K CH W EY ZH T EH '
          'Y AH B P TH DH AO G L JH OY SH D AY S IH UNK PAD').split()
POSES = ['SIL UNK PAD', 'M B P', 'F V', 'TH DH', 'T D N', 'L', 'K G NG',
         'S Z', 'CH SH JH ZH', 'R', 'W', 'UW', 'UH', 'OW', 'AO', 'AA',
         'AH', 'AE', 'EH', 'IY Y', 'IH', 'EY', 'AW', 'AY', 'OY', 'ER', 'HH']
POSE = {phone: i for i, group in enumerate(POSES) for phone in group.split()}


def recording(path):
    audio = path.read_bytes()
    return hashlib.sha256(audio).digest(), path, len(audio)


def decode(item):
    key, path, _ = item
    pcm, rate = sf.read(io.BytesIO(path.read_bytes()), dtype='float32')
    if pcm.ndim != 1:
        raise ValueError(f'Expected mono speech in {path}')
    audio = soxr.resample(pcm, rate, 16000)
    audio = (audio - audio.mean()) / np.sqrt(audio.var() + 1e-7)
    return key, audio


@torch.inference_mode()
def recognize(model_dir, pending, db):
    if hashlib.sha256((model_dir / 'pytorch_model.bin').read_bytes()).hexdigest() != WEIGHTS:
        raise ValueError('Expected the Charsiu English 10 ms frame classifier')
    device = 'cuda' if torch.cuda.is_available() else 'cpu'
    use_bf16 = device == 'cuda' and torch.cuda.is_bf16_supported()
    torch.set_num_threads(4)
    # This checkpoint has the standard wav2vec2 encoder and lm_head. Use
    # the frame scores directly, without CTC blank removal or text decoding.
    model, info = Wav2Vec2ForCTC.from_pretrained(
        model_dir, local_files_only=True, weights_only=True, output_loading_info=True)
    if info['missing_keys'] or info['unexpected_keys'] or model.config.vocab_size != len(PHONES):
        raise ValueError(f'Unexpected model layout: {info}')
    model.to(device).eval()
    # Group similar lengths to avoid padding short barks out to entire speeches.
    with ThreadPoolExecutor(6) as pool:
        for start in range(0, len(pending), 256):
            rows = list(pool.map(decode, pending[start:start+256]))
            rows.sort(key=lambda r: len(r[1]))
            while rows:
                count = max(1, min(32, 16000 * 48 // len(rows[-1][1])))
                batch, rows = rows[-count:], rows[:-count]
                ticks = [round(len(pcm) / 160) for _, pcm in batch]
                # 400-sample receptive field, 160-sample stride. Centre a
                # prediction on each 10 ms of gapless decoded speech.
                # Reuse convolution shapes to avoid fragmenting GPU memory.
                padded = (ticks[-1] + 7) // 8 * 8
                x = np.zeros((len(batch), padded * 160 + 240), dtype=np.float32)
                for i, (_, pcm) in enumerate(batch):
                    x[i, 120:120+len(pcm)] = pcm
                with torch.autocast('cuda', dtype=torch.bfloat16, enabled=use_bf16):
                    logits = model(torch.from_numpy(x).to(device)).logits.float()
                scores = torch.nn.functional.avg_pool1d(logits.transpose(1, 2), 3, 1, 1)
                phones = scores.argmax(dim=1).byte().cpu().numpy()
                for (key, _), n, seq in zip(batch, ticks, phones, strict=True):
                    if len(seq) < n or seq.max() >= len(PHONES):
                        raise ValueError('Invalid frame predictions')
                    db.execute('INSERT INTO frames VALUES (?,?)', (key, seq[:n].tobytes()))
            db.commit()
            if device == 'cuda':
                torch.cuda.empty_cache()
            done = min(start + 256, len(pending))
            print(f'{done}/{len(pending)} recordings processed on {device}', flush=True)


def gestures(frames):
    # Combine e.g. B followed by P before suppressing one-frame errors.
    # Even a brief lip closure between two vowels needs to be visible.
    shapes = (POSE[PHONES[k]] for k in frames)
    runs = [(pose, len(list(group))) for pose, group in itertools.groupby(shapes)]
    for i, (pose, n) in enumerate(runs):
        if n < 2 or n == 2 and pose not in (1, 2):
            prev = runs[i-1] if i else (0, 0)
            after = runs[i+1] if i+1 < len(runs) else (0, 0)
            runs[i] = (prev[0] if prev[1] > after[1] else after[0], n)
    data = bytearray()
    for pose, group in itertools.groupby(runs, key=lambda r: r[0]):
        ticks = sum(n for _, n in group)
        while ticks:
            duration = min(255, ticks)
            data.extend((pose, duration))
            ticks -= duration
    return data


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('model', type=Path)
    args = parser.parse_args()
    files = [p for folder in ('cast', 'petre', 'child-defense', 'deceit') for p in (SOUNDS / folder).glob('*.mp3')]
    if not files:
        raise ValueError('No recordings found')
    with ThreadPoolExecutor(8) as pool:
        by_hash = {row[0]: row for row in pool.map(recording, sorted(files))}
    Path('build').mkdir(exist_ok=True)
    with sqlite3.connect('build/phone-frames-v1.sqlite') as db:
        db.execute('CREATE TABLE IF NOT EXISTS frames (hash BLOB PRIMARY KEY, track BLOB)')
        cached = {row[0] for row in db.execute('SELECT hash FROM frames')}
        pending = [row for k, row in by_hash.items() if k not in cached]
        pending.sort(key=lambda row: row[2])
        if pending:
            recognize(args.model, pending, db)
        if len({k[:8] for k in by_hash}) != len(by_hash):
            raise ValueError('Duplicate recording identifier')
        data = bytearray(b'LIP1')
        for key in sorted(by_hash):
            frames, = db.execute('SELECT track FROM frames WHERE hash=?', (key,)).fetchone()
            track = gestures(frames)
            data.extend(struct.pack('<8sH', key[:8], len(track)))
            data.extend(track)
    (SOUNDS / 'lip-sync.bin').write_bytes(data)
    print(f'{len(by_hash)} unique tracks for {len(files)} recordings, {len(data)} bytes')


if __name__ == '__main__':
    main()
