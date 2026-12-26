import { D, get, profile, uid, put } from './db.js'
import {
  check,
  exact,
  num,
  safeText,
  validDate,
  today,
  add,
  on,
  last,
  diff,
  weekday,
  days,
  range,
} from './core.js'
const catalog = [
  ['walk', 'Easy walk', 'Cardio', 'None', 'seconds', 'Keep a conversational pace.'],
  ['chair', 'Chair sit-to-stand', 'Squat', 'Chair', 'reps', 'Use a stable chair. Keep hands relaxed.'],
  [
    'bridge',
    'Glute bridge',
    'Hinge',
    'None',
    'reps',
    'Arms relaxed. Stop if the setup bothers your shoulder.',
  ],
  ['calf', 'Standing calf raise', 'Calves'],
  ['taps', 'Supine heel taps', 'Core', 'None', 'reps', 'Arms relaxed. Count per side.'],
  [
    'lunge',
    'Shallow reverse lunge',
    'Squat',
    'None',
    'reps',
    'Only if stable without shoulder support. Count per side.',
  ],
  ['hinge', 'Bodyweight hip hinge', 'Hinge'],
  [
    'march',
    'Bent-knee march',
    'Core',
    'None',
    'reps',
    'Lie on your back with arms relaxed. Count per side.',
  ],
  ['squat', 'Bodyweight squat', 'Squat'],
  ['distance', 'Outdoor walk', 'Cardio', 'None', 'metres'],
  ['bike', 'Stationary bike', 'Cardio', 'Bike', 'seconds', 'Only with an upright, hands-free setup.'],
  [
    'press',
    'Seated leg press',
    'Squat',
    'Leg press',
    'reps',
    'No shoulder pads or bracing through arms.',
  ],
  ['curl', 'Seated leg curl', 'Hinge', 'Leg curl'],
  ['extend', 'Leg extension', 'Quads', 'Leg extension'],
  ['push', 'Push-up', 'Push', 'None', 'reps', '', 'required'],
  ['pull', 'Pull-up', 'Pull', 'Bar', 'reps', '', 'required'],
  ['ohp', 'Overhead press', 'Push', 'Dumbbells', 'reps', '', 'required'],
  ['row', 'Dumbbell row', 'Pull', 'Dumbbells', 'reps', '', 'required'],
  ['back', 'Back squat', 'Squat', 'Barbell', 'reps', '', 'required'],
  ['plank', 'Plank', 'Core', 'None', 'seconds', '', 'required'],
  ['carry', 'Loaded carry', 'Carry', 'Dumbbells', 'metres', '', 'required'],
  ['dip', 'Dips', 'Push', 'Bars', 'reps', '', 'required'],
]
export const library = catalog.map(
  ([id, name, group, equipment = 'None', unit = 'reps', cue, shoulder = 'none']) => ({
    id,
    name,
    group,
    equipment,
    unit,
    cue: cue || 'Move with control, only in a comfortable range without pain.',
    shoulder,
    increment: 2.5,
  }),
)
export const exercises = () => [...library, ...D.exercises],
  ex = (id) => library.find((e) => e.id === id) || get('exercises', id)
export const clearance = (id) =>
  last(
    D.clearances.filter((c) => c.exerciseId === id),
    'updatedAt',
  )
export const restricted = (e) => e.shoulder !== 'none' || e.rehab || !!get('exercises', e.id)
export function blocked(id, load = 0, date = today()) {
  const e = ex(id),
    c = clearance(id)
  if (!e || e.shoulder === 'unknown') return 'Unclassified exercise'
  if (c && !c.allowed) return 'Restricted'
  if (restricted(e) || c) {
    if (!c?.allowed || c.date > date || c.review < date || c.review < today())
      return 'Specific clearance required'
    if (load > c.limit) return 'Above approved kg'
  }
  if (['None', 'Chair', 'Bike'].includes(e.equipment) && load !== 0) return 'Bodyweight only'
  return ''
}
export const urgent =
  'Stop painful exercise. Seek prompt assessment for new severe pain, sudden weakness or inability to raise your arm, especially after injury. Seek urgent or emergency care when warranted.'
export const symptoms = () => !!profile()?.symptoms || !!on('dayLogs', today())[0]?.pain
export const modes = ['Double', 'Reps', 'Resistance', 'Sets', 'Duration', 'Manual']
export const rx = (id) => ({
  exerciseId: id,
  sets: 1,
  min:
    id === 'walk' || id === 'bike' ? 900 : id === 'calf' ? 10 : ['march', 'taps'].includes(id) ? 6 : 8,
  max:
    id === 'walk' || id === 'bike'
      ? 1800
      : id === 'calf'
        ? 15
        : ['march', 'taps'].includes(id)
          ? 10
          : 12,
  load: 0,
  rest: 90,
  rir: 3,
  warm: false,
  mode: ex(id)?.unit === 'reps' ? 'Double' : 'Duration',
  notes: '',
})
export const session = (day = 0, name = 'Strength', ids = [], location = 'Home', kind = 'Strength') => ({
  day,
  name,
  location,
  kind,
  minutes: kind === 'Strength' ? 25 : 20,
  items: ids.map(rx),
})
const starter = (gym = false, n = 5) => {
  let a = gym ? ['press', 'curl', 'taps'] : ['chair', 'bridge', 'calf', 'taps'],
    b = gym ? ['extend', 'curl', 'march'] : ['lunge', 'hinge', 'calf', 'march']
  const strength = (d, k) => {
    let s = session(d, 'Lower + core ' + k, k === 'A' ? a : b, gym ? 'Gym' : 'Home')
    s.items.unshift({ ...rx('walk'), warm: true, min: 300, max: 300, mode: 'Manual' })
    return s
  }
  return {
    name: gym ? 'Gym foundations' : n === 5 ? 'Home foundations' : n + '-day strength',
    description:
      'Week 1 technique · 2 consistency · 3 optional review · 4 consolidate. Reassess before changing locations. Leave 3–4 reps in reserve.',
    repeat: 1,
    end: null,
    sessions: [
      strength(0, 'A'),
      strength(n === 2 ? 3 : 2, 'B'),
      ...(n >= 3 ? [strength(4, 'A')] : []),
      ...(n === 5
        ? [1, 5].map((d) => session(d, 'Comfortable walk', ['walk'], 'Outdoors', 'Recovery'))
        : []),
    ],
  }
}
export const templates = () => [starter(), starter(true), starter(false, 2), starter(false, 3)]
export const blank = () => ({ name: 'New plan', description: '', repeat: 1, end: null, sessions: [] })
export function validateItem(i) {
  exact(i, 'exerciseId sets min max load rest rir warm mode notes')
  check(ex(i.exerciseId), 'Unknown exercise. Map it to a local ID first.')
  check(
    num(i.sets, 1, 10, true) &&
      num(i.min, 1, i.max, true) &&
      num(i.max, 1, ex(i.exerciseId).unit === 'reps' ? 100 : 50000, true) &&
      num(i.load, 0, 500) &&
      num(i.rest, 0, 900, true) &&
      num(i.rir, 0, 10, true) &&
      modes.includes(i.mode) &&
      typeof i.warm === 'boolean' &&
      safeText(i.notes ?? '', 500),
    'Invalid prescription. Check range, load and rest.',
  )
}
export function validateSession(s) {
  exact(s, 'day name location kind minutes items')
  check(
    num(s.day, 0, 6, true) &&
      safeText(s.name, 80) &&
      s.name.trim() &&
      safeText(s.location, 80) &&
      s.location.trim() &&
      ['Strength', 'Recovery'].includes(s.kind) &&
      num(s.minutes, 1, 240, true) &&
      Array.isArray(s.items) &&
      s.items.length <= 30,
    'Invalid session',
  )
  s.items.forEach(validateItem)
}
export function validatePlan(p) {
  exact(p, 'name description repeat end sessions')
  check(
    safeText(p.name, 80) &&
      p.name.trim() &&
      safeText(p.description ?? '', 500) &&
      num(p.repeat, 1, 8, true) &&
      (p.end === null || validDate(p.end)) &&
      Array.isArray(p.sessions) &&
      p.sessions.length <= 7,
    'Invalid plan',
  )
  p.sessions.forEach(validateSession)
  check(
    new Set(p.sessions.map((s) => s.day)).size === p.sessions.length,
    'Choose different training days',
  )
  return p
}
export function issues(p, d = today()) {
  validatePlan(p)
  if (!p.sessions.length) return ['Add a training day']
  const errors = []
  for (let s of p.sessions) {
    if (!s.items.length) errors.push('Add exercises to ' + s.name)
    for (let i of s.items) {
      let e = ex(i.exerciseId),
        why = blocked(e.id, i.load, d)
      if (why) errors.push(e.name + ' · ' + why)
    }
  }
  return [...new Set(errors)]
}
export const active = (d) =>
  last(
    D.programActivations.filter((a) => !a.cancelled && a.effectiveFrom <= d),
    'effectiveFrom',
  )
export const version = (a) => get('programVersions', a?.versionId)
export const program = (a) => get('programs', a?.programId)
export const running = () => D.workouts.find((w) => w.status === 'active')
export function slot(d) {
  const w = on('workouts', d).find((w) => w.activationId)
  if (w) return { a: get('programActivations', w.activationId), s: w.original, w }
  const a = active(d),
    p = version(a)?.plan
  if (!p) return {}
  const override = on('calendar', d).find((x) => x.activationId === a.id)
  if (override) return { a, s: override.session }
  if (
    (p.end && p.end < d) ||
    Math.floor((diff(d, a.effectiveFrom) + weekday(a.effectiveFrom)) / 7) % p.repeat
  )
    return { a }
  return { a, s: p.sessions.find((x) => x.day === weekday(d)) }
}
export function revise(plan, id) {
  validatePlan(plan)
  const programId = id || uid(),
    versionNumber = D.programVersions.filter((v) => v.programId === programId).length + 1
  const v = put('programVersions', { programId, versionNumber, plan: structuredClone(plan) })
  put('programs', { id: programId, name: plan.name, versionId: v.id, status: 'Draft' })
  return v
}
export function switchTo(v, d) {
  check(validDate(d) && d >= today(), 'Choose today or later')
  if (v) {
    check(!v.plan.end || v.plan.end >= d, 'Change the end date')
    check(!issues(v.plan, d).length, 'Resolve restrictions first')
  }
  const prev = program(active(today()))
  for (let a of D.programActivations.filter((a) => !a.cancelled && a.effectiveFrom >= d))
    put('programActivations', { id: a.id, cancelled: true })
  if (prev && prev.status !== 'Archived' && prev.status !== 'Completed')
    put('programs', { id: prev.id, status: 'Paused' })
  return put('programActivations', {
    programId: v?.programId ?? null,
    versionId: v?.id ?? null,
    effectiveFrom: d,
    cancelled: false,
  })
}
export const working = (w) =>
  D.sets.filter((x) => x.workoutId === w.id && !x.warm && !x.pain && !x.failed)
export const finished = () =>
  D.workouts.filter((w) => w.status === 'finished').sort((x, y) => x.startAt.localeCompare(y.startAt))
export const comparable = (x, id, load) => x.exerciseId === id && x.load === load
export function records(w) {
  const ids = new Set(
    finished()
      .filter((y) => y.startAt < w.startAt)
      .map((y) => y.id),
  )
  const prev = D.sets.filter((x) => ids.has(x.workoutId) && !x.warm && !x.failed && !x.pain)
  return working(w).filter(
    (x, i, xs) =>
      x.value >
      Math.max(
        0,
        ...prev
          .concat(xs.slice(0, i))
          .filter((y) => comparable(y, x.exerciseId, x.load))
          .map((y) => y.value),
      ),
  )
}
