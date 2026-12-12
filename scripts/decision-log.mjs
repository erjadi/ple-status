import { timestamp } from '../site/schema.mjs';

const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const exact = (value, keys) => value && Object.getPrototypeOf(value) === Object.prototype &&
  Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
const text = (value, max) => typeof value === 'string' && value.trim().length > 0 &&
  value.length <= max && !/[\r\n]/.test(value);

export function projectDecisionLog(log, fieldbook, now = Date.now()) {
  const targets = new Map([
    ['plan', new Set(fieldbook.plan.milestones.map(item => item.id))],
    ['task', new Set(fieldbook.taskIndex.tasks.map(item => item.id))],
    ['evidence', new Set(fieldbook.plan.evidence.map(item => item.id))],
  ]);
  if (!exact(log, ['version', 'entries']) || log.version !== 1 || !Array.isArray(log.entries)) {
    throw new Error('Invalid public decision log');
  }
  const seen = new Set();
  for (const entry of log.entries) {
    if (!exact(entry, ['id', 'verifiedAt', 'kind', 'title', 'summary', 'links']) ||
        typeof entry.id !== 'string' || !slug.test(entry.id) || seen.has(entry.id) ||
        !timestamp(entry.verifiedAt) || Date.parse(entry.verifiedAt) > now ||
        !['update', 'recommendation'].includes(entry.kind) || !text(entry.title, 100) || !text(entry.summary, 320) ||
        !Array.isArray(entry.links) || entry.links.length > 6 ||
        !entry.links.every(link => exact(link, ['kind', 'id']) && targets.get(link.kind)?.has(link.id))) {
      throw new Error('Invalid public decision log entry');
    }
    seen.add(entry.id);
  }
  return {
    version: 1,
    entries: [...log.entries].sort((a, b) => b.verifiedAt.localeCompare(a.verifiedAt) || a.id.localeCompare(b.id))
      .map(entry => ({
        ...entry,
        links: entry.links.map(link => {
          if (link.kind !== 'task') return link;
          if (targets.get('plan').has(link.id)) return { kind: 'plan', id: link.id };
          if (targets.get('evidence').has(link.id)) return { kind: 'evidence', id: link.id };
          return link;
        }),
      })),
  };
}
