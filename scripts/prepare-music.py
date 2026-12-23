"""Prepare pinned, prerecorded Black Gate music from Exult's public audio packs."""
import hashlib
import json
from pathlib import Path
import struct
import urllib.request
import zipfile

ROOT = Path(__file__).resolve().parent.parent
DOWNLOADS = ROOT / 'build/music-downloads'
OUTPUT = ROOT / 'build/music'
PACKS = [
    {
        'name': 'U7MusicOGG_1of2.zip',
        'url': 'https://downloads.sourceforge.net/project/exult/BG-data/Sound%20Packs/U7MusicOGG_1of2.zip',
        'sha256': 'ccf748b346345986b08355ae3bf21c72e3bfffe30ecf9f70fe10fdc8c573a503',
        'credit': 'Simon Quinn — original Roland MT-32 recordings',
        'readme': 'readme.txt',
    },
    {
        'name': 'JDHarding-UltimaVII.zip',
        'url': 'https://exult.info/snapshots/JDHarding-UltimaVII.zip',
        'sha256': '90d4d14d91dc63182e3aa2ffdf5db6e0b7a88c4a608f143d162024b9b104a9d4',
        'credit': 'JD Harding — Ultima VII soundtrack remixes',
        'readme': 'Readme.txt',
    },
]
# The game has no music at 50/51 or 60–63. Track 49 contains MIDI metadata
# with no note events. All audible BG main, intro, credits and ending cues are here.
EXPECTED = {f'{number:02d}bg.ogg' for number in [*range(49), *range(52, 60)]}
EXPECTED |= {'end01bg.ogg', 'end02bg.ogg', 'endcr01.ogg', 'endcr02.ogg', 'exult.ogg'}


def sha256(data):
    return hashlib.sha256(data).hexdigest()


def vorbis_info(data):
    if not data.startswith(b'OggS') or data[28:35] != b'\x01vorbis':
        raise ValueError('Expected an Ogg Vorbis identification header')
    channels, rate = data[39], struct.unpack_from('<I', data, 40)[0]
    cursor, last_sample = 0, 0
    while cursor < len(data):
        if data[cursor:cursor + 4] != b'OggS':
            raise ValueError('Malformed Ogg page')
        segments = data[cursor + 26]
        end = cursor + 27 + segments
        granule = struct.unpack_from('<Q', data, cursor + 6)[0]
        if granule != 0xffffffffffffffff:
            last_sample = max(last_sample, granule)
        cursor = end + sum(data[cursor + 27:end])
    if cursor != len(data) or channels not in (1, 2) or not rate or not last_sample:
        raise ValueError('Invalid or empty recording')
    return {'channels': channels, 'sampleRate': rate, 'durationSeconds': round(last_sample / rate, 3)}


def main():
    DOWNLOADS.mkdir(parents=True, exist_ok=True)
    OUTPUT.mkdir(parents=True, exist_ok=True)
    selected = {}
    for pack in PACKS:
        archive = DOWNLOADS / pack['name']
        if not archive.exists():
            print('Downloading ' + pack['url'], flush=True)
            temporary = archive.with_suffix('.download')
            urllib.request.urlretrieve(pack['url'], temporary)
            if sha256(temporary.read_bytes()) != pack['sha256']:
                raise ValueError('Download was not the expected music archive. Obtain ' +
                                 pack['name'] + ' from https://exult.info/download.html and place it in ' + str(DOWNLOADS))
            temporary.replace(archive)
        if sha256(archive.read_bytes()) != pack['sha256']:
            raise ValueError('Music archive checksum mismatch: ' + str(archive))
        with zipfile.ZipFile(archive) as source:
            (OUTPUT / (pack['name'] + '.readme.txt')).write_bytes(source.read(pack['readme']))
            for name in source.namelist():
                target = Path(name).name.lower()
                if target not in EXPECTED:
                    continue
                # Harding's optional, unfinished Ambiance folder is intentionally
                # omitted. Keep the original ambient weather/environment sounds.
                if pack['name'].startswith('JDHarding') and not name.startswith('BlackGate/'):
                    continue
                data = source.read(name)
                info = vorbis_info(data)
                selected[target] = (data, {
                    'file': target, 'bytes': len(data), 'sha256': sha256(data),
                    'pack': pack['name'], 'sourceEntry': name, **info,
                })
    missing = EXPECTED - selected.keys()
    if missing:
        raise ValueError('Missing recordings: ' + ', '.join(sorted(missing)))
    for name, (data, _) in selected.items():
        (OUTPUT / name).write_bytes(data)
    manifest = {
        'version': 1, 'sourcePage': 'https://exult.info/download.html',
        'packs': PACKS, 'tracks': [selected[name][1] for name in sorted(selected)],
    }
    (OUTPUT / 'manifest.json').write_text(json.dumps(manifest, indent=2) + '\n', encoding='utf-8')
    remixes = sum(item[1]['pack'].startswith('JDHarding') for item in selected.values())
    print(f'Prepared {len(selected)} recordings: {remixes} remixes, {len(selected) - remixes} original recordings; '
          f'{sum(len(item[0]) for item in selected.values()) / 1024 / 1024:.1f} MiB', flush=True)


if __name__ == '__main__':
    main()
