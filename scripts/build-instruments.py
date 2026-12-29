"""Build the 48 kHz instrument bank from pinned CC0 single-note recordings.

Developer tool only. The installed game never needs Python or a network.
The TSV lists the measured source pitch error (cents), trim length and
checksum of each recording. Order within a layer defines round robin order.
"""
import csv
import hashlib
import io
import json
import math
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import re
import struct
import time
from urllib.parse import quote
from urllib.request import urlopen

import numpy as np
import soundfile as sf
import soxr
from scipy import signal

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / 'build/instrument-samples'
OUTPUT = ROOT / 'dist/first-person/orchestra/players.bin'
SOURCES = {
    'vsco': 'sgossner/VSCO-2-CE/52ceb8232052f43e60090dbdccc6eff7d0252ac2',
    'vcsl': 'sgossner/VCSL/7f9e4b50cf48d03092cbcb8091c77bc67cd81409',
    'meta': 'facebookincubator/Meta-open-sound/a35af6ccc89efbb119778d41d12db03ecafb3889',
}
RATE = 48000
SUSTAINS = {'susNV', 'susvib', 'susVib', 'sus', 'Sustain', 'organ', 'strings',
            'cello', 'clarinet', 'recorder'}
PLUCKS = {'Pizz', 'pizz', 'pizzT', 'finger', 'pick', 'piano', 'harp', 'harpsichord'}
# Broad bell filters for the tone of individual microphone positions.
EQ = {'timp': (2000, 2.4), 'big': (88, -1.3), 'bell': (2500, -4), 'cb': (1100, -1.65),
      'tpt': (3000, -2.7), 'tbn': (1550, -2), 'horn': (800, -1.8)}


def read_source(row):
    sha = row['sha256']
    if not re.fullmatch('[a-f0-9]{64}', sha):
        raise ValueError('Bad sample hash')
    source = CACHE / sha
    if source.is_file():
        data = source.read_bytes()
    else:
        url = 'https://raw.githubusercontent.com/' + SOURCES[row['library']] + '/' + quote(row['file'])
        for attempt in range(3):
            try:
                with urlopen(url, timeout=40) as response:
                    data = response.read()
                break
            except OSError:
                if attempt == 2:
                    raise
                time.sleep(1 + attempt)
    if hashlib.sha256(data).hexdigest() != sha:
        raise ValueError('Unexpected instrument recording: ' + row['file'])
    if not source.exists():
        source.write_bytes(data)
    return io.BytesIO(data)


def equalize(samples, hz, db):
    a = 10 ** (db / 40)
    w = 2 * math.pi * hz / RATE
    alpha, k = math.sin(w) / 1.4, -2 * math.cos(w)
    return signal.lfilter([1 + alpha*a, k, 1 - alpha*a],
                          [1 + alpha/a, k, 1 - alpha/a], samples, axis=0)


def rms(samples, window):
    blocks = samples[:len(samples) // window * window].reshape(-1, window, 2)
    return np.sqrt(np.mean(blocks ** 2, axis=(1, 2)))


def prepare(row):
    name, root = row['instrument'], float(row['root'])
    sustain = name in SUSTAINS or name.endswith('-sus')
    samples, rate = sf.read(read_source(row), dtype='float32', always_2d=True)
    if samples.shape[1] == 1:
        samples = samples.repeat(2, axis=1)
    # Tune each recording before packing. Playback then needs only the root key.
    corrected_rate = rate * 2 ** (-float(row['cents']) / 1200)
    samples = soxr.resample(samples[:6*rate], corrected_rate, RATE, quality='VHQ')
    fundamental = 440 * 2 ** ((root - 69) / 12)
    cutoff = min(210, max(25, fundamental * (.49 if name in PLUCKS else .27)))
    highpass = signal.butter(2, cutoff, btype='highpass', fs=RATE, output='sos')
    samples = signal.sosfilt(highpass, samples, axis=0)
    if name in ('finger', 'pick'):
        lowpass = signal.butter(2, 8000 if name == 'pick' else 12000, fs=RATE, output='sos')
        samples = signal.sosfilt(lowpass, samples, axis=0)
    family = name.split('-')[0]
    if family in EQ:
        samples = equalize(samples, *EQ[family])

    # Remove mic lead-in, preserving a short attack on spiccato and brass notes.
    env = rms(samples, 96)
    top = np.percentile(env[:250], 95)
    start = np.argmax(env > .08 * top) - 2
    if name in ('cb', 'vc', 'vn'):
        start = max(start, np.argmax(env > .65 * top) - 18)
    elif name.endswith(('-sus', '-stac')):
        start = max(start, np.argmax(env > .45 * top) - (24 if sustain else 14))
    elif name in ('strings', 'cello', 'susVib'):
        start = max(start, np.argmax(env > .33 * np.percentile(env[:1400], 95)) - 55)
    elif name in SUSTAINS:
        # Some winds have audible breath well before the played tone.
        start = max(start, np.argmax(env > .37 * np.percentile(env[:600], 90)) - 17)
    first = max(0, start) * 96
    samples = samples[first:first + int(row['ms']) * RATE // 1000]
    if len(samples) < 2400 or not np.isfinite(samples).all():
        raise ValueError('Bad recording: ' + row['file'])

    # Calibrate musical level independently of storage peak and note duration.
    env = rms(samples, 96)
    window = env[:155 if sustain else 55]
    level = max(np.mean(window**2) ** .5, env.max() * (.32 if sustain else .25))
    if name in PLUCKS or name in SUSTAINS:
        body = rms(samples, 1200)
        level = max(np.quantile(body[:12 if name in PLUCKS else 50],
                                .75 if name in PLUCKS else .60), body.max() * .35)
    samples[:120] *= np.sin(np.linspace(0, np.pi / 2, 120))[:, None] ** 2
    fade = min(len(samples) // 5, 960 if sustain or len(samples) < 24000 else 5800)
    samples[-fade:] *= np.cos(np.linspace(0, np.pi / 2, fade))[:, None] ** 2
    if not level > 1e-7:
        raise ValueError('Silent instrument: ' + row['file'])
    scale = 32765 / abs(samples).max()
    pcm = np.rint(samples * scale).astype('<i2').tobytes()
    return name, root, int(row['layer']), 1 / (scale * level), pcm


def main():
    CACHE.mkdir(exist_ok=True, parents=True)
    with Path(__file__).with_name('instrument-samples.tsv').open(encoding='utf8') as f:
        rows = list(csv.DictReader(f, delimiter='\t'))
    positions, audio = [], bytearray()
    with ThreadPoolExecutor(max_workers=5) as pool:
        for name, key, layer, gain, pcm in pool.map(prepare, rows):
            entry = [key, layer, len(audio) // 4, len(pcm) // 4, round(float(gain), 11)]
            positions.append([name, *entry])
            # The battle and chamber arrangements share two sustained voices.
            if name in ('susNV', 'susVib'):
                positions.append(['air' if name == 'susNV' else 'arco', *entry])
            audio.extend(pcm)

    # u32 size, aligned UTF-8 index, then interleaved signed 16-bit stereo.
    header = json.dumps(positions, separators=(',', ':')).encode('utf8')
    header += b' ' * (-len(header) % 4)
    if len(audio) + len(header) + 4 > 96 * 1024 * 1024:
        raise ValueError('Bank exceeds distribution size limit')
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    temporary = OUTPUT.with_suffix('.tmp')
    with temporary.open('wb') as f:
        f.write(struct.pack('<I', len(header)))
        f.write(header)
        f.write(audio)
    temporary.replace(OUTPUT)
    print(f'Packed {len(rows)} samples into {OUTPUT.stat().st_size:,} bytes')


if __name__ == '__main__':
    main()
