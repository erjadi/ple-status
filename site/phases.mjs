import { nodes } from './workflow.mjs';
import { timestamp } from './schema.mjs';

export const phaseStates = ['running', 'blocked', 'not-started', 'complete'];
const approved = {
  evaluator: {
    'evaluator-offline-cli': ['Earlier offline CLI check', 'Reviewed for offline scope only.', 'complete', null],
    'evaluator-controlled-offline-prep': ['Next controlled offline check: preparation', 'Preparation is complete. It does not establish evaluator readiness.', 'complete', null],
    'evaluator-controlled-offline-execution': ['Next controlled offline check: execution', 'Controlled offline execution only; it does not verify live mentor isolation.', 'running', '2026-12-10T14:13:20Z'],
    'evaluator-live-mentor-isolation': ['Live mentor isolation verification', 'The live mentor profile is not verified. The blind synthetic gate remains closed.', 'blocked', null],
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
