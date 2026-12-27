import { D, put, get, save, profile, del, now } from './db.js'
import { num, safeText, check, today, fmt, countdown } from './core.js'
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
  bar,
  bind,
  field,
  icon,
  ico,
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
    if (k === 'rest' && r) {
      let bar = el.closest('.restbar')?.querySelector('.track div')
      if (bar) bar.style.width = Math.min(100, (ms / (r.total || 90000)) * 100) + '%'
    }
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
  function change(x) {
    return commit(() => put('timerState', { id: 'rest', ...x }), '')
  }
  function adjust(ms) {
    const value = Math.max(0, countdown(r) + ms)
    return change({
      total: Math.max(value, r.total || 0),
      ...(r.remaining == null ? { deadline: Date.now() + value } : { remaining: value }),
    })
  }
  return (
    '<div class="restbar"><div class="spread"><b>Rest</b>' +
    timer(countdown(r), 'rest') +
    ico('minus', () => adjust(-15000), 'Reduce 15 seconds') +
    ico('plus', () => adjust(15000), '+15 s') +
    ico(
      r.remaining == null ? 'pause' : 'play',
      () =>
        change(
          r.remaining == null
            ? { remaining: countdown(r) }
            : { remaining: null, deadline: Date.now() + r.remaining },
        ),
      r.remaining == null ? 'Pause rest' : 'Resume rest',
    ) +
    btn('Skip', () => commit(() => del('timerState', 'rest'), ''), 'ghost') +
    '</div>' +
    bar(countdown(r), r.total || 90000) +
    '</div>'
  )
}
function start(s, a = null) {
  check(!running(), 'Resume the open session')
  const empty = !a && !s.items.length
  let errors = empty ? [] : issues({ ...blank(), sessions: [s] })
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
          (empty || !issues({ ...blank(), sessions: [s] }).length) &&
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
        '',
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
// Only checked rows enter the set ledger. Unsubmitted fields survive view changes in memory.
const edits = new Map(),
  extra = new Map()
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.matches('.setRow [name=load]')) {
    e.preventDefault()
    e.target.form.elements.value.focus()
  }
})
const keyFor = (w, j, n) => w.id + '_' + j + '_' + n
function forget(w, j) {
  for (const map of [extra, edits])
    for (const key of map.keys())
      if (key.startsWith(w.id + '_' + (j == null ? '' : j + '_'))) map.delete(key)
}
document.addEventListener('input', (event) => {
  const form = event.target.closest('form.setRow')
  if (form) {
    edits.set(form.dataset.key, readRow(form))
    form.classList.add('modified')
    if (event.target.name === 'pain' && event.target.checked) form.requestSubmit()
  }
})
function readRow(form) {
  const data = new FormData(form)
  return {
    value: data.get('value'),
    load: data.get('load'),
    rir: data.get('rir'),
    rest: data.get('rest'),
    warm: data.has('warm'),
    failed: data.has('failed'),
    formOK: data.has('formOK'),
    pain: data.has('pain'),
    notes: data.get('notes'),
  }
}
function inlineSet(w, i, j, n, x, previous, weighted) {
  const e = ex(i.exerciseId),
    key = keyFor(w, j, n),
    draft = edits.get(key)
  const v = draft || x || { warm: i.warm, rest: i.rest },
    c = clearance(e.id)
  const label = 'Set ' + (n + 1)
  const removeRow = () =>
    x
      ? ask(
          'Remove set?',
          small(performance(x)),
          () =>
            commit(
              () => {
                // Preserve row positions when deleting a legacy set with no stored position.
                sets(w)
                  .filter((y) => y.index === j)
                  .forEach((y, k) => {
                    if (y.position == null) put('sets', { id: y.id, position: k })
                  })
                del('sets', x.id)
                put('settings', { id: 'undo', set: { ...x, position: n } })
              },
              'Set removed',
              () => {
                edits.delete(key)
                render()
              },
            ),
          'Remove',
        )
      : null
  const submit = async (event) => {
    let form = event.target,
      raw = readRow(form)
    if (raw.pain) return commit(() => pain(w), 'Training stopped')
    check(
      running()?.id === w.id && !w.pausedAt && !w.pain && !symptoms(),
      'Session is paused or restricted',
    )
    const value = +raw.value,
      load = weighted ? +raw.load : 0,
      rest = +raw.rest,
      rir = raw.rir === '' ? null : +raw.rir
    const details = form.querySelector('details')
    const invalid = form.querySelector(':invalid')
    if (invalid) {
      if (details.contains(invalid)) details.open = true
      invalid.reportValidity()
      return
    }
    check(
      num(value, 1, e.unit === 'reps' ? 100 : 50000, true) &&
        num(load, 0, 500) &&
        num(rest, 0, 900, true) &&
        (rir === null || num(rir, 0, 10, true)),
      'Check the numbers in this set',
    )
    check(!blocked(e.id, load), blocked(e.id, load))
    if (c && !raw.formOK) {
      details.open = true
      throw Error('Confirm technique and your approved range in set details')
    }
    check(safeText(raw.notes, 500), 'Remove angle brackets from notes')
    await commit(
      () => {
        put('sets', {
          ...raw,
          notes: raw.notes.trim() || null,
          value,
          load,
          rest,
          rir,
          id: x?.id,
          workoutId: w.id,
          index: j,
          exerciseId: e.id,
          position: n,
        })
        const undo = get('settings', 'undo')?.set
        if (undo?.index === j && undo.position === n) del('settings', 'undo')
        if (!x) {
          if (rest)
            put('timerState', {
              id: 'rest',
              deadline: Date.now() + rest * 1000,
              remaining: null,
              total: rest * 1000,
              workoutId: w.id,
            })
          else del('timerState', 'rest')
        }
      },
      x ? 'Set updated' : 'Set logged',
      () => {
        edits.delete(key)
        render()
      },
    )
  }
  const input = (name, placeholder) =>
    '<input aria-label="' +
    label +
    ' ' +
    (name === 'value' ? e.unit : 'kg') +
    '" type="number" required name="' +
    name +
    '" inputmode="' +
    (name === 'value' ? 'numeric' : 'decimal') +
    '" step="' +
    (name === 'value' ? '1' : 'any') +
    '" min="' +
    (name === 'value' ? 1 : 0) +
    '" max="' +
    (name === 'value' ? (e.unit === 'reps' ? 100 : 50000) : 500) +
    '" enterkeyhint="' +
    (name === 'value' ? 'done' : 'next') +
    '" placeholder="' +
    placeholder +
    '" value="' +
    h(v[name]) +
    '">'
  const secondary = {
    rir: ['RIR · optional', 'int', 0, 10, null, true],
    rest: ['Rest seconds', 'int', 0, 900],
    formOK: ['Good form and within permitted range', 'check'],
    warm: ['Warm-up', 'check'],
    failed: ['Failed or incomplete', 'check'],
    pain: ['Pain or symptoms · stop', 'check'],
    notes: notes('Set notes'),
  }
  return (
    '<form novalidate class="setRow ' +
    (x ? 'logged' : '') +
    (draft ? ' modified' : '') +
    '" data-key="' +
    key +
    '" data-form="' +
    bind(submit) +
    '"><div class="setGrid"><span>' +
    (v.warm ? 'W' : n + 1) +
    '</span><span class="prev">' +
    (previous ? (weighted ? previous.load + ' × ' : '') + previous.value : '—') +
    '</span>' +
    (weighted ? input('load', i.load) : '') +
    input('value', i.min) +
    '<button class="done" aria-label="' +
    (x ? 'Update' : 'Complete') +
    ' set ' +
    (n + 1) +
    '">' +
    icon('check') +
    '</button></div><details class="setDetails"><summary>' +
    label +
    ' details' +
    (v.rir != null && v.rir !== '' ? ' · RIR ' + v.rir : '') +
    (v.failed ? ' · incomplete' : '') +
    (x ? '<span class="savedLabel"> · saved</span>' : '') +
    '</summary><div class="two">' +
    Object.entries(secondary)
      .map(([k, s]) => field(k, s, v))
      .join('') +
    '</div>' +
    (x ? btn('Remove set', removeRow, 'danger') : '') +
    '</details></form>'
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
    return commit(
      () => {
        put('workouts', { id: w.id, actual, skips: w.skips.filter((n) => n !== j) })
        if (undo?.index === j) del('settings', 'undo')
      },
      'Session updated',
      () => {
        forget(w, j)
        render()
      },
    )
  }
  const all = sets(w)

  const previous = new Map()
  const finishedIds = new Map(finished().map((x) => [x.id, x.startAt]))
  for (let x of D.sets) {
    if (!finishedIds.has(x.workoutId) || x.failed || x.pain) continue
    const key = x.exerciseId + '_' + x.load + '_' + x.warm
    const arr = previous.get(key)
    if (!arr || finishedIds.get(x.workoutId) > finishedIds.get(arr[0].workoutId)) previous.set(key, [x])
    else if (arr[0].workoutId === x.workoutId) arr.push(x)
  }
  for (const arr of previous.values())
    arr.sort(
      (a, b) =>
        a.index - b.index ||
        (a.position ?? 0) - (b.position ?? 0) ||
        a.createdAt.localeCompare(b.createdAt),
    )
  const sections = w.actual.items
    .map((i, j) => {
      const e = ex(i.exerciseId),
        loaded = !['None', 'Chair', 'Bike'].includes(e.equipment) || i.load > 0
      const xs = all.filter((x) => x.index === j),
        why = blocked(e.id, i.load),
        skip = w.skips.includes(j)
      const lock = stop || paused || skip || why
      const old = previous.get(e.id + '_' + i.load + '_' + i.warm) || []
      const base = keyFor(w, j, 'extra'),
        count = Math.max(i.sets, extra.get(base) || 0, ...xs.map((x, k) => (x.position ?? k) + 1))
      const unit = { seconds: 'Sec', metres: 'm', reps: 'Reps' }[e.unit]
      const options = () =>
        sheet(
          e.name,
          small(e.cue) +
            small(i.notes) +
            small(clearance(e.id)?.limits) +
            (!stop && !paused
              ? (!xs.length
                  ? btn('Substitute exercise', () => picker((v) => replace(j, v), true))
                  : '') +
                btn(skip ? 'Undo skip' : 'Skip remaining sets', () =>
                  patch({ skips: skip ? w.skips.filter((k) => k !== j) : [...w.skips, j] }),
                )
              : ''),
        )
      const rows = Array.from({ length: count }, (_, n) =>
        inlineSet(
          w,
          i,
          j,
          n,
          xs.find((x, k) => (x.position ?? k) === n),
          old[n],
          loaded,
        ),
      )
      return (
        '<section class="exercise ' +
        (loaded ? 'weighted' : 'bodyweight') +
        '"><div class="spread"><h2>' +
        (j + 1) +
        '. ' +
        h(e.name) +
        '</h2>' +
        ico('more', options, 'Exercise options') +
        '</div>' +
        small(
          e.equipment +
            ' · ' +
            i.sets +
            ' × ' +
            i.min +
            '–' +
            i.max +
            ' ' +
            e.unit +
            (i.load ? ' · ' + i.load + ' kg' : '') +
            (i.warm ? ' · warm-up' : ''),
        ) +
        (why ? note(why) : small(clearance(e.id)?.limits || 'Within current restrictions')) +
        small(i.notes) +
        (lock
          ? small(skip ? 'Remaining sets skipped' : paused ? 'Paused' : 'Logging unavailable') +
            xs.map((x) => small(performance(x))).join('')
          : '<div class="setGrid columns"><span>Set</span><span>Previous</span>' +
            (loaded ? '<span>kg</span>' : '') +
            '<span>' +
            unit +
            '</span><span>Done</span></div>' +
            rows.join('') +
            row(
              btn(
                icon('plus') + 'Add set',
                () => {
                  check(count < 100, 'Set limit reached')
                  extra.set(base, count + 1)
                  render()
                },
                'soft',
              ),
              count > i.sets && !xs.some((x, k) => (x.position ?? k) === count - 1)
                ? btn(
                    'Remove last row',
                    () => {
                      extra.set(base, count - 1)
                      edits.delete(keyFor(w, j, count - 1))
                      render()
                    },
                    'ghost',
                  )
                : '',
            )) +
        '</section>'
      )
    })
    .join('')
  const pause = () =>
    patch(
      paused ? { pausedAt: null, pausedMs: w.pausedMs + Date.now() - paused } : { pausedAt: Date.now() },
    )
  return (
    '<div class="workTop"><div class="spread">' +
    ico('down', back, 'Minimize workout') +
    '<h1>' +
    h(w.actual.name) +
    '</h1>' +
    btn('Finish', () => finish(w), 'action') +
    '</div><div class="sessionClock"><div>' +
    small(paused ? 'Paused' : 'Workout time') +
    timer(elapsed(w), 'session') +
    '</div><span>' +
    all.length +
    (all.length === 1 ? ' set' : ' sets') +
    '</span>' +
    (!stop ? ico(paused ? 'play' : 'pause', pause, paused ? 'Resume' : 'Pause') : '') +
    '</div></div>' +
    (stop
      ? note(urgent)
      : row(
          btn(icon('edit') + 'Notes', () =>
            edit('Workout notes', { notes: notes() }, w, (v) => patch(v)),
          ),
          btn('Pain · stop', () => commit(() => pain(w), 'Training stopped'), 'danger'),
        )) +
    (undo?.workoutId === w.id && !blocked(undo.exerciseId, undo.load) && !stop
      ? btn('Undo set removal', () =>
          commit(() => {
            put('sets', undo)
            del('settings', 'undo')
          }),
        )
      : '') +
    (sections || card('Add an exercise to start logging.')) +
    (!stop && !paused
      ? btn(
          icon('plus') + 'Add exercise',
          () => picker((i) => replace(w.actual.items.length, i), true),
          'primary',
        )
      : '') +
    btn(
      'Discard workout',
      () =>
        ask('Discard session?', small('All its sets will be removed.'), () =>
          erase(w, () => {
            forget(w)
            go('Train', null, true)
          }),
        ),
      'danger ghost',
    ) +
    restUI()
  )
}
function sessionBanner() {
  const w = running()
  if (!w) return ''
  const r = rest()
  return btn(
    icon('Train') +
      '<span>' +
      h(w.actual.name) +
      small(w.pausedAt ? 'Paused' : 'Resume workout') +
      '</span>' +
      (r ? 'Rest ' + timer(countdown(r), 'rest') : timer(elapsed(w), 'session')) +
      icon('next'),
    open('Workout'),
    'sessionBanner',
    'Resume ' + w.actual.name,
  )
}
function finish(w) {
  if (!sets(w).length && !w.pain && !symptoms())
    return sheet(
      'No sets recorded',
      small('Log a set before finishing or discard the empty workout.') +
        btn(
          'Discard workout',
          () =>
            ask('Discard session?', '', () =>
              erase(w, () => {
                forget(w)
                go('Train', null, true)
              }),
            ),
          'danger',
        ),
    )
  const changed = [...edits.keys()].some((k) => k.startsWith(w.id + '_'))
  edit(
    'Finish workout',
    {
      effort: rating('Effort'),
      enjoyment: rating('Enjoyment'),
      notes: notes(),
      reported: ['Pain or new symptoms', 'check'],
    },
    { notes: w.notes },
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
          forget(w)
          go('Train', null, true)
          go('Session', w.id)
        },
      ),
    'Confirm finish',
    (changed
      ? note('Unsaved edits will be left out. Close this sheet and check each edited row to save it.')
      : '') +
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
    '<section class="feature"><div class="kicker">' +
    icon('check') +
    h(w.status) +
    ' · ' +
    h(w.localDate) +
    '</div><h2>' +
    h(w.original.name) +
    '</h2><div class="facts">' +
    time(w.duration || 0) +
    ' · ' +
    new Set(
      sets(w)
        .filter((x) => !x.failed)
        .map((x) => x.index),
    ).size +
    ' exercises · ' +
    sets(w).filter((x) => !x.failed).length +
    ' sets</div>' +
    small(
      w.actual.items.reduce(
        (sum, i, j) => sum + Math.max(0, i.sets - sets(w).filter((x) => x.index === j).length),
        0,
      ) + ' planned sets not logged',
    ) +
    '</section>' +
    (w.pain ? note(urgent) : '') +
    small(w.notes) +
    records(w)
      .map(
        (x) =>
          '<div class="record">' +
          icon('star') +
          h('Personal record · ' + ex(x.exerciseId).name + ' · ' + performance(x)) +
          '</div>',
      )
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
  sessionBanner,
  emptyStart: () => start(session(0, 'Free workout')),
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
