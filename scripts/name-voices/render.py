"""Render full actor turns against the local, synthetic cast. No network."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache
import gc
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import time
from types import SimpleNamespace

sys.dont_write_bytecode = True
os.environ['HF_HUB_OFFLINE'] = '1'
os.environ['HF_HUB_DISABLE_IMPLICIT_TOKEN'] = '1'
HERE = Path(__file__).resolve().parent
OUT = Path(os.environ.get('U7_VOICE_OUTPUT', HERE.parents[1] / 'build/name-voices')).resolve()
WORK = OUT / '.studio'
CATALOG = HERE.parents[1] / 'dist/first-person/name-packs/names.json'
PAUSE = WORK / 'pause-after-batch'


class PackError(RuntimeError):
    """A local pack failure that does not prevent other names rendering."""


def groups(tasks, batch):
    # The four longest turns otherwise run in tiny, expensive batches.
    # Group the long tail together, limiting the padded codec buffers.
    ordered = sorted(tasks, key=lambda r: (len(r['speech']), r['id']))
    short = [r for r in ordered if len(r['speech']) <= 135]
    long = ordered[len(short):]
    for pool, size in ((short, batch), (long, min(batch, 24))):
        for i in range(0, len(pool), size):
            yield pool[i:i + size]


def renderer(source):
    # The original mixing module creates directories at import time. Redirect
    # *all* working data first and use the original studio for read access only.
    studio = source / 'scripts/voice'
    sys.path.insert(0, str(studio))
    import casting
    staging = WORK / 'scripts/voice'
    staging.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(studio / 'roster.json', staging / 'roster.json')
    casting.HERE, casting.OUT = staging, WORK
    import mix_cast
    casting.HERE = studio
    import perform
    from predictor import install

    @lru_cache(maxsize=1)
    def load(kind):
        model = casting.model_for(kind)
        install(model)
        perform.trim_decode_batches(model.model.speech_tokenizer)
        perform.trim_decode_batches = lambda _: None
        return model

    perform.model_for = load
    perform.groups = groups
    return perform


def plan_for(template, name):
    tasks = []
    for original in template['takes']:
        if not re.fullmatch(r'\d+-\d+-\d+\.mp3', original['file']):
            raise ValueError('Invalid actor turn filename')
        row = dict(original, speech=original['speech'].replace('{avatar}', name))
        ref = row.get('reference') or template['cast'][str(row['actor'])]
        key = json.dumps([row, ref], sort_keys=True).encode()
        row['id'] = str(row['actor']) + '-' + hashlib.sha256(key).hexdigest()[:16]
        tasks.append(row)
    return dict(cast=template['cast'], takes=tasks)


def inspect_clip(path):
    import numpy as np
    import soundfile as sf
    if not path.is_file():
        return None
    data = path.read_bytes()
    # 48 kHz, 96 kbit/s, 24 ms MPEG Layer III frames plus the encoder tag.
    if not (1000 < len(data) < 500_000 and data[:3] == b'ID3' and (len(data)-45) % 288 == 0):
        raise ValueError('Unexpected MP3 framing: ' + path.name)
    samples, rate = sf.read(path, dtype='float32')
    if (rate != 48000 or samples.ndim != 1 or len(samples) < 4800 or
            not np.isfinite(samples).all() or np.std(samples) < .0005):
        raise ValueError('Invalid or silent audio: ' + path.name)
    return hashlib.sha256(data).hexdigest()


def quarantine(engine, name, row, reason):
    # Only the exact outputs of this unpublished take can be moved. A bad
    # lossless take would otherwise be reused on every attempt at mixing.
    clip = OUT / name / row['file']
    raw = engine.RAW / (row['id'] + '.flac')
    rejected = WORK / 'rejected' / name / str(time.time_ns())
    for path in (clip, clip.with_suffix('.part'), raw, raw.with_suffix('.part')):
        if path.is_file():
            rejected.mkdir(parents=True, exist_ok=True)
            path.rename(rejected / path.name)
    print('Rejected', name, row['file'], reason, flush=True)


def verify(plan, name, stamp, engine=None):
    target = OUT / name
    files = [target / row['file'] for row in plan['takes']]
    expected = set(files)
    if len(files) != len(expected) or set(target.glob('*.mp3')) - expected:
        raise PackError('Unexpected or duplicate actor turns for ' + name)
    if engine is None and not all(f.is_file() for f in files):
        return False

    def check(row, path):
        try:
            digest = inspect_clip(path)
            if digest is not None:
                return digest
            reason = 'Missing output'
        except (RuntimeError, ValueError) as error:
            reason = str(error)
        if engine is None:
            raise PackError(reason)
        quarantine(engine, name, row, reason)
        return None

    with ThreadPoolExecutor(max_workers=4) as workers:
        hashes = list(workers.map(check, plan['takes'], files))
    if None in hashes:
        return False
    size = sum(f.stat().st_size for f in files)
    stamp.parent.mkdir(parents=True, exist_ok=True)
    temp = stamp.with_suffix('.tmp')
    temp.write_text(json.dumps(dict(name=name, bytes=size, files={
        row['file']: [row['id'], digest] for row, digest in zip(plan['takes'], hashes)
    })), encoding='utf8')
    temp.replace(stamp)
    print('Ready', name, len(files), 'files', size, 'bytes', flush=True)
    return True


def render(engine, plan, name, batch, check_only):
    target = OUT / name
    stamp = OUT / '.ready' / (name + '.json')
    ids = {r['file']: r['id'] for r in plan['takes']}
    pending = WORK / (name + '.pending')
    if pending.exists() and json.loads(pending.read_text(encoding='utf8')) != ids:
        raise PackError('The plan has changed since the interrupted render for ' + name)
    if stamp.exists():
        saved = json.loads(stamp.read_text(encoding='utf8'))['files']
        if ids.keys() != saved.keys() or {p.name for p in target.glob('*.mp3')} - ids.keys():
            raise PackError('Unexpected set of actor turns for ' + name)
        missing = False
        for row in plan['takes']:
            clip = target / row['file']
            if not clip.is_file():
                missing = True
                continue
            digest = hashlib.sha256(clip.read_bytes()).hexdigest()
            if saved.get(row['file']) != [row['id'], digest]:
                raise PackError('Stale or damaged cached take: ' + str(clip))
        if missing:
            stamp.unlink()
        elif not check_only:
            print('Already verified', name, flush=True)
            return True
    if check_only:
        if not verify(plan, name, stamp):
            raise PackError('Incomplete pack: ' + name)
        return True
    if shutil.disk_usage(OUT).free < 1 << 30:
        raise RuntimeError('Less than 1 GiB free')
    if not pending.exists():
        temp = pending.with_suffix('.tmp')
        temp.write_text(json.dumps(ids), encoding='utf8')
        temp.replace(pending)
    target.mkdir(exist_ok=True)
    engine.DEST = target
    control = WORK / 'production.json'
    control.write_text(json.dumps(plan), encoding='utf8')
    print('Rendering', name, len(plan['takes']), 'actor turns', flush=True)
    for retry in range(3):
        engine.session(SimpleNamespace(narrator=False, only=None, actors=None, priority=9,
                                       retake=False, limit=None, preview=False, graph=False,
                                       batch=batch, seed=9461+retry*233, defer_publish=True))
        # Reclaim prompt tensors captured by the studio's recursive renderer.
        gc.collect()
        if PAUSE.exists():
            return False
        if verify(plan, name, stamp, engine):
            # Bound storage for campaigns with thousands of names.
            for row in plan['takes']:
                (engine.RAW / (row['id'] + '.flac')).unlink(missing_ok=True)
            pending.unlink()
            return True
    raise PackError('Unfinished actor turns after three attempts for ' + name)


def campaign(engine, template, names, args):
    failed = []
    for name in names:
        if not args.verify and PAUSE.exists():
            sys.exit('Paused before ' + name)
        try:
            if not render(engine, plan_for(template, name), name, args.batch, args.verify):
                sys.exit('Paused while rendering ' + name)
        except PackError as error:
            if not args.all:
                raise
            failed.append(name)
            print('FAILED', name, str(error), file=sys.stderr, flush=True)
    if failed:
        sys.exit('Packs requiring review: ' + ', '.join(failed))


def select(args, parser):
    catalog = json.loads(CATALOG.read_text(encoding='utf8'))
    data = (json.dumps(catalog, separators=(',', ':')) + '\n').encode('utf8')
    if (len(catalog) != 750 or len(set(catalog)) != 750 or 'Vivek' not in catalog or
            hashlib.sha256(data).hexdigest() !=
            '342115c1b90acea8e05995671bab2045afa663b32dc8eba52288eb13a2a18bed'):
        parser.error('unexpected name list')
    if args.all:
        if args.names or not 1 <= args.start <= len(catalog) or args.count is not None and args.count < 1:
            parser.error('use --all with an optional one-based --start and positive --count')
        names = catalog[args.start - 1:][:args.count]
    else:
        if args.count is not None or args.start != 1 or not args.names:
            parser.error('supply catalog names, or --all [--start N] [--count N]')
        names = args.names
    for name in names:
        if (not re.fullmatch(r"[A-Za-z]+(?:[ '-][A-Za-z]+)*", name) or
                name not in catalog or len(name) > 16 or Path(name).is_reserved()):
            parser.error('expected an exact name from the catalog')
    return names


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--studio', type=Path, required=True, help='Trusted local studio project root')
    parser.add_argument('--batch', type=int, default=56)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--check', action='store_true', help='check studio inputs without rendering')
    mode.add_argument('--verify', action='store_true', help='decode and check existing packs only')
    parser.add_argument('--all', action='store_true', help='render in catalog order')
    parser.add_argument('--start', type=int, default=1, help='first catalog rank (inclusive)')
    parser.add_argument('--count', type=int, help='limit number of names')
    parser.add_argument('names', nargs='*')
    args = parser.parse_args()
    if not 1 <= args.batch <= 56:
        parser.error('batch size must be between 1 and 56')
    names = select(args, parser)
    source = args.studio.resolve()
    template = json.loads(subprocess.check_output(['node', HERE / 'plan.mjs', source]))
    print(len(template['cast']), 'speakers,', len(template['takes']), 'actor turns', flush=True)
    for actor in template['cast'].values():
        if not (source / 'scripts/voice' / actor['file']).is_file():
            raise FileNotFoundError('Missing cast reference')
    if args.check:
        return
    WORK.mkdir(exist_ok=True, parents=True)
    # Only one writer can own the temporary render plan and lossless takes.
    with (WORK / 'worker.lock').open('a+b') as lock:
        lock.seek(0)
        if os.name == 'nt':
            import msvcrt
            msvcrt.locking(lock.fileno(), msvcrt.LK_NBLCK, 1)
        else:
            import fcntl
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        engine = None if args.verify else renderer(source)
        campaign(engine, template, names, args)


if __name__ == '__main__':
    main()
