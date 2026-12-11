import assert from 'node:assert/strict';
import test from 'node:test';
import { executionBrief, phaseStanding, planCards } from '../site/fieldbook.mjs';
import { nodes, milestones } from '../site/workflow.mjs';

test('brief distinguishes detached execution, chat, stale reports and no report', () => {
  const stamp = '2026-01-02T00:00:00Z';
  const now = Date.parse(stamp);
  const snapshot = execution => ({ statuses: { run: { status: 'running', execution, verifiedAt: stamp } } });
  assert.match(executionBrief(undefined, now), /unavailable/);
  assert.match(executionBrief({ statuses: {} }, now), /No active sealed/);
  assert.match(executionBrief(snapshot('chat'), now), /actual execution is unverified/);
  assert.match(executionBrief(snapshot('detached-host'), now), /underway on a host/);
  assert.match(executionBrief(snapshot('detached-host'), now + 86_400_000), /stale/);
});

test('maps existing public IDs without inventing phase results', () => {
  const ids = new Set([...nodes, ...milestones].map(([id]) => id));
  assert.ok(planCards.every(card => ids.has(card.id)));
  assert.deepEqual(planCards.filter(card => card.lane === 'branch').map(card => card.id), ['roof', 'seismic']);
  const phases = { seismic: { attempt: ['Title', 'Exploratory', 'running', '2026-01-02T00:00:00Z'] } };
  assert.equal(phaseStanding(phases, 'roof', 'attempt'), null);
  assert.equal(phaseStanding(phases, 'seismic', 'attempt', Date.parse('2026-01-03T00:00:00Z')).kind, 'stale');
});
