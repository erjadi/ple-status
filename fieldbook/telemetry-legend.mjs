import { canonicalTelemetryPhase, telemetryPhaseLabel } from './telemetry-schema.mjs';
import { tokenPrice } from './token-cost.mjs';

const stages = [
  ['ingest', 'Index requirements, email and PDFs with ClauseLedger and PDF-Crunch.'],
  ['compile', 'Generate, probe and freeze score-blind checks before Solve.'],
  ['solve', 'Produce the engineering deliverables. Benchmark runs can use high thinking and live application tools (MCP).'],
  ['export', 'Save the draft deliverables as the frozen Checkpoint A.'],
  ['audit', 'Run deterministic checks on the frozen draft, then try one repair in a fresh session (typically medium thinking). Restore A if the repair fails the rollback checks. The result is A+B.'],
  ['interview', 'Record friction, ambiguities and tool gaps in a score-blind interview.'],
];

const checkpoints = [
  ['A / A+B', 'A is the frozen draft. A+B is the output after the audit and any retained repair. If nothing changes or the repair rolls back, A+B uses the draft score.'],
  ['Standalone / Live application', 'Standalone tasks use files only. Live application tasks connect to services in a Docker work environment through MCP. Workspace-only attempts do not have those live connections.'],
  ['Measured zero / Unmeasured', 'A measured zero counts toward the mean. Unmeasured and excluded tasks do not.'],
];

const metrics = [
  ['Wall clock', 'On Live, two clocks mean elapsed time in the current stage / elapsed time since the lane started.'],
  ['Elapsed / Worker time', 'Elapsed is the benchmark clock from start to finish. Worker time adds task durations, including work that ran in parallel.'],
  ['Calls', 'Completed model calls, not tool calls.'],
  ['Input / Output tokens', 'Cumulative tokens recorded for requests and responses, not the context-window size. Input includes any recorded cache reads.'],
  ['Live cost', `Tracked cost comes from the submission harness; a cache-adjusted equivalent uses verified usage and list rates. If the cache split is unavailable, the fallback prices all input as uncached at Gemini 4 Neon rates: $${tokenPrice.input.toFixed(2)} per million input and $${tokenPrice.output.toFixed(2)} per million output. These bases are shown separately, not as actual spend.`],
  ['Compactions', 'Times the session condensed its conversation history to make room for more context.'],
  ['Runner / Model / Thinking', 'The execution harness, reported model, and reasoning setting for the active stage. The mentor version identifies the recipe.'],
  ['Last event / Worker CPU and RAM', 'Time since the lane last reported an event, and its reported CPU and memory use at capture.'],
];

export function createTelemetryStagePill(React) {
  const { createElement: el } = React;
  return function TelemetryStagePill({ row }) {
    return el('span', { className: 'telemetry-stage-pill', 'data-stage': canonicalTelemetryPhase(row.phase) },
      telemetryPhaseLabel(row));
  };
}

export function createTelemetryLegend(React, StagePill = createTelemetryStagePill(React)) {
  const { createElement: el } = React;
  const stageItems = stages.map(([phase, description]) => el('li', { key: phase },
    el(StagePill, { row: { phase } }), el('p', null, description)));
  const glossaryItems = [...checkpoints, ...metrics].map(([label, description]) =>
    el('div', { key: label }, el('dt', null, label), el('dd', null, description)));
  return function TelemetryLegend() {
    return el('details', { className: 'telemetry-legend' },
      el('summary', null, 'Legend: stages, modes & metrics'),
      el('div', { className: 'telemetry-legend-content' },
        el('section', { 'aria-labelledby': 'telemetry-legend-stages' },
          el('h2', { id: 'telemetry-legend-stages' }, 'Stages'),
          el('ol', { className: 'telemetry-legend-stages', role: 'list' }, stageItems)),
        el('section', { 'aria-labelledby': 'telemetry-legend-glossary' },
          el('h2', { id: 'telemetry-legend-glossary' }, 'Glossary'),
          el('dl', { className: 'telemetry-legend-glossary' }, glossaryItems))));
  };
}
