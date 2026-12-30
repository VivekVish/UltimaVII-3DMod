"""Run with python -B scripts/spoken-name/test_lines.py. Set U7_USECODE for the installed game test."""

import json
import os
from pathlib import Path
import unittest

from lines import INDEX, plan


DIST = INDEX.parents[2] / 'dist'
SOUNDS = DIST / 'first-person/sounds'


def manifest(folder):
    rows = json.loads((SOUNDS / folder / 'manifest.json').read_bytes())['lines']
    return {f"{row['face']}-{row['id']}": row for row in rows}


class TestLineIndex(unittest.TestCase):
    def test_offsets_and_playback(self):
        index = json.loads(INDEX.read_bytes())
        self.assertEqual(set(index), {'usecode', 'lines', 'references'})
        actors, narration = manifest('cast'), manifest('narrator')
        table = (DIST / 'engine-3d/static.tsv').read_text().splitlines()
        _, size, digest = next(row.split('\t') for row in table if row.startswith('usecode\t'))
        self.assertEqual(index['usecode'], digest)

        def check_range(span):
            start, length = span
            self.assertTrue(0 <= start < start + length <= int(size))

        self.assertEqual(len(index['references']), 59)
        for face, (clip, span) in index['references'].items():
            check_range(span)
            self.assertRegex(clip, '^' + face + r'-[0-9a-f]{16}\.mp3$')
            self.assertTrue((SOUNDS / 'cast' / clip).is_file())
            self.assertTrue(any(str(r['face']) == face and clip in r['files'] for r in actors.values()))

        self.assertEqual(len(index['lines']), 336)
        turns = mentions = 0
        for key, runs in index['lines'].items():
            actor = actors[key]
            self.assertIn(str(actor['face']), index['references'])
            slots = actor['pattern'].count('name')
            self.assertGreater(slots, 0)
            self.assertEqual(sum(run.count(None) for run in runs), slots)
            parts = narration[key]['parts'] if key in narration else [{'actor': True}]
            self.assertEqual(len(runs), sum(bool(p.get('actor')) for p in parts))
            for run in runs:
                for span in run:
                    if span is not None:
                        check_range(span)
            mentions += slots
            turns += len(runs)
        self.assertEqual((turns, mentions), (348, 338))

    def test_wrong_edition_and_invalid_names(self):
        with self.assertRaisesRegex(ValueError, 'USECODE'):
            plan(INDEX, 'Example')
        for name in ('avatar', '   ', 'A' * 17, '../x', 'a\nb', '...'):
            with self.subTest(name=name), self.assertRaisesRegex(ValueError, 'name'):
                plan(INDEX, name)

    @unittest.skipUnless(os.getenv('U7_USECODE'), 'Set U7_USECODE to the installed game script')
    def test_local_script(self):
        name = "Aleph-B. O'7"
        tasks = plan(Path(os.environ['U7_USECODE']), name)
        self.assertEqual(len({task['file'] for task in tasks}), 348)
        self.assertEqual(len({task['reference'] for task in tasks}), 59)
        self.assertEqual(sum(task['speech'].count(name) for task in tasks), 338)
        for task in tasks:
            self.assertRegex(task['file'], r'^\d{1,3}-\d{1,16}-[012]\.wav$')
            for field in ('speech', 'reference_text'):
                text = task[field]
                self.assertTrue(text.strip() and text.isprintable() and not set('{}@^*') & set(text))


if __name__ == '__main__':
    unittest.main()
