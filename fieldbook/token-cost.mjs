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
export const liveCostBasis = 'Gemini 4 Neon list-price equivalent, not actual spend. Live telemetry does not include a cache split, so all input tokens are priced as uncached. This can overstate cost for cache-heavy runs. It is not a model-specific bill and excludes infrastructure and grading.';
export const benchmarkCostBasis = 'Gemini 4 Neon list-price API equivalent, not actual Copilot CLI spend. Per million tokens: $3 uncached input, $0.15 cached input, $15 output. Excludes infrastructure and grading.';
