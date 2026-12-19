import { publicDevTasks } from './telemetry-schema.mjs';

const tasks = new Map(publicDevTasks.map(({ id, title }) => [id, title]));
const models = new Map([
  ['opus-5.5', 'Plumbline Opus 5.5'],
  ['gpt-6.2-astra', 'Plumbline GPT-6.2-Astra'],
]);
const recipes = new Map([['M3.5', 'opus-5.5'], ['M3.6', 'opus-5.5'], ['smoke5', 'gpt-6.2-astra'], ['smoke4diag', 'gpt-6.2-astra']]);
const results = new Map([
  ['reported-final', 'Final grade (user-reported)'],
  ['eligible-final', 'Eligible final grade'],
  ['verifier-preview', 'Verifier replay preview (not a final grade)'],
  ['diagnostic-replay', 'Diagnostic replay (evaluator-ineligible)'],
  ['retained-solve', 'Retained Solve (no final grade)'],
]);
const fields = ['id', 'task', 'completedAt', 'model', 'recipe', 'result', 'score'];
const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const timestampPattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
const publicDay = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' });

function completionDay(value) {
  if (typeof value !== 'string') return null;
  const dateOnly = datePattern.test(value);
  if (!dateOnly && !timestampPattern.test(value)) return null;
  const instant = new Date(value);
  if (!Number.isFinite(instant.getTime())) return null;
  const iso = instant.toISOString();
  if ((dateOnly ? iso.slice(0, 10) : iso.replace('.000Z', 'Z')) !== value) return null;
  return dateOnly ? value : publicDay.format(instant);
}

export function validateCompletedRunsVerifiedAt(value) {
  if (typeof value !== 'string' || !timestampPattern.test(value) || !completionDay(value)) {
    throw new Error('Invalid public completed runs verification timestamp');
  }
  return value;
}

export function validateCompletedRuns(rows) {
  if (!Array.isArray(rows)) throw new Error('Invalid public completed runs collection');
  const seen = new Set();
  for (const [index, row] of rows.entries()) {
    if (!row || Object.getPrototypeOf(row) !== Object.prototype ||
        Object.keys(row).length !== fields.length || !fields.every(key => Object.hasOwn(row, key))) {
      throw new Error(`Invalid public completed run at row ${index + 1}`);
    }
    const { id, task, completedAt, model, recipe, result, score } = row;
    const day = completionDay(completedAt);
    const prefix = tasks.has(task) ? `completed-${day}-${task}-` : null;
    if (!day || !prefix || typeof id !== 'string' ||
        !id.startsWith(prefix) || !/^[1-9]\d?$/.test(id.slice(prefix.length)) ||
        seen.has(id) || (model !== null && !models.has(model)) ||
        (recipe !== null && (!recipes.has(recipe) || recipes.get(recipe) !== model)) ||
        !results.has(result) ||
        (recipe === 'smoke5' && result !== 'verifier-preview') ||
        (recipe === 'smoke4diag' && result !== 'diagnostic-replay') ||
        (result === 'retained-solve' ? score !== null : !Number.isFinite(score) || score < 0 || score > 100)) {
      throw new Error(`Invalid public completed run at row ${index + 1}`);
    }
    seen.add(id);
  }
  return rows;
}

export function createCompletedRuns({ createElement: h }) {
  return function CompletedRuns({ rows }) {
    if (!rows.length) return null;
    return h('section', { className: 'mb-8', 'aria-labelledby': 'completed-runs-title' },
      h('h2', { id: 'completed-runs-title', className: 'text-xl font-semibold' }, 'Dated completed runs'),
      h('p', { className: 'mb-3 text-sm text-muted-foreground' },
        'Separate from historical cycles and score trends. Replay values are not final grades. Dates without a time are reported calendar days (CET/CEST).'),
      h('div', { className: 'overflow-x-auto', role: 'region', 'aria-labelledby': 'completed-runs-title', tabIndex: 0 },
        h('table', { className: 'w-full text-left text-sm' },
          h('thead', null, h('tr', null, ['Completed', 'Task', 'Model / recipe', 'Result', 'Score']
            .map(label => h('th', { key: label, scope: 'col', className: 'px-2 py-1' }, label)))),
          h('tbody', null, [...rows].sort((a, b) => completionDay(b.completedAt).localeCompare(completionDay(a.completedAt)) ||
            b.completedAt.localeCompare(a.completedAt)).map(row => {
            const date = row.completedAt;
            const dateLabel = datePattern.test(date) ? date : `${date.slice(0, 10)} ${date.slice(11, 16)} UTC`;
            const model = [models.get(row.model), row.recipe].filter(Boolean).join(' / ') || 'Not reported';
            const cell = (content, extra = '') => h('td', { className: `px-2 py-1 ${extra}` }, content);
            return h('tr', { key: row.id, className: 'border-t border-border align-top' },
              cell(h('time', { dateTime: date }, dateLabel), 'whitespace-nowrap'),
              cell(tasks.get(row.task)), cell(model), cell(results.get(row.result)),
              cell(row.score === null ? 'Not graded' : `${row.score.toFixed(2)}%`, 'tabular-nums'));
          })))));
  };
}
