// Z.ai GLM Coding Plan: quota status + reset-card apply (official API, Coding Plan key).
// Usage:
//   node zai-reset.mjs            — status only (quota windows + available reset cards)
//   node zai-reset.mjs --apply    — apply the soonest-expiring available 5-hour card (explicit command)
//   node zai-reset.mjs --apply --type WEEK — apply a weekly card instead
// Auth: ZAI_API_KEY env (key value) or ZAI_KEY_FILE env (path to a file containing the key).
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

let key = (process.env.ZAI_API_KEY || '').trim();
if (!key) {
  const kf = process.env.ZAI_KEY_FILE;
  if (!kf) { console.error('Set ZAI_API_KEY (key value) or ZAI_KEY_FILE (path to key file). Get a key: z.ai console -> API Keys -> Personal Coding Plan.'); process.exit(1); }
  key = fs.readFileSync(kf, 'utf8').trim();
}
const BASE = 'https://api.z.ai';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const LOG = path.join(HERE, 'reset-log.jsonl');

const args = process.argv.slice(2);
const APPLY = args.includes('--apply');
const ti = args.indexOf('--type');
const TYPE = (ti >= 0 && args[ti + 1] ? args[ti + 1] : 'FIVE_HOUR').toUpperCase();
if (!['FIVE_HOUR', 'WEEK'].includes(TYPE)) { console.error('--type must be FIVE_HOUR or WEEK'); process.exit(1); }

const H = { Authorization: 'Bearer ' + key, 'Bigmodel-Target-Type': 'PERSONAL', 'Content-Type': 'application/json' };

async function api(method, p, body) {
  const r = await fetch(BASE + p, { method, headers: H, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(20000) });
  const j = await r.json().catch(() => null);
  if (!j || j.code !== 200 || j.success !== true) throw new Error(`${method} ${p} -> HTTP ${r.status} code=${j?.code} msg=${j?.msg}`);
  return j.data;
}

// server strings are UTC+8 ("YYYY-MM-DD HH:MM:SS")
const parseSrv = s => new Date(s.replace(' ', 'T') + '+08:00');
const fmtLocal = d => d.toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const fmtMs = ms => fmtLocal(new Date(ms));

function window5h(quota) { return quota.limits.find(l => l.unit === 3 && l.number === 5); }
function windowWeek(quota) { return quota.limits.find(l => l.unit === 6 && l.number === 1); }
const cardsOf = (cards, type) => (type === 'FIVE_HOUR' ? cards.fiveHourResets : cards.weekResets) || [];

function printStatus(quota, cards) {
  const w5 = window5h(quota), ww = windowWeek(quota);
  console.log(`plan: ${quota.level}`);
  const nr = ms => ms ? fmtMs(ms) : '— (window not started; resets 5h after first use)';
  if (w5) console.log(`5h:    ${w5.currentValue}/${w5.usage} used (${w5.percentage}%), remaining ${w5.remaining}, next reset ${nr(w5.nextResetTime)}`);
  if (ww) console.log(`week:  ${ww.currentValue}/${ww.usage} used (${ww.percentage}%), remaining ${ww.remaining}, next reset ${nr(ww.nextResetTime)}`);
  for (const type of ['FIVE_HOUR', 'WEEK']) {
    const list = cardsOf(cards, type);
    const avail = list.filter(c => c.available);
    console.log(`${type} cards: ${avail.length} available of ${list.length}`);
    for (const c of list) console.log(`  recordId=${c.recordId} grant=${c.grantType} available=${c.available} expires ${fmtLocal(parseSrv(c.expireTime))} local`);
  }
}

const quotaBefore = await api('GET', '/api/monitor/usage/quota/limit');
const cardsBefore = await api('GET', '/api/biz/customer-package-reset/list?targetType=PERSONAL');
console.log('=== BEFORE ===');
printStatus(quotaBefore, cardsBefore);

if (!APPLY) { console.log('\n(status only; add --apply to use a card)'); process.exit(0); }

const avail = cardsOf(cardsBefore, TYPE).filter(c => c.available).sort((a, b) => parseSrv(a.expireTime) - parseSrv(b.expireTime));
if (!avail.length) { console.error(`\nNo available ${TYPE} card — nothing to apply.`); process.exit(2); }
const card = avail[0];
if (parseSrv(card.expireTime) <= new Date()) { console.error(`\nCard ${card.recordId} already expired.`); process.exit(2); }

const requestId = crypto.randomUUID();
console.log(`\nApplying ${TYPE} card recordId=${card.recordId} (expires ${fmtLocal(parseSrv(card.expireTime))}), requestId=${requestId}`);
await api('POST', '/api/biz/customer-package-reset/use', {
  targetType: 'PERSONAL', resetType: TYPE, recordId: card.recordId, requestId, grantType: card.grantType,
});
await new Promise(r => setTimeout(r, 2500));

const quotaAfter = await api('GET', '/api/monitor/usage/quota/limit');
const cardsAfter = await api('GET', '/api/biz/customer-package-reset/list?targetType=PERSONAL');
console.log('\n=== AFTER ===');
printStatus(quotaAfter, cardsAfter);

const w5a = window5h(quotaAfter), w5b = window5h(quotaBefore);
const applied = cardsOf(cardsAfter, TYPE).find(c => c.recordId === card.recordId);
const ok = !applied || applied.available === false;
console.log(ok ? `\nOK: card ${card.recordId} consumed.` : `\nWARNING: card ${card.recordId} still shows available — verify manually.`);
if (w5a && w5b) console.log(`5h remaining: ${w5b.remaining} -> ${w5a.remaining}`);

fs.appendFileSync(LOG, JSON.stringify({ ts: new Date().toISOString(), type: TYPE, recordId: card.recordId, requestId, remainingBefore: w5b?.remaining, remainingAfter: w5a?.remaining, cardConsumed: ok }) + '\n');
process.exit(ok ? 0 : 3);
