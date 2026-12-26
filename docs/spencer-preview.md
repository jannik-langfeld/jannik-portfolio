# Spencer local photo preview

The photo section is optional and appears when both `public/spencer-media/spencer-night.webp` and `spencer-day.webp` exist at build time. The derivatives are ignored by Git; originals remain in the owner's archive. Without them the experience renders its conceptual fallback.

To prepare local previews, install Pillow in your Python environment and run:

```sh
python scripts/prepare-spencer-preview.py '/path/to/Projekt Spencer/Bilder divers'
```

This produces resized, metadata-stripped WebP copies of `IMG_5409.JPG` and `IMG_5361.JPG`. Review rights and surroundings before public distribution. A real measured 3D model remains future work.
