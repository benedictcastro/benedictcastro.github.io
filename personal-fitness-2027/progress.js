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
  icon,
  group,
  heading,
  dateStepper,
  dateLabel,
  searchable,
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
let span = 7,
  selected = null,
  metric = 'Weight kg',
  end = today()
function chart() {
  let ds = range(add(end, 1 - span), end)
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
  const values = ds.map(metrics[metric]),
    valid = values.filter((x) => x != null),
    peak = Math.max(...valid, 1)
  const inspect = selected != null && ds.includes(selected) ? selected : null
  const data = inspect ? values[ds.indexOf(inspect)] : mean(valid)
  function choose() {
    sheet(
      'Select metric',
      searchable(Object.keys(metrics), (k) =>
        btn(
          h(k),
          () => {
            selected = null
            metric = k
            render()
          },
          metric === k ? 'soft' : '',
        ),
      ),
    )
  }
  const chunk = Math.ceil(ds.length / 7),
    blocks = Array.from({ length: Math.ceil(ds.length / chunk) }, (_, i) =>
      ds.slice(i * chunk, (i + 1) * chunk),
    )
  const lineMetric = ['Weight kg', '7-day kg', 'Waist cm'].includes(metric)
  const averages = blocks.map((dates, i) =>
    mean(values.slice(i * chunk, (i + 1) * chunk).filter((x) => x != null)),
  )
  const low = Math.min(...valid),
    high = Math.max(...valid),
    spread = Math.max(2, high - low)
  const y = (v) => 60 - ((v - (low + high) / 2) / spread) * 94
  const line =
    lineMetric && valid.length
      ? '<svg aria-hidden="true" class="trendLine" viewBox="0 0 350 120" preserveAspectRatio="none">' +
        averages
          .map((v, i) => {
            if (v == null) return ''
            const x = 25 + 50 * i
            return (
              (i && averages[i - 1] != null
                ? '<line x1="' +
                  (x - 50) +
                  '" x2="' +
                  x +
                  '" y1="' +
                  y(averages[i - 1]) +
                  '" y2="' +
                  y(v) +
                  '"/>'
                : '') +
              '<circle cx="' +
              x +
              '" cy="' +
              y(v) +
              '" r="5"/>'
            )
          })
          .join('') +
        '</svg>'
      : ''
  const bars = blocks
    .map((dates, i) => {
      const points = values.slice(i * chunk, (i + 1) * chunk).filter((x) => x != null),
        v = mean(points)
      return btn(
        '<b>' +
          fmt(v) +
          '</b><i><u style="height:' +
          (v == null ? 0 : Math.max(2, (v / peak) * 100)) +
          '%"></u></i>' +
          small(span === 7 ? dateLabel(dates[0], { weekday: 'short' }) : dates[0].slice(5)),
        () => {
          if (dates.length === 1) {
            selected = dates[0]
            render()
          } else
            sheet(
              'Daily values',
              dates
                .map((day) =>
                  link('Progress', day, fmt(values[ds.indexOf(day)], 2), () => {
                    selected = day
                    render()
                  }),
                )
                .join(''),
            )
        },
        'chartBar ' + (dates.includes(inspect) ? 'picked' : ''),
        dates[0] + ' · ' + fmt(v, 2),
      )
    })
    .join('')
  return (
    '<section class="card chart">' +
    btn(h(metric) + icon('down'), choose, 'cardHead') +
    '<div class="segments">' +
    [7, 28, 84]
      .map((n) =>
        btn(
          n === 7 ? 'Week' : n === 28 ? '4 weeks' : '12 weeks',
          () => {
            span = n
            selected = null
            render()
          },
          span === n ? 'selected' : '',
        ),
      )
      .join('') +
    '</div>' +
    dateStepper(
      end,
      (d) => {
        end = d > today() ? today() : d
        selected = null
        render()
      },
      span,
      dateLabel(ds[0], { month: 'short', day: 'numeric' }) +
        ' – ' +
        dateLabel(end, { month: 'short', day: 'numeric' }),
    ) +
    '<div class="spread"><div>' +
    small(inspect || 'Daily average') +
    '<strong class="big">' +
    fmt(data, 2) +
    '</strong></div>' +
    small(valid.length + ' of ' + span + ' days logged') +
    '</div>' +
    (valid.length
      ? '<div class="plot ' +
        (line ? 'continuous' : '') +
        '">' +
        line +
        bars +
        '</div>' +
        small(
          span === 7
            ? 'Select a day for details.'
            : 'Each value averages ' + chunk + ' days. Tap to inspect entries.',
        ) +
        (inspect
          ? btn(
              'Open day',
              () => {
                state.day = inspect
                go('Today', null, true)
              },
              'soft',
            )
          : '')
      : small('No entries yet. Log this metric or change the date range.')) +
    (metric === '7-day kg'
      ? small('A rolling average needs three separate weigh-in days within seven dates.')
      : '') +
    '</section>'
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
    heading('Explore') +
    group(
      ...[
        'Measurements',
        'Photos',
        'Records',
        'Recovery',
        'Experiments',
        'Compare plans',
        'Weekly review',
        'Monthly report',
      ].map((t, i) =>
        link(
          ['Progress', 'Coach', 'Train', 'moon', 'settings', 'calendar', 'book', 'book'][i],
          t,
          null,
          open(t),
        ),
      ),
    ),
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
