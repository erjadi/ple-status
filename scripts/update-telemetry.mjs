import { readFileSync, writeFileSync } from 'node:fs';
import { projectClearedTelemetry, validateTelemetry } from './telemetry.mjs';

const [, , path] = process.argv;
if (!path || process.argv.length !== 3) throw new Error('Usage: node scripts/update-telemetry.mjs <cleared-snapshot-file>');
const target = new URL('../site/telemetry.json', import.meta.url);
const read = file => JSON.parse(readFileSync(file, 'utf8'));
const current = validateTelemetry(read(target));
const next = projectClearedTelemetry(read(path));
if (current && (next.cycle < current.cycle || next.updated_at <= current.updated_at)) {
  console.log('No newer telemetry snapshot.');
} else {
  writeFileSync(target, `${JSON.stringify(next, null, 2)}\n`);
  console.log('New cleared telemetry snapshot ready for review.');
}
