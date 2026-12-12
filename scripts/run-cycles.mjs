import { timestamp } from '../site/schema.mjs';

const tasks = ['roof-deck-design', 'seismic-diaphragm-shear', 'wind-diaphragm-shear', 'review-corrections'];
const slug = value => typeof value === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
const exact = (value, keys) => value && Object.getPrototypeOf(value) === Object.prototype &&
  Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
const text = (value, max) => typeof value === 'string' && value.trim() === value &&
  value.length > 0 && value.length <= max && !/[\r\n]/.test(value);

export function validateRunCycles(data, fieldbook, now = Date.now()) {
  const targets = new Map([
    ['plan', new Set(fieldbook.plan.milestones.map(({ id }) => id))],
    ['task', new Set(fieldbook.taskIndex.tasks.map(({ id }) => id))],
    ['evidence', new Set(fieldbook.plan.evidence.map(({ id }) => id))],
    ['decision', new Set(fieldbook.decisionLog.entries.map(({ id }) => id))],
  ]);
  const validLinks = links => Array.isArray(links) &&
    links.every(link => exact(link, ['kind', 'id']) && targets.get(link.kind)?.has(link.id));
  const validTime = (value, before) => value === null || timestamp(value) && Date.parse(value) <= before;
  if (!exact(data, ['version', 'cycles']) || data.version !== 1 || !Array.isArray(data.cycles)) {
    throw new Error('Invalid public run cycles');
  }
  for (const [index, cycle] of data.cycles.entries()) {
    const cutoff = Date.parse(cycle?.verifiedAt);
    if (!exact(cycle, ['id', 'number', 'title', 'summary', 'verifiedAt', 'mentor', 'links', 'tasks']) ||
        cycle.number !== index + 1 || !slug(cycle.id) || data.cycles.slice(0, index).some(other => other.id === cycle.id) ||
        !text(cycle.title, 100) || !text(cycle.summary, 400) || !timestamp(cycle.verifiedAt) || cutoff > now ||
        !exact(cycle.mentor, ['label', 'frozenAt']) || !text(cycle.mentor.label, 60) ||
        !validTime(cycle.mentor.frozenAt, cutoff) || !validLinks(cycle.links) ||
        !Array.isArray(cycle.tasks) || cycle.tasks.length !== tasks.length) {
      throw new Error(`Invalid public run cycle at index ${index}`);
    }
    for (const [i, row] of cycle.tasks.entries()) {
      if (!exact(row, ['task', 'attempt', 'output', 'outputFrozenAt', 'evaluation', 'score', 'interview', 'links']) ||
          row.task !== tasks[i] || !['first-output', 'retry'].includes(row.attempt) ||
          !['not-started', 'pending', 'frozen'].includes(row.output) || !validTime(row.outputFrozenAt, cutoff) ||
          !['not-started', 'pending', 'measured'].includes(row.evaluation) ||
          !['not-started', 'pending', 'complete'].includes(row.interview) ||
          (row.output !== 'frozen' && (row.outputFrozenAt !== null || row.evaluation === 'measured')) ||
          (row.evaluation === 'measured' ? !Number.isFinite(row.score) || row.score < 0 || row.score > 100 : row.score !== null) ||
          !validLinks(row.links)) {
        throw new Error(`Invalid public run cycle task: ${cycle.id}/${tasks[i]}`);
      }
    }
  }
  return data;
}
