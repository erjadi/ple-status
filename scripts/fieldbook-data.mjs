import { phaseRegistry } from '../site/phases.mjs';
import { ttl } from '../site/schema.mjs';
import { provenanceFor, provenanceLabels } from '../site/provenance.mjs';
import { coverages, identities, labelFor, runTypes, scoreStatuses, scoringSources, solveStatuses, tasks } from '../site/run-registry.mjs';
import { nodeReference } from '../site/workflow.mjs';
import { projectTaskIndex } from './task-index.mjs';
import { mentorIntake, mentorLoop, harnessLoop, coverageLoop, loopLinks, loopOverview } from './loop-plan.mjs';

const smoke = 'diagnostic-open-fictional-delivery-execution';
const synthetic = 'candidate-mentor-synthetic';
const custody = 'evaluator-answer-key-custody-verification';
const roof = 'roof-exploratory-candidate-attempt';
const seismic = 'seismic-exploratory-candidate-attempt';
const definitions = [
  [smoke, 'shared', 'Open fictional smoke check', 'Check the candidate on invented inputs only.', [], 'Keep the result separate from real evaluation.', 'diagnostic'],
  ['candidate-package-freeze', 'shared', 'Freeze the common candidate', 'Use the same frozen mentor and knowledge base for both tasks.', [], 'Treat the package freeze as identity evidence, not behavioral validation.'],
  ['evaluator', 'shared', 'Verify live mentor isolation', 'The live mentor tool profile must be verified before sealed checks.', [], 'Verify a supported live isolation route. Offline checks do not clear it.'],
  [custody, 'shared', 'Verify separate evaluator custody', 'Answer-key custody is distinct from live mentor isolation.', [], 'Verify separated custody and an approved handoff before a sealed check.', 'evaluator'],
  ['candidate-run-manifest', 'shared', 'Review the run manifest', 'Review the manifest and comparability of the proposed controls.', ['candidate-package-freeze'], 'Establish comparable controls and review the manifest; archived comparisons are descriptive.'],
  ['candidate', 'shared', 'Shared readiness decision', 'Readiness is not authorization. Historical admission does not authorize a fresh run.', ['evaluator', custody, 'candidate-run-manifest'], 'Seek fresh authorization only after the prerequisites have been verified.'],
  ['roof', 'roof', 'Review roof evidence', 'Historical and read-only findings inform the next comparison.', [], 'Use this evidence to design a targeted comparison, not as fresh validation.'],
  mentorIntake,
  [roof, 'roof', 'Exploratory roof solve + score', 'Frozen output and measured local score, separate from the sealed plan.', [mentorIntake[0]], 'Send the frozen evidence to the independent deep dive and two-section interview.', 'roof'],
  ['roof-sealed-validation', 'roof', 'Plan a sealed roof comparison', 'A future matched comparison is distinct from exploratory work.', ['candidate', 'roof'], 'Obtain explicit authorization for the task before any sealed attempt.'],
  ['seismic', 'seismic', 'Review seismic evidence', 'Read-only audits and fictional drawing evidence inform the next comparison.', [], 'Keep replay and fictional evidence separate from fresh validation.'],
  [seismic, 'seismic', 'Exploratory seismic solve + score', 'Frozen output and measured local score, separate from the sealed plan.', [mentorIntake[0]], 'Send the frozen evidence to the independent deep dive and two-section interview.', 'seismic'],
  ['seismic-sealed-validation', 'seismic', 'Plan a sealed seismic comparison', 'A future matched comparison is distinct from exploratory work.', ['candidate', 'seismic'], 'Obtain explicit authorization for the task before any sealed attempt.'],
  ...mentorLoop, ...harnessLoop, ...coverageLoop,
];

export function projectFieldbook(snapshot, inventory, now = Date.now(), phases = phaseRegistry) {
  const times = Object.entries(snapshot.statuses).filter(([id]) => id !== 'demo').map(([, r]) => r.verifiedAt);
  const records = new Map();
  for (const [id, , , , , , parent] of definitions) {
    const phase = parent && phases[parent]?.[id];
    if (phase) {
      const [, scope, status, verifiedAt] = phase;
      if (verifiedAt) times.push(verifiedAt);
      records.set(id, { status, verifiedAt, scope, execution: [roof, seismic].includes(id) ? 'exploratory' : 'none' });
    } else if (snapshot.statuses[id]) records.set(id, snapshot.statuses[id]);
  }
  const evidence = [];
  function addEvidence(id, title, kind, summary, restrictions, support = id) {
    const ref = `ev-${id}`;
    evidence.push({
      id: ref, title, kind, state: 'recorded', recordedAt: records.get(id)?.verifiedAt ?? null,
      summary, shows: [summary], doesNotShow: restrictions, supports: [support],
    });
    return ref;
  }
  const milestones = definitions.map(([id, track, title, summary, prerequisites, nextStep]) => {
    const report = records.get(id);
    const stale = Boolean(report?.verifiedAt && now - Date.parse(report.verifiedAt) >= ttl);
    const status = report?.status === 'complete' ? 'done'
      : report?.status === 'running' && !stale
        ? (['detached-host', 'exploratory'].includes(report.execution) ? 'executing' : 'preparing') : 'waiting';
    const reported = {
      running: report?.execution === 'chat' ? 'Underway in chat only.' : 'Underway.',
      complete: 'Complete.', blocked: 'Blocked.', queued: 'Queued.', failed: 'Ended without passing.',
      planned: 'Planned.', 'not-started': 'Not started.', unverified: 'Unverified.',
    };
    const notes = report ? `${stale ? 'Stale; last reported: ' : ''}${reported[report.status] ?? 'Unverified.'}${report.scope ? ` ${report.scope}` : ''}`
      : 'No verified report for this step.';
    const fictional = id === smoke || id === synthetic;
    const refs = report ? [addEvidence(id, `${title} — public report`,
      fictional ? 'fictional-check' : 'readiness', notes,
      [fictional ? 'No validation of either real task.' : 'No sealed, blind, matched, or scoring conclusion is established by this report.'])] : [];
    return {
      id, track, title, summary, status, statusNote: notes, prerequisites, evidence: refs, nextStep,
      sharedBlocker: ['evaluator', custody, 'candidate-run-manifest'].includes(id),
    };
  });
  const taskIndex = projectTaskIndex(snapshot, phases);
  const indexed = new Set(taskIndex.tasks.map(t => t.id));
  for (const step of milestones) {
    if (!indexed.has(step.id)) taskIndex.tasks.push({
      id: step.id, code: nodeReference(step.id), title: step.title, summary: step.summary,
      category: 'Milestone', parent: null, status: 'planned', verifiedAt: null, execution: null,
    });
  }
  taskIndex.relationships.push(...loopLinks);
  const planIds = new Set(milestones.map(m => m.id));
  for (const { id, title, summary, status, verifiedAt, parent } of taskIndex.tasks) {
    if (planIds.has(id)) continue;
    const branch = planIds.has(parent) ? parent : id.startsWith('roof-') ? 'roof' : id.startsWith('seismic-') ? 'seismic' : 'candidate';
    const provenance = provenanceFor(id);
    evidence.push({
      id, title, kind: 'readiness', state: status === 'unverified' ? 'missing' : 'recorded', recordedAt: verifiedAt, summary,
      shows: [`Task reference: ${nodeReference(id)}.`, `Workflow status last reported: ${status}.`, ...(provenance.reference ? [
        `Public run reference: ${provenance.reference}. ${provenanceLabels.identity[provenance.identity]}.`,
        `Trace coverage: ${provenanceLabels.coverage[provenance.coverage]}.`,
      ] : [])],
      doesNotShow: ['No new run authorization or independent validation is implied.'],
      supports: [branch],
    });
    if (status !== 'unverified') milestones.find(m => m.id === branch).evidence.push(id);
  }
  const active = milestones.filter(m => m.status === 'executing');
  const prep = milestones.filter(m => m.status === 'preparing');
  const blockers = milestones.filter(m => m.sharedBlocker && m.status !== 'done');
  const blocker = blockers[0] ?? milestones.find(m => m.id === 'candidate');
  const run = snapshot.statuses.run;
  const freshRun = run?.status === 'running' && run.execution === 'detached-host' && now - Date.parse(run.verifiedAt) < ttl;
  const smokeReport = records.get(smoke);
  const smokePassed = smokeReport?.status === 'complete' && /\bpass(?:ed)?\b/i.test(smokeReport.scope);
  const syntheticReport = records.get(synthetic);
  const syntheticExecutionDone = phases.candidate?.['candidate-mentor-synthetic-execution']?.[2] === 'complete';
  const syntheticAdjudicationDone = phases.candidate?.['candidate-mentor-synthetic-adjudication']?.[2] === 'complete';
  const next = syntheticReport?.status === 'running' ? milestones.find(m => m.id === synthetic)
    : milestones.find(m => m.id === 'candidate-mentor-priority');
  const fictionalRuns = smokePassed ? [{
    id: smoke, kind: 'fictional-check', track: 'shared', title: 'Open fictional JSON/CSV smoke check',
    state: 'passed', date: smokeReport.verifiedAt, score: null, scoreNote: 'Fictional only; not a benchmark score.',
    milestoneId: smoke, evidence: [`ev-${smoke}`],
  }] : [];
  if (syntheticReport?.status === 'running' && !syntheticExecutionDone) fictionalRuns.push({
    id: synthetic, kind: 'fictional-check', track: 'shared', title: 'Matched open fictional comparison',
    state: 'running', date: syntheticReport.verifiedAt, score: null, scoreNote: 'No result; fictional only.',
    milestoneId: synthetic, evidence: [`ev-${synthetic}`],
  });
  return {
    plan: {
      meta: { verifiedAt: times.sort().at(-1) ?? snapshot.publishedAt,
        verifiedHow: times.length ? 'Published owner-verified reports; not a live execution monitor' : 'No verified report; timestamp is publication time' },
      goal: { title: 'Improve the mentor, then use it to improve the harness.', detail: 'Roof and Seismic are the current mentor-development branches. Domain & Task Coverage feeds both loops; sealed-readiness and authorization stay separate.' },
      situation: {
        headline: freshRun ? 'A fresh sealed run was reported underway.'
          : active.length ? 'Exploratory execution reported. No active sealed run is confirmed.'
            : 'No active sealed run is confirmed.',
        doingNow: [...active, ...prep].map(m => `${m.title}: ${m.statusNote}`).join(' ') || 'No fresh underway report for the displayed plan steps.',
        blocker: blockers.length ? blockers.map(m => `${m.title}: ${m.statusNote}`).join(' ') : 'No open shared check is shown in this snapshot. Authorization is still separate.',
        blockerId: blocker.id,
        next: syntheticReport?.status === 'running'
          ? syntheticAdjudicationDone
            ? 'Prepare a harder fictional comparison. The first comparison tied; no improvement was measured. Verify unattended launch before expanding structural-task coverage.'
            : syntheticExecutionDone
            ? 'Adjudicate the randomized, arm-blind fictional outputs. Both arms are finished; no winner or gate pass is reported.'
            : 'Finish the fictional baseline, then run the queued candidate and compare the results. Held-out and real-task checks remain gated.'
          : next.nextStep,
        nextActionId: next.id,
      },
      milestones, evidence,
      runs: fictionalRuns,
    },
    inventory: inventory.map(row => ({
      ...row, task: labelFor(tasks, row.task), type: labelFor(runTypes, row.type),
      solveStatus: labelFor(solveStatuses, row.solveStatus), scoreStatus: labelFor(scoreStatuses, row.scoreStatus),
      scoringSource: labelFor(scoringSources, row.scoringSource), identity: labelFor(identities, row.identity),
      coverage: labelFor(coverages, row.coverage),
    })),
    taskIndex,
    loopLinks,
    loopOverview,
  };
}
