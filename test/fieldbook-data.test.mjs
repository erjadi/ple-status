import assert from 'node:assert/strict';
import test from 'node:test';
import { projectFieldbook } from '../scripts/fieldbook-data.mjs';
import { milestones, nodes } from '../site/workflow.mjs';

const now = Date.parse('2026-12-11T00:00:00Z');
const snapshot = { statuses: {} };
const phase = (status, verifiedAt) => ['Exploratory seismic attempt', 'Exploratory only; no score.', status, verifiedAt];
const phases = (status, verifiedAt) => ({ seismic: { 'seismic-exploratory-candidate-attempt': phase(status, verifiedAt) } });

test('projects exploratory execution without clearing gates or inventing a score', () => {
  const record = { task: 'roof', type: 'exploratory', solveStatus: 'complete',
    scoringSource: 'exploratory-local', identity: 'documented', coverage: 'unavailable' };
  const inventory = [{ ...record, alias: 'example', score: 0, scoreStatus: 'scored' },
    { ...record, alias: 'missing', score: null, scoreStatus: 'unscored' }];
  const out = projectFieldbook(snapshot, inventory, now, phases('running', '2026-12-10T23:33:36Z'));
  const index = new Map(out.plan.milestones.map(m => [m.id, m]));
  assert.equal(index.get('seismic-exploratory-candidate-attempt').status, 'executing');
  assert.equal(index.get('seismic-sealed-validation').status, 'waiting');
  assert.equal(index.get('candidate').status, 'waiting');
  assert.match(out.plan.situation.headline, /No active sealed run/);
  assert.deepEqual(out.inventory.map(({ alias, score, type }) => [alias, score, type]),
    [['example', 0, 'Exploratory'], ['missing', null, 'Exploratory']]);
  assert.deepEqual(out.plan.runs, []);
});

test('frozen exploratory output and a stale active report are not current execution', () => {
  for (const [state, expected] of [['running', 'waiting'], ['complete', 'done']]) {
    const out = projectFieldbook(snapshot, [], now, phases(state, '2026-12-09T23:00:00Z'));
    const attempt = out.plan.milestones.find(m => m.id === 'seismic-exploratory-candidate-attempt');
    assert.equal(attempt.status, expected);
    assert.match(attempt.statusNote, /Stale; last reported/);
    assert.doesNotMatch(out.plan.situation.headline, /Exploratory execution reported/);
  }
});

test('all research nodes and milestones stay addressable without crowding the plan', () => {
  const out = projectFieldbook(snapshot, []);
  const visible = new Set([...out.plan.milestones, ...out.plan.evidence].map(row => row.id));
  const index = new Map(out.taskIndex.tasks.map(row => [row.id, row]));
  for (const [id] of [...nodes, ...milestones]) {
    if (id === 'demo') continue;
    assert.equal(index.get(id).code, `PLE:${id}`);
    assert.ok(visible.has(id), id);
  }
  assert.equal(index.get('evaluator-controlled-offline-execution').parent, 'evaluator');
  assert.equal(index.get('run').status, 'unverified');
  assert.ok(out.taskIndex.relationships.some(([from, to]) => from === 'roof-register' && to === 'roof'));
  assert.ok(out.plan.milestones.length < out.taskIndex.tasks.length);
});
