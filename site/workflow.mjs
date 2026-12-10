export const lanes = ['Structural task evidence', 'Research inputs', 'Diagnostic checks', 'Decision gates', 'Fresh evaluation', 'Independent review'];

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
  ['roof', 0, 9, 'Roof task evidence', 'Brings together historical and read-only roof evidence to inform a shared candidate decision. It does not authorize a new run.', 'Roof branch'],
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
  ['roof-comparison', 0, 4, 'Historical harness comparison', 'The historical harness comparison was completed. It is separate from mentor and knowledge-base iterations and is not fresh validation of a fix.', 'Roof evidence'],
  ['roof-register', 0, 5, 'Requirement register evidence', 'A read-only review examined how the register records evidence against requirements. A register entry is not proof of acceptance.', 'Roof evidence'],
  ['roof-governing', 0, 6, 'Governing-case ranking and reporting', 'The read-only review examined how the governing case is ranked and reported. Its upstream cause is unresolved.', 'Roof evidence'],
  ['roof-gross-net', 0, 7, 'Gross vs. net reporting', 'The read-only review identified a discrepancy in how gross and net calculations map to reported outputs. A fix has not been validated.', 'Roof evidence'],
  ['roof-feasibility', 0, 8, 'Feasibility vs. accepted evidence', 'The read-only review distinguishes whether a solution is feasible from whether the submitted evidence supports acceptance.', 'Roof evidence'],
  ...mainFlow.map(([id, col, ...rest]) => [id, col + 1, ...rest]),
];

export const roofEvidenceIds = nodes.filter(([, , , , , category]) => category === 'Roof evidence').map(([id]) => id);
export const candidatePlan = [
  ['Verify inputs', 'Use verified evidence for this task before proposing an intervention.'],
  ['Freeze candidate and control', 'Freeze one testable candidate and one unchanged control for this branch.'],
  ['Run independent synthetic checks', 'Check the proposed change on synthetic cases first. Synthetic results do not establish transfer.'],
  ['Verify on a partial PLE task where feasible', 'Seek separate authorization before partial verification. If skipped, record the reason explicitly.'],
  ['Review independently and seek full-run authorization', 'Review the evidence, then seek separate authorization before a full matched blind run.'],
  ['Keep, revise, or revert', 'Use the independent matched comparison to decide. No automatic promotion.'],
];
export const auditIds = nodes.filter(([, , , , , category]) => category === 'Seismic audit').map(([id]) => id);
export const auditStages = [
  ['fix', 'Fix candidate', 'Identify one targeted intervention before testing.'],
  ['fictional', 'Fictional validation', 'Use a fictional regression check; it cannot validate an actual task.'],
  ['real', 'Real-task validation', 'Require separate authorization, a fresh task, and independent scoring.'],
];
export const auditMilestones = auditIds.flatMap(audit =>
  auditStages.map(([stage, title, gate]) => [`${audit}-${stage}`, audit, title, gate]));
const roofRegisterFictional = [
  'roof-register-fictional', 'roof-register', 'Fictional roof register prototype',
  'Prototype only. Review the fictional evidence before the planned candidate gates; this is not a frozen candidate, partial PLE verification, or a fresh run.',
];
export const roofRegisterMilestones = [
  roofRegisterFictional,
  ['roof-register-diagnostic', 'roof-register', 'Fictional roof register readback diagnostic',
    'Fictional diagnostic only. It can inform the planned candidate gates; it is not a blind run, real-task validation, or a promotion decision.'],
];
export const candidatePrepMilestones = [
  ['candidate-package-freeze', 'candidate', 'Shared candidate package freeze',
    'The owner confirmed the same intended candidate knowledge base is pinned in the frozen mentor-as-solver package for roof and seismic, with no branch overrides. This does not validate behavior, establish eligibility, or approve a run.'],
  ['candidate-fictional-controls', 'candidate', 'Independent fictional controls',
    'Automated fictional checks passed. Track the controls and independent visual review here; this is not real-task validation or a candidate approval.'],
  ['candidate-run-manifest', 'candidate', 'Run manifest preparation',
    'Drafted, not approval-ready. Bespoke harness budget tuning is deferred and is not a prerequisite for mentor development. Existing safeguards are unchanged. Archived controls are descriptive unless comparability is established. Preparation does not authorize or start a PLE run.'],
];
export const evaluatorMilestones = [
  ['evaluator-surrogate-isolation', 'evaluator', 'Fictional surrogate isolation test',
    'The offline fictional dry run is finished. Independent review covers an initial incomplete attempt and a subsequent pass; this is not proof of readiness. The actual mentor tool profile remains unverified. The evaluator is not sealed, and the blind synthetic gate remains closed.'],
];
const requirementsMilestones = [
  ['requirements-interpretation-fixture', 'requirements', 'Fictional engineering interpretation fixture',
    'The common prompt and tool profile are frozen for a planned fictional interpretation comparison. This is preparation only, separate from the completed requirements probes. The comparison has not been executed; no candidate exposure, blindness, or validation is reported.'],
];
export const inlineWorkflowMilestones = [...roofRegisterMilestones, ...candidatePrepMilestones, ...evaluatorMilestones, ...requirementsMilestones];
export const milestones = [...auditMilestones, ...inlineWorkflowMilestones];

export const nodeReference = id => `PLE:${id}`;
export const referenceQuery = text => text.trim().toLowerCase().replace(/^ple:\s*/, '');

// The last field is the relationship shown in the inspector.
export const edges = [
  ['seismic-traceability', 'seismic', 'Contributes the traceability audit'],
  ['seismic-calculation-report', 'seismic', 'Contributes the calculation-to-report audit'],
  ['seismic-drawing-delivery', 'seismic', 'Contributes the drawing delivery audit'],
  ['seismic-source-conflict', 'seismic', 'Contributes the source-conflict audit'],
  ['roof-comparison', 'roof', 'Provides historical harness evidence, not fresh validation'],
  ['roof-register', 'roof', 'Informs how requirement evidence is tracked'],
  ['roof-governing', 'roof', 'Flags a ranking and reporting question whose upstream cause remains open'],
  ['roof-gross-net', 'roof', 'Identifies a calculation-to-output mapping discrepancy'],
  ['roof-feasibility', 'roof', 'Keeps feasibility distinct from evidence acceptance'],
  ['roof', 'candidate', 'Brings roof evidence to shared candidate selection without authorizing a new run'],
  ['seismic', 'candidate', 'Brings together audit diagnoses to help choose what to investigate or change'], ['requirements', 'candidate', 'Flags requirement interpretations a candidate should account for'],
  ['fixtures', 'synthetic', 'Supplies synthetic cases'], ['evaluator', 'synthetic', 'Provides independent evaluation'],
  ['helpers', 'diagnostic', 'Suggests one change to isolate in a smaller test'], ['timing', 'diagnostic', 'Helps estimate the cost of a more focused check'], ['partial', 'diagnostic', 'Shows what a shorter run can and cannot cover'],
  ['historical', 'diagnostic', 'Historical context only'], ['mentor', 'candidate', 'Reference only'],
  ['synthetic', 'candidate', 'Supplies blind synthetic evidence'], ['diagnostic', 'candidate', 'Supplies diagnostic evidence'],
  ['candidate', 'admission', 'Proposes evaluation if warranted'], ['admission', 'run', 'Explicitly authorizes execution'],
  ['run', 'tracking', 'Records execution separately'], ['run', 'freeze', 'Produces the artifact'],
  ['freeze', 'scoring', 'Supplies the frozen input'], ['scoring', 'review', 'Supplies independent evidence'],
  ['review', 'next', 'Supplies review evidence for an explicit decision, not automatic promotion'], ['next', 'candidate', 'If work continues, the previous decision guides the next candidate', 'feedback'],
  ['replay', 'review', 'May corroborate; not a new attempt'],
];

// Planned workflow guidance, never a report that a gate has opened.
export const nextSteps = {
  roof: 'Use the read-only findings and historical comparison to decide what should be investigated or proposed. A new roof run needs separate authorization.',
  'roof-comparison': 'Use the completed comparison as historical context. Keep mentor and knowledge-base iterations separate from harness evidence.',
  'roof-register': 'Check whether a proposed change improves traceability without treating register entries as accepted evidence.',
  'roof-governing': 'Resolve the upstream cause before treating a reporting change as a fix.',
  'roof-gross-net': 'Verify that the intended gross and net values map to the right outputs before proposing fresh validation.',
  'roof-feasibility': 'Evaluate the feasible solution and the evidence for acceptance separately.',
  'seismic-traceability': 'Feed the diagnosis into the seismic investigation. If a change is proposed, define a focused check before seeking fresh-task validation.',
  'seismic-calculation-report': 'Feed the diagnosis into the seismic investigation. A candidate change would need to show that the calculation and its report still agree.',
  'seismic-drawing-delivery': 'Inspect the delivery iteration. Review the fictional check separately; matched fresh-task validation requires its own authorization.',
  'seismic-source-conflict': 'Feed the diagnosis into the seismic investigation. Verify how conflicting sources would be reconciled before proposing a fresh test.',
  seismic: 'Use the audit diagnoses to prioritize a proposed change, not to conclude that a fix works.',
  requirements: 'Use the independent interpretation to clarify what a candidate should satisfy before selecting it.',
  fixtures: 'Pass synthetic cases to the blind check without giving the candidate access to the evaluation.',
  evaluator: 'Keep the evaluation separate and use it for blind synthetic checks; preparation is not a candidate result.',
  helpers: 'Bring a focused hypothesis to lower-cost diagnostics before considering a full evaluation.',
  timing: 'Use timing observations to choose what is worth checking more cheaply; timing alone does not show quality.',
  partial: 'Bring shorter-run evidence to diagnostics and note what it cannot establish.',
  historical: 'Use historical evidence to design diagnostics; do not count it as a current attempt.',
  mentor: 'Use mentor material as reference only. Any proposed coaching or guidance needs independent comparison.',
  synthetic: 'Bring fictional evidence to candidate selection. A fresh task still requires a separate admission decision.',
  diagnostic: 'Use the smaller check to decide whether the evidence merits proposing a fresh run.',
  fictional: 'No gate: this is illustrative context, not evidence for any research decision.',
  candidate: 'Choose whether to propose a candidate for evaluation. A separate admission decision is still required.',
  admission: 'Proceed only after explicit positive authorization for the specific fresh run. Review completion alone does not establish that authorization.',
  run: 'Record execution separately and freeze the completed artifact before independent scoring.',
  tracking: 'Keep the execution report current and distinguish chat activity from detached host execution. Tracking does not admit a run.',
  freeze: 'Pass the fixed artifact to independent scoring so the review refers to what the run actually produced.',
  scoring: 'Send the independent evidence to review. Scoring is not a decision to promote.',
  review: 'Explain what the evidence supports and pass it to the next decision; do not automatically accept a candidate.',
  next: 'Explicitly choose whether to iterate, stop, or propose another evaluation. Any fresh run must go through admission again.',
  replay: 'Use a replay only to corroborate review of an existing artifact. Do not count it as a fresh attempt.',
  demo: 'No research gate: this checks publishing only.',
};
