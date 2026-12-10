import { milestones, nodes } from './workflow.mjs';

const approvedAliases = new Map([
  ['roof-governing', 'PLE-RUN:roof-001'],
  ['roof-gross-net', 'PLE-RUN:roof-002'],
]);

const publicRecords = {
  'roof-governing': { reference: 'PLE-RUN:roof-001', evidenceClass: 'blind-run', identity: 'owner-verified', coverage: 'solver-lineage-only', trace: 'bounded-verified' },
  'roof-gross-net': { reference: 'PLE-RUN:roof-002', evidenceClass: 'blind-run', identity: 'owner-verified', coverage: 'solver-lineage-only', trace: 'bounded-verified' },
};

const categories = new Map([
  ['run', 'blind-run'],
  ['replay', 'diagnostic-replay'],
  ['synthetic', 'synthetic'],
  ['roof-register-diagnostic', 'synthetic'],
  ['candidate-fictional-controls', 'synthetic'],
  ['candidate-run-manifest', 'not-applicable'],
  ['candidate-package-freeze', 'not-applicable'],
  ['evaluator-surrogate-isolation', 'synthetic'],
  ['requirements-interpretation-fixture', 'not-applicable'],
  ['historical', 'historical'],
  ['roof-comparison', 'historical'],
  ['demo', 'not-applicable'],
  ['fictional', 'not-applicable'],
]);
const kinds = new Map(nodes.map(([id, , , , , kind]) => [id, kind]));
const milestoneIds = new Set(milestones.map(([id]) => id));

export const provenanceLabels = {
  evidenceClass: {
    'blind-run': 'Blind run', 'diagnostic-replay': 'Diagnostic replay', synthetic: 'Synthetic',
    historical: 'Historical', unknown: 'Unknown', 'not-applicable': 'Not applicable',
  },
  identity: {
    documented: 'Documented; not independently verified against an artifact',
    'owner-verified': 'Artifact identity verified by the evidence owner',
    unavailable: 'No public run identity verification', 'not-applicable': 'Not applicable',
  },
  coverage: { 'solver-lineage-only': 'Partial: solver-side lineage only', unavailable: 'Not publicly documented', 'not-applicable': 'Not applicable' },
  trace: {
    'bounded-verified': 'Verified for this limited scope only; not independent reproduction or new validation',
    pending: 'Pending / unverified', unavailable: 'No public trace verification', 'not-applicable': 'Not applicable',
  },
};

export function validateProvenance(records) {
  const keys = ['reference', 'evidenceClass', 'identity', 'coverage', 'trace'];
  if (!records || Object.getPrototypeOf(records) !== Object.prototype) throw new Error('Invalid public provenance registry');
  for (const [id, record] of Object.entries(records)) {
    if (!approvedAliases.has(id) || !record || Object.getPrototypeOf(record) !== Object.prototype ||
        Object.keys(record).length !== keys.length || !keys.every(key => Object.hasOwn(record, key)) ||
        record.reference !== approvedAliases.get(id) || record.evidenceClass !== 'blind-run' ||
        record.identity !== 'owner-verified' || record.coverage !== 'solver-lineage-only' || record.trace !== 'bounded-verified') {
      throw new Error('Unapproved public provenance record');
    }
  }
  return records;
}

validateProvenance(publicRecords);

export function provenanceFor(id) {
  if (Object.hasOwn(publicRecords, id)) return publicRecords[id];
  const kind = kinds.get(id);
  const applicable = !['Decision', 'Preparation', 'Tracking', 'Fictional'].includes(kind) && !id.endsWith('-fix');
  const evidenceClass = categories.get(id) ?? (
    milestoneIds.has(id) && id.endsWith('-fictional') ? 'synthetic' : applicable ? 'unknown' : 'not-applicable');
  const unavailable = evidenceClass === 'not-applicable' ? 'not-applicable' : 'unavailable';
  return { reference: null, evidenceClass, identity: unavailable, coverage: unavailable, trace: unavailable };
}
