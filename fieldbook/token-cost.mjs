// Google Cloud Gemini 4 Neon, global standard list rates (USD per million tokens).
export const tokenPrice = { input: 3, output: 15, source: 'https://cloud.google.com/model-garden/pricing' };

export function estimateTokenCost(input, output) {
  if (![input, output].every(value => Number.isSafeInteger(value) && value >= 0)) return null;
  return (input * tokenPrice.input + output * tokenPrice.output) / 1_000_000;
}

export function formatTokenCost(input, output) {
  const cost = estimateTokenCost(input, output);
  if (cost === null) return 'Unavailable';
  return cost > 0 && cost < 0.01 ? '<$0.01' : `~$${cost.toFixed(2)}`;
}

export const tokenCostBasis = 'Gemini 4 Neon list-price equivalent for recorded tokens: USD $3 per million input and $15 per million output. Partial logs estimate only the recorded portion. No cache discounts, infrastructure, or separately tracked grading costs. Not actual spend.';
