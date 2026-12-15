import { isActiveTelemetryRow, projectClearedTelemetry } from './telemetry-schema.mjs';

const pollIntervalMs = 5_000;
const staleAfterMs = 15 * 60_000;
const maxClockEstimateMs = 2 * pollIntervalMs;

export function telemetryEndpoint(value) {
  if (!value) return null;
  const url = new URL(value);
  if (url.protocol !== 'https:' || !/^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z][a-z0-9-]+$/.test(url.hostname) ||
      url.port || url.username || url.password || url.search || url.hash ||
      url.pathname !== '/v1/telemetry') throw new Error('Invalid live telemetry endpoint');
  return url.href;
}

export function createLiveFeed(endpoint, request = globalThis.fetch, clock = Date.now) {
  let staticRaw;
  let staticAt = -Infinity;
  return async function load(loadStatic) {
    if (!endpoint) return loadStatic();
    if (staticRaw === undefined || clock() - staticAt >= 60_000) {
      try {
        staticRaw = await loadStatic();
        staticAt = clock();
      } catch (error) {
        if (staticRaw === undefined) throw error;
        staticAt = clock();
      }
    }
    try {
      const response = await request(endpoint, {
        cache: 'no-store', credentials: 'omit', redirect: 'error', signal: AbortSignal.timeout(3500),
      });
      if (!response.ok || !/^application\/json\b/i.test(response.headers.get('content-type') ?? '')) return staticRaw;
      // Producer and visitor clocks can differ slightly; keep the static importer strict.
      const live = projectClearedTelemetry(await response.json(), clock() + 5_000);
      const feed = JSON.parse(staticRaw);
      const previous = feed.telemetry;
      if (previous && live.updated_at <= previous.updated_at) return staticRaw;
      if (clock() - Date.parse(live.updated_at) >= staleAfterMs) return staticRaw;
      return JSON.stringify({ ...feed, telemetry: { ...live, rows: live.rows.filter(isActiveTelemetryRow) } });
    } catch {
      return staticRaw;
    }
  };
}

export const liveEndpoint = typeof document === 'undefined' ? null
  : telemetryEndpoint(document.querySelector('meta[name="ple-telemetry-url"]')?.content);

export function createTelemetryStore(endpoint, target = globalThis.document) {
  const load = createLiveFeed(endpoint);
  const listeners = new Set();
  let state = { snapshot: null, clockSeconds: 0 };
  let inFlight = false;
  let interval;
  let ticker;
  const publish = (snapshot, clockSeconds) => {
    if (snapshot === state.snapshot && clockSeconds === state.clockSeconds) return;
    state = { snapshot, clockSeconds };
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
      const next = JSON.parse(await load(async () => '{}')).telemetry ?? null;
      if (!listeners.size || target.visibilityState !== 'visible') return;
      if (!next) {
        stopClock();
        if (state.snapshot && Date.now() - Date.parse(state.snapshot.updated_at) >= staleAfterMs) publish(null, 0);
        return;
      }
      if (state.snapshot && next.updated_at <= state.snapshot.updated_at) return;
      publish(next, 0);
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
        }
      };
    },
  };
}

export function selectTelemetry(live, published) {
  if (!live || published && live.updated_at <= published.updated_at) {
    return published;
  }
  return live;
}

export const telemetryStore = createTelemetryStore(liveEndpoint);
