import assert from 'node:assert/strict';
import test from 'node:test';
import { filterRuns } from '../fieldbook/run-picker.mjs';

const entries = [
  { id: 'run-70', title: 'Routing trial', mentor: { label: 'M3.0' } },
  { id: 'run-07-baseline', title: 'Clearance review', variant: 'baseline', mentor: { label: 'M2.0' } },
  { id: 'run-07-candidate', title: 'Fresh-context repair', variant: 'candidate', mentor: { label: 'M2.1' } },
];
const label = entry => entry.id;

test('run search matches custom titles, exact run numbers, and arms without reordering entries', () => {
  assert.deepEqual(filterRuns(entries, 'RUN 07', label), entries.slice(1));
  assert.deepEqual(filterRuns(entries, '7 fresh CANDIDATE', label), [entries[2]]);
  assert.deepEqual(filterRuns(entries, 'm2.0 clearance', label), [entries[1]]);
  assert.deepEqual(filterRuns(entries, 'nonexistent title', label), []);
  assert.deepEqual(filterRuns(entries, '  ', label), entries);
});
