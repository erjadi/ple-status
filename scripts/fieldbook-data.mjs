import { phaseRegistry } from '../site/phases.mjs';
import { ttl } from '../site/schema.mjs';
import { provenanceFor, provenanceLabels } from '../site/provenance.mjs';
import { coverages, identities, labelFor, runTypes, scoreStatuses, scoringSources, solveStatuses, tasks } from '../site/run-registry.mjs';
import { nodeReference } from '../site/workflow.mjs';
import { projectTaskIndex } from './task-index.mjs';

const smoke = 'diagnostic-open-fictional-delivery-execution';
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
  [roof, 'roof', 'Exploratory roof attempt', 'An exploratory task attempt, separate from the sealed plan.', ['candidate-package-freeze'], 'Keep the frozen output unscored unless an authorized evaluation is reported.', 'roof'],
  ['roof-sealed-validation', 'roof', 'Plan a sealed roof comparison', 'A future matched comparison is distinct from exploratory work.', ['candidate', 'roof'], 'Obtain explicit authorization for the task before any sealed attempt.'],
  ['seismic', 'seismic', 'Review seismic evidence', 'Read-only audits and fictional drawing evidence inform the next comparison.', [], 'Keep replay and fictional evidence separate from fresh validation.'],
  [seismic, 'seismic', 'Exploratory seismic attempt', 'An exploratory task attempt, separate from the sealed plan.', ['candidate-package-freeze'], 'Do not infer a score, seal, or matched comparison.', 'seismic'],
  ['seismic-sealed-validation', 'seismic', 'Plan a sealed seismic comparison', 'A future matched comparison is distinct from exploratory work.', ['candidate', 'seismic'], 'Obtain explicit authorization for the task before any sealed attempt.'],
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
      running: report?.execution === 'chat' ? 'Underway in chat only.' : 'Execution reported underway.',
      complete: 'Complete.', blocked: 'Blocked.', queued: 'Queued.', failed: 'Ended without passing.',
      planned: 'Planned.', 'not-started': 'Not started.', unverified: 'Unverified.',
    };
    const notes = report ? `${stale ? 'Stale; last reported: ' : ''}${reported[report.status] ?? 'Unverified.'}${report.scope ? ` ${report.scope}` : ''}`
      : 'No verified report for this step.';
    const refs = report ? [addEvidence(id, `${title} — public report`,
      id === smoke ? 'fictional-check' : 'readiness', notes,
      [id === smoke ? 'No validation of either real task.' : 'No sealed, blind, matched, or scoring conclusion is established by this report.'])] : [];
    return {
      id, track, title, summary, status, statusNote: notes, prerequisites, evidence: refs, nextStep,
      sharedBlocker: ['evaluator', custody, 'candidate-run-manifest'].includes(id),
    };
  });
  const taskIndex = projectTaskIndex(snapshot, phases);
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
  const next = blockers[0] ?? milestones.find(m => m.id === 'candidate');
  const run = snapshot.statuses.run;
  const freshRun = run?.status === 'running' && run.execution === 'detached-host' && now - Date.parse(run.verifiedAt) < ttl;
  const smokeReport = records.get(smoke);
  const smokePassed = smokeReport?.status === 'complete' && /\bpass(?:ed)?\b/i.test(smokeReport.scope);
  return {
    plan: {
      meta: { verifiedAt: times.sort().at(-1) ?? snapshot.publishedAt,
        verifiedHow: times.length ? 'Published owner-verified reports; not a live execution monitor' : 'No verified report; timestamp is publication time' },
      goal: { title: 'Verify the shared setup, then compare roof and seismic separately.', detail: 'These are the first two tasks by study priority. Exploratory and fictional work do not substitute for sealed task validation.' },
      situation: {
        headline: freshRun ? 'A fresh sealed run was reported underway.'
          : active.length ? 'Exploratory execution reported. No active sealed run is confirmed.'
            : 'No active sealed run is confirmed.',
        doingNow: [...active, ...prep].map(m => `${m.title}: ${m.statusNote}`).join(' ') || 'No fresh underway report for the displayed plan steps.',
        blocker: blockers.length ? blockers.map(m => `${m.title}: ${m.statusNote}`).join(' ') : 'No open shared check is shown in this snapshot. Authorization is still separate.',
        blockerId: next.id, next: next.nextStep, nextActionId: next.id,
      },
      milestones, evidence,
      runs: smokePassed ? [{
        id: smoke, kind: 'fictional-check', track: 'shared', title: 'Open fictional JSON/CSV smoke check',
        state: 'passed', date: smokeReport.verifiedAt, score: null, scoreNote: 'Fictional only; not a benchmark score.',
        milestoneId: smoke, evidence: [`ev-${smoke}`],
      }] : [],
    },
    inventory: inventory.map(row => ({
      ...row, task: labelFor(tasks, row.task), type: labelFor(runTypes, row.type),
      solveStatus: labelFor(solveStatuses, row.solveStatus), scoreStatus: labelFor(scoreStatuses, row.scoreStatus),
      scoringSource: labelFor(scoringSources, row.scoringSource), identity: labelFor(identities, row.identity),
      coverage: labelFor(coverages, row.coverage),
    })),
    taskIndex,
  };
}
