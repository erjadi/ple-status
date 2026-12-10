import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { validateSnapshot } from '../site/schema.mjs';

const root = new URL('../', import.meta.url);
const dist = new URL('dist/', root);
const snapshot = validateSnapshot(JSON.parse(readFileSync(new URL('site/state.json', root), 'utf8')));
const artifact = validateSnapshot({
  ...snapshot, publishedAt: new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'),
}, true);
mkdirSync(dist, { recursive: true });
for (const file of ['index.html', 'style.css', 'app.mjs', 'schema.mjs', 'workflow.mjs']) {
  copyFileSync(new URL(`site/${file}`, root), new URL(file, dist));
}
writeFileSync(new URL('state.json', dist), `${JSON.stringify(artifact, null, 2)}\n`);
