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
  ].map(id => ({ id })) },
};
const check = data => validateRunCycles(data, fieldbook, Date.parse('2026-12-13T00:00:00Z'));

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
