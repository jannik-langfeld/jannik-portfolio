# Agent entry point
Engineering portfolio of Jannik Langfeld (DE/EN). Shared by Claude, ChatGPT and Codex; GitHub is the source of truth.

## Mandatory session start
Before every portfolio request, fetch the latest `PINBOARD.md` from the remote default branch (not a stale local copy). Respect active ownership; update the shared pinboard after meaningful changes. If GitHub is unavailable, state that coordination is unverified.

## Rules
- Never invent specs, functions or career facts. Unverified = leave out or mark `estimated`.
- Never commit original media, secrets or unapproved personal data.
- Be a partner: propose better ideas, challenge decisions, prototype alternatives.
- Every user-facing string in both languages. Motion must have a reduced-motion/no-JS fallback.
- No new dependency without a reason in the PR.

## Workflow
One issue per task, one branch per agent (`claude/…`, `codex/…`, `chatgpt/…`), PR into `main`. Run `npm test` (and the media tests if you touch `scripts/media/`) before a PR. Record lasting decisions as a short ADR in `docs/decisions/`.

## Map (open only what the task needs)
- Shared roadmap: GitHub issue #8 (read before picking a task)
- `docs/vision.md` design direction · `docs/workflow.md` collaboration
- `docs/architecture.md` stack, Project Engine, adding a project
- `docs/spencer.md` Spencer reconstruction · `docs/media.md` media pipeline
- `content/projects/<slug>/project.yaml` project data, schema in `src/content.config.ts`
- `media/index/` media index; read it before asking for originals
