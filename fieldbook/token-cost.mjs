// Google Cloud Gemini 4 Neon, global standard list rates (USD per million tokens).
export const tokenPrice = { input: 3, cachedInput: 0.15, output: 15, source: 'https://cloud.google.com/model-garden/pricing' };

export function estimateTokenCost(input, output, cachedInput = 0) {
  if (![input, output, cachedInput].every(value => Number.isSafeInteger(value) && value >= 0) || cachedInput > input) return null;
  return ((input - cachedInput) * tokenPrice.input + cachedInput * tokenPrice.cachedInput + output * tokenPrice.output) / 1_000_000;
}

export function formatEstimatedCost(cost) {
  if (cost === null) return 'Unavailable';
  return cost > 0 && cost < 0.01 ? '<$0.01' : `~$${cost.toFixed(2)}`;
}

export const formatTokenCost = (input, output, cachedInput) => formatEstimatedCost(estimateTokenCost(input, output, cachedInput));
export const tokenCostBasis = 'Gemini 4 Neon list-price equivalent for recorded tokens: USD $3 per million input and $15 per million output. Partial logs estimate only the recorded portion. No cache discounts, infrastructure, or separately tracked grading costs. Not actual spend.';
export const liveCostLabel = 'Uncached cost eq.';
export const liveCostBasis = 'Tracked cost is the submission harness usage tracker, not a billing statement. Cache-adjusted equivalents use reported model usage. If the cache split is unknown, the fallback prices all input at uncached Gemini 4 Neon list rates. The three bases are not added together.';

export function liveLaneCost(row) {
  if (row.live_cost_usd != null) {
    return { basis: row.runner_type === 'Plumbline-PLE' ? 'tracked' : 'adjusted', usd: row.live_cost_usd };
  }
  if (row.cumulative_cached_input_tokens != null || row.cumulative_cache_write_tokens != null) return null;
  const usd = estimateTokenCost(row.cumulative_input_tokens, row.cumulative_output_tokens);
  return usd === null ? null : { basis: 'uncached', usd };
}

const liveCostLabels = { tracked: 'Tracked cost', adjusted: 'Cache-adjusted cost eq.', uncached: liveCostLabel };
const formatTrackedCost = cost => cost > 0 && cost < 0.01 ? '<$0.01' : `$${cost.toFixed(2)}`;
export function describeLiveCost({ basis, usd }) {
  return {
    label: liveCostLabels[basis],
    value: basis === 'tracked' ? formatTrackedCost(usd) : formatEstimatedCost(usd),
  };
}

export function summarizeLiveCosts(rows) {
  const totals = new Map();
  for (const row of rows) {
    const cost = liveLaneCost(row);
    if (!cost) continue;
    const total = totals.get(cost.basis) ?? { basis: cost.basis, usd: 0, count: 0 };
    totals.set(cost.basis, { ...total, usd: total.usd + cost.usd, count: total.count + 1 });
  }
  return ['tracked', 'adjusted', 'uncached'].flatMap(basis => {
    const total = totals.get(basis);
    if (!total || !Number.isFinite(total.usd)) return [];
    const { label, value } = describeLiveCost(total);
    return [{ label, value: total.count === rows.length ? value : `${value} (${total.count}/${rows.length} lanes)` }];
  });
}
export const benchmarkCostBasis = 'Gemini 4 Neon list-price API equivalent, not actual Copilot CLI spend. Per million tokens: $3 uncached input, $0.15 cached input, $15 output. Excludes infrastructure and grading.';
