function timestamp(value) {
  return typeof value === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(value) &&
    Number.isFinite(Date.parse(value)) && new Date(value).toISOString().replace('.000Z', 'Z') === value;
}

const counts = ['completed_calls', 'cumulative_input_tokens', 'cumulative_output_tokens', 'compactions', 'last_event_age_sec'];
const resources = ['worker_cpu_pct', 'worker_ram_mib'];
const fields = [...counts, ...resources];
const cacheCounters = ['cumulative_cached_input_tokens', 'cumulative_cache_write_tokens'];
export const liveCostFields = [...cacheCounters, 'live_cost_usd'];
const totals = [...counts.slice(0, 4), 'worker_ram_mib'];
const categories = new Map([
  ['Backfeed Energization Reply', 'Electrical'],
  ['Cooling Water Flush Plan', 'Mechanical'],
  ['Data Center Site Model', 'Civil'],
  ['Data Hall Device Takeoff', 'Electrical'],
  ['Data Hall MEP Routing', 'Mechanical'],
  ['Data Hall MEP Routing Offset', 'Mechanical'],
  ['Division 26 Specifications', 'Electrical'],
  ['Emergency Spillway Check', 'Civil'],
  ['Engineers Estimate Check', 'Civil'],
  ['EOR Review Corrections', 'Structural'],
  ['Fill Compaction Acceptance', 'Civil'],
  ['Fire Solve Convergence', 'Mechanical'],
  ['Fire Test Validation Memo', 'Mechanical'],
  ['Footing Settlement Verification', 'Civil'],
  ['Foundation Strategy', 'Civil'],
  ['Frame Extension Method', 'Civil'],
  ['Heat Rejection Life Cycle Cost', 'Mechanical'],
  ['Landscape Sheet Revision', 'Civil'],
  ['LES Mesh Resolution', 'Mechanical'],
  ['LV Cable Sizing', 'Electrical'],
  ['MV Conveyance Study', 'Electrical'],
  ['Permission to Operate Memo', 'Electrical'],
  ['Pre Application Capacity Response', 'Electrical'],
  ['Roof Deck Design', 'Structural'],
  ['Seismic Diaphragm Shear', 'Structural'],
  ['Shoring Design Verification', 'Civil'],
  ['Solar Supplemental Review', 'Electrical'],
  ['Solar Witness Test Package', 'Electrical'],
  ['Wind Diaphragm Shear', 'Structural'],
]);
export const publicDevTasks = Array.from(categories, ([title, discipline]) => ({
  id: title.toLowerCase().replaceAll(' ', '-'), title, discipline,
}));
const laneAliases = new Map([
  ...publicDevTasks.map(({ id, title }) => [id, title]),
  ['Review Corrections', 'EOR Review Corrections'],
  ['Mv Conveyance Study', 'MV Conveyance Study'],
]);
export const canonicalLane = lane => laneAliases.get(lane) ?? lane;
const blindCriticLanes = new Set(Array.from({ length: 6 }, (_, index) => `Blind Critic ${index + 1}`));
export const isBlindCriticLane = lane => blindCriticLanes.has(lane);
export const laneCategory = lane => isBlindCriticLane(lane) ? 'Blind Critic' : categories.get(canonicalLane(lane));
const maxRows = 40;
const hostLabels = new Set(['starlight-byte', ...Array.from('abcdefgh', suffix => `runner-${suffix}`)]);
export const canonicalHostLabel = label => label === 'runner-a' ? 'starlight-byte' : label;
const sanctionedModelLabels = [
  ['gemini-4-neon', 'Gemini 4 Neon'],
  ['gemini-4-hydrogen', 'Gemini 4 Hydrogen'],
  ['gemini-4-carbon', 'Gemini 4 Carbon'],
  ['gemini-4-argon', 'Gemini 4 Argon'],
  ['gemini-3.8-flash', 'Gemini 3.8 Flash'],
  ['gemini-3.1-pro-preview', 'Gemini 3.1 Pro Preview'],
  ['gemma-4-26b', 'Gemma 4 26B'],
  ['claude-opus-5-5', 'Claude Opus 5.5'],
  ['gpt-oss-120b', 'GPT-OSS 120B'],
  ['glm-5.2', 'GLM-5.2'],
  ['llama-4-maverick', 'Llama 4 Maverick'],
];
const modelLabels = new Map([
  ...sanctionedModelLabels,
  ['gpt-6.2-astra', 'GPT-6.2 Astra'],
  ['claude-sonnet-5.5', 'Claude Sonnet 5.5'],
  ['gpt-6.2-sol', 'GPT-6.2 Sol'],
]);
const shortModelLabels = new Map([
  ['claude-opus-5-5', 'Opus 5.5'],
  ['claude-sonnet-5.5', 'Sonnet 5.5'],
  ['gpt-6.2-sol', 'GPT-6.2-Sol'],
  ['gpt-6.2-astra', 'GPT-6.2-Astra'],
  ['gemini-4-neon', 'Neon'],
]);
const modelAliases = new Map([
  ...sanctionedModelLabels.map(([id]) => [`google-cloud/${id}`, id]),
  ['claude-opus-5.5', 'claude-opus-5-5'],
  ['google-cloud/claude-opus-5.5', 'claude-opus-5-5'],
]);
export const canonicalModelName = model => modelAliases.get(model) ?? model;
const thinkingLabels = new Map([
  ['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['xhigh', 'XHigh'], ['max', 'Max'],
]);
const runnerTypes = new Set(['FreeHand', 'Copilot CLI', 'Plumbline-PLE']);
const resumeStages = new Set(['audit', 'repair_pass1', 'repair_pass2', 'solve', 'ingest', 'interview']);
const resumeLabels = new Set(['solve_A', 'B5']);
export function telemetryResumeBadge({ resumed_from_stage: stage, resumed_from_label: label }) {
  if (!resumeStages.has(stage)) return null;
  return `Resumed \u00b7 from ${stage}${resumeLabels.has(label) ? ` (${label})` : ''}`;
}
export const telemetryModelLabel = model => modelLabels.get(canonicalModelName(model)) ?? 'Unavailable';
export function telemetryCompactModelLabel(model) {
  const id = canonicalModelName(model);
  const label = modelLabels.get(id);
  return label && (shortModelLabels.get(id) ?? label);
}
export const telemetryThinkingLabel = effort => thinkingLabels.get(effort) ?? 'Unavailable';
const contextLabels = new Map([['default', 'Default context'], ['long_context', 'Long context']]);
export const laneContextLabel = tier => contextLabels.get(tier);
export function formatWallClock(seconds) {
  if (seconds == null) return 'Unavailable';
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  const remainder = seconds % 60;
  const pad = value => String(value).padStart(2, '0');
  return `${hours}:${pad(minutes)}:${pad(remainder)}`;
}
export function formatLaneWallClock({ wall_clock_sec, total_wall_clock_sec }, elapsed = 0) {
  const advance = seconds => seconds == null ? seconds : Math.min(Number.MAX_SAFE_INTEGER, seconds + elapsed);
  const stage = advance(wall_clock_sec);
  const total = advance(total_wall_clock_sec);
  if (stage == null || total == null) return formatWallClock(stage ?? total);
  const minutesSeconds = seconds =>
    `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
  return `${minutesSeconds(stage)} / ${minutesSeconds(total)}`;
}
const subthreadMentor = 'V2 + 4-Subthread';
const publicRecipeVersions = new Set([
  'M1.0 / Plumbline-v1.0', 'M1.0 / CopilotCLI-v1.0',
  'M1.1 / Plumbline-v1.0', 'M1.1 / CopilotCLI-v1.0',
  'M2.0 / Plumbline-v1.0', 'M2.0 / CopilotCLI-v1.0',
  'M2.1 / Plumbline-v1.0', 'M2.1 / CopilotCLI-v1.0',
  'M3.0 / Plumbline-v1.0', 'M3.0 / CopilotCLI-v1.0',
  'M3.1 / Plumbline-v1.0', 'M3.1 / CopilotCLI-v1.0',
  'M3.2 / Plumbline-v1.0', 'M3.2 / CopilotCLI-v1.0',
  'M3.5 / Plumbline-v1.1',
]);
const recipeVersionPattern = /^M\d+\.\d+(?:-[A-Za-z0-9.]+)? \/ (?:Plumbline|CopilotCLI)-v\d+\.\d+$/;
export const isPublicRecipeVersion = version =>
  typeof version === 'string' && (publicRecipeVersions.has(version) || recipeVersionPattern.test(version));
const publicMentorVariants = new Set([
  subthreadMentor, 'V2 + MarginAtoms', 'Bare', 'Bare + PleSkills', 'Bare + RegV2', 'Bare + ClauseLedger',
  'Bare + ClauseLedgerV3', 'Bare + ClauseLedger + SpatialAudit',
  'Bare + ClauseLedger v2', 'Bare + ClauseLedger v2.3.1',
  ...publicRecipeVersions,
]);
export function telemetryMentorLabel(version) {
  if (typeof version === 'string' && (publicMentorVariants.has(version) || recipeVersionPattern.test(version) || /^V[1-9][0-9]{0,2}$/.test(version))) {
    return version;
  }
}
const pipelinePhases = new Map([
  ['ingest', 'Ingest'], ['compile', 'Compile'], ['solve', 'Solve'],
  ['export', 'Export'], ['audit', 'Audit & Repair'], ['interview', 'Interview'],
]);
const phaseAliases = new Map([
  ['extract', 'ingest'], ['stage0', 'ingest'], ['stage05', 'ingest'],
  ['stage075', 'compile'], ['stage3', 'audit'],
]);
const pipelineLabels = new Map([...pipelinePhases].map(([phase, label], index) =>
  [phase, `${index + 1}/${pipelinePhases.size} ${label}`]));
const otherPhases = new Map([
  ['critic', 'Review'], ['scoring', 'Scoring'], ['complete', 'Complete'], ['held', 'Held'],
  ['unknown', 'Not reported'],
]);
export const telemetryPhases = [...pipelinePhases.keys(), ...phaseAliases.keys(), ...otherPhases.keys()];
const phases = new Set(telemetryPhases);
export const canonicalTelemetryPhase = phase => phaseAliases.get(phase) ?? phase;
export const telemetryStageNames = new Map([...pipelinePhases, ...otherPhases]);
export function telemetryPhaseLabel(row) {
  if (isBlindCriticLane(row.lane)) return 'Offline review';
  return pipelineLabels.get(canonicalTelemetryPhase(row.phase)) ?? otherPhases.get(row.phase);
}
export const isActiveTelemetryRow = row => row.phase !== 'complete' && row.phase !== 'held';
const exact = (record, keys) => record && Object.getPrototypeOf(record) === Object.prototype &&
  Object.keys(record).length === keys.length && keys.every(key => Object.hasOwn(record, key));
const sameOrMissing = (left, right) => left === undefined || right === undefined || left === right;

export function validateTelemetry(data, now = Date.now()) {
  if (data === null) return null;
  if (!exact(data, ['version', 'cycle', 'updated_at', 'rows']) || data.version !== 1 ||
      !Number.isSafeInteger(data.cycle) || data.cycle < 1 || !timestamp(data.updated_at) ||
      Date.parse(data.updated_at) > now || !Array.isArray(data.rows) || data.rows.length > maxRows) {
    throw new Error('Invalid public telemetry snapshot');
  }
  const seen = new Map();
  for (const row of data.rows) {
    const keys = ['lane', 'phase', ...fields];
    if (row && Object.hasOwn(row, 'wall_clock_sec')) keys.push('wall_clock_sec');
    if (row && Object.hasOwn(row, 'total_wall_clock_sec')) keys.push('total_wall_clock_sec');
    if (row && Object.hasOwn(row, 'host_label')) keys.push('host_label');
    if (row && Object.hasOwn(row, 'model_name')) keys.push('model_name');
    if (row && Object.hasOwn(row, 'reasoning_effort')) keys.push('reasoning_effort');
    if (row && Object.hasOwn(row, 'runner_type')) keys.push('runner_type');
    if (row && Object.hasOwn(row, 'context_tier')) keys.push('context_tier');
    if (row && Object.hasOwn(row, 'cycle')) keys.push('cycle');
    if (row && Object.hasOwn(row, 'mentor_version')) keys.push('mentor_version');
    if (row && Object.hasOwn(row, 'replicate')) keys.push('replicate');
    if (row && Object.hasOwn(row, 'resumed_from_stage')) keys.push('resumed_from_stage');
    if (row && Object.hasOwn(row, 'resumed_from_label')) keys.push('resumed_from_label');
    for (const key of liveCostFields) if (row && Object.hasOwn(row, key)) keys.push(key);
    const lane = canonicalLane(row?.lane);
    const blindCritic = isBlindCriticLane(lane);
    const tier = row?.context_tier;
    const cycle = row?.cycle;
    const mentor = row?.mentor_version;
    const replicate = row?.replicate;
    const previous = seen.get(lane) ?? [];
    if (!exact(row, keys) || !laneCategory(row.lane) || !phases.has(row.phase) ||
        (blindCritic && ((row.phase !== 'critic' && isActiveTelemetryRow(row)) || previous.length)) ||
        (keys.includes('host_label') && (blindCritic || !hostLabels.has(row.host_label))) ||
        (keys.includes('model_name') && (blindCritic || !modelLabels.has(canonicalModelName(row.model_name)))) ||
        (keys.includes('reasoning_effort') && (blindCritic || !thinkingLabels.has(row.reasoning_effort))) ||
        (keys.includes('runner_type') && (blindCritic || !runnerTypes.has(row.runner_type))) ||
        (keys.includes('cycle') && (!Number.isSafeInteger(cycle) || cycle < 1)) ||
        (keys.includes('mentor_version') && !telemetryMentorLabel(mentor)) ||
        (keys.includes('replicate') && (blindCritic || !Number.isInteger(replicate) || replicate < 1 || replicate > 9)) ||
        (keys.includes('context_tier') && !contextLabels.has(tier)) ||
        (keys.includes('resumed_from_stage') && (blindCritic || !resumeStages.has(row.resumed_from_stage))) ||
        (keys.includes('resumed_from_label') && (!keys.includes('resumed_from_stage') ||
          !resumeLabels.has(row.resumed_from_label))) ||
        previous.some(other => sameOrMissing(cycle, other.cycle) && sameOrMissing(tier, other.context_tier) &&
          sameOrMissing(mentor, other.mentor_version) && sameOrMissing(replicate, other.replicate) &&
          sameOrMissing(canonicalHostLabel(row.host_label), canonicalHostLabel(other.host_label)) &&
          sameOrMissing(canonicalModelName(row.model_name), canonicalModelName(other.model_name)) &&
          sameOrMissing(row.runner_type, other.runner_type)) ||
        (keys.includes('wall_clock_sec') && row.wall_clock_sec !== null &&
          !(Number.isSafeInteger(row.wall_clock_sec) && row.wall_clock_sec >= 0)) ||
        (keys.includes('total_wall_clock_sec') && (!Number.isSafeInteger(row.total_wall_clock_sec) ||
          row.total_wall_clock_sec < (row.wall_clock_sec ?? 0))) ||
        cacheCounters.some(key => Object.hasOwn(row, key) && (!Number.isSafeInteger(row[key]) || row[key] < 0)) ||
        (Object.hasOwn(row, 'live_cost_usd') && (!Number.isFinite(row.live_cost_usd) || row.live_cost_usd < 0)) ||
        !counts.every(key => row[key] === null || Number.isSafeInteger(row[key]) && row[key] >= 0) ||
        !resources.every(key => row[key] === null || Number.isFinite(row[key]) && row[key] >= 0 && row[key] <= 1_000_000)) {
      throw new Error('Invalid public telemetry row');
    }
    previous.push(row);
    seen.set(lane, previous);
  }
  if (counts.slice(0, 4).some(key => !Number.isSafeInteger(data.rows.reduce((sum, row) => sum + (row[key] ?? 0), 0)))) {
    throw new Error('Invalid public telemetry total');
  }
  return data;
}

export function projectClearedTelemetry(source, now = Date.now()) {
  if (!exact(source, ['schema_version', 'publication_clearance', 'cycle', 'captured_at_utc', 'token_semantics', 'lanes', 'totals']) ||
      source.schema_version !== 1 || source.publication_clearance !== 'cleared_by_owner' ||
      source.token_semantics !== 'cumulative_logged_request_tokens_not_window_or_cached_adjusted' ||
      !exact(source.totals, totals)) throw new Error('Invalid or uncleared telemetry source');
  const cycle = typeof source.cycle === 'string' && /^Cycle ([1-9]\d*)(?: \([A-Za-z0-9 -]+\))?$/.exec(source.cycle);
  const snapshot = validateTelemetry({
    version: 1, cycle: cycle ? Number(cycle[1]) : null, updated_at: source.captured_at_utc, rows: source.lanes,
  }, now);
  for (const key of totals) {
    const supplied = source.totals[key];
    if (snapshot.rows.length === 0) {
      if (supplied !== null && supplied !== 0) throw new Error('Telemetry source totals do not match row data');
      continue;
    }
    const available = snapshot.rows.every(row => row[key] !== null);
    const sum = snapshot.rows.reduce((total, row) => total + (row[key] ?? 0), 0);
    if (available ? !Number.isFinite(supplied) || Math.abs(supplied - sum) > (key === 'worker_ram_mib' ? 0.005 : 0)
      : supplied !== null) throw new Error('Telemetry source totals do not match row data');
  }
  return snapshot;
}
