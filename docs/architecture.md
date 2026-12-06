# Architecture
Static Astro site (TypeScript). Zero JS by default; interactive parts are small scripts or framework islands loaded only where used. See ADR 0001.

## Project Engine
- Data: `content/projects/<slug>/project.yaml`, validated by the schema in `src/content.config.ts` at build time.
- Pages: `src/pages/[lang]/projects/[slug].astro` renders intro + `chapters` in order via `src/components/ProjectStory.astro`.
- Chapter types (reusable): `text`, `specs`, `schematic`. New type = schema entry + component in `src/components/chapters/` + case in `ProjectStory.astro`.
- Project-specific scenes: `src/scenes/<slug>/` (planned, for Spencer's 3D story).

## Add a project
1. Copy an existing `project.yaml` into `content/projects/<new-slug>/`.
2. Fill DE and EN texts; only verified specs. `status: draft` until reviewed.
3. `npm test`.

## i18n
Routes `/de/…` and `/en/…`; UI strings in `src/i18n/ui.ts`; content strings as `{ de, en }`.

## Interactive layer
Astro is the foundation, not a limit on interactivity (#8). 3D islands (Three.js/React Three Fiber, optionally Spark for Gaussian splats), GSAP ScrollTrigger for scroll choreography, shaders as needed. Added with the first feature that uses them; heavy effects get adaptive quality and a reduced-motion/mobile alternative. Large media on object storage.
