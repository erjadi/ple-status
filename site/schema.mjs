import { auditMilestones, milestones, nodes } from './workflow.mjs';

export const statuses = ['running', 'blocked', 'complete', 'planned', 'unverified'];
export const executions = ['none', 'chat', 'detached-host'];
export const ttl = 24 * 60 * 60 * 1000;
const ids = new Set([...nodes, ...milestones].map(([id]) => id));
const fictional = new Set(['demo', 'fictional']);
const detached = new Set([
  'run', 'tracking', 'helpers', 'diagnostic', 'synthetic', 'partial', 'scoring', 'replay',
  ...auditMilestones.map(([id]) => id).filter(id => !id.endsWith('-fix')),
]);

function keys(value, names) {
  if (!value || Object.getPrototypeOf(value) !== Object.prototype ||
      Object.keys(value).length !== names.length || !names.every(name => Object.hasOwn(value, name))) {
    throw new Error('Unexpected fields');
  }
}

export function timestamp(value) {
  return typeof value === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(value) &&
    Number.isFinite(Date.parse(value)) && new Date(value).toISOString().replace('.000Z', 'Z') === value;
}

export function validateRecord(node, record) {
  keys(record, ['status', 'execution', 'verifiedAt']);
  const { status, execution, verifiedAt } = record;
  if (!ids.has(node) || !statuses.includes(status) || !executions.includes(execution) ||
      !timestamp(verifiedAt) || Date.parse(verifiedAt) > Date.now() + 60_000 ||
      (status === 'running' ? execution === 'none' : execution !== 'none') ||
      (execution === 'detached-host' && !detached.has(node)) ||
      (fictional.has(node) && (status === 'running' || execution !== 'none')) ||
      node === 'fictional') {
    throw new Error('Invalid public status record');
  }
  return record;
}

export function validateSnapshot(snapshot, published = false) {
  keys(snapshot, published ? ['version', 'revision', 'statuses', 'publishedAt'] : ['version', 'revision', 'statuses']);
  if (snapshot.version !== 1 || !Number.isSafeInteger(snapshot.revision) || snapshot.revision < 0 ||
      !snapshot.statuses || Object.getPrototypeOf(snapshot.statuses) !== Object.prototype ||
      (published && !timestamp(snapshot.publishedAt))) {
    throw new Error('Invalid status snapshot');
  }
  for (const [node, record] of Object.entries(snapshot.statuses)) validateRecord(node, record);
  return snapshot;
}

export function applyHandoff(snapshot, envelope) {
  validateSnapshot(snapshot);
  const prefix = 'PLE_STATUS_V1 ';
  if (!envelope.startsWith(prefix) || envelope.length > 512) throw new Error('Invalid handoff envelope');
  const json = envelope.slice(prefix.length);
  // Restrict the wire format before parsing: no escapes, duplicate keys, or hidden payloads.
  if (!/^\{(?:\s*"[A-Za-z]+"\s*:\s*"[A-Za-z0-9:-]+"\s*,){3}\s*"[A-Za-z]+"\s*:\s*"[A-Za-z0-9:-]+"\s*\}$/.test(json)) {
    throw new Error('Invalid handoff syntax');
  }
  const event = JSON.parse(json);
  keys(event, ['node', 'status', 'execution', 'verifiedAt']);
  const { node, ...record } = event;
  validateRecord(node, record);
  const previous = Object.hasOwn(snapshot.statuses, node) ? snapshot.statuses[node] : null;
  if (previous && record.verifiedAt <= previous.verifiedAt) {
    if (record.verifiedAt === previous.verifiedAt &&
        record.status === previous.status && record.execution === previous.execution) return snapshot;
    throw new Error('Stale or conflicting handoff');
  }
  return validateSnapshot({
    version: 1, revision: snapshot.revision + 1, statuses: { ...snapshot.statuses, [node]: record },
  });
}
