import assert from 'node:assert/strict';
import test from 'node:test';
import { phaseCounts, phaseRegistry, validatePhases } from '../site/phases.mjs';
import { applyHandoff } from '../site/schema.mjs';
import { edges, nodes } from '../site/workflow.mjs';

test('mixed child phases retain independent counts without becoming workflow vertices or V1 targets', () => {
  const mixed = ['running', 'running', 'running', 'blocked', 'not-started'].map(status => ['', '', status, null]);
  assert.deepEqual(phaseCounts(mixed), [['running', 3], ['blocked', 1], ['not-started', 1]]);
  assert.deepEqual(phaseCounts(Object.values(phaseRegistry.evaluator)), [
    ['running', 1], ['blocked', 2], ['failed', 2], ['complete', 6],
  ]);
  assert.deepEqual(phaseCounts(Object.values(phaseRegistry.diagnostic)), [['complete', 4]]);
  assert.deepEqual(phaseCounts(Object.values(phaseRegistry.candidate)), [['running', 1], ['not-started', 4], ['unverified', 1], ['complete', 6]]);
  assert.deepEqual(phaseCounts(Object.values(phaseRegistry.fixtures)), [['not-started', 1]]);
  assert.deepEqual(phaseCounts(Object.values(phaseRegistry.roof)), [['complete', 4]]);
  assert.deepEqual(phaseCounts(Object.values(phaseRegistry.seismic)), [['complete', 4]]);
  for (const id of Object.values(phaseRegistry).flatMap(Object.keys)) {
    assert.ok(!nodes.some(([node]) => node === id) && !edges.some(([a, b]) => a === id || b === id));
    assert.throws(() => applyHandoff({ version: 1, revision: 0, statuses: {} },
      `PLE_STATUS_V1 {"node":"${id}","status":"complete","execution":"none","verifiedAt":"2025-01-01T00:00:00Z"}`));
  }
});

test('phase registry rejects unapproved parent, ID and status changes', () => {
  const id = 'evaluator-live-mentor-isolation';
  const changed = [...phaseRegistry.evaluator[id]];
  changed[2] = 'complete';
  assert.throws(() => validatePhases({ evaluator: { [id]: changed } }));
  assert.throws(() => validatePhases({ evaluator: { 'evaluator-unknown': changed } }));
  assert.throws(() => validatePhases({ run: phaseRegistry.evaluator }));
});
