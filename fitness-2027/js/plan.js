import { movementGlyph, badge, rings, empty } from './ui.js';
import {
  uid,
  clone,
  timed,
  strength,
  weighted,
  range,
  week,
  weeks,
  local,
  shift,
  diff,
  byDate,
  copyDay,
  moveStart,
  blank,
  cardio,
  workCount,
  adherence,
  stats,
  validDate,
  key,
  clock,
  sum,
  number,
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
  status,
  symbols,
  states,
  monthGrid,
} from './ui.js';

const days = () => program().days.slice().sort(byDate);
const on = (date) => program().days.find((d) => d.date === date);
const firstDate = () => {
  const d = days();
  return now() >= d[0].date && now() <= d.at(-1).date ? now() : d[0].date;
};
const total = (d) => sum(d.exercises, (x) => x.setCount);
export const target = (x) => x.setCount + ' × ' + x.rawTargetText;
export const prescription = (x) =>
  [
    target(x),
    x.targetLoadKg !== null ? x.targetLoadKg + ' kg' : '',
    x.targetRirMin !== null ? 'RIR ' + range(x.targetRirMin, x.targetRirMax) : '',
    x.restSec ? 'Rest ' + clock(x.restSec) : '',
  ]
    .filter(Boolean)
    .join(' · ');
export function preview(d) {
  return list(
    d.exercises
      .map((x, i) =>
        btn(
          movementGlyph(x) +
            '<span class="grow"><strong>' +
            esc(x.name) +
            '</strong>' +
            sub(x.sourceMuscles) +
            '</span><span class="target">' +
            esc(target(x)) +
            '</span>' +
            icon('next'),
          () =>
            sheet(
              x.name,
              () =>
                '<div class="row">' +
                movementGlyph(x) +
                '<p>' +
                esc(x.sourceMuscles) +
                '</p></div>' +
                card('<b>' + esc(prescription(x)) + '</b><p>' + esc(x.notes) + '</p>') +
                '<p>' +
                esc(lib(x.exerciseId).instructions) +
                '</p>' +
                link('Exercise history & records', 'exercise/' + x.exerciseId, 'outline wide'),
            ),
        ),
      )
      .join(''),
  );
}
const rough = (d) =>
  Math.round(
    (d.type === 'lifting' ? 7 : 0) +
      sum(
        d.exercises,
        (x) =>
          (x.setCount * (x.targetDurationMinSec ?? 40) * (x.perSide ? 2 : 1)) / 60 +
          (Math.max(0, x.setCount - 1) * (x.restSec || 0)) / 60,
      ) +
      d.exercises.length,
  );
const targets = (d) =>
  [
    ...new Set(
      d.exercises
        .filter((x) => x.modality !== 'cardio')
        .map((x) => lib(x.exerciseId)?.primary)
        .filter(Boolean),
    ),
  ].join(' · ');
function estimate(d) {
  return d.exercises.length
    ? '<div class="facts"><span>' +
        icon('gym') +
        d.exercises.length +
        (d.exercises.length === 1 ? ' exercise' : ' exercises') +
        '</span><span>' +
        icon('clock') +
        '~' +
        rough(d) +
        ' min</span></div>'
    : '';
}
function sessionLink(s) {
  return link(
    '<span class="grow"><strong>' +
      esc(s.title) +
      '</strong>' +
      sub(fmt(s.date, 'year') + ' · ' + s.status + ' · ' + clock(s.duration, true)) +
      '</span>' +
      icon('next'),
    'session/' + s.id,
  );
}
const stateName = (d) =>
  d && status(d) === 'planned' && d.date < now()
    ? 'Overdue'
    : {
        planned: d?.type === 'cardio' ? 'Cardio' : 'Scheduled',
        draft: 'In progress',
        completed: 'Completed',
        partial: 'Partial',
        rest: 'Recovery',
        skipped: 'Skipped',
      }[status(d)] || 'Unscheduled';
const symbol = (d) =>
  ({
    draft: 'play',
    completed: 'check',
    partial: 'split',
    skipped: 'skip',
    rest: 'leaf',
    planned: d?.date < now() ? 'missed' : d?.type === 'cardio' ? 'run' : 'gym',
  })[status(d)] || '';
function hero(d, next = false) {
  const s = linked(d),
    w = week(program(), d.date),
    isRest = d.type === 'rest',
    over = stateName(d) === 'Overdue';
  const tag = next ? 'Up next · ' + fmt(d.date, 'year') : (w > 0 ? 'Week ' + w + ' · ' : '') + d.phase;
  const action = next
    ? link('View workout ' + icon('arrow'), 'day/' + d.id, 'heroButton')
    : s
      ? link(
          s.status === 'draft' ? icon('play') + 'Resume workout' : 'View session ' + icon('arrow'),
          s.status === 'draft' ? 'active' : 'session/' + s.id,
          'heroButton',
        )
      : isRest
        ? link('View plan ' + icon('arrow'), 'plan/' + d.date, 'heroButton')
        : d.skipped
          ? link('Review day', 'day/' + d.id, 'heroButton')
          : draft()
            ? link(icon('play') + 'Resume workout', 'active', 'heroButton')
            : btn(icon('play') + 'Start workout', () => A.start(d, true), 'heroButton');
  return (
    '<section class="hero ' +
    (isRest ? 'restDay' : d.type) +
    '"><div class="eyeline">' +
    icon('Plan') +
    esc(tag) +
    '</div><h2>' +
    esc(d.title) +
    '</h2>' +
    (s && !next ? '<div class="sessionState">' + icon(symbol(d)) + stateName(d) + '</div>' : '') +
    (isRest ? '<p>Gentle movement is optional.</p>' : estimate(d)) +
    action +
    '</section>' +
    (over && !next
      ? notice(
          '<div class="between"><b>Overdue</b>' +
            btn('Reschedule', () => transfer(d, 'move'), 'outline') +
            '</div>',
        )
      : '') +
    (d.skipped && !next ? notice('Skipped · ' + esc(d.skipped)) : '')
  );
}
function trainingInfo(d, fromToday = false) {
  if (!d) return '';
  if (d.type === 'rest')
    return card(
      '<h3>Recovery</h3><p>' +
        esc(d.notes || 'Rest and recharge today.') +
        '</p>' +
        btn('Start empty workout', () => A.start(), 'outline wide'),
    );
  const meta = [
    total(d) + ' sets',
    d.rirMin === null ? '' : 'RIR ' + range(d.rirMin, d.rirMax),
    cardio(d) ? number(cardio(d)) + ' min cardio' : '',
  ].filter(Boolean);
  return (
    section(
      'Exercises',
      fromToday ? link('Plan day' + icon('next'), 'day/' + d.id, 'small') : badge(symbol(d)),
    ) +
    '<div class="targets">' +
    esc(meta.join(' · ')) +
    sub(targets(d)) +
    '</div>' +
    preview(d) +
    (d.notes ? '<p>' + esc(d.notes) + '</p>' : '') +
    details(
      'Training guidance & rest',
      (d.type === 'lifting'
        ? '<p>Warm up for 5–10 minutes and practice with a light load. Do cardio after lifting. RIR means clean repetitions left in reserve.</p>'
        : '') +
        d.exercises
          .map((x) => '<p><b>' + esc(x.name) + '</b>' + sub(prescription(x)) + sub(x.notes) + '</p>')
          .join('') +
        '<p>Repeat a week or reduce sets if needed. Stop for pain, dizziness or unusual breathlessness and seek medical advice.</p>',
    )
  );
}
function dayBody(d) {
  return (
    (linked(d) ? '' : '<div class="dayState">' + icon(symbol(d)) + stateName(d) + '</div>') +
    hero(d) +
    trainingInfo(d)
  );
}
function strip(date, base, choose) {
  return (
    '<div class="week" role="group" aria-label="Select training day">' +
    Array.from({ length: 7 }, (_, i) => {
      const k = shift(base, i),
        d = on(k),
        mark = symbol(d),
        today = k === now();
      return btn(
        '<span>' +
          local(k).toLocaleDateString('en-US', { weekday: 'short' }) +
          '</span><b>' +
          local(k).getDate() +
          '</b><i>' +
          (mark ? icon(mark) : '') +
          '</i>',
        () => choose(k),
        [
          today ? 'present' : '',
          k === date ? 'selected' : '',
          stateName(d) === 'Overdue' ? 'late' : '',
        ].join(' '),
        (today ? 'Today, ' : '') + fmt(k, 'year') + ' · ' + stateName(d),
      );
    }).join('') +
    '</div>'
  );
}
function summary(ds, base, all) {
  const a = adherence(ds, db().sessions),
    actual = stats(
      logs().filter((s) =>
        all ? s.programId === program().id : s.date >= base && s.date <= shift(base, 6),
      ),
    );
  const groups = [
    ['Workouts', a.done, a.target],
    ['Strength sets', actual.sets, sum(ds, workCount)],
    ['Cardio', actual.cardio, sum(ds, cardio), ' min'],
  ];
  const pct = a.target ? Math.round((a.done * 100) / a.target) + '%' : '—';
  return (
    section(
      all
        ? 'Program progress'
        : base <= now() && shift(base, 6) >= now()
          ? 'This week'
          : fmt(base) + ' – ' + fmt(shift(base, 6)),
      link('View progress' + icon('next'), 'progress', 'small'),
    ) +
    '<section class="card summary">' +
    rings(
      groups.map(([, n, t]) => (t ? n / t : 0)),
      'done',
      pct,
    ) +
    '<div class="grow">' +
    groups
      .map(
        ([name, n, t, unit = ''], i) =>
          '<div class="legend r' +
          i +
          '"><i></i><span>' +
          name +
          '</span><b>' +
          number(n) +
          '<em> / ' +
          number(t) +
          unit +
          '</em></b></div>',
      )
      .join('') +
    '</div></section>'
  );
}
function todayView(route) {
  const date = validDate(route) ? route : now(),
    ds = days(),
    p = program(),
    d = on(date);
  const w = week(p, date),
    base = shift(p.startDate, (w - 1) * 7),
    wd = ds.filter((t) => week(p, t.date) === w);
  const next = ds.find((t) => t.date > date && status(t) === 'planned'),
    last = logs()[0],
    a = adherence(ds, db().sessions);
  const overdue = ds.filter((t) => t.date < now() && t !== d && status(t) === 'planned').reverse();
  const choose = (k) => go(k === now() ? 'today' : 'today/' + k);
  const dateLabel = local(date).toLocaleDateString('en-US', {
    month: config().dateStyle,
    weekday: 'long',
    day: 'numeric',
    ...(date.slice(0, 4) !== now().slice(0, 4) ? { year: 'numeric' } : {}),
  });
  return (
    '<header class="todayTop"><div class="grow"><h1>' +
    (date === now() ? 'Today' : 'Training') +
    '</h1>' +
    btn(
      esc(dateLabel) + icon('down'),
      () =>
        sheet(
          'Training date',
          () =>
            monthGrid(
              date,
              (k) => [symbols[status(on(k))], states(on(k))],
              choose,
              (t) => choose(key(t)),
            ) +
            form(field('Go to date', 'date', date, 'date', 'required'), 'View day', (v) =>
              choose(v.date),
            ) +
            btn('Back to today', () => choose(now()), 'wide'),
        ),
      'dateButton',
    ) +
    '</div>' +
    link(icon('settings'), 'settings', 'ico ambient', 'Settings') +
    '</header>' +
    strip(date, base, choose) +
    (!d ? '<p class="noneToday">No workout scheduled' + (date === now() ? ' today' : '') + '</p>' : '') +
    (d || next
      ? hero(d || next, !d)
      : empty(
          'Plan',
          'No upcoming dates',
          'Extend the program or change its start date.',
          link('View plan', 'plan', 'primary'),
        )) +
    (!d
      ? actions(
          btn('Start empty workout', () => A.start(), 'soft'),
          btn('Change start date', () => shiftDialog(p)),
        )
      : '') +
    summary(wd.length ? wd : ds, base, !wd.length) +
    (d ? trainingInfo(d, true) : next ? section('Next session') + list(agenda(next)) : '') +
    (d && next ? section('Up next') + list(agenda(next)) : '') +
    (last ? section('Last session') + list(sessionLink(last)) : '') +
    (date === now() && overdue.length
      ? details(
          'Overdue · ' + overdue.length,
          sub('Open a day to train, move or skip it.') + list(overdue.map(agenda).join('')),
        )
      : '') +
    section('Your program', link('View plan' + icon('next'), 'plan', 'small')) +
    card(
      '<h3>' +
        esc(p.title) +
        '</h3>' +
        sub(a.done + ' / ' + a.target + ' sessions · ' + weeks(p) + ' weeks') +
        '<progress aria-label="Program completion" max="' +
        Math.max(1, a.target) +
        '" value="' +
        a.done +
        '"></progress>',
    ) +
    actions(
      d && d.type !== 'rest' ? btn('Start empty workout', () => A.start(), 'outline') : '',
      link('Saved routines', 'programs', 'outline'),
    ) +
    (date !== now() ? link('Back to today', 'today', 'wide') : '') +
    A.reminder()
  );
}
function agenda(d) {
  return link(
    '<div class="dayStamp">' +
      local(d.date).toLocaleDateString('en-US', { weekday: 'short' }) +
      '<b>' +
      local(d.date).getDate() +
      '</b></div><span class="grow"><strong>' +
      esc(d.title) +
      '</strong>' +
      sub(fmt(d.date, 'year') + ' · ' + stateName(d)) +
      (d.type === 'rest'
        ? ''
        : sub(
            d.exercises.length +
              ' exercises · ' +
              total(d) +
              ' sets · ' +
              number(cardio(d)) +
              ' min cardio',
          )) +
      '</span>' +
      icon('next'),
    'day/' + d.id,
  );
}
let query = '',
  month = false,
  overview = false;
function roadmap(ds, p, nav) {
  return [...new Set(ds.map((d) => d.phase))]
    .map(
      (name) =>
        section(name) +
        list(
          [...new Set(ds.filter((t) => t.phase === name).map((t) => week(p, t.date)))]
            .map((n) => {
              const span = ds.filter((t) => week(p, t.date) === n && t.phase === name);
              const a = adherence(span, db().sessions);
              return btn(
                '<span class="grow"><b>Week ' +
                  n +
                  '</b>' +
                  sub(
                    fmt(span[0].date) +
                      ' – ' +
                      fmt(span.at(-1).date) +
                      ' · ' +
                      number(sum(span, cardio)) +
                      ' min cardio',
                  ) +
                  '</span>' +
                  a.done +
                  ' / ' +
                  a.target +
                  icon('next'),
                () => {
                  overview = false;
                  nav(span[0].date);
                },
              );
            })
            .join(''),
        ),
    )
    .join('');
}
function planBar(ds) {
  const a = adherence(ds, db().sessions);
  return (
    '<progress aria-label="Plan progress" value="' +
    a.done +
    '" max="' +
    Math.max(1, a.target) +
    '"></progress><span>' +
    a.done +
    ' / ' +
    a.target +
    ' sessions</span>'
  );
}
function planView(id) {
  const p = program(),
    date = validDate(id) ? id : firstDate(),
    w = week(p, date),
    base = shift(p.startDate, (w - 1) * 7),
    ds = days(),
    all = weeks(p);
  const weekDates = ds.filter((d) => week(p, d.date) === w);
  const phases = [...new Set(ds.map((d) => d.phase))];
  const nav = (k) => go('plan/' + k);
  return (
    title('Plan', link('Programs' + icon('next'), 'programs')) +
    '<section class="planHero"><div class="eyeline">' +
    icon('layers') +
    weeks(p) +
    ' weeks · ' +
    esc(on(date)?.phase || 'Training') +
    '</div><h2>' +
    esc(p.title) +
    '</h2>' +
    (p.goals ? '<p>' + esc(p.goals) + '</p>' : '') +
    planBar(ds) +
    '</section>' +
    '<div class="tabs">' +
    ['Week', 'Month', 'Search', 'Overview']
      .map((t, i) =>
        btn(
          t,
          () => {
            month = i === 1;
            overview = i === 3;
            query = i === 2 ? ' ' : '';
            render();
          },
          (overview ? 3 : query ? 2 : month ? 1 : 0) === i ? 'selected' : '',
        ),
      )
      .join('') +
    '</div>' +
    (overview
      ? roadmap(ds, p, nav)
      : query
        ? form(
            field('Exercise, muscle, equipment, date or phase', 'q', query.trim(), 'search'),
            'Search plan',
            (v) => {
              query = v.q || ' ';
              render();
            },
          ) +
          list(
            ds
              .filter((d) =>
                [
                  d.title,
                  d.date,
                  d.phase,
                  ...d.exercises.flatMap((x) => [
                    x.name,
                    x.sourceMuscles,
                    lib(x.exerciseId).equipment,
                    lib(x.exerciseId).primary,
                  ]),
                ]
                  .join(' ')
                  .toLowerCase()
                  .includes(query.trim().toLowerCase()),
              )
              .map(agenda)
              .join('') || '<p>No matches.</p>',
          )
        : (month
            ? monthGrid(
                date,
                (k) => [symbols[status(on(k))], states(on(k))],
                (k) => (on(k) ? go('day/' + on(k).id) : newDay(k)),
                (t) => nav(key(t)),
              ) + sub('● Planned   ▶︎ Active   ✓ Completed   ◐ Partial   – Skipped   R Rest')
            : '') +
          grid(
            select(
              'Phase',
              'phase',
              phases,
              on(date)?.phase,
              bind((el) => nav(ds.find((d) => d.phase === el.value).date), 'change'),
            ),
            select(
              'Training week',
              'week',
              [...new Set([...ds.map((d) => week(p, d.date)), w])]
                .sort((a, b) => a - b)
                .map((n) => [
                  n,
                  (n < 1 ? 'Earlier' : n > all ? 'Later' : 'Week ' + n) +
                    ' · ' +
                    fmt(shift(p.startDate, (n - 1) * 7)),
                ]),
              w,
              bind((el) => nav(shift(p.startDate, (+el.value - 1) * 7)), 'change'),
            ),
          ) +
          '<div class="navdate between">' +
          ib('back', 'Previous week', () => nav(shift(base, -7))) +
          '<div>' +
          (w < 1 ? 'Before program' : w > all ? 'After program' : 'Week ' + w + ' of ' + all) +
          sub(fmt(base) + ' – ' + fmt(shift(base, 6), 'year')) +
          '</div>' +
          ib('next', 'Next week', () => nav(shift(base, 7))) +
          '</div>' +
          list(weekDates.map(agenda).join('') || '<p>No dates in this week.</p>') +
          actions(
            btn('Add date', () => newDay(date), 'outline'),
            weekDates.length ? btn('Repeat week', () => repeat(p, weekDates, base), 'outline') : '',
          ) +
          actions(
            btn('Edit phase', () => phaseEdit(p, weekDates[0] || ds[0])),
            btn('Duration', () => duration(p)),
            btn('Shift start', () => shiftDialog(p)),
          ))
  );
}
function dayView(id) {
  const d = days().find((d) => d.id === id);
  if (!d) return;
  return (
    title(
      'Plan day',
      btn('Copy', () => transfer(d, 'copy')),
      'plan/' + d.date,
    ) +
    sub(
      fmt(d.date, 'full') +
        ' · ' +
        d.phase +
        (week(program(), d.date) > 0 ? ' · Week ' + week(program(), d.date) : ' · Earlier date'),
    ) +
    (d.date !== d.originalDate ? sub('Originally ' + fmt(d.originalDate, 'year')) : '') +
    dayBody(d) +
    (!linked(d)
      ? actions(
          link('Edit day', 'edit/' + id, 'outline'),
          btn('Move or swap', () => transfer(d, 'move'), 'outline'),
        ) +
        (d.type === 'rest'
          ? ''
          : btn(
              d.skipped ? 'Undo skip' : 'Skip day',
              () => {
                if (d.skipped) {
                  d.skipped = '';
                  return commit('Restored plan day');
                }
                sheet('Skip this day', () =>
                  form(field('Reason', 'reason', '', 'text', 'required'), 'Skip day', (v) => {
                    assert(v.reason.trim(), 'Enter a reason.');
                    d.skipped = v.reason;
                    return commit('Day skipped');
                  }),
                );
              },
              'wide',
            ))
      : notice('This date is linked to a workout. Copy it to customize a new date.')) +
    btn('Save as routine', () => saveRoutine(d), 'wide') +
    btn('Start as unplanned copy', () => A.start(d), 'wide')
  );
}

function changePreview(p, changes, label, apply, conflicts = [], blocked = false) {
  sheet(
    'Review changes',
    () =>
      '<h3>' +
      esc(label) +
      '</h3><p>' +
      changes.length +
      ' dates · Logged and active days stay linked.</p>' +
      (blocked
        ? notice('A date is locked or duplicated. Choose other dates.')
        : conflicts.length
          ? notice('Replace these scheduled days? ' + esc(conflicts.join(', ')))
          : '') +
      details('Dates and titles', changes.map((v) => '<p>' + esc(v) + '</p>').join(''), true) +
      (blocked
        ? ''
        : btn(
            conflicts.length ? 'Overwrite listed days' : 'Apply changes',
            () => {
              apply();
              p.days.sort(byDate);
              query = '';
              return commit('Schedule saved', 'plan/' + p.startDate);
            },
            'primary wide',
          )),
  );
}
function assign(p, items, label, remove = []) {
  const hits = items
    .map((d) => p.days.find((t) => t.date === d.date && !remove.includes(t)))
    .filter(Boolean);
  const blocked =
    hits.some(linked) ||
    remove.some(linked) ||
    items.some((t) => !validDate(t.date)) ||
    new Set(items.map((t) => t.date)).size !== items.length;
  changePreview(
    p,
    items.map((d) => d.date + ' · ' + d.title),
    label,
    () => {
      p.days = p.days.filter((d) => !hits.includes(d) && !remove.includes(d)).concat(items);
      for (const d of items) if (d.date < p.startDate) p.startDate = d.date;
    },
    hits.map((d) => d.date + ' ' + d.title),
    blocked,
  );
}
function transfer(d, mode) {
  const p = program();
  sheet(mode === 'copy' ? 'Copy workout' : 'Reschedule', () =>
    form(
      field('Destination', 'date', shift(d.date, 7), 'date', 'required') +
        (mode === 'move' ? select('Action', 'action', ['Move', 'Swap']) : ''),
      'Preview',
      (v) => {
        assert(v.date !== d.date, 'Choose a different date.');
        if (mode === 'copy') return assign(p, [copyDay(d, v.date)], 'Copy to ' + v.date);
        const t = on(v.date);
        if (v.action === 'Swap') {
          assert(t, 'Choose an existing plan day to swap.');
          assign(
            p,
            [
              { ...d, date: t.date },
              { ...t, date: d.date },
            ],
            'Swap dates',
            [d, t],
          );
        } else assign(p, [{ ...d, date: v.date }], 'Move from ' + d.date, [d]);
      },
    ),
  );
}
export function shiftDialog(p) {
  sheet('Change start date', () =>
    form(
      field('New start', 'date', p.startDate, 'date', 'required') +
        sub('Moves every unlinked date by the same number of days. Logged dates stay fixed.'),
      'Preview',
      (v) => {
        const next = moveStart(p, v.date, linked);
        const collisions = next.days.filter((d, i, a) => a.findIndex((t) => t.date === d.date) !== i);
        changePreview(
          p,
          next.days.map(
            (d) =>
              p.days.find((t) => t.id === d.id).date +
              ' → ' +
              d.date +
              ' · ' +
              d.title +
              (linked(d) ? ' (locked)' : ''),
          ),
          'Shift by ' + diff(v.date, p.startDate) + ' days',
          () => Object.assign(p, next),
          [],
          !!collisions.length || next.days.some((t) => !validDate(t.date)),
        );
      },
    ),
  );
}
function repeat(p, ds, base) {
  sheet('Repeat training week', () =>
    form(
      field('First day of copy', 'date', shift(days().at(-1).date, 1), 'date', 'required') +
        num('Number of copies', 'copies', 1, 1, 104, 1, 'required') +
        field('Phase', 'phase', ds[0].phase, 'text', 'required'),
      'Preview',
      (v) => {
        assert(v.phase.trim(), 'Name your phase.');
        assign(
          p,
          Array.from({ length: +v.copies }, (_, i) =>
            ds.map((d) => ({
              ...copyDay(d, shift(v.date, i * 7 + diff(d.date, base))),
              phase: v.phase,
            })),
          ).flat(),
          'Repeat or extend',
        );
      },
    ),
  );
}
function phaseEdit(p, d) {
  const phase = days().filter((t) => t.phase === d.phase);
  sheet(
    'Edit phases',
    () =>
      form(
        field('Phase title', 'name', d.phase, 'text', 'required') +
          grid(
            field('From', 'from', phase[0].date, 'date', 'required'),
            field('Through', 'to', phase.at(-1).date, 'date', 'required'),
          ) +
          check('Reduce three-set strength targets to two', 'reduce'),
        'Preview',
        (v) => {
          const ds = days().filter((t) => !linked(t) && t.date >= v.from && t.date <= v.to);
          assert(ds.length && v.name.trim(), 'Select unlinked days and enter a title.');
          changePreview(
            p,
            ds.map((d) => d.date + ' · ' + d.title),
            v.name,
            () =>
              ds.forEach((t) => {
                t.phase = v.name;
                if (v.reduce)
                  t.exercises.forEach((x) => {
                    if (strength(x) && x.setCount === 3) x.setCount = 2;
                  });
              }),
          );
        },
      ) +
      btn(
        'Repeat entire phase',
        () =>
          assign(
            p,
            phase.map((t) => copyDay(t, shift(days().at(-1).date, 1 + diff(t.date, phase[0].date)))),
            'Append ' + d.phase,
          ),
        'wide outline',
      ),
  );
}
function newDay(date) {
  sheet('Add date', () =>
    form(
      field('Plan date', 'date', date, 'date', 'required') +
        select('Start from', 'routine', [
          ['', 'Blank recovery day'],
          ...db()
            .routines.filter((r) => !r.archived)
            .map((r) => [r.id, r.title]),
        ]),
      'Preview',
      (v) => {
        const r = db().routines.find((r) => r.id === v.routine);
        assign(program(), [r ? copyDay(r, v.date) : blank(v.date)], 'Add date, then edit from Plan');
      },
    ),
  );
}
function schedule(r) {
  sheet('Schedule routine', () =>
    form(
      grid(
        field('From', 'from', program().startDate, 'date', 'required'),
        field('Through', 'to', '', 'date'),
      ) +
        sub('Leave Through empty for one date. Otherwise choose repeat days.') +
        grid(...['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((n, i) => check(n, 'd' + i))) +
        field('Phase', 'phase', r.phase, 'text', 'required'),
      'Preview dates',
      (v) => {
        const span = v.to ? diff(v.to, v.from) : 0;
        assert(
          span >= 0 && span <= 3660 && v.phase.trim(),
          'Choose a valid period up to ten years and name the phase.',
        );
        const dates = Array.from({ length: span + 1 }, (_, i) => shift(v.from, i)).filter(
          (t) => !span || v['d' + local(t).getDay()],
        );
        assert(dates.length, 'Select at least one applicable weekday.');
        assign(
          program(),
          dates.map((t) => ({ ...copyDay(r, t), phase: v.phase })),
          'Schedule ' + r.title,
        );
      },
    ),
  );
}
function duration(p) {
  const n = weeks(p);
  sheet('Program duration', () =>
    form(
      num('Weeks from start', 'count', n, 1, Math.max(n, 520), 1, 'required') +
        sub(
          'Extending adds recovery dates. Shortening removes dates beyond the new end. Linked sessions are protected.',
        ),
      'Preview',
      (v) => {
        const count = +v.count;
        assert(count !== n, 'Choose a different duration.');
        const remove = p.days.filter((d) => week(p, d.date) > count);
        const add =
          count > n
            ? Array.from({ length: (count - n) * 7 }, (_, i) => ({
                ...blank(shift(p.startDate, 7 * n + i)),
                phase: p.days.at(-1).phase,
              }))
            : [];
        assert(remove.length < p.days.length, 'Keep at least one date in the program.');
        changePreview(
          p,
          [
            ...remove.map((d) => 'Remove ' + d.date + ' · ' + d.title),
            ...add.map((d) => 'Add ' + d.date + ' · Recovery'),
          ],
          count + ' weeks',
          () => {
            p.days = p.days.filter((d) => !remove.includes(d)).concat(add);
          },
          remove.map((d) => d.date),
          remove.some(linked) || add.some((d) => !validDate(d.date)),
        );
      },
    ),
  );
}
function programForm(p, duplicate = false) {
  const edit = p && !duplicate;
  sheet(edit ? 'Edit program' : duplicate ? 'Duplicate program' : 'Blank program', () =>
    form(
      field('Program title', 'name', duplicate ? p.title + ' copy' : p?.title, 'text', 'required') +
        area('Goals', 'goals', p?.goals) +
        (!edit ? field('Start date', 'date', p?.startDate || now(), 'date', 'required') : '') +
        (!p
          ? num('Weeks', 'weeks', 4, 1, 520, 1, 'required') +
            sub('Start with rest dates. Assign a routine to the weekdays you want to train.')
          : '') +
        (edit ? sub('Use Repeat week to extend. Change individual days in Plan.') : '') +
        (draft() && !edit ? notice('Switching programs keeps the current draft.') : ''),
      edit ? 'Save program' : 'Preview',
      (v) => {
        assert(v.name.trim(), 'Name your program.');
        if (edit) {
          p.title = v.name;
          p.goals = v.goals;
          return commit('Program saved');
        }
        const ds = p
          ? p.days.map((d) => copyDay(d, shift(v.date, diff(d.date, p.startDate))))
          : Array.from({ length: 7 * v.weeks }, (_, i) => blank(shift(v.date, i)));
        const next = {
          title: v.name,
          goals: v.goals,
          id: uid(),
          startDate: v.date,
          originalStartDate: v.date,
          days: ds,
          archived: false,
        };
        changePreview(
          next,
          ds.map((d) => d.date + ' · ' + d.title),
          'Create and activate ' + v.name,
          () => {
            db().programs.push(next);
            config().active = next.id;
          },
          [],
          ds.some((d) => !validDate(d.date)),
        );
      },
    ),
  );
}
function programs() {
  return (
    title(
      'Programs',
      ib('plus', 'New program', () => programForm()),
      'plan',
    ) +
    db()
      .programs.map((p) =>
        card(
          '<h3>' +
            esc(p.title) +
            '</h3>' +
            sub(
              (p.archived ? 'Archived' : p === program() ? 'Active' : 'Available') +
                ' · ' +
                weeks(p) +
                ' weeks · ' +
                fmt(p.startDate, 'year'),
            ) +
            sub(p.goals) +
            actions(
              p !== program()
                ? btn(
                    'Activate',
                    () =>
                      confirmAction(
                        'Activate program?',
                        draft()
                          ? 'Your active workout will stay linked to its original program.'
                          : 'Your logs will be retained.',
                        () => {
                          config().active = p.id;
                          p.archived = false;
                          return commit('Active program changed', 'plan');
                        },
                      ),
                    'primary',
                  )
                : link('Open', 'plan', 'primary'),
              btn('Edit', () => programForm(p)),
              btn('Duplicate', () => programForm(p, true)),
            ) +
            (p !== program() && !p.archived
              ? btn('Archive', () => {
                  p.archived = true;
                  return commit('Archived');
                })
              : ''),
        ),
      )
      .join('') +
    btn('Create blank program', () => programForm(), 'outline wide') +
    section('Routines', link(icon('plus') + 'New', 'routine/new')) +
    (db().routines.length
      ? db()
          .routines.map((r) =>
            card(
              '<h3>' +
                esc(r.title) +
                '</h3>' +
                sub(r.archived ? 'Archived' : r.exercises.length + ' exercises') +
                actions(
                  ...(r.archived
                    ? []
                    : [
                        btn('Start', () => A.start(r), 'primary'),
                        btn('Schedule', () => schedule(r), 'outline'),
                      ]),
                  link('Edit', 'routine/' + r.id),
                  btn(r.archived ? 'Restore' : 'Archive', () => {
                    r.archived = !r.archived;
                    return commit('Routine updated');
                  }),
                ),
            ),
          )
          .join('')
      : notice(
          'Save a plan day as a routine or create your own. Assign one date or a recurring schedule.',
        ))
  );
}
function saveRoutine(d) {
  sheet('Save routine', () =>
    form(field('Name', 'title', d.title, 'text', 'required'), 'Save routine', (v) => {
      assert(v.title.trim(), 'Name your routine.');
      db().routines.push({ ...copyDay(d, d.date), title: v.title, archived: false });
      return commit('Routine saved', 'programs');
    }),
  );
}

export function pickExercise(callback, like) {
  const options = db()
    .exercises.filter((e) => !e.archived && (!like || like.modality === e.modality))
    .sort((a, b) => a.name.localeCompare(b.name));
  sheet(
    like ? 'Replace exercise' : 'Add exercise',
    () =>
      field(
        'Search name, alias, muscle or equipment',
        'search',
        '',
        'search',
        bind((el) => {
          dialogList().forEach((item, i) => {
            const x = options[i];
            item.hidden = ![x.name, x.aliases, x.primary, x.equipment, x.sourceMuscles]
              .join(' ')
              .toLowerCase()
              .includes(el.value.toLowerCase());
          });
          $('#noChoices').hidden = [...dialogList()].some((el) => !el.hidden);
        }, 'input'),
      ) +
      sub(
        like
          ? 'Same tracking type. Check the target and equipment before replacing.'
          : 'Choose a movement to set your targets.',
      ) +
      '<div id="choices">' +
      options
        .map(
          (e) =>
            '<div>' +
            btn(
              movementGlyph(e) +
                '<span class="grow">' +
                esc(e.name) +
                sub(e.primary + ' · ' + e.equipment) +
                '</span>' +
                icon('plus'),
              () => callback(e),
              'left wide',
            ) +
            '</div>',
        )
        .join('') +
      '</div><p id="noChoices" hidden>No matching movements. Try a shorter name.</p>' +
      link('Manage exercise library', 'library', 'wide'),
  );
  function dialogList() {
    return document.querySelectorAll('#choices>div');
  }
}
export function itemForm(e, done, x = null, day = null, live = false) {
  const duration = timed(e),
    isCardio = e.modality === 'cardio',
    unit = isCardio ? 'min' : duration ? 'sec' : 'reps',
    scale = isCardio ? 60 : 1;
  const a = duration ? (x ? x.targetDurationMinSec / scale : '') : x?.targetRepMin;
  const b = duration ? (x ? x.targetDurationMaxSec / scale : '') : x?.targetRepMax;
  sheet(e.name, () =>
    form(
      num('Sets', 'count', x?.setCount || 1, 1, 500, 1, 'required') +
        grid(
          num(
            'Minimum ' + unit,
            'min',
            a,
            isCardio ? 0.02 : 1,
            duration ? 604800 / scale : 100000,
            duration ? 'any' : 1,
            live ? '' : 'required',
          ),
          num(
            'Maximum ' + unit,
            'max',
            b,
            isCardio ? 0.02 : 1,
            duration ? 604800 / scale : 100000,
            duration ? 'any' : 1,
          ),
        ) +
        (isCardio ? '' : check('Per side', 'side', x?.perSide)) +
        (strength(e)
          ? grid(
              num('Min RIR', 'r1', x ? x.targetRirMin : day?.rirMin, 0, 10),
              num('Max RIR', 'r2', x ? x.targetRirMax : day?.rirMax, 0, 10),
            )
          : '') +
        (weighted(e)
          ? num('Target load in kg (optional)', 'load', x?.targetLoadKg, 0, 100000, 'any')
          : '') +
        num(
          'Rest seconds · 0 disables',
          'rest',
          x ? x.restSec : strength(e) ? config().rest : 0,
          0,
          86400,
        ) +
        area('Training notes', 'notes', x?.notes),
      x ? 'Save target' : 'Add exercise',
      (v) => {
        const min = +v.min,
          max = +v.max || min,
          r1 = v.r1 ? +v.r1 : null,
          r2 = v.r2 ? +v.r2 : r1;
        assert(
          min && max >= min && r2 >= r1 && (r1 !== null || r2 === null),
          'Enter a minimum target and a valid range.',
        );
        const item = {
          id: x?.id || uid(),
          exerciseId: e.id,
          name: e.name,
          sourceMuscles: e.sourceMuscles,
          modality: e.modality,
          setCount: +v.count,
          rawTargetText: range(min, max) + (duration ? ' ' + unit : '') + (v.side ? ' / side' : ''),
          perSide: !!v.side,
          targetRepMin: duration ? null : min,
          targetRepMax: duration ? null : max,
          targetDurationMinSec: duration ? min * scale : null,
          targetDurationMaxSec: duration ? max * scale : null,
          restSec: v.rest ? +v.rest : null,
          plannedCardioMinutes: isCardio ? min * +v.count : 0,
          notes: v.notes,
          targetLoadKg: v.load ? +v.load : null,
          targetRirMin: r1,
          targetRirMax: r2,
        };
        close();
        done(item);
      },
    ),
  );
}
let edit;
A.resetPlan = () => {
  edit = null;
  query = '';
  month = false;
};
export function reorder(a, i, delta) {
  const x = a.splice(i, 1)[0];
  a.splice(i + delta, 0, x);
}
export function editor(id, routine = false) {
  const source = routine ? db().routines.find((r) => r.id === id) : days().find((d) => d.id === id);
  if ((!source && !(routine && id === 'new')) || (!routine && linked(source))) return;
  if (!edit || edit.source !== source || edit.routine !== routine)
    edit = {
      source,
      routine,
      d: clone(source || { ...blank(now()), title: 'New routine', type: 'lifting', archived: false }),
    };
  const d = edit.d,
    xs = d.exercises;
  const change = bind((el) => {
    const k = el.name;
    d[k] = k.startsWith('rir') ? (el.value === '' ? null : +el.value) : el.value;
  }, 'input');
  function update(i, x) {
    xs[i] = x;
    render();
  }
  function done() {
    assert(d.title.trim() && d.phase.trim(), 'Enter a name and phase.');
    assert(
      (d.rirMin === null && d.rirMax === null) ||
        (Number.isInteger(d.rirMin) &&
          d.rirMin >= 0 &&
          Number.isInteger(d.rirMax) &&
          d.rirMax >= d.rirMin &&
          d.rirMax <= 10),
      'Check both RIR limits.',
    );
    assert(
      d.type === 'rest' ? !xs.length : xs.length,
      'Remove all movements for a rest day, or add a movement for training.',
    );
    if ((source?.rirMin ?? null) !== d.rirMin || (source?.rirMax ?? null) !== d.rirMax)
      xs.forEach((x) => {
        if (strength(x)) {
          x.targetRirMin = d.rirMin;
          x.targetRirMax = d.rirMax;
        }
      });
    xs.forEach((x, i) => (x.order = i + 1));
    d.plannedCardioMinutes = cardio(d);
    d.skipped = '';
    if (routine) {
      if (source) Object.assign(source, d);
      else db().routines.push(d);
      edit = null;
      return commit('Routine saved. Existing dates unchanged.', 'programs');
    }
    const future = days().filter(
      (t) => t.date > d.date && t.title === source.title && !linked(t) && t.type !== 'rest',
    );
    sheet('Apply edits', () =>
      form(
        sub(
          'This day plus any selected later occurrences of “' +
            source.title +
            '”. Existing sessions stay unchanged.',
        ) + future.map((t) => check(fmt(t.date, 'year') + ' · ' + t.phase, t.id)).join(''),
        'Save selected dates',
        (v) => {
          const selected = future.filter((t) => v[t.id]);
          for (const t of selected)
            Object.assign(t, copyDay(d, t.date), {
              id: t.id,
              originalDate: t.originalDate,
              phase: t.phase,
            });
          Object.assign(source, d);
          edit = null;
          return commit('Plan updated', 'day/' + d.id);
        },
      ),
    );
  }
  return (
    title(
      routine ? 'Edit routine' : 'Edit day',
      btn('Cancel', () => {
        edit = null;
        go(routine ? 'programs' : 'day/' + id);
      }),
    ) +
    sub(routine ? 'Changes affect future assignments only.' : fmt(d.date, 'full')) +
    field('Name', 'title', d.title, 'text', change) +
    field('Phase', 'phase', d.phase, 'text', change) +
    select('Type', 'type', ['lifting', 'cardio', 'rest'], d.type, change) +
    grid(
      num('Min RIR', 'rirMin', d.rirMin, 0, 10, 1, change),
      num('Max RIR', 'rirMax', d.rirMax, 0, 10, 1, change),
    ) +
    sub('Changing daily RIR replaces resistance targets on save.') +
    area('Notes', 'notes', d.notes, change) +
    section('Exercise order') +
    xs
      .map((x, i) =>
        card(
          '<h3>' +
            esc(x.name) +
            '</h3>' +
            sub(prescription(x)) +
            actions(
              i
                ? ib('up', 'Move up', () => {
                    reorder(xs, i, -1);
                    render();
                  })
                : '',
              i < xs.length - 1
                ? ib('down', 'Move down', () => {
                    reorder(xs, i, 1);
                    render();
                  })
                : '',
              btn('Targets', () => itemForm(lib(x.exerciseId), (y) => update(i, y), x, d)),
              btn('Swap', () =>
                pickExercise(
                  (e) => itemForm(e, (y) => update(i, y), { ...x, notes: '', targetLoadKg: null }, d),
                  x,
                ),
              ),
              btn(
                'Remove',
                () => {
                  xs.splice(i, 1);
                  render();
                },
                'danger',
              ),
            ),
        ),
      )
      .join('') +
    btn(
      icon('plus') + 'Add exercise',
      () =>
        pickExercise((e) =>
          itemForm(
            e,
            (y) => {
              if (d.type === 'rest') {
                d.type = e.modality === 'cardio' ? 'cardio' : 'lifting';
                if (d.title === 'Rest & Recovery') d.title = 'Training';
              }
              update(xs.length, y);
            },
            null,
            d,
          ),
        ),
      'outline wide',
    ) +
    btn('Save changes', done, 'primary wide')
  );
}
Object.assign(A.renderers, {
  today: todayView,
  plan: planView,
  day: dayView,
  programs,
  edit: editor,
  routine: (id) => editor(id, true),
});
