import assert from 'node:assert/strict';
import test from 'node:test';
import { projectDecisionBrief } from '../scripts/decision-brief.mjs';

const taskIndex = { tasks: [{ id: 'candidate' }] };
const now = Date.parse('2026-01-03T00:00:00Z');
const example = {
  verifiedAt: '2026-01-02T00:00:00Z',
  now: 'A review is complete.',
  next: 'Recommend checking the remaining evidence.',
  why: 'The result is known; transfer is not verified.',
  evidenceNeeded: 'An independent check of a fresh case.',
  taskId: 'candidate',
};

test('no cleared advisory means no public brief, never an illustrative fallback', () => {
  assert.equal(projectDecisionBrief(null, taskIndex, now), undefined);
  assert.deepEqual(projectDecisionBrief(example, taskIndex, now), example);
});

test('rejects unknown task links, future reports, and authorization or transcript fields', () => {
  for (const patch of [
    { taskId: 'private' }, { verifiedAt: '2026-01-04T00:00:00Z' }, { next: '' },
    { why: 'multiple\nlines' }, { approved: true }, { transcript: 'not for publication' },
  ]) assert.throws(() => projectDecisionBrief({ ...example, ...patch }, taskIndex, now));
});

test('accepts a complete public overview and rejects incomplete or invalid summaries', () => {
  const overview = { ...example, justDid: 'Closed the baseline.', context: 'This informs the next cycle.' };
  assert.deepEqual(projectDecisionBrief(overview, taskIndex, now), overview);
  assert.throws(() => projectDecisionBrief({ ...example, justDid: overview.justDid }, taskIndex, now));
  assert.throws(() => projectDecisionBrief({ ...overview, context: '\n' }, taskIndex, now));
});

test('changes must be a short public list attached to a complete overview', () => {
  const overview = { ...example, justDid: 'Closed the baseline.', context: 'This informs the next cycle.' };
  const changes = ['Added independent review.', 'Fixed the handoff.'];
  assert.deepEqual(projectDecisionBrief({ ...overview, changes }, taskIndex, now).changes, changes);
  for (const invalid of [[], 'Not a list', [''], [{ private: 'trace' }], Array(7).fill('Change')]) {
    assert.throws(() => projectDecisionBrief({ ...overview, changes: invalid }, taskIndex, now));
  }
  assert.throws(() => projectDecisionBrief({ ...example, changes }, taskIndex, now));
});
