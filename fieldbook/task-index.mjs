const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const group = task => ['Milestone', 'Phase'].includes(task.category) ? task.category : 'Workflow node';

function el(tag, classes, text) {
  const node = document.createElement(tag);
  if (classes) node.className = classes;
  if (text) node.textContent = text;
  return node;
}

function link(text, href) {
  const node = el('a', 'text-primary underline-offset-4 hover:underline', text);
  node.href = href;
  return node;
}

function reference(id) {
  const row = el('span', 'inline-flex flex-wrap items-center gap-1.5');
  const code = el('code', 'break-words rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-foreground', `PLE:${id}`);
  const button = el('button', 'min-h-10 rounded-full px-2.5 text-xs font-medium text-primary hover:bg-muted', 'Copy code');
  button.type = 'button';
  button.setAttribute('aria-label', `Copy ${code.textContent}`);
  const feedback = el('span', 'text-xs text-muted-foreground');
  feedback.setAttribute('role', 'status');
  button.onclick = async () => {
    try {
      await navigator.clipboard.writeText(code.textContent);
      feedback.textContent = 'Copied.';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(code);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      feedback.textContent = 'Selected for manual copying.';
    }
  };
  row.append(code, button, feedback);
  return row;
}

function statusText(task) {
  const age = task.verifiedAt ? Date.now() - Date.parse(task.verifiedAt) : null;
  const label = task.status === 'running' ? 'Underway' : task.status.replaceAll('-', ' ');
  const report = `${label[0].toUpperCase()}${label.slice(1)}`;
  const date = task.verifiedAt ? ` · ${task.verifiedAt.replace('T', ' ').replace('Z', ' UTC')}` : '';
  const execution = task.execution === 'chat' ? ' · Chat only'
    : task.execution === 'detached-host' ? ' · Host execution reported' : '';
  return `${age >= 86_400_000 ? 'Stale; last reported ' : ''}${report}${execution}${date}`;
}

async function showIndex() {
  const count = document.getElementById('task-count');
  const search = document.getElementById('task-search');
  const kind = document.getElementById('task-kind');
  const list = document.getElementById('task-list');
  try {
    const response = await fetch('./fieldbook.json', { cache: 'no-store', credentials: 'omit' });
    if (!response.ok) throw new Error('Public task data unavailable');
    const { taskIndex, plan } = await response.json();
    if (taskIndex?.version !== 1 || !Array.isArray(taskIndex.tasks) ||
        !taskIndex.tasks.every(row => slug.test(row.id) && row.code === `PLE:${row.id}`)) throw new Error('Invalid public task index');
    const tasks = new Map(taskIndex.tasks.map(task => [task.id, task]));
    const inPlan = new Set(plan.milestones.map(task => task.id));
    const rows = new Map();
    for (const task of tasks.values()) {
      const item = el('li', 'rounded-lg bg-card p-4 shadow-card');
      const details = el('details');
      details.id = task.id;
      const summary = el('summary', 'cursor-pointer text-sm font-semibold', task.title);
      summary.append(el('span', 'ml-2 text-xs font-medium text-muted-foreground', task.code));
      details.append(summary, reference(task.id), el('p', 'mt-1 text-sm font-medium', statusText(task)),
        el('p', 'mt-1 text-sm text-muted-foreground', task.summary));
      const links = el('p', 'mt-2 flex flex-wrap gap-4 text-sm');
      links.append(link(inPlan.has(task.id) ? 'Open in Plan' : 'Open evidence', inPlan.has(task.id)
        ? `./#plan/${task.id}` : `./#runs?evidence=${task.id}`));
      links.append(link('Permalink', `#${task.id}`));
      if (tasks.has(task.parent)) links.append(link(`Parent: ${tasks.get(task.parent).code}`, `#${task.parent}`));
      details.append(links);
      for (const [from, to, meaning] of taskIndex.relationships) {
        if (from !== task.id && to !== task.id) continue;
        const other = tasks.get(from === task.id ? to : from);
        if (!other) continue;
        const relation = el('p', 'mt-1 text-xs text-muted-foreground', from === task.id ? 'To ' : 'From ');
        relation.append(link(other.code, `#${other.id}`), ` · ${meaning}`);
        details.append(relation);
      }
      item.append(details);
      list.append(item);
      rows.set(task.id, item);
    }
    function filter() {
      const query = search.value.trim().toLowerCase().replace(/^ple:\s*/, '');
      let shown = 0;
      for (const task of tasks.values()) {
        const visible = (!kind.value || kind.value === group(task)) &&
          `${task.id} ${task.title} ${task.summary} ${task.category}`.toLowerCase().includes(query);
        rows.get(task.id).hidden = !visible;
        if (visible) shown++;
      }
      count.textContent = shown ? `${shown} of ${tasks.size} tasks` : 'No tasks match.';
    }
    function openTask() {
      const id = location.hash.slice(1);
      if (!tasks.has(id)) return;
      search.value = kind.value = '';
      filter();
      const details = rows.get(id).firstElementChild;
      details.open = true;
      details.querySelector('summary').focus();
    }
    search.addEventListener('input', filter);
    kind.addEventListener('change', filter);
    window.addEventListener('hashchange', openTask);
    filter();
    openTask();
  } catch {
    count.textContent = 'The public task index could not be loaded.';
  }
}

function syncMobileNavigation(nav) {
  if (!nav) return;
  const shell = nav.parentElement;
  let trigger = shell.querySelector('.fieldbook-mobile-nav');
  if (!trigger) {
    trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'fieldbook-mobile-nav';
    nav.id = 'fieldbook-views';
    trigger.setAttribute('aria-controls', nav.id);
    trigger.setAttribute('aria-expanded', 'false');
    trigger.addEventListener('click', () =>
      trigger.setAttribute('aria-expanded', String(trigger.getAttribute('aria-expanded') === 'false')));
    const close = () => {
      if (trigger.getAttribute('aria-expanded') !== 'true') return;
      trigger.setAttribute('aria-expanded', 'false');
      trigger.focus();
    };
    shell.addEventListener('keydown', event => {
      if (event.key === 'Escape' && trigger.getAttribute('aria-expanded') === 'true') {
        event.preventDefault();
        close();
      }
    });
    nav.addEventListener('click', event => {
      if (event.target.closest('a') && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) close();
    });
    nav.before(trigger);
  }
  const hash = location.hash.split(/[/?]/, 1)[0] || '#brief';
  const tasksPage = location.pathname.endsWith('/tasks.html');
  let current = null;
  for (const link of nav.querySelectorAll('a')) {
    const selected = tasksPage ? /\/tasks\.html$/.test(link.pathname) && !link.hash : link.hash === hash;
    if (selected) {
      link.setAttribute('aria-current', 'page');
      current = link;
    } else {
      link.removeAttribute('aria-current');
    }
  }
  const label = current?.textContent.trim() || 'Views';
  if (trigger.dataset.current !== label) {
    trigger.dataset.current = label;
    trigger.setAttribute('aria-label', `Navigate, current view: ${label}`);
    const chevron = document.createElement('span');
    chevron.textContent = '\u25be';
    chevron.setAttribute('aria-hidden', 'true');
    trigger.replaceChildren(label, chevron);
  }
}

function enhanceFieldbook() {
  const root = document.getElementById('root');
  function sync() {
    const nav = root.querySelector('nav[aria-label="Views"]');
    if (nav && !nav.querySelector('[data-task-index]')) {
      const item = link('Tasks', './tasks.html');
      item.className = 'inline-flex min-h-10 items-center rounded-full px-3 text-sm font-medium text-muted-foreground hover:text-foreground sm:px-4';
      item.dataset.taskIndex = '';
      nav.lastElementChild.before(item);
    }
    syncMobileNavigation(nav);
    const title = root.querySelector('[data-detail-title]');
    const match = location.hash.match(/^#plan\/([^/?]+)/);
    if (!title || !match || !slug.test(match[1])) return;
    const id = match[1];
    const previous = title.parentElement.querySelector('[data-task-code]');
    if (previous?.dataset.taskCode === id) return;
    previous?.remove();
    const row = reference(id);
    row.dataset.taskCode = id;
    title.after(row);
  }
  new MutationObserver(sync).observe(root, { subtree: true, childList: true });
  window.addEventListener('hashchange', sync);
  sync();
}

if (document.getElementById('task-list')) {
  syncMobileNavigation(document.querySelector('nav[aria-label="Views"]'));
  void showIndex();
}
else enhanceFieldbook();
