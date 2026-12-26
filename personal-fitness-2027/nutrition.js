import { D, put, get, del, uid, now, settings, profile } from './db.js'
import { clock, check, today, add, goal, totals, macro, fmt, php, sum, on, between } from './core.js'
import {
  routes,
  icon,
  btn,
  row,
  link,
  small,
  stack,
  card,
  note,
  title,
  h,
  sheet,
  ask,
  edit,
  commit,
  state,
  open,
  go,
  render,
  remove,
  searchable,
  fold,
  date,
  optional,
  notes,
} from './ui.js'
const seed = [
  ['Cooked white rice', 'cup', 158, 205, 4.3, 44.5, 0.4],
  ['Uncooked white rice', '100 g', 100, 365, 7, 80, 0.7],
  ['Egg, boiled', 'large egg', 50, 78, 6.3, 0.6, 5.3],
  ['Chicken breast, cooked', '100 g', 100, 165, 31, 0, 3.6],
  ['Sardines in oil, drained', '100 g', 100, 208, 25, 0, 11],
  ['Tuna in water, drained', '100 g', 100, 116, 26, 0, 1],
  ['Tilapia, cooked', '100 g', 100, 128, 26, 0, 2.7],
  ['Tofu, regular', '100 g', 100, 76, 8, 2, 4.8],
  ['Munggo, boiled plain', 'cup', 202, 212, 14, 39, 0.8],
  ['Pechay, raw', '100 g', 100, 13, 1.5, 2, 0.2],
  ['Kangkong, raw', '100 g', 100, 19, 2.6, 3, 0.2],
  ['Banana', 'medium', 118, 105, 1.3, 27, 0.4],
  ['Milk, whole', 'cup', 244, 149, 8, 12, 8],
  ['Coffee, black', 'cup', 240, 2, 0.3, 0, 0],
  ['Coffee + 4 g sugar + 10 g whole milk', 'cup', 254, 24, 0.6, 4.5, 0.3],
  ['Milk chocolate', '20 g', 20, 107, 1.5, 12, 6],
  ['Chicken adobo', 'portion'],
  ['Sinigang', 'bowl'],
  ['Fish balls, street food', 'stick'],
  ['Turon', 'piece'],
]
export const foods = () => [
  ...seed
    .map(([name, unit, grams = null, kcal = null, protein = null, carbs = null, fat = null], i) => ({
      id: 'food' + i,
      name,
      unit,
      grams,
      kcal,
      protein,
      carbs,
      fat,
      price: null,
      source: grams
        ? 'Generic estimate · typical composition, verify locally'
        : 'Recipe needed · values unknown',
      confidence: 'Estimate',
    }))
    .filter((x) => !get('foodLibrary', x.id)),
  ...D.foodLibrary,
]
const money = (n) => (n == null ? null : Math.round((n + Number.EPSILON) * 100))
const nutrients = (v) =>
  '≈ ' +
  fmt(v.kcal, 0) +
  ' kcal · P ' +
  fmt(v.protein) +
  ' / C ' +
  fmt(v.carbs) +
  ' / F ' +
  fmt(v.fat) +
  ' g · ' +
  php(v.price)
const stamp = (d) =>
  btn(
    d + ' · Change date',
    () =>
      edit('Diary date', { d: date(d) }, {}, (v) => {
        state.day = v.d
        render()
      }),
    'ghost',
  )
export function meter(k, t, n, max, unit, fn) {
  return btn(
    icon(k) +
      '<span><strong>' +
      h(t) +
      '</strong>' +
      small(fmt(n, 2) + ' / ' + fmt(max, 2) + ' ' + unit) +
      '</span><strong>' +
      (n != null && max ? fmt((n / max) * 100, 0) + '%' : '—') +
      '</strong>' +
      icon('next') +
      '<div class="track"><div style="width:' +
      Math.max(0, Math.min(100, (n / max) * 100 || 0)) +
      '%"></div></div>',
    fn,
    'meter',
  )
}
function foodEditor(f = {}) {
  edit(
    'Food per serving',
    {
      name: ['Food'],
      unit: ['Serving unit'],
      grams: ['Grams per serving', 'num', 0.1, 20000, null, true],
      ...Object.fromEntries(
        ['kcal', 'protein', 'carbs', 'fat'].map((k) => [
          k,
          [k === 'kcal' ? k : k + ' · g', 'num', 0, 20000, null, true],
        ]),
      ),
      cost: ['₱ per serving', 'num', 0, 100000, null, true],
      source: ['Source'],
      confidence: ['Confidence', ['Estimate', 'Label', 'Measured']],
    },
    { ...f, cost: f.price == null ? null : f.price / 100 },
    ({ cost, ...v }) => commit(() => put('foodLibrary', { ...v, id: f.id, price: money(cost) })),
    'Save food',
    small('Missing values stay unknown. Changes affect new entries only. ' + (f.source || '')),
  )
}
export function foodLog(f, x = {}, planned = false) {
  let grams = !!f.grams && profile().portion === 'Grams'
  edit(
    planned ? 'Plan a meal' : 'Log food',
    {
      localDate: date(state.day, !planned),
      meal: ['Meal · choose or type your own', 'text', null, 80, 'Breakfast'],
      time: ['Time', 'time', null, null, clock()],
      amount: ['Quantity', 'num', 0.001, 50000, grams ? f.grams : 1],
      unit: [
        'Unit',
        f.grams
          ? [
              [f.unit, f.unit + ' (' + fmt(f.grams) + ' g)'],
              ['__grams', 'Grams'],
            ]
          : [f.unit],
        null,
        null,
        grams ? '__grams' : f.unit,
      ],
      cost: ['₱ per serving', 'num', 0, 100000, null, true],
    },
    {
      ...x,
      cost: f.price == null ? null : f.price / 100,
      amount: x.id ? x.quantity * (grams ? f.grams : 1) : grams ? f.grams : 1,
    },
    (v) => {
      let quantity = v.unit === '__grams' ? v.amount / f.grams : v.amount
      check(quantity > 0 && quantity <= 500, 'Check portion size')
      return commit(
        () => {
          put('foodLogs', {
            id: x.id,
            localDate: v.localDate,
            time: v.time,
            meal: v.meal,
            quantity,
            food: { ...f, price: money(v.cost) },
            planned,
          })
          if (!planned)
            for (let d of new Set([x.localDate, v.localDate].filter(Boolean)))
              if (dayLog(d).complete) put('dayLogs', { ...dayLog(d), complete: false })
        },
        planned ? 'Meal planned' : 'Food saved',
        () => {
          state.day = v.localDate
          render()
        },
      )
    },
    planned ? 'Save meal' : 'Log food',
    card(h(f.name) + ' · ' + h(f.unit) + small(nutrients(f)) + small(f.source + ' · ' + f.confidence)),
  )
}
function selectFood(fn) {
  const count = new Map()
  for (let x of D.foodLogs) count.set(x.food.id, (count.get(x.food.id) || 0) + 1)
  const freq = (id) => count.get(id) || 0
  const recent = [
    ...new Set(
      D.foodLogs
        .slice()
        .reverse()
        .map((x) => x.food.id),
    ),
  ].slice(0, 4)
  sheet(
    'Choose food',
    btn('+ Custom food', () => foodEditor()) +
      small('Recent first, then frequently logged') +
      searchable(
        foods().sort(
          (a, b) =>
            Number(recent.includes(b.id)) - Number(recent.includes(a.id)) || freq(b.id) - freq(a.id),
        ),
        (f) =>
          link(
            'Nutrition',
            f.name,
            f.unit + ' · ' + fmt(f.kcal) + ' kcal · ' + freq(f.id) + ' uses',
            () => fn(f),
          ),
      ),
  )
}
let ingredients = []
function recipe() {
  sheet(
    'Recipe or saved meal',
    ingredients
      .map((x, i) =>
        btn(h(x.food.name) + ' × ' + x.quantity + ' · remove', () => {
          ingredients.splice(i, 1)
          recipe()
        }),
      )
      .join('') +
      btn('Add ingredient', () =>
        selectFood((food) =>
          edit(food.name, { quantity: ['Number of ' + food.unit, 'num', 0.01, 100, 1] }, {}, (v) => {
            ingredients.push({ ...v, food })
            recipe()
          }),
        ),
      ) +
      (ingredients.length
        ? small(nutrients(totals(ingredients))) +
          btn(
            'Save recipe',
            () =>
              edit('Yield', { name: ['Meal name'], count: ['Servings', 'int', 1, 100, 1] }, {}, (v) =>
                commit(() => {
                  const values = totals(ingredients)
                  for (let k in values)
                    if (values[k] != null)
                      values[k] = k === 'price' ? Math.round(values[k] / v.count) : values[k] / v.count
                  put('foodLibrary', {
                    ...values,
                    name: v.name,
                    unit: 'serving',
                    grams: null,
                    source: 'Saved recipe',
                    confidence: 'Estimate',
                    parts: ingredients.map((x) => ({
                      name: x.food.name,
                      quantity: x.quantity / v.count,
                      unit: x.food.unit,
                      price: x.food.price,
                    })),
                  })
                  ingredients = []
                }),
              ),
            'primary',
          )
        : ''),
  )
}
export const intake = (d) => on('foodLogs', d).filter((x) => !x.planned)
export const dayLog = (d) => on('dayLogs', d)[0] || { localDate: d }
export const waterTotal = (d) => {
  let xs = on('waterLogs', d)
  return xs.length ? sum(xs, (x) => x.amount) : null
}
export function waterEntry(x = {}) {
  edit(
    'Water',
    { localDate: date(state.day, true), amount: ['Water · mL', 'int', 1, 5000, 250] },
    x,
    (v) => commit(() => put('waterLogs', { ...v, id: x.id })),
  )
}
export function water(d) {
  let ml = waterTotal(d),
    litre = profile().units === 'L'
  return (
    meter(
      'drop',
      'Hydration',
      ml == null ? null : ml / (litre ? 1000 : 1),
      goal(d).water / (litre ? 1000 : 1),
      litre ? 'L' : 'mL',
      open('Water'),
    ) +
    row(
      ...[250, 500].map((amount) =>
        btn('+ ' + amount + ' mL', () => {
          check(d <= today(), 'Select today or earlier')
          return commit(() => put('waterLogs', { localDate: d, amount }), 'Water logged')
        }),
      ),
      btn('Custom', () => waterEntry()),
    )
  )
}
function diary() {
  let d = state.day,
    logs = intake(d),
    t = totals(logs),
    g = goal(d),
    day = dayLog(d),
    planned = on('foodLogs', d).filter((x) => x.planned)
  return (
    stamp(d) +
    meter('Nutrition', 'Energy', t.kcal, g.kcal, 'kcal', open('Profile')) +
    card(
      stack(
        ...['protein', 'carbs', 'fat'].map((k) =>
          row('<strong>' + k + '</strong>', fmt(t[k]) + ' / ' + g[k] + ' g'),
        ),
        small('Estimated · — means unknown. Consumed ' + php(t.price) + ' of ' + php(profile().budget)),
      ),
    ) +
    row(
      btn('+ Food', () => selectFood((f) => foodLog(f)), 'primary'),
      btn('Plan meal', () => selectFood((f) => foodLog(f, {}, true))),
    ) +
    [...new Set(logs.map((x) => x.meal))]
      .map((m) =>
        fold(
          m,
          logs
            .filter((x) => x.meal === m)
            .map(foodRow)
            .join('') +
            btn('Duplicate meal', () =>
              edit('Copy to', { localDate: date(d, true), meal: ['Meal'] }, { meal: m }, (v) =>
                commit(() => {
                  logs
                    .filter((x) => x.meal === m)
                    .forEach((x) => put('foodLogs', { ...x, id: undefined, ...v }))
                  if (dayLog(v.localDate).complete)
                    put('dayLogs', { ...dayLog(v.localDate), complete: false })
                }),
              ),
            ),
        ),
      )
      .join('') +
    (planned.length ? fold('Planned meals', planned.map(foodRow).join('')) : '') +
    (logs.length
      ? btn(day.complete ? 'Day complete · reopen' : 'Mark intake complete', () =>
          commit(() => put('dayLogs', { ...day, complete: !day.complete })),
        )
      : small('No food logged. Add a portion or copy an earlier meal.')) +
    link('book', 'Foods and recipes', 'Edit servings, nutrients and prices', open('Foods')) +
    link('Nutrition', 'Groceries', 'Generate lists from planned meals', open('Groceries')) +
    water(d) +
    link('clock', 'Overnight interval', settings().fast ? 'Enabled' : 'Optional · off', open('Fasting'))
  )
}
function foodRow(x) {
  return card(
    h(x.food.name) +
      ' × ' +
      fmt(x.quantity, 2) +
      ' ' +
      h(x.food.unit) +
      (x.food.grams ? ' (' + fmt(x.quantity * x.food.grams) + ' g)' : '') +
      ' · ' +
      h(x.time) +
      small(nutrients(totals([x]))) +
      small(x.food.source) +
      row(
        btn('Edit', () => foodLog(x.food, x, x.planned)),
        btn(
          'Delete',
          () =>
            ask('Delete entry?', small('Daily totals will be recalculated.'), () =>
              commit(() => {
                del('foodLogs', x.id)
                if (!x.planned && dayLog(x.localDate).complete)
                  put('dayLogs', { ...dayLog(x.localDate), complete: false })
              }, 'Deleted'),
            ),
          'danger',
        ),
      ) +
      (x.planned ? btn('Log as eaten', () => foodLog(x.food, x, false)) : ''),
  )
}
export function aggregate(logs) {
  let items = new Map()
  for (let { food, quantity } of logs)
    for (let part of food.parts || [{ ...food, quantity: 1 }]) {
      let k = JSON.stringify([part.name, part.unit]),
        o = items.get(k) || { name: part.name, unit: part.unit, quantity: 0, price: part.price }
      o.quantity += quantity * part.quantity
      if (o.price !== part.price) o.price = null
      items.set(k, o)
    }
  return [...items.values()]
}
function list() {
  let budget = profile().budget
  return (
    note(
      'Daily ' +
        php(budget) +
        ' · weekly ' +
        php(budget == null ? null : budget * 7) +
        '. Prices come from you. Purchases are separate from intake.',
    ) +
    btn(
      'Generate grocery list',
      () =>
        edit(
          'From planned meals',
          {
            name: ['List name'],
            from: ['Start', 'date', null, null, state.day],
            to: ['End', 'date', null, null, add(state.day, 6)],
          },
          {},
          (v) => {
            let xs = aggregate(between('foodLogs', v.from, v.to).filter((x) => x.planned))
            check(xs.length, 'Plan meals within this range first')
            let listId = uid()
            return commit(() =>
              xs.forEach((x) =>
                put('groceries', {
                  ...x,
                  listId,
                  listName: v.name,
                  from: v.from,
                  to: v.to,
                  checked: false,
                  actual: null,
                }),
              ),
            )
          },
        ),
      'primary',
    ) +
    fold(
      'Compare cost per 10 g protein',
      foods()
        .filter((x) => x.protein > 0 && x.price != null)
        .sort((a, b) => a.price / a.protein - b.price / b.protein)
        .map((x) => small(x.name + ' · ' + php((x.price * 10) / x.protein)))
        .join('') +
        small('Enter serving prices in Foods. Consider eggs, tofu or munggo as swaps where suitable.'),
    ) +
    [...new Set(D.groceries.map((x) => x.listId))]
      .reverse()
      .map((id) => {
        let xs = D.groceries.filter((x) => x.listId === id),
          x = xs[0],
          actual = sum(
            xs.filter((i) => i.checked),
            (i) => i.actual || 0,
          ),
          cap = budget == null ? null : budget * (1 + (Date.parse(x.to) - Date.parse(x.from)) / 86400000)
        return fold(
          x.listName + ' · ' + x.from,
          small(
            'Estimated ' +
              php(sum(xs, (i) => Math.round(i.quantity * i.price))) +
              (xs.some((i) => i.price == null) ? ' + unpriced' : '') +
              ' · spent ' +
              php(actual) +
              (xs.some((i) => i.checked && i.actual == null) ? ' + unknown' : '') +
              ' of ' +
              php(cap),
          ) +
            xs
              .map((i) =>
                card(
                  (i.checked ? '✓ ' : '') +
                    h(i.name) +
                    ' · ' +
                    fmt(i.quantity, 2) +
                    ' ' +
                    h(i.unit) +
                    small('Estimate each ' + php(i.price) + ' · paid ' + php(i.actual)) +
                    row(
                      btn('Edit / buy', () =>
                        edit(
                          'Grocery item',
                          {
                            name: ['Item or substitute'],
                            quantity: ['Quantity', 'num', 0.001, 50000],
                            unit: ['Unit'],
                            price: ['Estimate ₱ per unit', 'num', 0, 1e6, null, true],
                            actual: ['Actual ₱ total', 'num', 0, 1e6, null, true],
                            checked: ['Purchased', 'check'],
                          },
                          {
                            ...i,
                            price: i.price == null ? null : i.price / 100,
                            actual: i.actual == null ? null : i.actual / 100,
                          },
                          (v) =>
                            commit(() =>
                              put('groceries', {
                                ...v,
                                id: i.id,
                                price: money(v.price),
                                actual: money(v.actual),
                              }),
                            ),
                        ),
                      ),
                      remove('groceries', i.id),
                    ),
                ),
              )
              .join(''),
        )
      })
      .join('')
  )
}
function fasting() {
  let f = D.fastLogs.find((x) => !x.endAt)
  return (
    note(
      'Optional only. Stop if unwell. Prioritize sufficient food, training needs and medical advice. No calorie adjustment.',
    ) +
    btn('Interval settings', () =>
      edit(
        'Optional fasting',
        { fast: ['Enable', 'check'], schedule: optional('Preferred overnight schedule') },
        settings(),
        (v) => {
          check(!f || v.fast, 'Stop or cancel first')
          return commit(() => put('settings', { ...v, id: 'prefs' }))
        },
      ),
    ) +
    small(settings().schedule) +
    (f
      ? card(
          '<div class="timer" data-timer="fast"></div>' +
            row(
              btn('Stop', () => commit(() => put('fastLogs', { id: f.id, endAt: now() })), 'primary'),
              btn('Cancel', () =>
                ask('Cancel interval?', '', () => commit(() => del('fastLogs', f.id))),
              ),
            ),
        )
      : settings().fast
        ? btn(
            'Start interval',
            () => commit(() => put('fastLogs', { startAt: now(), endAt: null, localDate: today() })),
            'primary',
          )
        : '') +
    D.fastLogs
      .filter((x) => x.endAt)
      .reverse()
      .map((x) =>
        card(
          x.localDate +
            ' · ' +
            fmt((Date.parse(x.endAt) - Date.parse(x.startAt)) / 36e5) +
            ' h' +
            remove('fastLogs', x.id),
        ),
      )
      .join('')
  )
}
Object.assign(routes, {
  Nutrition: diary,
  Groceries: list,
  Fasting: fasting,
  Water: () =>
    stamp(state.day) +
    water(state.day) +
    on('waterLogs', state.day)
      .map((x) =>
        row(
          btn(x.amount + ' mL', () => waterEntry(x)),
          remove('waterLogs', x.id),
        ),
      )
      .join(''),
  Foods: () =>
    row(
      btn('+ Food', () => foodEditor()),
      btn('+ Recipe', recipe),
    ) +
    searchable(foods(), (f) =>
      fold(
        f.name,
        small(f.unit + ' · ' + nutrients(f)) +
          small(f.source) +
          (f.parts || []).map((p) => small(p.name + ' × ' + fmt(p.quantity))).join('') +
          row(
            btn('Log', () => foodLog(f)),
            btn('Edit', () => foodEditor(f)),
          ) +
          (get('foodLibrary', f.id) ? remove('foodLibrary', f.id) : ''),
      ),
    ),
})
