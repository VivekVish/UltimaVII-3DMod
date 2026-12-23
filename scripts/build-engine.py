#!/usr/bin/env python3
"""Standalone Exult v1.12.1 -> Emscripten build. No autotools/native compiler.
Generated resources and headers live below --build; the source checkout stays clean.
"""
from __future__ import annotations
import argparse, concurrent.futures, hashlib, json, os, re, shutil, struct, subprocess, sys, zlib
from pathlib import Path

INCLUDES = ['', 'headers', 'audio', 'audio/midi_drivers', 'conf', 'data', 'files', 'files/zip', 'gamemgr', 'gumps', 'imagewin', 'objs', 'pathfinder', 'server', 'shapes', 'shapes/shapeinf', 'tools', 'usecode']
RESOURCE_MANIFESTS = ['bg/bg_paperdol.in', 'bg/bg_mr_faces.in', 'bg/introsfx_mt.in', 'bg/introsfx_sb.in', 'flx.in', 'bg/flx.in', 'si/flx.in']


def put(path: Path, value: bytes | str):
    blob = value.encode('utf-8') if isinstance(value, str) else value
    path.parent.mkdir(parents=True, exist_ok=True)
    if not path.exists() or path.read_bytes() != blob:
        path.write_bytes(blob)


def make_variables(path: Path):
    content = re.sub(r'\\\r?\n', ' ', path.read_text())
    variables = dict(re.findall(r'^([A-Z_]+)\s*:?=\s*(.*?)\s*$', content, re.M))
    def expand(name):
        return re.sub(r'\$\((\w+)\)', lambda match: expand(match[1]), variables.get(name, ''))
    return expand


def collect_sources(source: Path):
    expand = make_variables(source / 'Makefile.common')
    objects = expand('OBJS').split()
    objects.extend(['server/objserial.o', 'server/servemsg.o', 'server/server.o', 'server/servewin32.o'])
    result = []
    for obj in dict.fromkeys(objects):
        if not obj.endswith('.o'):
            raise ValueError(f'Unparsed source token: {obj}')
        stem = obj[:-2]
        found = [source / (stem + ext) for ext in ['.cc', '.cpp', '.c'] if (source / (stem + ext)).exists()]
        if not found:
            raise ValueError(f'Cannot locate source for {obj}')
        result.append(found[0])
    return result


def config_header(source: Path, output: Path):
    # POSIX libc provided by Emscripten. Optional platform MIDI/STUDIO libraries omitted.
    names = '''HAVE_ATEXIT HAVE_CXX17 HAVE_DIRENT_H HAVE_DLFCN_H HAVE_DUP2 HAVE_GETADDRINFO HAVE_GETCWD
    HAVE_INT8_T HAVE_INT16_T HAVE_INT32_T HAVE_INT64_T HAVE_INTPTR_T HAVE_UINT8_T HAVE_UINT16_T
    HAVE_UINT32_T HAVE_UINT64_T HAVE_UINTPTR_T HAVE_INTTYPES_H HAVE_ISASCII HAVE_LIMITS_H
    HAVE_MEMCHR HAVE_MEMMOVE HAVE_MEMORY_H HAVE_MEMSET HAVE_MKDIR HAVE_MKSTEMP HAVE_NETDB_H
    HAVE_POW HAVE_SDL_H HAVE_SELECT HAVE_SIGNAL_H HAVE_SNPRINTF HAVE_SOCKET HAVE_SSTREAM
    HAVE_STDINT_H HAVE_STDLIB_H HAVE_STRCASECMP HAVE_STRCHR HAVE_STRINGS_H HAVE_STRING_H
    HAVE_STRSTR HAVE_STRTOL HAVE_STRTOUL HAVE_SYS_SOCKET_H HAVE_SYS_STAT_H HAVE_SYS_TIME_H
    HAVE_SYS_TYPES_H HAVE_SYS_WAIT_H HAVE_UNISTD_H HAVE_GETOPT_H HAVE_GETOPT_LONG
    HAVE_ZIP_SUPPORT STDC_HEADERS TIME_WITH_SYS_TIME USE_FMOPL_MIDI ENABLE_MIDISFX'''.split()
    text = '#pragma once\n/* Emscripten wasm32 build configuration. */\n'
    text += '#define PACKAGE "exult"\n#define PACKAGE_NAME "Exult"\n#define PACKAGE_TARNAME "exult"\n'
    version = re.search(r'^VERSION\s*:?=\s*(.+)$', (source / 'Makefile.common').read_text(), re.M)[1].strip()
    text += f'#define VERSION "{version}"\n#define PACKAGE_VERSION "{version}"\n#define PACKAGE_STRING "Exult {version}"\n'
    text += '#define EXULT_DATADIR "/data"\n'
    text += ''.join(f'#define {name} 1\n' for name in names)
    text += '#define SIZEOF_VOIDP 4\n#define SIZEOF_INT 4\n#define SIZEOF_INTP 4\n#define SIZEOF_LONG 4\n#define SIZEOF_LONG_LONG 8\n#define SIZEOF_SHORT 2\n'
    put(output, text)


def pack_resources(source: Path, output: Path, headers: Path):
    original_data = source / 'data'
    generated = {}
    for manifest_name in RESOURCE_MANIFESTS:
        manifest = original_data / manifest_name
        lines = [line.strip() for line in manifest.read_text().splitlines() if line.strip()]
        output_source = (manifest.parent / lines[0]).resolve()
        output_relative = output_source.relative_to(original_data.resolve())
        destination = output / output_relative
        entries = []
        index = 0
        for line in lines[1:]:
            numbered = re.match(r'^:(0x[0-9a-fA-F]+|[0-9]+):(.*)$', line)
            if numbered:
                index = int(numbered[1], 0) if numbered[1].startswith('0x') else int(numbered[1])
                line = numbered[2]
            while len(entries) <= index:
                entries.append(None)
            entries[index] = (manifest.parent / line).resolve()
            index += 1
        payloads = []
        for entry in entries:
            if entry is None or entry.name.endswith('NULL'):
                payloads.append(b'')
            else:
                resolved = generated.get(entry, entry)
                blob = resolved.read_bytes()
                if entry.suffix.lower() == '.txt':
                    blob = blob.replace(b'\r\n', b'\n')
                payloads.append(blob)
        archive = bytearray(128 + 8 * len(entries))
        archive[:13] = b'Exult Archive'
        struct.pack_into('<III', archive, 80, 0xffff1a00, len(entries), 0xcc)
        for number, blob in enumerate(payloads):
            struct.pack_into('<II', archive, 128 + 8 * number, len(archive), len(blob))
            archive.extend(blob)
        put(destination, bytes(archive))
        generated[output_source] = destination
        prefix = destination.name.replace('.', '_').upper()
        header = f'/* Generated from {manifest_name}; do not edit. */\n#ifndef {prefix}_INCLUDED\n#define {prefix}_INCLUDED\n'
        for number, (entry, blob) in enumerate(zip(entries, payloads)):
            if entry is not None and blob:
                name = entry.name.replace('.', '_').upper()
                header += f'#define {prefix}_{name} {number}\n'
        # Exult uses reflected CRC32 with initial state 0 and no final xor.
        crc = zlib.crc32(archive, 0xffffffff) ^ 0xffffffff
        header += f'#define {prefix}_CRC32 0x{crc:08x}U\n#endif\n'
        put(headers / (destination.name.replace('.', '_') + '.h'), header)
        put(headers / 'data' / output_relative.parent / (destination.name.replace('.', '_') + '.h'), header)
        print(f'Resource {output_relative.as_posix()}: {len(entries)} entries, {len(archive):,} bytes', flush=True)
    if (original_data / 'midisfx.flx').exists():
        put(output / 'midisfx.flx', (original_data / 'midisfx.flx').read_bytes())


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', type=Path, required=True)
    parser.add_argument('--build', type=Path, required=True)
    parser.add_argument('--emsdk', type=Path)
    parser.add_argument('--output', type=Path)
    parser.add_argument('--prepare-only', action='store_true')
    parser.add_argument('--compile-only', action='store_true')
    parser.add_argument('--jobs', type=int, default=min(8, os.cpu_count() or 4))
    parser.add_argument('--pre-js', type=Path)
    parser.add_argument('--extra-source', type=Path, action='append', default=[])
    parser.add_argument('--cflag', action='append', default=[])
    parser.add_argument('--ldflag', action='append', default=[])
    parser.add_argument('--preload', action='append', default=[])
    parser.add_argument('--opt', default='-O1')
    args = parser.parse_args()
    source, build = args.source.resolve(), args.build.resolve()
    build.mkdir(parents=True, exist_ok=True)
    headers = build / 'include'
    config_header(source, headers / 'config.h')
    pack_resources(source, build / 'data', headers)
    sources = collect_sources(source) + [item.resolve() for item in args.extra_source]
    put(build / 'sources.json', json.dumps([str(item) for item in sources], indent=2))
    print(f'{len(sources)} C/C++ sources', flush=True)
    if args.prepare_only:
        return
    if not args.emsdk:
        parser.error('--emsdk required unless --prepare-only')
    sdk = args.emsdk.resolve()
    compiler = sdk / 'upstream/emscripten/em++.py'
    environment = os.environ.copy()
    # Emscripten's Windows packaging entry points launch Python through a .bat
    # wrapper. Keep them on this same interpreter without relying on PATH or
    # an activated SDK shell (which may resolve the Windows Store alias).
    environment['EMSDK_PYTHON'] = sys.executable
    sdk_config = sdk / '.emscripten'
    if sdk_config.exists():
        environment['EM_CONFIG'] = str(sdk_config)
    flags = [args.opt, '-std=c++17', '-fexceptions', '-DHAVE_CONFIG_H', '-sUSE_SDL=2', '-sUSE_OGG=1', '-sUSE_VORBIS=1', '-sUSE_ZLIB=1', '-Wno-deprecated-declarations', '-Wno-unknown-warning-option']
    flags += ['-I' + str(headers)] + ['-I' + str(source / directory) for directory in INCLUDES]
    flags += args.cflag
    header_hash = hashlib.sha256()
    header_hash.update(str(compiler).encode())
    header_hash.update((sdk / 'upstream/emscripten/emscripten-version.txt').read_bytes())
    for header in sorted(source.rglob('*.h')) + sorted(headers.rglob('*.h')) + sorted((source.parent.parent / 'web').glob('*.h')):
        header_hash.update(header.read_bytes())
    fingerprint = hashlib.sha256(('\n'.join(flags) + header_hash.hexdigest()).encode()).hexdigest()
    previous = (build / 'compile-fingerprint').read_text() if (build / 'compile-fingerprint').exists() else ''
    objects = []
    def compile_one(src):
        try:
            rel = src.relative_to(source)
        except ValueError:
            rel = Path('extras') / src.name
        obj = (build / 'obj' / rel).with_suffix('.o')
        objects.append(obj)
        obj.parent.mkdir(parents=True, exist_ok=True)
        stamp = obj.with_suffix('.fingerprint')
        if stamp.exists() and stamp.read_text() == fingerprint and obj.exists() and obj.stat().st_mtime >= src.stat().st_mtime:
            return src, True, ''
        command = [sys.executable, str(compiler), *flags, '-c', str(src), '-o', str(obj)]
        result = subprocess.run(command, cwd=source, env=environment, capture_output=True, text=True, encoding='utf-8', errors='replace')
        log = result.stdout + result.stderr
        if log:
            put(obj.with_suffix('.log'), log)
        if result.returncode == 0:
            put(stamp, fingerprint)
        return src, result.returncode == 0, log
    # Build/download ports once before concurrent compilers share the Emscripten cache.
    first = compile_one(sources[0])
    if not first[1]:
        print(first[2], file=sys.stderr)
        raise SystemExit(1)
    print(f'[1/{len(sources)}] {first[0].name}', flush=True)
    failures = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=args.jobs) as pool:
        futures = [pool.submit(compile_one, item) for item in sources[1:]]
        for completed, future in enumerate(concurrent.futures.as_completed(futures), 2):
            src, success, log = future.result()
            print(f'[{completed}/{len(sources)}] {src.name}' + ('' if success else ' FAILED'), flush=True)
            if not success:
                failures.append((src, log))
    for src, log in failures:
        print(f'\nFAILURE: {src}\n{log}', file=sys.stderr)
    if failures:
        raise SystemExit(1)
    put(build / 'compile-fingerprint', fingerprint)
    if args.compile_only:
        return
    output = (args.output or build / 'exult.js').resolve()
    output.parent.mkdir(parents=True, exist_ok=True)
    # Response file avoids Windows command line length limits.
    put(build / 'objects.rsp', '\n'.join(json.dumps(str(obj).replace('\\', '/')) for obj in sorted(objects)))
    link = [sys.executable, str(compiler), '@' + str(build / 'objects.rsp'), args.opt, '-fexceptions', '-sDISABLE_EXCEPTION_CATCHING=0', '-sUSE_SDL=2', '-sUSE_OGG=1', '-sUSE_VORBIS=1', '-sUSE_ZLIB=1', '-sASYNCIFY=1', '-sASYNCIFY_STACK_SIZE=1048576', '-sSTACK_SIZE=2097152', '-sINITIAL_MEMORY=134217728', '-sALLOW_MEMORY_GROWTH=1', '-sASSERTIONS=1', '-sFORCE_FILESYSTEM=1', '-sEXPORTED_RUNTIME_METHODS=["FS","callMain","ccall","cwrap"]', '-sEXPORTED_FUNCTIONS=["_main"]', '-sENVIRONMENT=web', '-lidbfs.js', '--preload-file', str(build / 'data') + '@/data', '-o', str(output)]
    if args.pre_js:
        link += ['--pre-js', str(args.pre_js.resolve())]
    for mapping in args.preload:
        link += ['--preload-file', mapping]
    link += args.ldflag
    put(build / 'link-command.json', json.dumps(link, indent=2))
    print('Linking ' + str(output), flush=True)
    subprocess.run(link, cwd=source, env=environment, check=True)

if __name__ == '__main__':
    main()

