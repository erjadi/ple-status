import { isActiveTelemetryRow, projectClearedTelemetry } from './telemetry-schema.mjs';
import { createLiveUsage } from './live-run-groups.mjs';

const pollIntervalMs = 5_000;
const staleAfterMs = 20_000;
const maxClockEstimateMs = 2 * pollIntervalMs;

export function telemetryEndpoint(value) {
  if (!value) return null;
  const url = new URL(value);
  if (url.protocol !== 'https:' || !/^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z][a-z0-9-]+$/.test(url.hostname) ||
      url.port || url.username || url.password || url.search || url.hash ||
      url.pathname !== '/v1/telemetry') throw new Error('Invalid live telemetry endpoint');
  return url.href;
}

export async function loadLiveSnapshot(endpoint, request = globalThis.fetch, clock = Date.now) {
  if (!endpoint) return { status: 'unconfigured', snapshot: null };
  let response;
  try {
    response = await request(endpoint, {
      cache: 'no-store', credentials: 'omit', redirect: 'error', signal: AbortSignal.timeout(3500),
    });
  } catch {
    return { status: 'disconnected', snapshot: null };
  }
  if (!response.ok) return { status: 'disconnected', snapshot: null };
  if (!/^application\/json\b/i.test(response.headers.get('content-type') ?? '')) {
    return { status: 'invalid', snapshot: null };
  }
  let live;
  try {
    // Producer and viewer clocks can differ slightly; keep the static importer strict.
    live = projectClearedTelemetry(await response.json(), clock() + 5_000);
  } catch {
    return { status: 'invalid', snapshot: null };
  }
  if (clock() - Date.parse(live.updated_at) >= staleAfterMs) return { status: 'stale', snapshot: null };
  return { status: 'live', snapshot: { ...live, rows: live.rows.filter(isActiveTelemetryRow) } };
}

export const liveStatusMessage = status => ({
  connecting: 'Connecting to the live feed\u2026',
  unconfigured: 'No live feed is configured.',
  disconnected: 'Disconnected from the live feed.',
  invalid: 'The live feed sent an invalid update.',
  stale: 'The live feed has not sent a fresh update.',
})[status] ?? 'No live update received.';

export const liveEndpoint = typeof document === 'undefined' ? null
  : telemetryEndpoint(document.querySelector('meta[name="ple-telemetry-url"]')?.content);

export function splitLiveRows(rows) {
  const agentRows = [];
  const gradingRows = [];
  for (const row of rows) (row.phase === 'scoring' ? gradingRows : agentRows).push(row);
  return { agentRows, gradingRows };
}

export function createTelemetryStore(endpoint, target = globalThis.document) {
  const listeners = new Set();
  const runnerUsage = createLiveUsage();
  let state = { snapshot: null, clockSeconds: 0, status: endpoint ? 'connecting' : 'unconfigured', agentRows: [], gradingRows: [] };
  let inFlight = false;
  let interval;
  let ticker;
  const publish = (snapshot, clockSeconds, status = 'live', activity = state) => {
    if (snapshot === state.snapshot && clockSeconds === state.clockSeconds && status === state.status) return;
    const { agentRows, gradingRows, usage } = snapshot ? activity : { agentRows: [], gradingRows: [] };
    state = { snapshot, clockSeconds, status, agentRows, gradingRows, usage };
    for (const listener of listeners) listener();
  };
  const stopClock = () => clearInterval(ticker);
  const startClock = snapshot => {
    stopClock();
    if (!snapshot.rows.length || Date.now() - Date.parse(snapshot.updated_at) >= maxClockEstimateMs) return;
    const receivedAt = performance.now();
    ticker = setInterval(() => {
      const elapsed = Math.min(maxClockEstimateMs, performance.now() - receivedAt);
      publish(snapshot, Math.floor(elapsed / 1_000));
      if (elapsed >= maxClockEstimateMs) stopClock();
    }, 1_000);
  };
  const poll = async () => {
    if (inFlight) return;
    inFlight = true;
    try {
      const { snapshot: next, status } = await loadLiveSnapshot(endpoint);
      if (!listeners.size || target.visibilityState !== 'visible') return;
      if (!next) {
        stopClock();
        publish(null, 0, status);
        return;
      }
      if (state.snapshot && next.updated_at <= state.snapshot.updated_at) return;
      const { agentRows, gradingRows } = splitLiveRows(next.rows);
      const usage = runnerUsage.update({ ...next, rows: agentRows });
      publish(next, 0, 'live', { agentRows, gradingRows, usage });
      startClock(next);
    } finally {
      inFlight = false;
    }
  };
  const sync = () => {
    clearInterval(interval);
    stopClock();
    if (target.visibilityState === 'visible' && listeners.size) {
      void poll();
      interval = setInterval(poll, pollIntervalMs);
    } else {
      publish(null, 0, 'connecting');
    }
  };
  return {
    getSnapshot: () => state,
    subscribe(listener) {
      if (!endpoint) return () => {};
      listeners.add(listener);
      if (listeners.size === 1) {
        target.addEventListener('visibilitychange', sync);
        sync();
      }
      return () => {
        listeners.delete(listener);
        if (!listeners.size) {
          target.removeEventListener('visibilitychange', sync);
          clearInterval(interval);
          stopClock();
          publish(null, 0, 'connecting');
        }
      };
    },
  };
}

export const telemetryStore = createTelemetryStore(liveEndpoint);
