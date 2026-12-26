import { D, put, get, save, profile, del, now } from './db.js'
import { check, today, fmt, countdown } from './core.js'
import {
  blocked,
  ex,
  session,
  running,
  symptoms,
  urgent,
  clearance,
  working,
  records,
  finished,
  issues,
  blank,
  slot,
  validateItem,
} from './training.js'
import {
  btn,
  link,
  go,
  open,
  back,
  edit,
  sheet,
  ask,
  h,
  row,
  stack,
  small,
  note,
  title,
  card,
  fold,
  routes,
  commit,
  render,
  toast,
  notes,
  rating,
  remove,
} from './ui.js'
import { picker, describe, preview } from './plans.js'
const rest = () => get('timerState', 'rest')
const elapsed = (w) => Math.max(0, (w.pausedAt || Date.now()) - Date.parse(w.startAt) - w.pausedMs)
export const time = (ms) =>
  Math.floor(ms / 60000) + ':' + String(Math.floor(ms / 1000) % 60).padStart(2, '0')
const timer = (ms, k) => '<span class="timer" data-timer="' + k + '">' + time(ms) + '</span>'
let sounded = false
export function tick() {
  for (let el of document.querySelectorAll('[data-timer]')) {
    let k = el.dataset.timer,
      r = rest(),
      w = running(),
      fast = D.fastLogs.find((x) => !x.endAt)
    let ms =
      k === 'rest' && r
        ? countdown(r)
        : k === 'session' && w
          ? elapsed(w)
          : k === 'fast' && fast
            ? Date.now() - Date.parse(fast.startAt)
            : 0
    el.textContent = time(Math.max(0, ms))
    if (k === 'rest' && document.visibilityState === 'visible') {
      if (ms > 0) sounded = false
      else if (!sounded) {
        sounded = true
        toast('Rest complete')
        navigator.vibrate?.(120)
      }
    }
  }
}
function restUI() {
  const r = rest()
  if (!r) return ''
  let change = (x) => commit(() => put('timerState', { id: 'rest', ...x }), '')
  return (
    '<div class="restbar">' +
    timer(countdown(r), 'rest') +
    row(
      btn(r.remaining == null ? 'Pause' : 'Resume', () =>
        change(
          r.remaining == null
            ? { remaining: countdown(r) }
            : { remaining: null, deadline: Date.now() + r.remaining },
        ),
      ),
      btn('+15 s', () =>
        change(
          r.remaining == null
            ? { deadline: Date.now() + countdown(r) + 15000 }
            : { remaining: r.remaining + 15000 },
        ),
      ),
      btn('Skip', () => commit(() => del('timerState', 'rest'), '')),
    ) +
    '</div>'
  )
}
function start(s, a = null) {
  check(!running(), 'Resume the open session')
  let errors = issues({ ...blank(), sessions: [s] })
  if (errors.length)
    return sheet(
      'Restricted',
      note(errors.join(' · ')) + btn('Movement safety', open('Movement safety')),
    )
  const checks = [
    'New or worsening pain',
    'Painful clicking or catching',
    'Weakness',
    'Instability',
    'Restricted movement',
  ]
  edit(
    'Before you start',
    Object.fromEntries([
      ...checks.map((k, i) => ['q' + i, [k, ['Choose', 'No', 'Yes']]]),
      ['ready', ['Comfortable, equipped and within all clinical limits', 'check']],
    ]),
    {},
    async (v) => {
      if (Object.values(v).includes('Yes')) {
        await save(() => put('profile', { id: profile().id, symptoms: true }))
        return sheet('Pause training', note(urgent) + btn('Review symptoms', open('Movement safety')))
      }
      check(
        !Object.values(v).includes('Choose') && v.ready,
        'Answer every question and confirm readiness',
      )
      check(
        !symptoms(),
        'Symptoms on file. Stop and seek appropriate assessment. Review today’s recovery and injury profile.',
      )
      check(
        !running() &&
          !issues({ ...blank(), sessions: [s] }).length &&
          (!a || (slot(today()).a?.id === a.id && slot(today()).s === s && !slot(today()).w)),
        'Schedule changed. Reopen the workout.',
      )
      await commit(
        () =>
          put('workouts', {
            original: s,
            actual: s,
            programId: a?.programId ?? null,
            activationId: a?.id ?? null,
            versionId: a?.versionId ?? null,
            status: 'active',
            startAt: now(),
            localDate: today(),
            pausedAt: null,
            pausedMs: 0,
            safetyCheck: v,
            skips: [],
            pain: false,
          }),
        'Started',
        () => go('Workout'),
      )
    },
    'Start workout',
    small(urgent) +
      small(profile().restrictions) +
      s.items.map((i) => small(describe(i) + ' ' + (clearance(i.exerciseId)?.limits || ''))).join(''),
  )
}
const sets = (w) =>
  D.sets.filter((x) => x.workoutId === w.id).sort((a, b) => a.createdAt.localeCompare(b.createdAt))
export const performance = (x) =>
  x.value +
  ' ' +
  ex(x.exerciseId).unit +
  ' · ' +
  x.load +
  ' kg' +
  (x.rir == null ? '' : ' · RIR ' + x.rir) +
  (x.warm ? ' · warm-up' : '') +
  (x.failed ? ' · incomplete' : '') +
  (x.pain ? ' · pain' : '')
function pain(w) {
  put('workouts', { id: w.id, pain: true, pausedAt: w.pausedAt || Date.now() })
  put('profile', { id: profile().id, symptoms: true })
  del('timerState', 'rest')
}
function log(w, i, j, x) {
  const id = i.exerciseId,
    e = ex(id),
    c = clearance(id)
  check(!blocked(id, i.load) && !w.pain && !symptoms() && !w.pausedAt, 'Paused or restricted')
  edit(
    e.name,
    {
      value: [e.unit, 'int', 1, e.unit === 'reps' ? 100 : 50000, i.min],
      load: ['External kg', 'num', 0, 500, i.load],
      rir: ['Actual RIR · optional', 'int', 0, 10, null, true],
      rest: ['Rest seconds', 'int', 0, 900, i.rest],
      warm: ['Warm-up', 'check', null, null, i.warm],
      formOK: ['Good technique within permitted range', 'check'],
      failed: ['Failed or incomplete', 'check'],
      pain: ['Pain or concerning symptoms · stop', 'check'],
      notes: notes('Exercise notes'),
    },
    x || {},
    (v) => {
      if (v.pain) return commit(() => pain(w), 'Training stopped · seek assessment')
      check(!blocked(id, v.load), blocked(id, v.load))
      check(!c || v.formOK || v.pain, 'Confirm permitted range or stop')
      return commit(() => {
        put('sets', { ...v, id: x?.id, workoutId: w.id, exerciseId: id, index: j })
        if (!x && v.rest)
          put('timerState', {
            id: 'rest',
            deadline: Date.now() + v.rest * 1000,
            remaining: null,
            workoutId: w.id,
          })
      }, 'Set saved')
    },
    x ? 'Update set' : 'Complete set',
    small(e.cue) + (c ? note(c.limits + ' · max ' + c.limit + ' kg') : ''),
    x
      ? btn(
          'Delete set',
          () =>
            ask('Remove set?', '', () =>
              commit(() => {
                del('sets', x.id)
                put('settings', { id: 'undo', set: x })
              }, 'Removed'),
            ),
          'danger',
        )
      : '',
  )
}
function workout() {
  const w = running()
  if (!w) return btn('History', open('History'))
  const patch = (v) => commit(() => put('workouts', { id: w.id, ...v }), '')
  const paused = w.pausedAt,
    stop = w.pain || symptoms(),
    undo = get('settings', 'undo')?.set
  function replace(j, i) {
    validateItem(i)
    check(!blocked(i.exerciseId, i.load), 'Movement restricted')
    let actual = structuredClone(w.actual)
    actual.items[j] = i
    check(j < 30, 'Session limit reached')
    return commit(() => {
      put('workouts', { id: w.id, actual, skips: w.skips.filter((n) => n !== j) })
      if (undo?.index === j) del('settings', 'undo')
    }, 'Prescription updated for this session')
  }
  const history = finished().reverse(),
    prior = new Map()
  for (let x of D.sets)
    if (!x.failed && !x.pain && !x.warm) {
      let list = prior.get(x.exerciseId) || []
      list.push(x)
      prior.set(x.exerciseId, list)
    }
  return (
    '<div class="sticky">' +
    row(
      timer(elapsed(w), 'session'),
      !stop
        ? btn(paused ? 'Resume' : 'Pause', () =>
            patch(
              paused
                ? { pausedAt: null, pausedMs: w.pausedMs + Date.now() - paused }
                : { pausedAt: Date.now() },
            ),
          )
        : '',
      btn('Finish', () => finish(w), 'hot'),
    ) +
    restUI() +
    '</div>' +
    (stop
      ? note(urgent)
      : btn('Pain or new symptoms · stop', () => commit(() => pain(w), 'Training stopped'), 'danger')) +
    (undo?.workoutId === w.id && !blocked(undo.exerciseId, undo.load) && !stop
      ? btn('Undo set removal', () =>
          commit(() => {
            put('sets', undo)
            del('settings', 'undo')
          }),
        )
      : '') +
    w.actual.items
      .map((i, j) => {
        const e = ex(i.exerciseId),
          xs = sets(w).filter((x) => x.index === j),
          prev = history.find((y) => prior.get(e.id)?.some((x) => x.workoutId === y.id)),
          why = blocked(e.id, i.load),
          skip = w.skips.includes(j)
        return card(
          stack(
            '<h3>' + h(e.name) + '</h3>',
            small(describe(i)),
            small(
              prev
                ? 'Previous · ' +
                    prev.localDate +
                    ' · ' +
                    working(prev)
                      .filter((x) => x.exerciseId === e.id)
                      .map(performance)
                      .join(', ')
                : 'No previous working sets',
            ),
            ...xs.map((x) =>
              stop || why || paused
                ? small(performance(x))
                : btn(h(performance(x)), () => log(w, i, j, x)),
            ),
            !stop && !paused
              ? stack(
                  !why && !skip
                    ? btn(
                        xs.length >= i.sets
                          ? '+ Additional set'
                          : 'Log set ' + (xs.length + 1) + ' of ' + i.sets,
                        () => log(w, i, j),
                        'primary',
                      )
                    : '',
                  row(
                    !xs.length ? btn('Substitute', () => picker((v) => replace(j, v), true)) : '',
                    btn(skip ? 'Undo skip' : 'Skip remaining', () =>
                      patch({ skips: skip ? w.skips.filter((k) => k !== j) : [...w.skips, j] }),
                    ),
                  ),
                )
              : '',
          ),
        )
      })
      .join('') +
    (!stop && !paused
      ? btn('+ Add exercise', () => picker((i) => replace(w.actual.items.length, i), true))
      : '') +
    btn(
      'Discard workout',
      () =>
        ask('Discard session?', small('All its sets will be removed.'), () =>
          erase(w, () => go('Train', null, true)),
        ),
      'danger',
    )
  )
}
function finish(w) {
  edit(
    'Finish workout',
    {
      effort: rating('Effort'),
      enjoyment: rating('Enjoyment'),
      notes: notes(),
      reported: ['Pain or new symptoms', 'check'],
    },
    {},
    (v) =>
      commit(
        () => {
          if (v.reported) pain(w)
          put('workouts', {
            ...v,
            id: w.id,
            status: 'finished',
            finishAt: now(),
            duration: elapsed(w),
            pain: v.reported || w.pain || symptoms(),
          })
          del('timerState', 'rest')
          del('settings', 'undo')
        },
        'Workout saved',
        () => {
          go('Train', null, true)
          go('Session', w.id)
        },
      ),
    'Confirm finish',
    small(
      sets(w).length +
        ' logged sets · ' +
        time(elapsed(w)) +
        ' · missing sets won’t count toward progression.',
    ),
  )
}
function erase(w, after) {
  return commit(
    () => {
      sets(w).forEach((x) => del('sets', x.id))
      if (w.status === 'active') {
        del('timerState', 'rest')
        del('settings', 'undo')
      }
      del('workouts', w.id)
    },
    'Deleted',
    after,
  )
}
function detail(id) {
  const w = get('workouts', id)
  if (!w) return small('Deleted')
  if (w.status === 'active') return btn('Resume', open('Workout'))
  return (
    title(w.original.name) +
    small(w.localDate + ' · ' + w.status + ' · ' + time(w.duration || 0)) +
    (w.pain ? note(urgent) : '') +
    small(w.notes) +
    records(w)
      .map((x) => note('Personal record · ' + ex(x.exerciseId).name + ' · ' + performance(x)))
      .join('') +
    fold('Original prescription', preview({ sessions: [w.original] })) +
    w.actual.items
      .map((i, j) =>
        card(
          h(ex(i.exerciseId).name) +
            (w.skips?.includes(j) ? ' · skipped' : '') +
            sets(w)
              .filter((x) => x.index === j)
              .map((x) => small(performance(x) + ' ' + (x.notes || '')))
              .join(''),
        ),
      )
      .join('') +
    btn(
      'Delete session',
      () =>
        ask('Delete session and sets?', small('Records and adherence will be recalculated.'), () =>
          erase(w, back),
        ),
      'danger',
    )
  )
}
Object.assign(routes, {
  start,
  quick: () => picker((i) => start({ ...session(0, 'Free workout'), items: [i] }), true),
  Workout: workout,
  Session: detail,
  History: (page = 0) =>
    D.workouts.length
      ? row(
          page ? btn('Newer', () => go('History', page - 1)) : '',
          D.workouts.length > 50 * (page + 1) ? btn('Older', () => go('History', page + 1)) : '',
        ) +
        D.workouts
          .slice()
          .reverse()
          .slice(page * 50, page * 50 + 50)
          .map((w) =>
            link('Train', w.original.name, w.localDate + ' · ' + w.status, () => go('Session', w.id)),
          )
          .join('')
      : note('Your first workout will appear here.'),
  Records: () => {
    let best = new Map()
    const lookup = new Map(finished().map((w) => [w.id, w]))
    for (let x of D.sets) {
      let w = lookup.get(x.workoutId)
      if (!w || x.failed || x.pain || x.warm) continue
      let key = x.exerciseId + '-' + x.load
      if (!best.has(key) || best.get(key).x.value < x.value) best.set(key, { w, x })
    }
    return (
      small('Best completed working set by variation and external load. No max testing needed.') +
      ([...best.values()]
        .map(({ x, w }) =>
          link('Progress', ex(x.exerciseId).name, w.localDate + ' · ' + performance(x), () =>
            go('Session', w.id),
          ),
        )
        .join('') || note('No working sets yet.'))
    )
  },
})
