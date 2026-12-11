import assert from 'node:assert/strict';
import test from 'node:test';
import { scoreSeries, selectRuns, validateRunInventory } from '../site/run-registry.mjs';

const row = (alias, task, model, type, variant, scoreStatus, score) => ({
  alias: `PLE-RUN:${alias}`, task, model, type, variant, identity: 'owner-verified', coverage: 'unavailable', scoreStatus, score,
  solveStatus: 'complete', scoringSource: type === 'blind-mentor' ? 'mentor-frozen-local' : type === 'blind-harness' ? 'harness-local' : 'unavailable',
});
const rows = [
  row('example-a', 'roof', 'Model A', 'blind-harness', 'Control', 'scored', 0),
  row('example-b', 'roof', 'Model A', 'blind-mentor', 'Candidate', 'scored', 72),
  row('example-c', 'seismic', 'Model B', 'blind-harness', 'Candidate', 'unscored', null),
  row('example-d', 'roof', 'Model A', 'diagnostic-replay', 'Candidate', 'not-applicable', null),
  row('example-e', 'roof', 'Model A', 'fictional', 'Candidate', 'not-applicable', null),
];
const approval = Object.fromEntries(rows.map(({ alias, ...binding }) => [alias, binding]));
const data = runs => ({ version: 1, runs });

test('only approved run bindings and applicable scores pass validation', () => {
  assert.deepEqual(validateRunInventory(data([])), []);
  assert.throws(() => validateRunInventory(data(rows)));
  assert.deepEqual(validateRunInventory(data(rows), approval), rows);
  for (const invalid of [
    [...rows, rows[0]], [{ ...rows[0], model: 'Different model' }], [{ ...rows[0], notes: 'extra field' }],
    [{ ...rows[0], score: null }], [{ ...rows[2], score: 0 }], [{ ...rows[3], score: 72, scoreStatus: 'scored' }],
    [{ ...rows[4], score: 0 }], [{ ...rows[1], score: 101 }], [{ ...rows[1], score: 71 }],
    [{ ...rows[1], scoringSource: 'harness-local' }],
  ]) assert.throws(() => validateRunInventory(data(invalid), approval));
});

test('table filters feed the same official series, with measured zero and null distinct', () => {
  const filters = { task: 'roof', model: 'Model A' };
  const order = { key: 'score', descending: true };
  const filtered = selectRuns(rows, filters, order);
  assert.deepEqual(filtered.map(({ score }) => score), [72, 0, null, null]);
  assert.deepEqual(scoreSeries(filtered).map(({ score }) => score), [72, 0]);
  assert.deepEqual(scoreSeries(selectRuns(rows, { ...filters, type: 'diagnostic-replay' }, order)), []);
  assert.deepEqual(selectRuns(rows, { variant: 'Candidate', scoreStatus: 'unscored' }, order), [rows[2]]);
});

test('a scored exploratory attempt is a single inventory row outside the blind series', () => {
  const attempt = { ...row('example-f', 'roof', 'Unknown', 'exploratory', 'Candidate', 'scored', 28.5714),
    scoringSource: 'exploratory-local' };
  const { alias, ...binding } = attempt;
  assert.deepEqual(validateRunInventory(data([attempt]), { [alias]: binding }), [attempt]);
  assert.deepEqual(scoreSeries([attempt]), []);
});
