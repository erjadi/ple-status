import { canonicalHostLabel } from './telemetry-schema.mjs';
import { formatTokenCost, tokenCostBasis } from './token-cost.mjs';

const preferenceKey = key => `ple-status:live:v1:${key}`;
const storageUnavailable = error =>
  error instanceof DOMException && ['SecurityError', 'QuotaExceededError'].includes(error.name);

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
const stages = new Map([
  ['extract', 'Requirements'], ['solve', 'Solve'], ['critic', 'Review'],
  ['export', 'Export'], ['audit', 'Audit'], ['scoring', 'Scoring'],
]);
const compactNumber = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
const displayNumber = value => value == null ? 'Not reported' : compactNumber.format(value);
const displayMemory = value => value == null ? 'Not reported'
  : value >= 1_024 ? `${(value / 1_024).toFixed(1)}\u00a0GiB` : `${Math.round(value)}\u00a0MiB`;

function summarizeLanes(lanes) {
  const stageCounts = new Map();
  for (const { phase } of lanes) stageCounts.set(phase, (stageCounts.get(phase) ?? 0) + 1);
  return {
    calls: sumKnown(lanes, 'completed_calls'),
    input: sumKnown(lanes, 'cumulative_input_tokens'),
    output: sumKnown(lanes, 'cumulative_output_tokens'),
    compactions: sumKnown(lanes, 'compactions'),
    ramMiB: sumKnown(lanes, 'worker_ram_mib'),
    waves: Array.from(stages, ([phase, label]) => ({ label, count: stageCounts.get(phase) }))
      .filter(({ count }) => count),
  };
}

export function groupLiveRows(rows) {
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
    const { host, lanes, calls, input, output, compactions, ramMiB, waves } = group;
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
        el('th', { scope: 'rowgroup', colSpan: compact ? 5 : 16 },
          el('button', { type: 'button', 'aria-expanded': expanded, onClick: toggle },
            el('span', { className: 'live-runs-host-heading' },
              el('span', { className: 'live-runs-host-chevron', 'aria-hidden': true }, expanded ? '\u25be' : '\u25b8'),
              el('strong', null, host ?? 'Host not reported'),
              el('span', { className: 'live-runs-host-lanes' }, count),
              el('span', { className: 'live-runs-host-waves', 'aria-label': 'Active stages' },
                waves.map(({ label, count }) => el('span', { key: label }, `${count} ${label}`)))),
            el('span', { className: 'live-runs-host-metrics' },
              metric('Completed calls', displayNumber(calls), { missing: calls == null }),
              metric('Tokens', missingTokens ? 'Not reported' : `${displayNumber(input)} in / ${displayNumber(output)} out`, {
                missing: missingTokens,
                title: 'Cumulative input / output tokens for active lanes',
              }),
              metric('Compactions', displayNumber(compactions), { missing: compactions == null, alert: compactions > 0 }),
              metric('Est. API cost eq.', input == null || output == null ? 'Not reported' : formatTokenCost(input, output), {
                missing: input == null || output == null, title: tokenCostBasis,
              }),
              metric('Worker RAM', displayMemory(ramMiB), { missing: ramMiB == null }))))),
      expanded ? renderRows(lanes) : null);
  }

  return function LiveRunGroups({ rows, renderRows, compact }) {
    const groups = groupLiveRows(rows);
    if (groups.length === 1 && groups[0].host == null) return el('tbody', null, renderRows(rows));
    return groups.map(group => el(HostGroup, { key: group.host ?? 'unlabeled', group, renderRows, compact }));
  };
}
