import assert from 'node:assert/strict';
import test from 'node:test';
import { provenanceFor, validateProvenance } from '../site/provenance.mjs';

test('only the explicitly approved alias and provenance values may be published', () => {
  const approved = provenanceFor('roof-governing');
  assert.equal(approved.reference, 'PLE-RUN:roof-001');
  assert.equal(provenanceFor('roof-gross-net').reference, 'PLE-RUN:roof-002');
  assert.equal(approved.identity, 'owner-verified');
  assert.equal(approved.coverage, 'solver-lineage-only');
  assert.equal(approved.trace, 'bounded-verified');
  assert.doesNotThrow(() => validateProvenance({ 'roof-governing': approved }));
  for (const changes of [
    { reference: 'PLE-RUN:roof-002' }, { reference: 'PLE-RUN:roof-003' }, { reference: null },
    { identity: 'independently-verified' }, { trace: 'verified' }, { coverage: 'full' }, { coverage: 'unavailable' },
    { evidenceClass: 'historical' }, { notes: 'arbitrary' },
  ]) assert.throws(() => validateProvenance({ 'roof-governing': { ...approved, ...changes } }));
  assert.throws(() => validateProvenance({ review: approved }));
});

test('unbound evidence types do not imply a run or trace verification', () => {
  for (const [id, evidenceClass] of [
    ['run', 'blind-run'], ['replay', 'diagnostic-replay'], ['roof-comparison', 'historical'],
    ['seismic-drawing-delivery-fictional', 'synthetic'], ['seismic-drawing-delivery-real', 'unknown'],
  ]) {
    assert.deepEqual(provenanceFor(id), { reference: null, evidenceClass, identity: 'unavailable', coverage: 'unavailable', trace: 'unavailable' });
  }
  assert.equal(provenanceFor('candidate').evidenceClass, 'not-applicable');
});
