import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { validateSnapshot } from '../site/schema.mjs';
import { validateRunInventory } from '../site/run-registry.mjs';
import { projectFieldbook } from './fieldbook-data.mjs';
import { projectDecisionBrief } from './decision-brief.mjs';
import { projectDecisionLog } from './decision-log.mjs';
import { validateRunCycles } from './run-cycles.mjs';
import { validateTelemetry } from './telemetry.mjs';
import { telemetryEndpoint } from '../fieldbook/live-feed.mjs';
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
const fieldbook = projectFieldbook(artifact, []);
const decision = JSON.parse(readFileSync(new URL('site/decision-brief.json', root), 'utf8'));
fieldbook.decisionBrief = projectDecisionBrief(decision, fieldbook.taskIndex);
const log = JSON.parse(readFileSync(new URL('site/decision-log.json', root), 'utf8'));
fieldbook.decisionLog = projectDecisionLog(log, fieldbook);
const cycles = JSON.parse(readFileSync(new URL('site/run-cycles.json', root), 'utf8'));
fieldbook.runCycles = validateRunCycles(cycles, fieldbook);
fieldbook.telemetry = validateTelemetry(JSON.parse(readFileSync(new URL('site/telemetry.json', root), 'utf8')));
const liveEndpoint = telemetryEndpoint(readFileSync(new URL('site/telemetry-url.txt', root), 'utf8').trim());
const files = ['bundle.js', 'theme.css', 'task-index.mjs', 'live-feed.mjs', 'telemetry-schema.mjs', 'favicon.svg', 'figtree-latin-ext-wght-normal.woff2', 'figtree-latin-wght-normal.woff2', 'NOTICES.txt'];
const ui = new URL('fieldbook/', root);
// The export counts the plan's fictional and sealed runs separately from inventory.
// Keep that wording scoped to the sealed plan, separate from benchmark results.
let bundle = readFileSync(new URL('bundle.js', ui), 'utf8');
const wording = [
  [' Neither the Roof nor the Seismic real run has started.', ' No active sealed execution is reported. See Runs for benchmark cycles.'],
  ['No scores yet.', 'See Runs for measured benchmark results.'],
  ['"not-started":"Not started",pending:"Pending",measured:"Measured"', '"not-started":"Not measured",pending:"Pending",measured:"Measured"'],
];
for (const [before, after] of wording) {
  if (bundle.split(before).length !== 2) throw new Error('Review status wording against the new Lovable export');
  bundle = bundle.replace(before, after);
}
const attemptLabel = /\b\w+\(\w+\.length,"real attempt"\)/g;
if ([...bundle.matchAll(attemptLabel)].length !== 1) throw new Error('Review attempt wording against the new Lovable export');
bundle = bundle.replace(attemptLabel, match => match.replace('"real attempt"', '"sealed attempt"'));
const loader = /async function (\w+)\(\)\{let e;try\{e=await fetch\(new URL\("\.\/fieldbook\.json",document\.baseURI\),\{cache:"no-store",credentials:"same-origin"\}\)\}/g;
const matches = [...bundle.matchAll(loader)];
const interval = /window\.setInterval\(\(\)=>\{\w+\(\)\},6e4\)/g;
if (matches.length !== 1 || [...bundle.matchAll(interval)].length !== 1) throw new Error('Review live telemetry hook against the new Lovable export');
bundle = `import { liveEndpoint, loadFieldbook } from "./live-feed.mjs";\n` + bundle
  .replace(loader, (match, name) => `function ${name}(){return loadFieldbook(${name}Static)}${match.replace(`function ${name}(`, `function ${name}Static(`)}`)
  .replace(interval, match => match.replace('6e4)', 'liveEndpoint?5e3:6e4)'));
const digest = createHash('sha256');
for (const file of files) digest.update(file).update(file === 'bundle.js' ? bundle : readFileSync(new URL(file, ui)));
const prefix = `assets/${digest.digest('hex').slice(0, 16)}/`;
const assets = new URL(prefix, dist);
mkdirSync(assets, { recursive: true });
for (const file of files) {
  if (file === 'bundle.js') writeFileSync(new URL(file, assets), bundle);
  else copyFileSync(new URL(file, ui), new URL(file, assets));
}
for (const page of ['index.html', 'tasks.html']) {
  const source = readFileSync(new URL(page, ui), 'utf8');
  const meta = liveEndpoint ? `  <meta name="ple-telemetry-url" content="${liveEndpoint}">\n` : '';
  const html = (page === 'index.html' ? source.replace('</head>', `${meta}  <script type="module" src="./task-index.mjs"></script>\n  </head>`) : source)
    .replace(/\.\/(bundle\.js|theme\.css|task-index\.mjs|favicon\.svg)/g, `./${prefix}$1`);
  writeFileSync(new URL(page, dist), html);
}
writeFileSync(new URL('state.json', dist), `${JSON.stringify(artifact, null, 2)}\n`);
writeFileSync(new URL('runs.json', dist), `${JSON.stringify({ version: 1, runs: [], runCycles: fieldbook.runCycles }, null, 2)}\n`);
writeFileSync(new URL('fieldbook.json', dist), `${JSON.stringify(fieldbook, null, 2)}\n`);
