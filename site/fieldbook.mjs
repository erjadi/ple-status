import { ttl } from './schema.mjs';

export const planCards = [
  { id: 'evaluator', title: 'Verify evaluator isolation', lane: 'shared', href: '#runs/evaluator', detail: 'Verify live mentor isolation and separate answer-key custody. Offline checks do not clear either requirement.' },
  { id: 'candidate-package-freeze', title: 'Freeze the shared candidate', lane: 'shared', href: '#runs/candidate/candidate-package-freeze', detail: 'Use the same frozen mentor and knowledge base for both tasks. Package identity is not behavioral validation.' },
  { id: 'candidate-run-manifest', title: 'Review the run manifest', lane: 'shared', href: '#runs/candidate/candidate-run-manifest', detail: 'Establish a comparable control and review the run manifest. Archived comparisons are descriptive unless comparability is established.' },
  { id: 'candidate', title: 'Shared readiness gate', lane: 'gate', href: '#runs/candidate', detail: 'Only after readiness is established can fresh authorization be sought. Historical admission does not authorize either branch.' },
  { id: 'roof', title: 'Roof', lane: 'branch', href: '#runs/roof/roof-review', phase: 'roof-exploratory-candidate-attempt', detail: 'Inspect the historical evidence, fictional checks and separately reported exploratory attempt.' },
  { id: 'seismic', title: 'Seismic', lane: 'branch', href: '#runs/seismic/seismic-review', phase: 'seismic-exploratory-candidate-attempt', detail: 'Inspect the read-only audits, fictional delivery check and separately reported exploratory attempt.' },
];

export function phaseStanding(phases, parent, id, now = Date.now()) {
  const phase = phases[parent]?.[id];
  if (!phase) return null;
  const [title, scope, status, verifiedAt] = phase;
  const stale = verifiedAt && now - Date.parse(verifiedAt) >= ttl;
  return { title, scope, status, verifiedAt, kind: stale ? 'stale' : status };
}

export function executionBrief(snapshot, now = Date.now()) {
  if (!snapshot) return 'Verified execution status is unavailable.';
  const report = snapshot.statuses.run;
  if (report && now - Date.parse(report.verifiedAt) >= ttl) return 'Fresh-run status is stale; current execution is unverified.';
  if (report?.status === 'running' && report.execution === 'detached-host') return 'A fresh blind PLE run was reported underway on a host.';
  if (report?.status === 'running' && report.execution === 'chat') return 'Fresh-run chat activity was reported; actual execution is unverified.';
  return 'No active sealed PLE run is reported.';
}
