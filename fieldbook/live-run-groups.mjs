import { canonicalHostLabel } from './telemetry-schema.mjs';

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
    calls: lanes.every(row => row.completed_calls != null)
      ? lanes.reduce((sum, row) => sum + row.completed_calls, 0)
      : null,
  })).sort((a, b) => a.host == null ? Number(b.host != null) : b.host == null ? -1 : a.host.localeCompare(b.host));
}

export function createLiveRunGroups(React) {
  const { createElement: el, useState } = React;
  function HostGroup({ group, renderRows, compact }) {
    const { host, lanes, calls } = group;
    const preference = `host:${host ?? 'unlabeled'}`;
    const [expanded, setExpanded] = useState(() => readLivePreference(preference));
    const toggle = () => {
      setExpanded(!expanded);
      writeLivePreference(preference, !expanded);
    };
    const count = `${lanes.length} ${lanes.length === 1 ? 'lane' : 'lanes'}`;
    const callsLabel = calls == null ? 'Calls unavailable' : `${calls.toLocaleString()} completed ${calls === 1 ? 'call' : 'calls'}`;
    return el('tbody', null,
      el('tr', { className: 'live-runs-host-summary' },
        el('th', { scope: 'rowgroup', colSpan: compact ? 5 : 16 },
          el('button', { type: 'button', 'aria-expanded': expanded, onClick: toggle },
            el('span', { 'aria-hidden': true }, expanded ? '\u25be' : '\u25b8'),
            el('strong', null, host ?? 'Host not reported'),
            el('span', null, count),
            el('span', null, callsLabel)))),
      expanded ? renderRows(lanes) : null);
  }

  return function LiveRunGroups({ rows, renderRows, compact }) {
    const groups = groupLiveRows(rows);
    if (groups.length === 1 && groups[0].host == null) return el('tbody', null, renderRows(rows));
    return groups.map(group => el(HostGroup, { key: group.host ?? 'unlabeled', group, renderRows, compact }));
  };
}
