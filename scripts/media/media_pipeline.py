#!/usr/bin/env python3
"""Media pipeline v1: turn an unsorted media archive into a compact index for agents.

Usage:
  python scripts/media/media_pipeline.py sync --source <archive dir> [--out media/index] [--cache media/cache]

- <archive dir>/<project folder>/... : first folder level = project (slugified); deeper folders are kept as tags.
- Originals are only read, never modified. Work is cached by SHA-256 content hash, so re-runs only process new files.
- Output (committable, small): media.json + contact sheets. Cache (gitignored): per-file analysis + thumbnails.
Requires Python 3.10+, Pillow, ffmpeg/ffprobe on PATH.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import math
import re
import subprocess
import sys
import tempfile
import unicodedata
from dataclasses import dataclass
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageOps, ImageStat

IMAGE_EXT = {'.jpg', '.jpeg', '.png', '.webp', '.heic', '.heif', '.tif', '.tiff', '.bmp', '.gif'}
VIDEO_EXT = {'.mp4', '.mov', '.m4v', '.avi', '.mkv', '.webm', '.mts', '.3gp'}
DOC_EXT = {'.pdf', '.txt', '.md', '.docx', '.xlsx', '.csv', '.stl', '.step', '.stp', '.f3d', '.dxf', '.ino', '.py', '.zip'}
SCHEMA_VERSION = 1  # bump when the analysis changes; forces re-analysis of cached entries
THUMB = 320
FRAMES_PER_VIDEO = 6
DUP_DISTANCE = 6  # max Hamming distance of 64-bit dHash to count as near-duplicate


def slugify(text: str) -> str:
    text = unicodedata.normalize('NFKD', text).encode('ascii', 'ignore').decode()
    return re.sub(r'[^a-z0-9]+', '-', text.lower()).strip('-') or 'unsorted'


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open('rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''):
            h.update(chunk)
    return h.hexdigest()


def dhash(img: Image.Image) -> str:
    """64-bit difference hash, robust to resizing and recompression."""
    g = img.convert('L').resize((9, 8), Image.Resampling.LANCZOS)
    px = g.tobytes()  # one byte per pixel in mode L
    bits = ''.join('1' if px[r * 9 + c] > px[r * 9 + c + 1] else '0' for r in range(8) for c in range(8))
    return f'{int(bits, 2):016x}'


def hamming(a: str, b: str) -> int:
    return bin(int(a, 16) ^ int(b, 16)).count('1')


def quality(img: Image.Image) -> dict:
    """Sharpness = variance of an edge-filtered greyscale image (higher = sharper); exposure = mean brightness 0..1."""
    g = img.convert('L')
    g.thumbnail((512, 512))
    edges = g.filter(ImageFilter.FIND_EDGES)
    return {
        'sharpness': round(ImageStat.Stat(edges).var[0], 1),
        'exposure': round(ImageStat.Stat(g).mean[0] / 255, 3),
    }


def run(cmd: list[str]) -> subprocess.CompletedProcess:
    return subprocess.run(cmd, capture_output=True, text=True, check=True)


def probe_video(path: Path) -> dict:
    out = run(['ffprobe', '-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', str(path)]).stdout
    info = json.loads(out)
    v = next((s for s in info.get('streams', []) if s.get('codec_type') == 'video'), {})
    tags = info.get('format', {}).get('tags', {})
    return {
        'duration': round(float(info.get('format', {}).get('duration', 0) or 0), 2),
        'width': v.get('width'),
        'height': v.get('height'),
        'codec': v.get('codec_name'),
        'created': tags.get('creation_time'),
    }


def video_frames(path: Path, duration: float, tmp: Path) -> list[tuple[float, Path]]:
    """Evenly spaced frames (skipping the very start/end). Scene detection can replace this later."""
    n = FRAMES_PER_VIDEO if duration > 3 else 1
    times = [duration * (i + 0.5) / n for i in range(n)] if duration > 0 else [0.0]
    frames = []
    for i, t in enumerate(times):
        out = tmp / f'f{i}.jpg'
        try:
            run(['ffmpeg', '-v', 'error', '-y', '-ss', f'{t:.2f}', '-i', str(path), '-frames:v', '1', '-vf', 'scale=640:-2', str(out)])
        except subprocess.CalledProcessError:
            continue
        if out.exists():
            frames.append((round(t, 2), out))
    return frames


def exif_date(img: Image.Image) -> str | None:
    exif = img.getexif()
    value = exif.get(36867) or exif.get(306)  # DateTimeOriginal, DateTime
    if not value:
        value = exif.get_ifd(0x8769).get(36867)
    return str(value) if value else None


@dataclass
class Paths:
    source: Path
    out: Path
    cache: Path

    @property
    def thumbs(self) -> Path:
        return self.cache / 'thumbs'

    @property
    def state(self) -> Path:
        return self.cache / 'state.json'


def analyse(file: Path, digest: str, p: Paths) -> dict:
    rel = file.relative_to(p.source)
    parts = rel.parts
    project = slugify(parts[0]) if len(parts) > 1 else 'unsorted'
    ext = file.suffix.lower()
    entry = {
        'id': f'{project}-{digest[:8]}',
        'sha256': digest,
        'project': project,
        'tags': [slugify(x) for x in parts[1:-1]],
        'source': rel.as_posix(),
        'bytes': file.stat().st_size,
        'schema': SCHEMA_VERSION,
    }
    if ext in IMAGE_EXT:
        entry['type'] = 'image'
        try:
            with Image.open(file) as im:
                im = ImageOps.exif_transpose(im)
                entry.update(width=im.width, height=im.height, created=exif_date(im), dhash=dhash(im), **quality(im))
                th = im.convert('RGB')
                th.thumbnail((THUMB, THUMB))
                th.save(p.thumbs / f'{digest}.jpg', quality=80)
        except Exception as e:  # unreadable (e.g. HEIC without plugin): keep in index, flag it
            entry['error'] = f'{type(e).__name__}: {e}'[:200]
    elif ext in VIDEO_EXT:
        entry['type'] = 'video'
        try:
            entry.update(probe_video(file))
            with tempfile.TemporaryDirectory() as td:
                frames = []
                for t, fp in video_frames(file, entry['duration'], Path(td)):
                    with Image.open(fp) as im:
                        q = quality(im)
                        name = f'{digest}-{int(t * 100)}.jpg'
                        th = im.convert('RGB')
                        th.thumbnail((THUMB, THUMB))
                        th.save(p.thumbs / name, quality=80)
                        frames.append({'t': t, 'thumb': name, 'dhash': dhash(im), **q})
                entry['frames'] = frames
        except Exception as e:
            entry['error'] = f'{type(e).__name__}: {e}'[:200]
    elif ext in DOC_EXT:
        entry['type'] = 'document'
    else:
        entry['type'] = 'other'
    return entry


def mark_duplicates(entries: list[dict]) -> None:
    """Group near-identical images; the sharpest one per group gets best=True."""
    imgs = [e for e in entries if e.get('dhash')]
    parent = {e['id']: e['id'] for e in imgs}

    def find(x: str) -> str:
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    for i, a in enumerate(imgs):
        for b in imgs[i + 1:]:
            if hamming(a['dhash'], b['dhash']) <= DUP_DISTANCE:
                parent[find(a['id'])] = find(b['id'])
    groups: dict[str, list[dict]] = {}
    for e in imgs:
        groups.setdefault(find(e['id']), []).append(e)
    for e in entries:
        e.pop('duplicate_group', None)
        e.pop('best', None)
    for members in groups.values():
        if len(members) < 2:
            continue
        gid = min(m['id'] for m in members)
        best = max(members, key=lambda m: m.get('sharpness', 0))
        for m in members:
            m['duplicate_group'] = gid
            m['best'] = m is best


def contact_sheets(entries: list[dict], p: Paths, cols: int = 6, rows: int = 4) -> list[str]:
    """One or more labelled sheets per project; each tile shows the media id (and video timestamp)."""
    sheets_dir = p.out / 'sheets'
    sheets_dir.mkdir(parents=True, exist_ok=True)
    for old in sheets_dir.glob('*.jpg'):
        old.unlink()
    tile, label_h, pad = 200, 22, 6
    written = []
    by_project: dict[str, list[tuple[str, str]]] = {}
    for e in sorted(entries, key=lambda e: (e['project'], e['source'])):
        if e.get('best') is False:
            continue  # show only the best of each duplicate group
        if e.get('type') == 'image' and 'error' not in e:
            by_project.setdefault(e['project'], []).append((f"{e['sha256']}.jpg", e['id']))
        for f in e.get('frames', []):
            by_project.setdefault(e['project'], []).append((f['thumb'], f"{e['id']} @{f['t']:.1f}s"))
    for project, tiles in by_project.items():
        per = cols * rows
        for n in range(math.ceil(len(tiles) / per)):
            chunk = tiles[n * per:(n + 1) * per]
            r = math.ceil(len(chunk) / cols)
            sheet = Image.new('RGB', (cols * (tile + pad) + pad, r * (tile + label_h + pad) + pad), '#111')
            draw = ImageDraw.Draw(sheet)
            for i, (thumb, label) in enumerate(chunk):
                x = pad + (i % cols) * (tile + pad)
                y = pad + (i // cols) * (tile + label_h + pad)
                with Image.open(p.thumbs / thumb) as im:
                    im = ImageOps.contain(im, (tile, tile))
                    sheet.paste(im, (x + (tile - im.width) // 2, y + (tile - im.height) // 2))
                draw.text((x + 2, y + tile + 4), label, fill='#ddd')
            name = f'{project}-{n + 1:02d}.jpg'
            sheet.save(sheets_dir / name, quality=78)
            written.append(f'sheets/{name}')
    return written


def sync(p: Paths) -> dict:
    p.out.mkdir(parents=True, exist_ok=True)
    p.thumbs.mkdir(parents=True, exist_ok=True)
    state = json.loads(p.state.read_text()) if p.state.exists() else {'files': {}, 'analysis': {}}
    files, analysis = state['files'], state['analysis']
    entries, seen, new = [], set(), 0
    for file in sorted(x for x in p.source.rglob('*') if x.is_file() and not x.name.startswith('.')):
        rel = file.relative_to(p.source).as_posix()
        st = file.stat()
        known = files.get(rel)
        if known and known['size'] == st.st_size and known['mtime'] == st.st_mtime:
            digest = known['sha256']  # unchanged: skip hashing
        else:
            digest = sha256(file)
            files[rel] = {'size': st.st_size, 'mtime': st.st_mtime, 'sha256': digest}
        if digest in seen:
            continue  # exact copy elsewhere in the archive
        seen.add(digest)
        cached = analysis.get(digest)
        if not cached or cached.get('schema') != SCHEMA_VERSION:
            cached = analyse(file, digest, p)
            analysis[digest] = cached
            new += 1
        cached['source'] = rel  # file may have moved
        entries.append(cached)
    files_present = {f.relative_to(p.source).as_posix() for f in p.source.rglob('*') if f.is_file()}
    for rel in list(files):
        if rel not in files_present:
            del files[rel]
    mark_duplicates(entries)
    sheets = contact_sheets(entries, p)
    index = sorted(({k: v for k, v in e.items() if k not in ('schema',)} for e in entries), key=lambda e: e['id'])
    (p.out / 'media.json').write_text(json.dumps(index, indent=1, ensure_ascii=False) + '\n')
    p.state.write_text(json.dumps(state))
    summary = {'files': len(entries), 'analysed': new, 'sheets': len(sheets)}
    (p.out / 'summary.json').write_text(json.dumps({**summary, 'projects': sorted({e['project'] for e in entries})}, indent=1) + '\n')
    return summary


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest='cmd', required=True)
    s = sub.add_parser('sync', help='index new/changed media and rebuild index + contact sheets')
    s.add_argument('--source', required=True, type=Path)
    s.add_argument('--out', default=Path('media/index'), type=Path)
    s.add_argument('--cache', default=Path('media/cache'), type=Path)
    a = ap.parse_args(argv)
    if not a.source.is_dir():
        ap.error(f'source not found: {a.source}')
    print(json.dumps(sync(Paths(a.source.resolve(), a.out, a.cache))))
    return 0


if __name__ == '__main__':
    sys.exit(main())
