import assert from 'node:assert/strict';
import test from 'node:test';
import { applyHandoff, validateSnapshot } from '../site/schema.mjs';
import { edges, lanes, milestones, nextSteps, nodeReference, nodes, referenceQuery, roofEvidenceIds } from '../site/workflow.mjs';

const empty = { version: 1, revision: 0, statuses: {} };
const base = { node: 'run', status: 'running', execution: 'detached-host', verifiedAt: '2025-01-01T00:00:00Z' };
const event = (overrides = {}) => `PLE_STATUS_V1 ${JSON.stringify({ ...base, ...overrides })}`;

test('applies ordered verified events; exact duplicates are idempotent', () => {
  const one = applyHandoff(empty, event());
  assert.equal(one.revision, 1);
  assert.equal(one.statuses.run.execution, 'detached-host');
  assert.equal(applyHandoff(one, event()), one);
  assert.throws(() => applyHandoff(one, event({ verifiedAt: '2024-12-31T00:00:00Z' })));
  assert.throws(() => applyHandoff(one, event({ execution: 'chat' })));
  const two = applyHandoff(one, event({ status: 'complete', execution: 'none', verifiedAt: '2025-01-01T01:00:00Z' }));
  assert.equal(two.revision, 2);
  assert.equal(two.statuses.run.status, 'complete');
  assert.deepEqual(empty.statuses, {});
});

test('rejects unexpected input rather than persisting a public projection', () => {
  for (const input of [
    event({ notes: 'arbitrary-text' }), event({ node: 'unknown' }), event({ status: 'ready' }),
    event({ node: 'demo' }), event({ node: 'admission' }), event({ execution: 'none' }),
    event({ status: 'complete' }), event({ verifiedAt: '2025-02-30T00:00:00Z' }),
    event({ verifiedAt: '9999-01-01T00:00:00Z' }), event().replace('"node":', '"\\u006eode":'),
    event().replace('"execution":', '"status":'), `${event()} trailing`,
  ]) assert.throws(() => applyHandoff(empty, input));
  assert.throws(() => validateSnapshot({ ...empty, statuses: { run: { ...base } } }));
  assert.throws(() => validateSnapshot({ ...empty, privateNotes: '' }));
  assert.throws(() => validateSnapshot(empty, true));
  assert.doesNotThrow(() => applyHandoff(empty, event({ node: 'demo', status: 'planned', execution: 'none' })));
});

test('graph relationships resolve and only the explicit gate admits a fresh run', () => {
  const ids = new Set(nodes.map(([id]) => id));
  assert.equal(ids.size, nodes.length);
  assert.ok(nodes.every(([, col]) => lanes[col]));
  assert.ok(edges.every(([a, b, reason]) => ids.has(a) && ids.has(b) && reason));
  assert.deepEqual(new Set(Object.keys(nextSteps)), ids);
  assert.deepEqual(edges.filter(([, , , kind]) => kind === 'feedback').map(([from, to]) => [from, to]), [['next', 'candidate']]);
  assert.deepEqual(edges.filter(([, to]) => to === 'run').map(([from]) => from), ['admission']);
});

test('seismic audits accept separate chat or completion reports and feed the umbrella node', () => {
  const audits = ['seismic-traceability', 'seismic-calculation-report', 'seismic-drawing-delivery', 'seismic-source-conflict'];
  assert.deepEqual(edges.filter(([, to]) => to === 'seismic').map(([from]) => from), audits);
  let snapshot = empty;
  for (const node of audits) {
    assert.throws(() => applyHandoff(snapshot, event({ node })));
    assert.equal(applyHandoff(snapshot, event({ node, execution: 'chat' })).statuses[node].execution, 'chat');
    snapshot = applyHandoff(snapshot, event({ node, status: 'complete', execution: 'none' }));
  }
  assert.deepEqual(Object.keys(snapshot.statuses), audits);
  assert.equal(snapshot.revision, 4);
});

test('fictional validation never updates the actual-task milestone', () => {
  const toy = 'seismic-drawing-delivery-fictional';
  const real = 'seismic-drawing-delivery-real';
  const snapshot = applyHandoff(empty, event({ node: toy, status: 'complete', execution: 'none' }));
  assert.equal(snapshot.statuses[toy].status, 'complete');
  assert.equal(snapshot.statuses[real], undefined);
  assert.equal(applyHandoff(snapshot, event({ node: real })).statuses[real].execution, 'detached-host');
  assert.throws(() => applyHandoff(snapshot, event({ node: 'seismic-drawing-delivery-fix' })));
  assert.throws(() => applyHandoff(snapshot, event({ node: 'seismic-drawing-delivery-result' })));
});

test('roof evidence reaches the shared candidate decision without bypassing admission', () => {
  assert.equal(roofEvidenceIds.length, 5);
  for (const id of roofEvidenceIds) assert.ok(edges.some(([from, to]) => from === id && to === 'roof'));
  for (const branch of ['roof', 'seismic']) {
    assert.ok(edges.some(([from, to]) => from === branch && to === 'candidate'));
  }
});

test('chat references resolve to unique bare node and milestone IDs without changing event payloads', () => {
  const ids = [...nodes, ...milestones].map(([id]) => id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) {
    assert.match(id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    assert.equal(referenceQuery(` ${nodeReference(id).toUpperCase()} `), id);
    assert.equal(referenceQuery(id), id);
  }
  assert.throws(() => applyHandoff(empty, event({ node: nodeReference('run') })));
});

test('roof register prototype records chat activity independently of the completed review and fresh verification', () => {
  const review = applyHandoff(empty, event({ node: 'roof-register', status: 'complete', execution: 'none' }));
  const prototype = applyHandoff(review, event({ node: 'roof-register-fictional', execution: 'chat' }));
  assert.equal(prototype.statuses['roof-register'].status, 'complete');
  assert.equal(prototype.statuses['roof-register-fictional'].execution, 'chat');
  assert.equal(prototype.statuses.run, undefined);
  const diagnostic = applyHandoff(prototype, event({ node: 'roof-register-diagnostic', execution: 'chat' }));
  assert.equal(diagnostic.statuses['roof-register-diagnostic'].status, 'running');
  assert.equal(diagnostic.statuses['roof-register-fictional'], prototype.statuses['roof-register-fictional']);
  assert.equal(diagnostic.statuses.run, undefined);
  assert.throws(() => applyHandoff(review, event({ node: 'roof-register-diagnostic' })));
  assert.throws(() => applyHandoff(review, event({ node: 'roof-register-fictional' })));
  assert.throws(() => applyHandoff(review, event({ node: 'roof-register-real', execution: 'chat' })));
});

test('candidate preparation reports do not mark a build or fresh run as started', () => {
  let snapshot = empty;
  for (const node of ['candidate-fictional-controls', 'candidate-run-manifest']) {
    snapshot = applyHandoff(snapshot, event({ node, execution: 'chat' }));
    assert.equal(snapshot.statuses[node].status, 'running');
    assert.throws(() => applyHandoff(empty, event({ node })));
  }
  for (const id of ['candidate', 'admission', 'run']) assert.equal(snapshot.statuses[id], undefined);
  const frozen = applyHandoff(snapshot, event({ node: 'candidate-package-freeze', status: 'complete', execution: 'none' }));
  assert.equal(frozen.statuses['candidate-package-freeze'].status, 'complete');
  assert.equal(frozen.statuses['candidate-run-manifest'].status, 'running');
  for (const id of ['candidate', 'admission', 'run']) assert.equal(frozen.statuses[id], undefined);
});

test('surrogate isolation completion does not update evaluator or synthetic gate status', () => {
  const evaluator = applyHandoff(empty, event({ node: 'evaluator', execution: 'chat' }));
  const surrogate = applyHandoff(evaluator, event({ node: 'evaluator-surrogate-isolation', status: 'complete', execution: 'none' }));
  assert.equal(surrogate.statuses['evaluator-surrogate-isolation'].status, 'complete');
  assert.equal(surrogate.statuses.evaluator, evaluator.statuses.evaluator);
  assert.equal(surrogate.statuses.synthetic, undefined);
});

test('fictional interpretation fixture preparation leaves requirements and candidate status unchanged', () => {
  const prior = applyHandoff(empty, event({ node: 'requirements', status: 'complete', execution: 'none' }));
  const next = applyHandoff(prior, event({ node: 'requirements-interpretation-fixture', execution: 'chat' }));
  assert.equal(next.statuses['requirements-interpretation-fixture'].execution, 'chat');
  assert.equal(next.statuses.requirements, prior.statuses.requirements);
  for (const id of ['candidate', 'synthetic', 'run']) assert.equal(next.statuses[id], undefined);
  assert.throws(() => applyHandoff(prior, event({ node: 'requirements-interpretation-fixture' })));
});
