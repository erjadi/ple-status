const tasks = new Map([
  ['roof-deck-design', ['Roof', 'var(--st-task-1)']],
  ['seismic-diaphragm-shear', ['Seismic', 'var(--st-task-2)']],
  ['wind-diaphragm-shear', ['Wind', 'var(--st-task-3)']],
  ['review-corrections', ['Review Corrections (EOR)', 'var(--st-muted)']],
  ['data-center-site-model', ['Civil', 'var(--st-task-5)']],
  ['mv-conveyance-study', ['Electrical', 'var(--st-task-6)']],
  ['heat-rejection-life-cycle-cost', ['Mechanical', 'var(--st-task-4)']],
  ['cooling-water-flush-plan', ['Cooling Water Flush Plan', 'var(--st-task-7)']],
  ['data-hall-device-takeoff', ['Data Hall Device Takeoff', 'var(--st-task-8)']],
  ['division-26-specifications', ['Division 26 Specifications', 'var(--st-task-9)']],
  ['data-hall-mep-routing', ['Data Hall MEP Routing', 'var(--st-task-4)']],
  ['data-hall-mep-routing-offset', ['Data Hall MEP Routing Offset', 'var(--st-task-8)']],
]);
const repeatTasks = { mechanical: 'heat-rejection-life-cycle-cost', seismic: 'seismic-diaphragm-shear' };
const interventions = [
  ['cycle-02', 'Solver prompt rules', 'Added verification instructions to the solver prompt.'],
  ['cycle-03', 'Fresh-context review', 'Added a separate reviewer; only Seismic produced a score.'],
  ['cycle-04-arm-b', 'Longer context', 'Compared default and long context with the same mentor.'],
  ['cycle-05-arm-d', 'One added verification rule', 'Kept long context fixed and repeated the baseline alongside the new rule.'],
  ['cross-domain-baseline', 'New disciplines', 'Established separate Civil, Electrical, and Mechanical baseline scores.'],
  ['run-06-candidate', 'Targeted Critic repairs', 'The Critic applied no patches, so the score difference does not measure a repair effect.'],
  ['run-07-candidate', 'Export and citation check', 'All proposed edits were rejected; grading used the original exports.'],
  ['run-08-candidate', 'Model-family comparison', 'Compared Gemini and Claude using V2 and long context. Claude Mechanical was unmeasured.'],
  ['run-09-candidate', 'No-mentor comparison', 'Removed mentor instructions while holding the model and tools fixed. Mechanical was unpaired.'],
  ['run-10-mechanical-candidate', 'Mechanical repeats', 'Repeated the V2 versus no-mentor comparison three times per group.'],
  ['run-10-structural-candidate', 'Drawing-units check', 'Tested a specific export correction separately from the Mechanical experiment.'],
  ['run-11b-candidate', 'Split workflow', 'Reran the four-stage workflow after fixing timeouts. Two Electrical repeats stopped at the handoff limit.'],
  ['run-12-baseline', 'Baseline expands to three new tasks', 'Kept V2 and long context fixed and ran four repeats per task. Device Takeoff scored 94.9143/100 on three repeats.'],
  ['run-13-freehand', 'Standalone FreeHand pilot', 'Changed both the harness and model on two tasks. Both received official scores; the pilot does not isolate the effect of FreeHand.'],
  ['run-14-candidate', 'Wind review changes tested together', 'Compared three Wind repeats per group. The Candidate averaged 1.3227 points higher; the changes were not promoted.'],
  ['run-15-candidate', 'Optional tools added to Bare', 'Both groups used the same runtime. Flush Plan gained 12.1457 points, but Seismic and Mechanical fell. The tool bundle was not promoted.'],
  ['run-16-regv2', 'Revised requirements tool tested for repeatability', 'None of nine Seismic repeats passed, and all three Flush Plan scores were below the Run 15 high. No promotion followed.'],
  ['run-17-clause-ledger', 'Requirements gathered before solving', 'Seismic and MV Conveyance set new highs, but none of the nine Seismic repeats passed. The trial had no concurrent control group.'],
  ['run-18-clause-ledger-v3', 'Final requirements coverage check added', 'ClauseLedger V3 kept the same task mix as Run 17. MV Conveyance set a new high, but none of the nine Seismic repeats passed.'],
  ['run-19-candidate', 'Spatial checks tested on MV Conveyance', 'The Baseline set a new high of 51.3967/100. The Candidate averaged 4.98 points lower across measured runs and was not promoted.'],
  ['run-20-clause-ledger', 'ClauseLedger v2 tested on three other tasks', 'Division 26 Specifications set a new high of 48.1793/100. No task met the three-of-four pass target.'],
  ['run-21-candidate', 'Independent checks and repair after export', 'MV Conveyance reached 60.0074/100, a new high. The Candidate mean was still below Baseline, and the repeatability target was not met.'],
  ['run-22-candidate', 'Clearance check added; all repairs reverted', 'The clearance checker raised false alarms. The Candidate scores reflect the original exports, not the proposed repairs. One attempt was unscored.'],
  ['run-23-candidate', 'Clearance constraints supplied before repair', 'All nine repairs were kept, but the Candidate averaged below Baseline and missed the full-pass target.'],
  ['run-24-candidate', 'Geometry and capacity repairs checkpointed separately', 'The Candidate averaged 6.10 points above Baseline and earned the first MV Conveyance full pass, but one of nine fell short of the six-of-nine target.'],
  ['run-25-candidate', 'Revised clearance and span checks', 'Six of nine Candidate repeats passed all physical checks, but only two passed overall. The Candidate averaged 8.25 points above Baseline.'],
  ['run-26-candidate', 'Register completeness check after repair', 'MV Conveyance set records for the Candidate mean and best repeat. The six-of-nine overall target was not met, and the register check’s effect was not isolated.'],
  ['run-27', 'M3.0 targeted proof', 'All six routing attempts were clash-free, but one Offset attempt had a connectivity gap. All six Wind and Seismic attempts passed physical checks; Wind hard-requirement recall was 87.9%, 93.9%, and 84.8%. Seismic draft and post-audit scores were unchanged. Physical feasibility did not establish full task passes.'],
  ['run-28', 'M3.0.1 follow-up proof', 'All three Offset repeats were clash-free and connected. Wind and Seismic passed all physical checks. Seismic fell from 32.13 to 31.00 after repair; plotted scores use the final checkpoint and count each repeat once.'],
  ['run-29', 'M3.1 seven-task proof', 'Offset was clash-free and connected on all three attempts. Six repaired checkpoints were graded separately; all six scores matched their drafts. The chart counts 21 attempts, not 27 checkpoint grades.'],
  ['run-30', 'M3.2 paired repair proof', 'Division 26 improved in all three measured repair pairs. The other eleven paired scores held steady, and Device Takeoff’s highest score came from an unrepaired draft.'],
];
const comparisonLabels = { all: 'All entries', baseline: 'Baseline', candidate: 'Candidate', other: 'Historical cycles and Cross-Domain' };
const taskIdentity = id => {
  const match = /^(.*)-repeat-(\d+)$/.exec(id);
  const task = match ? repeatTasks[match[1]] ?? match[1] : id;
  return { task: task === 'eor-review-corrections' ? 'review-corrections' : task,
    repeat: match ? Number(match[2]) : null };
};

export function taskBalancedMean(rows) {
  const groups = new Map();
  for (const row of rows) {
    const { task } = taskIdentity(row.task);
    const group = groups.get(task) ?? [];
    if (row.evaluation === 'measured' && Number.isFinite(row.score)) group.push(row.score);
    groups.set(task, group);
  }
  if (!groups.size || [...groups.values()].some(group => !group.length)) return null;
  const sum = [...groups.values()].reduce((total, group) => total + group.reduce((a, b) => a + b, 0) / group.length, 0);
  return Number((sum / groups.size).toFixed(4));
}

export function scoreEntries(cycles) {
  return cycles.map(entry => {
    const block = entry.panel === 'mechanical-repeats' ? ' Mechanical'
      : entry.panel === 'structural-units' ? ' Structural' : '';
    const label = entry.number === null ? 'Cross-Domain Baseline'
      : entry.panel === 'freehand-pilot' ? `Run ${entry.number} · FreeHand pilot`
      : entry.panel === 'regv2-trial' ? `Run ${entry.number} · RegV2 trial`
      : entry.panel === 'clause-ledger-trial' ? `Run ${entry.number} · ClauseLedger trial`
      : entry.panel === 'clause-ledger-search' ? `Run ${entry.number} · ClauseLedger search`
      : entry.panel === 'm30-proof' ? `Run ${entry.number} · M3.0 proof`
      : entry.panel === 'm301-proof' ? `Run ${entry.number} · M3.0.1 proof`
      : entry.panel === 'm31-proof' ? `Run ${entry.number} · M3.1 proof`
      : entry.panel === 'm32-proof' ? `Run ${entry.number} · M3.2 proof`
      : entry.variant ? `Run ${entry.number}${entry.panel === 'split-workflow' ? 'b' : ''}${block} · ${entry.variant === 'baseline' ? 'Baseline' : 'Candidate'}`
      : `Cycle ${entry.number}${entry.arm ? ` · Arm ${entry.arm}` : ''}`;
    return { ...entry, label, points: entry.tasks.flatMap(row => {
      const identity = taskIdentity(row.task);
      if (!tasks.has(identity.task) || row.evaluation !== 'measured' || !Number.isFinite(row.score)) return [];
      return [{ id: `${entry.id}/${row.task}`, entryId: entry.id, ...identity, score: row.score }];
    }) };
  });
}

export function scoreSegments(entries, task) {
  const segments = [];
  let segment = [];
  for (const entry of entries) {
    if (!entry.tasks.some(row => taskIdentity(row.task).task === task)) continue;
    const points = entry.points.filter(point => point.task === task);
    if (points.length === 1 && points[0].repeat === null) {
      segment.push(points[0]);
    } else if (segment.length) {
      segments.push(segment);
      segment = [];
    }
  }
  if (segment.length) segments.push(segment);
  return segments;
}

const usesRepeatAverages = (left, right) => ['split-workflow', 'mv-spatial-audit'].includes(left?.panel) &&
  right?.panel === left.panel && left.number === right.number;

export function compareScores(left, right) {
  const key = point => `${point.task}/${point.repeat ?? ''}`;
  const byTask = usesRepeatAverages(left, right);
  const collect = entry => {
    if (!byTask) return new Map(entry.points.map(point => [key(point), point]));
    const groups = Map.groupBy(entry.points, point => point.task);
    return new Map([...groups].map(([task, points]) => [task, { task, repeat: null,
      score: Number((points.reduce((sum, point) => sum + point.score, 0) / points.length).toFixed(4)) }]));
  };
  const leftPoints = collect(left);
  const rightPoints = collect(right);
  return [...new Set([...leftPoints.keys(), ...rightPoints.keys()])].map(id => {
    const a = leftPoints.get(id);
    const b = rightPoints.get(id);
    return { id, point: a ?? b, left: a?.score, right: b?.score,
      difference: a && b ? Number((b.score - a.score).toFixed(4)) : null };
  });
}

export function createScoreTrends({ createElement: el, cloneElement, useState }) {
  return function ScoreTrends({ cycles, Anchor }) {
    const entries = scoreEntries(cycles?.cycles ?? []);
    const [hidden, setHidden] = useState([]);
    const [group, setGroup] = useState('all');
    const [first, setFirst] = useState('');
    const [last, setLast] = useState('');
    const [selected, setSelected] = useState(null);
    const [compareLeft, setCompareLeft] = useState('');
    const [compareRight, setCompareRight] = useState('');
    const [showChanges, setShowChanges] = useState(true);
    const start = Math.max(0, entries.findIndex(entry => entry.id === first));
    const end = entries.findIndex(entry => entry.id === last);
    const ranged = entries.slice(start, end < 0 ? undefined : end + 1);
    const shown = ranged.filter(entry => group === 'all' || (entry.variant ?? 'other') === group);
    const series = [...tasks].filter(([key]) => entries.some(entry => entry.points.some(point => point.task === key)));
    const visible = series.filter(([key]) => !hidden.includes(key));
    const points = shown.flatMap(entry => entry.points.filter(point => !hidden.includes(point.task)));
    const focused = points.find(point => point.id === selected);
    const details = focused && shown.find(entry => entry.id === focused.entryId);
    const left = entries.find(entry => entry.id === compareLeft);
    const right = entries.find(entry => entry.id === compareRight);
    const comparison = left && right && left.id !== right.id ? compareScores(left, right) : null;
    const changes = interventions.flatMap(([id, title, description], index) => {
      const entry = shown.find(item => item.id === id);
      return entry ? [{ entry, title, description, number: index + 1 }] : [];
    });
    const counterpart = details?.number != null && (details.arm || details.variant)
      ? entries.find(entry => entry.id !== details.id && entry.number === details.number && entry.panel === details.panel &&
        (details.variant ? entry.variant && entry.variant !== details.variant : entry.arm && entry.arm !== details.arm))
      : null;
    const counterpartFirst = counterpart && (details.variant === 'candidate' || details.arm > counterpart.arm);
    const width = Math.max(640, shown.length * 58 + 92);
    const x = new Map(shown.map((entry, i) => [
      entry.id, 74 + (width - 116) * (shown.length === 1 ? 0.5 : i / (shown.length - 1)),
    ]));
    const offsets = new Map();
    for (const point of points) {
      const key = `${point.entryId}/${point.repeat}/${point.score}`;
      const peers = offsets.get(key) ?? [];
      peers.push(point.id);
      offsets.set(key, peers);
    }
    const px = point => {
      const peers = offsets.get(`${point.entryId}/${point.repeat}/${point.score}`);
      return x.get(point.entryId) + (point.repeat === null ? 0 : (point.repeat - 2) * 14)
        + (peers.indexOf(point.id) - (peers.length - 1) / 2) * 12;
    };
    const py = score => 214 - score * 1.9;
    const pointName = point => `${tasks.get(point.task)[0]}${point.repeat === null ? '' : `, repeat ${point.repeat}`}`;
    const axisLabel = entry => entry.number === null ? 'Cross-Domain'
      : entry.panel === 'freehand-pilot' ? `R${entry.number} FreeHand`
      : entry.panel === 'regv2-trial' ? `R${entry.number} RegV2`
      : ['clause-ledger-trial', 'clause-ledger-search'].includes(entry.panel) ? `R${entry.number} ClauseLedger`
      : entry.variant ? `R${entry.number}${entry.panel === 'split-workflow' ? 'b' : ''}${entry.panel === 'mechanical-repeats' ? ' Mech.' : entry.panel === 'structural-units' ? ' Struct.' : ''} ${entry.variant === 'baseline' ? 'Base' : 'Cand.'}`
      : `C${entry.number}${entry.arm ? entry.arm : ''}`;
    const select = (label, value, onChange, options) => {
      const id = `score-trends-${label.toLowerCase().replaceAll(' ', '-')}`;
      return el('div', { key: label, className: 'score-trends-filter' },
        el('label', { htmlFor: id }, label),
        el('select', { id, value, onChange: event => onChange(event.target.value) },
          options.map(([key, name]) => el('option', { key, value: key }, name))));
    };
    const picks = entries.map(entry => [entry.id, entry.label]);
    const comparePicks = entries.map(entry => [entry.id, `${entry.label} — ${entry.title}`]);
    const table = (headings, rows) => {
      const body = rows.map(row => {
        const cells = row.props.children.map((cell, index) => cloneElement(cell, {
          role: index === 0 ? 'rowheader' : 'cell',
          'data-mobile-label': index === 0 ? undefined : headings[index],
        }));
        return cloneElement(row, { role: 'row' }, ...cells);
      });
      return el('div', { className: 'score-trends-scroll score-trends-data', tabIndex: 0, 'aria-label': 'Score table' },
        el('table', { role: 'table' },
          el('thead', { role: 'rowgroup' }, el('tr', { role: 'row' },
            headings.map(label => el('th', { key: label, scope: 'col', role: 'columnheader' }, label)))),
          el('tbody', { role: 'rowgroup' }, body)));
    };
    const scoreRows = shown.flatMap(entry => entry.points.filter(point => !hidden.includes(point.task)).map(point =>
      el('tr', { key: point.id }, el('th', { scope: 'row' }, entry.label),
        el('td', null, pointName(point)), el('td', null, point.score))));
    const chart = points.length ? el('div', { className: 'score-trends-scroll score-trends-plot', tabIndex: 0, 'aria-label': 'Scrollable score graph' },
      el('svg', { width, height: 276, viewBox: `0 0 ${width} 276`, role: 'group', 'aria-label': 'Official scores out of 100 by benchmark entry' },
        comparison && shown.filter(entry => entry.id === left.id || entry.id === right.id).map(entry =>
          el('rect', { key: entry.id, x: x.get(entry.id) - 22, y: 24, width: 44, height: 195, rx: 5,
            className: 'score-trends-column', 'data-role': entry.id === left.id ? 'reference' : 'compared', 'aria-hidden': true })),
        [0, 25, 50, 75, 100].map(score => el('g', { key: score, 'aria-hidden': true },
          el('line', { x1: 44, x2: width - 22, y1: py(score), y2: py(score), className: 'score-trends-grid', 'data-base': score === 0 ? '' : undefined }),
          el('text', { x: 36, y: py(score) + 4, textAnchor: 'end' }, score))),
        shown.map(entry => el('text', { key: entry.id, 'aria-hidden': true, x: x.get(entry.id), y: 234,
          textAnchor: 'end', transform: `rotate(-29 ${x.get(entry.id)} 234)` }, axisLabel(entry))),
        showChanges && changes.map(({ entry, title, number }) => el('g', { key: entry.id, 'aria-hidden': true },
          el('title', null, title),
          el('line', { x1: x.get(entry.id), x2: x.get(entry.id), y1: 20, y2: 214, className: 'score-trends-marker' }),
          el('g', { className: 'score-trends-flag' },
            el('rect', { x: x.get(entry.id) - 9, y: 3, width: 18, height: 15, rx: 4 }),
            el('text', { x: x.get(entry.id), y: 14, textAnchor: 'middle' }, number)))),
        visible.flatMap(([key, [, color]]) => scoreSegments(shown, key).filter(segment => segment.length > 1).map(segment =>
          el('polyline', { key: segment[0].id, points: segment.map(point => `${px(point)},${py(point.score)}`).join(' '),
            className: 'score-trends-line', style: { '--st-series': color }, 'aria-hidden': true }))),
        points.map(point => {
          const entry = shown.find(entry => entry.id === point.entryId);
          const name = `${entry.label}, ${pointName(point)}: ${point.score} out of 100`;
          const choose = () => setSelected(point.id);
          return el('g', { key: point.id, role: 'button', tabIndex: 0, 'aria-label': name,
            'aria-pressed': selected === point.id, className: 'score-trends-point', onClick: choose,
            style: { '--st-series': tasks.get(point.task)[1] },
            onKeyDown: event => {
              if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); choose(); }
            } },
          el('title', null, name),
          el('circle', { cx: px(point), cy: py(point.score), r: 10, className: 'score-trends-hit' }),
          el('circle', { cx: px(point), cy: py(point.score), r: 8, className: 'score-trends-halo' }),
          el('circle', { cx: px(point), cy: py(point.score), r: 4.5, className: 'score-trends-dot' }));
        }))) : el('p', { className: 'score-trends-empty' }, 'No measured scores match these filters.');
    return el('section', { className: 'score-trends', 'aria-labelledby': 'score-trends-title' },
      el('header', { className: 'score-trends-heading' },
        el('p', { className: 'score-trends-eyebrow' }, 'Benchmark explorer'),
        el('h2', { id: 'score-trends-title' }, 'Score trends'),
        el('p', null, 'Official scores out of 100, in ledger order. Gaps are not zeros. Repeats are plotted separately; connecting lines are guides, not controlled comparisons.')),
      el('div', { className: 'score-trends-filters' },
        select('Group', group, setGroup, Object.entries(comparisonLabels)),
        select('From entry', first, value => {
          setFirst(value);
          if (end >= 0 && entries.findIndex(entry => entry.id === value) > end) setLast('');
        }, [['', 'Earliest'], ...picks]),
        select('Through entry', last, value => {
          setLast(value);
          const index = entries.findIndex(entry => entry.id === value);
          if (index >= 0 && index < start) setFirst('');
        }, [['', 'Latest'], ...picks]),
        el('button', { type: 'button', className: 'score-trends-reset', onClick: () => {
          setHidden([]); setGroup('all'); setFirst(''); setLast(''); setSelected(null); setShowChanges(true);
        } }, 'Reset filters')),
      el('div', { role: 'group', 'aria-label': 'Filter tasks', className: 'score-trends-tasks' },
        series.map(([key, [label, color]]) => el('button', { key, type: 'button', 'aria-pressed': !hidden.includes(key), style: { '--st-series': color },
          onClick: () => setHidden(previous => previous.includes(key) ? previous.filter(item => item !== key) : [...previous, key]) },
        el('span', { 'aria-hidden': true, className: 'score-trends-swatch' }), label))),
      el('div', { className: 'score-trends-meta' },
        el('p', { role: 'status', className: 'score-trends-count' }, `${points.length} of ${entries.reduce((n, entry) => n + entry.points.length, 0)} scores shown`),
        el('button', { type: 'button', 'aria-pressed': showChanges, onClick: () => setShowChanges(!showChanges) }, 'Experiment changes')),
      chart,
      el('div', { className: 'score-trends-detail', 'aria-live': 'polite' },
        focused ? [el('strong', { key: 'score' }, `${pointName(focused)}: ${focused.score}/100`),
          el('span', { key: 'entry' }, ` · ${details.label} · ${details.title}`),
          el(Anchor, { key: 'link', className: 'score-trends-entry-link', target: { kind: 'cycle', id: focused.entryId } }, 'Open ledger entry'),
          counterpart && el('button', { key: 'compare', type: 'button', onClick: event => {
            const compare = event.currentTarget.closest('section').querySelector('.score-trends-compare');
            setCompareLeft(counterpartFirst ? counterpart.id : details.id);
            setCompareRight(counterpartFirst ? details.id : counterpart.id);
            compare.open = true;
            compare.querySelector('select').focus();
          } }, 'Compare counterpart')]
          : el('p', { className: 'score-trends-hint' }, 'Select a point for its exact score and ledger entry.')),
      showChanges && changes.length > 0 && el('ul', { className: 'score-trends-callouts', 'aria-label': 'Major experiment changes' },
        changes.map(({ entry, title, description, number }) => el('li', { key: entry.id },
          el(Anchor, { className: 'score-trends-callout-kind score-trends-entry-link', target: { kind: 'cycle', id: entry.id } },
            el('span', { className: 'score-trends-callout-flag' }, number), entry.label),
          el('h3', null, title), el('p', { className: 'score-trends-callout-meta' }, description)))),
      el('details', { className: 'score-trends-compare' },
        el('summary', null, 'Compare two entries'),
        el('p', { className: 'score-trends-caveat' },
          usesRepeatAverages(left, right)
            ? 'Compares each group’s average of measured repeats for each task. Unscored repeats are excluded. Differences do not prove cause.'
            : 'Matches the same task and repeat number. A difference is descriptive, not proof of cause.'),
        el('div', { className: 'score-trends-filters' },
          select('Reference entry', compareLeft, setCompareLeft, [['', 'Choose an entry'], ...comparePicks]),
          select('Compared entry', compareRight, setCompareRight, [['', 'Choose an entry'], ...comparePicks])),
        left && right && !comparison && el('p', null, 'Choose two different entries.'),
        comparison && (comparison.length ? table(['Task', 'Reference', 'Compared', 'Difference'], comparison.map(row =>
          el('tr', { key: row.id }, el('th', { scope: 'row' }, pointName(row.point)),
            el('td', null, row.left ?? 'No score'), el('td', null, row.right ?? 'No score'),
            el('td', { className: row.difference === null ? 'score-trends-unpaired' : 'score-trends-delta',
              'data-sign': row.difference > 0 ? 'up' : row.difference < 0 ? 'down' : undefined },
            row.difference === null ? 'Unpaired' : `${row.difference > 0 ? '+' : ''}${row.difference} pts`))))
          : el('p', null, 'Neither entry has measured scores.'))),
      points.length > 0 && el('details', { className: 'score-trends-table' },
        el('summary', null, 'Scores as a table'),
        table(['Entry', 'Task', 'Score out of 100'], scoreRows)));
  };
}
