import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { validateSnapshot } from '../site/schema.mjs';
import { validateRunInventory } from '../site/run-registry.mjs';
import '../site/provenance.mjs';
import '../site/phases.mjs';

const root = new URL('../', import.meta.url);
const dist = new URL('dist/', root);
const snapshot = validateSnapshot(JSON.parse(readFileSync(new URL('site/state.json', root), 'utf8')));
const artifact = validateSnapshot({
  ...snapshot, publishedAt: new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'),
}, true);
const inventory = JSON.parse(readFileSync(new URL('site/runs.json', root), 'utf8'));
validateRunInventory(inventory);
const files = ['style.css', 'app.mjs', 'schema.mjs', 'workflow.mjs', 'provenance.mjs', 'phases.mjs', 'fieldbook.mjs', 'run-registry.mjs', 'run-view.mjs', 'approved-runs.mjs'];
const digest = createHash('sha256');
for (const file of files) digest.update(file).update(readFileSync(new URL(`site/${file}`, root)));
const prefix = `assets/${digest.digest('hex').slice(0, 16)}/`;
const assets = new URL(prefix, dist);
mkdirSync(assets, { recursive: true });
for (const file of files) {
  copyFileSync(new URL(`site/${file}`, root), new URL(file, assets));
}
const html = readFileSync(new URL('site/index.html', root), 'utf8')
  .replace('./style.css', `./${prefix}style.css`).replace('./app.mjs', `./${prefix}app.mjs`);
writeFileSync(new URL('index.html', dist), html);
writeFileSync(new URL('state.json', dist), `${JSON.stringify(artifact, null, 2)}\n`);
writeFileSync(new URL('runs.json', dist), `${JSON.stringify(inventory, null, 2)}\n`);
