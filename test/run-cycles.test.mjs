import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { validateRunCycles } from '../scripts/run-cycles.mjs';
import { scoreEntries } from '../fieldbook/score-trends.mjs';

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
    'cycle-three-seismic-scored-cross-family-review-underway',
    'cycle-four-long-context-baseline-selected',
    'cycle-five-wave-one-retain-long-context-baseline',
    'cross-domain-frozen-mentor-v2-confirmed',
    'run-twelve-twelve-baseline-starts-on-new-tasks',
    'run-seven-baseline-grading-complete',
    'run-seven-all-three-targeted-edits-rolled-back',
  ].map(id => ({ id })) },
};
const check = data => validateRunCycles(data, fieldbook, Date.parse('2026-12-15T22:57:00Z'));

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
    { phases: [phase, phase] }, { verifiedAt: '2026-12-15T22:58:00Z' },
  ]) {
    row.details = { ...details, ...invalid };
    assert.throws(() => check(data), /roof-deck-design/);
  }
});

test('paired arms share their cycle number but have distinct identities and complete three-task panels', () => {
  const data = load();
  const { cycles } = check(data);
  const [control, treatment] = cycles.filter(cycle => cycle.number === 4);
  assert.notEqual(control.id, treatment.id);
  assert.deepEqual([control.arm, treatment.arm], ['A', 'B']);
  assert.equal(control.tasks.length, 3);
  assert.equal(treatment.tasks.find(row => row.task === 'roof-deck-design').score, 84.5703);
  treatment.arm = control.arm;
  assert.throws(() => check(data), /Invalid public run cycle/);
  treatment.arm = 'B';
  treatment.tasks.pop();
  assert.throws(() => check(data), /Invalid public run cycle/);
});

test('the unnumbered cross-domain panel does not consume the next structural cycle number', () => {
  const data = load();
  const next = { ...data.cycles.find(cycle => cycle.number === 3), id: 'run-31', number: 31 };
  data.cycles.push(next);
  const crossDomain = check(data).cycles.find(cycle => cycle.id === 'cross-domain-baseline');
  assert.equal(crossDomain.number, null);
  assert.deepEqual(crossDomain.tasks.map(row => row.score), [100, 35.4756, 38.5714]);
  crossDomain.tasks[0] = next.tasks[0];
  assert.throws(() => check(data), /cross-domain-baseline\/data-center-site-model/);
});

test('Run 27 publishes four complete repeat groups without implying a concurrent comparison', () => {
  const data = load();
  const entry = scoreEntries(check(data).cycles).find(row => row.id === 'run-27');
  assert.equal(entry.label, 'Run 27 · M3.0 proof');
  assert.equal(entry.variant, undefined);
  assert.equal(entry.points.length, 12);
  assert.equal(scoreEntries(data.cycles).filter(row => row.number === null || row.number <= 27)
    .reduce((count, row) => count + row.points.length, 0), 252);
  const groups = Map.groupBy(entry.points, point => point.task);
  assert.deepEqual([...groups].map(([task, rows]) => [task, rows.map(row => row.score)]), [
    ['data-hall-mep-routing', [92.6, 92.8, 89.7]],
    ['data-hall-mep-routing-offset', [96.3, 96.2, 0]],
    ['wind-diaphragm-shear', [33.3, 33.3, 28.9]],
    ['seismic-diaphragm-shear', [29.4, 29.4, 29.4]],
  ]);
  const published = data.cycles.find(row => row.id === 'run-27');
  published.variant = 'baseline';
  assert.throws(() => check(data), /Invalid public run cycle/);
});

test('Run 28 preserves the three paired Seismic grades without counting draft grades as new attempts', () => {
  const data = load();
  const entry = scoreEntries(check(data).cycles).find(row => row.id === 'run-28');
  assert.equal(entry.label, 'Run 28 · M3.0.1 proof');
  assert.equal(entry.points.length, 9);
  assert.deepEqual(entry.tasks.filter(row => row.draftScore != null).map(row => [row.draftScore, row.score]),
    [[32.9, 31.8], [30.6, 29.4], [32.9, 31.8]]);
  assert.deepEqual(entry.points.map(row => row.score), [96.4, 94.5, 96.3, 34.4, 31.1, 27.8, 31.8, 29.4, 31.8]);
  const row = data.cycles.find(cycle => cycle.id === 'run-28').tasks.at(-1);
  row.draftScore = 101;
  assert.throws(() => check(data), /run-28\/seismic-diaphragm-shear-repeat-3/);
  Object.assign(row, { draftScore: 32.9, score: null, evaluation: 'pending' });
  assert.throws(() => check(data), /run-28\/seismic-diaphragm-shear-repeat-3/);
});

test('Run 29 preserves six equal-score checkpoint pairs and counts only 21 individual attempts', () => {
  const entries = scoreEntries(check(load()).cycles);
  const run = entries.find(entry => entry.id === 'run-29');
  assert.equal(run.label, 'Run 29 · M3.1 proof');
  assert.equal(run.points.length, 21);
  assert.equal(entries.filter(row => row.number === null || row.number <= 29)
    .reduce((count, row) => count + row.points.length, 0), 282);
  assert.deepEqual(run.tasks.filter(row => row.draftScore != null).map(row => [row.task, row.draftScore, row.score]), [
    ['roof-deck-design-repeat-1', 32.9, 32.9], ['roof-deck-design-repeat-3', 35.7, 35.7],
    ['division-26-specifications-repeat-1', 34.9, 34.9],
    ['seismic-diaphragm-shear-repeat-1', 30.6, 30.6], ['seismic-diaphragm-shear-repeat-2', 32.9, 32.9],
    ['seismic-diaphragm-shear-repeat-3', 31.8, 31.8],
  ]);
  assert.deepEqual(run.points.filter(point => point.task === 'review-corrections').map(point => point.score), [34.2, 32.8, 34.2]);
});

test('Run 30 counts 18 attempts and records gains only on the three measured Division 26 pairs', () => {
  const entries = scoreEntries(check(load()).cycles);
  const run = entries.find(entry => entry.id === 'run-30');
  assert.equal(run.label, 'Run 30 · M3.2 proof');
  assert.equal(run.points.length, 18);
  assert.equal(entries.reduce((count, row) => count + row.points.length, 0), 300);
  const pairs = run.tasks.filter(row => row.draftScore != null);
  assert.equal(pairs.length, 14);
  assert.equal(Math.min(...pairs.map(row => row.score - row.draftScore)), 0);
  assert.deepEqual(pairs.filter(row => row.score !== row.draftScore).map(row => [row.task, row.draftScore, row.score]), [
    ['division-26-specifications-repeat-1', 30.7, 33.2],
    ['division-26-specifications-repeat-2', 31, 32.4],
    ['division-26-specifications-repeat-3', 47.1, 48.1],
  ]);
  assert.deepEqual(run.points.filter(point => point.task === 'data-hall-device-takeoff').map(point => point.score), [93.2, 27.8, 36.5]);
  assert.equal(run.tasks[0].draftScore, undefined);
});

test('named structural comparisons require a distinct baseline followed by its candidate', () => {
  const data = load();
  const pair = check(data).cycles.filter(entry => entry.number === 6);
  assert.deepEqual(pair.map(entry => entry.variant), ['baseline', 'candidate']);
  pair[1].variant = 'baseline';
  assert.throws(() => check(data), /Invalid public run cycle/);
});

test('the standalone FreeHand pilot cannot have a candidate and Wind repeats must align', () => {
  const data = load();
  const pilotIndex = data.cycles.findIndex(cycle => cycle.id === 'run-13-freehand');
  const pilot = data.cycles[pilotIndex];
  data.cycles.splice(pilotIndex + 1, 0, { ...pilot, id: 'run-13-candidate', variant: 'candidate' });
  assert.throws(() => check(data), /Invalid public run cycle/);
  data.cycles.splice(pilotIndex + 1, 1);
  const wind = data.cycles.find(cycle => cycle.id === 'run-14-candidate');
  [wind.tasks[0], wind.tasks[1]] = [wind.tasks[1], wind.tasks[0]];
  assert.throws(() => check(data), /run-14-candidate\/wind-diaphragm-shear-repeat-1/);
});

test('RegV2 is a standalone trial that retains its measured zero', () => {
  const data = load();
  const trial = check(data).cycles.find(cycle => cycle.id === 'run-16-regv2');
  assert.equal(trial.tasks.length, 12);
  assert.equal(trial.tasks[4].task, 'seismic-diaphragm-shear-repeat-5');
  assert.equal(trial.tasks[4].evaluation, 'measured');
  assert.equal(trial.tasks[4].score, 0);
  data.cycles.splice(data.cycles.indexOf(trial) + 1, 0, { ...trial, id: 'run-16-candidate', variant: 'candidate' });
  assert.throws(() => check(data), /Invalid public run cycle/);
});

test('MV SpatialAudit preserves the larger Candidate roster and its unscored attempt', () => {
  const data = load();
  const [baseline, candidate] = check(data).cycles.filter(cycle => cycle.number === 19);
  assert.equal(baseline.tasks.length, 3);
  assert.equal(candidate.tasks.filter(row => row.evaluation === 'measured').length, 8);
  assert.equal(candidate.tasks[8].score, null);
  candidate.tasks.pop();
  assert.throws(() => check(data), /Invalid public run cycle/);
});

test('mixed variants preserve distinct Roof repeats and require matched panels', () => {
  const data = load();
  const [baseline, candidate] = check(data).cycles.filter(entry => entry.number === 7);
  assert.deepEqual(baseline.tasks.slice(0, 2).map(row => row.task),
    ['roof-deck-design-repeat-1', 'roof-deck-design-repeat-2']);
  const repeat = candidate.tasks[1];
  candidate.tasks[1] = candidate.tasks[0];
  assert.throws(() => check(data), /run-07-candidate\/roof-deck-design-repeat-2/);
  candidate.tasks[1] = repeat;
  delete candidate.panel;
  assert.throws(() => check(data), /Invalid public run cycle/);
});

test('cross-family comparisons keep an unmeasured timeout in the matched panel', () => {
  const data = load();
  const [baseline, candidate] = check(data).cycles.filter(entry => entry.number === 8);
  assert.deepEqual(candidate.tasks.map(row => row.task), baseline.tasks.map(row => row.task));
  const mechanical = candidate.tasks[2];
  assert.equal(mechanical.output, 'held');
  assert.equal(mechanical.score, null);
  mechanical.score = 0;
  assert.throws(() => check(data), /run-08-candidate\/heat-rejection-life-cycle-cost/);
});

test('two blocks share a run number without mixing their tasks or variants', () => {
  const data = load();
  const blocks = check(data).cycles.filter(entry => entry.number === 10);
  assert.deepEqual(blocks.map(entry => [entry.panel, entry.variant]), [
    ['mechanical-repeats', 'baseline'], ['mechanical-repeats', 'candidate'],
    ['structural-units', 'baseline'], ['structural-units', 'candidate'],
  ]);
  blocks[3].tasks[0] = blocks[1].tasks[0];
  assert.throws(() => check(data), /run-10-structural-candidate\/seismic-repeat-1/);
});
