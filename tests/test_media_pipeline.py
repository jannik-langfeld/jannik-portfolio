"""Tests for scripts/media/media_pipeline.py. Run: python -m unittest discover -s tests -p 'test_*.py'"""
import json
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts' / 'media'))
import media_pipeline as mp  # noqa: E402


def pattern(size=(800, 600), seed=0) -> Image.Image:
    img = Image.new('RGB', size, (20 + seed * 40, 40, 60))
    d = ImageDraw.Draw(img)
    for i in range(0, size[0], 40):
        d.line([(i, 0), (size[0] - i, size[1])], fill=(255, 120 + seed * 30, 40), width=3)
    d.ellipse([200 + seed * 50, 150, 500, 450], outline='white', width=6)
    return img


class PipelineTest(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp())
        self.src = self.tmp / 'archive'
        (self.src / 'Spencer' / 'Antrieb').mkdir(parents=True)
        (self.src / 'Vodka Head').mkdir(parents=True)
        sharp = pattern(seed=1)
        sharp.save(self.src / 'Spencer' / 'Antrieb' / 'motor.jpg', quality=95)
        sharp.filter(ImageFilter.GaussianBlur(4)).save(self.src / 'Spencer' / 'motor_blurry.jpg', quality=95)
        sharp.save(self.src / 'Spencer' / 'motor_copy.jpg', quality=95)  # exact copy
        pattern(seed=3).save(self.src / 'Vodka Head' / 'waage.png')
        (self.src / 'Spencer' / 'notes.txt').write_text('build notes')
        self.paths = mp.Paths(self.src, self.tmp / 'index', self.tmp / 'cache')

    def tearDown(self):
        shutil.rmtree(self.tmp)

    def index(self):
        return json.loads((self.paths.out / 'media.json').read_text())

    def test_index_projects_tags_and_types(self):
        mp.sync(self.paths)
        idx = {e['source']: e for e in self.index()}
        motor = idx['Spencer/Antrieb/motor.jpg']
        self.assertEqual(motor['project'], 'spencer')
        self.assertEqual(motor['tags'], ['antrieb'])
        self.assertEqual(motor['type'], 'image')
        self.assertEqual(idx['Vodka Head/waage.png']['project'], 'vodka-head')
        self.assertEqual(idx['Spencer/notes.txt']['type'], 'document')

    def test_exact_copies_indexed_once(self):
        mp.sync(self.paths)
        sources = [e['source'] for e in self.index()]
        self.assertEqual(len([s for s in sources if 'motor.jpg' in s or 'motor_copy' in s]), 1)

    def test_blurry_version_is_duplicate_and_not_best(self):
        mp.sync(self.paths)
        idx = {e['source']: e for e in self.index()}
        sharp = next(e for s, e in idx.items() if s.endswith(('motor.jpg', 'motor_copy.jpg')))
        blurry = idx['Spencer/motor_blurry.jpg']
        self.assertGreater(sharp['sharpness'], blurry['sharpness'])
        self.assertEqual(sharp['duplicate_group'], blurry['duplicate_group'])
        self.assertTrue(sharp['best'])
        self.assertFalse(blurry['best'])

    def test_rerun_uses_cache_and_originals_untouched(self):
        before = {p: p.read_bytes() for p in self.src.rglob('*') if p.is_file()}
        first = mp.sync(self.paths)
        second = mp.sync(self.paths)
        self.assertGreater(first['analysed'], 0)
        self.assertEqual(second['analysed'], 0)
        self.assertEqual(before, {p: p.read_bytes() for p in self.src.rglob('*') if p.is_file()})

    def test_contact_sheets_written(self):
        summary = mp.sync(self.paths)
        self.assertGreaterEqual(summary['sheets'], 2)
        self.assertTrue((self.paths.out / 'sheets' / 'spencer-01.jpg').exists())

    @unittest.skipUnless(shutil.which('ffmpeg'), 'ffmpeg not installed')
    def test_video_frames(self):
        video = self.src / 'Spencer' / 'fahrt.mp4'
        subprocess.run(['ffmpeg', '-v', 'error', '-f', 'lavfi', '-i', 'testsrc=duration=6:size=320x240:rate=10',
                        '-pix_fmt', 'yuv420p', str(video)], check=True)
        mp.sync(self.paths)
        entry = next(e for e in self.index() if e['source'] == 'Spencer/fahrt.mp4')
        self.assertEqual(entry['type'], 'video')
        self.assertAlmostEqual(entry['duration'], 6, delta=0.5)
        self.assertEqual(len(entry['frames']), mp.FRAMES_PER_VIDEO)


if __name__ == '__main__':
    unittest.main()
