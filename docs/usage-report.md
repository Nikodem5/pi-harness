# Usage report

Shows what your recorded Pi sessions cost. It only reads the session files on your computer: it sends nothing anywhere and makes no model calls.

## Run it

```bash
git clone https://github.com/Nikodem5/pi-toolbelt
cd pi-toolbelt
npm run report -- --days 7
```

It needs Node.js 24 or newer, but no `npm install`.

| Option | Meaning |
|---|---|
| `--days N` | Only sessions started in the last N days. Default: all. |
| `--dir PATH` | Read sessions from another folder. Default: Pi's own. |
| `--json` | Print the full data instead of tables. |

## Read it

The first table has one row per session, the second has totals per model.

| Column | Meaning |
|---|---|
| `calls` | Answers from the model |
| `tools` | Tools described in the first request |
| `start tok` | Input tokens of the first request: the fixed price of starting a session |
| `max ctx` | The largest input of any call |
| `cache hit` | Share of input tokens billed at the cheap cached price. A sudden drop means something changed early in the prompt. |
| `cost` | Everything paid for, compactions and branch summaries included |
| `compaction` | The part of `cost` spent on summarizing long sessions |
| `uncached in`, `cached in`, `output` | How the cost splits by type of token |

## Prices

DeepSeek list prices in USD per million tokens, from [its pricing page](https://api-docs.deepseek.com/quick_start/pricing) on 2026-12-24:

| Model | Uncached input | Cached input | Output |
|---|---|---|---|
| `deepseek-flash` | 0.30 | 0.006 | 1.20 |
| `deepseek-v4-pro` | 1.32 | 0.044 | 3.96 |

Outside peak hours (01:00–04:00 and 06:00–10:00 UTC, Monday to Friday), everything costs half.

## Limits

- Other models have no price yet. Their calls are left out of the cost, and the report says how many there were. To add one, edit [`pricing.ts`](../src/pricing.ts).
- Chinese public holidays are off-peak too, but aren't included, so cost on those days is overstated.
- Prices are current ones. Sessions from before a price change are priced wrongly.
- For sessions recorded without pi-toolbelt, a compaction is priced as the model that answered last.
