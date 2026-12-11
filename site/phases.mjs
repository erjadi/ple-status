import { nodes } from './workflow.mjs';
import { timestamp } from './schema.mjs';

export const phaseStates = ['queued', 'running', 'blocked', 'not-started', 'unverified', 'failed', 'complete'];
const approved = {
  roof: {
    'roof-mentor-deep-dive': ['Roof independent deep dive', 'Independent review of the frozen Roof solve and measured local score is complete.', 'complete', null],
    'roof-mentor-interview': ['Roof two-section mentor interview', 'Complete; the pre-disclosure answers were frozen before authorized feedback. This is separate evidence from the deep dive.', 'complete', null],
    'roof-mentor-synthesis': ['Roof task synthesis', 'The independent Roof synthesis was delivered.', 'complete', null],
    'roof-exploratory-candidate-attempt': ['Exploratory roof candidate attempt', 'The attempt finished after about 71 minutes and its output is frozen. The corrected local grader measured 28.57% (0.285714 normalized) on that output. The earlier evaluator setup failure produced no measurement, not a zero or another solver attempt. This was not matched, sealed, or an official Kaggle result; there was no submission.', 'complete', '2026-12-11T00:49:33Z'],
  },
  seismic: {
    'seismic-mentor-deep-dive': ['Seismic independent deep dive', 'Independent review of the frozen Seismic solve and measured local score is complete. This is separate from the interview.', 'complete', null],
    'seismic-mentor-interview': ['Seismic two-section mentor interview', 'Complete; the pre-disclosure answers were frozen before authorized feedback. This is separate evidence from the deep dive.', 'complete', null],
    'seismic-mentor-synthesis': ['Seismic task synthesis', 'The independent Seismic synthesis was delivered.', 'complete', null],
    'seismic-exploratory-candidate-attempt': ['Exploratory seismic candidate attempt', 'The attempt finished after about 61 minutes of solve time, with five deliverables frozen. It briefly overlapped roof grading, so timing is not exclusive or matched. Local grading measured 31.60% (0.315966 normalized) on that frozen output. This was not matched, sealed, or an official Kaggle result; there was no submission.', 'complete', '2026-12-11T00:50:58Z'],
  },
  candidate: {
    'candidate-runner-local-checks': ['Local runner handoff and simulated isolation checks', 'Local handoff tests and a simulated isolation check passed. They do not verify unattended authentication, establish sealed readiness, or report a new mentor comparison score.', 'complete', null],
    'candidate-unattended-launch': ['Unattended launch verification', 'Unattended authentication has not been verified. No PLE launch is reported.', 'unverified', null],
    'candidate-mentor-priority': ['Prioritize the next mentor change', 'Both task syntheses are complete. Shared prioritization can proceed; no intervention has been selected in this step.', 'not-started', null],
    'candidate-mentor-synthetic': ['Test a targeted synthetic change', 'The first open fictional comparison ended in a tie, with no measured improvement. A harder fictional comparison is being prepared. No winner, promotion, partial or full PLE launch, or sealed result is reported.', 'running', null],
    'candidate-mentor-synthetic-execution': ['Open fictional comparison execution', 'Both arms completed all eight fictional case invocations and outputs were frozen. Execution is complete; evaluation is separate. This was not a real PLE run or sealed evaluation.', 'complete', null],
    'candidate-mentor-synthetic-adjudication': ['Open fictional comparison adjudication', 'Tie: both arms passed all four cases under strict scoring, with zero false alarms on clean cases in either arm. No measured improvement, winner, or promotion. This is a fictional aggregate, not a PLE score or sealed result.', 'complete', null],
    'candidate-mentor-heldout': ['Separate held-out check', 'Not started. Independent held-out evaluation is gated on verified live isolation and separated custody.', 'not-started', null],
    'candidate-mentor-partial-replay': ['Consider scoped partial PLE verification', 'Planned. Use partial verification only where admissible and separately authorized; a replay of an existing artifact is not a new task run.', 'not-started', null],
    'candidate-mentor-next-cycle': ['Choose the next comparison', 'Planned. Decide between a full exploratory attempt and a matched comparison, or stop. No selection authorizes a run; verified results feed the next cycle.', 'not-started', null],
    'candidate-documentary-preflight': ['Roof and seismic documentary preflight worksheets', 'Both worksheets bind the same frozen mentor-as-solver package and candidate knowledge base. This does not clear real run admission.', 'complete', '2026-12-10T16:28:15Z'],
    'candidate-fictional-smoke-packet': ['Open fictional smoke launch packet', 'Packet preparation is complete. This does not imply execution, scoring, or authorization.', 'complete', '2026-12-10T16:28:15Z'],
    'candidate-comparator-handoff': ['Comparator and frozen-output handoff paperwork', 'Paperwork is complete. Archived comparisons are descriptive, not matched controls. This does not authorize scoring or launch.', 'complete', '2026-12-10T16:27:43Z'],
  },
  fixtures: {
    'fixtures-structural-coverage-expansion': ['Expand to four public structural tasks', 'Planned after unattended launch is verified; expansion has not started. Preparation does not authorize task execution.', 'not-started', null],
  },
  diagnostic: {
    'diagnostic-fictional-governing-case': ['Fictional governing-case selection check', 'Checked ranking consistency on invented inputs only. This does not resolve the historical roof cause, validate a mentor candidate, or clear the evaluator.', 'complete', '2026-12-10T14:33:03Z'],
    'diagnostic-open-fictional-delivery-prep': ['Open fictional delivery exercise preparation', 'Fixture authoring is complete. This does not verify the execution environment or validate a candidate.', 'complete', '2026-12-10T14:35:55Z'],
    'diagnostic-open-fictional-delivery-preflight': ['Open fictional mentor trial preflight', 'Preparation checks are complete. This does not clear sealed evaluation.', 'complete', '2026-12-10T15:33:23Z'],
    'diagnostic-open-fictional-delivery-execution': ['Open fictional delivery exercise execution', 'Pass on the open fictional JSON/CSV smoke check with the shared candidate. Both updated files were saved and reread, and unrelated fields were preserved. No real PLE run, held-out evaluation, or scoring started. Real-task gates remain unchanged.', 'complete', '2026-12-10T19:40:29Z'],
  },
  evaluator: {
    'evaluator-offline-cli': ['Earlier offline CLI check', 'Reviewed for offline scope only.', 'complete', null],
    'evaluator-controlled-offline-prep': ['Next controlled offline check: preparation', 'Preparation is complete. It does not establish evaluator readiness.', 'complete', null],
    'evaluator-controlled-offline-execution': ['Next controlled offline check: execution', 'The check ended without passing. This is separate from the earlier successful offline check.', 'failed', '2026-12-10T14:14:16Z'],
    'evaluator-controlled-offline-review': ['Next controlled offline check: independent review', 'Review of the failed offline check is underway in chat, including access confirmation. No verdict has been reported. This is not another execution.', 'running', '2026-12-10T14:16:36Z'],
    'evaluator-controlled-offline-followup': ['Follow-up controlled offline check', 'This separate check ended without passing. The offline track is closed without retry.', 'failed', '2026-12-10T14:26:53Z'],
    'evaluator-controlled-offline-followup-review': ['Follow-up controlled offline check: independent review', 'Review is complete. The check remains failed and does not clear live mentor isolation or the blind synthetic gate.', 'complete', '2026-12-10T14:29:40Z'],
    'evaluator-live-mentor-design-review': ['Live mentor isolation design: documentation review', 'Documentation review did not verify a supported live isolation route. No runtime test or authorization is implied.', 'complete', '2026-12-10T14:30:41Z'],
    'evaluator-live-mentor-isolation': ['Live mentor isolation verification', 'The live mentor profile is not verified. The blind synthetic gate remains closed.', 'blocked', null],
    'evaluator-answer-key-custody-feasibility': ['Answer-key custody feasibility review', 'No approved route was identified for a separated evaluator and answer-key transfer.', 'complete', '2026-12-10T15:17:40Z'],
    'evaluator-answer-key-custody-verification': ['Answer-key custody verification', 'Actual custody is not verified. This is separate from live mentor isolation.', 'blocked', null],
    'evaluator-dummy-handoff-contract': ['Dummy handoff contract check', 'The local check validated output and verdict exchange rules only, not environment separation, custody, or live mentor isolation. No benchmark execution is reported.', 'complete', '2026-12-10T15:17:46Z'],
  },
};

export function validatePhases(registry) {
  const ids = new Set(nodes.map(([id]) => id));
  if (!registry || Object.getPrototypeOf(registry) !== Object.prototype) throw new Error('Invalid phase registry');
  for (const [parent, phases] of Object.entries(registry)) {
    if (!ids.has(parent) || !Object.hasOwn(approved, parent) || !phases ||
        Object.getPrototypeOf(phases) !== Object.prototype) throw new Error('Unapproved phase parent');
    for (const [id, record] of Object.entries(phases)) {
      const expected = Object.hasOwn(approved[parent], id) && approved[parent][id];
      if (!expected || ids.has(id) || !id.startsWith(`${parent}-`) || !Array.isArray(record) || record.length !== 4 ||
          !expected.every((value, i) => value === record[i]) || !phaseStates.includes(record[2]) ||
          (record[3] !== null && !timestamp(record[3]))) throw new Error('Unapproved phase record');
      ids.add(id);
    }
  }
  return registry;
}

export const phaseRegistry = validatePhases(approved);

export function phaseCounts(records) {
  return phaseStates.flatMap(state => {
    const count = records.filter(([, , status]) => status === state).length;
    return count ? [[state, count]] : [];
  });
}
