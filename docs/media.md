# Media pipeline (planned)
Originals stay outside the repo in the shared Google Drive archive (unsorted uploads are fine; direction in #6, tasks in #3). See ADR 0003. Keep private Drive links out of the repo.

`scripts/media/` (Python + FFmpeg), one command, incremental by SHA-256 content hash:
1. Ingest metadata (ffprobe/EXIF); skip known hashes.
2. Assign project from folder; optional component tags from `tags.yaml`.
3. Videos: scene detection, 1–3 sharp frames per scene.
4. Quality scores: sharpness (Laplacian variance), exposure, resolution.
5. Duplicates: perceptual hash groups, best one marked.
6. Thumbnails + labelled contact sheets.
7. Write `media/index/media.json` (id, project, tags, scores, duplicate group, original path).
8. Export web formats (AVIF/WebP, H.264/AV1) only for media actually used.

Agents read the index and contact sheets first, then request single originals by media id.
