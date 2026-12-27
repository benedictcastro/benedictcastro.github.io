import { D, profile, put, get, now, uid } from './db.js'
import {
  check,
  days,
  weekday,
  range,
  monday,
  add,
  goal,
  duration,
  fmt,
  on,
  last,
  today,
  totals,
} from './core.js'
import { dayLog, waterTotal, waterActions, energySummary, intake } from './nutrition.js'
import {
  heading,
  icon,
  group,
  routes,
  h,
  btn,
  edit,
  commit,
  row,
  card,
  fold,
  link,
  open,
  go,
  stack,
  remove,
  date,
  small,
  title,
  note,
  state,
  render,
  notes,
  rating,
  optional,
  photoURL,
  download,
} from './ui.js'
import { upcoming, week } from './plans.js'
export function sleep(x = {}) {
  edit(
    'Sleep',
    {
      localDate: ['Wake date', 'date', null, today(), state.day],
      bed: ['Bedtime', 'time'],
      wake: ['Wake time', 'time'],
      quality: rating('Quality'),
    },
    x,
    (v) => {
      let startAt = new Date(
          (v.bed >= v.wake ? add(v.localDate, -1) : v.localDate) + 'T' + v.bed + ':00+08:00',
        ).toISOString(),
        endAt = new Date(v.localDate + 'T' + v.wake + ':00+08:00').toISOString()
      check(Date.parse(endAt) <= Date.now() && v.wake !== v.bed, 'Check wake time')
      return commit(() =>
        put('sleepLogs', { ...v, id: x.id, startAt, endAt, hours: duration(startAt, endAt) }),
      )
    },
    'Save sleep',
    small('Use Manila time. Later bedtimes count from the previous night.'),
  )
}
export function recovery(d) {
  let x = dayLog(d)
  edit(
    'Daily check-in',
    {
      energy: rating('Energy'),
      soreness: rating('Soreness'),
      fatigue: rating('Fatigue'),
      pain: ['Pain, painful clicking or new symptoms', 'check'],
      steps: ['Manual steps', 'int', 0, 150000, null, true],
      minutes: ['Active minutes', 'int', 0, 1440, null, true],
      breaks: ['Movement breaks', 'int', 0, 500, null, true],
      notes: notes('Recovery and symptoms'),
    },
    x,
    (v) => {
      check(d <= today(), 'Choose today or earlier')
      return commit(() => {
        put('dayLogs', { ...x, ...v })
        if (v.pain) put('profile', { id: profile().id, symptoms: true })
      })
    },
    'Save check-in',
    small(d + ' · Symptoms pause training until reviewed.'),
  )
}
function measure(x = {}) {
  edit(
    'Measurements',
    {
      localDate: date(state.day, true),
      weight: ['Weight · kg', 'num', 20, 500, null, true],
      ...Object.fromEntries(
        ['waist', 'chest', 'hips', 'arm', 'thigh'].map((k) => [
          k,
          [k + ' · cm', 'num', 5, 300, null, true],
        ]),
      ),
      notes: notes(),
    },
    x,
    (v) => {
      check(
        Object.entries(v).some(([k, n]) => typeof n === 'number'),
        'Enter at least one measurement',
      )
      return commit(() => put('measurements', { ...v, id: x.id }))
    },
  )
}
function habit(x = {}) {
  edit(
    'Habit',
    {
      name: ['Habit'],
      ...Object.fromEntries(
        days.map((d, i) => [d, [d, 'check', null, null, x.schedule ? x.schedule.includes(i) : true]]),
      ),
      reminder: ['Reminder time · shown in Today', 'time', null, null, null, true],
      archived: ['Archive', 'check'],
    },
    x,
    (v) => {
      let schedule = days.map((d, i) => (v[d] ? i : null)).filter((k) => k !== null)
      check(schedule.length, 'Select a weekday')
      return commit(() =>
        put('habits', { id: x.id, name: v.name, schedule, reminder: v.reminder, archived: v.archived }),
      )
    },
  )
}
export function habitStats(a, b) {
  return D.habits.map((x) => {
    let ds = range(a, b > today() ? today() : b).filter(
      (d) =>
        x.schedule.includes(weekday(d)) &&
        d >= new Date(Date.parse(x.createdAt) + 28800000).toISOString().slice(0, 10),
    )
    let count = D.habitLogs.filter(
      (l) => l.habitId === x.id && ds.includes(l.localDate) && l.status === 'Done',
    ).length
    return { x, count, total: ds.length }
  })
}
function habits(d, all = false) {
  return habitStats(monday(d), add(monday(d), 6))
    .filter(({ x }) => all || (!x.archived && x.schedule.includes(weekday(d))))
    .map(({ x, count, total }) => {
      let l = D.habitLogs.find((v) => v.habitId === x.id && v.localDate === d)
      if (!all)
        return btn(
          (l?.status === 'Done' ? icon('check') : '<i></i>') +
            '<span>' +
            h(x.name) +
            small((l?.status || 'Not logged') + ' · ' + count + '/' + total + ' this week') +
            '</span>',
          () => {
            check(d <= today(), 'Choose today or earlier')
            return commit(
              () =>
                put('habitLogs', {
                  id: l?.id,
                  localDate: d,
                  habitId: x.id,
                  status: l?.status === 'Done' ? 'Not logged' : 'Done',
                }),
              'Habit updated',
            )
          },
          'habit',
        )
      return link(
        'check',
        x.name,
        (x.archived
          ? 'Archived'
          : l?.status || (x.schedule.includes(weekday(d)) ? 'Not logged' : 'Rest')) +
          ' · ' +
          count +
          '/' +
          total +
          ' this week ' +
          (x.reminder || ''),
        () =>
          edit(
            'Habit status',
            { status: ['Status', ['Not logged', 'Done', 'Skipped', 'Rest']] },
            l || {},
            (v) => {
              check(d <= today(), 'Future date')
              return commit(() => put('habitLogs', { ...v, id: l?.id, habitId: x.id, localDate: d }))
            },
            'Save',
            btn('Edit schedule', () => habit(x)),
            l ? remove('habitLogs', l.id) : '',
          ),
      )
    })
    .join('')
}
let selected = []
async function compress(file) {
  check(
    file && /^image\/(jpeg|png|webp|heic|heif)$/.test(file.type) && file.size <= 20000000,
    'Choose a supported image under 20 MB',
  )
  let image = new Image(),
    url = URL.createObjectURL(file)
  try {
    image.src = url
    await image.decode()
    let canvas = document.createElement('canvas'),
      scale = Math.min(1, 1600 / Math.max(image.width, image.height))
    canvas.width = image.width * scale
    canvas.height = image.height * scale
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height)
    let b = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.82))
    check(b && b.size <= 4000000, 'Photo too large')
    return b
  } finally {
    URL.revokeObjectURL(url)
  }
}
function addPhoto(camera) {
  edit(
    'Private photo',
    { localDate: date(state.day, true), angle: ['View', ['Front', 'Side', 'Back']], notes: notes() },
    {},
    async (v) => {
      const image = await compress(document.querySelector('#photo').files[0])
      await commit(() => put('photos', { ...v, image }))
    },
    'Save photo',
    '<input id="photo" aria-label="Choose photo" type="file" required accept="image/*" ' +
      (camera ? 'capture="user"' : '') +
      '>',
  )
}
function photos() {
  let figure = (x) =>
    '<figure><img loading="lazy" src="' +
    photoURL(x.image) +
    '" alt="' +
    x.angle +
    '"><figcaption>' +
    x.localDate +
    ' · ' +
    x.angle +
    small(x.notes) +
    '</figcaption></figure>'
  let xs = selected.map((id) => get('photos', id)).filter(Boolean)
  return (
    row(
      btn('Camera', () => addPhoto(true)),
      btn('Upload', () => addPhoto(false)),
    ) +
    small('Select two photos to compare. Stored only on this device.') +
    (xs.length ? '<div class="grid">' + xs.map(figure).join('') + '</div>' : '') +
    D.photos
      .slice()
      .sort((x, y) => y.localDate.localeCompare(x.localDate))
      .map((x) =>
        card(
          figure(x) +
            row(
              btn(selected.includes(x.id) ? 'Deselect' : 'Compare', () => {
                selected = selected.includes(x.id)
                  ? selected.filter((id) => id !== x.id)
                  : [...selected.slice(-1), x.id]
                render()
              }),
              btn('Export', () => download(x.localDate + '.jpg', x.image)),
              remove('photos', x.id),
            ),
        ),
      )
      .join('')
  )
}
function spark(ds) {
  let nums = ds.filter((x) => x != null)
  if (nums.length < 3) return ''
  let min = Math.min(...nums),
    diff = Math.max(...nums) - min
  return (
    '<svg class="spark" aria-hidden="true" viewBox="0 0 130 34">' +
    ds
      .map((x, i) =>
        x == null
          ? ''
          : '<rect x="' +
            (i * 19 + 1) +
            '" y="' +
            (25 - ((x - min) / (diff || 1)) * 23) +
            '" width="12" height="' +
            (9 + ((x - min) / (diff || 1)) * 23) +
            '" rx="4"/>',
      )
      .join('') +
    '</svg>'
  )
}
function health(d) {
  const g = goal(d),
    dates = range(add(d, -6), d)
  const values = [
    ['Water', 'drop', waterTotal, 'mL', g.water, 'Water'],
    ['Sleep', 'moon', (x) => last(on('sleepLogs', x))?.hours, 'h', g.sleepHours, 'Recovery'],
    ['Steps', 'run', (x) => dayLog(x).steps, 'steps', g.steps, 'Recovery'],
    ['Activity', 'pulse', (x) => dayLog(x).minutes, 'min', null, 'Recovery'],
    [
      'Weight',
      'scale',
      (x) => last(on('measurements', x).filter((m) => m.weight != null))?.weight,
      'kg',
      profile().target,
      'Measurements',
    ],
    ['Energy', 'heart', (x) => dayLog(x).energy, '/ 5', null, 'Recovery'],
  ]
  return (
    '<div class="vitals">' +
    values
      .map(([label, k, read, unit, target, path]) => {
        let arr = dates.map(read),
          value = arr.at(-1),
          previous = arr
            .slice(0, -1)
            .filter((v) => v != null)
            .at(-1)
        if (label === 'Water' && profile().units === 'L') {
          unit = 'L'
          target /= 1000
          if (value != null) value /= 1000
        }
        return btn(
          '<span>' +
            icon(k) +
            label +
            '</span><div><strong>' +
            fmt(value, 2) +
            '</strong> ' +
            unit +
            '</div>' +
            small(
              target
                ? 'Goal ' + fmt(target, 2) + ' ' + unit
                : previous != null
                  ? 'Previous ' + fmt(previous) + ' ' + unit
                  : value == null
                    ? 'No entry'
                    : 'Logged today',
            ) +
            spark(arr),
          open(path),
          'vital',
        )
      })
      .join('') +
    '</div>'
  )
}
function dashboard() {
  const d = state.day,
    lastWeek = range(add(d, -6), d)
  const completed = D.workouts.filter(
    (w) => w.status === 'finished' && lastWeek.includes(w.localDate),
  ).length
  const foodDays = lastWeek.filter((x) => intake(x).length).length
  const highlight =
    completed || foodDays
      ? completed +
        (completed === 1 ? ' workout finished and ' : ' workouts finished and ') +
        foodDays +
        (foodDays === 1 ? ' day' : ' days') +
        ' with food entries in the seven days ending ' +
        d +
        '.'
      : 'Log your first workout or meal to see a weekly highlight.'
  return (
    week(d) +
    (d !== today()
      ? btn(
          'Return to today',
          () => {
            state.day = today()
            render()
          },
          'textButton',
        )
      : '') +
    upcoming(d) +
    energySummary(d, true) +
    '<details class="section" open><summary>Health overview</summary>' +
    health(d) +
    small('Quick water · mL') +
    waterActions(d) +
    row(
      btn('Log sleep', () => sleep()),
      btn('Check in', () => recovery(d)),
    ) +
    '</details>' +
    heading('Habits', btn('Manage', open('Habits'), 'textButton')) +
    (habits(d) || btn(icon('plus') + 'Create a habit', () => habit(), 'secondary')) +
    heading('Highlights') +
    group(
      link('Progress', 'Your last 7 days', highlight, open('Weekly review')),
      link('Coach', 'Local coach', routes.readiness(), () => go('Coach', null, true)),
    )
  )
}
Object.assign(routes, {
  Today: dashboard,
  checkIn: recovery,
  Photos: photos,
  Habits: () => week(state.day) + btn('+ Add habit', () => habit()) + habits(state.day, true),
  Recovery: () =>
    week(state.day) +
    row(
      btn('+ Sleep', () => sleep()),
      btn('Check in', () => recovery(state.day)),
    ) +
    small('Steps ' + fmt(dayLog(state.day).steps) + ' / ' + goal(state.day).steps) +
    D.sleepLogs
      .slice()
      .reverse()
      .map((x) =>
        card(
          x.localDate +
            ' · ' +
            fmt(x.hours) +
            ' h · quality ' +
            fmt(x.quality) +
            row(
              btn('Edit', () => sleep(x)),
              remove('sleepLogs', x.id),
            ),
        ),
      )
      .join('') +
    D.dayLogs
      .slice()
      .reverse()
      .map((x) =>
        fold(
          x.localDate + ' · energy ' + fmt(x.energy),
          small(x.notes) +
            small(
              'Soreness ' +
                fmt(x.soreness) +
                ' · fatigue ' +
                fmt(x.fatigue) +
                ' · steps ' +
                fmt(x.steps),
            ) +
            row(
              btn('Edit', () => recovery(x.localDate)),
              remove('dayLogs', x.id),
            ),
        ),
      )
      .join(''),
  Measurements: () =>
    btn('+ Measurement', () => measure(), 'primary') +
    small('Measure under consistent conditions. Weight alone cannot show changes in body composition.') +
    D.measurements
      .slice()
      .reverse()
      .map((x) =>
        card(
          x.localDate +
            ' · ' +
            fmt(x.weight, 2) +
            ' kg · waist ' +
            fmt(x.waist) +
            ' cm' +
            small(x.notes) +
            row(
              btn('Edit', () => measure(x)),
              remove('measurements', x.id),
            ),
        ),
      )
      .join(''),
})
