import assert from 'node:assert/strict';
import test from 'node:test';
import { estimateTokenCost, formatTokenCost } from '../fieldbook/token-cost.mjs';

test('estimates input and output separately without treating missing counts as zero', () => {
  assert.equal(estimateTokenCost(1_000_000, 100_000), 4.5);
  assert.equal(formatTokenCost(3_338_562, 100_443), '~$11.52');
  assert.equal(formatTokenCost(0, 0), '~$0.00');
  assert.equal(formatTokenCost(0, 1), '<$0.01');
  assert.equal(formatTokenCost(null, 100_000), 'Unavailable');
  assert.equal(formatTokenCost(1_000_000, undefined), 'Unavailable');
});
