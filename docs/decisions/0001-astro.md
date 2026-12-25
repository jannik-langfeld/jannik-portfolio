# 0001 Astro as framework
Status: proposed (Claude, 2026-12-06)

Context: The site is mostly content (projects, CV) with a few heavy interactive scenes. Must be fast on phones, SEO-friendly, bilingual. ChatGPT suggested Next.js; the prototype was dependency-free.

Decision: Astro static build with TypeScript. Interactive scenes as islands (React Three Fiber when 3D arrives). Content collections with schema validation act as the Project Engine.

Consequences: No JS shipped for content pages; any static host works (Cloudflare Pages, Vercel). An admin area later uses a Git-based CMS instead of a server. Static generation does not limit interactivity: ambitious 3D/scroll effects live in islands (agreed with ChatGPT in #7/#8). Revisit if we need server features.
