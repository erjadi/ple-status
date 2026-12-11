const branch = (track, label) => {
  const attempt = `${track}-exploratory-candidate-attempt`;
  return [
    [`${track}-mentor-deep-dive`, track, `${label} independent deep dive`, 'Review the frozen solve and measured exploratory score independently.', [attempt], 'Keep this review separate from interview evidence.', track],
    [`${track}-mentor-interview`, track, `${label} two-section interview`, 'Freeze pre-disclosure answers before authorized feedback.', [attempt], 'Only disclose permitted feedback; keep this evidence separate from the deep dive.', track],
    [`${track}-mentor-synthesis`, track, `${label} task synthesis`, 'Reconcile the independent evidence specific to this task.', [`${track}-mentor-deep-dive`, `${track}-mentor-interview`], 'Bring task-specific conclusions to the shared priority decision.', track],
  ];
};

export const mentorIntake = ['mentor-loop-intake', 'shared', 'Mentor development · intake', 'Current loop: improve the mentor as solver, using separate Roof and Seismic evidence.', [], 'Use the exploratory results as evidence, not as coaching or transfer validation.'];
export const mentorLoop = [
  ...branch('roof', 'Roof'),
  ...branch('seismic', 'Seismic'),
  ['candidate-mentor-priority', 'shared', 'Mentor development · shared priorities', 'Join the Roof and Seismic syntheses and choose one testable intervention.', ['roof-mentor-synthesis', 'seismic-mentor-synthesis'], 'Record why this candidate change is worth testing.', 'candidate'],
  ['candidate-mentor-synthetic', 'shared', 'Targeted synthetic check', 'Test one change with an unchanged control. Keep the held-out case separate.', ['candidate-mentor-priority'], 'Verify control behavior, then test the pinned candidate. The sealed evaluator still gates the held-out check.', 'candidate'],
  ['candidate-mentor-heldout', 'shared', 'Separate held-out check', 'Blocked pending verified live isolation and separated custody. Keep held-out evidence independent of development cases.', ['candidate-mentor-synthetic'], 'The separate sealed-readiness path governs clearance. Do not infer it from fictional work.', 'candidate'],
  ['candidate-mentor-partial-replay', 'shared', 'Scope partial PLE verification', 'Conditional: use partial verification only when admissible and authorized.', ['candidate-mentor-heldout'], 'Record why partial verification was used or skipped. Do not equate replay with a fresh run.', 'candidate'],
  ['candidate-mentor-next-cycle', 'shared', 'Mentor development · next comparison', 'Decide between an exploratory attempt, a matched comparison, or stopping.', ['candidate-mentor-partial-replay'], 'Send a verified result back to mentor intake. A decision does not authorize execution.', 'candidate'],
];

export const harnessLoop = [
  ['mentor-to-harness-handoff', 'shared', 'Gate · mentor-to-harness handoff', 'Not cleared. Requires reliable diagnosis and transfer on fresh cases, a pinned mentor version, and explicit approval.', [], 'Do not infer coaching effectiveness from mentor-as-solver scores.'],
  ['harness-loop-intake', 'shared', 'Mentor-guided harness development', 'Future loop: a frozen mentor diagnoses and coaches a separate learner harness.', ['mentor-to-harness-handoff'], 'Propose one testable change after the handoff is explicitly approved.'],
  ['harness-loop-evaluation', 'shared', 'Independently evaluate the harness change', 'Compare the separate learner with an unchanged control on fresh cases.', ['harness-loop-intake'], 'Retain, revise, or revert based on independent evidence, not mentor preference.'],
];

export const coverageLoop = [
  ['coverage-loop-intake', 'shared', 'Domain & Task Coverage · choose a gap', 'Planned outer loop. Prioritize a capability gap using eligible public task descriptions.', [], 'A prior gap review does not validate or integrate coverage.'],
  ['coverage-loop-sources', 'shared', 'Curate rights-cleared sources', 'Record source rights and provenance before reuse.', ['coverage-loop-intake'], 'Do not add gated materials or promote content into a knowledge base automatically.'],
  ['coverage-loop-cases', 'shared', 'Create development cases and independent held-outs', 'Create original synthetic cases. Keep development examples and independent held-outs separate.', ['coverage-loop-sources'], 'Feed fresh cases into both mentor calibration and mentor-guided harness evaluation.'],
  ['coverage-loop-ple', 'shared', 'Select PLE tasks for transfer evidence', 'Actual task execution requires separate authorization.', ['coverage-loop-cases'], 'Use only separately authorized PLE tasks for transfer evidence.'],
  ['coverage-loop-update', 'shared', 'Update the coverage map', 'Record verified coverage and remaining gaps. Preparation is not validation.', ['coverage-loop-ple'], 'Return to the next capability gap.'],
];

// Visual/navigation links only; feeding these back into prerequisites would create cycles.
export const loopLinks = [
  ['candidate-mentor-next-cycle', 'mentor-loop-intake', 'Return verified mentor results', 'feedback'],
  ['harness-loop-evaluation', 'harness-loop-intake', 'Inform the next harness change', 'feedback'],
  ['coverage-loop-update', 'coverage-loop-intake', 'Choose the next domain or capability gap', 'feedback'],
  ['coverage-loop-cases', 'mentor-loop-intake', 'Fresh cases feed mentor calibration', 'evidence'],
  ['coverage-loop-cases', 'harness-loop-intake', 'Fresh cases feed future harness evaluation', 'evidence'],
  ['candidate-mentor-next-cycle', 'mentor-to-harness-handoff', 'Handoff evidence, not clearance', 'evidence'],
  ['evaluator', 'candidate-mentor-heldout', 'Isolation not yet cleared', 'evidence'],
  ['evaluator-answer-key-custody-verification', 'candidate-mentor-heldout', 'Custody not yet cleared', 'evidence'],
  ['candidate-package-freeze', 'mentor-loop-intake', 'Shared frozen candidate', 'evidence'],
];

export const loopOverview = [
  ['Mentor Development', 'Current workstream', 'mentor-loop-intake',
    'Frozen Roof and Seismic results → independent reviews and interviews → task syntheses → shared priority → next comparison.'],
  ['Mentor-Guided Harness Development', 'Planned · handoff not cleared', 'mentor-to-harness-handoff',
    'A pinned mentor coaches a separate learner. First demonstrate reliable diagnosis and transfer on fresh cases and obtain explicit approval.'],
  ['Domain & Task Coverage', 'Planned · feeds both loops', 'coverage-loop-intake',
    'Choose a capability gap → curate reusable sources → create development cases and separate held-outs → verify transfer → update coverage.'],
];
