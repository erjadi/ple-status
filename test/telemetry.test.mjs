import assert from 'node:assert/strict';
import test from 'node:test';
import { projectClearedTelemetry } from '../scripts/telemetry.mjs';
import { canonicalLane, formatLaneWallClock, formatWallClock, isActiveTelemetryRow, laneCategory, laneContextLabel, telemetryModelLabel, telemetryPhaseLabel, telemetryThinkingLabel } from '../fieldbook/telemetry-schema.mjs';
import { loadLiveSnapshot, splitLiveRows, telemetryEndpoint } from '../fieldbook/live-feed.mjs';
import { createTelemetryLegend, createTelemetryStagePill } from '../fieldbook/telemetry-legend.mjs';

test('the frozen Plumbline release tuple is accepted without allowing arbitrary version pairs', () => {
  const project = mentor_version => projectClearedTelemetry({
    ...source, lanes: [{ ...lane, runner_type: 'Plumbline-PLE', mentor_version }],
  }).rows[0];
  assert.equal(project('M3.5 / Plumbline-v1.1').mentor_version, 'M3.5 / Plumbline-v1.1');
  assert.throws(() => project('M3.5 / Plumbline-v1.0'), /Invalid public telemetry row/);
});

test('only allowlisted checkpoint provenance appears on resumed live lanes', () => {
  const badge = createLiveResumeBadge({ createElement: (_, __, text) => text });
  const project = extra => projectClearedTelemetry({ ...source, lanes: [{ ...lane, ...extra }] }).rows[0];
  assert.equal(badge({ row: project({}) }), null);
  assert.equal(badge({ row: project({ resumed_from_stage: 'audit' }) }), 'Resumed \u00b7 from audit');
  for (const [stage, label] of [['audit', 'solve_A'], ['repair_pass2', 'B5']]) {
    const row = project({ resumed_from_stage: stage, resumed_from_label: label });
    assert.equal(badge({ row }), `Resumed \u00b7 from ${stage} (${label})`);
  }
  for (const extra of [
    { resumed_from_label: 'B5' },
    { resumed_from_stage: 'unknown' },
    { resumed_from_stage: 'audit', resumed_from_label: '/private/solve_A' },
    { resumed_from_stage: 'audit', resumed_from_label: '192.0.2.1' },
    { resumed_from_stage: 'audit', resumed_from_label: 'unlisted' },
  ]) assert.throws(() => project(extra), /Invalid public telemetry row/);
});

test('cleared live cost fields are optional, preserve measured zero and reject invalid values', () => {
  const project = extra => projectClearedTelemetry({ ...source, lanes: [{ ...lane, ...extra }] }).rows[0];
  assert.deepEqual(project({}), lane);
  const cost = { cumulative_cached_input_tokens: 123, cumulative_cache_write_tokens: 4, live_cost_usd: 0 };
  assert.deepEqual(project(cost), { ...lane, ...cost });
  for (const extra of [
    { live_cost_usd: -0.01 }, { live_cost_usd: '1' }, { live_cost_usd: Infinity }, { live_cost_usd: null },
    { cumulative_cached_input_tokens: 1.25 }, { cumulative_cache_write_tokens: Number.MAX_SAFE_INTEGER + 1 },
  ]) assert.throws(() => project(extra), /Invalid public telemetry row/);
});

test('active grading is separate from agent runs, including offline review and retained runner usage', () => {
  const agent = { ...lane, host_label: 'runner-b', cumulative_input_tokens: 300 };
  const grading = { ...agent, phase: 'scoring', completed_calls: 900, cumulative_input_tokens: 5000 };
  const review = { ...lane, lane: 'Blind Critic 1', phase: 'critic' };
  const usage = createLiveUsage(() => undefined);
  const tick = (rows, second) => {
    const { agentRows, gradingRows } = splitLiveRows(rows);
    const totals = usage.update({ rows: agentRows, cycle: 26, updated_at: `2026-12-10T00:00:0${second}Z` });
    return { agentRows, gradingRows, groups: groupLiveRows(agentRows, totals) };
  };
  const mixed = tick([agent, grading, review], 1);
  assert.deepEqual(mixed.agentRows, [agent, review]);
  assert.deepEqual(mixed.gradingRows, [grading]);
  assert.equal(mixed.groups[0].calls, agent.completed_calls);
  assert.equal(mixed.groups[0].input, 300);
  assert.deepEqual(tick([grading], 2).groups, []);
  const restarted = tick([{ ...agent, cumulative_input_tokens: 20 }], 3);
  assert.equal(restarted.groups[0].input, 20);
  assert.deepEqual(restarted.gradingRows, []);
});

test('the legend lists all six stages using the same labels as the live badges', () => {
  const render = createTelemetryLegend({
    createElement: (type, props, ...children) => typeof type === 'function' ? type(props) : { type, props, children },
  });
  const text = node => typeof node === 'string' ? node : (Array.isArray(node) ? node : node.children).map(text).join(' ');
  const content = text(render());
  for (const phase of ['ingest', 'compile', 'solve', 'export', 'audit', 'interview']) {
    assert.ok(content.includes(telemetryPhaseLabel({ phase })));
  }
});

test('runner usage survives lane completion, phase resets, and refresh until a verified idle or cycle change', () => {
  const values = new Map();
  const storage = () => ({
    getItem: key => values.get(key),
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key),
  });
  const first = { ...lane, host_label: 'runner-a', cumulative_input_tokens: 300, cumulative_output_tokens: 20 };
  const second = { ...first, lane: 'Roof Deck Design', cumulative_input_tokens: 200 };
  const other = { ...first, host_label: 'runner-b', cumulative_input_tokens: 100 };
  const snapshot = (rows, second, cycle = 26) => ({ rows, cycle, updated_at: `2026-12-10T00:00:0${second}Z` });
  const live = createLiveUsage(storage);
  const initial = live.update(snapshot([first, second, other], 1)).get('starlight-byte');
  assert.deepEqual([initial.calls, initial.input, initial.output], [16, 500, 40]);
  const audit = { ...second, host_label: 'starlight-byte', phase: 'audit', completed_calls: 1, cumulative_input_tokens: 30, cumulative_output_tokens: null };
  const [runner] = groupLiveRows([audit], createLiveUsage(storage).update(snapshot([audit], 2)));
  assert.equal(runner.lanes.length, 1);
  assert.deepEqual([runner.calls, runner.input, runner.output], [16, 500, 40]);
  assert.equal(live.update(snapshot([other], 3)).has('starlight-byte'), false);
  assert.equal(live.update(snapshot([audit], 4)).get('starlight-byte').input, 30);
  assert.equal(live.update(snapshot([first], 5, 27)).get('starlight-byte').input, 300);
  assert.equal(live.update(snapshot([], 6, 27)).size, 0);
  assert.equal(createLiveUsage(storage).update(snapshot([audit], 7, 27)).get('starlight-byte').input, 30);
});

test('runner totals retain completed tracked and adjusted costs without estimating missing costs', () => {
  const live = createLiveUsage(() => undefined);
  const base = { ...lane, host_label: 'runner-a', cumulative_input_tokens: 1_000_000, cumulative_output_tokens: 0 };
  const tracked = { ...base, runner_type: 'Plumbline-PLE', live_cost_usd: 0 };
  const adjusted = { ...base, lane: 'Wind Diaphragm Shear', runner_type: 'Copilot CLI',
    live_cost_usd: 0.44, cumulative_cached_input_tokens: 900_000 };
  const legacy = { ...base, lane: 'Data Center Site Model' };
  const tick = (rows, second) => live.update({ rows, cycle: 1, updated_at: `2026-12-10T00:00:0${second}Z` }).get('starlight-byte').costs;
  assert.deepEqual(tick([tracked, adjusted, legacy], 1), [
    { label: 'Tracked cost', value: '$0.00 (1/3 lanes)' },
    { label: 'Cache-adjusted cost eq.', value: '~$0.44 (1/3 lanes)' },
  ]);
  assert.deepEqual(tick([legacy], 2), tick([tracked, adjusted, legacy], 3));
  const { live_cost_usd, ...usageOnly } = adjusted;
  assert.equal(tick([usageOnly], 4).some(cost => cost.label === 'Cache-adjusted cost eq.'), false);
  const { cumulative_cached_input_tokens, ...costWithoutCache } = adjusted;
  assert.equal(tick([costWithoutCache], 5).some(cost => cost.label === 'Cache-adjusted cost eq.'), false);
});

test('runner usage does not count a newly reported lane label as a separate attempt', () => {
  const usage = createLiveUsage(() => undefined);
  const row = { ...lane, host_label: 'runner-b', cumulative_input_tokens: 300 };
  const snap = { cycle: 26, updated_at: '2026-12-10T00:00:01Z' };
  usage.update({ ...snap, rows: [row] });
  const richer = { ...row, model_name: 'google-cloud/gemini-4-neon', cumulative_input_tokens: 500 };
  const extra = { ...richer, model_name: 'gpt-6.2-astra', cumulative_input_tokens: 100 };
  assert.equal(usage.update({ ...snap, updated_at: '2026-12-10T00:00:02Z', rows: [richer] }).get('runner-b').input, 500);
  const bare = { ...richer, model_name: 'gemini-4-neon' };
  assert.equal(usage.update({ ...snap, updated_at: '2026-12-10T00:00:03Z', rows: [bare, extra] }).get('runner-b').input, 600);
});
import { createLiveCostDetails, createLiveInputTokens, createLiveModelBadge, createLiveResumeBadge, createLiveRunGroups, createLiveUsage, groupLiveRows } from '../fieldbook/live-run-groups.mjs';

test('compact live lanes render short badges only for public model identifiers', () => {
  const render = createLiveModelBadge({ createElement: (tag, props, text) => ({ tag, props, text }) });
  for (const [model_name, text] of [
    ['google-cloud/claude-opus-5.5', 'Opus 5.5'],
    ['claude-sonnet-5.5', 'Sonnet 5.5'],
    ['gpt-6.2-sol', 'GPT-6.2-Sol'],
    ['gpt-6.2-astra', 'GPT-6.2-Astra'],
    ['google-cloud/gemini-4-neon', 'Neon'],
    ['gemma-4-26b', 'Gemma 4 26B'],
  ]) {
    const row = projectClearedTelemetry({ ...source, lanes: [{ ...lane, model_name }] }).rows[0];
    assert.deepEqual(render({ row, compact: true }), { tag: 'span', props: { className: 'live-runs-model' }, text });
    assert.equal(render({ row, compact: false }), null);
  }
  for (const model_name of [undefined, null, 'gpt-6.2-Sol', 'Opus 5.5', '192.0.2.1', 'https://worker.example/private']) {
    const row = { model_name, host_label: 'runner-a', runner_type: 'Copilot CLI' };
    assert.equal(render({ row, compact: true }), null);
  }
});

test('compact lane badges combine only known public model and mentor labels', () => {
  const render = createLiveModelBadge({ createElement: (_, __, text) => text });
  const model = { model_name: 'claude-opus-5.5' };
  const recipe = { mentor_version: 'M3.5 / Plumbline-v1.1' };
  const project = fields => projectClearedTelemetry({ ...source, lanes: [{ ...lane, ...fields }] }).rows[0];
  assert.equal(render({ row: project({ ...model, ...recipe }), compact: true }), 'Opus 5.5 \u00b7 M3.5 / Plumbline-v1.1');
  assert.equal(render({ row: project({ mentor_version: 'V2' }), compact: true }), 'V2');
  assert.equal(render({ row: project(recipe), compact: false }), null);
  for (const mentor_version of [null, 'M3.6', 'M4.0 / Plumbline-v2.0', 'V2\n', '192.0.2.1', 'https://worker.example/private']) {
    assert.equal(render({ row: { ...model, mentor_version }, compact: true }), 'Opus 5.5');
    assert.equal(render({ row: { mentor_version }, compact: true }), null);
  }
  assert.equal(render({ row: { ...recipe, model_name: 'https://worker.example/private' }, compact: true }), recipe.mentor_version);
  assert.equal(render({ row: { recipe_version: recipe.mentor_version }, compact: true }), null);
});

test('live input counts show cached / total only when the cache split is known', () => {
  const render = createLiveInputTokens({ createElement: (_, props, text) => ({ props, text }) });
  const row = { cumulative_input_tokens: 17_511_046, cumulative_cached_input_tokens: 16_171_518 };
  assert.equal(render({ row }).text, '16.2M / 17.5M');
  assert.equal(render({ row: { ...row, cumulative_cached_input_tokens: 0 } }).text, '0 / 17.5M');
  assert.equal(render({ rows: [row, { cumulative_input_tokens: 1_000_000 }] }).text, '18.5M');
  assert.equal(render({ rows: [row, {}] }), 'Incomplete \u00b7 no total');
});

test('live cost cells expose the basis for reported costs and a generic reason for missing costs', () => {
  const render = createLiveCostDetails({ createElement: (_, props, ...children) => ({ props, children }) });
  const row = { runner_type: 'Copilot CLI', cumulative_cached_input_tokens: 42, live_cost_usd: 13.558197 };
  const [values] = render({ row }).children;
  assert.deepEqual(values[0].children, ['~$13.56']);
  assert.equal(values[0].props['aria-label'], 'Cache-adjusted cost eq.: ~$13.56');
  const reason = 'Live cost unavailable: required cost data is missing.';
  for (const props of [
    { row: { ...row, live_cost_usd: undefined } },
    { rows: [{ ...row, cumulative_cached_input_tokens: undefined }] },
  ]) {
    assert.deepEqual(render(props), {
      props: { title: reason },
      children: [
        { props: { 'aria-hidden': true }, children: ['\u2014'] },
        { props: { className: 'sr-only' }, children: [reason] },
      ],
    });
  }
});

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

test('all seven benchmark lanes have a category without changing the feed contract', () => {
  const names = [
    lane.lane, 'Seismic Diaphragm Shear', 'Wind Diaphragm Shear', 'EOR Review Corrections',
    'Data Center Site Model', 'MV Conveyance Study', 'Data Hall MEP Routing',
  ];
  const result = projectClearedTelemetry({
    ...source, lanes: names.map(name => ({ ...lane, lane: name })),
    totals: { completed_calls: 56, cumulative_input_tokens: null, cumulative_output_tokens: 294, compactions: 7, worker_ram_mib: 98.7 },
  });
  assert.deepEqual(result.rows.map(row => laneCategory(row.lane)),
    ['Structural', 'Structural', 'Structural', 'Structural', 'Civil', 'Electrical', 'Mechanical']);
  assert.equal(laneCategory('Review Corrections'), 'Structural');
});

test('a full public development sweep can share a snapshot with transfer and review lanes', () => {
  const taskIds = [
    'backfeed-energization-reply', 'cooling-water-flush-plan', 'data-center-site-model',
    'data-hall-device-takeoff', 'data-hall-mep-routing', 'data-hall-mep-routing-offset',
    'division-26-specifications', 'emergency-spillway-check', 'engineers-estimate-check',
    'eor-review-corrections', 'fill-compaction-acceptance', 'fire-solve-convergence',
    'fire-test-validation-memo', 'footing-settlement-verification', 'foundation-strategy',
    'frame-extension-method', 'heat-rejection-life-cycle-cost', 'landscape-sheet-revision',
    'les-mesh-resolution', 'lv-cable-sizing', 'mv-conveyance-study', 'permission-to-operate-memo',
    'pre-application-capacity-response', 'roof-deck-design', 'seismic-diaphragm-shear',
    'shoring-design-verification', 'solar-supplemental-review', 'solar-witness-test-package',
    'wind-diaphragm-shear',
  ];
  const lanes = [
    ...taskIds.map(task => ({ ...lane, lane: task, host_label: 'runner-b' })),
    ...taskIds.slice(0, 4).map(task => ({ ...lane, lane: canonicalLane(task), host_label: 'starlight-byte' })),
    ...Array.from({ length: 6 }, (_, index) => ({ ...lane, lane: `Blind Critic ${index + 1}`, phase: 'critic' })),
  ];
  const totals = { completed_calls: 8 * lanes.length, cumulative_input_tokens: null,
    cumulative_output_tokens: 42 * lanes.length, compactions: lanes.length, worker_ram_mib: 14.1 * lanes.length };
  assert.equal(projectClearedTelemetry({ ...source, lanes, totals }).rows.length, 39);
  assert.equal(new Set(taskIds.map(canonicalLane)).size, 29);
  assert.throws(() => projectClearedTelemetry({
    ...source, lanes: [{ ...lane, lane: 'data-hall-mep-routing-private' }],
  }), /Invalid public telemetry row/);
});

test('cleared telemetry preserves null and measured zero and strips source metadata', () => {
  assert.deepEqual(projectClearedTelemetry(source), {
    version: 1, cycle: 3, updated_at: captured, rows: [lane],
  });

  test('wall clock accepts measured elapsed seconds without changing totals or older snapshots', () => {
    assert.equal(formatWallClock(lane.wall_clock_sec), 'Unavailable');
    for (const [seconds, label] of [[null, 'Unavailable'], [0, '0:00:00'], [3662, '1:01:02']]) {
      const snapshot = projectClearedTelemetry({ ...source, lanes: [{ ...lane, wall_clock_sec: seconds }] });
      assert.equal(formatWallClock(snapshot.rows[0].wall_clock_sec), label);
    }
    for (const seconds of [-1, 1.5, '60']) {
      assert.throws(() => projectClearedTelemetry({ ...source, lanes: [{ ...lane, wall_clock_sec: seconds }] }));
    }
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

test('wall clock distinguishes stage and total with a fallback for older rows', () => {
  for (const [clocks, expected] of [
    [{ wall_clock_sec: 315, total_wall_clock_sec: 4752 }, '05:15 / 79:12'],
    [{ wall_clock_sec: 0, total_wall_clock_sec: 0 }, '00:00 / 00:00'],
    [{ wall_clock_sec: 315 }, '0:05:15'],
    [{ wall_clock_sec: null, total_wall_clock_sec: 4752 }, '1:19:12'],
    [{}, 'Unavailable'],
  ]) {
    const snapshot = projectClearedTelemetry({ ...source, lanes: [{ ...lane, ...clocks }] });
    assert.equal(formatLaneWallClock(snapshot.rows[0]), expected);
  }
  for (const total of [314, -1, 4752.5, '4752', null]) {
    assert.throws(() => projectClearedTelemetry({
      ...source, lanes: [{ ...lane, wall_clock_sec: 315, total_wall_clock_sec: total }],
    }), /Invalid public telemetry row/);
  }
  const pair = { wall_clock_sec: 315, total_wall_clock_sec: 4752 };
  assert.equal(formatLaneWallClock(pair, 1), '05:16 / 79:13');
  assert.equal(formatLaneWallClock({ wall_clock_sec: 315 }, 1), '0:05:16');
  assert.equal(formatLaneWallClock({}, 1), 'Unavailable');
  assert.deepEqual(pair, { wall_clock_sec: 315, total_wall_clock_sec: 4752 });
});

test('matched task lanes stay distinct only when both have different known context tiers', () => {
  const first = { ...lane, context_tier: 'default' };
  const second = { ...lane, context_tier: 'long_context' };
  const totals = { completed_calls: 16, cumulative_input_tokens: null, cumulative_output_tokens: 84, compactions: 2, worker_ram_mib: 28.2 };
  assert.deepEqual(projectClearedTelemetry({ ...source, lanes: [first, second], totals }).rows, [first, second]);
  for (const rows of [[first, first], [first, lane], [lane, second], [first, { ...second, context_tier: 'unknown' }]]) {
    assert.throws(() => projectClearedTelemetry({ ...source, lanes: rows, totals }), /Invalid public telemetry row/);
  }
});

test('host identity is optional and restricted to public runner aliases', () => {
  const labeled = { ...lane, host_label: 'starlight-byte' };
  assert.deepEqual(projectClearedTelemetry({ ...source, lanes: [labeled] }).rows, [labeled]);
  assert.equal(Object.hasOwn(projectClearedTelemetry(source).rows[0], 'host_label'), false);
  for (const invalid of [
    { ...labeled, host_label: '192.0.2.1' },
    { ...labeled, host_label: 'worker.example' },
    { ...labeled, host_label: 'runner-z' },
    { ...labeled, host_label: 'runner-a\n' },
    { ...labeled, lane: 'Blind Critic 1', phase: 'critic' },
  ]) {
    assert.throws(() => projectClearedTelemetry({ ...source, lanes: [invalid] }), /Invalid public telemetry row/);
  }
});

test('active stage details are opt-in and limited to exact public labels', () => {
  const labeled = { ...lane, model_name: 'gemini-4-neon', reasoning_effort: 'medium', runner_type: 'Copilot CLI' };
  assert.deepEqual(projectClearedTelemetry({ ...source, lanes: [labeled] }).rows, [labeled]);
  const partial = { ...lane, runner_type: 'FreeHand' };
  assert.deepEqual(projectClearedTelemetry({ ...source, lanes: [partial] }).rows, [partial]);
  const plumbline = { ...labeled, runner_type: 'Plumbline-PLE', mentor_version: 'M1.0 / Plumbline-v1.0' };
  assert.deepEqual(projectClearedTelemetry({ ...source, lanes: [plumbline] }).rows, [plumbline]);
  const copilot = { ...labeled, mentor_version: 'M1.0 / CopilotCLI-v1.0' };
  assert.deepEqual(projectClearedTelemetry({ ...source, lanes: [copilot] }).rows, [copilot]);
  for (const recipe of ['M1.1', 'M2.0', 'M2.1', 'M3.0', 'M3.1', 'M3.2']) {
    for (const runner of ['Plumbline-v1.0', 'CopilotCLI-v1.0']) {
      const versioned = { ...labeled, mentor_version: `${recipe} / ${runner}`, reasoning_effort: 'xhigh' };
      assert.deepEqual(projectClearedTelemetry({ ...source, lanes: [versioned] }).rows, [versioned]);
      assert.equal(telemetryThinkingLabel(versioned.reasoning_effort), 'XHigh');
    }
  }
  for (const invalid of [
    { ...labeled, model_name: 'https://worker.example/private' },
    { ...labeled, model_name: 'google-cloud/gpt-6.2-astra' },
    { ...labeled, reasoning_effort: 'default' },
    { ...labeled, runner_type: 'FreeHand\n' },
    { ...plumbline, mentor_version: 'M1.0 / Unknown-v1.0' },
    { ...partial, lane: 'Blind Critic 1', phase: 'critic' },
  ]) {
    assert.throws(() => projectClearedTelemetry({ ...source, lanes: [invalid] }), /Invalid public telemetry row/);
  }

  const totals = { ...source.totals, completed_calls: 16, cumulative_output_tokens: 84, compactions: 2, worker_ram_mib: 28.2 };
  for (const distinct of [{ ...labeled, model_name: 'gpt-6.2-astra' }, { ...labeled, runner_type: 'FreeHand' }]) {
    assert.deepEqual(projectClearedTelemetry({ ...source, lanes: [labeled, distinct], totals }).rows, [labeled, distinct]);
  }
  const changedEffort = { ...labeled, reasoning_effort: 'high' };
  assert.throws(() => projectClearedTelemetry({ ...source, lanes: [labeled, changedEffort], totals }), /Invalid public telemetry row/);
});

test('sanctioned model aliases retain public labels without creating duplicate lane identities', () => {
  const models = [
    ['gemini-4-neon', 'Gemini 4 Neon'], ['gemini-4-carbon', 'Gemini 4 Carbon'],
    ['gemini-4-hydrogen', 'Gemini 4 Hydrogen'], ['gemini-4-argon', 'Gemini 4 Argon'],
    ['gemini-3.8-flash', 'Gemini 3.8 Flash'], ['gemini-3.1-pro-preview', 'Gemini 3.1 Pro Preview'],
    ['gemma-4-26b', 'Gemma 4 26B'], ['claude-opus-5-5', 'Claude Opus 5.5'],
    ['claude-opus-5.5', 'Claude Opus 5.5'], ['gpt-oss-120b', 'GPT-OSS 120B'],
    ['glm-5.2', 'GLM-5.2'], ['llama-4-maverick', 'Llama 4 Maverick'],
  ];
  for (const [id, label] of models) {
    for (const model_name of [id, `google-cloud/${id}`]) {
      const { rows } = projectClearedTelemetry({ ...source, lanes: [{ ...lane, model_name }] });
      assert.equal(telemetryModelLabel(rows[0].model_name), label);
    }
  }
  const lanes = ['claude-opus-5.5', 'google-cloud/claude-opus-5-5'].map(model_name => ({ ...lane, model_name }));
  const totals = { completed_calls: 16, cumulative_input_tokens: null, cumulative_output_tokens: 84,
    compactions: 2, worker_ram_mib: 28.2 };
  assert.throws(() => projectClearedTelemetry({ ...source, lanes, totals }), /Invalid public telemetry row/);
});

test('exact Sonnet and Sol model IDs distinguish concurrent runs without inferring missing details', () => {
  const base = { ...lane, context_tier: 'default', runner_type: 'Copilot CLI' };
  const sonnet = { ...base, model_name: 'claude-sonnet-5.5' };
  const sol = { ...base, model_name: 'gpt-6.2-sol' };
  const totals = { ...source.totals, completed_calls: 16, cumulative_output_tokens: 84, compactions: 2, worker_ram_mib: 28.2 };
  const { rows } = projectClearedTelemetry({ ...source, lanes: [sonnet, sol], totals });
  assert.deepEqual(rows, [sonnet, sol]);
  assert.deepEqual(rows.map(row => telemetryModelLabel(row.model_name)), ['Claude Sonnet 5.5', 'GPT-6.2 Sol']);
  assert.equal(laneContextLabel(rows[0].context_tier), 'Default context');
  assert.equal(telemetryThinkingLabel(rows[0].reasoning_effort), 'Unavailable');

  const [unlabeled] = projectClearedTelemetry({ ...source, lanes: [base] }).rows;
  assert.equal(Object.hasOwn(unlabeled, 'model_name'), false);
  assert.equal(telemetryModelLabel(unlabeled.model_name), 'Unavailable');
  for (const lanes of [[sonnet, base], [sol, sol]]) {
    assert.throws(() => projectClearedTelemetry({ ...source, lanes, totals }), /Invalid public telemetry row/);
  }
  for (const model_name of ['claude-sonnet-5-5', 'google-cloud/claude-sonnet-5.5', 'google-cloud/gpt-6.2-sol', 'gpt-6.2-Sol']) {
    assert.throws(() => projectClearedTelemetry({ ...source, lanes: [{ ...base, model_name }] }), /Invalid public telemetry row/);
  }
});

test('active host groups exclude finished lanes and do not invent missing call counts', () => {
  const first = { ...lane, host_label: 'runner-a', completed_calls: 0 };
  const second = { ...lane, host_label: 'starlight-byte' };
  const unavailable = { ...lane, host_label: 'runner-b', completed_calls: null };
  const finished = { ...lane, host_label: 'runner-c', phase: 'complete' };
  const held = { ...lane, host_label: 'runner-b', phase: 'held' };
  const groups = groupLiveRows([lane, unavailable, first, held, second, finished].filter(isActiveTelemetryRow));
  assert.deepEqual(groups.map(({ host, lanes, calls }) => ({ host, lanes, calls })), [
    { host: 'runner-b', lanes: [unavailable], calls: null },
    { host: 'starlight-byte', lanes: [first, second], calls: 8 },
    { host: null, lanes: [lane], calls: 8 },
  ]);
  assert.deepEqual(groupLiveRows([finished, held].filter(isActiveTelemetryRow)), []);
});

test('host rollups sum complete metrics and count active stages without treating missing values as zero', () => {
  const solve = { ...lane, host_label: 'runner-b', cumulative_input_tokens: 80, compactions: 0 };
  const audit = { ...solve, phase: 'audit', cumulative_input_tokens: 120, cumulative_output_tokens: null, worker_ram_mib: 0, compactions: 2 };
  const [{ calls, input, output, compactions, ramMiB, waves }] = groupLiveRows([audit, solve]);
  assert.deepEqual({ calls, input, output, compactions, ramMiB, waves }, {
    calls: 16, input: 200, output: null, compactions: 2, ramMiB: 14.1,
    waves: [{ label: 'Solve', count: 1 }, { label: 'Audit & Repair', count: 1 }],
  });
});

test('the strict live validator maps all six stages and legacy aliases without numbering offline review', () => {
  for (const [phase, label] of [
    ['ingest', '1/6 Ingest'], ['extract', '1/6 Ingest'], ['stage0', '1/6 Ingest'],
    ['stage05', '1/6 Ingest'], ['compile', '2/6 Compile'], ['stage075', '2/6 Compile'],
    ['solve', '3/6 Solve'], ['export', '4/6 Export'], ['audit', '5/6 Audit & Repair'],
    ['stage3', '5/6 Audit & Repair'], ['interview', '6/6 Interview'], ['scoring', 'Scoring'],
  ]) {
    const snapshot = projectClearedTelemetry({ ...source, lanes: [{ ...lane, phase }] });
    assert.equal(telemetryPhaseLabel(snapshot.rows[0]), label);
  }
  assert.throws(() => projectClearedTelemetry({ ...source, lanes: [{ ...lane, phase: 'stage99' }] }),
    /Invalid public telemetry row/);
  assert.equal(telemetryPhaseLabel({ lane: 'Blind Critic 1', phase: 'critic' }), 'Offline review');
  const [runner] = groupLiveRows(['ingest', 'extract', 'stage075', 'interview']
    .map(phase => ({ ...lane, host_label: 'runner-b', phase })));
  assert.deepEqual(runner.waves, [{ label: 'Ingest', count: 2 }, { label: 'Compile', count: 1 }, { label: 'Interview', count: 1 }]);
});

test('a cleared exact unknown phase stays active without changing null or zero readings', async () => {
  const row = {
    ...lane, phase: 'unknown', host_label: 'runner-b', completed_calls: 0, worker_ram_mib: 0, wall_clock_sec: null,
  };
  const envelope = {
    ...source, lanes: [row], totals: { ...source.totals, completed_calls: 0, worker_ram_mib: 0 },
  };
  const snapshot = projectClearedTelemetry(envelope);
  assert.deepEqual(snapshot.rows, [row]);
  const live = await loadLiveSnapshot('https://telemetry.example.com/v1/telemetry',
    async () => Response.json(envelope), () => Date.parse(captured) + 1000);
  assert.deepEqual(live, { status: 'live', snapshot });
  const { agentRows, gradingRows } = splitLiveRows(live.snapshot.rows);
  assert.deepEqual(gradingRows, []);
  const usage = createLiveUsage(() => undefined).update({ ...snapshot, rows: agentRows });
  const [group] = groupLiveRows(agentRows, usage);
  assert.deepEqual([group.host, group.lanes, group.calls, group.input, group.ramMiB],
    ['runner-b', [row], 0, null, 0]);
  for (const phase of ['Unknown', 'unknown ', 'unreported', null, undefined]) {
    assert.throws(() => projectClearedTelemetry({ ...envelope, lanes: [{ ...row, phase }] }),
      /Invalid public telemetry row/);
  }
});

test('compact and expanded runner rows show an unnumbered Not reported badge and count', () => {
  const react = {
    createElement: (type, props, ...children) => typeof type === 'function' ? type(props) : { type, props, children },
    useState: () => [true],
  };
  const StagePill = createTelemetryStagePill(react);
  const RunGroups = createLiveRunGroups(react);
  const unknown = { ...lane, phase: 'unknown', host_label: 'runner-b' };
  const known = { ...unknown, lane: 'Roof Deck Design', phase: 'export' };
  const text = node => Array.isArray(node) ? node.map(text).join(' ') :
    typeof node === 'string' ? node : node?.children ? text(node.children) : '';
  for (const [compact, columns] of [[true, 4], [false, 16]]) {
    const [group] = RunGroups({ rows: [unknown, known], compact,
      renderRows: rows => rows.map(row => react.createElement('tr', null, react.createElement(StagePill, { row }))) });
    const [summary, rows] = group.children;
    assert.equal(summary.children[0].props.colSpan, columns);
    assert.match(text(summary), /2 lanes\s+1 Export 1 Not reported/);
    assert.doesNotMatch(text(group), /Ingest|Solve/);
    assert.deepEqual(rows.map(text), ['Not reported', '4/6 Export']);
  }
});

test('otherwise identical live lanes are distinct only when both hosts are known and different', () => {
  const first = { ...lane, host_label: 'runner-a' };
  const remote = { ...lane, host_label: 'runner-b' };
  const totals = { ...source.totals, completed_calls: 16, cumulative_output_tokens: 84, compactions: 2, worker_ram_mib: 28.2 };
  assert.deepEqual(projectClearedTelemetry({ ...source, lanes: [first, remote], totals }).rows, [first, remote]);
  for (const second of [first, lane, { ...first, host_label: 'starlight-byte' }]) {
    assert.throws(() => projectClearedTelemetry({ ...source, lanes: [first, second], totals }), /Invalid public telemetry row/);
  }
});

test('cross-domain snapshots accept the Mechanical task and the known MV alias without double-counting', () => {
  const electrical = { ...lane, lane: 'Mv Conveyance Study', context_tier: 'long_context' };
  const mechanical = { ...lane, lane: 'Heat Rejection Life Cycle Cost' };
  const totals = { completed_calls: 16, cumulative_input_tokens: null, cumulative_output_tokens: 84, compactions: 2, worker_ram_mib: 28.2 };
  const snapshot = projectClearedTelemetry({ ...source, lanes: [electrical, mechanical], totals });
  assert.deepEqual(snapshot.rows.map(row => laneCategory(row.lane)), ['Electrical', 'Mechanical']);
  assert.equal(canonicalLane(electrical.lane), 'MV Conveyance Study');
  const duplicate = { ...electrical, lane: 'MV Conveyance Study' };
  assert.throws(() => projectClearedTelemetry({ ...source, lanes: [electrical, duplicate], totals }), /Invalid public telemetry row/);
});

test('mixed snapshots preserve explicit row cycles', async () => {
  const first = { ...lane, cycle: 5 };
  const second = { ...lane, cycle: 6 };
  const totals = { completed_calls: 16, cumulative_input_tokens: null, cumulative_output_tokens: 84, compactions: 2, worker_ram_mib: 28.2 };
  const mixed = { ...source, cycle: 'Cycle 2', captured_at_utc: '2026-01-01T00:04:00Z', lanes: [first, second], totals };
  const { snapshot: telemetry } = await loadLiveSnapshot('https://telemetry.example.com/v1/telemetry',
    async () => Response.json(mixed), () => Date.parse('2026-01-01T00:04:05Z'));
  assert.deepEqual(telemetry.rows, [first, second]);
  for (const invalid of [lane, first, { ...second, cycle: 0 }, { ...second, cycle: '6' }]) {
    assert.throws(() => projectClearedTelemetry({ ...mixed, lanes: [first, invalid] }), /Invalid public telemetry row/);
  }
});

test('mentor version is independent of cycle and accepts only a public version identifier', () => {
  const versioned = { ...lane, mentor_version: 'V2' };
  const snapshot = projectClearedTelemetry({ ...source, lanes: [versioned] });
  assert.equal(snapshot.cycle, 3);
  assert.deepEqual(snapshot.rows, [versioned]);
  for (const mentor_version of ['V0', 'v2', 'V2 private/path', 2, null]) {
    assert.throws(() => projectClearedTelemetry({ ...source, lanes: [{ ...lane, mentor_version }] }), /Invalid public telemetry row/);
  }
});

test('all twelve split-workflow and baseline workers retain separate public identities', () => {
  const phases = ['extract', 'solve', 'audit'];
  const lanes = ['Seismic Diaphragm Shear', 'Wind Diaphragm Shear', 'MV Conveyance Study'].flatMap(name => {
    const baseline = { ...lane, lane: name, cycle: 11, context_tier: 'long_context', mentor_version: 'V2' };
    return [baseline, ...phases.map((phase, index) => ({
      ...baseline, phase, mentor_version: 'V2 + 4-Subthread', replicate: index + 1,
    }))];
  });
  const data = { ...source, cycle: 'Cycle 11 (Run 11)', lanes,
    totals: { completed_calls: 96, cumulative_input_tokens: null, cumulative_output_tokens: 504, compactions: 12, worker_ram_mib: 169.2 } };
  const snapshot = projectClearedTelemetry(data);
  assert.deepEqual(snapshot.rows, lanes);
  assert.deepEqual(snapshot.rows.slice(0, 4).map(telemetryPhaseLabel),
    ['3/6 Solve', '1/6 Ingest', '3/6 Solve', '5/6 Audit & Repair']);
  for (const invalid of [{ replicate: 0 }, { replicate: 10 }, { replicate: 2 }, { mentor_version: 'V2 + Unreviewed' }]) {
    assert.throws(() => projectClearedTelemetry({ ...data, lanes: [lanes[0], { ...lanes[1], ...invalid }, ...lanes.slice(2)] }),
      /Invalid public telemetry row/);
  }
});

test('Wind baseline and MarginAtoms can share repeat numbers and retain their own clocks', () => {
  const lanes = ['V2', 'V2 + MarginAtoms'].flatMap((mentor_version, arm) =>
    [1, 2, 3].map(replicate => ({
      ...lane, lane: 'Wind Diaphragm Shear', phase: 'solve', cycle: 14,
      context_tier: 'long_context', mentor_version, replicate,
      wall_clock_sec: 60 * replicate + arm,
    })));
  const data = { ...source, cycle: 'Cycle 14 (Run 14)', lanes,
    totals: { completed_calls: 48, cumulative_input_tokens: null, cumulative_output_tokens: 252, compactions: 6, worker_ram_mib: 84.6 } };
  const snapshot = projectClearedTelemetry(data);
  assert.deepEqual(snapshot.rows, lanes);
  assert.deepEqual(snapshot.rows.map(row => formatWallClock(row.wall_clock_sec)),
    ['0:01:00', '0:02:00', '0:03:00', '0:01:01', '0:02:01', '0:03:01']);
  assert.equal(telemetryPhaseLabel(snapshot.rows[3]), '3/6 Solve');
});

test('all twelve Bare and PleSkills workers retain separate clocks and repeat identities', () => {
  const names = ['Seismic Diaphragm Shear', 'MV Conveyance Study', 'Cooling Water Flush Plan', 'Heat Rejection Life Cycle Cost'];
  const lanes = ['Bare', 'Bare + PleSkills'].flatMap((mentor_version, arm) =>
    names.flatMap((name, index) => Array.from({ length: index < 2 ? 2 : 1 }, (_, i) => ({
      ...lane, lane: name, phase: 'solve', cycle: 15, context_tier: 'long_context',
      mentor_version, replicate: i + 1, wall_clock_sec: 60 + 10 * index + 2 * i + arm,
    }))));
  const data = { ...source, cycle: 'Cycle 15 (Run 15)', lanes,
    totals: { completed_calls: 96, cumulative_input_tokens: null, cumulative_output_tokens: 504, compactions: 12, worker_ram_mib: 169.2 } };
  const snapshot = projectClearedTelemetry(data);
  assert.equal(snapshot.rows.length, 12);
  assert.deepEqual(snapshot.rows, lanes);
  assert.equal(formatWallClock(snapshot.rows[6].wall_clock_sec), '0:01:01');
});

for (const [cycle, mentor, secondTask] of [
  [16, 'Bare + RegV2', 'Cooling Water Flush Plan'],
  [17, 'Bare + ClauseLedger', 'MV Conveyance Study'],
  [18, 'Bare + ClauseLedgerV3', 'MV Conveyance Study'],
]) {
  test(`${mentor} telemetry preserves all nine Seismic and three ${secondTask} repeats`, () => {
    const lanes = [['Seismic Diaphragm Shear', 9], [secondTask, 3]].flatMap(([name, count]) =>
      Array.from({ length: count }, (_, i) => ({
        ...lane, lane: name, phase: 'solve', cycle, context_tier: 'long_context',
        mentor_version: mentor, replicate: i + 1, wall_clock_sec: 60 + i,
      })));
    const data = { ...source, cycle: `Cycle ${cycle} (Run ${cycle})`, lanes,
      totals: { completed_calls: 96, cumulative_input_tokens: null, cumulative_output_tokens: 504, compactions: 12, worker_ram_mib: 169.2 } };
    const snapshot = projectClearedTelemetry(data);
    assert.deepEqual(snapshot.rows, lanes);
    assert.equal(formatWallClock(snapshot.rows[8].wall_clock_sec), '0:01:08');
  });
}

for (const [cycle, baseline, candidate] of [
  [19, 'Bare + ClauseLedger', 'Bare + ClauseLedger + SpatialAudit'],
  [22, 'Bare + ClauseLedger', 'Bare + ClauseLedger v2.3.1'],
]) {
  test(`Run ${cycle} telemetry preserves distinct baseline and candidate labels on MV Conveyance`, () => {
    const lanes = [[baseline, 3], [candidate, 9]]
      .flatMap(([mentor_version, count]) => Array.from({ length: count }, (_, index) => ({
        ...lane, lane: 'MV Conveyance Study', phase: 'solve', cycle, context_tier: 'long_context',
        mentor_version, replicate: index + 1, wall_clock_sec: 60 + index,
      })));
    const data = { ...source, cycle: `Cycle ${cycle} (Run ${cycle})`, lanes,
      totals: { completed_calls: 96, cumulative_input_tokens: null, cumulative_output_tokens: 504, compactions: 12, worker_ram_mib: 169.2 } };
    assert.deepEqual(projectClearedTelemetry(data).rows, lanes);
  });
}

test('six blind offline reviews can share a fresh feed with benchmark workers', async () => {
  const reviews = Array.from({ length: 6 }, (_, index) => ({
    ...lane, lane: `Blind Critic ${index + 1}`, phase: 'critic', context_tier: 'long_context',
  }));
  const solves = [lane, { ...lane, lane: 'Wind Diaphragm Shear' }];
  const mixed = {
    ...source, lanes: [...reviews, ...solves],
    totals: { completed_calls: 64, cumulative_input_tokens: null, cumulative_output_tokens: 336, compactions: 8, worker_ram_mib: 112.8 },
  };
  let body = mixed;
  const load = () => loadLiveSnapshot('https://telemetry.example.com/v1/telemetry', async () => Response.json(body),
    () => Date.parse(captured) + 1000);
  const { snapshot: telemetry } = await load();
  assert.deepEqual(telemetry.rows, mixed.lanes);
  assert.deepEqual(telemetry.rows.map(row => laneCategory(row.lane)),
    [...Array(6).fill('Blind Critic'), 'Structural', 'Structural']);
  body = { ...mixed, lanes: mixed.lanes.map((row, index) =>
    index === 0 ? { ...row, phase: 'complete' } : index === 1 ? { ...row, phase: 'held' } : row) };
  assert.deepEqual((await load()).snapshot.rows, mixed.lanes.slice(2));
  for (const invalid of [
    { lane: 'Blind Critic 7' }, { phase: 'solve' },
    { lane: 'Blind Critic 2', context_tier: 'default' }, { artifact: 'private' },
  ]) {
    const lanes = [{ ...reviews[0], ...invalid }, ...mixed.lanes.slice(1)];
    assert.throws(() => projectClearedTelemetry({ ...mixed, lanes }), /Invalid public telemetry row/);
  }
});

test('a fresh cleared empty snapshot replaces old lanes, but nonzero totals are rejected', async () => {
  const empty = {
    ...source, captured_at_utc: '2026-01-01T00:04:00Z', lanes: [],
    totals: Object.fromEntries(Object.keys(source.totals).map(key => [key, 0])),
  };
  const clock = () => Date.parse('2026-01-01T00:04:05Z');
  const state = await loadLiveSnapshot('https://telemetry.example.com/v1/telemetry', async () => Response.json(empty), clock);
  assert.deepEqual(state, {
    status: 'live', snapshot: { version: 1, cycle: 3, updated_at: empty.captured_at_utc, rows: [] },
  });
  assert.throws(() => projectClearedTelemetry({ ...empty, totals: { ...empty.totals, worker_ram_mib: 0.001 } }, clock()),
    /totals do not match/);
});

test('live-only feed distinguishes fresh, stale, invalid and disconnected without returning fallback rows', async () => {
  const endpoint = telemetryEndpoint('https://telemetry.example.com/v1/telemetry');
  const clock = () => Date.parse('2026-01-01T00:05:00Z');
  const fresh = { ...source, captured_at_utc: '2026-01-01T00:04:55Z' };
  const load = body => loadLiveSnapshot(endpoint, async (url, options) => {
    assert.equal(url, endpoint);
    assert.equal(options.credentials, 'omit');
    assert.equal(options.redirect, 'error');
    if (body === null) throw new Error('Network error');
    return Response.json(body);
  }, clock);
  for (const sample of [fresh, { ...fresh, captured_at_utc: '2026-01-01T00:05:04Z' }]) {
    assert.equal((await load(sample)).snapshot.updated_at, sample.captured_at_utc);
  }
  for (const [status, bad] of [
    ['stale', { ...fresh, captured_at_utc: '2026-01-01T00:04:40Z' }],
    ['invalid', { ...fresh, rawTrace: 'private' }],
    ['invalid', { ...fresh, captured_at_utc: '2026-01-01T00:05:06Z' }],
    ['disconnected', null],
  ]) assert.deepEqual(await load(bad), { status, snapshot: null });
  assert.deepEqual(await loadLiveSnapshot(null), { status: 'unconfigured', snapshot: null });
  assert.throws(() => telemetryEndpoint('http://telemetry.example.com/v1/telemetry'));
  assert.throws(() => telemetryEndpoint('https://telemetry.example.com/v1/telemetry?token=secret'));
});
