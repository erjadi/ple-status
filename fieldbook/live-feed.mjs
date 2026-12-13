import { projectClearedTelemetry } from './telemetry-schema.mjs';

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
      if (previous && (live.cycle < previous.cycle || live.updated_at <= previous.updated_at)) return staticRaw;
      if (clock() - Date.parse(live.updated_at) >= 15 * 60_000) return staticRaw;
      return JSON.stringify({ ...feed, telemetry: live });
    } catch {
      return staticRaw;
    }
  };
}

export const liveEndpoint = typeof document === 'undefined' ? null
  : telemetryEndpoint(document.querySelector('meta[name="ple-telemetry-url"]')?.content);
export const loadFieldbook = createLiveFeed(liveEndpoint);
