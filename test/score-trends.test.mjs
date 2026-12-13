import assert from 'node:assert/strict';
import test from 'node:test';
import { compareScores, scoreEntries, scoreSegments, taskBalancedMean } from '../fieldbook/score-trends.mjs';

const panel = (id, tasks) => ({ id, number: 1, tasks: tasks.map(([task, score]) => ({
  task, score, evaluation: score === null ? 'not-started' : 'measured',
})) });

test('task-balanced mean weights tasks equally despite held repeats', () => {
  const { tasks } = panel('split', [['mechanical-repeat-1', 100], ['mechanical-repeat-2', null],
    ['seismic-repeat-1', 0], ['seismic-repeat-2', 20], ['seismic-repeat-3', 40]]);
  assert.equal(taskBalancedMean(tasks), 60);
  tasks[0] = { ...tasks[0], score: null, evaluation: 'not-started' };
  assert.equal(taskBalancedMean(tasks), null);
});

test('split-workflow counterparts compare measured repeat averages with the Baseline task', () => {
  const entries = scoreEntries([
    { ...panel('base', [['seismic-diaphragm-shear', 30]]), panel: 'split-workflow' },
    { ...panel('candidate', [['seismic-diaphragm-shear-repeat-1', 20], ['seismic-diaphragm-shear-repeat-2', 60],
      ['seismic-diaphragm-shear-repeat-3', null]]), panel: 'split-workflow' },
  ]);
  assert.deepEqual(compareScores(...entries).map(({ left, right, difference }) => [left, right, difference]), [[30, 40, 10]]);
});

test('chart preserves measured zero and individual repeats without bridging unmeasured runs', () => {
  const entries = scoreEntries([
    panel('a', [['roof-deck-design', 0]]),
    panel('b', [['roof-deck-design', null]]),
    panel('c', [['roof-deck-design', 20]]),
    panel('d', [['roof-deck-design-repeat-1', 35], ['roof-deck-design-repeat-2', 70]]),
    panel('e', [['roof-deck-design', 50]]),
    panel('f', [['wind-diaphragm-shear', 10]]),
    panel('g', [['roof-deck-design', 60]]),
  ]);
  assert.deepEqual(entries.flatMap(entry => entry.points.map(point => point.score)), [0, 20, 35, 70, 50, 10, 60]);
  assert.deepEqual(scoreSegments(entries, 'roof-deck-design').map(segment => segment.map(point => point.score)),
    [[0], [20], [50, 60]]);
});

test('comparison matches task and repeat identity and does not subtract missing scores', () => {
  const [left, right] = scoreEntries([
    panel('a', [['mechanical-repeat-1', 20], ['mechanical-repeat-2', null], ['wind-diaphragm-shear', 0]]),
    panel('b', [['mechanical-repeat-2', 80], ['mechanical-repeat-1', 30.1234], ['wind-diaphragm-shear', 0]]),
  ]);
  assert.deepEqual(compareScores(left, right).map(({ point, difference }) => [point.repeat, difference]), [
    [1, 10.1234], [null, 0], [2, null],
  ]);
});
