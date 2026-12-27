import { D, put, get, del, uid, now, settings, profile } from './db.js'
import { clock, check, today, add, goal, totals, macro, fmt, php, sum, on, between } from './core.js'
import {
  $,
  bar,
  heading,
  dateStepper,
  group,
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
  dateStepper(d, (x) => {
    state.day = x
    render()
  })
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
    '<div class="portion"><h3>' +
      h(f.name) +
      '</h3><div id="previewNutrition" aria-live="polite"></div>' +
      small(f.source + ' · ' + f.confidence) +
      '</div>',
  )
  const form = $('dialog form'),
    { amount, unit, cost } = form.elements
  form.classList.add('portionForm')
  let previousUnit = unit.value
  function preview() {
    if (previousUnit !== unit.value) {
      if (amount.value)
        amount.value = fmt(+amount.value * (unit.value === '__grams' ? f.grams : 1 / f.grams), 6)
      previousUnit = unit.value
    }
    const q = +amount.value / (unit.value === '__grams' ? f.grams : 1)
    $('#previewNutrition').textContent =
      q > 0 && q <= 500
        ? nutrients(
            totals([{ quantity: q, food: { ...f, price: cost.value ? money(+cost.value) : null } }]),
          )
        : 'Check serving quantity'
  }
  form.addEventListener('input', preview)
  preview()
}
function selectFood(fn, meal = '', selected = 'All', search = '') {
  const count = new Map()
  for (let x of D.foodLogs) if (!x.planned) count.set(x.food.id, (count.get(x.food.id) || 0) + 1)
  const all = foods(),
    freq = (f) => count.get(f.id) || 0
  const recent = [
    ...new Set(
      D.foodLogs
        .filter((x) => !x.planned)
        .slice()
        .reverse()
        .map((x) => x.food.id),
    ),
  ]
    .map((id) => all.find((f) => f.id === id))
    .filter(Boolean)
  const filters = {
    All: all,
    Recent: recent,
    Frequent: all.filter(freq).sort((a, b) => freq(b) - freq(a)),
    Saved: all.filter((f) => settings().favoriteFoods?.includes(f.id)),
    Custom: D.foodLibrary.filter((f) => !f.parts),
    Recipes: D.foodLibrary.filter((f) => f.parts),
  }

  sheet(
    meal || 'Add food',
    '<div class="searchbox">' +
      icon('search') +
      '<input type="search" aria-label="Search foods" placeholder="Search rice, eggs, munggo…" id="findFood"></div><div class="filter">' +
      Object.keys(filters)
        .map((k) =>
          btn(
            k,
            () => {
              selected = k
              update()
            },
            'filterBtn',
          ),
        )
        .join('') +
      '</div><div id="matches" class="group"></div>' +
      btn('+ Custom food', () => foodEditor(), 'secondary'),
  )
  const input = $('#findFood')
  input.value = search
  function favorite(f) {
    const saved = new Set(settings().favoriteFoods || [])
    if (saved.has(f.id)) saved.delete(f.id)
    else saved.add(f.id)
    const query = input.value
    return commit(
      () => put('settings', { id: 'prefs', favoriteFoods: [...saved] }),
      '',
      () => selectFood(fn, meal, selected, query),
    )
  }
  const rows = new Map(
    all.map((f) => [
      f.id,
      '<div class="foodOption">' +
        link(
          f.parts ? 'bowl' : 'Nutrition',
          f.name,
          f.unit + ' · ' + fmt(f.kcal) + ' kcal' + (freq(f) ? ' · ' + freq(f) + ' logs' : ''),
          () => fn(f),
        ) +
        btn(
          icon('star'),
          () => favorite(f),
          settings().favoriteFoods?.includes(f.id) ? 'icon starred' : 'icon',
          (settings().favoriteFoods?.includes(f.id) ? 'Unsave ' : 'Save ') + f.name,
        ) +
        '</div>',
    ]),
  )
  function update() {
    const query = input.value.toLowerCase().trim()
    document
      .querySelectorAll('.filterBtn')
      .forEach((b) => b.setAttribute('aria-pressed', b.textContent === selected))
    const items = filters[selected].filter((f) => f.name.toLowerCase().includes(query))
    $('#matches').innerHTML =
      items.map((f) => rows.get(f.id)).join('') ||
      card('No matching foods here.' + small('Try All or create a custom food.'))
  }
  input.oninput = update
  update()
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
export function energySummary(d, compact = false) {
  const logs = intake(d),
    t = totals(logs),
    g = goal(d),
    delta = t.kcal == null ? null : g.kcal - t.kcal
  const number = (n) => (n == null ? '—' : Number(fmt(n)).toLocaleString('en-US'))
  const value = delta == null ? '—' : number(Math.abs(delta))
  const progress = Math.min(100, (100 * (t.kcal ?? 0)) / g.kcal)
  const ring =
    '<div class="calRing"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="53"/><circle class="arc" cx="60" cy="60" r="53" pathLength="100" stroke-dasharray="' +
    progress +
    ' 100"/></svg><div><strong>' +
    value +
    '</strong>' +
    small(
      delta == null ? (logs.length ? 'Unknown' : 'No entries') : delta < 0 ? 'kcal above' : 'kcal left',
    ) +
    '</div></div>'
  return (
    '<section class="summary card">' +
    btn(
      '<strong>' + (compact ? 'Nutrition' : 'Calories & macros') + '</strong>' + icon('next'),
      compact ? () => go('Nutrition', null, true) : open('Profile'),
      'cardHead',
    ) +
    '<div class="fuel">' +
    ring +
    '<div class="macros">' +
    ['protein', 'carbs', 'fat']
      .map(
        (k, i) =>
          '<div><div class="spread"><b>' +
          ['Protein', 'Carbs', 'Fat'][i] +
          '</b><span>' +
          fmt(t[k]) +
          ' / ' +
          g[k] +
          ' g</span></div>' +
          bar(t[k], g[k]) +
          '</div>',
      )
      .join('') +
    '</div></div><div class="summaryFoot"><span>Consumed <b>' +
    number(t.kcal) +
    ' kcal</b></span><span>Goal <b>' +
    number(g.kcal) +
    ' kcal</b></span></div>' +
    (logs.length && delta == null ? small('Calories unavailable for at least one serving.') : '') +
    '</section>'
  )
}
export function waterActions(d) {
  return (
    '<div class="hydrationActions">' +
    [150, 250, 500]
      .map((amount) =>
        btn(
          '+ ' + amount,
          () => {
            check(d <= today(), 'Select today or earlier')
            return commit(() => put('waterLogs', { localDate: d, amount }), 'Added ' + amount + ' mL')
          },
          'soft',
          '+ ' + amount + ' mL',
        ),
      )
      .join('') +
    btn('Custom', () => waterEntry(), 'soft') +
    '</div>'
  )
}
export function water(d) {
  const ml = waterTotal(d),
    target = goal(d).water,
    div = profile().units === 'L' ? 1000 : 1,
    unit = div === 1 ? 'mL' : 'L'
  return (
    '<section class="card hydration">' +
    btn(
      icon('drop') + '<span>Water</span>' + icon('next'),
      state.page === 'Water' ? open('Profile') : open('Water'),
      'cardHead',
    ) +
    '<div class="spread"><b>' +
    fmt(ml == null ? null : ml / div, 2) +
    ' / ' +
    fmt(target / div, 2) +
    ' ' +
    unit +
    '</b>' +
    small(ml == null ? 'No entries' : fmt(Math.max(0, target - ml) / div, 2) + ' ' + unit + ' left') +
    '</div>' +
    bar(ml, target) +
    waterActions(d) +
    '</section>'
  )
}
const mealNames = ['Breakfast', 'Lunch', 'Dinner', 'Snacks']
const category = (x) => (x.meal === 'Snack' ? 'Snacks' : x.meal)
function diaryMeal(m, logs, d) {
  const xs = logs.filter((x) => category(x) === m),
    t = totals(xs)
  const addFood = () => selectFood((f) => foodLog(f, { meal: m }, d > today()), m)
  const duplicate = () =>
    edit('Copy meal', { localDate: date(d, true), meal: ['Meal'] }, { meal: m }, (v) =>
      commit(() => {
        xs.forEach((x) => put('foodLogs', { ...x, id: undefined, ...v }))
        if (dayLog(v.localDate).complete) put('dayLogs', { ...dayLog(v.localDate), complete: false })
      }, 'Meal copied'),
    )
  return (
    '<section class="meal"><details open><summary>' +
    icon(['cup', 'sun', 'moon', 'leaf'][mealNames.indexOf(m)] || 'bowl') +
    '<span>' +
    h(m) +
    small(
      xs.length
        ? fmt(t.kcal) + ' kcal · ' + xs.length + ' item' + (xs.length > 1 ? 's' : '')
        : 'No foods logged',
    ) +
    '</span>' +
    icon('down') +
    '</summary>' +
    xs
      .map((x) =>
        btn(
          '<span>' +
            h(x.food.name) +
            small(
              (x.food.unit === '100 g'
                ? fmt(x.quantity * 100) + ' g'
                : fmt(x.quantity, 2) + ' × ' + x.food.unit) +
                ' · ' +
                x.time,
            ) +
            '</span><b>' +
            fmt(totals([x]).kcal) +
            ' kcal</b>' +
            icon('more'),
          () => sheet(x.food.name, foodRow(x)),
          'foodLine',
        ),
      )
      .join('') +
    (xs.length ? btn('Duplicate meal', duplicate, 'textButton') : '') +
    '</details>' +
    btn(icon('plus'), addFood, 'addMeal', 'Add food to ' + m) +
    '</section>'
  )
}
function diary() {
  const d = state.day,
    logs = intake(d),
    t = totals(logs),
    day = dayLog(d),
    planned = on('foodLogs', d).filter((x) => x.planned),
    budget = profile().budget
  return (
    stamp(d) +
    energySummary(d) +
    heading(
      'Meal diary',
      btn(icon('plus') + 'Add food', () => selectFood((f) => foodLog(f, {}, d > today())), 'action'),
    ) +
    [...new Set([...mealNames, ...logs.map(category)])].map((m) => diaryMeal(m, logs, d)).join('') +
    (logs.length
      ? btn(
          day.complete ? 'Day complete · reopen' : 'Mark intake complete',
          () => commit(() => put('dayLogs', { ...day, complete: !day.complete })),
          'secondary',
        )
      : '') +
    heading(
      'Planning',
      btn('Plan meal', () => selectFood((f) => foodLog(f, {}, true)), 'textButton'),
    ) +
    (planned.length ? fold('Planned meals · ' + planned.length, planned.map(foodRow).join('')) : '') +
    card(
      '<h3>Food budget</h3><div class="cost"><div>' +
        small('Consumed') +
        '<strong>' +
        php(t.price) +
        '</strong></div><div>' +
        small('Planned') +
        '<strong>' +
        php(totals(planned).price) +
        '</strong></div><div>' +
        small('Daily limit') +
        '<strong>' +
        php(budget) +
        '</strong></div></div>' +
        (budget && t.price != null ? bar(t.price, budget) : '') +
        small('Estimates only. Missing prices stay unknown.'),
    ) +
    water(d) +
    group(
      link('book', 'Foods and recipes', 'Edit servings, nutrients and prices', open('Foods')),
      link('Nutrition', 'Groceries', 'Generate lists from planned meals', open('Groceries')),
      link(
        'clock',
        'Overnight interval',
        settings().fast ? 'Enabled' : 'Optional · off',
        open('Fasting'),
      ),
    )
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
              php(
                xs.some((i) => i.price != null)
                  ? sum(
                      xs.filter((i) => i.price != null),
                      (i) => Math.round(i.quantity * i.price),
                    )
                  : null,
              ) +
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
