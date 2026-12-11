// Add only individually cleared public aliases and labels. A rescoring updates
// the existing attempt's score rather than adding a second inventory row.
import { approvedRuns } from './approved-runs.mjs';
export const tasks = {
  roof: 'Roof', seismic: 'Seismic', 'wind-diaphragm-shear': 'Wind diaphragm shear',
  'engineer-of-record-corrections': 'Engineer-of-record corrections',
  'fire-test-validation-memo': 'Fire test validation memo', 'data-center-site-model': 'Data center site model',
};
export const runTypes = {
  'blind-mentor': 'Blind mentor', 'blind-harness': 'Blind harness',
  'diagnostic-replay': 'Diagnostic replay', fictional: 'Fictional', exploratory: 'Exploratory',
};
export const scoreStatuses = { scored: 'Scored', unscored: 'Unscored', withheld: 'Not published', 'not-applicable': 'Not applicable' };
export const identities = { documented: 'Documented', 'owner-verified': 'Owner verified' };
export const coverages = { unavailable: 'Not publicly documented', 'partial-solver': 'Partial: solver-side only' };
export const solveStatuses = { complete: 'Complete', interrupted: 'Interrupted', unknown: 'Unknown' };
export const scoringSources = {
  'mentor-frozen-local': 'Mentor: frozen-artifact local checker',
  'harness-local': 'Harness: local evaluation',
  'exploratory-local': 'Exploratory: local grader',
  'exploratory-corrected-local': 'Exploratory: local corrected grader',
  unavailable: 'Not publicly documented',
};
export const official = type => type === 'blind-mentor' || type === 'blind-harness';
export const labelFor = (labels, value) => labels && Object.hasOwn(labels, value) ? labels[value] : value;
export const scoreSeries = rows => rows.filter(row => official(row.type) && row.scoreStatus === 'scored');
const dimensions = ['task', 'model', 'type', 'variant', 'identity', 'coverage'];

function keys(value, names) {
  return value && Object.getPrototypeOf(value) === Object.prototype &&
    Object.keys(value).length === names.length && names.every(name => Object.hasOwn(value, name));
}

export function validateRunInventory(data, approved = approvedRuns) {
  if (!keys(data, ['version', 'runs']) || data.version !== 1 || !Array.isArray(data.runs)) throw new Error('Invalid public run inventory');
  const seen = new Set();
  for (const row of data.runs) {
    if (!keys(row, ['alias', ...dimensions, 'scoreStatus', 'score', 'solveStatus', 'scoringSource']) ||
        typeof row.alias !== 'string' || !/^PLE-RUN:[a-z0-9]+(?:-[a-z0-9]+)*$/.test(row.alias) ||
        seen.has(row.alias) || !Object.hasOwn(approved, row.alias) ||
        ![...dimensions, 'solveStatus', 'scoringSource', 'scoreStatus', 'score'].every(key => row[key] === approved[row.alias][key]) ||
        !Object.hasOwn(tasks, row.task) || !Object.hasOwn(runTypes, row.type) ||
        !Object.hasOwn(identities, row.identity) || !Object.hasOwn(coverages, row.coverage) ||
        !Object.hasOwn(solveStatuses, row.solveStatus) || !Object.hasOwn(scoringSources, row.scoringSource) ||
        !(row.scoringSource === 'unavailable' || row.type === 'blind-mentor' && row.scoringSource === 'mentor-frozen-local' ||
          row.type === 'blind-harness' && row.scoringSource === 'harness-local' ||
          row.type === 'exploratory' && ['exploratory-local', 'exploratory-corrected-local'].includes(row.scoringSource)) ||
        ![row.model, row.variant].every(label => typeof label === 'string' && /^[A-Za-z0-9][A-Za-z0-9 ._+-]{0,47}$/.test(label)) ||
        (official(row.type) || row.type === 'exploratory'
          ? !['scored', 'unscored', 'withheld'].includes(row.scoreStatus) : row.scoreStatus !== 'not-applicable') ||
        (row.scoreStatus === 'scored' ? !Number.isFinite(row.score) || row.score < 0 || row.score > 100 : row.score !== null)) {
      throw new Error('Unapproved public run record');
    }
    seen.add(row.alias);
  }
  return data.runs;
}

export function selectRuns(rows, filters, order) {
  const labels = { task: tasks, type: runTypes, identity: identities, coverage: coverages, scoreStatus: scoreStatuses, solveStatus: solveStatuses, scoringSource: scoringSources };
  const value = row => labelFor(labels[order.key], row[order.key]);
  return rows.filter(row => Object.entries(filters).every(([key, match]) => !match || row[key] === match)).sort((a, b) => {
    const x = value(a), y = value(b);
    if (x === null || y === null) return x === y ? a.alias.localeCompare(b.alias) : x === null ? 1 : -1;
    const compare = typeof x === 'number' ? x - y : x.localeCompare(y);
    return (order.descending ? -compare : compare) || a.alias.localeCompare(b.alias);
  });
}
