import test from 'node:test'
import assert from 'node:assert/strict'
import { D, empty } from '../db.js'
import {
  today,
  add,
  trend,
  macro,
  energy,
  totals,
  duration,
  countdown,
  weekday,
  local,
} from '../core.js'
import {
  blocked,
  rx,
  templates,
  validatePlan,
  issues,
  slot,
  records,
  session,
  active,
} from '../training.js'
import { adherence, strength } from '../analytics.js'
globalThis.document = { addEventListener() {}, querySelector() {} }
globalThis.window = {}
globalThis.matchMedia = () => ({})
const { proposal } = await import('../coach.js')
const { aggregate } = await import('../nutrition.js')
const { validateBackup, csvCell } = await import('../transfer.js')
const d = today()
test.beforeEach(() => Object.assign(D, empty()))
test('adult energy, macros, snapshot, price and missing values', () => {
  assert.equal(energy({ weight: 80, height: 180, age: 40, sex: 'Female' }), 1564)
  assert.equal(macro({ protein: 100, carbs: 200, fat: 50 }), 1650)
  let x = {
    quantity: 1.5,
    food: { price: 101, kcal: 205, protein: 4, carbs: 44, fat: null, name: 'Rice', unit: 'cup' },
  }
  assert.deepEqual(totals([x]), { price: 152, kcal: 307.5, protein: 6, carbs: 66, fat: null })
  assert.equal(aggregate([x, x])[0].quantity, 3)
  assert.equal(totals([]).protein, null)
})
test('midnight, leap day, overnight and timers', () => {
  assert.equal(local(Date.parse('2028-02-28T16:00Z')).slice(0, 10), '2028-02-29')
  assert.equal(add('2028-02-29', 1), '2028-03-01')
  assert.equal(duration('2031-05-01T21:00+08:00', '2031-05-02T05:30+08:00'), 8.5)
  assert.throws(() => duration('2030-05-01', '2029-05-02'))
  assert.equal(countdown({ deadline: 120000 }, 90000), 30000)
  assert.equal(countdown({ deadline: 120000, remaining: 80000 }, 140000), 80000)
  assert.equal(countdown({ deadline: 120000 }, 140000), 0)
})
test('weight average uses latest per day, no interpolation', () => {
  D.measurements = [0, 1, 1, 9].map((n, i) => ({
    weight: 80 + i,
    localDate: add(d, -n),
    updatedAt: String(i),
  }))
  assert.equal(trend(d).value, null)
  D.measurements.push({ localDate: add(d, -6), weight: 81, updatedAt: '4' })
  assert.deepEqual(trend(d), { value: 81, count: 3 })
})
test('locked movements, upper, lower, clearance expiry, unknown, invalid plan', () => {
  for (let id of ['push', 'pull', 'back', 'carry', 'plank', 'unknown']) assert.ok(blocked(id))
  D.clearances = [{ exerciseId: 'back', date: d, review: d, allowed: true, limit: 15 }]
  assert.equal(blocked('back', 15), '')
  assert.ok(blocked('back', 16))
  assert.ok(blocked('back', 1, add(d, 1)))
  D.exercises = [{ id: 'new', shoulder: 'unknown' }]
  assert.ok(blocked('new'))
  for (let p of templates()) assert.deepEqual(issues(p), [])
  for (let bad of [
    { sets: 0 },
    { load: Infinity },
    { rir: -1 },
    { max: 0 },
    { rest: 9999 },
    { exerciseId: 'fake' },
    { notes: '<script>' },
    { allowed: true },
  ]) {
    let p = templates()[0]
    Object.assign(p.sessions[0].items[0], bad)
    assert.throws(() => validatePlan(p))
  }
})
test('past prescription overrides cancelled version, adherence excludes future', () => {
  let s = session(weekday(d), 'A', ['squat'])
  D.programActivations = [
    { id: 'a', effectiveFrom: d, versionId: '1' },
    { id: 'b', effectiveFrom: add(d, 1), versionId: '2' },
  ]
  D.programVersions = [
    { id: '1', plan: { sessions: [s], repeat: 1 } },
    { id: '2', plan: templates()[1] },
  ]
  assert.equal(slot(d).s.name, 'A')
  assert.equal(active(add(d, 1)).id, 'b')
  D.workouts = [{ activationId: 'a', original: structuredClone(s), status: 'finished', localDate: d }]
  s.name = 'changed'
  D.programActivations[0].cancelled = true
  assert.equal(slot(d).s.name, 'A')
  assert.equal(adherence(d, add(d, 14)).Strength.percent, 100)
  assert.equal(adherence(d, d).Recovery.percent, null)
})
test('two comparable dates required, missing RIR, symptoms, form and sleep hold progression', () => {
  let i = rx('chair')
  for (let n of [2, 1, 0]) {
    const date = add(d, -n)
    D.sleepLogs.push({ localDate: date, hours: 8, quality: 4 })
    D.dayLogs.push({ localDate: date, energy: 4, soreness: 1, fatigue: 1, pain: false })
    if (!n) break
    D.workouts.push({
      id: n,
      status: 'finished',
      startAt: date,
      localDate: date,
      skips: [],
      safetyCheck: {},
      actual: { items: [i] },
    })
    D.sets.push({ workoutId: n, value: 12, load: 0, exerciseId: i.exerciseId, rir: 3, formOK: true })
  }
  assert.equal(proposal(i).v.max, 13)
  assert.equal(records(D.workouts[0]).length, 1)
  assert.equal(records(D.workouts[1]).length, 0)
  for (let patch of [
    { rir: null },
    { rir: 1 },
    { pain: true },
    { warm: true },
    { failed: true },
    { formOK: false },
    { load: 1 },
  ]) {
    let old = D.sets[0]
    D.sets[0] = { ...old, ...patch }
    assert.equal(proposal(i), undefined)
    D.sets[0] = old
  }
  D.sleepLogs.pop()
  assert.equal(proposal(i), undefined)
})
test('CSV escaping and rejected backups', async () => {
  assert.equal(csvCell(' =2+2'), '"\' =2+2"')
  assert.equal(csvCell('a"b'), '"a""b"')
  await assert.rejects(validateBackup({ schemaVersion: 2 }))
})
test('ten thousand food and set rows', () => {
  let xs = Array.from({ length: 10000 }, (_, i) => ({
    workoutId: 'w',
    load: 20,
    value: 8,
    exerciseId: 'press',
    food: { kcal: 125, price: 500 },
    quantity: 1,
  }))
  D.sets = xs
  assert.equal(strength([{ id: 'w', localDate: d }])[0].volume, 1600000)
  assert.equal(totals(xs).price, 5000000)
})
