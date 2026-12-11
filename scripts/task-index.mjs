import { edges, milestones, nodeReference, nodes } from '../site/workflow.mjs';
import { phaseRegistry } from '../site/phases.mjs';

export function projectTaskIndex(snapshot, phases = phaseRegistry) {
  const items = new Map();
  function add(id, title, summary, category, parent, report) {
    if (items.has(id)) throw new Error(`Duplicate public task code: ${id}`);
    items.set(id, {
      id, code: nodeReference(id), title, summary, category, parent,
      status: report?.status ?? 'unverified', verifiedAt: report?.verifiedAt ?? null,
      execution: report?.execution ?? null,
    });
  }
  for (const [id, , , title, summary, category] of nodes) {
    if (id !== 'demo') add(id, title, summary, category, null, snapshot.statuses[id]);
  }
  for (const [id, parent, title, scope] of milestones) {
    add(id, title, scope, 'Milestone', parent, snapshot.statuses[id]);
  }
  for (const [parent, children] of Object.entries(phases)) {
    for (const [id, [title, scope, status, verifiedAt]] of Object.entries(children)) {
      add(id, title, scope, 'Phase', parent, { status, verifiedAt });
    }
  }
  return {
    version: 1,
    tasks: [...items.values()],
    relationships: edges.filter(([from, to]) => items.has(from) && items.has(to)),
  };
}
