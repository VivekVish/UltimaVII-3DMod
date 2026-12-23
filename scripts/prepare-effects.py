"""Prepare the pinned, prerecorded Black Gate sound effects from Exult."""
import hashlib
import io
import json
from pathlib import Path
import struct
import urllib.request
import wave
import zipfile

ROOT = Path(__file__).resolve().parent.parent
DOWNLOADS = ROOT / 'build/audio-downloads'
OUTPUT = ROOT / 'build/audio'
PACK = {
    'name': 'sqsfxbg.zip',
    'url': 'https://downloads.sourceforge.net/project/exult/BG-data/Sound%20Packs/sqsfxbg.zip',
    'sha256': 'e6a97cbf9240370af85314787878e42afc5f849f56080cb90009feae36b1a06a',
    'credit': 'Simon Quinn — original Roland MT-32 sound effect recordings, version 1.1',
    'readme': 'readme_roland.txt',
}
FILE = 'sqsfxbg.flx'
FILE_SHA256 = '0b920e4b48b932a54615fed0db5fdd772c114a33b86e3e71d7f0bebd9f0b446b'


def sha256(data):
    return hashlib.sha256(data).hexdigest()


def effects_info(data):
    if len(data) < 128 or struct.unpack_from('<I', data, 80)[0] != 0xffff1a00:
        raise ValueError('Expected a FLEX sound archive')
    count = struct.unpack_from('<I', data, 84)[0]
    if count != 117 or 128 + count * 8 > len(data):
        raise ValueError('Expected all 117 Black Gate effects')
    effects = []
    for index in range(count):
        offset, size = struct.unpack_from('<II', data, 128 + index * 8)
        if offset < 128 + count * 8 or not size or offset + size > len(data):
            raise ValueError(f'Incomplete effect {index}')
        payload = data[offset:offset + size]
        if payload[:4] != b'RIFF' or struct.unpack_from('<I', payload, 4)[0] != size - 8:
            raise ValueError(f'Invalid WAV size for effect {index}')
        with wave.open(io.BytesIO(payload)) as recording:
            channels = recording.getnchannels()
            bits = recording.getsampwidth() * 8
            rate = recording.getframerate()
            frames = recording.getnframes()
            if (channels, bits, rate) != (1, 16, 22050) or not frames:
                raise ValueError(f'Unexpected recording format for effect {index}')
            if len(recording.readframes(frames)) != frames * channels * bits // 8:
                raise ValueError(f'Truncated recording for effect {index}')
        effects.append({
            'id': index, 'bytes': size, 'sha256': sha256(payload),
            'channels': channels, 'bits': bits, 'sampleRate': rate,
            'frames': frames, 'durationSeconds': round(frames / rate, 3),
        })
    return effects


def main():
    DOWNLOADS.mkdir(parents=True, exist_ok=True)
    OUTPUT.mkdir(parents=True, exist_ok=True)
    archive = DOWNLOADS / PACK['name']
    if not archive.exists():
        print('Downloading ' + PACK['url'], flush=True)
        temporary = archive.with_suffix('.download')
        urllib.request.urlretrieve(PACK['url'], temporary)
        if sha256(temporary.read_bytes()) != PACK['sha256']:
            raise ValueError('Unexpected effects download. Obtain sqsfxbg.zip from '
                             'https://exult.info/download.html and place it in ' + str(DOWNLOADS))
        temporary.replace(archive)
    if sha256(archive.read_bytes()) != PACK['sha256']:
        raise ValueError('Effects archive checksum mismatch: ' + str(archive))
    with zipfile.ZipFile(archive) as source:
        data = source.read(FILE)
        readme = source.read(PACK['readme'])
    if sha256(data) != FILE_SHA256:
        raise ValueError('Effects FLEX checksum mismatch')
    effects = effects_info(data)
    (OUTPUT / FILE).write_bytes(data)
    (OUTPUT / PACK['readme']).write_bytes(readme)
    manifest = {
        'version': 1, 'sourcePage': 'https://exult.info/download.html',
        'pack': PACK, 'file': FILE, 'bytes': len(data), 'sha256': FILE_SHA256,
        'effects': effects,
    }
    (OUTPUT / 'manifest.json').write_text(json.dumps(manifest, indent=2) + '\n', encoding='utf-8')
    print(f'Prepared {len(effects)} recorded Black Gate sound effects; '
          f'{len(data) / 1024 / 1024:.1f} MiB', flush=True)


if __name__ == '__main__':
    main()
