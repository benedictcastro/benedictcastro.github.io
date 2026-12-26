import { D, get, profile } from './db.js'
import {
  today,
  diff,
  range,
  goal,
  fmt,
  php,
  on,
  sum,
  mean,
  between,
  totals,
  trend,
  add,
  last,
} from './core.js'
import { slot, finished, working, ex, program, active } from './training.js'
export function adherence(a, b, activationId) {
  let result = {}
  for (let kind of ['Strength', 'Recovery']) {
    let xs = range(a, b > today() ? today() : b)
      .map(slot)
      .filter((x) => x.s?.kind === kind && (!activationId || x.a.id === activationId))
    let n = xs.length,
      count = xs.filter((x) => x.w?.status === 'finished').length
    result[kind] = {
      count,
      n,
      percent: n ? (count * 100) / n : null,
      skipped: xs.filter((x) => x.w?.status === 'skipped').length,
    }
  }
  return result
}
const avg = (xs, f) => {
  let vs = xs.map(f).filter((v) => v != null)
  return fmt(mean(vs)) + ' (n=' + vs.length + ')'
}
export function strength(ws) {
  const groups = new Map(),
    lookup = new Map(ws.map((w) => [w.id, w]))
  for (let x of D.sets) {
    let w = lookup.get(x.workoutId)
    if (!w || x.failed || x.warm || x.pain) continue
    let e = ex(x.exerciseId),
      key = e.id + '@' + x.load,
      g = groups.get(key) || { id: e.id, load: x.load, unit: e.unit, best: {}, volume: 0 }
    g.best[w.localDate] = Math.max(g.best[w.localDate] || 0, x.value)
    if (e.unit === 'reps') g.volume += x.value * x.load
    groups.set(key, g)
  }
  return [...groups.values()]
}
export function stats(a, b, id = null, health = false, personal = false) {
  const dates = range(a, b),
    ws = finished().filter((w) => w.localDate >= a && w.localDate <= b && (!id || w.activationId === id))
  const ads = adherence(a, b, id),
    food = between('foodLogs', a, b).filter((x) => !x.planned),
    days = between('dayLogs', a, b),
    sleep = between('sleepLogs', a, b),
    weights = between('measurements', a, b)
  const foodDays = dates
    .map((d) => ({ d, ...totals(food.filter((f) => f.localDate === d)) }))
    .filter((t) => t.kcal != null)
  const measure = (k) => {
    let vs = weights.filter((x) => x[k] != null).sort((x, y) => x.localDate.localeCompare(y.localDate))
    return vs.length
      ? fmt(vs[0][k]) + ' → ' + fmt(vs.at(-1)[k]) + ' (n=' + vs.length + ')'
      : 'insufficient data'
  }
  const trials = D.planTrials.filter((x) => (!id || x.activationId === id) && x.start <= b && x.end >= a)
  const habits = D.habitLogs.filter((l) => l.localDate >= a && l.localDate <= b)
  const water = between('waterLogs', a, b),
    cost = foodDays.filter((x) => x.price != null)
  return [
    a + ' to ' + b + ' · ' + dates.length + ' days',
    ...Object.entries(ads).map(
      ([k, v]) =>
        k +
        ' ' +
        v.count +
        '/' +
        v.n +
        ' · ' +
        (v.n ? fmt(v.percent) + '%' : 'N/A') +
        ' · skipped ' +
        v.skipped,
    ),
    ws.length +
      ' finished · ' +
      fmt((ws.length * 7) / dates.length) +
      ' per week · mean minutes ' +
      avg(ws, (w) => w.duration / 60000),
    'Effort ' + avg(ws, (w) => w.effort) + ' · enjoyment ' + avg(ws, (w) => w.enjoyment),
    ...strength(ws).map((g) => {
      let vals = Object.keys(g.best)
          .sort()
          .map((k) => g.best[k]),
        e = ex(g.id)
      return (
        (personal ? e.name : get('exercises', g.id) ? 'Custom movement' : e.name) +
        ' @ ' +
        g.load +
        ' kg · ' +
        g.unit +
        ' ' +
        vals[0] +
        ' → ' +
        vals.at(-1) +
        ' · period best ' +
        Math.max(...vals) +
        ' · ' +
        vals.length +
        ' days' +
        (g.volume ? ' · ' + fmt(g.volume) + ' kg·reps' : '')
      )
    }),
    'Food days ' +
      foodDays.length +
      ' · marked complete ' +
      days.filter((d) => d.complete).length +
      ' · avg kcal ' +
      avg(foodDays, (x) => x.kcal) +
      ' · protein g ' +
      avg(foodDays, (x) => x.protein),
    'Mean % energy target ' +
      avg(foodDays, (x) => (x.kcal * 100) / goal(x.d).kcal) +
      ' · known intake cost ' +
      (cost.length ? php(sum(cost, (x) => x.price)) + ' over ' + cost.length + ' days' : 'unknown'),
    'Water mL ' +
      avg([...new Set(water.map((x) => x.localDate))], (d) =>
        sum(
          water.filter((x) => x.localDate === d),
          (x) => x.amount,
        ),
      ) +
      ' · steps ' +
      avg(days, (x) => x.steps),
    'Habits done ' +
      habits.filter((x) => x.status === 'Done').length +
      ' of ' +
      habits.length +
      ' entries',
    'Trials ' +
      trials.length +
      ' · fit ' +
      avg(trials, (x) => x.fit) +
      ' · effort ' +
      avg(trials, (x) => x.effort) +
      ' · recovery ' +
      avg(trials, (x) => x.recovery) +
      ' · enjoyment ' +
      avg(trials, (x) => x.enjoyment),
    ...(health
      ? [
          'Sleep hours ' +
            avg(sleep, (x) => x.hours) +
            ' · energy ' +
            avg(days, (x) => x.energy) +
            ' · soreness ' +
            avg(days, (x) => x.soreness) +
            ' · fatigue ' +
            avg(days, (x) => x.fatigue),
          'Symptoms reported on ' +
            days.filter((x) => x.pain).length +
            ' of ' +
            days.filter((x) => x.pain != null).length +
            ' check-ins · ' +
            ws.filter((x) => x.pain).length +
            ' workouts with symptoms',
          'Weight kg ' +
            measure('weight') +
            ' · waist cm ' +
            measure('waist') +
            ' · rolling weight ' +
            fmt(trend(a).value) +
            ' → ' +
            fmt(trend(b).value),
        ]
      : []),
    ...(personal
      ? trials.map(
          (t) =>
            t.name + ' · ' + [t.objective, t.outcome, t.symptoms, t.notes].filter(Boolean).join(' · '),
        )
      : []),
    'Compare matching variations and loads only. Short periods, partial records, equipment and schedule changes limit conclusions. Fewer than two observations cannot show change.',
  ].join('\n')
}
export function periods() {
  return D.programActivations
    .filter((a) => a.programId && a.effectiveFrom <= today())
    .map((a) => {
      let next = D.programActivations
        .filter((y) => !y.cancelled && y.effectiveFrom > a.effectiveFrom)
        .sort((x, y) => x.effectiveFrom.localeCompare(y.effectiveFrom))[0]
      let end = a.cancelled
        ? a.effectiveFrom
        : next && next.effectiveFrom <= today()
          ? add(next.effectiveFrom, -1)
          : today()
      let lastDay = get('programVersions', a.versionId).plan.end
      if (lastDay && lastDay < end) end = lastDay
      return { a, start: a.effectiveFrom, end, name: get('programVersions', a.versionId).plan.name }
    })
    .filter((x) => !x.a.cancelled || D.workouts.some((w) => w.activationId === x.a.id))
}
