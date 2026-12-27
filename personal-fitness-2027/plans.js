import { get, put, save, D, del, uid, now, profile } from './db.js'
import { days, add, weekday, monday, check, today, range, fmt } from './core.js'
import {
  symptoms,
  active,
  version,
  program,
  slot,
  revise,
  switchTo,
  rx,
  session,
  templates,
  blank,
  validatePlan,
  issues,
  ex,
  exercises,
  blocked,
  modes,
  running,
  clearance,
} from './training.js'
import {
  ico,
  heading,
  group,
  dateLabel,
  routes,
  go,
  state,
  open,
  edit,
  commit,
  btn,
  row,
  small,
  title,
  note,
  link,
  fold,
  card,
  ask,
  sheet,
  stack,
  h,
  render,
  back,
  remove,
  optional,
  notes,
  date,
  rating,
  searchable,
  download,
  icon,
} from './ui.js'
export const describe = (i) =>
  [
    ex(i.exerciseId).name,
    i.warm ? 'Warm-up' : '',
    i.sets + ' × ' + i.min + '–' + i.max + ' ' + ex(i.exerciseId).unit,
    i.load + ' kg',
    i.rest + 's rest',
    'RIR ' + i.rir,
    i.mode,
    i.notes,
    blocked(i.exerciseId, i.load),
  ]
    .filter(Boolean)
    .join(' · ')
export const preview = (p) =>
  p.sessions
    .map((s) =>
      fold(
        days[s.day] + ' · ' + s.name,
        small(
          s.location +
            ' · ' +
            s.minutes +
            ' min · ' +
            s.kind +
            ' · ' +
            [...new Set(s.items.map((i) => ex(i.exerciseId).equipment))].join(', '),
        ) + s.items.map((i) => small(describe(i))).join(''),
      ),
    )
    .join('')
const summary = (p) =>
  p
    ? p.sessions.map((s) => days[s.day] + ' ' + s.name).join(', ') +
      ' · every ' +
      p.repeat +
      ' week(s)' +
      (p.end ? ' to ' + p.end : '')
    : 'Rest'
const pending = () => D.programActivations.find((a) => a.effectiveFrom > today() && !a.cancelled)
const current = () => active(today())
const status = (p) =>
  current()?.programId === p.id
    ? version(current()).plan.end && version(current()).plan.end < today()
      ? 'Completed'
      : 'Active'
    : pending()?.programId === p.id
      ? 'Scheduled'
      : p.status
const draft = () => get('settings', 'builder')
function newPlan(plan = blank(), id = null, scope = 'plan') {
  let start = () =>
    commit(
      () => put('settings', { id: 'builder', plan, programId: id, scope }),
      '',
      () => go('Plan builder'),
    )
  return draft()
    ? ask('Replace unfinished edit?', small('Saved versions are unaffected.'), start, 'Replace')
    : start()
}
function change(fn) {
  let plan = structuredClone(draft().plan)
  fn(plan)
  validatePlan(plan)
  return commit(() => put('settings', { id: 'builder', plan }), 'Draft saved')
}
function editDay(index) {
  let s = draft().plan.sessions[index] || session()
  edit(
    'Training day',
    {
      name: ['Session name'],
      day: ['Weekday', days.map((x, i) => [i, x])],
      kind: ['Type', ['Strength', 'Recovery']],
      location: ['Location and equipment'],
      minutes: ['Minutes', 'int', 1, 240],
    },
    s,
    (v) =>
      change((p) => {
        p.sessions[index] = { ...s, ...v, day: +v.day }
      }),
  )
}
export function itemForm(i, fn) {
  const e = ex(i.exerciseId)
  edit(
    e.name,
    {
      sets: ['Sets', 'int', 1, 10],
      min: ['Minimum ' + e.unit, 'int', 1, e.unit === 'reps' ? 100 : 50000],
      max: ['Maximum ' + e.unit, 'int', 1, e.unit === 'reps' ? 100 : 50000],
      load: ['External kg', 'num', 0, 500],
      rest: ['Rest · seconds', 'int', 0, 900],
      rir: ['Reps in reserve', 'int', 0, 10],
      warm: ['Warm-up', 'check'],
      mode: ['Progression', modes],
      notes: notes(),
    },
    i,
    (v) => fn({ ...i, ...v }),
    'Save prescription',
    small(e.cue) + (blocked(e.id, i.load) ? note(blocked(e.id, i.load) + ' · drafts only') : ''),
  )
}
export function picker(fn, live = false) {
  sheet(
    'Select exercise',
    small('Available equipment · ' + (profile().equipment || 'Check your setup')) +
      searchable(
        exercises().filter((e) => !live || !blocked(e.id)),
        (e) =>
          link('Train', e.name, e.equipment + ' · ' + (blocked(e.id) || e.group), () =>
            itemForm(rx(e.id), fn),
          ),
      ),
  )
}
function builder() {
  let b = draft()
  if (!b) return btn('My plans', open('My plans'))
  let p = b.plan,
    errors = issues(p)
  return (
    link('settings', p.name, 'Every ' + p.repeat + ' week(s) · edit details', () =>
      edit(
        'Plan details',
        {
          name: ['Plan name'],
          description: notes('Description and goals'),
          repeat: ['Repeat every N weeks', 'int', 1, 8],
          end: ['Optional end date', 'date', today(), null, null, true],
        },
        p,
        (v) => change((p) => Object.assign(p, v)),
      ),
    ) +
    p.sessions
      .map((s, j) => {
        const mutate = (fn) => change((p) => fn(p.sessions[j].items))
        return card(
          stack(
            row(
              '<h3>' + days[s.day] + ' · ' + h(s.name) + '</h3>',
              btn('Edit day', () => editDay(j)),
            ),
            small(s.location + ' · ' + s.minutes + ' min'),
            ...s.items.map((i, k) =>
              fold(
                describe(i),
                btn('Prescription', () => itemForm(i, (v) => mutate((xs) => (xs[k] = v)))) +
                  btn('Substitute', () => picker((v) => mutate((xs) => (xs[k] = v)))) +
                  row(
                    ...[-1, 1].map((n) =>
                      s.items[k + n]
                        ? btn(n < 0 ? 'Move up' : 'Move down', () =>
                            mutate((xs) => xs.splice(k + n, 0, ...xs.splice(k, 1))),
                          )
                        : '',
                    ),
                  ) +
                  btn('Remove', () => mutate((xs) => xs.splice(k, 1)), 'danger'),
              ),
            ),
            btn('+ Exercise', () => picker((v) => mutate((xs) => xs.push(v)))),
            btn(
              'Remove day',
              () => ask('Remove day?', small(s.name), () => change((p) => p.sessions.splice(j, 1))),
              'ghost danger',
            ),
          ),
        )
      })
      .join('') +
    (p.sessions.length < 7 ? btn('+ Training day', () => editDay(p.sessions.length)) : '') +
    (errors.length
      ? note(errors.join(' · '))
      : small('Ready for review. Confirm equipment and restrictions before starting.')) +
    btn('Review and save', () => review(b), 'primary') +
    btn(
      'Discard edit',
      () => ask('Discard edit?', '', () => commit(() => del('settings', 'builder'), 'Discarded', back)),
      'danger',
    )
  )
}
function review(b) {
  let p = b.plan,
    a = current(),
    editing = b.programId && a?.programId === b.programId
  function store(copy = false, d = null) {
    return commit(
      () => {
        let v = revise(p, copy ? null : b.programId)
        if (d) switchTo(v, d)
        del('settings', 'builder')
      },
      'Plan saved',
      () => go('Train', null, true),
    )
  }
  sheet(
    'Save changes',
    preview(p) +
      small('Each save keeps earlier versions.') +
      (editing
        ? btn('Future occurrences', () => confirmSwitch(p, (d) => store(false, d)), 'primary')
        : '') +
      btn(editing ? 'New version · keep current schedule' : 'Save version', () => store()) +
      (b.programId ? btn('Save as separate plan', () => store(true)) : '') +
      (b.scope === 'today'
        ? btn('Today only', () => {
            let s = p.sessions.find((s) => s.day === weekday(today()))
            check(a?.programId === b.programId && s && !slot(today()).w, 'Today is unavailable')
            check(!issues({ ...blank(), sessions: [s] }).length, 'Resolve restrictions')
            return commit(
              () => {
                override(a, today(), s)
                del('settings', 'builder')
              },
              'Today updated',
              () => go('Today', null, true),
            )
          })
        : ''),
  )
}
export function confirmSwitch(p, fn) {
  edit(
    'Effective date',
    {
      d: ['Start on', 'date', today(), null, today()],
      ready: [
        'I have the required equipment, can follow all restrictions and will keep any ongoing workout unchanged.',
        'check',
      ],
    },
    {},
    ({ d, ready }) => {
      check(ready, 'Confirm equipment and restrictions')
      let errors = p ? issues(p, d) : []
      check(!errors.length, errors.join(' · '))
      check(!p?.end || p.end >= d, 'Plan has already ended')
      ask(
        'Confirm schedule',
        small('From ' + d) +
          card('Before · ' + h(summary(version(active(d))?.plan))) +
          card('After · ' + h(summary(p))) +
          note(
            'This replaces pending switches and unstarted sessions from that date. Logged and ongoing workouts stay unchanged.',
          ),
        () => fn(d),
        'Confirm switch',
      )
    },
    'Review switch',
    (running() ? note('Workout in progress. Its original prescription will be kept.') : '') +
      small(profile().restrictions) +
      (p ? preview(p) : ''),
  )
}
function planDetails(id) {
  let p = get('programs', id)
  if (!p) return btn('My plans', open('My plans'))
  let versions = D.programVersions.filter((v) => v.programId === id).reverse(),
    v = get('programVersions', p.versionId),
    plan = v.plan,
    errors = issues(plan)
  const update = (status) => commit(() => put('programs', { id, status }))
  return (
    title(p.name) +
    small(status(p) + ' · v' + v.versionNumber + ' · ' + summary(plan)) +
    small(plan.description) +
    preview(plan) +
    (errors.length ? note(errors.join(' · ')) : '') +
    (status(p) === 'Active'
      ? btn('Pause plan', () => confirmSwitch(null, (d) => commit(() => switchTo(null, d))))
      : '') +
    (p.status === 'Archived'
      ? btn('Restore plan', () => update('Draft'))
      : !errors.length
        ? btn(
            status(p) === 'Paused' ? 'Resume' : 'Activate this version',
            () => confirmSwitch(plan, (d) => commit(() => switchTo(v, d), 'Schedule saved')),
            'primary',
          )
        : '') +
    row(
      btn('Edit', () => newPlan(plan, id)),
      btn('Duplicate', () => newPlan({ ...plan, name: plan.name.slice(0, 72) + ' copy' })),
    ) +
    btn('Export plan JSON', () =>
      download('plan.json', JSON.stringify({ schemaVersion: 1, planId: id, plan }, null, 2)),
    ) +
    small('Includes plan text and local exercise IDs. Remove private notes before sharing.') +
    fold(
      'Version history',
      versions
        .map((x) =>
          fold(
            'Version ' + x.versionNumber + (current()?.versionId === x.id ? ' · active' : ''),
            preview(x.plan) + btn('Restore as new version', () => newPlan(x.plan, id)),
          ),
        )
        .join(''),
    ) +
    (!['Active', 'Scheduled', 'Archived'].includes(status(p)) && pending()?.programId !== p.id
      ? row(
          btn('Archive', () => update('Archived')),
          btn('Mark complete', () => update('Completed')),
        )
      : '') +
    (!D.programActivations.some((a) => a.programId === id) && draft()?.programId !== id
      ? btn(
          'Delete unused draft',
          () =>
            ask('Delete all draft versions?', '', () =>
              commit(
                () => {
                  versions.forEach((x) => del('programVersions', x.id))
                  del('programs', id)
                },
                'Deleted',
                back,
              ),
            ),
          'danger',
        )
      : '')
  )
}
function override(a, d, s) {
  put('calendar', { id: a.id + '_' + d, localDate: d, activationId: a.id, session: s })
}
export function upcoming(d = today()) {
  const { a, s, w } = slot(d),
    r = running(),
    live = r && (!w || r.id === w.id) && d === today()
  const currentSession = live ? r.actual : s
  const restriction =
    (live && r.pain) || symptoms()
      ? 'Symptoms reported. Pause training and review your safety profile.'
      : currentSession?.items
          .map((i) => {
            let reason = blocked(i.exerciseId, i.load, d)
            return reason && ex(i.exerciseId).name + ' · ' + reason
          })
          .find(Boolean)
  const status = live
    ? r.pausedAt
      ? 'Paused'
      : 'In progress'
    : w
      ? w.status === 'finished'
        ? 'Completed'
        : 'Skipped'
      : !s
        ? a?.programId
          ? 'Recovery'
          : 'Free training'
        : d === today()
          ? 'Today'
          : dateLabel(d)
  const programName = (live ? get('programVersions', r.versionId) : version(a))?.plan.name
  const name = currentSession?.name || (a?.programId ? 'Rest day' : 'Choose your routine')
  const detail = currentSession
    ? '<div class="facts">' +
      icon('clock') +
      currentSession.minutes +
      ' min ' +
      icon('layers') +
      currentSession.items.length +
      ' exercises ' +
      icon('Today') +
      h(currentSession.location) +
      '</div>'
    : small(
        a?.programId
          ? 'Nothing scheduled. Check in with how you feel.'
          : 'Start with a template or build your own plan.',
      )
  const locked = (!w && restriction) || (live && restriction)
  let action = live
    ? btn('Resume workout' + icon('arrow'), open('Workout'), 'action')
    : w
      ? btn('View workout', () => go('Session', w.id), 'onGreen')
      : locked
        ? btn(icon('lock') + 'Review safety', open('Movement safety'), 'onGreen')
        : !s
          ? btn(
              a?.programId ? 'Check in' : 'My plans',
              a?.programId ? () => routes.checkIn(d) : open('My plans'),
              'onGreen',
            )
          : d === today() && !r
            ? btn('Start workout' + icon('arrow'), () => routes.start(s, a), 'action')
            : ''
  let options =
    s && !w && !live && d >= today()
      ? btn(
          action ? icon('more') : 'View session',
          () => sessionMenu(d, a, s),
          action ? 'circle' : 'onGreen',
          'View or change session',
        )
      : ''
  return (
    '<section class="feature"><div class="kicker">' +
    icon('Train') +
    h(programName || 'Training') +
    '<span>' +
    h(status) +
    '</span></div><h2>' +
    h(name) +
    '</h2>' +
    detail +
    (locked ? '<p class="restricted">' + icon('lock') + h(locked) + '</p>' : '') +
    '<div class="actions">' +
    action +
    options +
    '</div></section>'
  )
}
function sessionMenu(d, a, s) {
  sheet(
    s.name,
    preview({ ...blank(), sessions: [s] }) +
      (d === today() && current()?.id === a.id
        ? btn('Edit workout', () =>
            newPlan(
              {
                ...version(a).plan,
                sessions: [
                  ...version(a).plan.sessions.filter((x) => x.day !== weekday(d)),
                  { ...s, day: weekday(d) },
                ],
              },
              a.programId,
              'today',
            ),
          )
        : '') +
      btn('Reschedule', () =>
        edit('Move to a rest day', { to: ['New date', 'date', today()] }, {}, (v) => {
          check(
            active(v.to)?.id === a.id &&
              !slot(v.to).s &&
              (!version(a).plan.end || version(a).plan.end >= v.to),
            'Choose an empty day in this activation',
          )
          return commit(() => {
            override(a, d, null)
            override(a, v.to, { ...s, day: weekday(v.to) })
          }, 'Moved')
        }),
      ) +
      (d === today()
        ? btn('Skip today', () =>
            ask('Skip today?', small('No make-up required.'), () =>
              commit(() =>
                put('workouts', {
                  activationId: a.id,
                  versionId: a.versionId,
                  programId: a.programId,
                  original: s,
                  actual: s,
                  status: 'skipped',
                  localDate: d,
                  startAt: now(),
                }),
              ),
            ),
          )
        : ''),
  )
}
export function week(d) {
  const change = (x) => {
    state.day = x
    render()
  }
  const start = monday(d),
    end = add(start, 6)
  return (
    '<div class="weekBlock">' +
    (state.page === 'Today'
      ? '<div class="weekHeading">' +
        ico('back', () => change(add(d, -7)), 'Previous week') +
        btn(
          start === monday(today())
            ? 'This week'
            : dateLabel(start, { month: 'short', day: 'numeric' }) +
                ' – ' +
                dateLabel(end, { month: 'short', day: 'numeric' }),
          open('Calendar'),
          'ghost',
        ) +
        ico('next', () => change(add(d, 7)), 'Next week') +
        '</div>'
      : '') +
    '<div class="week">' +
    range(start, end)
      .map((x) => {
        const { s, w } = slot(x),
          done =
            w?.status === 'finished' ||
            D.workouts.some((y) => y.localDate === x && y.status === 'finished')
        const status = done
          ? 'Completed'
          : w?.status === 'skipped'
            ? 'Skipped'
            : s
              ? 'Scheduled'
              : 'Rest'
        return btn(
          small(days[weekday(x)]) +
            '<b>' +
            Number(x.slice(-2)) +
            '</b><i class="' +
            status +
            '">' +
            (done ? '✓' : status === 'Skipped' ? '×' : '') +
            '</i>',
          () => change(x),
          (x === d ? 'chosen ' : '') + (x === today() ? 'current' : ''),
          x + ' ' + status + (x === today() ? ' today' : '') + (x === d ? ' selected' : ''),
        )
      })
      .join('') +
    '</div></div>'
  )
}
function routine(p) {
  const plan = get('programVersions', p.versionId).plan
  const schedule = plan.sessions
    .slice()
    .sort((a, b) => a.day - b.day)
    .map((s) => days[s.day])
    .join(' · ')
  return btn(
    '<span><strong>' +
      h(plan.name) +
      '</strong>' +
      small(schedule || 'No training days') +
      '</span><b class="chip">' +
      status(p) +
      '</b>' +
      small(
        [...new Set(plan.sessions.map((s) => s.location + ' · ' + s.minutes + ' min'))].join(' / '),
      ) +
      small(
        [
          ...new Set(
            plan.sessions.flatMap((s) =>
              s.items.filter((i) => !i.warm).map((i) => ex(i.exerciseId).name),
            ),
          ),
        ]
          .slice(0, 5)
          .join(' · '),
      ),
    () => go('Plan', p.id),
    'routine',
  )
}
function calendar() {
  let d = state.day,
    start = d.slice(0, 8) + '01',
    next = add(start, 32).slice(0, 8) + '01'
  let set = (x) => {
    state.day = x
    render(true)
  }
  const cells = range(start, add(next, -1))
    .map((x) => {
      let { s, w } = slot(x)
      let free = D.workouts.filter((v) => v.localDate === x && !v.activationId)
      const done = w?.status === 'finished' || free.some((w) => w.status === 'finished')
      const status = done ? 'Completed' : w?.status === 'skipped' ? 'Skipped' : s ? 'Scheduled' : 'Rest'
      return btn(
        '<b>' +
          Number(x.slice(-2)) +
          '</b><i class="' +
          status +
          '">' +
          (done ? '✓' : status === 'Skipped' ? '×' : '') +
          '</i>',
        () => set(x),
        (x === d ? 'chosen ' : '') + (x === today() ? 'current' : ''),
        x + ' ' + status + ' ' + (s?.name || '') + (free.length ? ' · free workout' : ''),
      )
    })
    .join('')
  const free = D.workouts.filter((w) => !w.activationId && w.localDate === d)
  return (
    '<div class="dateStep">' +
    ico('back', () => set(add(start, -1)), 'Previous month') +
    btn(
      dateLabel(start, { month: 'long', year: 'numeric' }),
      () =>
        edit(
          'Choose date',
          { localDate: date(d) },
          {},
          (v) => set(v.localDate),
          'View date',
          btn('Today', () => set(today())),
        ),
      'ghost',
    ) +
    ico('next', () => set(next), 'Next month') +
    '</div>' +
    '<div class="week month">' +
    days.map((s) => small(s)).join('') +
    '<span></span>'.repeat(weekday(start)) +
    cells +
    '</div>' +
    small('● Scheduled　○ Rest　✓ Completed　× Skipped') +
    heading(
      dateLabel(d),
      btn('View day', () => go('Today', null, true), 'textButton'),
    ) +
    upcoming(d) +
    free.map((w) => link('Train', w.actual.name, w.status, () => go('Session', w.id))).join('')
  )
}
function custom(e) {
  edit(
    'Custom movement',
    {
      name: ['Unique name and variation'],
      equipment: ['Equipment', 'text', null, 80, 'None'],
      group: ['Substitution group'],
      unit: ['Unit', ['reps', 'seconds', 'metres']],
      shoulder: ['Shoulder loading', ['unknown', 'none', 'potential', 'required']],
      cue: notes('Technique and contraindications'),
      rehab: ['Clinician-provided rehab', 'check'],
      increment: ['Load step · kg', 'num', 0.1, 50, 1],
    },
    e || {},
    (v) => {
      check(
        !exercises().some((x) => x.id !== e?.id && x.name.toLowerCase() === v.name.toLowerCase()),
        'Use a distinct variation name',
      )
      return commit(() => put('exercises', { ...v, id: e?.id }), 'Saved · review clearance in Coach')
    },
    'Save movement',
    note(
      'Custom movements require classification and specific clearance. Once classified, use a new variation for changes.',
    ),
  )
}
Object.assign(routes, {
  newPlan,
  Train: () => {
    let a = current(),
      f = pending(),
      next = range(today(), add(today(), 56)).find((x) => slot(x).s && !slot(x).w)
    return (
      upcoming(running() ? today() : next || today()) +
      (!running()
        ? btn(icon('plus') + 'Start empty workout', () => routes.emptyStart(), 'secondary')
        : '') +
      (a?.programId ? heading('Current plan') + routine(program(a)) : '') +
      (f
        ? card(
            'From ' +
              f.effectiveFrom +
              ' · ' +
              h(program(f)?.name || 'Pause') +
              btn('Cancel scheduled switch', () =>
                commit(() => put('programActivations', { id: f.id, cancelled: true })),
              ),
          )
        : '') +
      heading('Training tools') +
      planList()
    )
  },
  'My plans': () => planList(true),
  Plan: planDetails,
  'Plan builder': builder,
  Calendar: calendar,
  'Plan library': () =>
    templates()
      .map((p) =>
        fold(p.name, small(p.description) + preview(p) + btn('Use template', () => newPlan(p))),
      )
      .join(''),
  Exercises: () =>
    btn('+ Custom exercise', () => custom(), 'primary') +
    searchable(exercises(), (e) =>
      fold(
        e.name + ' · ' + e.equipment,
        small(e.group + ' · ' + e.unit + ' · shoulder ' + e.shoulder) +
          h(e.cue) +
          small(blocked(e.id) || clearance(e.id)?.limits || 'No specific restriction') +
          (e.shoulder === 'unknown' ? btn('Classify', () => custom(e)) : '') +
          btn('Review safety', open('Movement safety')),
      ),
    ),
})
function planList(all = false) {
  return (
    (draft() ? btn('Continue plan edit', open('Plan builder')) : '') +
    row(
      btn('+ New plan', () => newPlan()),
      btn('Plan library', open('Plan library')),
    ) +
    (all
      ? btn('Import plan', () => routes.importPlan()) +
        D.programs
          .slice()
          .sort((a, b) => Number(status(b) === 'Active') - Number(status(a) === 'Active'))
          .map(routine)
          .join('')
      : group(
          btn('Quick workout', () => (running() ? go('Workout') : routes.quick()), 'ghost'),
          ...[
            ['My plans', 'book'],
            ['Exercises', 'Train'],
            ['History', 'clock'],
            ['Records', 'Progress'],
            ['Calendar', 'calendar'],
            ['Experiments', 'settings'],
          ].map(([t, k]) => link(k, t, null, open(t))),
        ))
  )
}
