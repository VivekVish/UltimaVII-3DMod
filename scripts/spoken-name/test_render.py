"""Run in the voice environment. No GPU, installed game or model needed."""

from contextlib import redirect_stdout
from io import StringIO
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import Mock, patch

from huggingface_hub.errors import LocalEntryNotFoundError
import numpy as np
import soundfile as sf
import torch

import render


class TestRenderer(unittest.TestCase):
    def setUp(self):
        folder = TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.directory = Path(folder.name)
        self.log = StringIO()
        self.enterContext(redirect_stdout(self.log))

    @patch('huggingface_hub.snapshot_download')
    def test_only_fetch_pinned_model_if_missing(self, download):
        for file in render.FILES:
            p = self.directory / file
            p.parent.mkdir(exist_ok=True)
            p.touch()
        download.return_value = str(self.directory)
        self.assertEqual(render.model_path(), self.directory)
        self.assertEqual(download.call_count, 1)
        self.assertTrue(download.call_args.kwargs['local_files_only'])
        download.reset_mock()
        download.side_effect = [LocalEntryNotFoundError('Not cached'), str(self.directory)]
        self.assertEqual(render.model_path(), self.directory)
        self.assertEqual([c.kwargs['local_files_only'] for c in download.call_args_list], [True, False])
        for call in download.call_args_list:
            self.assertIs(call.kwargs['token'], False)
            self.assertEqual(call.kwargs['revision'], render.REVISION)
            self.assertEqual(call.kwargs['repo_id'], render.MODEL)
        (self.directory / 'model.safetensors').unlink()
        download.side_effect = None
        with self.assertRaisesRegex(RuntimeError, 'incomplete'):
            render.model_path()

    @patch('torch.cuda.is_available', return_value=False)
    @patch('torch.set_num_threads')
    def test_cpu_when_cuda_unavailable(self, threads, _):
        self.assertEqual(render.device(), ('cpu', torch.float32))
        threads.assert_called_once()

    def test_reject_invalid_output(self):
        for bad in (np.zeros(24000), np.ones(24000) * np.nan, np.ones((1000, 2)),
                    np.arange(40), np.arange(24000 * 6)):
            self.assertIsNone(render.clean(bad, 10, 60))

    @patch('torch.cuda.empty_cache')
    def test_batch_split_retry_and_pcm(self, empty_cache):
        dummy = np.random.default_rng(42).normal(0, .1, render.RATE).astype('float32')
        tasks = [dict(file=f'1-{i}-0.wav', speech='Test phrase.', reference='sample.mp3',
                      reference_text='Reference phrase.') for i in range(4)]
        model = Mock()
        model.create_voice_clone_prompt.return_value = ['prompt']
        model.generate_voice_clone.side_effect = [
            torch.cuda.OutOfMemoryError(), ([dummy, dummy * 0], render.RATE),
            ([dummy], render.RATE), ([dummy, dummy], render.RATE),
        ]
        with patch('soundfile.read', return_value=(dummy, render.RATE)):
            render.render(model, tasks, self.directory)
        empty_cache.assert_called_once()
        model.create_voice_clone_prompt.assert_called_once()
        options = model.create_voice_clone_prompt.call_args.kwargs
        self.assertIsInstance(options['ref_audio'], tuple)
        self.assertEqual(options['ref_text'], tasks[0]['reference_text'])
        self.assertIs(options['x_vector_only_mode'], False)
        calls = model.generate_voice_clone.call_args_list
        self.assertEqual([len(c.kwargs['text']) for c in calls], [4, 2, 1, 2])
        self.assertTrue(all(c.kwargs['non_streaming_mode'] for c in calls))
        self.assertEqual(self.log.getvalue().splitlines()[1:], [f'DONE {n}' for n in range(1, 5)])
        for task in tasks:
            path = self.directory / task['file']
            info = sf.info(path)
            self.assertEqual((info.channels, info.samplerate, info.subtype), (1, 24000, 'PCM_16'))
            samples, _ = sf.read(path)
            self.assertGreater(samples.std(), .01)
            self.assertLessEqual(np.abs(samples).max(), .86)
            self.assertEqual((samples[0], samples[-1]), (0, 0))

    def test_persistent_failure_is_bounded(self):
        silence = np.zeros(render.RATE)
        task = dict(file='1-2-0.wav', speech='Test.', reference='sample.mp3', reference_text='Reference.')
        model = Mock()
        model.create_voice_clone_prompt.return_value = ['prompt']
        model.generate_voice_clone.return_value = ([silence], render.RATE)
        with patch('soundfile.read', return_value=(silence, render.RATE)):
            with self.assertRaisesRegex(RuntimeError, 'quality'):
                render.render(model, [task], self.directory)
        self.assertEqual(model.generate_voice_clone.call_count, 3)
        self.assertNotIn('DONE', self.log.getvalue())
        self.assertFalse(any(self.directory.iterdir()))


if __name__ == '__main__':
    unittest.main()
