"""Offline checks. No studio, TTS model or game data required."""
import argparse
from contextlib import redirect_stderr, redirect_stdout
import io
import json
from pathlib import Path
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch

import render


class Rendering(unittest.TestCase):
    def setUp(self):
        self.enterContext(redirect_stdout(io.StringIO()))
        self.template = dict(cast={'7': {'file': 'reference.flac'}}, takes=[
            dict(actor=7, file='7-42-0.mp3', speech='Hello {avatar}!'),
            dict(actor=7, file='7-42-1.mp3', speech='Welcome home.'),
        ])

    def test_catalog_window(self):
        parser = argparse.ArgumentParser()
        args = SimpleNamespace(all=True, start=5, count=3, names=[])
        catalog = json.loads(render.CATALOG.read_text(encoding='utf8'))
        self.assertEqual(render.select(args, parser), catalog[4:7])
        args.start, args.count = 1, None
        entire = render.select(args, parser)
        self.assertEqual(len(entire), 750)
        self.assertIn("Vivek", entire)
        self.assertEqual(entire[-1], "Deborah")
        args.start, args.count = 750, 2
        self.assertEqual(render.select(args, parser), ["Deborah"])
        args.start = 751
        with redirect_stderr(io.StringIO()), self.assertRaises(SystemExit):
            render.select(args, parser)

    def test_whole_turns(self):
        first = render.plan_for(self.template, 'Maria')['takes']
        second = render.plan_for(self.template, 'David')['takes']
        self.assertEqual(first[0]['speech'], 'Hello Maria!')
        self.assertEqual(second[0]['speech'], 'Hello David!')
        self.assertNotEqual(first[0]['id'], second[0]['id'])
        self.assertEqual(first[1], second[1])
        self.assertEqual(first[0]['file'], second[0]['file'])
        self.template['takes'][0]['file'] = '../bad.mp3'
        with self.assertRaises(ValueError):
            render.plan_for(self.template, 'Maria')

    def test_batches(self):
        tasks = [dict(id=str(i), speech='a'*i) for i in range(1, 300)]
        batches = list(render.groups(tasks, 56))
        self.assertEqual([row for batch in batches for row in batch], tasks)
        self.assertTrue(all(len(batch) <= (24 if len(batch[-1]['speech']) > 135 else 56)
                            for batch in batches))

    def test_resume_and_corruption(self):
        render.OUT.mkdir(exist_ok=True, parents=True)
        with tempfile.TemporaryDirectory(dir=render.OUT) as tmp:
            output = Path(tmp)
            (output / 'Maria').mkdir()
            plan = render.plan_for(self.template, 'Maria')
            files = [output / 'Maria' / row['file'] for row in plan['takes']]
            stamp = output / '.ready/Maria.json'
            with patch.multiple(render, OUT=output, WORK=output), \
                    patch.object(render, 'inspect_clip', lambda p: render.hashlib.sha256(p.read_bytes()).hexdigest()):
                files[0].write_bytes(b'first')
                self.assertFalse(render.verify(plan, 'Maria', stamp))
                self.assertFalse(stamp.exists())
                files[1].write_bytes(b'second')
                self.assertTrue(render.verify(plan, 'Maria', stamp))
                self.assertTrue(render.render(None, plan, 'Maria', 56, False))
                files[1].write_bytes(b'changed')
                with self.assertRaisesRegex(RuntimeError, 'damaged'):
                    render.render(None, plan, 'Maria', 56, False)

    def test_retry_invalid_audio_and_failed_mixes(self):
        render.OUT.mkdir(exist_ok=True, parents=True)
        with tempfile.TemporaryDirectory(dir=render.OUT) as tmp:
            output = Path(tmp)
            plan = render.plan_for(self.template, 'Maria')
            files = [output / 'Maria' / row['file'] for row in plan['takes']]
            masters = [output / (row['id'] + '.flac') for row in plan['takes']]
            seeds = []

            def session(args):
                seeds.append(args.seed)
                if len(seeds) == 1:
                    files[0].write_bytes(b'bad')
                    for master in masters:
                        master.write_bytes(b'bad')
                else:
                    self.assertFalse(any(f.exists() for f in files + masters))
                    for file in files:
                        file.write_bytes(b'good')

            def inspect(path):
                if not path.exists():
                    return None
                if path.read_bytes() == b'bad':
                    raise ValueError('damaged')
                return render.hashlib.sha256(path.read_bytes()).hexdigest()

            engine = SimpleNamespace(RAW=output, session=session)
            with patch.multiple(render, OUT=output, WORK=output, PAUSE=output/'pause', inspect_clip=inspect):
                self.assertTrue(render.render(engine, plan, 'Maria', 56, False))
                self.assertEqual(len(set(seeds)), 2)
                self.assertEqual(len(list((output / 'rejected').rglob('*.flac'))), 2)
                self.assertEqual(len(list((output / 'rejected').rglob('*.mp3'))), 1)
                self.assertTrue((output / '.ready/Maria.json').exists())

    def test_campaign_continues_and_reports_failures(self):
        args = SimpleNamespace(batch=56, all=True, verify=False)
        with patch.object(render, 'render', side_effect=[render.PackError('invalid'), True]) as fn, \
                patch.object(render, 'PAUSE') as pause, redirect_stderr(io.StringIO()) as log:
            pause.exists.return_value = False
            with self.assertRaisesRegex(SystemExit, 'requiring review: Maria'):
                render.campaign(None, self.template, ['Maria', 'David'], args)
            self.assertEqual(fn.call_count, 2)
            self.assertIn('FAILED Maria invalid', log.getvalue())


if __name__ == '__main__':
    unittest.main()
