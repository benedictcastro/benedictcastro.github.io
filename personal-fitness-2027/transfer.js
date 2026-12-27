import { D, save, empty, names, settings, now, get, profile, put } from './db.js'
import { validDate, check, num, exact, safeText, today, add, duration } from './core.js'
import { issues, validateItem, validateSession, validatePlan, revise, library, ex } from './training.js'
import { basics, lifestyle, safety, targets } from './profile.js'
import { preview } from './plans.js'
import { aiPreview } from './coach.js'
import {
  routes,
  form,
  edit,
  btn,
  ask,
  small,
  note,
  h,
  sheet,
  commit,
  render,
  download,
  open,
  go,
  row,
  link,
  toast,
  fail,
} from './ui.js'
const fields = { ...basics, ...lifestyle, ...safety }
function validateFields(x, defs) {
  for (let [k, [name, type, min, max, def, opt]] of Object.entries(defs)) {
    let v = x[k]
    if (opt && v === null) continue
    check(
      Array.isArray(type)
        ? type.some((y) => (Array.isArray(y) ? y[0] : y) === v)
        : type === 'date'
          ? validDate(v)
          : type === 'check'
            ? typeof v === 'boolean'
            : ['int', 'num'].includes(type)
              ? num(v, min, max, type === 'int')
              : safeText(v, max || 80) && v.trim(),
      'Invalid ' + name,
    )
  }
}
const read = async (file) => {
  check(file && file.size < 80e6, 'Choose a JSON file under 80 MB')
  return file.text()
}
function parse(s) {
  check(s.length <= 80e6, 'File too large')
  return JSON.parse(s, (k, v) => {
    check(!['constructor', 'prototype', '__proto__'].includes(k), 'Invalid key')
    if (typeof v === 'number') check(Number.isFinite(v), 'Invalid number')
    return v
  })
}
function input(t, fn) {
  edit(
    t,
    { json: ['Or paste JSON', 'area', null, 1000000, null, true] },
    {},
    async (v) => {
      let raw = v.json || (await read(document.querySelector('#file').files[0]))
      check(raw.length <= 1e6, 'Plan or profile too large')
      return fn(parse(raw))
    },
    'Validate',
    '<input type="file" id="file" aria-label="JSON file" accept=".json,application/json">',
  )
}
function importPlan() {
  input('Import plan', (o) => {
    exact(o, 'schemaVersion planId plan')
    check(o.schemaVersion === 1 && safeText(o.planId, 100) && o.planId, 'Expected version 1 and planId')
    let plan = validatePlan(o.plan),
      errors = issues(plan)
    ask(
      plan.name,
      small(plan.description) +
        preview(plan) +
        (errors.length ? note('Locked draft · ' + errors.join(', ')) : '') +
        small(
          D.programs.some((p) => p.name === plan.name)
            ? 'Duplicate name. A separate copy will be created.'
            : 'Imports never activate automatically.',
        ),
      () =>
        commit(
          () => revise(plan),
          'Draft imported',
          () => go('Train', null, true),
        ),
      'Save new draft',
    )
  })
}
const blobText = (b) =>
  new Promise((resolve, reject) => {
    let f = new FileReader()
    f.onload = () => resolve(f.result)
    f.onerror = reject
    f.readAsDataURL(b)
  })
async function backup(photos) {
  const records = {
    ...D,
    photos: photos
      ? await Promise.all(D.photos.map(async (x) => ({ ...x, image: await blobText(x.image) })))
      : [],
  }
  let text = JSON.stringify({
    appId: 'personal-fitness',
    schemaVersion: 1,
    exportedAt: now(),
    counts: Object.fromEntries(names.map((n) => [n, records[n].length])),
    records,
  })
  check(new Blob([text]).size < 80e6, 'Backup exceeds 80 MB. Export photos separately.')
  download('fitness-' + today() + '.json', text)
}
const base = 'id createdAt updatedAt '
const props = {
  profile: Object.keys(fields).join(' '),
  goals: 'effectiveFrom ' + Object.keys(targets).join(' '),
  clearances: 'exerciseId allowed date review notes limit limits decision',
  exercises: 'name group equipment unit increment rehab shoulder cue',
  programs: 'name versionId status',
  programVersions: 'programId versionNumber plan',
  programActivations: 'programId versionId effectiveFrom cancelled',
  planTrials:
    'activationId name objective start end effort fit outcome enjoyment recovery fatigue symptoms notes',
  calendar: 'activationId localDate session',
  workouts:
    'localDate programId activationId versionId original actual status startAt finishAt safetyCheck pausedAt pausedMs duration skips pain effort enjoyment notes reported',
  sets: 'workoutId exerciseId index position warm value load rest rir formOK pain failed notes',
  timerState: 'workoutId deadline remaining total',
  foodLibrary: 'name unit grams kcal protein carbs fat price source confidence parts',
  foodLogs: 'localDate meal time quantity food planned',
  dayLogs: 'localDate energy fatigue soreness steps minutes breaks pain notes complete',
  waterLogs: 'localDate amount',
  sleepLogs: 'localDate startAt endAt hours quality bed wake',
  fastLogs: 'localDate startAt endAt',
  measurements: 'localDate weight waist arm chest hips thigh notes',
  photos: 'localDate angle notes image',
  habits: 'name archived schedule reminder',
  habitLogs: 'habitId localDate status',
  groceries: 'name quantity unit price checked actual listId listName from to',
  reviews: 'a b text',
  suggestions: 'key source versionId decision before after reason',
  settings: 'theme fast schedule plan programId scope set favoriteFoods',
}
function tree(x, k = '', depth = 0) {
  check(depth < 14, 'Too deeply nested')
  if (x == null || typeof x === 'boolean') return
  if (typeof x === 'number') return check(num(x, 0, 1e15), 'Invalid numeric value')
  if (typeof x === 'string')
    return check(safeText(x, k === 'image' ? 5600000 : k === 'text' ? 500000 : 2000), 'Invalid string')
  check(typeof x === 'object' && Object.keys(x).length <= 500, 'Malformed object')
  for (let [key, v] of Object.entries(x)) tree(v, key, depth + 1)
}
const iso = (s) => typeof s === 'string' && isFinite(Date.parse(s)) && new Date(s).toISOString() === s
const str = (s) => safeText(s, 500) && !!s.trim()
function validateFood(x) {
  exact(x, base + props.foodLibrary)
  check(
    str(x.id) &&
      str(x.name) &&
      str(x.unit) &&
      str(x.source) &&
      ['Estimate', 'Label', 'Measured'].includes(x.confidence),
  )
  for (let k of ['grams', 'kcal', 'protein', 'carbs', 'fat', 'price'])
    check(x[k] === null || num(x[k], k === 'grams' ? 0.1 : 0, 1e9, k === 'price'))
  if (x.parts) check(Array.isArray(x.parts))
  if (x.parts)
    for (let p of x.parts) {
      exact(p, 'name unit quantity price')
      check(
        str(p.name) &&
          str(p.unit) &&
          num(p.quantity, 0.00001, 100) &&
          (p.price === null || num(p.price, 0, 1e9, true)),
      )
    }
}
async function decodePhoto(x) {
  check(/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(x.image), 'Invalid photo')
  const b = new Blob([Uint8Array.from(atob(x.image.split(',')[1]), (c) => c.charCodeAt(0))], {
    type: 'image/jpeg',
  })
  check(b.size <= 4000000, 'Photo too large')
  let im = await createImageBitmap(b)
  check(im.width <= 1600 && im.height <= 1600, 'Oversized image')
  im.close()
  x.image = b
}
export async function validateBackup(o) {
  exact(o, 'appId schemaVersion exportedAt counts records')
  check(
    o.appId === 'personal-fitness' && o.schemaVersion === 1 && iso(o.exportedAt),
    'Incompatible backup',
  )
  const r = o.records,
    m = {}
  exact(r, names.join(' '))
  exact(o.counts, names.join(' '))
  for (let n of names) {
    check(
      Array.isArray(r[n]) && r[n].length === o.counts[n] && r[n].length <= 200000,
      'Count mismatch · ' + n,
    )
    m[n] = new Map()
    for (let x of r[n]) {
      exact(x, base + props[n])
      tree(x)
      check(
        str(x.id) && !m[n].has(x.id) && iso(x.createdAt) && iso(x.updatedAt),
        'Duplicate or invalid ' + n,
      )
      m[n].set(x.id, x)
      if (props[n].includes('localDate')) check(validDate(x.localDate), 'Invalid date')
      for (let k of [
        'name',
        'notes',
        'cue',
        'limits',
        'reason',
        'text',
        'meal',
        'listName',
        'unit',
        'reminder',
        'objective',
        'outcome',
        'decision',
        'key',
        'source',
      ])
        if (x[k] != null) check(typeof x[k] === 'string')
      for (let k of [
        'fatigue',
        'soreness',
        'quality',
        'energy',
        'enjoyment',
        'fit',
        'effort',
        'recovery',
      ])
        if (x[k] != null) check(num(x[k], 1, 5, true))
    }
  }
  check(r.profile.length === 1 && r.goals.length, 'Missing profile')
  validateFields(r.profile[0], { ...fields, budget: ['budget', 'int', 0, 1e7, null, true] })
  for (let x of r.goals) {
    validateFields(x, targets)
    check(validDate(x.effectiveFrom))
  }
  const fk = (n, id) => {
    let x = m[n].get(id)
    check(x, 'Broken link · ' + n)
    return x
  }
  for (let x of r.exercises)
    check(
      !library.some((e) => x.id === e.id) &&
        str(x.name) &&
        str(x.group) &&
        str(x.equipment) &&
        ['none', 'unknown', 'potential', 'required'].includes(x.shoulder) &&
        typeof x.rehab === 'boolean' &&
        num(x.increment, 0.1, 50) &&
        ['seconds', 'metres', 'reps'].includes(x.unit),
      'Invalid exercise',
    )
  const old = D.exercises
  try {
    D.exercises = r.exercises
    for (let x of r.clearances)
      check(
        ex(x.exerciseId) &&
          validDate(x.date) &&
          validDate(x.review) &&
          typeof x.allowed === 'boolean' &&
          num(x.limit, 0, 500) &&
          str(x.limits),
        'Bad clearance',
      )
    for (let x of r.programVersions) {
      fk('programs', x.programId)
      check(num(x.versionNumber, 1, 1e7, true))
      validatePlan(x.plan)
    }
    for (let x of r.programs)
      check(
        fk('programVersions', x.versionId).programId === x.id &&
          str(x.name) &&
          ['Draft', 'Archived', 'Paused', 'Completed'].includes(x.status),
      )
    let seen = new Set()
    for (let x of r.programActivations) {
      check(
        validDate(x.effectiveFrom) &&
          typeof x.cancelled === 'boolean' &&
          (x.cancelled || !seen.has(x.effectiveFrom)),
        'Conflicting schedule',
      )
      if (!x.cancelled) seen.add(x.effectiveFrom)
      if (x.programId !== null) check(fk('programVersions', x.versionId).programId === x.programId)
      else check(x.versionId === null)
    }
    for (let x of r.calendar) {
      fk('programActivations', x.activationId)
      check(x.id === x.activationId + '_' + x.localDate)
      if (x.session !== null) validateSession(x.session)
    }
    for (let x of r.planTrials) {
      fk('programActivations', x.activationId)
      check(validDate(x.start) && validDate(x.end) && x.start <= x.end && str(x.name))
    }
    check(r.workouts.filter((w) => w.status === 'active').length <= 1)
    const plannedDays = new Set()
    for (let w of r.workouts) {
      if (w.activationId === null) check(w.programId === null && w.versionId === null)
      else {
        check(!plannedDays.has(w.localDate))
        plannedDays.add(w.localDate)
        let a = fk('programActivations', w.activationId)
        check(a.versionId === w.versionId && a.programId === w.programId && w.programId)
      }
      validateSession(w.original)
      validateSession(w.actual)
      check(iso(w.startAt) && ['active', 'finished', 'skipped'].includes(w.status))
      if (w.status !== 'skipped') {
        check(
          Array.isArray(w.skips) &&
            w.skips.every((n) => num(n, 0, 29, true)) &&
            typeof w.pain === 'boolean' &&
            num(w.pausedMs, 0, 1e15) &&
            (w.pausedAt === null || num(w.pausedAt, 1, 1e15)),
        )
        exact(w.safetyCheck, 'q0 q1 q2 q3 q4 ready')
        check(
          w.safetyCheck.ready === true && [0, 1, 2, 3, 4].every((i) => w.safetyCheck['q' + i] === 'No'),
        )
      }
      if (w.status === 'finished') check(iso(w.finishAt) && num(w.duration, 0, 1e15))
    }
    function validateSet(x) {
      exact(x, base + props.sets)
      check(
        num(x.index, 0, 29, true) &&
          (x.position == null || num(x.position, 0, 99, true)) &&
          fk('workouts', x.workoutId).actual.items[x.index]?.exerciseId === x.exerciseId &&
          num(x.load, 0, 500) &&
          num(x.value, 1, ex(x.exerciseId).unit === 'reps' ? 100 : 50000, true) &&
          num(x.rest, 0, 900, true) &&
          (x.rir === null || num(x.rir, 0, 10, true)) &&
          ['warm', 'formOK', 'pain', 'failed'].every((k) => typeof x[k] === 'boolean'),
        'Invalid set',
      )
    }
    r.sets.forEach(validateSet)
    for (let t of r.timerState)
      check(
        t.id === 'rest' &&
          fk('workouts', t.workoutId).status === 'active' &&
          num(t.deadline, 1, 1e15) &&
          (t.total == null || num(t.total, 0, 1e15)) &&
          (t.remaining === null || num(t.remaining, 0, 1e15)),
      )
    for (let x of r.settings) {
      if (x.id === 'builder') {
        check(['today', 'plan'].includes(x.scope))
        validatePlan(x.plan)
        if (x.programId) fk('programs', x.programId)
      } else if (x.id === 'undo') {
        validateSet(x.set)
        check(fk('workouts', x.set.workoutId).status === 'active' && !m.sets.has(x.set.id))
      } else
        check(
          x.id === 'prefs' &&
            (x.favoriteFoods == null ||
              (Array.isArray(x.favoriteFoods) && x.favoriteFoods.every(str))) &&
            (!x.theme || ['Light', 'Dark', 'System'].includes(x.theme)) &&
            (x.fast == null || typeof x.fast === 'boolean'),
        )
    }
    for (let x of r.suggestions) {
      fk('programVersions', x.versionId)
      validateItem(x.before)
      validateItem(x.after)
    }
  } finally {
    D.exercises = old
  }
  r.foodLibrary.forEach(validateFood)
  for (let x of r.foodLogs) {
    validateFood(x.food)
    check(
      str(x.meal) &&
        /^\d\d:\d\d$/.test(x.time) &&
        num(x.quantity, 0.00000001, 500) &&
        typeof x.planned === 'boolean',
    )
  }
  for (let x of r.waterLogs) check(num(x.amount, 1, 5000, true))
  for (let x of r.sleepLogs)
    check(
      iso(x.startAt) &&
        iso(x.endAt) &&
        new Date(Date.parse(x.endAt) + 28800000).toISOString().slice(0, 10) === x.localDate &&
        duration(x.startAt, x.endAt) === x.hours,
    )
  for (let x of r.fastLogs)
    check(iso(x.startAt) && (x.endAt === null || (iso(x.endAt) && x.endAt >= x.startAt)))
  check(r.fastLogs.filter((x) => !x.endAt).length <= 1)
  for (let x of r.dayLogs)
    check(
      (x.breaks == null || num(x.breaks, 0, 500, true)) &&
        (x.minutes == null || num(x.minutes, 0, 1440, true)) &&
        (x.steps == null || num(x.steps, 0, 150000, true)) &&
        ['complete', 'pain'].every((k) => x[k] == null || typeof x[k] === 'boolean'),
    )
  for (let x of r.measurements)
    for (let k of ['weight', 'waist', 'arm', 'chest', 'hips', 'thigh'])
      check(x[k] === null || num(x[k], 5, 500))
  for (let x of r.habits)
    check(
      str(x.name) &&
        (x.reminder === null || /^\d\d:\d\d$/.test(x.reminder)) &&
        Array.isArray(x.schedule) &&
        x.schedule.every((k) => num(k, 0, 6, true)) &&
        typeof x.archived === 'boolean',
    )
  for (let x of r.habitLogs) {
    fk('habits', x.habitId)
    check(['Rest', 'Skipped', 'Done', 'Not logged'].includes(x.status))
  }
  for (let x of r.groceries)
    check(
      validDate(x.from) &&
        validDate(x.to) &&
        str(x.listId) &&
        str(x.name) &&
        str(x.unit) &&
        num(x.quantity, 1e-8, 1e10) &&
        typeof x.checked === 'boolean' &&
        ['price', 'actual'].every((k) => x[k] === null || num(x[k], 0, 1e10, true)),
    )
  for (let x of r.reviews) check(validDate(x.a) && validDate(x.b) && str(x.text.slice(0, 100)))
  for (let x of r.photos) {
    check(['Front', 'Side', 'Back'].includes(x.angle))
    await decodePhoto(x)
  }
  return r
}
function restore() {
  edit(
    'Restore private backup',
    {},
    {},
    async () => {
      let o = parse(await read(document.querySelector('#backup').files[0])),
        r = await validateBackup(o)
      sheet(
        'Replace local records?',
        note(
          'Only restore your own trusted backup. This replaces all local data, including photos. Clinical permissions must be reviewed again.',
        ) +
          small(o.exportedAt) +
          small(
            names
              .filter((n) => r[n].length)
              .map((n) => n + ' ' + r[n].length)
              .join(' · '),
          ) +
          (profile() ? btn('Back up current data first', () => backup(true)) : '') +
          btn(
            'Confirm replacement',
            async () => {
              for (let c of r.clearances) c.allowed = false
              if (r.workouts.some((w) => w.status === 'active')) r.profile[0].symptoms = true
              await save(null, r)
              location.reload()
            },
            'danger',
          ),
      )
    },
    'Validate backup',
    '<input type="file" aria-label="Backup JSON" id="backup" required accept=".json,application/json">',
  )
}
export function csvCell(v) {
  let s = typeof v === 'object' && v ? JSON.stringify(v) : String(v ?? '')
  return '"' + (/^[\s]*[=+@-]|^[\t\r\n]/.test(s) ? "'" : '') + s.replaceAll('"', '""') + '"'
}
function csv() {
  let rows = [['Store', 'Record ID', 'Date', 'Field', 'Value']]
  for (let n of names)
    if (n !== 'photos')
      for (let x of D[n])
        for (let [k, v] of Object.entries(x)) rows.push([n, x.id, x.localDate || x.createdAt, k, v])
  download(
    'journal.csv',
    '\ufeff' + rows.map((row) => row.map(csvCell).join(',')).join('\r\n'),
    'text/csv',
  )
}
function settingsUI() {
  navigator.storage
    ?.estimate?.()
    .then((s) => {
      let el = document.querySelector('#storage')
      if (el)
        el.textContent =
          'Origin storage · ' +
          (s.usage / 1e6).toFixed(1) +
          ' MB of ' +
          Math.floor(s.quota / 1e6) +
          ' MB'
    })
    .catch(() => {})
  return (
    small('Personal Fitness 2027 · v1.1 RC · Manila · metric · PHP') +
    link('Coach', 'Profile', 'Preferences and goals', open('Profile')) +
    btn('Appearance · ' + (settings().theme || 'System'), () =>
      edit('Appearance', { theme: ['Theme', ['System', 'Light', 'Dark']] }, settings(), (v) =>
        commit(() => put('settings', { ...v, id: 'prefs' })),
      ),
    ) +
    note(
      'Local data can be erased by iOS. Exports are unencrypted and contain private records. Keep backups in a secure location.',
    ) +
    '<small id="storage"></small>' +
    btn(
      'Export JSON backup',
      () =>
        edit(
          'Private backup',
          { photos: ['Include progress photos', 'check'] },
          {},
          (v) => backup(v.photos),
          'Download',
          small('Keep the file private.'),
        ),
      'primary',
    ) +
    btn('Restore backup', restore) +
    btn('Export journal CSV', () =>
      ask(
        'Export sensitive data?',
        small('Includes health details and notes. Excludes photos.'),
        csv,
        'Export',
      ),
    ) +
    btn(
      'Clear all local data',
      () =>
        edit(
          'Erase everything',
          { confirm: ['Type ERASE to confirm'] },
          {},
          async (v) => {
            check(v.confirm === 'ERASE', 'Confirmation does not match')
            await save(null, empty())
            location.reload()
          },
          'Permanently erase',
          note('All records and photos will be lost.'),
        ),
      'danger',
    )
  )
}
Object.assign(routes, {
  Settings: settingsUI,
  restore,
  importPlan,
  importAI: () => input('Import adjustments', aiPreview),
  privateImport: (fn) =>
    input('Private profile', (o) => {
      exact(o, Object.keys(fields).join(' '))
      validateFields(o, fields)
      fn(o)
    }),
  exportProfile: () =>
    ask(
      'Export private profile?',
      note('Contains health information.'),
      () =>
        download(
          'private-profile.json',
          JSON.stringify({
            ...Object.fromEntries(Object.keys(fields).map((k) => [k, profile()[k]])),
            budget: profile().budget == null ? null : profile().budget / 100,
          }),
        ),
      'Export',
    ),
})
