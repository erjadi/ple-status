import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { benchmarkDisciplineSummary, benchmarkSummary, validateBenchmarks } from '../fieldbook/benchmarks.mjs';
import { publicDevTasks } from '../fieldbook/telemetry-schema.mjs';

const source = () => JSON.parse(readFileSync(new URL('../site/benchmarks.json', import.meta.url), 'utf8'));
const emptyBenchmark = () => {
  const data = source();
  Object.assign(data.benchmarks[0], { status: 'in-progress', tasks: {}, executionFailures: null });
  return data;
};

test('the in-progress benchmark does not imply scores or totals for pending tasks', () => {
  const { benchmarks: [entry] } = validateBenchmarks(emptyBenchmark());
  const summary = benchmarkSummary(entry);
  assert.equal(publicDevTasks.length, 29);
  assert.equal(entry.workspaceOnly.length, 12);
  assert.equal(summary.pairs, 0);
  assert.equal(summary.before, null);
  assert.equal(summary.spread, null);
  assert.equal(summary.delta, null);
  assert.deepEqual(summary.totals.calls, { count: 0, value: null });
});

test('paired means exclude workspace-only and pending attempts, and preserve verified no-ops and zeros', () => {
  const data = emptyBenchmark();
  const [entry] = data.benchmarks;
  entry.tasks = {
    'mv-conveyance-study': { before: 0, after: 12, wallSeconds: 100, compactions: 0 },
    'data-center-site-model': { before: 100, stage3: 'not-needed', wallSeconds: 50 },
    'engineers-estimate-check': { before: 10, after: 90, wallSeconds: 150 },
    'roof-deck-design': { before: 60 },
  };
  validateBenchmarks(data);
  const { pairs, before, after, delta, totals } = benchmarkSummary(entry);
  assert.deepEqual({ pairs, before, after, delta }, { pairs: 2, before: 50, after: 56, delta: 6 });
  assert.deepEqual(totals.wallSeconds, { count: 3, value: 300 });
  assert.deepEqual(totals.compactions, { count: 1, value: 0 });
  assert.equal(benchmarkSummary(entry).spread, 44);
  assert.equal(benchmarkSummary(entry, [{ id: 'mv-conveyance-study' }]).spread, null);
});

test('publication rejects unknown data, a separately scored no-op, and premature graded status', () => {
  for (const patch of [
    { tasks: { 'mv-conveyance-study': { raw_log: 'not public' } } },
    { tasks: { 'unknown-task': { before: 0 } } },
    { tasks: { 'mv-conveyance-study': { before: 50, after: 51, stage3: 'not-needed' } } },
    { tasks: { 'mv-conveyance-study': { before: 50, after: 51, stage3: 'rolled-back' } } },
    { tasks: { 'mv-conveyance-study': { before: 0, gradeHold: 'judge-pending' } } },
    { tasks: { 'fire-solve-convergence': { gradeHold: 'judge-pending' } } },
    { status: 'graded' },
  ]) {
    const data = emptyBenchmark();
    Object.assign(data.benchmarks[0], patch);
    assert.throws(() => validateBenchmarks(data), /Invalid public task data|missing scores/);
  }
});

test('Benchmark 1 calculates comparable means from all 17 standalone scores', () => {
  const [entry] = validateBenchmarks(source()).benchmarks;
  const result = benchmarkSummary(entry);
  assert.equal(result.pairs, 17);
  assert.equal(result.before.toFixed(4), '49.4155');
  assert.equal(result.after, result.before);
  assert.equal(result.delta, 0);
  assert.equal(entry.tasks['data-hall-mep-routing-offset'].before, 0);
  assert.equal(Object.values(entry.tasks).filter(row => row.gradeHold === 'judge-pending').length, 0);
  assert.equal(entry.workspaceOnly.length, 12);
  const expected = { Civil: '76.1478', Mechanical: '45.2920', Electrical: '46.3429', Structural: '30.9104' };
  for (const [discipline, mean] of Object.entries(expected)) {
    const result = benchmarkSummary(entry, publicDevTasks.filter(t => t.discipline === discipline));
    assert.equal(result.before.toFixed(4), mean);
  }
});

test('Stage-2 estimate weights paired discipline means rather than individual dev tasks', () => {
  const task = discipline => publicDevTasks.filter(t => t.discipline === discipline).map(({ id }) => id);
  const [mech1, mech2, mechExcluded] = task('Mechanical');
  const [electrical] = task('Electrical');
  const [civil, civilHeld] = task('Civil');
  const [structural, structuralPending] = task('Structural');
  const entry = {
    workspaceOnly: [mechExcluded],
    tasks: {
      [mech1]: { before: 0, after: 10 },
      [mech2]: { before: 20, after: 30 },
      [mechExcluded]: { before: 100, after: 100 },
      [electrical]: { before: 40, stage3: 'not-needed' },
      [civil]: { before: 60, after: 50 },
      [civilHeld]: { gradeHold: 'verifier-snapshot-error' },
      [structural]: { before: 100, stage3: 'rolled-back' },
      [structuralPending]: { before: 30 },
    },
  };
  const { groups, weighted } = benchmarkDisciplineSummary(entry);
  assert.deepEqual(groups.map(({ discipline, pairs, before, after }) => [discipline, pairs, before, after]), [
    ['Civil', 1, 60, 50], ['Electrical', 1, 40, 40], ['Mechanical', 2, 10, 20], ['Structural', 1, 100, 100],
  ]);
  assert.deepEqual(weighted, { before: 2090 / 56, after: 2230 / 56 });

  delete entry.tasks[structural];
  assert.equal(benchmarkDisciplineSummary(entry).weighted, null);
});

test('Benchmark 5 has complete execution metrics but excludes three verifier holds from paired grades', () => {
  const entry = validateBenchmarks(source()).benchmarks[4];
  const summary = benchmarkSummary(entry);
  const standalone = benchmarkSummary(entry, publicDevTasks.filter(t => !entry.liveEnvironment.includes(t.id)));
  assert.deepEqual(Object.entries(entry.tasks).filter(([, row]) => row.gradeHold).map(([id]) => id), [
    'backfeed-energization-reply', 'permission-to-operate-memo', 'pre-application-capacity-response',
  ]);
  assert.deepEqual([summary.pairs, summary.before.toFixed(2), summary.after.toFixed(2)], [26, '51.15', '51.08']);
  assert.deepEqual([standalone.pairs, standalone.before.toFixed(2), standalone.after.toFixed(2)], [17, '53.09', '53.33']);
  assert.deepEqual(summary.totals, {
    wallSeconds: { count: 29, value: 91174.564 },
    calls: { count: 29, value: 2664 },
    inputTokens: { count: 29, value: 332290515 },
    outputTokens: { count: 29, value: 5983106 },
    compactions: { count: 29, value: 0 },
  });
  assert.equal(Object.values(entry.tasks).reduce((sum, row) => sum + row.cachedInputTokens, 0), 313054055);
  assert.deepEqual([summary.apiCost.count, summary.apiCost.value.toFixed(2)], [29, '194.41']);
});

test('Benchmark 2 recomputes comparable means from the corrected live grades', () => {
  const [baseline, entry] = validateBenchmarks(source()).benchmarks;
  const live = publicDevTasks.filter(t => entry.liveEnvironment.includes(t.id));
  const standalone = publicDevTasks.filter(t => !entry.liveEnvironment.includes(t.id));
  assert.deepEqual(standalone.map(t => t.id), publicDevTasks.filter(t => !baseline.workspaceOnly.includes(t.id)).map(t => t.id));
  for (const [tasks, pairs, mean] of [[standalone, 17, '60.11'], [live, 8, '55.54'], [publicDevTasks, 25, '58.65']]) {
    const result = benchmarkSummary(entry, tasks);
    assert.equal(result.pairs, pairs);
    assert.equal(result.before.toFixed(2), mean);
    assert.equal(result.delta, 0);
  }
  assert.equal((benchmarkSummary(entry, standalone).before - benchmarkSummary(baseline).before).toFixed(2), '10.69');
  assert.deepEqual(live.filter(t => entry.tasks[t.id].gradeHold === 'verifier-snapshot-error').map(t => t.id).sort(), [
    'backfeed-energization-reply', 'permission-to-operate-memo', 'pre-application-capacity-response', 'solar-witness-test-package',
  ]);
  assert.deepEqual(['solar-supplemental-review', 'emergency-spillway-check', 'engineers-estimate-check', 'footing-settlement-verification']
    .map(id => entry.tasks[id].before), [88.30, 64.90, 54.30, 30.60]);
  assert.deepEqual(Object.keys(entry.tasks).filter(id => Object.hasOwn(entry.tasks[id], 'after')).sort(),
    ['les-mesh-resolution', 'seismic-diaphragm-shear']);
});

test('execution totals include all 29 tasks and preserve the difference between measured and unavailable tokens', () => {
  const { benchmarks } = validateBenchmarks(source());
  for (const [i, elapsed, workerTime, calls] of [[0, 2581, 39573.7, 1058], [1, 2866.1, 41980, 1130]]) {
    const entry = benchmarks[i];
    assert.equal(entry.wallSeconds, elapsed);
    assert.deepEqual(benchmarkSummary(entry).totals, {
      wallSeconds: { count: 29, value: workerTime },
      calls: { count: 29, value: calls },
      compactions: { count: 29, value: 0 },
      inputTokens: i === 1 ? { count: 29, value: 205460247 } : { count: 0, value: null },
      outputTokens: i === 1 ? { count: 29, value: 4157807 } : { count: 0, value: null },
    });
  }
});

test('Benchmark 3 keeps verified rollbacks in comparable pairs without counting them as repairs', () => {
  const entry = validateBenchmarks(source()).benchmarks[2];
  const live = publicDevTasks.filter(t => entry.liveEnvironment.includes(t.id));
  const standalone = publicDevTasks.filter(t => !entry.liveEnvironment.includes(t.id));
  const repaired = publicDevTasks.filter(t => entry.tasks[t.id].stage3 === 'applied');
  for (const [tasks, pairs, before, after] of [
    [publicDevTasks, 26, '48.28', '48.38'], [standalone, 17, '44.78', '44.78'],
    [live, 9, '54.89', '55.19'], [repaired, 11, '42.47', '42.72'],
  ]) {
    const result = benchmarkSummary(entry, tasks);
    assert.deepEqual([result.pairs, result.before.toFixed(2), result.after.toFixed(2)], [pairs, before, after]);
  }
  const outcomes = Object.values(entry.tasks);
  assert.equal(outcomes.filter(row => row.stage3 === 'rolled-back').length, 3);
  assert.equal(outcomes.filter(row => row.stage3 === 'not-needed').length, 15);
  assert.equal(outcomes.filter(row => row.gradeHold === 'verifier-snapshot-error').length, 3);
  assert.deepEqual(repaired.filter(({ id }) => entry.tasks[id].after !== entry.tasks[id].before).map(t => t.id),
    ['emergency-spillway-check']);
  const { totals } = benchmarkSummary(entry);
  assert.deepEqual(totals.inputTokens, { count: 29, value: 208228982 });
  assert.deepEqual(totals.outputTokens, { count: 29, value: 4152752 });
  assert.deepEqual(totals.compactions, { count: 29, value: 0 });
});

test('Benchmark 4 publishes paired grades and reconciles task execution metrics with whole-roster accounting', () => {
  const data = validateBenchmarks(source());
  const entry = data.benchmarks[3];
  const live = publicDevTasks.filter(t => entry.liveEnvironment.includes(t.id));
  const standalone = publicDevTasks.filter(t => !entry.liveEnvironment.includes(t.id));
  const repaired = publicDevTasks.filter(t => entry.tasks[t.id].stage3 === 'applied');
  for (const [tasks, pairs, before, after] of [
    [publicDevTasks, 25, '42.80', '42.77'], [standalone, 17, '37.74', '37.71'],
    [live, 8, '53.54', '53.54'], [repaired, 11, '48.27', '48.22'],
  ]) {
    const result = benchmarkSummary(entry, tasks);
    assert.deepEqual([result.pairs, result.before.toFixed(2), result.after.toFixed(2)], [pairs, before, after]);
  }
  const { totals, apiCost, delta } = benchmarkSummary(entry);
  assert.equal(delta.toFixed(2), '-0.03');
  assert.deepEqual(totals.inputTokens, { count: 29, value: 170621160 });
  assert.deepEqual(totals.outputTokens, { count: 29, value: 3617156 });
  assert.deepEqual(totals.compactions, { count: 29, value: 0 });
  assert.deepEqual(totals.wallSeconds, { count: 29, value: 44429.121 });
  assert.deepEqual(totals.calls, { count: 29, value: 1325 });
  assert.equal(entry.wallSeconds, 3875.811);
  assert.deepEqual([apiCost.count, apiCost.value.toFixed(2), (apiCost.value / apiCost.count).toFixed(2)], [29, '118.54', '4.09']);
  assert.equal(benchmarkSummary(entry, live).apiCost.count, 12);
  assert.deepEqual(repaired.filter(({ id }) => entry.tasks[id].after !== entry.tasks[id].before).map(t => t.id),
    ['frame-extension-method']);
  entry.aggregateTokens = { inputTokens: 170621160, outputTokens: 3617156, cachedInputTokens: 157047474 };
  assert.throws(() => validateBenchmarks(data), /Invalid aggregate tokens/);
  for (const row of Object.values(entry.tasks)) {
    for (const key of Object.keys(entry.aggregateTokens)) delete row[key];
  }
  validateBenchmarks(data);
  assert.deepEqual(benchmarkSummary(entry, live).totals.inputTokens, { count: 0, value: null });
  assert.deepEqual(benchmarkSummary(entry).totals.inputTokens, { count: 29, value: 170621160 });
});

test('benchmark durations accept milliseconds without allowing fractional call counts', () => {
  const data = emptyBenchmark();
  const [entry] = data.benchmarks;
  entry.wallSeconds = 12.3;
  entry.tasks['mv-conveyance-study'] = { wallSeconds: 12.345, calls: 1 };
  validateBenchmarks(data);
  entry.tasks['mv-conveyance-study'].calls = 1.2;
  assert.throws(() => validateBenchmarks(data), /Invalid public task data/);
  entry.tasks['mv-conveyance-study'] = { wallSeconds: 12.2501 };
  assert.throws(() => validateBenchmarks(data), /Invalid public task data/);
});

test('benchmark API equivalents use measured cache reads and divide by costed tasks', () => {
  const data = validateBenchmarks(source());
  const costs = data.benchmarks.map(entry => benchmarkSummary(entry).apiCost);
  assert.deepEqual(costs[0], { count: 0, value: null });
  assert.deepEqual(costs.slice(1).map(({ count, value }) => [count, value.toFixed(2), (value / count).toFixed(2)]),
    [[29, '146.21', '5.04'], [29, '148.07', '5.11'], [29, '118.54', '4.09'], [29, '194.41', '6.70']]);
  const row = data.benchmarks[1].tasks['mv-conveyance-study'];
  row.cachedInputTokens = row.inputTokens + 1;
  assert.throws(() => validateBenchmarks(data), /Invalid public task data/);
});

test('verifier holds cannot carry scores, overlap workspace-only, or excuse a missing standalone score', () => {
  for (const mutate of [
    entry => { entry.tasks['backfeed-energization-reply'].before = 0; },
    entry => { entry.workspaceOnly.push('backfeed-energization-reply'); },
    entry => { entry.tasks['roof-deck-design'] = { gradeHold: 'verifier-build-failed' }; },
    entry => { entry.tasks['roof-deck-design'] = { gradeHold: 'verifier-snapshot-error' }; },
    entry => { delete entry.tasks['roof-deck-design']; },
  ]) {
    const data = source();
    mutate(data.benchmarks[1]);
    assert.throws(() => validateBenchmarks(data), /Invalid public|missing scores/);
  }
  const data = source();
  data.benchmarks[1].tasks['backfeed-energization-reply'].gradeHold = 'verifier-build-failed';
  assert.equal(benchmarkSummary(validateBenchmarks(data).benchmarks[1]).pairs, 25);
});

test('Benchmarks accepts the same newly approved version pairs as Live', () => {
  const data = source();
  for (const recipe of ['M1.1', 'M2.0', 'M2.1', 'M3.0', 'M3.1', 'M3.2']) {
    for (const runner of ['Plumbline-v1.0', 'CopilotCLI-v1.0']) {
      Object.assign(data.benchmarks[0], { recipe, runner, solveThinking: 'xhigh' });
      assert.equal(validateBenchmarks(data), data);
    }
  }
  data.benchmarks[0].runner = 'CopilotCLI-v99.0';
  assert.throws(() => validateBenchmarks(data), /Invalid public Benchmark/);
});

test('interview disclosures use only distinct public task IDs', () => {
  const data = source();
  const [entry] = validateBenchmarks(data).benchmarks;
  assert.deepEqual(entry.interviews.flatMap(note => (note.taskLists ?? []).map(group => group.ids.length)),
    [21, 2, 13, 11, 6, 9, 12, 3, 2]);
  const list = entry.interviews.find(note => note.taskLists).taskLists[0].ids;
  const first = list[0];
  list[0] = 'private-task';
  assert.throws(() => validateBenchmarks(data), /Invalid public Benchmark/);
  list[0] = first;
  list.push(first);
  assert.throws(() => validateBenchmarks(data), /Invalid public Benchmark/);
});
