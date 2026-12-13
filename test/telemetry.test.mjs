import assert from 'node:assert/strict';
import test from 'node:test';
import { projectClearedTelemetry } from '../scripts/telemetry.mjs';

const captured = '2026-01-01T00:00:00Z';
const lane = {
  lane: 'Roof Deck Design', phase: 'solve', completed_calls: 8, cumulative_input_tokens: null,
  cumulative_output_tokens: 42, compactions: 1, last_event_age_sec: 0, worker_cpu_pct: 123.4, worker_ram_mib: 14.1,
};
const source = {
  schema_version: 1, publication_clearance: 'cleared_by_owner', cycle: 'Cycle 3 (Fresh-Context Critic)',
  captured_at_utc: captured, token_semantics: 'cumulative_logged_request_tokens_not_window_or_cached_adjusted',
  lanes: [lane], totals: { completed_calls: 8, cumulative_input_tokens: null, cumulative_output_tokens: 42, compactions: 1, worker_ram_mib: 14.1 },
};

test('cleared telemetry preserves null and measured zero and strips source metadata', () => {
  assert.deepEqual(projectClearedTelemetry(source), {
    version: 1, cycle: 3, updated_at: captured, rows: [lane],
  });
});

test('telemetry fails closed on unknown data, invalid lanes, and misreported totals', () => {
  for (const change of [
    { publication_clearance: 'pending' },
    { lanes: [{ ...lane, raw_log: 'private' }] },
    { lanes: [{ ...lane, lane: 'private label' }] },
    { lanes: [lane, lane] },
    { lanes: [{ ...lane, completed_calls: -1 }] },
    { totals: { ...source.totals, cumulative_input_tokens: 0 } },
  ]) assert.throws(() => projectClearedTelemetry({ ...source, ...change }));
});
