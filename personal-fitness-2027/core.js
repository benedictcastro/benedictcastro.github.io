import { D, get, profile } from './db.js'
export const check = (v, msg = 'Invalid or incomplete data') => {
  if (!v) throw Error(msg)
}
export const local = (ms = Date.now()) => new Date(ms + 28800000).toISOString(),
  today = () => local().slice(0, 10),
  clock = () => local().slice(11, 16)
export const add = (d, n) => new Date(Date.parse(d) + 86400000 * n).toISOString().slice(0, 10),
  diff = (a, b) => (Date.parse(a) - Date.parse(b)) / 86400000,
  weekday = (d) => (new Date(d).getUTCDay() + 6) % 7,
  monday = (d) => add(d, -weekday(d))
export const validDate = (d) =>
  typeof d === 'string' &&
  /^(19|20|21)\d\d-\d\d-\d\d$/.test(d) &&
  isFinite(Date.parse(d)) &&
  add(d, 0) === d
export const range = (a, b) =>
  Array.from({ length: Math.min(37000, Math.max(0, diff(b, a) + 1)) }, (_, i) => add(a, i))
export const days = 'Mon Tue Wed Thu Fri Sat Sun'.split(' '),
  on = (s, d) => D[s].filter((x) => x.localDate === d),
  between = (s, a, b) => D[s].filter((x) => x.localDate >= a && x.localDate <= b)
export const last = (xs, k = 'localDate') =>
  xs
    .slice()
    .sort((x, y) => x[k].localeCompare(y[k]) || x.updatedAt.localeCompare(y.updatedAt))
    .at(-1)
export const goal = (d) =>
  last(
    D.goals.filter((g) => g.effectiveFrom <= d),
    'effectiveFrom',
  ) ||
  D.goals[0] ||
  {}
export const sum = (xs, f = (x) => x) => xs.reduce((a, x) => a + f(x), 0),
  mean = (xs) => (xs.length ? sum(xs) / xs.length : null),
  fmt = (n, p = 1) => (n == null ? '—' : String(+n.toFixed(p))),
  php = (n) => (n == null ? 'Unknown' : '₱' + (n / 100).toFixed(2))
export const num = (v, min, max, int = false) =>
  typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max && (!int || Number.isInteger(v))
export const safeText = (s, max = 200) =>
  typeof s === 'string' && s.length <= max && !/[<>\u0000-\u0008]/.test(s)
export const exact = (o, keys) =>
  check(
    o &&
      Object.getPrototypeOf(o) === Object.prototype &&
      Object.keys(o).every((k) => keys.split(' ').includes(k)),
    'Unsupported fields',
  )
export const duration = (start, end) => {
  const h = (Date.parse(end) - Date.parse(start)) / 36e5
  check(num(h, 0.01, 24), 'Check sleep times (up to 24 hours)')
  return h
}
export const energy = (p) => 10 * p.weight + 6.25 * p.height - 5 * p.age + (p.sex === 'Male' ? 5 : -161)
export const macro = (p) => 4 * p.protein + 4 * p.carbs + 9 * p.fat
export function totals(logs) {
  const out = {}
  for (let k of ['kcal', 'protein', 'carbs', 'fat', 'price'])
    out[k] =
      !logs.length || logs.some((x) => x.food[k] == null)
        ? null
        : sum(logs, (x) =>
            k === 'price' ? Math.round(x.food.price * x.quantity) : x.food[k] * x.quantity,
          )
  return out
}
export function trend(d) {
  const xs = between('measurements', add(d, -6), d).filter((x) => x.weight != null)
  const vals = [...new Set(xs.map((x) => x.localDate))].map(
    (k) => last(xs.filter((x) => x.localDate === k)).weight,
  )
  return { count: vals.length, value: vals.length >= 3 ? mean(vals) : null }
}
export const countdown = (timer, ms = Date.now()) => timer.remaining ?? Math.max(0, timer.deadline - ms)
