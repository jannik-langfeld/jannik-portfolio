#!/usr/bin/env python3
"""Create local preview derivatives from the owner's Spencer photographs (Pillow required)."""
import argparse
from pathlib import Path
from PIL import Image, ImageOps

parser = argparse.ArgumentParser()
parser.add_argument('source', type=Path, help='Directory containing the Spencer JPG files')
args = parser.parse_args()
outdir = Path('public/spencer-media')
outdir.mkdir(parents=True, exist_ok=True)
for source, target in [('IMG_5409.JPG', 'spencer-night.webp'), ('IMG_5361.JPG', 'spencer-day.webp')]:
    with Image.open(args.source / source) as image:
        image = ImageOps.exif_transpose(image).convert('RGB')
        image.thumbnail((2000, 1600))
        image.save(outdir / target, 'WEBP', quality=82, method=6)
