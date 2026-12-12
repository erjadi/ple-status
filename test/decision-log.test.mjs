import assert from 'node:assert/strict';
import test from 'node:test';
import { projectDecisionLog } from '../scripts/decision-log.mjs';

const fieldbook = {
  plan: { milestones: [{ id: 'candidate' }], evidence: [{ id: 'ev-candidate' }, { id: 'roof-register' }] },
  taskIndex: { tasks: [{ id: 'roof' }, { id: 'candidate' }, { id: 'roof-register' }] },
};
const now = Date.parse('2026-01-03T00:00:00Z');
const older = { id: 'review', verifiedAt: '2026-01-01T10:00:00Z', kind: 'update',
  title: 'Review complete', summary: 'The result still needs independent verification.',
  links: [{ kind: 'task', id: 'roof' }, { kind: 'evidence', id: 'ev-candidate' }] };
const newer = { id: 'next-check', verifiedAt: '2026-01-02T10:00:00Z', kind: 'recommendation',
  title: 'Check the result', summary: 'Seek a separate independent check.',
  links: [{ kind: 'plan', id: 'candidate' }] };

test('empty logs stay empty and cleared entries retain stable IDs in newest-first order', () => {
  assert.deepEqual(projectDecisionLog({ version: 1, entries: [] }, fieldbook, now).entries, []);
  const entries = [older, newer];
  assert.deepEqual(projectDecisionLog({ version: 1, entries }, fieldbook, now).entries, [newer, older]);
  assert.deepEqual(entries, [older, newer]);
});

test('rejects duplicate IDs, mis-typed links, URLs, future timestamps, and authority fields', () => {
  for (const entries of [[older, older], ...[
    { links: [{ kind: 'plan', id: 'ev-candidate' }] },
    { links: [{ kind: 'task', id: 'https://example.test/roof' }] },
    { verifiedAt: '2026-01-04T00:00:00Z' }, { kind: 'approval' }, { approved: true },
  ].map(patch => [{ ...newer, ...patch }])]) {
    assert.throws(() => projectDecisionLog({ version: 1, entries }, fieldbook, now));
  }
});

test('links tasks through their canonical Plan or evidence records when available', () => {
  const entry = { ...newer, links: [{ kind: 'task', id: 'candidate' }, { kind: 'task', id: 'roof-register' }] };
  const out = projectDecisionLog({ version: 1, entries: [entry] }, fieldbook, now);
  assert.deepEqual(out.entries[0].links, [{ kind: 'plan', id: 'candidate' }, { kind: 'evidence', id: 'roof-register' }]);
  assert.equal(entry.links[0].kind, 'task');
});
