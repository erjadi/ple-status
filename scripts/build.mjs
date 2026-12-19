import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { validateSnapshot } from '../site/schema.mjs';
import { validateRunInventory } from '../site/run-registry.mjs';
import { projectFieldbook } from './fieldbook-data.mjs';
import { projectDecisionBrief } from './decision-brief.mjs';
import { projectDecisionLog } from './decision-log.mjs';
import { crossFamilyComparisonTasks, expandedBaselineTasks, mixedComparisonTasks, repeatPanels, splitWorkflowTasks, splitWorkflowRepeats, validateRunCycles } from './run-cycles.mjs';
import { validateTelemetry } from './telemetry.mjs';
import { telemetryEndpoint } from '../fieldbook/live-feed.mjs';
import { validateBenchmarks } from '../fieldbook/benchmarks.mjs';
import { validateCompletedRuns, validateCompletedRunsVerifiedAt } from '../fieldbook/completed-runs.mjs';
import '../site/provenance.mjs';
import '../site/phases.mjs';

const root = new URL('../', import.meta.url);
const dist = new URL('dist/', root);
const benchmarks = validateBenchmarks(JSON.parse(readFileSync(new URL('site/benchmarks.json', root), 'utf8')));
const snapshot = validateSnapshot(JSON.parse(readFileSync(new URL('site/state.json', root), 'utf8')));
const artifact = validateSnapshot({
  ...snapshot, publishedAt: new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'),
}, true);
const { completedRuns, completedRunsVerifiedAt, ...inventory } = JSON.parse(readFileSync(new URL('site/runs.json', root), 'utf8'));
validateRunInventory(inventory);
const fieldbook = projectFieldbook(artifact, []);
fieldbook.completedRuns = validateCompletedRuns(completedRuns);
fieldbook.completedRunsVerifiedAt = validateCompletedRunsVerifiedAt(completedRunsVerifiedAt);
const decision = JSON.parse(readFileSync(new URL('site/decision-brief.json', root), 'utf8'));
fieldbook.decisionBrief = projectDecisionBrief(decision, fieldbook.taskIndex);
const log = JSON.parse(readFileSync(new URL('site/decision-log.json', root), 'utf8'));
fieldbook.decisionLog = projectDecisionLog(log, fieldbook);
const cycles = JSON.parse(readFileSync(new URL('site/run-cycles.json', root), 'utf8'));
fieldbook.runCycles = validateRunCycles(cycles, fieldbook);
fieldbook.telemetry = validateTelemetry(JSON.parse(readFileSync(new URL('site/telemetry.json', root), 'utf8')));
const liveEndpoint = telemetryEndpoint(readFileSync(new URL('site/telemetry-url.txt', root), 'utf8').trim());
const files = ['bundle.js', 'theme.css', 'live-runs.css', 'mobile.css', 'benchmarks.mjs', 'benchmarks.css', 'task-index.mjs', 'live-feed.mjs', 'live-run-groups.mjs', 'telemetry-schema.mjs', 'telemetry-legend.mjs', 'telemetry-legend.css', 'token-cost.mjs', 'score-trends.mjs', 'score-trends.css', 'completed-runs.mjs', 'run-picker.mjs', 'run-picker.css', 'favicon.svg', 'figtree-latin-ext-wght-normal.woff2', 'figtree-latin-wght-normal.woff2', 'NOTICES.txt'];
const ui = new URL('fieldbook/', root);
// The export counts the plan's fictional and sealed runs separately from inventory.
// Keep that wording scoped to the sealed plan, separate from benchmark results.
let bundle = readFileSync(new URL('bundle.js', ui), 'utf8');
const wording = [
  [' Neither the Roof nor the Seismic real run has started.', ' No active sealed execution is reported. See Runs for benchmark cycles.'],
  ['No scores yet.', 'See Runs for measured benchmark results.'],
  ['"How it fits"', '"Context"'],
  ['dc=["solve","critic","export","scoring","complete","held"]', 'dc=telemetryPhases'],
  ['children:"This snapshot lists no lanes."', 'children:"stale"===r?"No live runs were reported at capture.":"No live runs."'],
  ['children:"No verified snapshot."', 'role:"status",children:liveStatusMessage(telemetrySample.status)'],
  ['children:"No run telemetry is published, so no figures are shown and none are estimated."',
    'children:"Live Runs hides lane data until it receives a fresh, verified update."'],
  ['children:["Captured within ",15," min"]', 'children:["Live feed connected"]'],
  ['children:["Snapshot captured"," ",(0,h.jsx)("time",{dateTime:t.updated_at,children:Jt(t.updated_at)})," ·"," ",S]',
    'children:["Live feed captured"," ",(0,h.jsx)("time",{dateTime:t.updated_at,children:Jt(t.updated_at)})]'],
  ['(0,h.jsxs)($t,{tone:"plain",children:["Cycle ",String(t.cycle).padStart(2,"0")]}),', ''],
  ['"not-started":"Not started",pending:"Pending",measured:"Measured"', '"not-started":"Not measured",pending:"Pending",measured:"Measured"'],
  ['"/runs":"runs","/decisions":"decisions"', '"/runs":"runs","/decisions":"decisions","/live":"live","/benchmarks":"benchmarks"'],
  ['case"runs":case"scores":', 'case"live":return{pathname:"/live",search:{}};case"benchmarks":return{pathname:"/benchmarks",search:{}};case"runs":case"scores":'],
  ['{to:"/runs",short:"Runs",title:"Runs & evidence"}]', '{to:"/runs",short:"Runs",title:"Runs & evidence"},{to:"/benchmarks",short:"Benchmarks",title:"Benchmarks"},{to:"/live",short:"Live",title:"Live Runs"}]'],
  ['(0,h.jsx)(uc,{}),(0,h.jsx)(Sc,{}),(0,h.jsx)(rc,{logLink:!0})',
    '(0,h.jsx)(uc,{}),(0,h.jsx)(rc,{logLink:!0})'],
  ['var Ud=[Ic,gu,hd,ic],', 'const liveRoute=j("/live")({head:()=>({meta:[{title:"PLE Status — Live Runs"}]}),component:()=> (0,h.jsxs)("div",{className:"live-runs-page",children:[(0,h.jsx)("h1",{className:"mt-1 text-2xl font-semibold tracking-tight sm:text-4xl",children:"Live Runs"}),(0,h.jsx)(Sc,{}),(0,h.jsx)(TelemetryLegend,{})]})}),benchmarkRoute=j("/benchmarks")({head:()=>({meta:[{title:"PLE Status — Benchmarks"}]}),component:()=> (0,h.jsxs)(h.Fragment,{children:[(0,h.jsx)(Benchmarks,{}),(0,h.jsx)(TelemetryLegend,{})]})});var Ud=[Ic,gu,hd,ic,liveRoute,benchmarkRoute],'],
];
for (const [before, after] of wording) {
  if (bundle.split(before).length !== 2) throw new Error('Review status wording against the new Lovable export');
  bundle = bundle.replace(before, after);
}
const briefChanges = [
  ['context:Ws().nullish(),why:', 'context:Ws().nullish(),changes:_l(Ws()).optional(),why:'],
  ['["Context",t.context]].map', '["Context",t.context],...(t.changes?.length?[["Changes made",t.changes]]:[])].map'],
  ['"dd",{className:"min-w-0 break-words",children:t}', '"dd",{className:"min-w-0 break-words",children:Array.isArray(t)?(0,h.jsx)("ul",{role:"list",className:"space-y-3",children:t.map((item,i)=>{const split=item.indexOf(": ");return (0,h.jsxs)("li",{className:"flex gap-2",children:[(0,h.jsx)("span",{"aria-hidden":true,children:"\\u2022"}),(0,h.jsx)("div",{className:"min-w-0",children:split<0?item:[(0,h.jsx)("strong",{className:"block font-semibold",children:item.slice(0,split)},"label"),item.slice(split+2)]})]},i)})}):t}'],
];
for (const [before, after] of briefChanges) {
  if (bundle.split(before).length !== 2) throw new Error('Review Brief changes list against the new Lovable export');
  bundle = bundle.replace(before, after);
}
const cycleArms = [
  ['const n=Zu(e,t),r=n.number;("number"!=typeof r||!Number.isInteger(r)||r<1)',
    'const n=Zu(e,t),r=n.number;(n.id==="cross-domain-baseline"?r!==null:("number"!=typeof r||!Number.isInteger(r)||r<1))'],
  ['task:Ru(n.task,xu.map(([e])=>e),', 'task:Ru(n.task,[...xu,...crossDomainTasks,...mixedComparisonTasks,...Object.values(repeatPanels).flat(),...splitWorkflowRepeats,...expandedBaselineTasks].map(([e])=>e),'],
  ['qu(n.map(e=>e.number),"runCycles.cycles","cycle numbers")', 'qu(n.map(e=>`${e.number}:${e.panel??""}:${e.arm??e.variant??""}`),"runCycles.cycles","cycle comparisons")'],
  ['number:r,title:Iu(n.title,', 'number:r,arm:null==n.arm?null:Iu(n.arm,`${t}.arm`),variant:null==n.variant?null:Iu(n.variant,`${t}.variant`),panel:null==n.panel?null:Iu(n.panel,`${t}.panel`),title:Iu(n.title,'],
  ['function Qu(e){return[...e?.cycles??[]].sort((e,t)=>t.number-e.number)}var Ju=e=>`Cycle ${String(e.number).padStart(2,"0")}`',
    'function Qu(e){const cycles=[...e?.cycles??[]],key=c=>c.number??c.id,order=new Map(cycles.map((c,i)=>[key(c),i]));return cycles.sort((e,t)=>order.get(key(t))-order.get(key(e))||(e.panel??"").localeCompare(t.panel??"")||(e.arm??e.variant??"").localeCompare(t.arm??t.variant??""))}var Ju=e=>e.number===null?"Cross-Domain Baseline":e.panel==="m30-proof"?`Run ${e.number}`:e.panel==="freehand-pilot"?`Run ${e.number} · FreeHand pilot`:e.panel==="regv2-trial"?`Run ${e.number} · RegV2 trial`:e.panel==="clause-ledger-trial"?`Run ${e.number} · ClauseLedger trial`:e.panel==="clause-ledger-search"?`Run ${e.number} · ClauseLedger search`:e.variant?`Run ${e.number}${e.panel==="split-workflow"?"b":e.panel==="mechanical-repeats"?" · Mechanical":e.panel==="structural-units"?" · Structural":""} · ${e.variant==="baseline"?"Baseline":"Candidate"}`:`Cycle ${String(e.number).padStart(2,"0")}${e.arm?` · Arm ${e.arm}`:""}`'],
  ['return xu.map(([t,n])=>({key:t,name:n,entry:e.tasks.find(e=>e.task===t)??null}))',
    'return (e.number===null?crossDomainTasks:e.panel==="mixed"?mixedComparisonTasks:e.panel==="cross-family"?crossFamilyComparisonTasks:e.panel==="full-comparison"?[...xu.slice(0,3),crossDomainTasks[1],crossDomainTasks[0],crossDomainTasks[2]]:e.panel==="split-workflow"?(e.variant==="candidate"?splitWorkflowRepeats:splitWorkflowTasks):e.panel==="expanded-baseline"?expandedBaselineTasks:e.panel==="mv-spatial-audit"&&e.variant==="baseline"?repeatPanels[e.panel].slice(0,3):Object.hasOwn(repeatPanels,e.panel)?repeatPanels[e.panel]:e.arm||e.variant?xu.slice(0,3):xu).map(([t,n])=>({key:t,name:n,entry:e.tasks.find(e=>e.task===t)??null}))'],
  ['e.panel==="m30-proof"?`Run ${e.number}`', '["m30-proof","m301-proof","m31-proof","m32-proof"].includes(e.panel)?`Run ${e.number}`'],
  ['total:xu.length,frozen:', 'total:Ku(e).length,frozen:'],
  ['outputFrozenAt:Du(n.outputFrozenAt,`${t}.outputFrozenAt`),evaluation:r,score:i,interview:',
    'outputFrozenAt:Du(n.outputFrozenAt,`${t}.outputFrozenAt`),evaluation:r,score:i,draftScore:n.draftScore,interview:'],
  ['Math.round(100*e.score)/100+" out of 100"', '(e.draftScore==null?"":"A "+e.draftScore+" → A+B ")+e.score+" out of 100"'],
  ['function ud({cycle:e,latest:t,Anchor:n,titleOf:r,sourceLabel:a})', 'function ud({cycle:e,latest:t,Anchor:n,titleOf:r,sourceLabel:a,counterpart})'],
  ['const i=Xu(e),o=function(e){const t=Ku(e).map(e=>"measured"===e.entry?.evaluation?e.entry.score:null);if(t.some(e=>null===e))return null;',
    'const measuredOnly=e.panel==="mv-spatial-audit",balanced=["split-workflow","expanded-baseline","m30-proof","m301-proof","m31-proof","m32-proof"].includes(e.panel),paired=e.panel==="full-comparison",meanRows=paired?Ku(e).filter(row=>row.entry?.evaluation==="measured"&&counterpart?.tasks.some(other=>other.task===row.key&&other.evaluation==="measured")):Ku(e);const i=Xu(e),o=balanced||measuredOnly?taskBalancedMean(e.tasks):function(e){const t=meanRows.map(e=>"measured"===e.entry?.evaluation?e.entry.score:null);if(!t.length||t.some(e=>null===e))return null;'],
  ['Math.round(n/t.length*10)/10', 'Math.round(n/t.length*(e.arm||e.variant||e.number===null?10000:10))/(e.arm||e.variant||e.number===null?10000:10)'],
  ['children:"Cycle mean"', 'children:measuredOnly?"Measured-run mean":balanced?"Task-balanced mean":paired?"Matched-pair mean":e.number===null?"Cross-domain mean":e.panel==="freehand-pilot"?"Two-task mean":["regv2-trial","clause-ledger-trial","clause-ledger-search"].includes(e.panel)?"Twelve-run mean":e.panel==="mixed"||e.panel==="optional-tools"?"Six-run mean":Object.hasOwn(repeatPanels,e.panel)?"Three-run mean":e.variant?"Three-task mean":e.arm?"Arm mean":"Cycle mean"'],
  ['["needs all ",i.total," tasks measured, ",s(i.measured)," so far"]', 'balanced?["Needs a score for each task"]:paired?["No tasks scored in both groups"]:["needs all ",i.total," tasks measured, ",s(i.measured)," so far"]'],
  ['["all ",i.total," tasks measured"]', 'measuredOnly?[i.measured," of ",i.total," runs measured; unscored attempts excluded"]:balanced?[s(i.measured)," runs measured; each task weighted equally"]:paired?[meanRows.length," of ",i.total," tasks scored in both groups"]:["all ",i.total,Object.hasOwn(repeatPanels,e.panel)?" runs measured":" tasks measured"]'],
  ['cycle:l,latest:l.id===o.id,Anchor:', 'cycle:l,counterpart:i.find(c=>c.id!==l.id&&c.number===l.number&&c.panel==="full-comparison"),latest:l.id===o.id,Anchor:'],
  ['latest:l.id===o.id,Anchor:', 'latest:l.number===o.number,Anchor:'],
  ['One row per task in every cycle, always in the same order.', 'One row per task in each benchmark entry. Structural comparisons and the Cross-Domain Baseline use separate task panels.'],
  ['ku=["not-started","pending","frozen"]', 'ku=["not-started","pending","held","frozen"]'],
  ['pending:"Pending",frozen:"Frozen"}', 'pending:"Pending",held:"Held before export",frozen:"Frozen"}'],
  ['Nu=["not-started","pending","complete"]', 'Nu=["not-started","not-reported","pending","complete"]'],
  ['Pu={"not-started":"Not started",pending:', 'Pu={"not-started":"Not started","not-reported":"Not reported",pending:'],
];
for (const [before, after] of cycleArms) {
  if (bundle.split(before).length !== 2) throw new Error('Review benchmark arms against the new Lovable export');
  bundle = bundle.replace(before, after);
}
bundle = 'const crossDomainTasks=[["data-center-site-model","Civil — Data Center Site Model"],["mv-conveyance-study","Electrical — MV Conveyance Study"],["heat-rejection-life-cycle-cost","Mechanical — Heat Rejection Life-Cycle Cost"]];\n' + bundle;
bundle = `const mixedComparisonTasks=${JSON.stringify(mixedComparisonTasks)},crossFamilyComparisonTasks=${JSON.stringify(crossFamilyComparisonTasks)},repeatPanels=${JSON.stringify(repeatPanels)};\n` + bundle;
bundle = `const splitWorkflowTasks=${JSON.stringify(splitWorkflowTasks)},splitWorkflowRepeats=${JSON.stringify(splitWorkflowRepeats)},expandedBaselineTasks=${JSON.stringify(expandedBaselineTasks)};\n` + bundle;
const attemptLabel = /\b\w+\(\w+\.length,"real attempt"\)/g;
if ([...bundle.matchAll(attemptLabel)].length !== 1) throw new Error('Review attempt wording against the new Lovable export');
bundle = bundle.replace(attemptLabel, match => match.replace('"real attempt"', '"sealed attempt"'));
// Subscribe in the telemetry component only; changing the Fieldbook version remounts the route.
const telemetryInput = /,(\w+)=(\w+),(\w+)=\(0,\w+\.jsx\)\("h2",\{id:"telemetry-title"/g;
const reactImport = /\(0,(\w+)\.useState\)/;
const react = bundle.match(reactImport)?.[1];
if (!react || [...bundle.matchAll(telemetryInput)].length !== 1) throw new Error('Review live telemetry hook against the new Lovable export');
bundle = `import { telemetryStore, liveStatusMessage } from "./live-feed.mjs";\nimport { canonicalHostLabel, canonicalLane, laneCategory, laneContextLabel, formatLaneWallClock, isBlindCriticLane, telemetryPhases, telemetryModelLabel, telemetryThinkingLabel } from "./telemetry-schema.mjs";\n` + bundle.replace(
  telemetryInput, (match, name, published) => match.replace(
    `,${name}=${published},`,
    `,telemetrySample=(0,${react}.useSyncExternalStore)(telemetryStore.subscribe,telemetryStore.getSnapshot),${name}=telemetrySample.snapshot&&{...telemetrySample.snapshot,rows:telemetrySample.agentRows},clockSeconds=telemetrySample.clockSeconds,[compactTelemetry,setCompactTelemetry]=(0,${react}.useState)(()=>readLivePreference("compact")),`,
  ),
);
const telemetryTable = bundle.match(/\(0,\w+\.jsxs\)\("table",\{className:"w-full min-w-\[56rem\] border-collapse text-sm"[\s\S]*?"data-telemetry-totals":!0[\s\S]*?colSpan:2/);
if (!telemetryTable) throw new Error('Review live telemetry table against the new Lovable export');
const table = telemetryTable[0];
const phaseHeader = /\(0,\w+\.jsx\)\("th",\{scope:"col",\s*className:\w+,children:"Phase"\}\)/g;
const laneCell = /(\(0,\w+\.jsx\))\("th",\{scope:"row",className:"[^"]+",children:(\w+)\.lane\}\)/g;
const callsCell = /(\(0,\s*\w+\.jsx\))\("td",\{className:\w+,children:\(0,\s*\w+\.jsx\)\(\w+,\{value:(\w+)\.completed_calls\}\)\}\)/g;
const phaseCell = /(\(0,\s*\w+\.jsx\))\(\$t,\{tone:\w+\[(\w+)\.phase\],children:\w+\[\2\.phase\]\}\)/g;
const telemetryEmpty = /0===(\w+)\.rows\.length\?\(0,(\w+)\.jsx\)\("p",\{className:"mt-3 text-sm font-medium",children:"stale"===\w+\?"No live runs were reported at capture\.":"No live runs\."\}\)/g;
const telemetryBody = /(\(0,\w+\.jsx\))\("tbody",\{children:(\w+)\.rows(\.map\([\s\S]*?)\}\),(?=\(0,\w+\.jsx\)\("tfoot")/g;
if ([...table.matchAll(phaseHeader)].length !== 1 || [...table.matchAll(laneCell)].length !== 1 ||
    [...table.matchAll(callsCell)].length !== 1 || [...table.matchAll(phaseCell)].length !== 1 ||
    [...bundle.matchAll(telemetryEmpty)].length !== 1 || [...table.matchAll(telemetryBody)].length !== 1) {
  throw new Error('Review live telemetry column layout against the new Lovable export');
}
bundle = bundle.replace(telemetryEmpty, (empty, data, jsx) =>
  `${data}.rows.length>0?(0,${jsx}.jsxs)("label",{className:"live-runs-view-toggle",children:[(0,${jsx}.jsx)("input",{type:"checkbox",checked:compactTelemetry,onChange:event=>{const checked=event.currentTarget.checked;setCompactTelemetry(checked);writeLivePreference("compact",checked);},"aria-controls":"live-runs-table"}),"Compact view"]}):null,${data}.rows.length>0?(0,${jsx}.jsx)("p",{className:"mt-1 text-xs text-muted-foreground",children:"Wall clocks may be estimated between snapshots. Runner totals include finished lanes until the runner goes idle or the cycle changes. Costs are grouped by pricing basis and are not bills."}):null,${empty.replace('"No live runs."', 'telemetrySample.gradingRows.length?"No active agent runs.":"No live runs."')}`,
).replace(table, table
  .replace('className:"w-full min-w-[56rem] border-collapse text-sm"', 'id:"live-runs-table",role:"table",className:"live-runs-table"')
  .replace(phaseHeader, header => ['Mentor version', 'Category', 'Stage', 'Wall clock', 'Model', 'Thinking', 'Runner']
    .map(label => header.replace('children:"Phase"', `${label === 'Wall clock' ? 'title:"Stage / total lane elapsed time when both are available",' : ''}children:"${label}"`)).join(','))
  .replace(laneCell, (cell, jsx, row) => `${cell.replace(`children:${row}.lane`, `children:[canonicalLane(${row}.lane),${row}.replicate==null?"":" · Repeat "+${row}.replicate,${jsx}(LiveModelBadge,{row:${row},compact:compactTelemetry},"model"),${row}.host_label?${jsx}("span",{className:"block text-xs font-normal text-muted-foreground",children:"Host: "+canonicalHostLabel(${row}.host_label)},"host"):null,laneContextLabel(${row}.context_tier)?${jsx}("span",{className:"live-runs-context block text-xs font-normal text-muted-foreground",children:laneContextLabel(${row}.context_tier)},"context"):null,${jsx}(LiveResumeBadge,{row:${row}},"resume")]`)},${jsx}("td",{className:"whitespace-nowrap px-3 py-2 tabular-nums",children:${row}.mentor_version??(isBlindCriticLane(${row}.lane)?"Not applicable":"Unavailable")}),${jsx}("td",{className:"whitespace-nowrap px-3 py-2",children:laneCategory(${row}.lane)??"Uncategorized"})`)
  .replace(phaseCell, (_, jsx, row) => `${jsx}(TelemetryStagePill,{row:${row}})`)
  .replace(callsCell, (cell, jsx, row) => `${jsx}("td",{className:"whitespace-nowrap px-3 py-2 tabular-nums","data-paired-clock":${row}.wall_clock_sec!=null&&${row}.total_wall_clock_sec!=null?"":void 0,title:clockSeconds?"Estimated elapsed time between live snapshots":${row}.wall_clock_sec!=null&&${row}.total_wall_clock_sec!=null?"Stage / total lane elapsed time":"Elapsed time at capture",children:formatLaneWallClock(${row},clockSeconds)}),${jsx}("td",{children:telemetryModelLabel(${row}.model_name)}),${jsx}("td",{children:telemetryThinkingLabel(${row}.reasoning_effort)}),${jsx}("td",{children:${row}.runner_type??"Unavailable"}),${cell}`)
  .replace(telemetryBody, (_, jsx, data, mapRows) =>
    `${jsx}(LiveRunGroups,{rows:${data}.rows,usage:telemetrySample.usage,compact:compactTelemetry,renderRows:rows=>rows${mapRows}}),`)
  .replace(/colSpan:2$/, 'colSpan:8'));
const staticWallClock = /last_event_age_sec:(\w+)\((\w+)\.last_event_age_sec,`\$\{(\w+)\}\.last_event_age_sec`\)/g;
if ([...bundle.matchAll(staticWallClock)].length !== 1) throw new Error('Review static telemetry parser against the new Lovable export');
bundle = bundle.replace(staticWallClock, (field, parse, row, path) =>
  `${field},wall_clock_sec:${parse}(${row}.wall_clock_sec,\`\${${path}}.wall_clock_sec\`),total_wall_clock_sec:${parse}(${row}.total_wall_clock_sec,\`\${${path}}.total_wall_clock_sec\`),host_label:${row}.host_label,model_name:${row}.model_name,reasoning_effort:${row}.reasoning_effort,runner_type:${row}.runner_type,context_tier:${row}.context_tier,cycle:${row}.cycle,mentor_version:${row}.mentor_version,replicate:${row}.replicate,resumed_from_stage:${row}.resumed_from_stage,resumed_from_label:${row}.resumed_from_label`);
const costHooks = [
  [/(children:\w+\.runner_type\?\?"Unavailable"\}\),)(\(0,\s*\w+\.jsx\))\("td",\{className:(\w+),children:\(0,\s*\w+\.jsx\)\(\w+,\{value:(\w+)\.completed_calls\}\)\}\)/g,
    (match, prefix, jsx, classes, row) => match + `,${jsx}("td",{className:${classes},children:${jsx}(LiveCostDetails,{row:${row}})})`],
  [/(children:\["Calls",\(0,\w+\.jsx\)\("span",\{className:\w+,children:"completed"\}\)\]\}\)),(\(0,\w+\.jsxs\)\("th",\{scope:"col",className:[^,]+,\s*"text-right"\),children:\["Input tokens")/g,
    (match, calls, input) => `${calls},(0,h.jsx)("th",{scope:"col",className:"px-3 py-2 text-right text-xs",title:liveCostBasis,children:"Live cost"}),${input}`],
  [/(\(0,\w+\.jsx\))\("td",\{className:(\w+),children:\(0,\w+\.jsx\)\(\w+,\{value:(\w+)\.completed_calls\}\)\}\)(?=,\(0,\w+\.jsx\)\("td",\{className:\w+,children:\(0,\w+\.jsx\)\(\w+,\{value:\3\.cumulative_input_tokens)/g,
    (match, jsx, classes) => `${match},${jsx}("td",{className:${classes},children:${jsx}(LiveCostDetails,{rows:telemetrySample.agentRows})})`],
  [/(\(0,h\.jsx\)\("p",\{className:"rl-d-coverage",[\s\S]*?"Final log:[^"]+"\}\)),(\w+)\.summary\?/g,
    (match, coverage, details) => `${coverage},(0,h.jsxs)("p",{className:"rl-d-text",children:["Estimated API cost: ",formatTokenCost(${details}.inputTokens,${details}.outputTokens),". ",tokenCostBasis," ",(0,h.jsx)("a",{href:tokenPrice.source,children:"List prices"})]}),${details}.summary?`],
  [/\(0,h\.jsxs\)\("ul",\{className:"mt-2\.5 space-y-1 text-xs leading-snug text-muted-foreground",children:\[/g,
    match => `(0,h.jsx)(ActiveGrading,{rows:telemetrySample.gradingRows,clockSeconds}),${match.replace('className:"mt-2.5 ', 'className:"live-runs-detail-notes mt-2.5 ')}(0,h.jsxs)("li",{children:[liveCostBasis," ",(0,h.jsx)("a",{href:tokenPrice.source,className:"underline",children:"List prices"})]}),`],
];
for (const [pattern, replace] of costHooks) {
  if ([...bundle.matchAll(pattern)].length !== 1) throw new Error(`Review estimated cost hook against the Lovable export: ${pattern}`);
  bundle = bundle.replace(pattern, replace);
}
const liveInputCell = /(children:\(0,\w+\.jsx\)\(LiveCostDetails,\{(row|rows):([\w.]+)\}\)\}\),\(0,\w+\.jsx\)\("td",\{className:\w+,children:)\(0,(\w+)\.jsx\)\(\w+,\{value:\w+\.cumulative_input_tokens\}\)/g;
const liveInputHeader = /(children:\["Input tokens",\(0,\w+\.jsx\)\("span",\{className:\w+,children:)"cumulative"/g;
if ([...bundle.matchAll(liveInputCell)].length !== 2 || [...bundle.matchAll(liveInputHeader)].length !== 1) {
  throw new Error('Review live input tokens layout against the new Lovable export');
}
bundle = bundle
  .replace(liveInputCell, (_, prefix, prop, data, jsx) => `${prefix}(0,${jsx}.jsx)(LiveInputTokens,{${prop}:${data}})`)
  .replace(liveInputHeader, '$1"cached / total"');
bundle = 'import { formatTokenCost, liveCostBasis, tokenCostBasis, tokenPrice } from "./token-cost.mjs";\n' + bundle;
const runsLedger = '(0,h.jsx)(dd,{cycles:Ft,selectedId:n,Anchor:xd,titleOf:kd,sourceLabel:S})';
const runsModule = 'var pd=`The benchmark';
const runNav = /i\.length>1\?\(0,h\.jsx\)\("nav",\{className:"rl-nav",[\s\S]+?\):null,(?=\(0,h\.jsx\)\(ud,\{cycle:l)/g;
if ([runsLedger, runsModule].some(anchor => bundle.split(anchor).length !== 2) || [...bundle.matchAll(runNav)].length !== 1) {
  throw new Error('Review score trends placement against the Lovable export');
}
bundle = 'import { createScoreTrends, taskBalancedMean } from "./score-trends.mjs";\nimport { createActiveGrading, createLiveCostDetails, createLiveInputTokens, createLiveModelBadge, createLiveResumeBadge, createLiveRunGroups, readLivePreference, writeLivePreference } from "./live-run-groups.mjs";\nimport { createBenchmarks } from "./benchmarks.mjs";\nimport { createTelemetryLegend, createTelemetryStagePill } from "./telemetry-legend.mjs";\nimport { createRunPicker } from "./run-picker.mjs";\nimport { createCompletedRuns, validateCompletedRuns, validateCompletedRunsVerifiedAt } from "./completed-runs.mjs";\nlet datedCompletedRuns=[],runsVerifiedAt;\n' +
  bundle.replace(runNav, 'i.length>1?(0,h.jsx)(RunPicker,{entries:i,selected:l,latest:o,Anchor:n,labelOf:Ju}):null,')
    .replace(runsModule, `const CompletedRuns=createCompletedRuns(${react}),ScoreTrends=createScoreTrends(${react}),LiveRunGroups=createLiveRunGroups(${react}),LiveModelBadge=createLiveModelBadge(${react}),LiveResumeBadge=createLiveResumeBadge(${react}),LiveCostDetails=createLiveCostDetails(${react}),LiveInputTokens=createLiveInputTokens(${react}),Benchmarks=createBenchmarks(${react}),TelemetryStagePill=createTelemetryStagePill(${react}),TelemetryLegend=createTelemetryLegend(${react},TelemetryStagePill),ActiveGrading=createActiveGrading(${react},TelemetryStagePill),RunPicker=createRunPicker(${react});${runsModule}`)
    .replace(runsLedger, `(0,h.jsxs)(h.Fragment,{children:[(0,h.jsx)(CompletedRuns,{rows:datedCompletedRuns}),(0,h.jsx)(ScoreTrends,{cycles:Ft,Anchor:xd}),${runsLedger}]})`);
const completedRunHooks = [
  ['runCycles:wl().optional()', 'completedRuns:wl().optional().transform((rows,ctx)=>{try{return validateCompletedRuns(rows===undefined?[]:rows)}catch(error){ctx.addIssue({code:"custom",message:error.message});return xr}}),completedRunsVerifiedAt:wl().optional().transform((value,ctx)=>{if(value===undefined)return;try{return validateCompletedRunsVerifiedAt(value)}catch(error){ctx.addIssue({code:"custom",message:error.message});return xr}}),runCycles:wl().optional()'],
  ['Ft=e.runCycles,', 'Ft=e.runCycles,datedCompletedRuns=e.completedRuns,runsVerifiedAt=e.completedRunsVerifiedAt,'],
  ['children:["Last verified ",(0,h.jsx)("time",{dateTime:Ot.meta.verifiedAt,children:Jt(Ot.meta.verifiedAt)})," ·"," ",S]}),(0,h.jsx)("h1",{className:"mt-1 text-2xl font-semibold tracking-tight sm:text-4xl",children:"Runs & evidence"}',
    'children:["Last verified ",(0,h.jsx)("time",{dateTime:runsVerifiedAt??Ot.meta.verifiedAt,children:Jt(runsVerifiedAt??Ot.meta.verifiedAt)})," · ",runsVerifiedAt?"Dated completed runs":S]}),(0,h.jsx)("h1",{className:"mt-1 text-2xl font-semibold tracking-tight sm:text-4xl",children:"Runs & evidence"}'],
];
for (const [before, after] of completedRunHooks) {
  if (bundle.split(before).length !== 2) throw new Error('Review completed runs integration against the new Lovable export');
  bundle = bundle.replace(before, after);
}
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
  const pageAssets = page === 'index.html'
    ? `${meta}  <link rel="stylesheet" href="./score-trends.css">\n  <link rel="stylesheet" href="./benchmarks.css">\n  <link rel="stylesheet" href="./telemetry-legend.css">\n  <link rel="stylesheet" href="./run-picker.css">\n  <script type="module" src="./task-index.mjs"></script>\n`
    : '';
  const html = source.replace('</head>', `${pageAssets}  <link rel="stylesheet" href="./mobile.css">\n  </head>`)
    .replace(/\.\/(bundle\.js|theme\.css|live-runs\.css|mobile\.css|score-trends\.css|benchmarks\.css|telemetry-legend\.css|run-picker\.css|task-index\.mjs|favicon\.svg)/g, `./${prefix}$1`);
  writeFileSync(new URL(page, dist), html);
}
writeFileSync(new URL('state.json', dist), `${JSON.stringify(artifact, null, 2)}\n`);
writeFileSync(new URL('runs.json', dist), `${JSON.stringify({ version: 1, runs: [], runCycles: fieldbook.runCycles, completedRuns: fieldbook.completedRuns, completedRunsVerifiedAt: fieldbook.completedRunsVerifiedAt }, null, 2)}\n`);
writeFileSync(new URL('benchmarks.json', dist), `${JSON.stringify(benchmarks, null, 2)}\n`);
writeFileSync(new URL('fieldbook.json', dist), `${JSON.stringify(fieldbook, null, 2)}\n`);
