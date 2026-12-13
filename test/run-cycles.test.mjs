import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { validateRunCycles } from '../scripts/run-cycles.mjs';

const load = () => JSON.parse(readFileSync(new URL('../site/run-cycles.json', import.meta.url)));
const fieldbook = {
  plan: { milestones: ['candidate-mentor-next-cycle', 'roof', 'seismic'].map(id => ({ id })), evidence: [] },
  taskIndex: { tasks: [] },
  decisionLog: { entries: [
    'cycle-one-scoring-closed-three-measured',
    'cycle-one-wind-load-direction-discrepancy-confirmed',
    'cycle-one-review-corrections-scoring-stopped-before-judge',
    'cycle-two-three-results-fresh-context-review-proposed',
    'cycle-two-wind-scored-below-baseline',
    'cycle-two-review-corrections-output-and-interview-frozen',
    'cycle-three-restarted-after-review-handoff-fix',
  ].map(id => ({ id })) },
};
const check = data => validateRunCycles(data, fieldbook, Date.parse('2026-12-13T02:00:00Z'));

test('cycle ledger distinguishes unmeasured from a measured zero', () => {
  const data = load();
  const rows = data.cycles[0].tasks;
  rows[0].score = 0;
  assert.equal(check(data).cycles[0].tasks[0].score, 0);
  rows[3].score = 0;
  assert.throws(() => check(data), /review-corrections/);
});

test('cycle ledger rejects private fields, unknown links, and duplicate tasks', () => {
  const data = load();
  const cycle = data.cycles[0];
  cycle.tasks[0].internalId = 'not-for-publication';
  assert.throws(() => check(data), /roof-deck-design/);
  delete cycle.tasks[0].internalId;
  cycle.links.push({ kind: 'plan', id: 'missing' });
  assert.throws(() => check(data), /public run cycle/);
  cycle.links.pop();
  cycle.tasks[1] = cycle.tasks[0];
  assert.throws(() => check(data), /seismic-diaphragm-shear/);
});

test('historical details preserve missing metrics and reject invalid phase breakdowns', () => {
  const data = load();
  const row = data.cycles[0].tasks[0];
  const phase = { phase: 'solve', calls: 3, inputTokens: null, outputTokens: 100, compactions: 0 };
  const details = { calls: 5, inputTokens: null, outputTokens: 120, compactions: 0,
    verifiedAt: row.outputFrozenAt ?? '2026-12-12T14:38:02Z', coverage: 'partial', phases: [phase] };
  row.details = details;
  assert.deepEqual(check(data).cycles[0].tasks[0].details, details);
  for (const invalid of [
    { rawTrace: 'private' }, { calls: 2 }, { inputTokens: 0.5 },
    { phases: [phase, phase] }, { verifiedAt: '2026-12-14T00:00:00Z' },
  ]) {
    row.details = { ...details, ...invalid };
    assert.throws(() => check(data), /roof-deck-design/);
  }
});
