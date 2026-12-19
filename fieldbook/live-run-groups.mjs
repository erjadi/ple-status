import { canonicalHostLabel, canonicalLane, canonicalModelName, canonicalTelemetryPhase, formatLaneWallClock, laneCategory, liveCostFields, telemetryCompactModelLabel, telemetryMentorLabel, telemetryResumeBadge, telemetryStageNames,
  validateTelemetry } from './telemetry-schema.mjs';
import { describeLiveCost, liveCostBasis, liveLaneCost, summarizeLiveCosts } from './token-cost.mjs';

const preferenceKey = key => `ple-status:live:v1:${key}`;
const storageUnavailable = error =>
  error instanceof DOMException && ['SecurityError', 'QuotaExceededError'].includes(error.name);
const usageKey = 'ple-status:live:runner-usage:v1';
const counters = { calls: 'completed_calls', input: 'cumulative_input_tokens', output: 'cumulative_output_tokens' };
const laneDimensions = ['lane', 'cycle', 'mentor_version', 'replicate', 'model_name', 'runner_type', 'context_tier'];

function usageLane(row, cycle) {
  const identity = Object.fromEntries(laneDimensions.filter(key => row[key] !== undefined).map(key => [key, row[key]]));
  if (Object.hasOwn(identity, 'model_name')) identity.model_name = canonicalModelName(identity.model_name);
  return {
    ...identity, lane: canonicalLane(row.lane), cycle: row.cycle ?? cycle,
    host_label: canonicalHostLabel(row.host_label), phase: 'solve',
    ...Object.fromEntries(Object.values(counters).map(key => [key, row[key]])),
    ...Object.fromEntries(liveCostFields.filter(key => Object.hasOwn(row, key)).map(key => [key, row[key]])),
    compactions: null, last_event_age_sec: null, worker_cpu_pct: null, worker_ram_mib: null,
  };
}

const sameLane = (a, b) => laneDimensions.every(key => a[key] === b[key]);
const possiblySameLane = (a, b) => laneDimensions.every(key => a[key] === undefined || b[key] === undefined || a[key] === b[key]);

export function createLiveUsage(storage = () => globalThis.sessionStorage) {
  let saved = null;
  try {
    const raw = storage()?.getItem(usageKey);
    if (raw) {
      const { cycle, updated_at, rows } = JSON.parse(raw);
      const metadata = { version: 1, cycle, updated_at };
      validateTelemetry({ ...metadata, rows: [] }, Date.now() + 5_000);
      if (!Array.isArray(rows) || rows.length > 2000) throw new Error('Invalid runner usage history');
      for (const row of rows) {
        validateTelemetry({ ...metadata, rows: [row] }, Date.now() + 5_000);
        if (!row.host_label || !row.cycle || row.phase !== 'solve') throw new Error('Invalid runner usage lane');
        if (Object.hasOwn(row, 'model_name')) row.model_name = canonicalModelName(row.model_name);
      }
      saved = { cycle, updated_at, rows };
    }
  } catch (error) {
    if (!storageUnavailable(error)) console.warn('Ignoring invalid live runner usage history.', error);
  }

  return {
    update({ cycle, updated_at, rows }) {
      const current = rows.filter(row => row.host_label).map(row => usageLane(row, cycle));
      const hostCycles = new Map(current.map(row => [row.host_label, new Set()]));
      for (const row of current) hostCycles.get(row.host_label).add(row.cycle);
      const prior = saved?.cycle === cycle ? saved.rows.filter(row => hostCycles.get(row.host_label)?.has(row.cycle)) : [];
      const history = [...prior];
      for (const row of current) {
        const candidates = prior.filter(other => row.host_label === other.host_label && possiblySameLane(row, other));
        const exact = candidates.find(other => sameLane(row, other));
        const match = exact ?? (candidates.length === 1 && current.filter(other =>
          other.host_label === row.host_label && possiblySameLane(other, candidates[0])).length === 1 ? candidates[0] : null);
        // A missing label is not evidence that a row represents another lane.
        if (!match && candidates.length) continue;
        if (!match) {
          history.push(row);
          continue;
        }
        const merged = { ...match, ...row };
        for (const key of Object.values(counters)) {
          merged[key] = row[key] == null ? match[key] : Math.max(row[key], match[key] ?? 0);
        }
        for (const key of liveCostFields) {
          if (!Object.hasOwn(row, key)) delete merged[key];
        }
        history[prior.indexOf(match)] = merged;
      }
      if (!saved || updated_at >= saved.updated_at) {
        saved = { cycle, updated_at, rows: history };
        try {
          if (history.length) storage()?.setItem(usageKey, JSON.stringify(saved));
          else storage()?.removeItem(usageKey);
        } catch (error) {
          if (!storageUnavailable(error)) throw error;
        }
      }
      return new Map([...hostCycles].map(([host]) => {
        const lanes = history.filter(row => row.host_label === host);
        return [host, { ...Object.fromEntries(Object.entries(counters).map(([name, key]) => {
          const known = lanes.filter(row => row[key] != null);
          const sum = known.reduce((total, row) => total + row[key], 0);
          return [name, known.length && Number.isSafeInteger(sum) ? sum : null];
        })), costs: summarizeLiveCosts(lanes) }];
      }));
    },
  };
}

export function readLivePreference(key) {
  try {
    return globalThis.localStorage?.getItem(preferenceKey(key)) !== '0';
  } catch (error) {
    if (!storageUnavailable(error)) throw error;
    return true;
  }
}

export function writeLivePreference(key, enabled) {
  try {
    globalThis.localStorage?.setItem(preferenceKey(key), enabled ? '1' : '0');
  } catch (error) {
    if (!storageUnavailable(error)) throw error;
  }
}

const sumKnown = (lanes, key) => lanes.every(row => row[key] != null)
  ? lanes.reduce((sum, row) => sum + row[key], 0)
  : null;
const compactNumber = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
const preciseNumber = new Intl.NumberFormat('en');
const displayNumber = value => value == null ? 'Not reported' : compactNumber.format(value);
const displayMemory = value => value == null ? 'Not reported'
  : value >= 1_024 ? `${(value / 1_024).toFixed(1)}\u00a0GiB` : `${Math.round(value)}\u00a0MiB`;
const displayCPU = new Intl.NumberFormat('en', { maximumFractionDigits: 1 });
const gradingColumns = ['Task', 'Category', 'Host', 'Stage', 'Wall clock', 'Worker CPU', 'Worker RAM'];

export function createLiveCostDetails(React) {
  const { createElement: el } = React;
  return function LiveCostDetails({ row, rows }) {
    const cost = row && liveLaneCost(row);
    const amounts = rows ? summarizeLiveCosts(rows, { includeCoverage: false }) : cost ? [describeLiveCost(cost)] : [];
    if (!amounts.length) {
      const reason = 'Live cost unavailable: required cost data is missing.';
      return el('span', { title: reason },
        el('span', { 'aria-hidden': true }, '\u2014'),
        el('span', { className: 'sr-only' }, reason));
    }
    return el('span', { title: liveCostBasis },
      amounts.map(({ label, value }) =>
        el('span', { key: label, className: 'block', title: label, 'aria-label': `${label}: ${value}` }, value)));
  };
}

export function createLiveInputTokens(React) {
  const { createElement: el } = React;
  return function LiveInputTokens({ row, rows }) {
    const total = rows ? sumKnown(rows, 'cumulative_input_tokens') : row.cumulative_input_tokens;
    const cached = rows ? sumKnown(rows, 'cumulative_cached_input_tokens') : row.cumulative_cached_input_tokens;
    if (total == null) return rows ? 'Incomplete \u00b7 no total' : 'Unavailable';
    const hasCached = cached != null && cached <= total;
    const label = hasCached ? `${preciseNumber.format(cached)} cached / ${preciseNumber.format(total)} total` :
      `${preciseNumber.format(total)} total; cached count not reported`;
    return el('span', { title: label, 'aria-label': label },
      hasCached ? `${compactNumber.format(cached)} / ${compactNumber.format(total)}` : compactNumber.format(total));
  };
}

export function createLiveResumeBadge(React) {
  return function LiveResumeBadge({ row }) {
    const label = telemetryResumeBadge(row);
    return label ? React.createElement('span', { className: 'live-runs-resume' }, label) : null;
  };
}

export function createLiveModelBadge(React) {
  return function LiveModelBadge({ row, compact }) {
    if (!compact) return null;
    const label = [telemetryCompactModelLabel(row.model_name), telemetryMentorLabel(row.mentor_version)]
      .filter(Boolean).join(' \u00b7 ');
    return label ? React.createElement('span', { className: 'live-runs-model' }, label) : null;
  };
}

export function createActiveGrading(React, StagePill) {
  const { createElement: el } = React;
  const LiveResumeBadge = createLiveResumeBadge(React);
  return function ActiveGrading({ rows, clockSeconds }) {
    if (!rows.length) return null;
    return el('section', { className: 'live-grading', 'aria-labelledby': 'live-grading-title' },
      el('h3', { id: 'live-grading-title' }, 'Active Grading'),
      el('table', { className: 'live-grading-table', 'aria-labelledby': 'live-grading-title', role: 'table' },
        el('thead', { role: 'rowgroup' }, el('tr', { role: 'row' }, gradingColumns.map(label =>
          el('th', { key: label, scope: 'col', role: 'columnheader' }, label)))),
        el('tbody', { role: 'rowgroup' }, rows.map((row, index) => {
          const pairedClock = row.wall_clock_sec != null && row.total_wall_clock_sec != null;
          const values = [laneCategory(row.lane), canonicalHostLabel(row.host_label) ?? 'Unavailable',
            el(StagePill, { row }), formatLaneWallClock(row, clockSeconds),
            row.worker_cpu_pct == null ? 'Unavailable' : `${displayCPU.format(row.worker_cpu_pct)}%`,
            row.worker_ram_mib == null ? 'Unavailable' : displayMemory(row.worker_ram_mib)];
          return el('tr', { key: `${canonicalLane(row.lane)}-${index}`, role: 'row' },
            el('th', { scope: 'row', role: 'rowheader' }, canonicalLane(row.lane), el(LiveResumeBadge, { row })),
            values.map((value, i) => el('td', { key: gradingColumns[i + 1], role: 'cell' },
              el('span', { className: 'live-grading-label', 'aria-hidden': true },
                i === 3 && pairedClock ? 'Wall clock \u00b7 stage / total' : gradingColumns[i + 1]),
              i === 3 && pairedClock ? el('span', { title: 'Stage / total elapsed time' }, value) : value)));
        }))));
  };
}

function summarizeLanes(lanes) {
  const stageCounts = new Map();
  for (const row of lanes) {
    const phase = canonicalTelemetryPhase(row.phase);
    stageCounts.set(phase, (stageCounts.get(phase) ?? 0) + 1);
  }
  return {
    calls: sumKnown(lanes, 'completed_calls'),
    input: sumKnown(lanes, 'cumulative_input_tokens'),
    output: sumKnown(lanes, 'cumulative_output_tokens'),
    compactions: sumKnown(lanes, 'compactions'),
    ramMiB: sumKnown(lanes, 'worker_ram_mib'),
    costs: summarizeLiveCosts(lanes),
    waves: Array.from(telemetryStageNames, ([phase, label]) => ({ label, count: stageCounts.get(phase) }))
      .filter(({ count }) => count),
  };
}

export function groupLiveRows(rows, usage) {
  const groups = new Map();
  for (const row of rows) {
    const host = canonicalHostLabel(row.host_label) ?? null;
    if (!groups.has(host)) groups.set(host, []);
    groups.get(host).push(row);
  }
  return Array.from(groups, ([host, lanes]) => ({
    host,
    lanes,
    ...summarizeLanes(lanes),
    ...usage?.get(host),
  })).sort((a, b) => a.host == null ? Number(b.host != null) : b.host == null ? -1 : a.host.localeCompare(b.host));
}

export function createLiveRunGroups(React) {
  const { createElement: el, useState } = React;
  const metric = (label, value, { missing = false, alert = false, title } = {}) =>
    el('span', { className: 'live-runs-host-metric', title },
      el('span', { className: 'live-runs-host-metric-label' }, label),
      el('span', { className: `live-runs-host-value${missing ? ' is-unreported' : ''}${alert ? ' is-warning' : ''}` },
        alert ? el('span', { 'aria-hidden': true }, '\u26a0 ') : null, value));
  function HostGroup({ group, renderRows, compact }) {
    const { host, lanes, calls, input, output, compactions, ramMiB, waves, costs } = group;
    const preference = `host:${host ?? 'unlabeled'}`;
    const [expanded, setExpanded] = useState(() => readLivePreference(preference));
    const toggle = () => {
      setExpanded(!expanded);
      writeLivePreference(preference, !expanded);
    };
    const count = `${lanes.length} ${lanes.length === 1 ? 'lane' : 'lanes'}`;
    const missingTokens = input == null && output == null;
    return el('tbody', null,
      el('tr', { className: 'live-runs-host-summary' },
        el('th', { scope: 'rowgroup', colSpan: compact ? 4 : 16 },
          el('button', { type: 'button', 'aria-expanded': expanded, onClick: toggle },
            el('span', { className: 'live-runs-host-heading' },
              el('span', { className: 'live-runs-host-chevron', 'aria-hidden': true }, expanded ? '\u25be' : '\u25b8'),
              el('strong', null, host ?? 'Host not reported'),
              el('span', { className: 'live-runs-host-lanes' }, count),
              el('span', { className: 'live-runs-host-waves', 'aria-label': 'Active stages' },
                waves.map(({ label, count }) => el('span', { key: label }, `${count} ${label}`)))),
            el('span', { className: 'live-runs-host-metrics' },
              metric('Completed calls', displayNumber(calls), { missing: calls == null, title: 'Observed calls since this runner became active' }),
              metric('Tokens', missingTokens ? 'Not reported' : `${displayNumber(input)} in / ${displayNumber(output)} out`, {
                missing: missingTokens,
                title: 'Observed input / output token high-water marks, including lanes that finished while this runner stayed active',
              }),
              metric('Compactions', displayNumber(compactions), { missing: compactions == null, alert: compactions > 0 }),
              costs.map(({ label, value }) => el(React.Fragment, { key: label },
                metric(label, value, { title: liveCostBasis }))),
              metric('Worker RAM', displayMemory(ramMiB), { missing: ramMiB == null }))))),
      expanded ? renderRows(lanes) : null);
  }

  return function LiveRunGroups({ rows, usage, renderRows, compact }) {
    const groups = groupLiveRows(rows, usage);
    if (groups.length === 1 && groups[0].host == null) return el('tbody', null, renderRows(rows));
    return groups.map(group => el(HostGroup, { key: group.host ?? 'unlabeled', group, renderRows, compact }));
  };
}
