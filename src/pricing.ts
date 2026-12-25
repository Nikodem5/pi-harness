/** DeepSeek list prices in USD per 1M tokens. Source: https://api-docs.deepseek.com/quick_start/pricing (2026-12-24). */
type Rates = { readonly miss: number; readonly hit: number; readonly output: number };

const PEAK_RATES: Readonly<Record<string, Rates>> = {
  "deepseek-flash": { miss: 0.3, hit: 0.006, output: 1.2 },
  "deepseek-v4-pro": { miss: 1.32, hit: 0.044, output: 3.96 },
};
const OFF_PEAK_FACTOR = 0.5;

export type Tokens = { readonly miss: number; readonly hit: number; readonly output: number };
export type Cost = Tokens & { readonly total: number };

/**
 * Peak hours are 01:00-04:00 and 06:00-10:00 UTC, Monday to Friday. Chinese public holidays are
 * off-peak too, but are not modelled, so cost on those days is overstated.
 */
export function isPeak(at: Date): boolean {
  const day = at.getUTCDay();
  if (day === 0 || day === 6) return false;
  const hour = at.getUTCHours();
  return (hour >= 1 && hour < 4) || (hour >= 6 && hour < 10);
}

/** Cost by token type, or undefined for a model with no known price. */
export function costOf(model: string, tokens: Tokens, at: Date): Cost | undefined {
  const rates = PEAK_RATES[model];
  if (rates === undefined) return undefined;
  const factor = (isPeak(at) ? 1 : OFF_PEAK_FACTOR) / 1e6;
  const miss = tokens.miss * rates.miss * factor;
  const hit = tokens.hit * rates.hit * factor;
  const output = tokens.output * rates.output * factor;
  return { miss, hit, output, total: miss + hit + output };
}
