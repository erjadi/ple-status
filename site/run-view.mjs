import { coverages, identities, labelFor, runTypes, scoreSeries, scoreStatuses, scoringSources, selectRuns, solveStatuses, tasks, validateRunInventory } from './run-registry.mjs';

const $ = id => document.getElementById(id);
const fields = [
  ['alias', 'Public run'], ['task', 'Task', tasks], ['model', 'Model'], ['type', 'Run type', runTypes],
  ['variant', 'Candidate / variant'], ['solveStatus', 'Solve status', solveStatuses],
  ['scoreStatus', 'Score status', scoreStatuses], ['score', 'Local score'], ['scoringSource', 'Scoring provenance', scoringSources],
  ['identity', 'Identity', identities], ['coverage', 'Trace coverage', coverages],
];
const filterKeys = new Set(['task', 'model', 'type', 'variant', 'scoreStatus']);
const selects = new Map(), headers = new Map();
let rows, loading = false;
const order = { key: 'alias', descending: false };
const percent = score => `${score}%`;

function make(tag, text) {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  return el;
}

export function mountRunView() {
  for (const [key, label] of fields) {
    const th = make('th');
    th.scope = 'col';
    const button = make('button', label);
    button.type = 'button';
    button.onclick = () => {
      order.descending = order.key === key ? !order.descending : key === 'score';
      order.key = key;
      render();
    };
    th.append(button);
    headers.set(key, th);
    $('run-columns').append(th);
    if (!filterKeys.has(key)) continue;
    const field = make('label', label);
    const select = make('select');
    select.onchange = render;
    select.append(new Option('All', ''));
    field.append(select);
    selects.set(key, select);
    $('run-filters').append(field);
  }
  $('run-reset').onclick = () => {
    for (const select of selects.values()) select.value = '';
    render();
  };
  $('run-refresh').onclick = refreshRunView;
}

function fillOptions() {
  for (const [key, select] of selects) {
    const previous = select.value;
    const labels = fields.find(([name]) => name === key)[2] ?? {};
    const values = [...new Set([...Object.keys(labels), ...rows.map(row => row[key])])];
    if (previous && !values.includes(previous)) values.push(previous);
    values.sort((a, b) => labelFor(labels, a).localeCompare(labelFor(labels, b)));
    select.replaceChildren(new Option('All', ''), ...values.map(value => new Option(labelFor(labels, value), value)));
    select.value = previous;
  }
}

function render() {
  const filtered = selectRuns(rows ?? [], Object.fromEntries([...selects].map(([key, select]) => [key, select.value])), order);
  for (const [key, th] of headers) {
    if (key === order.key) th.setAttribute('aria-sort', order.descending ? 'descending' : 'ascending');
    else th.removeAttribute('aria-sort');
  }
  $('run-count').textContent = rows ? `${filtered.length} of ${rows.length} published records` : '';
  $('run-empty').hidden = filtered.length > 0;
  $('run-empty').textContent = rows?.length ? 'No published runs match these filters.'
    : rows ? 'No cleared, verified per-run records have been published yet.' : 'No run inventory is available.';
  $('run-table').hidden = !filtered.length;
  $('run-rows').replaceChildren(...filtered.map(row => {
    const tr = make('tr');
    for (const [key, , labels] of fields) {
      const value = key === 'score' ? row.score === null ? '—' : percent(row.score) : labelFor(labels, row[key]);
      const cell = make(key === 'alias' ? 'th' : 'td', value);
      if (key === 'alias') cell.scope = 'row';
      tr.append(cell);
    }
    return tr;
  }));
  const scored = scoreSeries(filtered);
  $('run-chart-empty').hidden = Boolean(scored.length);
  for (const [type, listId] of [['blind-mentor', 'mentor-bars'], ['blind-harness', 'harness-bars']]) {
    const series = scored.filter(row => row.type === type);
    $(listId).parentElement.hidden = !series.length;
    $(listId).replaceChildren(...series.map(row => {
      const li = make('li');
      const bar = make('meter');
      bar.min = 0;
      bar.max = 100;
      bar.value = row.score;
      bar.setAttribute('aria-hidden', 'true');
      li.append(make('span', `${row.alias}${row.solveStatus === 'interrupted' ? ' · interrupted' : ''}`), bar, make('strong', percent(row.score)));
      return li;
    }));
  }
}

export async function refreshRunView() {
  if (loading) return;
  loading = true;
  try {
    const response = await fetch('./runs.json', { cache: 'no-store', credentials: 'omit' });
    if (!response.ok) throw new Error('Inventory unavailable');
    rows = validateRunInventory(await response.json());
    fillOptions();
    $('run-error').hidden = true;
  } catch {
    $('run-error').textContent = rows ? 'Refresh failed; showing the last verified inventory.' : 'Could not load the public run inventory.';
    $('run-error').hidden = false;
  } finally {
    loading = false;
    render();
  }
}
