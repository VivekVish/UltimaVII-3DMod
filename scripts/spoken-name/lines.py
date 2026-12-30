"""Reconstruct a single player's spoken lines in memory from their own USECODE."""

import hashlib
import json
from pathlib import Path
import re


INDEX = Path(__file__).with_name('lines.json')


def _wording(text):
    # Drop emphasis markers but preserve genuine hyphens in names. Apply
    # pronunciation hints only to the script, never the player's chosen name.
    text = re.sub(r'(?<!\w)-([A-Za-z]+)-(?!\w)', r'\1', text.replace("`", "'"))
    text = re.sub(r',$', '.', text)
    text = re.sub(r'([.!?])(?=[A-Z])', r'\1 ', text)
    return re.sub(r'\b(Iolo|IOLO|Dupre|Minoc|Shamino)\b', lambda m: {
        'Iolo': 'Yo-lo', 'IOLO': 'Yo-lo', 'Dupre': 'Doo-pray',
        'Minoc': 'Minnock', 'Shamino': 'Sha-meeno',
    }[m[0]], text)


def plan(usecode: Path, name: str) -> list[dict]:
    """One task per uninterrupted actor turn, in narrator playback order."""
    name = re.sub(' +', ' ', name.strip())
    if (not re.fullmatch(r"[a-zA-Z0-9 '.-]{1,16}", name)
            or not re.search('[a-zA-Z0-9]', name) or name.lower() == 'avatar'):
        raise ValueError('Enter a custom Avatar name first.')
    index = json.loads(INDEX.read_text(encoding='utf-8'))
    data = Path(usecode).read_bytes()
    if hashlib.sha256(data).hexdigest() != index['usecode']:
        raise ValueError('The installed USECODE does not match this version of the mod.')

    def segment(span):
        start, size = span
        if start < 0 or size < 1 or start + size > len(data):
            raise ValueError('Invalid spoken name script offset.')
        return data[start:start + size].decode('ascii')

    refs = {}
    for face, (clip, phrase) in index['references'].items():
        if not re.fullmatch(r'[0-9]{1,3}-[0-9a-f]{16}\.mp3', clip) or clip.split('-')[0] != face:
            raise ValueError('Invalid cast recording in the spoken name index.')
        refs[face] = (clip, segment(phrase))

    tasks = []
    for key, runs in index['lines'].items():
        if not re.fullmatch(r'[0-9]{1,3}-[0-9]{1,16}', key):
            raise ValueError('Invalid spoken name line identifier.')
        ref, prompt = refs[key.split('-')[0]]
        for i, parts in enumerate(runs):
            # Some statements have two name slots. Others are interrupted by
            # a narrator, so only one of several turns contains the name.
            text = ''.join(segment(p) if p is not None else '{avatar}' for p in parts)
            speech = _wording(text).replace('{avatar}', name)
            tasks.append(dict(file=f'{key}-{i}.wav', speech=speech, reference=ref, reference_text=prompt))
    if len(refs) != 59 or len(index['lines']) != 336 or len(tasks) != 348:
        raise ValueError('The spoken name index is incomplete. Reinstall the mod.')
    return tasks
