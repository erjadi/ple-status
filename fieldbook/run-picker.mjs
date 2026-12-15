function searchKey(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/\b0+(?=\d)/g, '').trim();
}

export function filterRuns(entries, query, labelOf) {
  const terms = searchKey(query).split(' ').filter(Boolean);
  if (!terms.length) return entries;
  return entries.filter(entry => {
    const text = searchKey(`${labelOf(entry)} ${entry.title} ${entry.id} ${entry.mentor.label} ${entry.variant ?? ''}`);
    return terms.every(term => /^\d+$/.test(term) ? text.split(' ').includes(term) : text.includes(term));
  });
}

const groupKey = entry => entry.number ?? entry.id;
const center = (value, min, max) => Math.min(Math.max(value, min), Math.max(min, max));
const shortDate = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', timeZone: 'UTC' });

export function createRunPicker(React) {
  const { createElement: el, useEffect, useRef, useState } = React;
  return function RunPicker({ entries, selected, latest, Anchor, labelOf }) {
    const [query, setQuery] = useState('');
    const [open, setOpen] = useState(false);
    const trigger = useRef(null);
    const dialog = useRef(null);
    const input = useRef(null);
    const results = useRef(null);
    const currentKey = groupKey(selected);
    const allGroups = Map.groupBy(entries, groupKey);
    const recent = new Set([...allGroups.keys()].filter(key => key !== currentKey).slice(0, 5));
    const matches = Map.groupBy(filterRuns(entries, query, labelOf), groupKey);
    const sections = [
      ['Current', [...matches].filter(([key]) => key === currentKey)],
      ['Recent', [...matches].filter(([key]) => recent.has(key))],
      ['Earlier', [...matches].filter(([key]) => key !== currentKey && !recent.has(key))],
    ].filter(([, groups]) => groups.length);

    useEffect(() => {
      if (!open) return;
      const current = results.current.querySelector('[aria-current]');
      if (current) {
        const viewport = results.current.getBoundingClientRect();
        const active = current.getBoundingClientRect();
        if (active.bottom > viewport.bottom) results.current.scrollTop += active.bottom - viewport.bottom;
      }
    }, [open]);
    useEffect(() => {
      if (dialog.current.open) dialog.current.close();
    }, [selected.id]);

    const close = () => dialog.current.close();
    const show = () => {
      const { left, bottom } = trigger.current.getBoundingClientRect();
      const width = Math.min(544, window.innerWidth - 32);
      dialog.current.style.setProperty('--picker-left', `${center(left, 16, window.innerWidth - width - 16)}px`);
      dialog.current.style.setProperty('--picker-top', `${center(bottom + 8, 16,
        window.innerHeight - Math.min(560, window.innerHeight * 0.7) - 16)}px`);
      setQuery('');
      dialog.current.showModal();
      setOpen(true);
      input.current.focus({ preventScroll: true });
    };
    const onClose = () => {
      setOpen(false);
      trigger.current.focus({ preventScroll: true });
    };
    const updateQuery = value => {
      setQuery(value);
      results.current.scrollTop = 0;
    };
    const clear = () => {
      updateQuery('');
      input.current.focus({ preventScroll: true });
    };
    const onBackdropClick = event => {
      if (event.target !== event.currentTarget) return;
      const rect = dialog.current.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right ||
          event.clientY < rect.top || event.clientY > rect.bottom) close();
    };
    const onSelect = event => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      if (event.target.closest('a')) close();
    };
    const row = entry => el('li', { key: entry.id },
      el(Anchor, { target: { kind: 'cycle', id: entry.id }, className: 'run-picker-result',
        current: entry.id === selected.id },
      el('strong', null, entry.title),
      el('span', { className: 'run-picker-result-meta' }, labelOf(entry), ' \u00b7 ',
        el('time', { dateTime: entry.verifiedAt }, shortDate.format(new Date(entry.verifiedAt))),
        entry.id === selected.id ? el('span', { className: 'run-picker-status' }, 'Current') : null,
        entry.id === latest.id ? el('span', { className: 'run-picker-status' }, 'Latest run') : null)));
    const group = ([key, rows]) => el('li', { key },
      rows.length === 1 ? el('ul', { className: 'run-picker-rows' }, rows.map(row))
        : el('details', { key: query, className: 'run-picker-group', open: key === currentKey || !!query.trim() },
          el('summary', null, `Run ${rows[0].number}`, el('span', null, `${rows.length} entries`)),
          el('ul', { className: 'run-picker-rows' }, rows.map(row))));

    return el('div', { className: 'run-picker' },
      el('button', { type: 'button', ref: trigger, className: 'run-picker-trigger',
        'aria-haspopup': 'dialog', 'aria-controls': 'run-picker-dialog', 'aria-expanded': open, onClick: show },
      el('span', { className: 'run-picker-context' },
        el('span', { className: 'run-picker-kicker' }, 'Current run'),
        el('strong', null, selected.title),
        el('span', { className: 'run-picker-result-meta' }, labelOf(selected),
          selected.id === latest.id ? ' \u00b7 Latest run' : '')),
      el('span', { className: 'run-picker-action' }, 'Choose run', el('span', { 'aria-hidden': true }, ' \u2304'))),
      el('dialog', { ref: dialog, id: 'run-picker-dialog', className: 'run-picker-dialog',
        'aria-labelledby': 'run-picker-title', onClose, onClick: onBackdropClick },
      el('div', { className: 'run-picker-layout' },
        el('header', { className: 'run-picker-header' },
          el('div', { className: 'run-picker-title-row' },
            el('h3', { id: 'run-picker-title' }, 'Choose a run'),
            el('button', { type: 'button', onClick: close }, 'Close')),
          el('label', { htmlFor: 'run-picker-search' }, 'Find a run'),
          el('div', { className: 'run-picker-search' },
            el('input', { id: 'run-picker-search', ref: input, value: query, type: 'search',
              placeholder: 'Title, number or arm', onChange: event => updateQuery(event.currentTarget.value),
              onKeyDown: event => {
                if (event.key !== 'ArrowDown') return;
                const first = results.current.querySelector('.run-picker-result, .run-picker-group summary');
                if (first) {
                  event.preventDefault();
                  first.focus();
                }
              } }),
            query ? el('button', { type: 'button', onClick: clear }, 'Clear') : null),
          el('p', { className: 'run-picker-count', role: 'status' },
            `${matches.size} ${matches.size === 1 ? 'run' : 'runs'} found`)),
        el('nav', { ref: results, className: 'run-picker-results', 'aria-label': 'Run results', onClick: onSelect },
          sections.length ? sections.map(([title, groups]) =>
            el('section', { key: title },
              el('h4', null, title),
              el('ul', { className: 'run-picker-groups' }, groups.map(group))))
            : el('div', { className: 'run-picker-empty' },
              el('p', null, 'No runs match your search. Try a custom title, run number, or arm.'),
              el('button', { type: 'button', onClick: clear }, 'Clear search'))))));
  };
}
