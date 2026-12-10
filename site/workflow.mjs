export const lanes = ['Seismic read-only audits', 'Research inputs', 'Diagnostic checks', 'Decision gates', 'Fresh evaluation', 'Independent review'];

// id, column, row, title, context, evidence class
const mainFlow = [
  ['seismic', 0, 0, 'Read-only seismic investigation', 'Characterize behavior without changing the evaluation.', 'Investigation'],
  ['requirements', 0, 1, 'Independent Hydrogen probes', 'Check how requirements are understood separately from candidate generation.', 'Investigation'],
  ['fixtures', 0, 2, 'Fixture authoring', 'Prepare synthetic cases independently of candidate runs.', 'Preparation'],
  ['evaluator', 0, 3, 'Sealed evaluator', 'Keep evaluation preparation separate from the candidate path.', 'Preparation'],
  ['helpers', 0, 4, 'Helper experiments', 'Isolate a proposed improvement before investing in a full run.', 'Investigation'],
  ['timing', 0, 5, 'Passive timing', 'Observe where time goes without changing the workload.', 'Investigation'],
  ['partial', 0, 6, 'Partial-run research', 'Study how much evidence a shorter run can provide.', 'Investigation'],
  ['historical', 0, 7, 'Past harness experiments', 'Historical experimental context, not evidence of current execution.', 'Historical experiment'],
  ['mentor', 0, 8, 'Mentor solves', 'Reference context only; not independent candidate attempts.', 'Reference only'],
  ['synthetic', 1, 2, 'Blind synthetic checks', 'Use synthetic fixtures with a separate evaluation path. Not a fresh PLE run.', 'Synthetic check'],
  ['diagnostic', 1, 5, 'Lower-cost diagnostics', 'Use focused checks to decide whether a full evaluation is worth the cost.', 'Diagnostic'],
  ['fictional', 1, 8, 'Fictional results', 'Illustrative examples only. Never evidence or counted attempts.', 'Fictional'],
  ['candidate', 2, 1, 'Candidate decision', 'Weigh the independent research inputs and diagnostic evidence.', 'Decision'],
  ['admission', 2, 3, 'Run admission', 'A separate explicit decision gates any fresh blind run.', 'Decision'],
  ['run', 3, 3, 'Fresh blind PLE run', 'A new evaluation follows only after a positive admission decision.', 'Fresh evaluation'],
  ['tracking', 3, 5, 'Run tracking', 'Track execution separately from admission. Chat activity does not establish host activity.', 'Tracking'],
  ['freeze', 3, 1, 'Frozen artifact', 'Preserve the run artifact before independent scoring or review.', 'Artifact'],
  ['scoring', 4, 1, 'Deterministic scoring', 'Score the frozen artifact independently of the run.', 'Independent scoring'],
  ['review', 4, 3, 'Independent review', 'Review the evidence before the next decision. No automatic promotion.', 'Independent review'],
  ['next', 4, 5, 'Next decision', 'Decide explicitly whether to iterate, stop, or separately authorize another evaluation.', 'Decision'],
  ['replay', 4, 7, 'Scoring replays', 'Re-evaluate existing artifacts only; never count a replay as another run.', 'Replay only'],
  ['demo', 2, 8, 'Publishing smoke check', 'Fictional update used to test publishing, never a research status or result.', 'Fictional'],
];

export const nodes = [
  ['seismic-traceability', 0, 0, 'Requirements traceability', 'Read-only audit of how requirements are traced.', 'Seismic audit'],
  ['seismic-calculation-report', 0, 1, 'Calculation-to-report', 'Read-only audit of the link between calculations and reporting.', 'Seismic audit'],
  ['seismic-drawing-delivery', 0, 2, 'Drawing delivery', 'Read-only audit of the drawing delivery workflow.', 'Seismic audit'],
  ['seismic-source-conflict', 0, 3, 'Source-conflict resolution', 'Read-only audit of how source conflicts are handled.', 'Seismic audit'],
  ...mainFlow.map(([id, col, ...rest]) => [id, col + 1, ...rest]),
];

export const auditIds = nodes.filter(([, , , , , category]) => category === 'Seismic audit').map(([id]) => id);
export const auditStages = [
  ['fix', 'Fix candidate', 'Identify one targeted intervention before testing.'],
  ['fictional', 'Fictional validation', 'Use a fictional regression check; it cannot validate an actual task.'],
  ['real', 'Real-task validation', 'Require separate authorization, a fresh task, and independent scoring.'],
];
export const auditMilestones = auditIds.flatMap(audit =>
  auditStages.map(([stage, title, gate]) => [`${audit}-${stage}`, audit, title, gate]));

// The last field is the relationship shown in the inspector.
export const edges = [
  ['seismic-traceability', 'seismic', 'Contributes the traceability audit'],
  ['seismic-calculation-report', 'seismic', 'Contributes the calculation-to-report audit'],
  ['seismic-drawing-delivery', 'seismic', 'Contributes the drawing delivery audit'],
  ['seismic-source-conflict', 'seismic', 'Contributes the source-conflict audit'],
  ['seismic', 'candidate', 'Informs candidate selection'], ['requirements', 'candidate', 'Informs candidate selection'],
  ['fixtures', 'synthetic', 'Supplies synthetic cases'], ['evaluator', 'synthetic', 'Provides independent evaluation'],
  ['helpers', 'diagnostic', 'Constrains the cheap test'], ['timing', 'diagnostic', 'Informs cost'], ['partial', 'diagnostic', 'Informs coverage'],
  ['historical', 'diagnostic', 'Historical context only'], ['mentor', 'candidate', 'Reference only'],
  ['synthetic', 'candidate', 'Supplies blind synthetic evidence'], ['diagnostic', 'candidate', 'Supplies diagnostic evidence'],
  ['candidate', 'admission', 'Proposes evaluation if warranted'], ['admission', 'run', 'Explicitly authorizes execution'],
  ['run', 'tracking', 'Records execution separately'], ['run', 'freeze', 'Produces the artifact'],
  ['freeze', 'scoring', 'Supplies the frozen input'], ['scoring', 'review', 'Supplies independent evidence'],
  ['review', 'next', 'Informs—not decides—promotion'], ['next', 'candidate', 'Feeds the next iteration'],
  ['replay', 'review', 'May corroborate; not a new attempt'],
];
