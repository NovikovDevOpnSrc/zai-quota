# zai-quota

Tiny zero-dependency Node CLI for the **Z.ai GLM Coding Plan**: check your 5-hour / weekly credit windows and apply **Quota Reset Cards** through the official `api.z.ai` endpoints — with your Personal Coding Plan API key only. No OAuth tokens, no app internals, no UI automation.

> **Disclaimer:** unofficial community tool, not affiliated with Z.ai. Applying a reset card is **irreversible** and consumes a scarce campaign benefit. The script applies a card only when you pass `--apply` explicitly. Use at your own risk and within Z.ai's terms.

## Requirements

- Node.js 18+ (built-in `fetch`)
- A **Personal Coding Plan API key**: z.ai console → API Keys → *Personal Coding Plan* (not a Standard API key)

## Setup

Provide the key via environment (never commit it):

```bash
# either the key value
export ZAI_API_KEY="xxxxxxxx.yyyyyyyy"
# or a path to a file containing the key
export ZAI_KEY_FILE="$HOME/.zai-coding-key.txt"
```

Windows PowerShell: `$env:ZAI_API_KEY = "..."` (or set `ZAI_KEY_FILE`).

## Usage

```bash
node zai-reset.mjs                  # status: both quota windows + reset cards (local time)
node zai-reset.mjs --apply          # apply the soonest-expiring available FIVE_HOUR card
node zai-reset.mjs --apply --type WEEK
```

Example status output:

```
plan: lite
5h:    1398/2000 used (69%), remaining 601, next reset 30.12, 06:29
week:  3417/10000 used (34%), remaining 6582, next reset 30.12, 22:46
FIVE_HOUR cards: 1 available of 2
  recordId=1234567 grant=DIRECT available=true expires 30.12, 03:45 local
```

Exit codes: `0` success · `1` bad args / API error · `2` no available card · `3` applied but verification warning.

Every apply is appended to `reset-log.jsonl` next to the script (timestamp, recordId, requestId, remaining before/after).

## How it works

| Request | Purpose |
|---|---|
| `GET api.z.ai/api/monitor/usage/quota/limit` | credit windows (`unit:3,number:5` = 5h; `unit:6,number:1` = weekly) |
| `GET api.z.ai/api/biz/customer-package-reset/list?targetType=PERSONAL` | reset-card inventory |
| `POST api.z.ai/api/biz/customer-package-reset/use` | apply a card: `{targetType, resetType: FIVE_HOUR\|WEEK, recordId, requestId: uuid, grantType}` |

Auth: `Authorization: Bearer <key>` + `Bigmodel-Target-Type: PERSONAL`.

Good to know:

- The 5-hour window is **rolling**: each consumption refunds 5 hours later. Right after a card reset `nextResetTime` is empty until your first request.
- Server time strings are **UTC+8**; the CLI converts to your local time.
- Consumed cards **disappear** from the list (they are not marked `available:false`).
- Plan credits: Lite 2 000/5h · Pro 12 000/5h · Max 28 000/5h (weekly ×5). Credit formula and multipliers: see Z.ai docs (`docs.z.ai/devpack/overview`).
- If you get `401`, the key was revoked/rotated — create a new one in the console.

## Optional: ZCode skill

`skill/SKILL.md` is a ready skill for the ZCode desktop agent: ask "how much quota is left?" in chat, and the agent runs this CLI; card application stays gated behind an explicit user command. Install: copy the folder to `~/.zcode/skills/zai-quota/` and set `ZAI_QUOTA_HOME` to this repo's path (see the skill header).

## License

MIT
