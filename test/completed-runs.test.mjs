import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { validateCompletedRuns, validateCompletedRunsVerifiedAt } from '../fieldbook/completed-runs.mjs';
import { validateRunInventory } from '../site/run-registry.mjs';

const { completedRuns, completedRunsVerifiedAt, ...inventory } = JSON.parse(readFileSync(new URL('../site/runs.json', import.meta.url), 'utf8'));
const wind = completedRuns.find(row => row.id === 'completed-2026-12-19-wind-diaphragm-shear-1');
const preview = completedRuns.find(row => row.recipe === 'smoke5');
const diagnostic = completedRuns.find(row => row.recipe === 'smoke4diag');

test('dated backfill preserves the 34 independently validated legacy rows and reports only cleared precision', () => {
  assert.equal(validateRunInventory(inventory).length, 34);
  const rows = validateCompletedRuns(completedRuns);
  assert.equal(rows.filter(row => row.completedAt.startsWith('2026-12-19') && row.result === 'reported-final').length, 6);
  assert.deepEqual([wind.completedAt, wind.score], ['2026-12-19T02:57:00Z', 30.32]);
  assert.deepEqual(rows.filter(row => row.completedAt === '2026-12-18')
    .map(({ model, recipe, score }) => [model, recipe, score]), [88.59, 44.30, 38, 26.09, 30.63].map(score => ['opus-5.5', 'M3.5', score]));
  assert.throws(() => validateCompletedRuns([{ ...preview, recipe: 'M3.5' }]), /Invalid public completed run/);
});

test('completed-run verification metadata is a real UTC instant, not a result day', () => {
  assert.equal(validateCompletedRunsVerifiedAt(completedRunsVerifiedAt), completedRunsVerifiedAt);
  assert.ok(completedRunsVerifiedAt > wind.completedAt);
  for (const value of [undefined, '2026-12-19', '2026-12-19T04:12:59+01:00', '2026-02-30T03:12:59Z']) {
    assert.throws(() => validateCompletedRunsVerifiedAt(value), /verification timestamp/);
  }
});

test('Astra attempts remain distinct non-final replay values; retained Solve has no grade', () => {
  assert.deepEqual([preview, diagnostic].map(({ completedAt, result, score }) => [completedAt, result, score]), [
    ['2026-12-19', 'verifier-preview', 100], ['2026-12-19', 'diagnostic-replay', 100],
  ]);
  assert.notEqual(preview.id, diagnostic.id);
  for (const row of [preview, diagnostic]) {
    assert.throws(() => validateCompletedRuns([{ ...row, result: 'eligible-final' }]), /Invalid public completed run/);
  }
  const retained = { ...wind, result: 'retained-solve', score: null };
  assert.deepEqual(validateCompletedRuns([retained]), [retained]);
  assert.throws(() => validateCompletedRuns([{ ...retained, score: 0 }]), /Invalid public completed run/);
  assert.deepEqual(validateCompletedRuns([{ ...wind, result: 'eligible-final', score: 0 }])[0].score, 0);
});

test('rejects duplicate IDs, raw identifiers, non-public fields and values, and invalid dates', () => {
  assert.throws(() => validateCompletedRuns([wind, { ...wind, score: 31 }]), /row 2/);
  for (const override of [
    { sourceId: 'private' }, { id: 'completed-2026-12-19-wind-diaphragm-shear-aabbccdd' },
    { task: 'unknown-task' }, { model: 'not-allowlisted' }, { recipe: 'not-allowlisted' }, { model: null },
    { completedAt: '2026-12-19T03:57:00+01:00' }, { completedAt: '2026-12-19T02:57Z' },
    { completedAt: '2026-02-30' }, { score: '30.32' }, { score: 100.1 },
  ]) {
    assert.throws(() => validateCompletedRuns([{ ...wind, ...override }]), /row 1/);
  }
  const utcPreviousDay = { ...wind, completedAt: '2026-12-18T23:57:00Z' };
  assert.deepEqual(validateCompletedRuns([utcPreviousDay]), [utcPreviousDay]);
});
