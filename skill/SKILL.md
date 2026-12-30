---
name: zai-quota
description: Z.ai GLM Coding Plan quota — check 5-hour/weekly credit remainder, list reset cards, apply a reset card ONLY on the user's explicit command. Triggers «квота», «лимит», «остаток квоты», «сбрось квоту», «примени карту», quota, reset card, 5-hour limit.
---

# Z.ai quota & reset cards

Requires the `zai-quota` repo (zai-reset.mjs). Set `ZAI_QUOTA_HOME` to its path and provide the key via `ZAI_API_KEY` or `ZAI_KEY_FILE` (see repo README). Run via bash:

```bash
node "$ZAI_QUOTA_HOME/zai-reset.mjs"          # status: quota windows + cards
node "$ZAI_QUOTA_HOME/zai-reset.mjs" --apply  # apply soonest-expiring 5h card
node "$ZAI_QUOTA_HOME/zai-reset.mjs" --apply --type WEEK
```

## Rules

1. **Status** — run freely whenever the user asks about quota/limits/remainder. Report concisely: remaining/limit for both windows, next reset time, available cards with expiry (script prints local time).
2. **Apply = irreversible, scarce resource.** Run `--apply` ONLY on an explicit user command ("apply the card", "reset my quota", «примени карту», «сбрось квоту»). Never apply autonomously, on vague hints, or to "help" before a big task. If ambiguous — ask first.
3. Before applying, run status first and tell the user which card (recordId, expiry) will be consumed. If no card is available — say so, do not retry.
4. After applying, verify from the script output: remaining before→after and "OK: card consumed". Exit code 0 = success; 2 = no card; 3 = verification warning (report it, re-check status).
5. **Never print, echo or log the API key.** On 401 the key was revoked/rotated — ask the user to update it, do not hunt for tokens elsewhere.
6. Do NOT create agent automations/cron for quota monitoring — agent turns spend the very quota being saved. Use an external scheduler running the script directly.

## Facts

- 5h window is rolling: each consumption refunds 5h later; after a card reset `nextResetTime` is null until first use.
- Server time strings are UTC+8; the script converts to local. Consumed cards disappear from the list.
- Reset cards are campaign grants with expiry dates — warn the user when an available card expires within ~24h.
- Apply history: `reset-log.jsonl` next to the script.
