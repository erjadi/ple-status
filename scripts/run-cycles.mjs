import { timestamp } from '../site/schema.mjs';

const tasks = ['roof-deck-design', 'seismic-diaphragm-shear', 'wind-diaphragm-shear', 'review-corrections'];
const crossDomainTasks = ['data-center-site-model', 'mv-conveyance-study', 'heat-rejection-life-cycle-cost'];
export const mixedComparisonTasks = [
  ['roof-deck-design-repeat-1', 'Roof Deck Design (Repeat 1)'],
  ['roof-deck-design-repeat-2', 'Roof Deck Design (Repeat 2)'],
  ['seismic-diaphragm-shear', 'Seismic Diaphragm Shear'],
  ['wind-diaphragm-shear', 'Wind Diaphragm Shear'],
  ['mv-conveyance-study', 'Electrical — MV Conveyance Study'],
  ['heat-rejection-life-cycle-cost', 'Mechanical — Heat Rejection Life-Cycle Cost'],
];
const mixedTaskIds = mixedComparisonTasks.map(([id]) => id);
export const crossFamilyComparisonTasks = mixedComparisonTasks.filter(([id]) =>
  ['seismic-diaphragm-shear', 'mv-conveyance-study', 'heat-rejection-life-cycle-cost'].includes(id));
const crossFamilyTaskIds = crossFamilyComparisonTasks.map(([id]) => id);
const fullComparisonTaskIds = [...tasks.slice(0, 3), crossDomainTasks[1], crossDomainTasks[0], crossDomainTasks[2]];
const proofTasks = [
  ['data-hall-mep-routing', 'Data Hall MEP Routing'],
  ['data-hall-mep-routing-offset', 'Data Hall MEP Routing Offset'],
  ['wind-diaphragm-shear', 'Wind Diaphragm Shear'],
  ['seismic-diaphragm-shear', 'Seismic Diaphragm Shear'],
];
const proofRepeats = panel => panel.flatMap(([id, label]) => [1, 2, 3]
  .map(repeat => [`${id}-repeat-${repeat}`, `${label} (Repeat ${repeat})`]));
export const repeatPanels = {
  'm30-proof': proofRepeats(proofTasks),
  'm301-proof': proofRepeats(proofTasks.slice(1)),
  'm32-proof': proofRepeats([
    ['data-hall-device-takeoff', 'Data Hall Device Takeoff'],
    ['division-26-specifications', 'Division 26 Specifications'],
    ['cooling-water-flush-plan', 'Cooling Water Flush Plan'],
    ['roof-deck-design', 'Roof Deck Design'],
    proofTasks[3],
    ['eor-review-corrections', 'EOR Review Corrections'],
  ]),
  'm31-proof': proofRepeats([
    proofTasks[1],
    ['cooling-water-flush-plan', 'Cooling Water Flush Plan'],
    ['data-hall-device-takeoff', 'Data Hall Device Takeoff'],
    ['roof-deck-design', 'Roof Deck Design'],
    ['division-26-specifications', 'Division 26 Specifications'],
    ['eor-review-corrections', 'EOR Review Corrections'],
    proofTasks[3],
  ]),
  'clause-ledger-search': [
    ['wind-diaphragm-shear', 'Wind Diaphragm Shear'],
    ['cooling-water-flush-plan', 'Cooling Water Flush Plan'],
    ['division-26-specifications', 'Division 26 Specifications'],
  ].flatMap(([id, label]) => [1, 2, 3, 4].map(repeat => [`${id}-repeat-${repeat}`, `${label} (Repeat ${repeat})`])),
  'mv-spatial-audit': Array.from({ length: 9 }, (_, index) =>
    [`mv-conveyance-study-repeat-${index + 1}`, `MV Conveyance Study (Repeat ${index + 1})`]),
  'clause-ledger-trial': [
    ['seismic-diaphragm-shear', 'Seismic Diaphragm Shear', 9],
    ['mv-conveyance-study', 'MV Conveyance Study', 3],
  ].flatMap(([id, label, count]) => Array.from({ length: count }, (_, index) =>
    [`${id}-repeat-${index + 1}`, `${label} (Repeat ${index + 1})`])),
  'regv2-trial': [
    ['seismic-diaphragm-shear', 'Seismic Diaphragm Shear', 9],
    ['cooling-water-flush-plan', 'Cooling Water Flush Plan', 3],
  ].flatMap(([id, label, count]) => Array.from({ length: count }, (_, index) =>
    [`${id}-repeat-${index + 1}`, `${label} (Repeat ${index + 1})`])),
  'freehand-pilot': crossFamilyComparisonTasks.filter(([id]) => id !== 'heat-rejection-life-cycle-cost'),
  'wind-repeats': [1, 2, 3].map(repeat =>
    [`wind-diaphragm-shear-repeat-${repeat}`, `Wind Diaphragm Shear (Repeat ${repeat})`]),
  'optional-tools': [
    ...mixedComparisonTasks.filter(([id]) => ['seismic-diaphragm-shear', 'mv-conveyance-study'].includes(id))
      .flatMap(([id, label]) => [1, 2].map(repeat => [`${id}-repeat-${repeat}`, `${label} (Repeat ${repeat})`])),
    ['cooling-water-flush-plan', 'Cooling Water Flush Plan'],
    mixedComparisonTasks.find(([id]) => id === 'heat-rejection-life-cycle-cost'),
  ],
  'mechanical-repeats': [
    ['mechanical-repeat-1', 'Mechanical (Repeat 1)'],
    ['mechanical-repeat-2', 'Mechanical (Repeat 2)'],
    ['mechanical-repeat-3', 'Mechanical (Repeat 3)'],
  ],
  'structural-units': [
    ['seismic-repeat-1', 'Seismic (Repeat 1)'],
    ['seismic-repeat-2', 'Seismic (Repeat 2)'],
    ['wind-diaphragm-shear', 'Wind Diaphragm Shear'],
  ],
};
export const splitWorkflowTasks = [
  ['seismic-diaphragm-shear', 'Seismic Diaphragm Shear'],
  ['wind-diaphragm-shear', 'Wind Diaphragm Shear'],
  ['mv-conveyance-study', 'Electrical — MV Conveyance Study'],
];
export const splitWorkflowRepeats = splitWorkflowTasks.flatMap(([id, label]) =>
  [1, 2, 3].map(repeat => [`${id}-repeat-${repeat}`, `${label} (Repeat ${repeat})`]));
export const expandedBaselineTasks = [
  ['cooling-water-flush-plan', 'Cooling Water Flush Plan'],
  ['data-hall-device-takeoff', 'Data Hall Device Takeoff'],
  ['division-26-specifications', 'Division 26 Specifications'],
].flatMap(([id, label]) => [1, 2, 3, 4].map(repeat => [`${id}-repeat-${repeat}`, `${label} (Repeat ${repeat})`]));
const slug = value => typeof value === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
const validScore = value => Number.isFinite(value) && value >= 0 && value <= 100;
const exact = (value, keys) => value && Object.getPrototypeOf(value) === Object.prototype &&
  Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
const text = (value, max) => typeof value === 'string' && value.trim() === value &&
  value.length > 0 && value.length <= max && !/[\r\n]/.test(value);
const metrics = ['calls', 'inputTokens', 'outputTokens', 'compactions'];
const phases = ['solve', 'critic', 'export', 'scoring'];
const validMetrics = row => metrics.every(key => row[key] === null || Number.isSafeInteger(row[key]) && row[key] >= 0);

function validDetails(details, now) {
  const required = [...metrics, 'verifiedAt', 'coverage'];
  if (!details || !exact(details, [...required, ...['phases', 'summary'].filter(key => Object.hasOwn(details, key))]) ||
      !timestamp(details.verifiedAt) || Date.parse(details.verifiedAt) > now ||
      !['final', 'partial'].includes(details.coverage) || !validMetrics(details) ||
      (Object.hasOwn(details, 'summary') && !text(details.summary, 400))) return false;
  if (!Object.hasOwn(details, 'phases')) return true;
  if (!Array.isArray(details.phases) || details.phases.length > phases.length ||
      !details.phases.every(row => exact(row, ['phase', ...metrics]) && phases.includes(row.phase) && validMetrics(row)) ||
      new Set(details.phases.map(row => row.phase)).size !== details.phases.length) return false;
  return metrics.every(key => {
    const knownSum = details.phases.reduce((sum, row) => sum + (row[key] ?? 0), 0);
    return Number.isSafeInteger(knownSum) && (details[key] === null || knownSum <= details[key]);
  });
}

export function validateRunCycles(data, fieldbook, now = Date.now()) {
  const targets = new Map([
    ['plan', new Set(fieldbook.plan.milestones.map(({ id }) => id))],
    ['task', new Set(fieldbook.taskIndex.tasks.map(({ id }) => id))],
    ['evidence', new Set(fieldbook.plan.evidence.map(({ id }) => id))],
    ['decision', new Set(fieldbook.decisionLog.entries.map(({ id }) => id))],
  ]);
  const validLinks = links => Array.isArray(links) &&
    links.every(link => exact(link, ['kind', 'id']) && targets.get(link.kind)?.has(link.id));
  const validTime = (value, before) => value === null || timestamp(value) && Date.parse(value) <= before;
  if (!exact(data, ['version', 'cycles']) || data.version !== 1 || !Array.isArray(data.cycles)) {
    throw new Error('Invalid public run cycles');
  }
  for (const [index, cycle] of data.cycles.entries()) {
    const cutoff = Date.parse(cycle?.verifiedAt);
    const keys = ['id', 'number', 'title', 'summary', 'verifiedAt', 'mentor', 'links', 'tasks'];
    const hasArm = !!cycle && Object.hasOwn(cycle, 'arm');
    const hasVariant = !!cycle && Object.hasOwn(cycle, 'variant');
    const hasPanel = !!cycle && Object.hasOwn(cycle, 'panel');
    const crossDomain = cycle?.id === 'cross-domain-baseline';
    const previous = data.cycles.slice(0, index).findLast(other => other.number !== null);
    const nextNumber = (previous?.number ?? 0) + 1;
    const repeatPanel = Object.hasOwn(repeatPanels, cycle?.panel) ? repeatPanels[cycle.panel] : null;
    const panel = crossDomain ? crossDomainTasks
      : cycle?.panel === 'mixed' ? mixedTaskIds
      : cycle?.panel === 'cross-family' ? crossFamilyTaskIds
      : cycle?.panel === 'full-comparison' ? fullComparisonTaskIds
      : cycle?.panel === 'split-workflow'
        ? (cycle.variant === 'candidate' ? splitWorkflowRepeats : splitWorkflowTasks).map(([id]) => id)
      : cycle?.panel === 'expanded-baseline' ? expandedBaselineTasks.map(([id]) => id)
      : repeatPanel ? (cycle.panel === 'mv-spatial-audit' && cycle.variant === 'baseline'
        ? repeatPanel.slice(0, 3) : repeatPanel).map(([id]) => id)
      : hasArm || hasVariant ? tasks.slice(0, 3) : tasks;
    if (hasArm) keys.push('arm');
    if (hasVariant) keys.push('variant');
    if (hasPanel) keys.push('panel');
    const paired = cycle?.number === previous?.number &&
      (hasArm && previous?.arm && cycle.arm > previous.arm ||
       hasVariant && previous?.variant === 'baseline' && cycle.variant === 'candidate');
    const secondBlock = cycle?.number === previous?.number && cycle?.panel === 'structural-units' &&
      previous?.panel === 'mechanical-repeats' && previous.variant === 'candidate' && cycle.variant === 'baseline';
    if (!exact(cycle, keys) ||
        (hasArm && (typeof cycle.arm !== 'string' || !/^[A-Z]$/.test(cycle.arm))) ||
        (hasVariant && (hasArm || (paired ? cycle.variant !== 'candidate' : cycle.variant !== 'baseline'))) ||
        (hasPanel && (['m30-proof', 'm301-proof', 'm31-proof', 'm32-proof'].includes(cycle.panel) ? hasVariant || hasArm
          : !hasVariant || (!repeatPanel && !['mixed', 'cross-family', 'full-comparison', 'split-workflow', 'expanded-baseline'].includes(cycle.panel)))) ||
        (['expanded-baseline', 'freehand-pilot', 'regv2-trial', 'clause-ledger-trial', 'clause-ledger-search'].includes(cycle?.panel) && cycle.variant !== 'baseline') ||
        (paired && hasVariant && cycle.panel !== previous.panel) ||
        (crossDomain ? cycle.number !== null || hasArm || hasVariant : cycle.number !== nextNumber && !paired && !secondBlock) ||
        !slug(cycle.id) || data.cycles.slice(0, index).some(other => other.id === cycle.id) ||
        !text(cycle.title, 100) || !text(cycle.summary, 400) || !timestamp(cycle.verifiedAt) || cutoff > now ||
        !exact(cycle.mentor, ['label', 'frozenAt']) || !text(cycle.mentor.label, 60) ||
        !validTime(cycle.mentor.frozenAt, cutoff) || !validLinks(cycle.links) ||
        !Array.isArray(cycle.tasks) || cycle.tasks.length !== panel.length) {
      throw new Error(`Invalid public run cycle at index ${index}`);
    }
    for (const [i, row] of cycle.tasks.entries()) {
      const keys = ['task', 'attempt', 'output', 'outputFrozenAt', 'evaluation', 'score', 'interview', 'links'];
      if (row && Object.hasOwn(row, 'details')) keys.push('details');
      const hasDraftScore = !!row && Object.hasOwn(row, 'draftScore');
      if (hasDraftScore) keys.push('draftScore');
      if (!exact(row, keys) ||
          row.task !== panel[i] || !['first-output', 'retry'].includes(row.attempt) ||
          !['not-started', 'pending', 'held', 'frozen'].includes(row.output) || !validTime(row.outputFrozenAt, cutoff) ||
          !['not-started', 'pending', 'measured'].includes(row.evaluation) ||
          !['not-started', 'not-reported', 'pending', 'complete'].includes(row.interview) ||
          (row.output !== 'frozen' && (row.outputFrozenAt !== null || row.evaluation === 'measured')) ||
          (row.evaluation === 'measured' ? !validScore(row.score) : row.score !== null) ||
          (hasDraftScore && (row.evaluation !== 'measured' || !validScore(row.draftScore))) ||
          !validLinks(row.links) || (Object.hasOwn(row, 'details') && !validDetails(row.details, now))) {
        throw new Error(`Invalid public run cycle task: ${cycle.id}/${panel[i]}`);
      }
    }
  }
  return data;
}
