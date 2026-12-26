import { get, put, save, D, del, uid, now, profile } from './db.js'
import { days, add, weekday, monday, check, today, range, fmt } from './core.js'
import {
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
  let { a, s, w } = slot(d),
    r = running()
  let html = r ? btn('Resume ' + h(r.actual.name), open('Workout'), 'primary') : ''
  if (!s)
    return (
      html +
      link(
        'calendar',
        a?.programId ? 'Rest day' : 'No workout scheduled',
        a?.programId ? 'Check the calendar' : 'Choose or build a plan',
        open(a?.programId ? 'Calendar' : 'My plans'),
      )
    )
  return (
    html +
    '<div class="hero">' +
    h(version(a)?.plan.name) +
    '<h2>' +
    h(s.name) +
    '</h2><div>' +
    s.minutes +
    ' min · ' +
    h(s.location) +
    ' · ' +
    h(w?.status || d) +
    '</div></div>' +
    (w
      ? btn('View workout', () => go('Session', w.id))
      : d < today()
        ? ''
        : stack(
            !r && d === today()
              ? btn(icon('Train') + ' Start workout', () => routes.start(s, a), 'primary')
              : '',
            fold(
              'View or change session',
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
            ),
          ))
  )
}
export function week(d) {
  return (
    '<div class="week">' +
    range(monday(d), add(monday(d), 6))
      .map((x) =>
        btn(
          small(days[weekday(x)]) + Number(x.slice(-2)),
          () => {
            state.day = x
            render()
          },
          x === d ? 'chosen' : '',
          x,
        ),
      )
      .join('') +
    '</div>'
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
  return (
    row(
      btn('− Month', () => set(add(start, -1))),
      btn(d.slice(0, 7), () => edit('Choose date', { localDate: date(d) }, {}, (v) => set(v.localDate))),
      btn('+ Month', () => set(next)),
    ) +
    row(
      btn('− Week', () => set(add(d, -7))),
      btn('Today', () => set(today())),
      btn('+ Week', () => set(add(d, 7))),
    ) +
    week(d) +
    upcoming(d) +
    btn('View day', () => go('Today', null, true)) +
    range(start, add(next, -1))
      .map((x) => {
        let { s, w } = slot(x)
        return btn(
          x.slice(-2) +
            ' ' +
            days[weekday(x)] +
            ' · ' +
            h(s?.name || 'Rest') +
            ' · ' +
            (w?.status || (s ? (x < today() ? 'Unlogged' : 'Planned') : '')) +
            (D.workouts.some((v) => v.localDate === x && !v.activationId) ? ' + free' : ''),
          () => set(x),
          x === d ? 'hot' : '',
        )
      })
      .join('')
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
      (a?.programId
        ? link('calendar', version(a).plan.name, 'Active · version ' + version(a).versionNumber, () =>
            go('Plan', a.programId),
          )
        : '') +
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
      upcoming(next || today()) +
      (!running() ? btn('Quick workout', () => routes.quick(), 'primary') : '') +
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
          .map((p) => link('Train', p.name, status(p), () => go('Plan', p.id)))
          .join('')
      : [
          ['My plans', 'book'],
          ['Exercises', 'Train'],
          ['History', 'clock'],
          ['Records', 'Progress'],
          ['Calendar', 'calendar'],
          ['Experiments', 'settings'],
        ]
          .map(([t, k]) => link(k, t, null, open(t)))
          .join(''))
  )
}
