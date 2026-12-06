# Media pipeline
Originals stay outside the repo in the shared Google Drive archive (unsorted uploads are fine; direction in #6, tasks in #3). See ADR 0003. Keep private Drive links out of the repo.

## Run
```sh
pip install -r scripts/media/requirements.txt   # Pillow; ffmpeg/ffprobe must be on PATH
python scripts/media/media_pipeline.py sync --source "<synced Drive folder>"
```
First folder level = project (slugified, e.g. `Vodka Head` → `vodka-head`); deeper folders become tags. Re-runs only analyse new or changed files (SHA-256 cache in `media/cache/`, gitignored).

## Output (`media/index/`, committed)
- `media.json`: one entry per unique file: `id` (`<project>-<hash8>`), `project`, `tags`, `source` (path in archive), `type`, size/dimensions/duration, `created`, `sharpness`, `exposure`, `dhash`, `duplicate_group` + `best`, and for videos `frames` with timestamps.
- `sheets/<project>-NN.jpg`: labelled contact sheets (media id, video timestamp); duplicates show only the best copy.
- `summary.json`: counts and projects.

## For agents
Read `summary.json`, then the contact sheets of the project you need, then filter `media.json`. Request single originals by `source`. Cite media ids as spec `evidence`.

## Later
Scene detection for video frames, web export (AVIF/WebP, H.264/AV1) of used media only, optional semantic search via local image embeddings.
