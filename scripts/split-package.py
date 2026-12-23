"""Export a portable 3D Exult engine without the player's Black Gate files."""
import argparse
import hashlib
import json
from pathlib import Path
import re


LIMIT = 98 * 1024 * 1024
STATIC = '/blackgate/static/'
GAME_FILES = set("""
adlib.adv adlibmus.dat adlibsfx.dat ammo.dat armor.dat endgame.dat endscore.xmi
endshape.flx equip.dat faces.vga fonts.vga gumps.vga initgame.dat introadm.dat
intropal.dat intrordm.dat introsnd.dat linkdep1 linkdep2 mainshp.flx monsters.dat
mt32mpu.adv mt32mus.dat mt32sfx.dat npcflag.dat occlude.dat palettes.flx pointers.shp
ready.dat sbdig.adv schedule.dat shapes.vga shpdims.dat sprites.vga text.flx tfa.dat
u7chunks u7intro.tim u7map u7speech.spc u7strax.drv u7voice.flx usecode weapons.dat
wgtvol.dat wihh.dat xform.tbl xmidi.ad xmidi.mt
""".split()) | {f'u7ifix{i:02x}' for i in range(144)}

# Be explicit about every file permitted to survive the split. In particular,
# no second data pack, save directory, manual, or renamed STATIC directory.
BASE_FILES = set("""
/audio/manifest.json /audio/readme_roland.txt /audio/sqsfxbg.flx
/data/bg/bg_mr_faces.vga /data/bg/bg_paperdol.vga /data/bg/introsfx_mt32.flx
/data/bg/introsfx_sb.flx /data/exult.flx /data/exult_bg.flx /data/exult_si.flx
/data/midisfx.flx /default.cfg /music/JDHarding-UltimaVII.zip.readme.txt
/music/U7MusicOGG_1of2.zip.readme.txt /music/end01bg.ogg /music/end02bg.ogg
/music/endcr01.ogg /music/endcr02.ogg /music/exult.ogg /music/manifest.json
""".split()) | {f'/music/{i:02d}bg.ogg' for i in range(60) if i not in (49, 50, 51)}


def digest(data):
    return hashlib.sha256(data).hexdigest()


def split(js, data):
    packages = re.findall(r'loadPackage\((\{"files":.*?\})\);', js)
    if len(packages) != 1:
        raise ValueError('Expected one Emscripten preload package')
    package = json.loads(packages[0])
    if package['remote_package_size'] != len(data):
        raise ValueError('Package length differs from exult.js')
    remaining = BASE_FILES | {STATIC + name for name in GAME_FILES}
    cursor = 0
    start = end = None
    rows = []
    for entry in package['files']:
        name, a, b = entry['filename'], entry['start'], entry['end']
        if name not in remaining:
            raise ValueError(f'Unexpected or duplicate package entry {name!r}')
        remaining.remove(name)
        if type(a) != int or type(b) != int or a != cursor or not a < b <= len(data):
            raise ValueError(f'Discontinuous or invalid range for {name!r}')
        cursor = b
        if name.startswith(STATIC):
            if start is None:
                start = a
            elif a != end:
                raise ValueError('Expected a single contiguous STATIC block')
            end = b
            rows.append(f'{name[len(STATIC):]}\t{b-a}\t{digest(data[a:b])}')
    if remaining or cursor != len(data):
        raise ValueError(f'Incomplete or padded package. Missing entries: {sorted(remaining)}')
    base = data[:start] + data[end:]
    header = f'{start}\t{len(data)}\t{digest(data)}'
    return base, ('\n'.join([header, *rows]) + '\n').encode('ascii')


def portable_js(js):
    names = re.findall(r"var PACKAGE_NAME = '([^\n]*?exult\.data)';", js)
    if len(names) != 1 or js.count('datafile_' + names[0]) != 2:
        raise ValueError('Unexpected Emscripten package dependency names')
    js = js.replace(names[0], 'exult.data')
    js = re.sub(r'(?m)^[ \t]*// (?:end )?include: (?:[A-Za-z]:[\\/]|/).*\.js\n', '', js)
    if re.search(r'(?i)(?:[A-Z]:[\\/]users[\\/]|/(?:home|Users)/(?!web_user))', js):
        raise ValueError('Unrecognized local path in JS')
    return js.encode('utf-8')


def number(buf, p):
    """Decode a WebAssembly unsigned LEB128 field or skip an i32 constant."""
    n = 0
    for shift in range(0, 35, 7):
        b = buf[p]
        p += 1
        n |= (b & 127) << shift
        if b < 128:
            return n, p
    raise ValueError('Invalid WebAssembly integer')


def portable_wasm(raw):
    # In older builds __FILE__ assertion strings include the checkout path.
    # Only inspect data segment payloads. Preserve every address and length,
    # including for suffixes shared by the compiler's string pool.
    if raw[:8] != b'\0asm\1\0\0\0':
        raise ValueError('Expected a WebAssembly 1 module')
    wasm = bytearray(raw)
    prefix = re.compile(
        rb'(?:^|(?<=\x00))(?:[A-Za-z]:[\\/]|/)[^\x00\r\n]*?'
        rb'(?=[\\/](?:engine[\\/]exult|web)[\\/][^\x00\r\n]+\.(?:h|hpp|c|cc|cpp)\x00)')
    i = 8
    while i < len(raw):
        section = raw[i]
        length, p = number(raw, i + 1)
        i = p + length
        if i > len(raw):
            raise ValueError('Truncated WebAssembly section')
        if section != 11:  # Data
            continue
        count, p = number(raw, p)
        for _ in range(count):
            flags, p = number(raw, p)
            if flags == 2:
                _, p = number(raw, p)  # explicit memory index
            if flags != 1:  # active segment, i32.const offset then end
                if flags not in (0, 2) or raw[p] != 0x41:
                    raise ValueError('Unexpected WebAssembly data segment')
                _, p = number(raw, p + 1)
                if raw[p] != 0x0b:
                    raise ValueError('Unexpected WebAssembly offset expression')
                p += 1
            size, p = number(raw, p)
            if p + size > i:
                raise ValueError('Truncated WebAssembly data segment')
            for match in prefix.finditer(raw[p:p+size]):
                a, b = match.span()
                wasm[p+a:p+b] = b'.' * (b-a)
            p += size
        if p != i:
            raise ValueError('Unparsed WebAssembly data')
    if re.search(rb'(?i)(?:[A-Z]:[\\/]users[\\/]|/(?:home|Users)/(?!web_user))', wasm):
        raise ValueError('Unrecognized local path in WASM')
    return wasm


def export(src, dest):
    if src.resolve() == dest.resolve():
        raise ValueError('Choose an output directory separate from the full engine')
    js = (src / 'exult.js').read_text(encoding='utf-8')
    base, tsv = split(js, (src / 'exult.data').read_bytes())
    files = {'exult.js': portable_js(js), 'exult.wasm': portable_wasm((src / 'exult.wasm').read_bytes()),
             'exult.base': base, 'static.tsv': tsv}
    for name, payload in files.items():
        if len(payload) > LIMIT:
            raise ValueError(f'{name} exceeds the 98 MiB export limit')
    dest.mkdir(parents=True, exist_ok=True)
    for file in dest.iterdir():
        if file.name not in files or not file.is_file() or file.is_symlink():
            raise ValueError(f'Unexpected output entry {file}. Use a clean export directory.')
    for name, payload in files.items():
        (dest / name).write_bytes(payload)
    print(f'Exported {len(base):,} bytes of engine resources. Excluded all {len(GAME_FILES)} STATIC files.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('destination', type=Path)
    args = parser.parse_args()
    export(args.source, args.destination)
