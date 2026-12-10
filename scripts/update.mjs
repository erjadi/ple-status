import { readFileSync, writeFileSync } from 'node:fs';
import { applyHandoff } from '../site/schema.mjs';

const path = new URL('../site/state.json', import.meta.url);
const previous = JSON.parse(readFileSync(path, 'utf8'));
try {
  const next = applyHandoff(previous, readFileSync(0, 'utf8').trim());
  if (next !== previous) writeFileSync(path, `${JSON.stringify(next, null, 2)}\n`);
  console.log(next === previous ? 'Duplicate; nothing changed.' : `Updated snapshot to revision ${next.revision}.`);
} catch {
  console.error('Status handoff rejected; nothing was written.');
  process.exitCode = 1;
}
