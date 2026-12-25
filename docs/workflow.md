# Collaboration
- One GitHub issue per focused task; assign or comment before starting to avoid overlap.
- Branch per agent and task: `claude/<topic>`, `codex/<topic>`, `chatgpt/<topic>`. PR into `main`, short summary, list checks and limitations.
- CI runs `npm test` on every PR; keep it green.
- Durable decisions: one short ADR in `docs/decisions/NNNN-title.md` (context, decision, consequences; ≤ 20 lines).
- Reuse work: check `docs/` and `media/index/` before redoing an analysis.
- Docs stay small and topical; no growing context dumps. AGENTS.md < 500 tokens.
