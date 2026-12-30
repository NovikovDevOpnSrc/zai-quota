# zai-quota

CLI tool (Node, zero dependencies, single file `zai-reset.mjs`) for Z.ai GLM Coding Plan quota status + reset-card apply via official api.z.ai endpoints.

Rules for agents working here:

- Keep it zero-dependency and single-file; no build step.
- Never print, echo, log or commit API keys. Key comes from `ZAI_API_KEY` / `ZAI_KEY_FILE` env only.
- `HANDOFF.md` and `reset-log.jsonl` are personal/local — gitignored, never publish or quote their contents in public artifacts.
- Applying a reset card (`--apply`) is irreversible: run it only on an explicit user command.
- Server time strings are UTC+8; convert to local for display. Consumed cards disappear from the list; after a reset `nextResetTime` is null until first use.
- Not a UI project — the VibeCoding UI/UX requirements profile does not apply.
