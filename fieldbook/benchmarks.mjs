import { formatWallClock, isPublicRecipeVersion, publicDevTasks, telemetryModelLabel, telemetryThinkingLabel } from './telemetry-schema.mjs';
import { benchmarkCostBasis, estimateTokenCost, formatEstimatedCost, tokenPrice } from './token-cost.mjs';

const roster = new Set(publicDevTasks.map(({ id }) => id));
const stage2Mix = { Mechanical: 23, Electrical: 18, Civil: 9, Structural: 6 };
const disciplines = Object.keys(stage2Mix).sort();
const stage2TaskCount = Object.values(stage2Mix).reduce((sum, count) => sum + count, 0);
const statuses = new Map([['in-progress', 'In progress'], ['awaiting-grades', 'Awaiting grades'], ['graded', 'Graded']]);
const outcomes = new Map([
  ['not-needed', 'Unchanged (no-op)'], ['applied', 'Repair applied'],
  ['rolled-back', 'Rolled back'], ['unchanged', 'Unchanged (no repair retained)'], ['held', 'Held'],
]);
const unchangedOutcomes = new Set(['not-needed', 'rolled-back', 'unchanged']);
const metricKeys = ['wallSeconds', 'calls', 'inputTokens', 'outputTokens', 'compactions'];
const summaryKeys = ['number', 'status', 'verifiedAt', 'startedAt', 'recipe', 'runner', 'model',
  'solveThinking', 'repairThinking', 'wallSeconds', 'executionFailures', 'workspaceOnly', 'tasks', 'observations', 'interviews'];
const verifierHolds = new Map([
  ['verifier-build-failed', 'Verifier build failed'],
  ['verifier-snapshot-error', 'Verifier snapshot error'],
]);
const plain = value => value !== null && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype;
const exact = (value, keys) => plain(value) && Object.keys(value).length === keys.length &&
  keys.every(key => Object.hasOwn(value, key));
const shortText = (value, limit) => typeof value === 'string' && value.trim().length > 0 &&
  value.length <= limit && !/[\r\n]/.test(value);
const counter = value => Number.isSafeInteger(value) && value >= 0;
const duration = value => typeof value === 'number' && value >= 0 &&
  counter(Math.round(value * 1_000)) && Math.round(value * 1_000) / 1_000 === value;
const metricScale = key => key === 'wallSeconds' ? 1_000 : 1;
const validCohort = ids => Array.isArray(ids) && ids.every(id => roster.has(id)) && new Set(ids).size === ids.length;
const score = value => typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 100;
const timestamp = (value, now) => typeof value === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(value) &&
  Date.parse(value) <= now && new Date(value).toISOString().replace('.000Z', 'Z') === value;
const noteKinds = new Set(['Coverage', 'Method', 'Failure mode', 'Transfer insight', 'Hypothesis', 'Recommendation', 'Interview takeaway']);
const taskLists = list => Array.isArray(list) && list.length > 0 && list.length <= 4 && list.every(group =>
  exact(group, ['label', 'ids']) && shortText(group.label, 80) && Array.isArray(group.ids) &&
  group.ids.length > 0 && group.ids.every(id => roster.has(id)) && new Set(group.ids).size === group.ids.length);
const notes = (list, interviews = false) => Array.isArray(list) && list.length <= 30 && list.every(note => {
  const keys = ['kind', 'title', 'summary'];
  if (interviews && plain(note) && Object.hasOwn(note, 'taskLists')) keys.push('taskLists');
  return exact(note, keys) && noteKinds.has(note.kind) &&
    shortText(note.title, 120) && shortText(note.summary, 800) &&
    (!Object.hasOwn(note, 'taskLists') || taskLists(note.taskLists));
});

export function validateBenchmarks(data, now = Date.now()) {
  if (!exact(data, ['version', 'benchmarks']) || data.version !== 1 || !Array.isArray(data.benchmarks)) {
    throw new Error('Invalid public benchmarks document');
  }
  for (const [index, entry] of data.benchmarks.entries()) {
    const hasLive = plain(entry) && Object.hasOwn(entry, 'liveEnvironment');
    const hasAggregateTokens = plain(entry) && Object.hasOwn(entry, 'aggregateTokens');
    const keys = [...summaryKeys, ...(hasLive ? ['liveEnvironment'] : []), ...(hasAggregateTokens ? ['aggregateTokens'] : [])];
    if (!exact(entry, keys) ||
        entry.number !== index + 1 || !statuses.has(entry.status) ||
        !timestamp(entry.startedAt, now) || !timestamp(entry.verifiedAt, now) || entry.verifiedAt < entry.startedAt ||
        typeof entry.recipe !== 'string' || typeof entry.runner !== 'string' ||
        !isPublicRecipeVersion(`${entry.recipe} / ${entry.runner}`) ||
        telemetryModelLabel(entry.model) === 'Unavailable' ||
        [entry.solveThinking, entry.repairThinking].some(value => telemetryThinkingLabel(value) === 'Unavailable') ||
        !(entry.wallSeconds === null || duration(entry.wallSeconds)) ||
        !(entry.executionFailures === null || counter(entry.executionFailures) && entry.executionFailures <= roster.size) ||
        !validCohort(entry.workspaceOnly) ||
        (hasLive && (!validCohort(entry.liveEnvironment) || entry.liveEnvironment.some(id => entry.workspaceOnly.includes(id)))) ||
        !plain(entry.tasks) || !notes(entry.observations) || !notes(entry.interviews, true)) {
      throw new Error(`Invalid public Benchmark ${index + 1}`);
    }
    for (const [id, row] of Object.entries(entry.tasks)) {
      if (!roster.has(id) || !plain(row) || !Object.keys(row).length || Object.entries(row).some(([key, value]) => {
        if (key === 'before' || key === 'after') return !score(value);
        if (key === 'stage3') return !outcomes.has(value);
        if (key === 'gradeHold') return entry.workspaceOnly.includes(id) ||
          (value !== 'judge-pending' && (!verifierHolds.has(value) || !entry.liveEnvironment?.includes(id)));
        if (key === 'wallSeconds') return !duration(value);
        if (key === 'cachedInputTokens') return !counter(value) || !counter(row.inputTokens) || value > row.inputTokens;
        return !metricKeys.includes(key) || !counter(value);
      }) || (unchangedOutcomes.has(row.stage3) && Object.hasOwn(row, 'after')) ||
        (row.gradeHold && (Object.hasOwn(row, 'before') || Object.hasOwn(row, 'after')))) {
        throw new Error(`Invalid public task data in Benchmark ${entry.number}`);
      }
      if (hasAggregateTokens) {
        const { aggregateTokens } = entry;
        if (!exact(aggregateTokens, ['inputTokens', 'outputTokens', 'cachedInputTokens']) ||
            taskCost(aggregateTokens) == null ||
            Object.keys(entry.tasks).length !== roster.size || Object.values(entry.tasks).some(row =>
              Object.keys(aggregateTokens).some(key => Object.hasOwn(row, key)))) {
          throw new Error(`Invalid aggregate tokens in Benchmark ${entry.number}`);
        }
      }
    }
    if (metricKeys.some(key => !Number.isSafeInteger(Object.values(entry.tasks)
      .reduce((sum, row) => sum + Math.round((row[key] ?? 0) * metricScale(key)), 0)))) throw new Error(`Benchmark ${entry.number} total exceeds safe precision`);
    if (entry.status === 'graded' && publicDevTasks.some(({ id }) => !entry.tasks[id] ||
      (!entry.workspaceOnly.includes(id) && !verifierHolds.has(entry.tasks[id].gradeHold) &&
        (!score(entry.tasks[id].before) || afterScore(entry.tasks[id]) == null)))) {
      throw new Error(`Graded Benchmark ${entry.number} has missing scores`);
    }
  }
  return data;
}

const afterScore = row => unchangedOutcomes.has(row.stage3) ? row.before ?? null : row.after ?? null;
const taskCost = row => row.cachedInputTokens == null ? null
  : estimateTokenCost(row.inputTokens, row.outputTokens, row.cachedInputTokens);

export function benchmarkSummary(entry, tasks = publicDevTasks) {
  const comparable = tasks.filter(({ id }) => !entry.workspaceOnly.includes(id))
    .map(({ id }) => entry.tasks[id] ?? {});
  const pairs = comparable.filter(row => row.before != null && afterScore(row) != null);
  const totals = Object.fromEntries(metricKeys.map(key => {
    const values = tasks.map(({ id }) => entry.tasks[id]?.[key]).filter(value => value != null);
    const scale = metricScale(key);
    return [key, { count: values.length, value: values.length ? values.reduce((sum, value) => sum + Math.round(value * scale), 0) / scale : null }];
  }));
  const mean = values => values.reduce((a, b) => a + b, 0) / values.length;
  const before = pairs.length ? mean(pairs.map(row => row.before)) : null;
  const finals = pairs.map(afterScore);
  const after = pairs.length ? mean(finals) : null;
  const spread = finals.length > 1 ? Math.sqrt(mean(finals.map(value => (value - after) ** 2))) : null;
  const draftSpread = pairs.length > 1 ? Math.sqrt(mean(pairs.map(row => (row.before - before) ** 2))) : null;
  const costed = tasks.map(({ id }) => taskCost(entry.tasks[id] ?? {})).filter(cost => cost !== null);
  const aggregate = entry.aggregateTokens && tasks.length === roster.size && new Set(tasks.map(({ id }) => id)).size === roster.size &&
    tasks.every(({ id }) => roster.has(id)) ? entry.aggregateTokens : null;
  if (aggregate) {
    for (const key of ['inputTokens', 'outputTokens']) totals[key] = { count: roster.size, value: aggregate[key] };
  }
  return { pairs: pairs.length, before, after, spread, draftSpread, delta: before == null ? null : after - before, totals,
    apiCost: aggregate ? { count: roster.size, value: taskCost(aggregate) }
      : { count: costed.length, value: costed.length ? costed.reduce((sum, cost) => sum + cost, 0) : null } };
}

export function benchmarkDisciplineSummary(entry) {
  const groups = disciplines.map(discipline => {
    const tasks = publicDevTasks.filter(task => task.discipline === discipline);
    const { pairs, before, after } = benchmarkSummary(entry, tasks);
    return { discipline, tasks: tasks.length, pairs, before, after, stage2Tasks: stage2Mix[discipline] };
  });
  const weighted = groups.every(group => group.pairs > 0) ? {
    before: groups.reduce((sum, group) => sum + group.stage2Tasks * group.before, 0) / stage2TaskCount,
    after: groups.reduce((sum, group) => sum + group.stage2Tasks * group.after, 0) / stage2TaskCount,
  } : null;
  return { groups, weighted };
}

const number = new Intl.NumberFormat('en');
const decimal = new Intl.NumberFormat('en', { minimumFractionDigits: 1, maximumFractionDigits: 3 });
const showScore = value => value == null ? 'Pending' : value.toFixed(4);
const showCount = value => value == null ? 'Not reported' : number.format(value);
const showDelta = value => value == null ? 'Pending' : `${value > 0 ? '+' : ''}${value.toFixed(4)}`;
const showClock = value => value == null ? 'Not reported'
  : `${formatWallClock(Math.floor(value))}${Number.isInteger(value) ? '' :
    `.${String(Math.round(value * 1_000) % 1_000).padStart(3, '0').replace(/0+$/, '')}`}`;
const showBenchmarkClock = value => value == null ? 'Not reported' : `${(value / 60).toFixed(1)} min`;
const showMean = value => `${value.toFixed(2)}%`;
const matrixHeaders = ['Task', 'Mode', 'A', 'A+B', 'Delta (pts)', 'Wall clock', 'Calls', 'Input tokens', 'Output tokens', 'Compactions', 'Est. API cost', 'Repair outcome'];

export function createBenchmarks(React) {
  const { createElement: el, useEffect, useRef, useState } = React;
  function detail(label, value, annotation) {
    return el('div', { key: label }, el('dt', null, label), el('dd', { className: value === 'Not reported' ? 'bench-unreported' : undefined }, value),
      annotation ? el('span', { className: 'bench-muted' }, annotation) : null);
  }
  function heroMetric(label, value, caption, delta = false) {
    const formatted = value == null ? 'Pending' : delta
      ? `${value > 0 ? '\u25b2 +' : value < 0 ? '\u25bc ' : '\u00b1'}${value.toFixed(2)}`
      : `${value.toFixed(2)}%`;
    return el('div', { className: delta ? 'bench-hero-delta' : undefined },
      el('dt', null, label),
      el('dd', { className: value == null ? 'bench-pending' : undefined,
        title: value == null ? undefined : delta ? `${showDelta(value)} points` : `${showScore(value)} / 100` }, formatted),
      el('span', { className: 'bench-muted' }, caption));
  }
  function fold(title, meta, ...children) {
    return disclosure(null, title, meta, ...children);
  }
  function disclosure(ref, title, meta, ...children) {
    return el('details', { className: 'bench-fold', ref },
      el('summary', null, el('strong', null, title), el('span', { className: 'bench-muted' }, meta)),
      el('div', { className: 'bench-fold-body' }, ...children));
  }
  function trendChart(title, hint, points, keys, max, active) {
    const x = i => (i + 0.5) * 100 / points.length;
    const y = value => 100 - 100 * value / max;
    const ticks = [max, max / 2, 0];
    return el('figure', { className: 'bench-chart' },
      el('figcaption', null, el('strong', null, title), el('span', { className: 'bench-muted' }, hint)),
      el('div', { className: 'bench-chart-body', 'aria-hidden': true },
        el('div', { className: 'bench-yaxis' }, ticks.map(t => el('span', { key: t }, t))),
        el('div', { className: 'bench-plot' },
          el('span', { className: 'bench-active-column', style: { left: `${x(active)}%`, width: `${100 / points.length}%` } }),
          el('svg', { viewBox: '0 0 100 100', preserveAspectRatio: 'none' },
            ticks.map(t => el('line', { key: t, x1: 0, x2: 100, y1: y(t), y2: y(t), className: 'bench-gridline' })),
            keys.map((key, series) => {
              let pen = false;
              const d = points.map((point, i) => {
                if (point[key] == null) { pen = false; return ''; }
                const command = `${pen ? 'L' : 'M'}${x(i)} ${y(point[key])}`;
                pen = true;
                return command;
              }).join(' ');
              return el('path', { key, d, className: `bench-line bench-series-${series}` });
            })),
          keys.flatMap((key, series) => points.map((point, i) => point[key] == null ? null :
            el('span', { key: `${key}-${i}`, className: `bench-dot bench-series-${series}${i === active ? ' is-active' : ''}`,
              style: { left: `${x(i)}%`, top: `${y(point[key])}%` } }))))));
  }
  function Trends({ entries }) {
    const [discipline, setDiscipline] = useState('Overall');
    const [picked, setPicked] = useState(null);
    const tasks = discipline === 'Overall' ? publicDevTasks : publicDevTasks.filter(t => t.discipline === discipline);
    const points = entries.map(entry => ({ number: entry.number, ...benchmarkSummary(entry, tasks) }));
    const latest = points.findLastIndex(point => point.pairs > 0);
    const active = picked ?? Math.max(latest, 0);
    const point = points[active];
    const values = p => [p.before, p.after, p.draftSpread, p.spread].map((value, i) =>
      value == null ? 'Unavailable' : i < 2 ? showMean(value) : `${value.toFixed(2)} pp`);
    const labels = ['Mean A', 'Mean A+B', 'SD A', 'SD A+B'];
    const cols = { gridTemplateColumns: `repeat(${points.length}, minmax(0, 1fr))` };
    return el('section', { className: 'bench-card bench-trends', 'aria-labelledby': 'bench-trends-title' },
      el('div', { className: 'bench-trends-head' },
        el('div', null, el('h2', { id: 'bench-trends-title' }, 'Trends'),
          el('p', { className: 'bench-muted' }, `${discipline} \u00b7 Benchmarks in chronological order`)),
        el('div', { className: 'bench-trend-select', role: 'group', 'aria-label': 'Trend discipline' },
          ['Overall', ...disciplines].map(label => el('button', { type: 'button', key: label,
            'aria-pressed': label === discipline, onClick: () => { setDiscipline(label); setPicked(null); } }, label)))),
      el('div', { className: 'bench-trends-body' },
        el('div', { className: 'bench-charts' },
          el('ul', { className: 'bench-legend', 'aria-label': 'Chart series' },
            ['A (draft)', 'A+B (after audit)'].map((label, i) => el('li', { key: label },
              el('span', { className: `bench-legend-key bench-series-${i}`, 'aria-hidden': true }), label))),
          trendChart('Mean score (%)', 'Higher is better', points, ['before', 'after'], 100, active),
          trendChart('Standard deviation (SD, pp)', 'Lower means less spread across tasks', points, ['draftSpread', 'spread'], 50, active),
          el('div', { className: 'bench-trend-axis', style: cols, role: 'group', 'aria-label': 'Inspect a benchmark' },
            points.map((p, i) => el('button', { type: 'button', key: p.number, 'aria-pressed': i === active,
              'aria-label': `Benchmark ${p.number}, ${p.pairs} of ${tasks.length} paired. ${values(p).map((v, j) => `${labels[j]} ${v}`).join(', ')}`,
              onClick: () => setPicked(i), onMouseEnter: () => setPicked(i) },
            el('strong', null, `B${p.number}`), el('span', { className: 'bench-muted' }, `${p.pairs}/${tasks.length}`)))),
          el('p', { className: 'bench-muted' }, 'Coverage: graded pairs / development tasks. Cohorts vary across sweeps.')),
        el('aside', { className: 'bench-readout', 'aria-label': 'Selected benchmark trend values' },
          el('h3', null, `Benchmark ${point.number}`),
          el('p', { className: 'bench-muted' }, `${point.pairs} of ${tasks.length} graded pairs \u00b7 ${discipline}`),
          el('dl', { className: 'bench-readout-grid' }, values(point).map((v, i) => detail(labels[i], v))),
          el('p', { className: 'bench-muted' }, 'Population SD measures spread across graded tasks, not repeatability. A lower SD can coexist with a lower mean.'))),
      fold('All trend values', `${points.length} benchmarks`,
        el('ul', { className: 'bench-trend-data' }, points.map(p => el('li', { key: p.number },
          el('strong', null, `Benchmark ${p.number} (${p.pairs}/${tasks.length})`),
          el('dl', { className: 'bench-readout-grid' }, values(p).map((v, i) => detail(labels[i], v))))))));
  }
  function notesSection(title, entries, empty, interview = false) {
    return fold(title, `${entries.length} ${entries.length === 1 ? 'note' : 'notes'}`,
      interview ? el('p', { className: 'bench-muted' }, 'Curated takeaways from score-blind interviews') : null,
      entries.length ? el(interview ? 'ul' : 'ol', { className: 'bench-notes' }, entries.map((note, i) =>
        el('li', { key: i }, el('span', { className: 'bench-tag' }, note.kind),
          el('h4', null, note.title), el('p', null, note.summary),
          note.taskLists ? el('details', { className: 'bench-interview-tasks' },
            el('summary', null, 'Tasks reporting this theme'),
            note.taskLists.map(({ label, ids }) => el('p', { key: label },
              el('strong', null, `${label} (${ids.length}): `),
              ids.map(id => publicDevTasks.find(task => task.id === id).title).join(', ')))) : null))) :
        el('p', { className: 'bench-empty' }, empty));
  }
  function Benchmark({ entry, baseline }) {
    const [discipline, setDiscipline] = useState('All disciplines');
    const [mode, setMode] = useState('All modes');
    const results = useRef(null);
    const workspaceOnly = new Set(entry.workspaceOnly);
    const liveEnvironment = new Set(entry.liveEnvironment);
    const taskMode = id => workspaceOnly.has(id) ? 'Workspace only'
      : liveEnvironment.has(id) ? 'Live application' : liveEnvironment.size ? 'Standalone' : 'Configured';
    const rows = publicDevTasks.filter(t => (discipline === 'All disciplines' || t.discipline === discipline) &&
      (mode === 'All modes' || taskMode(t.id) === mode));
    const summary = benchmarkSummary(entry);
    const { groups, weighted } = benchmarkDisciplineSummary(entry);
    const verifierCounts = new Map([...verifierHolds].map(([reason, label]) => [label,
      Object.values(entry.tasks).filter(row => row.gradeHold === reason).length]));
    const unmeasured = [...verifierCounts.values()].reduce((sum, count) => sum + count, 0);
    const liveTasks = publicDevTasks.filter(({ id }) => liveEnvironment.has(id));
    const standaloneTasks = publicDevTasks.filter(({ id }) => !workspaceOnly.has(id) && !liveEnvironment.has(id));
    const live = benchmarkSummary(entry, liveTasks);
    const standalone = benchmarkSummary(entry, standaloneTasks);
    const repaired = benchmarkSummary(entry, publicDevTasks.filter(({ id }) => entry.tasks[id]?.stage3 === 'applied'));
    const matchedTasks = baseline && standaloneTasks.filter(({ id }) => !baseline.workspaceOnly.includes(id) &&
      !baseline.liveEnvironment?.includes(id) && entry.tasks[id]?.before != null && afterScore(entry.tasks[id]) != null &&
      baseline.tasks[id]?.before != null && afterScore(baseline.tasks[id]) != null);
    const previous = matchedTasks && benchmarkSummary(baseline, matchedTasks);
    const current = matchedTasks && benchmarkSummary(entry, matchedTasks);
    const judgeHeld = Object.values(entry.tasks).filter(row => row.gradeHold === 'judge-pending').length;
    const pairedCount = judgeHeld
      ? `${summary.pairs} / ${publicDevTasks.length - workspaceOnly.size - judgeHeld} deterministic standalone pairs \u00b7 ${judgeHeld} judge-dependent held \u00b7 ${workspaceOnly.size} workspace-only excluded`
      : `${summary.pairs} / ${publicDevTasks.length - workspaceOnly.size - unmeasured} comparable pairs` +
        [...verifierCounts].filter(([, count]) => count)
          .map(([label, count]) => ` \u00b7 ${count} unmeasured (${label.toLowerCase()})`).join('') +
        (workspaceOnly.size ? ` \u00b7 ${workspaceOnly.size} workspace-only excluded` : '');
    const total = (key, formatter = showCount) => {
      const { count, value } = summary.totals[key];
      return [formatter(value), count
        ? `${key === 'wallSeconds' ? `${decimal.format(value)} s \u00b7 ` : ''}${count} / 29 tasks reported` : null];
    };
    const disciplineLine = ({ discipline: d, tasks, pairs, before, after, stage2Tasks }) => {
      return el('li', { key: d }, el('button', { type: 'button', 'aria-pressed': discipline === d,
        onClick: () => { setDiscipline(discipline === d ? 'All disciplines' : d); results.current.open = true; } },
        el('span', { className: 'bench-discipline-heading' }, el('strong', null, d),
          el('span', { className: 'bench-tag' }, `${stage2Tasks}/${stage2TaskCount} weight`)),
        pairs ? el('span', { className: 'bench-discipline-result' },
          el('span', null, `A ${showMean(before)}`), el('span', null, `A+B ${showMean(after)}`)) :
          el('span', { className: 'bench-muted' }, 'Awaiting verified pairs'),
        el('span', { className: 'bench-muted' }, `${pairs} of ${tasks} dev tasks paired`)));
    };
    return el('article', { className: 'bench-entry' },
      el('section', { className: 'bench-card bench-overview', 'aria-label': `Benchmark ${entry.number} overview` },
        el('header', { className: 'bench-entry-header' },
          el('div', null, el('p', { className: 'bench-eyebrow' }, 'Public development sweep'), el('h2', null, `Benchmark ${entry.number}`)),
          el('div', { className: 'bench-status' },
            el('span', { className: `bench-tag${entry.status !== 'graded' ? ' bench-status-pending' : ''}` }, statuses.get(entry.status)),
            el('time', { dateTime: entry.verifiedAt, className: 'bench-muted' }, `Verified ${entry.verifiedAt.replace('T', ' ').slice(0, 16)} UTC`))),
        el('dl', { className: 'bench-meta' },
          detail('Recipe / runner', `${entry.recipe} / ${entry.runner}`),
          detail('Model', telemetryModelLabel(entry.model)),
          detail('Thinking', `${telemetryThinkingLabel(entry.solveThinking)} solve / ${telemetryThinkingLabel(entry.repairThinking)} repair`)),
        el('dl', { className: `bench-hero${summary.pairs ? '' : ' is-pending'}` },
          heroMetric(liveEnvironment.size ? 'Standalone A mean' : summary.pairs === 29 ? '29-task A mean' : 'Paired A mean',
            liveEnvironment.size ? standalone.before : summary.before, 'Frozen draft'),
          heroMetric(liveEnvironment.size ? 'Standalone A+B mean' : summary.pairs === 29 ? '29-task A+B mean' : 'Paired A+B mean',
            liveEnvironment.size ? standalone.after : summary.after, 'After repair'),
          previous?.pairs
            ? heroMetric(`vs. Benchmark ${baseline.number}`, current.before - previous.before,
              `${previous.before.toFixed(2)}% A mean \u00b7 ${previous.pairs} matched standalone pairs`, true)
            : heroMetric('Delta', summary.delta, summary.pairs ? 'Score points' : 'Not computable yet', true)),
        el('p', { className: 'bench-pair-note' }, pairedCount, summary.pairs === 0 ? ' \u00b7 Scores appear after verification.' : ''),
        el('dl', { className: 'bench-weighted' },
          detail('Stage-2 weighted est.', weighted ? `${showMean(weighted.before)} A / ${showMean(weighted.after)} A+B` : 'Unavailable',
            'Discipline-reweighted dev estimate, not an actual hidden-set score.')),
        fold('Execution & accounting', showBenchmarkClock(entry.wallSeconds),
        el('dl', { className: 'bench-metrics' },
          detail('Started', `${entry.startedAt.replace('T', ' ').slice(0, 16)} UTC`),
          detail('Coverage', '29 planned tasks', liveEnvironment.size
            ? `${standaloneTasks.length} standalone / ${liveTasks.length} live application`
            : `${29 - entry.workspaceOnly.length} fully configured / ${entry.workspaceOnly.length} workspace-only`),
          liveEnvironment.size ? detail('All graded pairs', summary.before == null ? 'Not reported'
            : `${summary.before.toFixed(2)}% A / ${summary.after.toFixed(2)}% A+B`, summary.pairs
              ? `${summary.pairs} comparable tasks \u00b7 ${summary.delta > 0 ? '+' : ''}${summary.delta.toFixed(2)} pp` : null) : null,
          liveEnvironment.size ? detail('Live application pairs', live.before == null ? 'Not reported'
            : `${live.before.toFixed(2)}% A / ${live.after.toFixed(2)}% A+B`, `${live.pairs} of ${liveTasks.length} tasks measured`) : null,
          repaired.pairs ? detail('Graded repairs', `${repaired.before.toFixed(2)}% A / ${repaired.after.toFixed(2)}% A+B`,
            `${repaired.pairs} measured \u00b7 ${repaired.delta > 0 ? '+' : ''}${repaired.delta.toFixed(2)} pp`) : null,
          detail('Elapsed benchmark time', showBenchmarkClock(entry.wallSeconds), entry.wallSeconds == null
            ? 'Wall clock, not the sum of parallel tasks' : `${decimal.format(entry.wallSeconds)} s wall clock`),
          detail('Execution failures', showCount(entry.executionFailures)),
          detail('Worker time', ...total('wallSeconds', showClock)),
          detail('Completed calls', ...total('calls')),
          detail('Input tokens', ...total('inputTokens')),
          detail('Output tokens', ...total('outputTokens')),
          detail('Compactions', ...total('compactions')),
          detail('Est. API cost', summary.apiCost.count ? formatEstimatedCost(summary.apiCost.value) : 'Not reported',
            summary.apiCost.count ? `${formatEstimatedCost(summary.apiCost.value / summary.apiCost.count)}/task \u00b7 ${summary.apiCost.count} / 29 tasks` : null)),
        el('p', { className: 'bench-muted' }, benchmarkCostBasis, ' ', el('a', { href: tokenPrice.source }, 'List prices')))),
      fold('Discipline means', '4 disciplines',
        el('ul', { className: 'bench-disciplines' }, groups.map(disciplineLine)),
        el('p', { className: 'bench-muted' }, 'Means use graded dev pairs only. Weights use the ',
          el('a', { href: 'https://arxiv.org/html/2610.30537#S3.F5' }, 'PLE discipline totals'),
          ' minus the public dev roster; they do not adjust for task difficulty.')),
      disclosure(results, 'Task results', `${publicDevTasks.length} tasks`,
        el('div', { className: 'bench-matrix-heading' },
          el('p', { className: 'bench-muted', role: 'status' }, `${rows.length} of 29 tasks`),
          el('div', { className: 'bench-filters' },
            el('label', null, 'Discipline', el('select', { value: discipline, onChange: event => setDiscipline(event.currentTarget.value) },
              ['All disciplines', ...disciplines].map(d => el('option', { key: d }, d)))),
            el('label', null, 'Mode', el('select', { value: mode, onChange: event => setMode(event.currentTarget.value) },
              ['All modes', ...(liveEnvironment.size ? ['Standalone', 'Live application'] : ['Configured']), 'Workspace only']
                .filter(m => m !== 'Workspace only' || workspaceOnly.size).map(m => el('option', { key: m }, m)))))),
        el('p', { className: 'bench-muted' }, 'Workspace-only and unmeasured attempts do not count toward comparable means. A measured zero is a score.'),
        rows.length === 0 ? el('p', { className: 'bench-empty' }, 'No tasks match these filters.') :
        el('table', { className: 'bench-table', role: 'table', 'aria-label': `Benchmark ${entry.number} task results` },
          el('thead', { role: 'rowgroup' }, el('tr', { role: 'row' },
            matrixHeaders.map(label => el('th', { key: label, scope: 'col', role: 'columnheader' }, label)))),
          el('tbody', { role: 'rowgroup' }, rows.map(task => {
            const row = entry.tasks[task.id] ?? {};
            const after = afterScore(row);
            const excluded = workspaceOnly.has(task.id);
            const hold = row.gradeHold === 'judge-pending' ? 'Held \u00b7 Judge pending'
              : verifierHolds.has(row.gradeHold) ? `Unmeasured \u00b7 ${verifierHolds.get(row.gradeHold)}` : null;
            const unavailableScore = excluded ? 'Excluded' : hold ? 'Not graded' : null;
            const cachedInput = row.cachedInputTokens == null ? null : `${showCount(row.cachedInputTokens)} cached`;
            const values = [excluded ? 'Workspace-only \u00b7 Excluded' : hold ?? taskMode(task.id),
              unavailableScore ?? showScore(row.before), unavailableScore ?? showScore(after),
              unavailableScore ?? showDelta(row.before == null || after == null ? null : after - row.before),
              showClock(row.wallSeconds), showCount(row.calls), showCount(row.inputTokens),
              showCount(row.outputTokens), showCount(row.compactions), taskCost(row) == null ? 'Not reported' : formatEstimatedCost(taskCost(row)),
              outcomes.get(row.stage3) ?? 'Pending'];
            return el('tr', { key: task.id, role: 'row' },
              el('th', { scope: 'row', role: 'rowheader' }, task.title, el('small', { className: 'bench-muted' }, task.discipline)),
              values.map((value, i) => el('td', { key: matrixHeaders[i + 1], role: 'cell',
                className: i >= 4 ? 'bench-desktop-execution' : undefined },
                el('span', { className: 'bench-mobile-label', 'aria-hidden': true }, matrixHeaders[i + 1]),
                i === 0 ? el('span', { className: `bench-tag${excluded || hold ? ' bench-mode-limited' : ''}` }, value)
                  : ['Pending', 'Not reported', 'Excluded', 'Not graded'].includes(value) ? el('span', { className: 'bench-unreported' }, value) : value,
                i === 6 && cachedInput ? el('small', { className: 'bench-muted' }, cachedInput) : null)),
              el('td', { role: 'cell', colSpan: matrixHeaders.length - 4, className: 'bench-mobile-execution' },
                el('details', null,
                  el('summary', { 'aria-label': `Execution metrics for ${task.title}` }, 'Execution metrics'),
                  el('dl', null, values.slice(4).map((value, i) => detail(matrixHeaders[i + 5], value, i === 2 ? cachedInput : null))))));
          })))),
        notesSection('Observations & discoveries', entry.observations, 'No verified observations have been published.'),
        notesSection('Post-run interview synthesis', entry.interviews, 'No score-blind interview findings have been published yet.', true));
  }

  return function Benchmarks() {
    const [view, setView] = useState({ loading: true });
    useEffect(() => {
      const controller = new AbortController();
      fetch(new URL('benchmarks.json', document.baseURI), { cache: 'no-cache', signal: controller.signal })
        .then(response => {
          if (!response.ok) throw new Error('Benchmark records could not be loaded.');
          return response.json();
        })
        .then(data => setView({ data: validateBenchmarks(data, Date.now() + 5_000) }))
        .catch(error => {
          if (error.name !== 'AbortError') setView({ error: 'Benchmark records are unavailable or invalid.' });
        });
      return () => controller.abort();
    }, []);
    return el('div', { className: 'benchmarks-page' },
      el('h1', null, 'Benchmarks'),
      el('p', { className: 'bench-muted' }, 'Full public development-set research sweeps, separate from individual R&D Runs and official submission export.'),
      view.loading ? el('p', { role: 'status' }, 'Loading benchmark records\u2026')
        : view.error ? el('p', { role: 'status' }, view.error)
          : view.data.benchmarks.length ? el(React.Fragment, null, el(Trends, { entries: view.data.benchmarks }), [...view.data.benchmarks].reverse().map(entry => el(Benchmark, {
            key: entry.number, entry, baseline: entry.liveEnvironment ? view.data.benchmarks[entry.number - 2] : null,
          })))
            : el('p', null, 'No benchmarks have been published.'));
  };
}
