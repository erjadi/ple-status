import { auditIds, auditMilestones, candidatePlan, edges, inlineWorkflowMilestones, lanes, milestones, nextSteps, nodeReference, nodes, referenceQuery, roofEvidenceIds } from './workflow.mjs';
import { statuses, ttl, validateSnapshot } from './schema.mjs';
import { provenanceFor, provenanceLabels } from './provenance.mjs';
import { phaseCounts, phaseRegistry } from './phases.mjs';
import { executionBrief, phaseStanding, planCards } from './fieldbook.mjs';
import { mountRunView, refreshRunView } from './run-view.mjs';

const $ = id => document.getElementById(id);
const byId = new Map(nodes.map(node => [node[0], node]));
const milestoneById = new Map(milestones.map(milestone => [milestone[0], milestone]));
const labels = {
  ready: 'Ready to dispatch', queued: 'Queued', running: 'Underway', 'awaiting-approval': 'Awaiting approval',
  blocked: 'Blocked', complete: 'Complete', failed: 'Failed', 'not-started': 'Not started', planned: 'Planned', unverified: 'Unverified', stale: 'Stale', fictional: 'Fictional',
};
const executionLabels = { none: 'No active execution reported', chat: 'Chat activity only', 'detached-host': 'Detached host execution reported' };
const width = lanes.length * 250 + 40, height = 80 + (1 + Math.max(...nodes.map(([, , row]) => row))) * 87;
const cardWidth = 200, cardHeight = 78;
const viewport = $('viewport'), world = $('world');
const position = ([, col, row]) => [35 + col * 250, 66 + row * 87];
const svg = (name, attrs) => {
  const el = document.createElementNS('http://www.w3.org/2000/svg', name);
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
  return el;
};
function element(name, className, text) {
  const el = document.createElement(name);
  if (className) el.className = className;
  if (text) el.textContent = text;
  return el;
}

function renderProvenance(list, id) {
  const { reference, evidenceClass, identity, coverage, trace } = provenanceFor(id);
  list.replaceChildren();
  for (const [label, value] of [
    ['Public run reference', reference ? element('code', '', reference)
      : evidenceClass === 'not-applicable' ? 'Not applicable' : 'Unavailable'],
    ['Evidence class', provenanceLabels.evidenceClass[evidenceClass]],
    ['Run identity verification', provenanceLabels.identity[identity]],
    ['Trace coverage', provenanceLabels.coverage[coverage]],
    ['Trace verification', provenanceLabels.trace[trace]],
  ]) {
    const detail = element('dd');
    detail.append(value);
    list.append(element('dt', '', label), detail);
  }
}

function referenceControl(id) {
  const row = element('div', 'node-reference');
  const value = element('code', '', nodeReference(id));
  const copy = element('button', '', 'Copy reference');
  const feedback = element('span', 'hint');
  copy.type = 'button';
  copy.dataset.copyNode = id;
  copy.setAttribute('aria-label', `Copy reference ${value.textContent}`);
  copy.onclick = async () => {
    const announcement = $('copy-feedback');
    announcement.textContent = '';
    try {
      await navigator.clipboard.writeText(value.textContent);
      feedback.textContent = 'Copied.';
      announcement.textContent = `Copied ${value.textContent}.`;
    } catch {
      const range = document.createRange();
      range.selectNodeContents(value);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      feedback.textContent = 'Copy unavailable. Select and copy the reference manually.';
      announcement.textContent = `${value.textContent}. ${feedback.textContent}`;
    }
  };
  row.append(value, copy, feedback);
  return row;
}

let snapshot, lastStatus, selected = 'candidate', renderedLinks, view = matchMedia('(max-width: 700px)').matches ? 'list' : 'graph';
let zoom = 1, x = 0, y = 0, drag, initialized = false;
const buttons = new Map(), listButtons = new Map(), paths = [];
const displayTime = value => value ? value.replace('T', ' ').replace('Z', ' UTC') : 'Not available';
const fictional = id => id === 'demo' || id === 'fictional';
const recordFor = id => snapshot?.statuses[id];
const kindFor = id => {
  if (fictional(id)) return 'fictional';
  const record = recordFor(id);
  if (!record) return 'unverified';
  return Date.now() - Date.parse(record.verifiedAt) >= ttl ? 'stale' : record.status;
};
const auditLinks = auditIds.map(id => {
  const link = element('a', '', byId.get(id)[3]);
  link.href = `#runs/${id}`;
  $('audit-links').append(link);
  return [id, link];
});
const steps = new Map([
  ['roof-review', 'Roof evidence review'],
  ['seismic-review', 'Seismic diagnosis loop'],
  ['mentor-delivery', 'Mentor loop / Fictional test'],
  ['harness-validation', 'Harness loop / Matched fresh validation'],
  ['transfer', 'Alternative transfer'],
]);
const delivery = 'seismic-drawing-delivery';
const roofNodes = new Set(['roof', ...roofEvidenceIds]);
const seismicNodes = new Set(['seismic', 'replay', ...auditIds]);
const branchPlans = [['Roof', 'roof', 'roof-review'], ['Seismic', 'seismic', 'seismic-review']];
for (const [name, id, context] of branchPlans) {
  const plan = element('article', 'loop-card');
  const list = element('ol', 'loop-steps');
  for (const [index, [label, explanation]] of candidatePlan.entries()) {
    const item = element('li', index === 3 || index === 4 ? 'gate' : '');
    item.append(element('strong', '', label), element('p', 'hint', explanation));
    list.append(item);
  }
  const branchLink = element('a', 'level-link', `Inspect ${name.toLowerCase()} evidence`);
  branchLink.href = runHref(id, context);
  plan.append(element('h4', '', `${name} · Planned`), list, branchLink);
  $('branch-plan-grid').append(plan);

}
const roofLinks = roofEvidenceIds.map(id => {
  const link = element('a', '', byId.get(id)[3]);
  link.href = `#runs/${id}/roof-review`;
  $('roof-evidence-links').append(link);
  return [id, link];
});
function runHref(id, context = source) {
  if (roofNodes.has(id)) return `#runs/${id}/roof-review`;
  if (id === delivery) return `#runs/${id}/${context || 'mentor-delivery'}`;
  if (seismicNodes.has(id) && context === 'seismic-review') return `#runs/${id}/seismic-review`;
  if (id === 'candidate' && ['roof-review', 'seismic-review'].includes(context)) return `#runs/candidate/${context}`;
  return `#runs/${id}`;
}
let level, step, source;
function route(focus = false) {
  const [section, id, from] = location.hash.slice(1).split('/');
  level = ['vision', 'loops', 'runs', 'scores'].includes(section) ? section : 'vision';
  selected = level === 'runs' && byId.has(id) ? id : 'candidate';
  const milestoneTarget = level === 'runs' && inlineMilestones.get(from)?.parent === selected ? inlineMilestones.get(from) : null;
  step = level === 'loops' && steps.has(id) ? id : null;
  source = roofNodes.has(selected) ? 'roof-review'
    : (selected === 'candidate' && ['roof-review', 'seismic-review'].includes(from)) ? from
    : selected === delivery && steps.has(from) && from !== 'roof-review' ? from
    : seismicNodes.has(selected) && (selected !== delivery || from === 'seismic-review') ? 'seismic-review'
    : 'mentor-delivery';
  for (const nav of document.querySelectorAll('[data-level]')) {
    const active = nav.dataset.level === level;
    document.getElementById(nav.dataset.level).hidden = !active;
    if (active) nav.setAttribute('aria-current', 'page');
    else nav.removeAttribute('aria-current');
  }
  for (const article of document.querySelectorAll('[data-step]')) article.hidden = article.dataset.step !== step;
  const trail = [['Vision', '#vision']];
  if (level === 'loops' || level === 'runs') trail.push(['Loops', '#loops']);
  if (level === 'scores') {
    trail.push(['Runs & scores', null]);
    void refreshRunView();
  }
  if (step) trail.push([steps.get(step), null]);
  if (level === 'runs') {
    if (selected === delivery || ['roof-review', 'seismic-review'].includes(source)) trail.push([steps.get(source), `#loops/${source}`]);
    trail.push(['Runs & audits', id && byId.has(id) ? '#runs' : null]);
    if (roofEvidenceIds.includes(selected)) trail.push(['Roof branch', '#runs/roof/roof-review']);
    if (selected !== 'seismic' && seismicNodes.has(selected) && source === 'seismic-review') trail.push(['Seismic branch', '#runs/seismic/seismic-review']);
    if (id && byId.has(id)) trail.push([byId.get(selected)[3], null]);
  }
  $('trail').replaceChildren(...trail.map(([title, href], i) => {
    const part = element('span', 'trail-part');
    const item = element(href && i < trail.length - 1 ? 'a' : 'span', '', title);
    if (item.tagName === 'A') item.href = href;
    else item.setAttribute('aria-current', 'location');
    part.append(item);
    return part;
  }));
  $('delivery-back').href = `#loops/${source}`;
  $('delivery-back').textContent = `← Back to ${steps.get(source)}`;
  render();
  if ((focus || milestoneTarget) && section === level) {
    const heading = milestoneTarget?.section.querySelector('h3, h5') ?? (step ? $(`${step}-title`) : level === 'runs' && id && byId.has(id)
      ? (selected === 'roof' ? $('roof-branch-title') : roofEvidenceIds.includes(selected) ? $('roof-evidence-title')
        : selected === 'seismic' ? $('seismic-branch-title') : auditIds.includes(selected) ? $('audit-heading') : $('detail-title'))
      : $(`${level}-title`));
    heading.focus();
  }
}
function selectNode(id) {
  const hash = runHref(id);
  if (location.hash !== hash) history.pushState(null, '', hash);
  route();
}

function inspectNode(id) {
  selectNode(id);
  $('detail-title').focus();
}

function badge(kind, text = labels[kind]) {
  return element('span', `badge ${kind}`, text);
}
function phaseSummary(id, compact = false) {
  const summary = element('span', 'phase-summary');
  for (const [state, count] of phaseCounts(Object.values(phaseRegistry[id]))) {
    const text = `${count} ${labels[state].toLowerCase()}`;
    const chip = badge(state, compact ? String(count) : text);
    if (compact) {
      chip.append(element('span', 'sr-only', ` ${labels[state].toLowerCase()}`));
      chip.title = text;
    }
    summary.append(chip);
  }
  return summary;
}

function renderPhases(id) {
  const phases = Object.hasOwn(phaseRegistry, id) ? phaseRegistry[id] : null;
  $('detail-phases').hidden = !phases;
  if (!phases) return;
  $('phase-summary').replaceChildren(phaseSummary(id));
  $('phase-gate').textContent = id === 'evaluator'
    ? 'Blind synthetic gate: closed. Both controlled offline failures are recorded separately, and the offline track is closed without retry. Documentation review did not verify a supported live isolation route. Live mentor isolation remains blocked; no active runtime work or authorization is reported.'
    : '';
  $('phase-rows').replaceChildren(...Object.entries(phases).map(([phaseId, [title, scope, state, verifiedAt]]) => {
    const row = element('details', 'phase-row');
    row.id = phaseId;
    const heading = element('summary');
    heading.append(element('strong', '', title), badge(state));
    const explanation = element('p', '', scope);
    const verification = element('p', 'hint', verifiedAt ? `Verified: ${displayTime(verifiedAt)}` : 'Verification time not published.');
    row.append(heading, explanation, verification);
    return row;
  }));
}
function createButton(node, graph) {
  const [id, , , title] = node;
  const button = element('button', graph ? 'node' : 'list-node');
  button.type = 'button';
  button.dataset.node = id;
  if (graph) {
    const [left, top] = position(node);
    Object.assign(button.style, { left: `${left}px`, top: `${top}px`, width: `${cardWidth}px`, height: `${cardHeight}px` });
  }
  button.append(element('strong', '', title));
  const indicators = element('span', 'node-indicators');
  const parentBadge = badge(kindFor(id));
  parentBadge.dataset.parentStatus = '';
  indicators.append(parentBadge);
  if (Object.hasOwn(phaseRegistry, id)) indicators.append(phaseSummary(id, graph));
  button.append(indicators);
  button.addEventListener('click', () => inspectNode(id));
  return button;
}

const diagram = $('edges');
diagram.setAttribute('viewBox', `0 0 ${width} ${height}`);
const defs = svg('defs', {});
for (const name of ['arrow', 'arrow-selected']) {
  const marker = svg('marker', { id: name, viewBox: '0 0 8 8', refX: 7, refY: 4, markerWidth: 7, markerHeight: 7, orient: 'auto' });
  marker.append(svg('path', { d: 'M0 0 L8 4 L0 8 Z' }));
  defs.append(marker);
}
diagram.append(defs);
Object.assign(world.style, { width: `${width}px`, height: `${height}px` });
lanes.forEach((lane, i) => {
  diagram.append(svg('rect', { class: 'lane-bg', x: 22 + i * 250, y: 48, width: 226, height: height - 61, rx: 12 }));
  const label = element('div', 'lane', `${String(i + 1).padStart(2, '0')} / ${lane}`);
  label.style.left = `${35 + i * 250}px`;
  world.append(label);
});
for (const node of nodes) {
  const [id] = node;
  const graph = createButton(node, true), list = createButton(node, false);
  buttons.set(id, graph);
  listButtons.set(id, list);
  world.append(graph);
  $('list').append(list);
}
for (const edge of edges) {
  const [from, to, , kind] = edge;
  const [ax, ay] = position(byId.get(from)), [bx, by] = position(byId.get(to));
  const sy = ay + cardHeight / 2, ty = by + cardHeight / 2;
  let d;
  if (from === 'next') {
    d = `M${ax + cardWidth} ${sy} H${width - 30} V37 H${bx + cardWidth / 2} V${by - 4}`;
  } else if (ax === bx) {
    const side = ax + cardWidth + (from === 'run' && to === 'tracking' ? 34 : 24);
    d = `M${ax + cardWidth} ${sy} H${side} V${ty} H${bx + cardWidth + 4}`;
  } else {
    const sx = ax + cardWidth, tx = bx - 4, span = Math.max(20, (tx - sx) * .43);
    d = `M${sx} ${sy} C${sx + span} ${sy} ${tx - span} ${ty} ${tx} ${ty}`;
  }
  const path = svg('path', { d, class: kind === 'feedback' ? 'edge feedback' : 'edge' });
  diagram.append(path);
  paths.push([from, to, path]);
}

for (const kind of Object.keys(labels)) $('legend').append(badge(kind));
for (const kind of [...statuses, 'stale', 'fictional']) {
  const option = element('option', '', labels[kind]);
  option.value = kind;
  $('filter').append(option);
}
const statusWithTime = id => `${labels[kindFor(id)]} · ${displayTime(recordFor(id)?.verifiedAt)}`;
const inlineMilestones = new Map(inlineWorkflowMilestones.map(([id, parent, title, gate]) => {
  const section = element('section', 'context-step');
  const heading = element(parent === 'evaluator' || parent === 'requirements' ? 'h3' : 'h5', '', title);
  heading.id = `${id}-title`;
  heading.tabIndex = -1;
  section.setAttribute('aria-labelledby', heading.id);
  const status = element('p');
  const roof = parent === 'roof-register';
  const link = element('a', '', parent === 'requirements' ? 'Candidate decision →' : roof ? 'Planned roof candidate gates →' : 'Planned candidate gates →');
  link.href = parent === 'requirements' ? '#runs/candidate' : roof ? '#loops/roof-review' : '#loops';
  section.append(heading, referenceControl(id), status, element('p', '', gate));
  const review = id === 'evaluator-surrogate-isolation' ? element('p') : null;
  if (review) section.append(review);
  section.append(link);
  $(`${parent === 'candidate' ? 'candidate-prep' : parent}-milestones`).append(section);
  return [id, { parent, status, section, review }];
}));
const deliveryFictional = 'seismic-drawing-delivery-fictional';
const deliveryReal = 'seismic-drawing-delivery-real';
const gates = {
  partial: 'Review the diagnostic evidence before proposing a fresh run.',
  admission: 'Record a separate admission decision before a fresh run.',
  run: 'Freeze the artifact before independent scoring.',
  tracking: 'Verify execution separately; tracking does not admit a run.',
  synthetic: 'Review fictional evidence before any separate fresh-task authorization.',
};
function renderAudit() {
  const detail = $('audit-detail');
  const audit = auditIds.includes(selected) ? selected : null;
  const roofTopic = roofEvidenceIds.includes(selected);
  const showSeismic = seismicNodes.has(selected) || selected === 'candidate' && source !== 'roof-review';
  $('roof-branch').hidden = !roofNodes.has(selected);
  $('roof-evidence-detail').hidden = !roofTopic;
  $('roof-register-milestones').hidden = selected !== 'roof-register';
  $('candidate-prep').hidden = selected !== 'candidate';
  $('evaluator-milestones').hidden = selected !== 'evaluator';
  $('requirements-milestones').hidden = selected !== 'requirements';
  for (const [id, { parent, status, review }] of inlineMilestones) {
    if (selected !== parent) continue;
    const milestone = recordFor(id);
    status.replaceChildren(milestone ? badge(kindFor(id)) : 'No verified report.');
    if (milestone) status.append(` · ${displayTime(milestone.verifiedAt)} · ${kindFor(id) === 'stale' ? 'Last reported: ' : ''}${executionLabels[milestone.execution]}`);
    if (review) {
      const verifiedAt = '2026-12-10T13:42:14Z';
      const stale = Date.now() - Date.parse(verifiedAt) >= ttl;
      review.replaceChildren('Independent read-only evidence review: ', badge(stale ? 'stale' : 'running'),
        ` · ${stale ? 'Last reported underway at ' : 'Verified at '}${displayTime(verifiedAt)}`);
    }
  }
  if (roofTopic) {
    $('roof-evidence-title').textContent = byId.get(selected)[3];
    $('roof-evidence-context').textContent = byId.get(selected)[4];
    $('roof-evidence-gate').textContent = nextSteps[selected];
  }
  for (const [id, link] of roofLinks) {
    if (id === selected) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
  $('seismic-branch').hidden = !seismicNodes.has(selected);
  $('audit-links').hidden = !showSeismic;
  $('audit-summary').hidden = !showSeismic;
  for (const [id, link] of auditLinks) {
    link.href = runHref(id, source);
    if (id === audit) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
  $('audit-summary').textContent = snapshot
    ? `${auditIds.filter(id => recordFor(id)?.status === 'complete').length} of ${auditIds.length} diagnoses last reported complete. See each workstream for verification time.`
    : 'Diagnosis status is unavailable until a valid snapshot loads.';
  detail.hidden = !audit;
  $('delivery-history').hidden = audit !== delivery;
  if (!audit) { detail.replaceChildren(); return; }
  const active = detail.contains(document.activeElement) ? document.activeElement : null;
  const heading = element('h3', '', byId.get(audit)[3]);
  heading.id = 'audit-heading';
  heading.tabIndex = -1;
  const stages = element('ol', 'audit-stages');
  const controls = new Map([...detail.querySelectorAll('[data-copy-node]')]
    .map(button => [button.dataset.copyNode, button.closest('.node-reference')]));
  const disclosures = new Map([...detail.querySelectorAll('[data-provenance-node]')]
    .map(disclosure => [disclosure.dataset.provenanceNode, disclosure]));
  const stageItems = [
    ['Diagnosis', 'No verified diagnosis report.', 'Read-only audit.', audit],
    ...auditMilestones.filter(([, parent]) => parent === audit).map(([id, , title, gate]) => {
      const status = id === deliveryFictional
        ? 'Per cleared summary; verification time not published.'
        : id.endsWith('-real') ? (audit === delivery ? 'Not started in the cleared delivery example.' : 'No verified real-task validation.') : 'No verified status.';
      return [title, status, gate, id];
    }),
  ];
  for (const [title, status, explanation, id] of stageItems) {
    const item = element('li');
    const report = recordFor(id);
    const state = element('p', 'milestone-state');
    if (report || id === deliveryFictional) state.append(badge(report ? kindFor(id) : 'complete'), ' · ');
    state.append(report ? displayTime(report.verifiedAt) : status);
    item.append(element('strong', '', title), state, element('p', 'hint', explanation), controls.get(id) ?? referenceControl(id));
    if (id !== audit) {
      let disclosure = disclosures.get(id);
      if (!disclosure) {
        disclosure = element('details', 'milestone-provenance');
        disclosure.dataset.provenanceNode = id;
        const fields = element('dl', 'details provenance-fields');
        renderProvenance(fields, id);
        disclosure.append(element('summary', '', 'Evidence provenance'), fields);
      }
      item.append(disclosure);
    }
    stages.append(item);
  }
  const facts = element('dl', 'audit-facts');
  for (const [label, text] of [
    ['Intervention', 'Not publicly verified.'], ['Control', 'Not publicly verified.'],
    ['Result', audit === 'seismic-drawing-delivery'
      ? 'A fictional delivery regression check was completed. No actual-task improvement is verified.'
      : 'No cleared validation result.'],
    ['Next decision', 'Unverified. A real-task check requires separate admission; keep, revise, or revert only after independent comparison.'],
  ]) facts.append(element('dt', '', label), element('dd', '', text));
  detail.replaceChildren(heading, stages, facts);
  if (active?.id === 'audit-heading') heading.focus({ preventScroll: true });
  else if (active?.dataset.copyNode) detail.querySelector(`[data-copy-node="${active.dataset.copyNode}"]`)?.focus({ preventScroll: true });
  else if (active?.tagName === 'SUMMARY' && detail.contains(active)) active.focus({ preventScroll: true });
}
function renderDeliveryEvidence() {
  const fictionalReport = recordFor(deliveryFictional);
  const real = recordFor(deliveryReal);
  const toy = fictionalReport ? `Fictional regression: ${statusWithTime(deliveryFictional)}.`
    : 'Fictional delivery regression completed per cleared summary; verification time not published.';
  $('delivery-evidence').textContent = `${toy} ${real
    ? `Real-task validation: ${statusWithTime(deliveryReal)}. No public comparative outcome is confirmed.`
    : 'Matched fresh validation has not started; the fictional check is not an actual-task result.'}`;
}

const fieldButtons = new Map();
let fieldSelected = 'candidate';
for (const card of planCards) {
  const button = element('button', `field-card field-node field-${card.lane}`);
  button.type = 'button';
  button.dataset.fieldNode = card.id;
  button.append(element('span', 'eyebrow', card.lane === 'branch' ? 'Task branch' : card.lane === 'gate' ? 'Both tasks' : 'Shared prerequisite'),
    element('strong', '', card.title), badge('unverified'));
  button.onclick = () => {
    fieldSelected = card.id;
    renderFieldbook();
    $('field-inspect-title').focus();
  };
  fieldButtons.set(card.id, button);
  $('field-map').append(button);
}
const cardStatus = card => card.phase ? phaseStanding(phaseRegistry, card.id, card.phase) : null;
const fieldActivePhases = () => planCards.filter(card => card.lane === 'branch')
  .map(card => [card, cardStatus(card)]).filter(([, phase]) => phase?.kind === 'running');
function renderFieldbook() {
  $('field-execution').textContent = executionBrief(snapshot);
  const current = Object.entries(snapshot?.statuses ?? {}).filter(([id, record]) => !fictional(id) && record.status === 'running' && kindFor(id) === 'running');
  const activity = current.map(([id, record]) => {
    const milestone = milestoneById.get(id);
    const parent = milestone?.[1] ?? id;
    const item = element('li');
    const link = element('a', '', milestone?.[2] ?? byId.get(parent)[3]);
    link.href = inlineMilestones.has(id) ? `#runs/${parent}/${id}` : runHref(parent);
    item.append(badge('running'), ' ', link, ` · ${executionLabels[record.execution]}`);
    return item;
  });
  for (const card of planCards.filter(card => card.lane === 'branch')) {
    const phase = cardStatus(card);
    const box = $(`field-${card.id}`);
    box.replaceChildren(badge(phase?.kind ?? 'unverified'), element('p', '', phase?.scope ?? 'No separate exploratory attempt report.'));
    if (phase?.verifiedAt) box.append(element('p', 'hint', `Last verified: ${displayTime(phase.verifiedAt)}`));
    if (phase?.kind === 'running') {
      const item = element('li');
      const link = element('a', '', phase.title);
      link.href = card.href;
      item.append(badge('running'), ' ', link, ' · Exploratory, not sealed evaluation');
      activity.push(item);
    }
  }
  if (!activity.length) activity.push(element('li', '', snapshot ? 'No fresh underway reports.' : 'No valid workflow snapshot loaded.'));
  const nowList = $('field-now');
  const gatesList = $('field-gates');
  const focused = document.activeElement?.closest('#field-now a, #field-gates a');
  const focusList = focused?.closest('ul');
  nowList.replaceChildren(...activity);
  gatesList.replaceChildren(...planCards.filter(card => card.lane === 'shared').map(card => {
    const item = element('li');
    const link = element('a', '', card.title);
    link.href = card.href;
    item.append(badge(kindFor(card.id)), ' ', link);
    if (kindFor(card.id) === 'blocked') item.append(element('p', 'hint', card.detail));
    return item;
  }));
  if (focusList) [...focusList.querySelectorAll('a')].find(link => link.href === focused.href)?.focus({ preventScroll: true });

  for (const card of planCards) {
    const button = fieldButtons.get(card.id);
    const kind = cardStatus(card)?.kind ?? kindFor(card.id);
    button.lastElementChild.className = `badge ${kind}`;
    button.lastElementChild.textContent = labels[kind];
    button.setAttribute('aria-pressed', String(card.id === fieldSelected));
  }
  const card = planCards.find(card => card.id === fieldSelected);
  const activePaths = card.lane === 'gate' ? planCards.map(({ id }) => id)
    : card.lane === 'branch' ? [card.id, ...planCards.filter(step => step.lane !== 'branch').map(({ id }) => id)]
    : [card.id, 'candidate'];
  for (const path of $('field-map').querySelectorAll('[data-path]')) path.classList.toggle('field-path-active', activePaths.includes(path.dataset.path));
  const phase = cardStatus(card);
  const stamp = phase?.verifiedAt ?? recordFor(card.id)?.verifiedAt;
  $('field-inspect-title').textContent = card.title;
  $('field-inspect-status').replaceChildren(badge(phase?.kind ?? kindFor(card.id)), ` · ${stamp ? displayTime(stamp) : 'No verification time published'}`);
  $('field-inspect-detail').textContent = phase ? `${card.detail} ${phase.scope}` : card.detail;
  $('field-inspect-link').href = card.href;
}
function renderActivity() {
  const reports = Object.entries(snapshot?.statuses ?? {}).filter(([id, record]) => !fictional(id) && record.status === 'running');
  const current = reports.filter(([id]) => kindFor(id) === 'running').sort((a, b) => b[1].verifiedAt.localeCompare(a[1].verifiedAt));
  const phases = fieldActivePhases();
  $('activity-empty').hidden = current.length + phases.length > 0;
  $('activity-empty').textContent = snapshot ? 'No fresh running reports in the published snapshot.' : 'No valid status snapshot is available.';
  const stale = reports.length - current.length;
  $('activity-stale').textContent = stale ? `${stale} earlier running ${stale === 1 ? 'report is' : 'reports are'} stale and not counted as current activity.` : '';
  const links = [...$('activity-list').querySelectorAll('a')];
  const active = links.includes(document.activeElement) ? document.activeElement.getAttribute('href') : null;
  const items = current.map(([id, record]) => {
    const milestone = milestoneById.get(id);
    const parent = milestone?.[1] ?? id;
    const item = element('li');
    const title = element('a', '', milestone ? `${byId.get(parent)[3]} / ${milestone[2]}` : byId.get(id)[3]);
    const context = id === deliveryFictional ? '/mentor-delivery' : parent === delivery ? '/harness-validation' : '';
    title.href = roofNodes.has(parent) ? runHref(parent) : `#runs/${parent}${context}`;
    const details = element('dl');
    for (const [label, description] of [
      ['Execution', executionLabels[record.execution]], ['Last verified', displayTime(record.verifiedAt)],
      ['Advance mode', 'Unverified — one-shot, manually advanced, or auto-looping not confirmed for this report.'],
      ['Next trigger / gate', milestone?.[3] ?? gates[id] ?? 'No trigger or gate verified for this report.'],
    ]) details.append(element('dt', '', label), element('dd', '', description));
    const heading = element('div', 'activity-heading');
    heading.append(title, badge('running'));
    item.append(heading, details);
    return item;
  });
  for (const [card, phase] of phases) {
    const item = element('li');
    const title = element('a', '', phase.title);
    title.href = card.href;
    const heading = element('div', 'activity-heading');
    heading.append(title, badge('running'));
    item.append(heading, element('p', 'hint', phase.scope), element('p', 'hint', `Last verified: ${displayTime(phase.verifiedAt)}`));
    items.push(item);
  }
  $('activity-list').replaceChildren(...items);
  if (active) [...$('activity-list').querySelectorAll('a')].find(link => link.getAttribute('href') === active)?.focus({ preventScroll: true });
}
let renderedReference, renderedMilestoneMatches;
function render() {
  const query = referenceQuery($('search').value), filter = $('filter').value;
  const matchingMilestones = query ? milestones.filter(([id, , title]) =>
    (!filter || filter === kindFor(id)) && `${id} ${title}`.toLowerCase().includes(query)) : [];
  const milestoneParents = new Set(matchingMilestones.map(([, parent]) => parent));
  const visible = new Set();
  const counts = new Map();
  const inputs = edges.filter(([, to]) => to === selected);
  const outputs = edges.filter(([from]) => from === selected);
  const neighbors = new Set([...inputs.map(([from]) => from), ...outputs.map(([, to]) => to)]);
  for (const [id, , , title, desc, type] of nodes) {
    const kind = kindFor(id);
    counts.set(kind, (counts.get(kind) ?? 0) + 1);
    const match = milestoneParents.has(id) || (!filter || filter === kind) && `${id} ${title} ${desc} ${type}`.toLowerCase().includes(query);
    if (match) visible.add(id);
    for (const button of [buttons.get(id), listButtons.get(id)]) {
      button.hidden = !match;
      button.setAttribute('aria-pressed', String(id === selected));
      button.classList.toggle('neighbor', neighbors.has(id));
      const chip = button.querySelector('[data-parent-status]');
      chip.className = `badge ${kind}`;
      chip.textContent = labels[kind];
    }
  }
  for (const [id] of milestones) {
    if (!recordFor(id)) continue;
    const kind = kindFor(id);
    counts.set(kind, (counts.get(kind) ?? 0) + 1);
  }
  $('totals').replaceChildren(...['running', 'blocked', 'complete', 'planned', 'stale', 'unverified'].map(kind => {
    const card = element('div', `stat ${kind}`);
    card.append(element('strong', '', String(counts.get(kind) ?? 0)), badge(kind));
    return card;
  }));
  for (const [from, to, path] of paths) {
    const active = from === selected || to === selected;
    path.style.display = visible.has(from) && visible.has(to) ? '' : 'none';
    path.classList.toggle('active', active);
    path.setAttribute('marker-end', `url(#${active ? 'arrow-selected' : 'arrow'})`);
  }
  const milestoneLinks = $('milestone-matches');
  const milestoneKey = `${source}/${matchingMilestones.map(([id]) => id).join(',')}`;
  if (renderedMilestoneMatches !== milestoneKey) {
    milestoneLinks.replaceChildren(...matchingMilestones.map(([id, parent, title]) => {
      const link = element('a', '', `${nodeReference(id)} · ${title}`);
      link.href = runHref(parent);
      link.onclick = event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        selectNode(parent);
        const detail = inlineMilestones.get(id)?.section ?? $('audit-detail');
        detail.querySelector(`[data-copy-node="${id}"]`).focus();
      };
      return link;
    }));
    renderedMilestoneMatches = milestoneKey;
  }
  milestoneLinks.hidden = !matchingMilestones.length;
  $('match').textContent = `${visible.size} of ${nodes.length} nodes${matchingMilestones.length ? ` · ${matchingMilestones.length} matching milestones` : ''}`;
  $('empty').hidden = visible.size > 0;
  const [, col, , title, desc, type] = byId.get(selected);
  $('detail-title').textContent = title;
  if (renderedReference !== selected) {
    $('detail-reference').replaceChildren(referenceControl(selected));
    renderProvenance($('detail-provenance-fields'), selected);
    renderPhases(selected);
    renderedReference = selected;
  }
  $('detail-class').textContent = type;
  $('detail-context').textContent = desc;
  $('detail-stage').textContent = `Stage: ${lanes[col]}`;
  $('detail-next').textContent = nextSteps[selected];
  const branchContext = roofNodes.has(selected) ? 'roof-review' : seismicNodes.has(selected) ? 'seismic-review'
    : ['roof-review', 'seismic-review'].includes(source) ? source : null;
  const branchLink = $('detail-branch-plan');
  const branchGate = $('detail-branch-gate');
  const showGates = Boolean(branchContext || selected === 'candidate');
  branchGate.hidden = branchLink.hidden = !showGates;
  if (showGates) {
    branchGate.textContent = 'Verify inputs → freeze candidate and unchanged control → independent synthetic checks → separately authorized partial PLE, or document why skipped → independent review and separate full-run authorization → keep, revise, or revert.';
    branchLink.href = branchContext ? `#loops/${branchContext}` : '#loops';
    branchLink.textContent = branchContext ? `Open the ${branchContext === 'roof-review' ? 'roof' : 'seismic'} plan` : 'Open both branch plans';
  }
  const context = roofNodes.has(selected) ? [runHref(selected), 'Roof branch and evidence']
    : selected === 'seismic' ? [runHref(selected, 'seismic-review'), 'Seismic branch and audits']
    : selected === delivery ? [runHref(delivery), 'Delivery audit and iteration']
    : auditIds.includes(selected) ? [runHref(selected), 'Audit workstream']
    : ['roof-review', 'seismic-review'].includes(source) ? [`#loops/${source}`, `Back to ${steps.get(source)}`]
    : col <= 2 ? ['#loops/mentor-delivery', 'Related: mentor diagnosis and testing loop']
    : ['#loops/harness-validation', 'Related: harness validation loop'];
  const detailLoop = $('detail-loop');
  detailLoop.hidden = fictional(selected);
  detailLoop.href = context[0];
  detailLoop.textContent = context[1];
  $('detail-return').disabled = !visible.has(selected);
  $('detail-badge').replaceChildren(badge(kindFor(selected)));
  const record = recordFor(selected);
  $('detail-status').textContent = fictional(selected)
    ? (record ? `Fictional check: ${labels[record.status]}` : 'No research status')
    : record ? `${kindFor(selected) === 'stale' ? 'Last report (stale): ' : ''}${labels[record.status]} • ${executionLabels[record.execution]}` : 'No verified report';
  if (record && selected === 'candidate' && record.status === 'running') $('detail-status').textContent += ' • Readiness preparation only';
  if (record && selected === 'evaluator' && record.status === 'running') $('detail-status').textContent += ' • Isolation work; not cleared';
  $('detail-time').textContent = displayTime(record?.verifiedAt);
  if (renderedLinks !== `${selected}/${source}`) {
    for (const [direction, list] of [['in', inputs], ['out', outputs]]) {
      $(`detail-${direction}`).replaceChildren(...list.map(([from, to, reason, kind]) => {
        const other = direction === 'in' ? from : to;
        const li = element('li');
        const link = element('a', '', byId.get(other)[3]);
        link.href = runHref(other);
        link.onclick = event => {
          if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          inspectNode(other);
        };
        li.append(link, element('span', '', `${kind === 'feedback' ? 'Feedback · ' : ''}${reason}`));
        return li;
      }));
      $(`detail-no-${direction}`).hidden = list.length > 0;
    }
    renderedLinks = `${selected}/${source}`;
  }
  const verified = Object.entries(snapshot?.statuses ?? {}).filter(([id]) => !fictional(id)).map(([, r]) => r.verifiedAt);
  const phaseTimes = Object.values(phaseRegistry).flatMap(phases => Object.values(phases).map(([, , , time]) => time).filter(Boolean));
  const latest = [...verified, ...phaseTimes].sort().at(-1);
  $('verified').textContent = displayTime(latest);
  $('published').textContent = displayTime(snapshot?.publishedAt);
  $('revision').textContent = snapshot ? `SNAPSHOT / ${snapshot.revision}` : 'SNAPSHOT / —';
  $('availability').textContent = lastStatus || (latest ? 'Owner-verified reports, not a live execution monitor.' : 'Workflow map only. No research statuses have been verified for publication.');
  if (level === 'runs') renderAudit();
  renderDeliveryEvidence();
  renderActivity();
  renderFieldbook();
}

function transform() {
  world.style.transform = `translate(${x}px, ${y}px) scale(${zoom})`;
  $('zoom-value').textContent = `${Math.round(zoom * 100)}%`;
}
function fit() {
  zoom = Math.min(1, viewport.clientWidth / width, viewport.clientHeight / height);
  x = (viewport.clientWidth - width * zoom) / 2;
  y = (viewport.clientHeight - height * zoom) / 2;
  transform();
}
function scale(factor, mx = viewport.clientWidth / 2, my = viewport.clientHeight / 2) {
  const next = Math.max(.22, Math.min(2.5, zoom * factor));
  x = mx - (mx - x) * next / zoom;
  y = my - (my - y) * next / zoom;
  zoom = next;
  transform();
}
function setView(next) {
  view = next;
  $('canvas').hidden = next !== 'graph';
  $('list').hidden = next !== 'list';
  $('graph-mode').setAttribute('aria-pressed', String(next === 'graph'));
  $('list-mode').setAttribute('aria-pressed', String(next === 'list'));
  if (next === 'graph') fit();
}
$('graph-mode').onclick = () => setView('graph');
$('list-mode').onclick = () => setView('list');
$('zoomin').onclick = () => scale(1.25);
$('zoomout').onclick = () => scale(.8);
$('fit').onclick = fit;
$('reset').onclick = () => { x = 0; y = 0; zoom = 1; transform(); };
$('search').addEventListener('input', render);
$('filter').addEventListener('change', render);
viewport.addEventListener('wheel', event => {
  if (!event.ctrlKey && !event.metaKey) return;
  event.preventDefault();
  const bounds = viewport.getBoundingClientRect();
  scale(Math.exp(-event.deltaY / 340), event.clientX - bounds.left, event.clientY - bounds.top);
}, { passive: false });
viewport.addEventListener('keydown', event => {
  if (event.target !== viewport) return;
  const shift = { ArrowLeft: [45, 0], ArrowRight: [-45, 0], ArrowUp: [0, 45], ArrowDown: [0, -45] }[event.key];
  if (!shift) return;
  event.preventDefault();
  x += shift[0]; y += shift[1]; transform();
});
viewport.addEventListener('pointerdown', e => {
  if (e.button !== 0 || e.target.closest('button')) return;
  drag = [e.pointerId, e.clientX, e.clientY, x, y];
  viewport.setPointerCapture(e.pointerId);
  viewport.classList.add('dragging');
});
viewport.addEventListener('pointermove', e => {
  if (drag?.[0] !== e.pointerId) return;
  x = drag[3] + e.clientX - drag[1]; y = drag[4] + e.clientY - drag[2]; transform();
});
viewport.addEventListener('lostpointercapture', () => { drag = null; viewport.classList.remove('dragging'); });
viewport.addEventListener('focusin', event => {
  if (!event.target.matches('.node')) return;
  const target = event.target.getBoundingClientRect(), bounds = viewport.getBoundingClientRect();
  if (target.left < bounds.left || target.right > bounds.right) x += bounds.left + (bounds.width - target.width) / 2 - target.left;
  if (target.top < bounds.top || target.bottom > bounds.bottom) y += bounds.top + (bounds.height - target.height) / 2 - target.top;
  transform();
});
new ResizeObserver(() => {
  if (view === 'graph' && !initialized && viewport.clientWidth && viewport.clientHeight) { fit(); initialized = true; }
}).observe(viewport);

let refreshing = false;
async function refresh() {
  if (refreshing) return;
  refreshing = true;
  try {
    const response = await fetch('./state.json', { cache: 'no-store', credentials: 'omit' });
    if (!response.ok) throw new Error('Snapshot unavailable');
    const next = validateSnapshot(await response.json(), true);
    if (!snapshot || next.revision >= snapshot.revision) snapshot = next;
    lastStatus = null;
  } catch {
    lastStatus = snapshot ? 'Refresh failed; showing the last valid snapshot.' : 'No valid status snapshot could be loaded. Showing the workflow only.';
  } finally {
    refreshing = false;
    render();
  }
}
$('refresh').onclick = refresh;
$('detail-loop').onclick = event => {
  const heading = auditIds.includes(selected) ? 'audit-heading'
    : selected === 'seismic' ? 'seismic-branch-title'
    : selected === 'roof' ? 'roof-branch-title' : roofEvidenceIds.includes(selected) ? 'roof-evidence-title' : null;
  if (!heading || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  selectNode(selected);
  $(heading).focus();
};
$('detail-return').onclick = () => (view === 'graph' ? buttons : listButtons).get(selected).focus();
$('skip-workflow').onclick = event => {
  event.preventDefault();
  document.querySelector('[data-level][aria-current="page"]').focus();
};
document.addEventListener('visibilitychange', () => { if (!document.hidden) void refresh(); });
setInterval(() => { if (!document.hidden) void refresh(); }, 60_000);
setView(view);
mountRunView();
window.addEventListener('hashchange', () => route(true));
route();
void refresh();
