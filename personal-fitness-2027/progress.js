import { D, put, get, profile } from './db.js'
import {
  check,
  fmt,
  add,
  range,
  today,
  trend,
  last,
  on,
  totals,
  sum,
  mean,
  goal,
  diff,
  monday,
} from './core.js'
import { ex, finished } from './training.js'
import {
  routes,
  btn,
  link,
  open,
  go,
  state,
  edit,
  commit,
  row,
  card,
  note,
  small,
  title,
  h,
  fold,
  render,
  sheet,
  notes,
  rating,
  remove,
  date,
} from './ui.js'
import { stats, periods, strength } from './analytics.js'
import { habitStats } from './journal.js'
import { intake, waterTotal, dayLog } from './nutrition.js'
let metric = 'Weight kg',
  end = today()
function chart() {
  let ds = range(add(end, -6), end)
  const metrics = {
    'Weight kg': (d) => last(on('measurements', d).filter((x) => x.weight != null))?.weight,
    '7-day kg': (d) => trend(d).value,
    'Waist cm': (d) => last(on('measurements', d).filter((x) => x.waist != null))?.waist,
    'Energy kcal': (d) => totals(intake(d)).kcal,
    'Protein g': (d) => totals(intake(d)).protein,
    'Carbs g': (d) => totals(intake(d)).carbs,
    'Fat g': (d) => totals(intake(d)).fat,
    'Water mL': waterTotal,
    'Sleep h': (d) => mean(on('sleepLogs', d).map((x) => x.hours)),
    'Energy /5': (d) => dayLog(d).energy,
    Steps: (d) => dayLog(d).steps,
    'Workout minutes': (d) =>
      sum(
        on('workouts', d).filter((x) => x.status === 'finished'),
        (x) => x.duration / 60000,
      ) || null,
  }
  for (let g of strength(finished()))
    metrics[ex(g.id).name + ' · ' + g.load + 'kg / ' + g.unit] = (d) => g.best[d]
  if (!metrics[metric]) metric = 'Weight kg'
  let vs = ds.map(metrics[metric]),
    valid = vs.filter((v) => v != null),
    max = Math.max(1, ...valid)
  return card(
    btn(h(metric) + ' ⌄', () =>
      sheet(
        'Choose metric',
        Object.keys(metrics)
          .map((k) =>
            btn(h(k), () => {
              metric = k
              render()
            }),
          )
          .join(''),
      ),
    ) +
      (valid.length
        ? ds
            .map((d, i) =>
              btn(
                '<span>' +
                  row('<span>' + d.slice(5) + '</span>', '<strong>' + fmt(vs[i], 2) + '</strong>') +
                  '<div class="track"><div style="width:' +
                  ((vs[i] / max) * 100 || 0) +
                  '%"></div></div></span>',
                () => {
                  state.day = d
                  go('Today', null, true)
                },
                'link',
              ),
            )
            .join('')
        : small('No entries in this window.')) +
      small(
        'Mean ' +
          fmt(mean(valid)) +
          ' · ' +
          valid.length +
          '/7 days. Trailing weight needs 3 distinct days. Tap a day to inspect.',
      ) +
      row(
        btn('Earlier', () => {
          end = add(end, -7)
          render()
        }),
        btn(end, () =>
          edit('Chart ending', { d: date(end, true) }, {}, (v) => {
            end = v.d
            render()
          }),
        ),
        btn('Later', () => {
          end = add(end, 7) > today() ? today() : add(end, 7)
          render()
        }),
      ),
  )
}
function trial(x = {}) {
  let options = periods()
    .reverse()
    .map((p) => [p.a.id, p.name + ' · ' + p.start])
  check(options.length, 'Activate a plan first')
  edit(
    'Training trial',
    {
      activationId: ['Activation', options],
      name: ['Trial name'],
      objective: notes('Approach, objective and expected outcome'),
      start: ['Start', 'date', null, null, today()],
      end: ['Review date', 'date', null, null, add(today(), 20)],
      outcome: notes('Actual performance and reason for switching'),
      effort: rating('Effort'),
      enjoyment: rating('Enjoyment'),
      fit: rating('Schedule fit'),
      recovery: rating('Recovery'),
      fatigue: rating('Fatigue'),
      symptoms: notes('Shoulder symptoms'),
      notes: notes('Observations'),
    },
    x,
    (v) => {
      check(v.start <= v.end, 'Check date range')
      return commit(() => put('planTrials', { ...v, id: x.id }))
    },
  )
}
function compare() {
  const ps = periods()
  return (
    note(
      'Review sustainability by completion, fit, symptoms and enjoyment. Rates use elapsed days, including rest days for weekly frequency. No winner is inferred.',
    ) +
    ps
      .reverse()
      .map((p) =>
        fold(
          p.name + ' · ' + p.start,
          '<pre>' + h(stats(p.start, p.end, p.a.id, true, true)) + '</pre>',
        ),
      )
      .join('') +
    (ps.length < 2 ? small('At least two activations are needed to compare.') : '')
  )
}
export function period(month, d = state.day) {
  let a = month ? d.slice(0, 8) + '01' : monday(d),
    b = month ? add(add(a, 32).slice(0, 8) + '01', -1) : add(a, 6)
  return [a, b > today() ? today() : b]
}
function assessment(month) {
  let [a, b] = period(month)
  if (a > b)
    return btn('Review current period', () => {
      state.day = today()
      render()
    })
  let text =
    'Goal · ' +
    profile().goal +
    '\n' +
    stats(a, b, null, true, true) +
    '\n' +
    habitStats(a, b)
      .map(({ x, count, total }) => x.name + ' · ' + count + '/' + total + ' on current schedule')
      .join('\n') +
    '\n\nPrevious equal window\n' +
    stats(add(a, -diff(b, a) - 1), add(a, -1), null, true, true) +
    '\n\nNext step today · ' +
    routes.readiness()
  return (
    row(
      ...[-1, 1].map((n) =>
        btn(n < 0 ? 'Earlier' : 'Later', () => {
          state.day = month ? add(a, n < 0 ? -1 : 32) : add(a, n * 7)
          render()
        }),
      ),
    ) +
    card('<pre>' + h(text) + '</pre>') +
    btn('Save assessment', () => commit(() => put('reviews', { a, b, text }))) +
    btn('Preview and share', () => routes.share(text)) +
    D.reviews
      .slice()
      .reverse()
      .map((x) =>
        fold(
          x.a + ' – ' + x.b,
          '<pre>' +
            h(x.text) +
            '</pre>' +
            btn('Preview and share', () => routes.share(x.text)) +
            remove('reviews', x.id),
        ),
      )
      .join('')
  )
}
Object.assign(routes, {
  Progress: () =>
    chart() +
    [
      'Measurements',
      'Photos',
      'Records',
      'Recovery',
      'Experiments',
      'Compare plans',
      'Weekly review',
      'Monthly report',
    ]
      .map((t, i) =>
        link(
          ['Progress', 'Coach', 'Train', 'moon', 'settings', 'calendar', 'book', 'book'][i],
          t,
          null,
          open(t),
        ),
      )
      .join(''),
  Experiments: () =>
    btn('New experiment', () => trial(), 'primary') +
    link('Progress', 'Compare plans', 'Activation periods', open('Compare plans')) +
    D.planTrials
      .map((x) =>
        card(
          h(x.name) +
            small(x.start + ' – ' + x.end + (x.end <= today() ? ' · review due' : '')) +
            row(
              btn('Edit trial', () => trial(x)),
              remove('planTrials', x.id),
            ),
        ),
      )
      .join(''),
  'Compare plans': compare,
  'Weekly review': () => assessment(false),
  'Monthly report': () => assessment(true),
})
