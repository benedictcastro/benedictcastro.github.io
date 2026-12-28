import { rings, movementGlyph, badge, empty } from './ui.js';
import {
  uid,
  clone,
  shift,
  byDate,
  stats,
  adherence,
  number,
  clock,
  identity,
  performances,
  records,
  weighted,
  strength,
  timed,
  metrics,
  modes,
  monday,
  sum,
  key,
  eligible,
  blank,
} from './core.js';
import {
  A,
  $,
  btn,
  ib,
  icon,
  link,
  title,
  section,
  card,
  list,
  sub,
  notice,
  metric,
  line,
  details,
  actions,
  grid,
  field,
  num,
  area,
  check,
  select,
  form,
  sheet,
  close,
  confirmAction,
  toast,
  assert,
  esc,
  bind,
  render,
  go,
  commit,
  config,
  db,
  program,
  draft,
  logs,
  lib,
  linked,
  fmt,
  now,
  monthGrid,
} from './ui.js';
import { prescription } from './plan.js';
import { actual, extra, totals } from './logger.js';
const matches = (v, from, to) => (!from || v.date >= from) && (!to || v.date <= to);
let filters = {},
  limit = 20,
  calendar = '';
function historyGroups(sessions, all) {
  const best = new Set();
  const perType = new Map();
  for (const s of all)
    for (const x of s.exercises) {
      if (!strength(x)) continue;
      const sets = x.sets.filter((r) => eligible(x, r));
      if (!sets.length) continue;
      const k = identity(x);
      if (!perType.has(k)) perType.set(k, []);
      perType.get(k).push({ s, x, sets });
    }
  for (const group of perType.values())
    for (const t of records(group).timeline) if (t.label === 'PR') best.add(t.id);
  return [...grouped(sessions, (s) => fmt(s.date, 'month'))]
    .map(
      ([name, ss]) =>
        section(name) +
        ss
          .map((s) => {
            const a = stats([s]),
              ex = s.exercises.filter((x) => x.sets.some((r) => r.done)).length;
            return link(
              '<div class="row">' +
                badge(s.snapshot.type === 'cardio' ? 'run' : 'gym') +
                '<div class="grow"><h3>' +
                esc(s.title) +
                '</h3>' +
                sub(fmt(s.date, 'year') + ' · ' + s.status) +
                '</div>' +
                icon('next') +
                '</div>' +
                '<div class="historyNumbers">' +
                [
                  clock(s.duration, true),
                  ex + (ex === 1 ? ' exercise' : ' exercises'),
                  a.sets + (a.sets === 1 ? ' working set' : ' working sets'),
                  number(a.volume) + ' kg·reps',
                  number(a.cardio) + ' min cardio',
                ]
                  .map((n) => '<span>' + n + '</span>')
                  .join('') +
                '</div>' +
                (best.has(s.id)
                  ? '<span class="record">' + icon('trophy') + ' Personal record</span>'
                  : ''),
              'session/' + s.id,
              'card historyRow',
            );
          })
          .join(''),
    )
    .join('');
}
function historyView() {
  const all = logs(),
    f = filters;
  if (!all.length)
    return (
      title('History') +
      empty(
        'History',
        'No workouts yet',
        'Your first saved workout will appear here.',
        link('View plan', 'plan', 'primary wide') +
          btn('Start empty workout', () => A.start(), 'outline wide'),
      )
    );
  const shown = all.filter(
    (s) =>
      matches(s, f.from, f.to) &&
      (!f.state || s.status === f.state) &&
      [s.title, ...s.exercises.map((x) => x.name)]
        .join(' ')
        .toLowerCase()
        .includes(f.q?.toLowerCase() || ''),
  );
  return (
    title(
      'History',
      ib('Plan', 'Toggle calendar', () => {
        calendar = calendar ? '' : all[0].date;
        render();
      }),
    ) +
    (calendar
      ? monthGrid(
          calendar,
          (d) => {
            const count = all.filter((s) => s.date === d).length;
            return [count || '', count + ' sessions'];
          },
          (d) => {
            calendar = d;
            filters = { from: d, to: d };
            render();
          },
          (d) => {
            calendar = key(d);
            render();
          },
        ) + sub('Numbers below dates show saved sessions.')
      : '') +
    details(
      'Search & filter',
      form(
        field('Workout or exercise', 'q', f.q, 'search') +
          grid(field('From', 'from', f.from, 'date'), field('Through', 'to', f.to, 'date')) +
          select('Status', 'state', [['', 'All'], 'completed', 'partial'], f.state),
        'Apply filters',
        (v) => {
          filters = v;
          limit = 20;
          render();
        },
      ),
      !!Object.keys(f).length,
    ) +
    (Object.keys(f).length
      ? actions(
          sub(shown.length + ' sessions'),
          btn('Clear filters', () => {
            filters = {};
            calendar = '';
            render();
          }),
        )
      : '') +
    (shown.length
      ? historyGroups(shown.slice(0, limit), all)
      : empty('filter', 'No matching sessions', 'Try a wider date range or clear your filters.')) +
    (shown.length > limit
      ? btn(
          'Show more',
          () => {
            limit += 20;
            render();
          },
          'wide outline',
        )
      : '')
  );
}
function sessionView(id) {
  const s = logs().find((t) => t.id === id);
  if (!s) return;
  const copy = () => {
    const d = {
      ...blank(now()),
      title: s.title,
      type: s.snapshot.type,
      exercises: s.exercises
        .filter((x) => x.sets.length)
        .map((x) => {
          const { sets, form, comment, sourceId, equipment, load, allowZero, primary, dismissed, ...p } =
            x;
          return {
            ...p,
            id: uid(),
            setCount: sets.length,
            plannedCardioMinutes:
              x.modality === 'cardio' ? (sets.length * x.targetDurationMinSec) / 60 : 0,
          };
        }),
    };
    d.plannedCardioMinutes = sum(d.exercises, (x) => x.plannedCardioMinutes);
    return A.start(d);
  };
  return (
    title('Session', link('Edit', 'revise/' + id), 'history') +
    '<section class="sessionHero ' +
    (A.justSaved === s.id ? 'achieved' : '') +
    '"><div class="eyeline">' +
    icon(s.status === 'completed' ? 'check' : 'split') +
    esc(s.status) +
    ' · ' +
    clock(s.duration, true) +
    '</div><h2>' +
    esc(s.title) +
    '</h2>' +
    sub(fmt(s.date, 'full')) +
    sub(s.dayId ? 'Linked to ' + fmt(s.snapshot.date, 'year') : 'Unplanned') +
    '</section>' +
    totals(s) +
    (s.notes ? card(esc(s.notes)) : '') +
    sub(
      [
        s.difficulty,
        s.soreness ? 'Soreness ' + s.soreness : '',
        s.readiness !== 'unknown' ? s.readiness : '',
        s.energy ? 'Energy ' + s.energy : '',
        s.sleep ? 'Sleep ' + s.sleep : '',
        s.pain ? 'Discomfort' : '',
      ]
        .filter(Boolean)
        .join(' · '),
    ) +
    details(
      'Original plan · ' + s.snapshot.title,
      s.snapshot.exercises
        .map((x) => card('<strong>' + esc(x.name) + '</strong>' + sub(prescription(x)) + sub(x.notes)))
        .join('') || sub('No planned exercises.'),
    ) +
    section('Actual results') +
    s.exercises
      .map((x) =>
        card(
          '<div class="row">' +
            movementGlyph(x) +
            '<h3>' +
            esc(x.name) +
            '</h3></div><p></p>' +
            sub('Target · ' + prescription(x)) +
            sub(
              x.equipment +
                (weighted(x) ? ' · ' + x.load : '') +
                (x.form !== 'unknown' ? ' · Form ' + x.form : ''),
            ) +
            sub(x.comment) +
            x.sets
              .map(
                (r, i) =>
                  '<div class="line"><span>Set ' +
                  (i + 1) +
                  '</span><span><strong>' +
                  esc(
                    r.done ? '✓ ' + actual(x, r) : r.skipped ? 'Skipped · ' + r.skipped : 'Unchecked',
                  ) +
                  '</strong>' +
                  sub(extra(r)) +
                  '</span></div>',
              )
              .join('') +
            link('Exercise history', 'exercise/' + x.exerciseId),
        ),
      )
      .join('') +
    btn('Start as new workout', copy, 'primary wide') +
    link('Back to Today', 'today', 'wide') +
    btn(
      'Delete workout',
      () =>
        confirmAction(
          'Delete workout?',
          'This removes its sets, recalculates records and releases the scheduled date.',
          () => {
            db().sessions = db().sessions.filter((t) => t !== s);
            return commit('Deleted', 'history');
          },
          'Delete workout',
        ),
      'danger wide',
    )
  );
}
let chartNumber = 0;
// Observations are ordered by date. Use discrete bars for weeks and keep gaps for missing weeks.
function chart(label, points, bars = false) {
  const data = points.slice(-80);
  if (!data.length) return sub('No logged results in this period.');
  const last = data.length - 1,
    top = Math.max(0.01, ...data.map((p) => p[1]));
  const power = 10 ** Math.floor(Math.log10(top));
  const ceiling = Math.ceil(top / power) * power;
  const id = 'graph' + ++chartNumber,
    date = (i) => fmt(data[i][0], 'year');
  const index = (i) =>
    bars
      ? Math.round(
          (Date.parse(data[i][0] + 'T12:00:00Z') - Date.parse(data[0][0] + 'T12:00:00Z')) / 604800000,
        )
      : i;
  const coords = data.map(([, v], i) => [
    last ? 8 + (284 * index(i)) / Math.max(1, index(last)) : 150,
    121 - (111 * v) / ceiling,
  ]);
  const poly = coords.map((p) => p.join(',')).join(' ');
  const mark = (el, i) => {
    const root = el.closest('figure');
    const read = $('output', root);
    read.textContent = date(i) + ' · ' + number(data[i][1]);
    el.setAttribute('aria-valuetext', read.textContent);
    const dot = $('.cursor', root);
    dot.setAttribute('cx', coords[i][0]);
    dot.setAttribute('cy', coords[i][1]);
  };
  return (
    '<figure class="card plot"><figcaption><h3>' +
    esc(label) +
    '</h3><output aria-live="polite">' +
    date(last) +
    ' · ' +
    number(data[last][1]) +
    '</output></figcaption>' +
    '<div class="plotRow"><div class="scale"><span>' +
    number(ceiling) +
    '</span><span>' +
    number(ceiling / 2) +
    '</span><span>0</span></div><div class="graph"><svg role="img" aria-label="' +
    esc(label + ' from 0 to ' + number(ceiling) + '. Use the data table for exact results.') +
    '" viewBox="0 0 300 130" preserveAspectRatio="none">' +
    '<defs><linearGradient id="' +
    id +
    '" x2="0" y2="1"><stop stop-color="var(--graph-fill)" stop-opacity=".48"/><stop offset="1" stop-color="var(--graph-fill)" stop-opacity=".03"/></linearGradient></defs><path class="guide" d="M4 10H296M4 65.5H296M4 121H296"/>' +
    (bars
      ? coords
          .map(([x, y]) => {
            const width = Math.min(16, 190 / (1 + index(last)));
            return (
              '<rect class="bar" x="' +
              (x - width / 2) +
              '" y="' +
              y +
              '" width="' +
              width +
              '" height="' +
              (121 - y) +
              '" rx="3"/>'
            );
          })
          .join('')
      : last
        ? '<polygon points="8,121 ' +
          poly +
          ' 292,121" fill="url(#' +
          id +
          ')"/><polyline class="trend" points="' +
          poly +
          '"/>'
        : '') +
    coords
      .map(([x, y]) => '<circle cx="' + x + '" cy="' + y + '" r="' + (last > 25 ? 1.8 : 3.3) + '"/>')
      .join('') +
    '<circle class="cursor" cx="' +
    coords[last][0] +
    '" cy="' +
    coords[last][1] +
    '" r="5.5"/></svg>' +
    (last
      ? '<input type="range" min="0" max="' +
        last +
        '" step="1" value="' +
        last +
        '" aria-label="Inspect ' +
        esc(label) +
        '" aria-valuetext="' +
        date(last) +
        ' · ' +
        number(data[last][1]) +
        '" ' +
        bind((el) => mark(el, +el.value), 'input') +
        ' ' +
        bind((el, e) => {
          if (!bars) return;
          const r = el.getBoundingClientRect(),
            x = ((e.clientX - r.left) * 300) / r.width;
          const i = coords.reduce(
            (k, [a], j) => (Math.abs(a - x) < Math.abs(coords[k][0] - x) ? j : k),
            0,
          );
          el.value = i;
          mark(el, i);
        }, 'click') +
        '>'
      : '') +
    '</div></div><div class="axis">' +
    (last ? '<span>' + fmt(data[0][0]) + '</span>' : '') +
    '<span>' +
    fmt(data[last][0]) +
    '</span></div>' +
    sub(
      last
        ? (bars ? 'Logged weeks, starting Monday. ' : 'By logged entry. ') + 'Slide to inspect values.'
        : bars
          ? 'One week logged. Log another to compare.'
          : 'One observation. Log another to compare.',
    ) +
    details(
      'View data · ' + data.length + (points.length > 80 ? ' most recent' : ''),
      '<table><thead><tr><th scope="col">Date</th><th scope="col">' +
        esc(label) +
        '</th></tr></thead><tbody>' +
        data.map(([d, v]) => '<tr><td>' + esc(d) + '</td><td>' + number(v) + '</td></tr>').join('') +
        '</tbody></table>',
    ) +
    '</figure>'
  );
}
function distribution(muscles) {
  const entries = Object.entries(muscles).sort((a, b) => b[1] - a[1]);
  return entries.length
    ? card(
        entries
          .map(
            ([name, n]) =>
              '<div class="dist"><span>' +
              esc(name) +
              '</span><progress aria-label="' +
              esc(name) +
              ' working sets" value="' +
              n +
              '" max="' +
              entries[0][1] +
              '"></progress><b>' +
              n +
              '</b></div>',
          )
          .join(''),
      )
    : sub('No resistance sets in this period.');
}
let period = 'All',
  custom = {},
  focus = '';
const grouped = (list, get) => {
  const groups = new Map();
  for (const v of list) {
    const k = get(v);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(v);
  }
  return groups;
};
function progress() {
  const choices = { '7d': 7, '30d': 30, '12wk': 84, '6mo': 183, '1y': 365, All: null, Custom: null };
  const [from, to] =
    period === 'Custom'
      ? [custom.from, custom.to]
      : choices[period]
        ? [shift(now(), 1 - choices[period]), now()]
        : ['', ''];
  const sessions = logs().filter((s) => matches(s, from, to)),
    actual = stats(sessions);
  const p = program(),
    ds = p.days.filter((d) => matches(d, from, to)),
    ad = adherence(ds, db().sessions);
  const weekly = [...grouped([...sessions].reverse(), (s) => monday(s.date))].map(([k, vs]) => [
    k,
    stats(vs),
    vs.length,
  ]);
  const trends = [
    ['External volume · kg·reps', ([, a]) => a.volume],
    ['Cardio · min', ([, a]) => a.cardio],
    ['Workouts · sessions', ([, , n]) => n],
    ['Training time · min', ([, a]) => a.time / 60],
  ];
  const featured = actual.volume ? 0 : actual.cardio ? 1 : 2;
  const weeklyPlot = ([label, get]) =>
    chart(
      label,
      weekly.map((row) => [row[0], get(row)]),
      true,
    );
  const groups = grouped(
    sessions.flatMap((s) => s.exercises.filter((x) => x.sets.some((r) => eligible(x, r)))),
    identity,
  );
  const xs = [...groups.values()].map((g) => g[0]).sort((a, b) => a.name.localeCompare(b.name));
  const x = xs.find((x) => identity(x) === focus) || xs[0];
  return (
    title('Progress', link('Body log', 'metrics')) +
    '<div class="tabs period" role="group" aria-label="Date range">' +
    Object.keys(choices)
      .map((k) =>
        btn(
          k === 'Custom' ? icon('Plan') : k,
          () => {
            period = k;
            render();
          },
          k === period ? 'selected' : '',
          k === 'Custom' ? 'Custom' : k,
        ),
      )
      .join('') +
    '</div>' +
    (period === 'Custom'
      ? form(
          grid(
            field('From', 'from', from, 'date', 'required'),
            field('Through', 'to', to, 'date', 'required'),
          ),
          'Apply dates',
          (v) => {
            assert(v.from <= v.to, 'Check date order.');
            custom = v;
            render();
          },
        )
      : '') +
    sub(from ? fmt(from, 'year') + ' – ' + fmt(to, 'year') : 'All dates') +
    '<section class="card adherence">' +
    rings(
      [ad.target ? ad.done / ad.target : 0],
      'of plan',
      ad.target ? Math.round((100 * ad.done) / ad.target) + '%' : '—',
    ) +
    '<div class="grow"><h2>Scheduled progress</h2><strong>' +
    ad.done +
    ' / ' +
    ad.target +
    ' sessions</strong>' +
    sub(ad.partial + ' partial · ' + ad.skipped + ' skipped') +
    sub(number(sum(ds, (d) => d.plannedCardioMinutes)) + ' min planned cardio') +
    '</div></section>' +
    details(
      'By phase',
      list(
        [...grouped(ds, (d) => d.phase)]
          .map(([name, group]) => {
            const a = adherence(group, db().sessions);
            return line(name, a.done + ' / ' + a.target);
          })
          .join(''),
      ),
    ) +
    section('Logged · all programs') +
    (weekly.length ? weeklyPlot(trends[featured]) : '') +
    metric([
      ['Completed sessions', sessions.filter((s) => s.status === 'completed').length],
      ['Partial sessions', sessions.filter((s) => s.status === 'partial').length],
      ['Working sets', actual.sets],
      ['Actual cardio min', number(actual.cardio)],
      ['External kg·reps', number(actual.volume)],
      ['Training time', clock(actual.time, true)],
    ]) +
    (!sessions.length
      ? empty(
          'Progress',
          'Your trends start here',
          'Save a workout to see trends here.',
          link('View plan', 'plan', 'primary wide'),
        )
      : section('Exercise trends') +
        (x
          ? select(
              'Movement & equipment',
              'identity',
              xs.map((t) => [
                identity(t),
                t.name + ' · ' + t.equipment + (t.load === 'none' ? '' : ' · ' + t.load),
              ]),
              identity(x),
              bind((el) => {
                focus = el.value;
                render();
              }, 'change'),
            ) +
            analysis(sessions, x, false) +
            link('All-time exercise history', 'exercise/' + x.exerciseId, 'outline wide')
          : '') +
        section('Direct working sets') +
        distribution(actual.muscles) +
        sub(
          'One primary muscle per resistance set, including bodyweight core. Excludes warm-ups, holds, mobility and cardio.',
        ) +
        section('Training weeks') +
        sub('Weeks start Monday. Only weeks with logs appear.') +
        trends
          .filter((_, i) => i !== featured)
          .map(weeklyPlot)
          .join('') +
        details(
          'Weekly sets by muscle',
          weekly
            .map(([k, a]) =>
              card(
                '<b>' +
                  fmt(k, 'year') +
                  '</b>' +
                  Object.entries(a.muscles)
                    .map(([n, v]) => line(n, v))
                    .join(''),
              ),
            )
            .join(''),
        )) +
    details(
      'Counting rules',
      '<p>Schedule uses planned dates. Logs use actual dates and include checked work in partial sessions. Volume counts external kg × reps only. Per-hand loads count both weights for bilateral work. For unilateral work we add left and right reps, using a single side’s load. Machine settings are equipment-specific.</p>',
    )
  );
}
function analysis(sessions, x, full) {
  const ps = performances(sessions, x),
    r = records(ps);
  if (!ps.length) return '';
  const points = ps
    .map(({ s, sets }) => [
      s.date,
      Math.max(...sets.map((v) => (weighted(x) ? v.kg : timed(x) ? v.sec : v.reps))),
    ])
    .reverse();
  return (
    chart(
      weighted(x)
        ? 'Heaviest set · kg'
        : timed(x)
          ? 'Longest interval · sec'
          : 'Highest reps' + (x.perSide ? ' · left' : ''),
      points,
    ) +
    (weighted(x)
      ? metric([
          ['Heaviest kg', number(r.best)],
          ['Best set kg·reps', number(r.top)],
          ['Session kg·reps', number(r.sessionBest)],
          ['Max reps at top load', r.loads.get(r.best)],
        ]) +
        details(
          'Max reps by load',
          list([...r.loads].map(([kg, n]) => line(number(kg) + ' kg', n + ' reps')).join('')),
        )
      : '') +
    (strength(x)
      ? details(
          'Records & baseline',
          r.timeline
            .map(
              (t) =>
                '<p class="achievement">' +
                icon(t.label === 'PR' ? 'trophy' : 'aim') +
                ' <b>' +
                fmt(t.date, 'year') +
                ' · ' +
                t.label +
                '</b>' +
                sub(t.tags.join(' · ')) +
                '</p>',
            )
            .join(''),
        )
      : '') +
    list(
      ps
        .slice(0, full ? undefined : 2)
        .map(({ s, x, sets }, i) =>
          link(
            '<span class="grow"><b>' +
              (i === 0 ? 'Latest · ' : i === 1 ? 'Previous · ' : '') +
              fmt(s.date, 'year') +
              '</b>' +
              sub(sets.map((r) => actual(x, r)).join(', ')) +
              '</span>' +
              icon('next'),
            'session/' + s.id,
          ),
        )
        .join(''),
    )
  );
}
let search = {};
const unique = (xs, k) => [...new Set(xs.map((x) => x[k]))].sort();
function library() {
  const es = db()
    .exercises.slice()
    .sort((a, b) => a.name.localeCompare(b.name));
  const result = es.filter(
    (x) =>
      ['equipment', 'primary', 'modality'].every((k) => !search[k] || search[k] === x[k]) &&
      [x.name, x.aliases, x.sourceMuscles, x.equipment, x.primary]
        .join(' ')
        .toLowerCase()
        .includes(search.q?.toLowerCase() || ''),
  );
  const group = (items) =>
    list(
      items
        .map((e) =>
          link(
            movementGlyph(e) +
              '<span class="grow"><strong>' +
              esc(e.name) +
              '</strong>' +
              sub(e.primary + ' · ' + e.equipment) +
              '</span>' +
              icon('next'),
            'exercise/' + e.id,
          ),
        )
        .join(''),
    );
  return (
    title(
      'Exercises',
      ib('plus', 'New exercise', () => exerciseForm()),
      'more',
    ) +
    form(
      field('Search movements, muscles or aliases', 'q', search.q, 'search') +
        details(
          'Filter library',
          ['equipment', 'primary', 'modality']
            .map((k, i) =>
              select(
                ['Equipment', 'Primary muscle', 'Tracking type'][i],
                k,
                [['', 'All'], ...unique(es, k)],
                search[k],
              ),
            )
            .join(''),
        ),
      'Search',
      (v) => {
        search = v;
        render();
      },
    ) +
    section(
      result.length + ' results',
      btn('Clear', () => {
        search = {};
        render();
      }),
    ) +
    (result.length
      ? group(result.filter((e) => !e.archived))
      : empty('filter', 'No exercises found', 'Try another muscle or clear your filters.')) +
    details('Archived', group(result.filter((e) => e.archived))) +
    btn('Create exercise', () => exerciseForm(), 'outline wide')
  );
}
function exerciseForm(e) {
  sheet(e ? 'Edit exercise' : 'New exercise', () =>
    form(
      field('Name', 'name', e?.name, 'text', 'required') +
        field('Aliases', 'aliases', e?.aliases) +
        field('Equipment (use Dumbbells for per-hand)', 'equipment', e?.equipment, 'text', 'required') +
        (e
          ? sub('Tracking type · ' + e.modality + ' · create a new exercise for a different type.')
          : select('Tracking type', 'mode', modes)) +
        field('Primary muscle', 'primary', e?.primary, 'text', 'required') +
        field('Supporting muscles', 'secondary', e?.secondary) +
        area('Technique & safety', 'instructions', e?.instructions) +
        check('Allow unloaded machine at 0 kg', 'zero', e?.allowZero),
      'Save exercise',
      (v) => {
        assert(
          v.name.trim() && v.primary.trim() && v.equipment.trim(),
          'Enter a name, equipment and muscle.',
        );
        const next = {
          id: e?.id || uid(),
          name: v.name.trim(),
          aliases: v.aliases,
          primary: v.primary.trim(),
          secondary: v.secondary,
          equipment: v.equipment.trim(),
          modality: e?.modality || v.mode,
          archived: e?.archived || false,
          instructions: v.instructions,
          sourceMuscles: [v.primary, v.secondary].filter(Boolean).join(', '),
          allowZero: !!v.zero,
        };
        function save() {
          if (e) Object.assign(e, next);
          else db().exercises.push(next);
          return commit('Library saved', 'exercise/' + next.id);
        }
        if (db().exercises.some((t) => t !== e && t.name.toLowerCase() === next.name.toLowerCase()))
          return confirmAction('Similar name', 'An exercise with this name exists. Save anyway?', save);
        return save();
      },
    ),
  );
}
function exerciseView(id) {
  const e = lib(id);
  if (!e) return;
  const ss = logs(),
    xs = grouped(
      ss.flatMap((s) =>
        s.exercises.filter((x) => x.exerciseId === id && x.sets.some((r) => eligible(x, r))),
      ),
      identity,
    );
  return (
    title(
      'Exercise',
      btn('Edit', () => exerciseForm(e)),
      'library',
    ) +
    '<div class="identity">' +
    movementGlyph(e) +
    '<h2>' +
    esc(e.name) +
    '</h2></div>' +
    sub(e.aliases) +
    card(
      line('Primary', e.primary) +
        line('Supporting', e.secondary || '—') +
        line('Equipment', e.equipment) +
        line('Tracking', e.modality.replaceAll('_', ' ')) +
        '<p>' +
        esc(e.instructions) +
        '</p>',
    ) +
    section('All-time history') +
    ([...xs.values()]
      .map(
        ([x]) =>
          section(
            [x.equipment, x.load === 'none' ? '' : x.load, x.perSide ? 'per side' : '']
              .filter(Boolean)
              .join(' · '),
          ) + analysis(ss, x, true),
      )
      .join('') ||
      empty('trophy', 'No records yet', 'Checked working sets for this exercise will appear here.')) +
    btn(
      e.archived ? 'Restore exercise' : 'Archive exercise',
      () => {
        e.archived = !e.archived;
        return commit('Library updated');
      },
      'outline wide',
    ) +
    sub(
      'Existing plans and logs retain their original names. Archived movements are hidden from new selections.',
    )
  );
}
let measure = metrics[0];
function metricForm(m) {
  const notes = measure === metrics.at(-1);
  sheet(
    measure,
    () =>
      form(
        field('Date', 'date', m?.date || now(), 'date', 'required') +
          (notes
            ? ''
            : num(
                measure + (measure === metrics[0] ? ' · kg' : ' · cm'),
                'value',
                m?.value,
                0.01,
                10000,
                'any',
                'required',
              )) +
          area('Notes', 'notes', m?.notes),
        'Save measurement',
        (v) => {
          assert(!notes || v.notes.trim(), 'Enter a resting note.');
          const r = {
            id: m?.id || uid(),
            type: measure,
            date: v.date,
            value: notes ? null : +v.value,
            notes: v.notes,
          };
          if (m) Object.assign(m, r);
          else db().measurements.push(r);
          return commit('Saved locally');
        },
      ) +
      (m
        ? btn(
            'Delete entry',
            () =>
              confirmAction('Delete entry?', 'This action is permanent.', () => {
                db().measurements = db().measurements.filter((t) => t !== m);
                return commit('Entry deleted');
              }),
            'danger wide',
          )
        : ''),
  );
}
function body() {
  const xs = db()
      .measurements.filter((m) => m.type === measure)
      .sort(byDate),
    recent = xs.filter((m) => matches(m, shift(now(), -6), now()));
  const unit = measure === metrics[0] ? ' kg' : ' cm';
  return (
    title(
      'Body log',
      ib('plus', 'New measurement', () => metricForm()),
      'progress',
    ) +
    sub('Optional · stored on this device.') +
    select(
      'Measurement',
      'type',
      metrics,
      measure,
      bind((el) => {
        measure = el.value;
        render();
      }, 'change'),
    ) +
    btn('Add entry', () => metricForm(), 'primary wide') +
    (xs.length && measure !== metrics.at(-1)
      ? chart(
          measure + ' ·' + unit,
          xs.map((m) => [m.date, m.value]),
        ) +
        (recent.length
          ? line('Last 7 days · average', number(sum(recent, (m) => m.value) / recent.length) + unit)
          : '')
      : '') +
    (xs.length
      ? list(
          xs
            .reverse()
            .map((m) =>
              btn(
                '<span class="grow"><b>' +
                  fmt(m.date, 'year') +
                  '</b>' +
                  sub(m.notes) +
                  '</span>' +
                  esc(m.value === null ? '' : m.value + unit) +
                  icon('next'),
                () => metricForm(m),
              ),
            )
            .join(''),
        )
      : empty(
          'scale',
          'No entries yet',
          'Select a measurement and tap Add entry to log it on this device.',
        ))
  );
}
Object.assign(A.renderers, {
  history: historyView,
  session: sessionView,
  progress,
  library,
  exercise: exerciseView,
  metrics: body,
});
