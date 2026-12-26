import { D, save, profile, settings, put, get } from './db.js'
import { check, energy, macro, goal, today, fmt, php } from './core.js'
import { templates, revise, switchTo, urgent, exercises, clearance, blocked } from './training.js'
import {
  h,
  icon,
  appearance,
  btn,
  row,
  stack,
  link,
  open,
  go,
  state,
  routes,
  edit,
  commit,
  render,
  title,
  small,
  card,
  form,
  optional,
  notes,
  date,
  sheet,
  fold,
  note,
  ask,
} from './ui.js'
export const basics = {
  name: optional('First name or nickname'),
  age: ['Age · adults', 'int', 18, 110],
  sex: ['Sex for energy estimate', ['Female', 'Male']],
  height: ['Height · cm', 'num', 100, 250],
  weight: ['Current weight · kg', 'num', 30, 400],
  target: ['Optional target · kg', 'num', 30, 400, null, true],
  goal: ['Main goal', 'text', null, 80, 'General fitness'],
  start: ['Fitness start', 'date', null, null, today()],
}
export const lifestyle = {
  experience: ['Training experience', ['New', 'Returning', 'Regular', 'Advanced']],
  activity: [
    'Daily activity',
    [
      ['1.2', 'Mostly seated ×1.2'],
      ['1.375', 'Light ×1.375'],
      ['1.55', 'Moderate ×1.55'],
      ['1.725', 'Very active ×1.725'],
    ],
  ],
  work: optional('Work schedule'),
  availability: optional('Available training days'),
  minutes: ['Preferred minutes', 'int', 5, 240, 30],
  equipment: notes('Home and gym equipment'),
  food: notes('Food preferences and availability'),
  budget: ['Daily food budget · ₱', 'num', 0, 100000, null, true],
  sleep: optional('Sleep schedule'),
  mode: ['Coaching', ['Guided', 'Brief', 'Manual']],
  units: ['Water display', ['mL', 'L']],
  portion: ['Default portions', ['Serving', 'Grams']],
}
export const safety = {
  area: optional('Affected area and side'),
  injury: notes('Injuries, diagnosis if known and treatment'),
  restrictions: notes('Restrictions and movements to avoid'),
  symptoms: ['Current pain, painful clicking, weakness, instability or movement restriction', 'check'],
}
export const targets = {
  kcal: ['Daily calories', 'int', 1000, 10000],
  protein: ['Protein · g', 'int', 0, 600],
  carbs: ['Carbohydrate · g', 'int', 0, 1500],
  fat: ['Fat · g', 'int', 0, 500],
  water: ['Water · mL', 'int', 100, 10000, 2000],
  sleepHours: ['Sleep · h', 'num', 1, 16, 8],
  steps: ['Steps', 'int', 0, 100000, 5000],
}
const groups = [basics, lifestyle, safety, targets],
  labels = ['About you', 'Your routine', 'Movement safety', 'Daily targets']
let step = -1,
  p = {},
  g = {},
  choice
function estimates(v) {
  let r = energy(v)
  return card(
    '<h3>Maintenance estimate</h3>' +
      fmt(r) +
      ' kcal at rest × ' +
      v.activity +
      ' ≈ ' +
      fmt(r * v.activity, 0) +
      ' kcal/day' +
      small(
        'Mifflin–St Jeor · 10 × kg + 6.25 × cm − 5 × age ' +
          (v.sex === 'Male' ? '+ 5' : '− 161') +
          '. BMI ' +
          fmt(v.weight / (v.height / 100) ** 2, 2) +
          ' for context only. Review after 2–4 weeks.',
      ),
  )
}
const warning =
  'Shoulder loading stays locked until each movement has specific clinical clearance. Record other restrictions in Movement safety. Clicking alone does not establish a diagnosis. This journal cannot provide medical care.'
function intro(n, v) {
  return n === 2
    ? note(warning + ' ' + urgent)
    : n === 3
      ? estimates(v) +
        small(
          'Editable starting estimates near maintenance. Protein ≈1.6 g/kg, fat ≈30% of energy, remaining calories from carbs. Adjust water for thirst, weather and clinician guidance.',
        )
      : ''
}
function preset(v) {
  const kcal = Math.round(energy(v) * v.activity),
    protein = Math.round(v.weight * 1.6),
    fat = Math.round(kcal / 30)
  return { kcal, protein, fat, carbs: Math.round((kcal - protein * 4 - fat * 9) / 4) }
}
function jump(n) {
  step = n
  render(true)
}
function welcome() {
  if (step < 0)
    return (
      '<div class="welcome">' +
      row(
        '<div class="brand"><i></i><span>Personal Fitness<br><em>2027</em></span></div>',
        appearance(),
      ) +
      '<img class="cover" src="run.webp" alt="Runner crossing a mountain ridge at sunrise"><div><h1 class="intro">Your fitness,<br>your pace<em>.</em></h1><p class="lead">Build flexible plans, track your progress, and keep your data on this device.</p></div>' +
      stack(
        btn('Get started' + icon('arrow'), () => jump(0), 'primary arrow'),
        btn(icon('upload') + 'Restore backup', () => routes.restore(), 'outline'),
      ) +
      '</div>'
    )
  let head =
    row(
      btn(icon('back'), () => jump(step - 1), 'icon', 'Back'),
      small('SETUP  ' + (step + 1) + ' / 5'),
    ) +
    '<h1>' +
    (labels[step] || 'Choose your start') +
    '</h1>'
  if (step === 4)
    return (
      head +
      small(
        'Macro energy · ' +
          macro(g) +
          ' kcal (4P + 4C + 9F). Daily target · ' +
          g.kcal +
          ' kcal. You can change everything later.',
      ) +
      note(
        'Data stays in this browser. Clearing website data or device storage pressure may erase it. Keep regular private backups.',
      ) +
      link(
        'Train',
        'Home foundations',
        '3 strength + 2 walking days · chair required. Only if comfortable and permitted.',
        () => finish('home'),
      ) +
      link('plus', 'Build my own', 'Start with a blank plan', () => finish('blank')) +
      link('arrow', 'Free training', 'Start without a plan', () => finish('free'))
    )
  return (
    head +
    form(
      groups[step],
      step === 3 ? { ...preset(p), ...g } : p,
      (v) => {
        if (step === 3) g = v
        else {
          if (['weight', 'age', 'height', 'sex', 'activity'].some((k) => k in v && p[k] !== v[k])) g = {}
          Object.assign(p, v)
        }
        jump(step + 1)
      },
      'Continue',
      intro(step, p) +
        (step === 0
          ? btn('Import private profile', () =>
              routes.privateImport((v) => {
                p = v
                jump(0)
              }),
            )
          : ''),
    )
  )
}
async function finish(c) {
  await save(() => {
    put('profile', { ...p, budget: p.budget == null ? null : Math.round(p.budget * 100) })
    put('goals', { ...g, effectiveFrom: today() })
    if (c === 'home') switchTo(revise(templates()[0]), p.start > today() ? p.start : today())
  })
  step = -1
  p = {}
  g = {}
  go('Today', null, true)
  if (c === 'blank') await routes.newPlan()
  navigator.storage?.persist?.().catch(() => {})
}
export function editGroup(i) {
  const v = profile()
  edit(
    labels[i],
    groups[i],
    i === 3 ? goal(today()) : { ...v, budget: v.budget == null ? null : v.budget / 100 },
    (x) =>
      commit(() => {
        if (i === 3) put('goals', { ...x, effectiveFrom: today() })
        else {
          if (i === 1 && x.budget != null) x.budget = Math.round(x.budget * 100)
          put('profile', { id: v.id, ...x })
        }
      }),
    i === 3 ? 'Apply from today' : 'Save',
    intro(i, v),
  )
}
function manage(e) {
  const c = clearance(e.id)
  edit(
    e.name,
    {
      decision: ['Permission', ['Restrict', 'Clinician approved']],
      limit: ['Maximum external kg', 'num', 0, 500, 0],
      limits: ['Permitted range and conditions', 'text', null, 80, 'No loading'],
      date: ['Recorded', 'date', null, today(), today()],
      review: ['Review by', 'date', today(), null, today()],
      notes: notes(),
    },
    c ? { ...c, review: c.review < today() ? today() : c.review } : {},
    (v) => {
      let allowed = v.decision === 'Clinician approved'
      check(!allowed || e.shoulder !== 'unknown', 'Classify the movement before clearance')
      if (allowed)
        return ask(
          'Confirm specific clearance',
          note(
            e.name +
              ' · ' +
              v.limit +
              ' kg · ' +
              v.limits +
              ' through ' +
              v.review +
              '. Only confirm with qualified clinician approval.',
          ),
          () => record(true),
          'I have this clearance',
        )
      return record(false)
      function record(allowed) {
        return commit(() => put('clearances', { ...v, exerciseId: e.id, allowed }))
      }
    },
    'Review',
    note(
      'A restriction overrides all plans. Use zero for bodyweight. Range limits require your own checks.',
    ) +
      small(
        c
          ? (c.allowed ? 'Approved · ' : 'Restricted · ') + c.limits + ' · ' + c.review
          : 'No clearance on file',
      ),
  )
}
Object.assign(routes, {
  Welcome: welcome,
  Profile: () =>
    estimates(profile()) +
    labels
      .map((l, i) =>
        link(
          ['Coach', 'calendar', 'check', 'Nutrition'][i],
          l,
          i === 3 ? 'Macro energy ' + macro(goal(today())) + ' kcal' : null,
          () => editGroup(i),
        ),
      )
      .join('') +
    btn('Export private profile', () => routes.exportProfile()) +
    fold(
      'Target history',
      D.goals
        .map((x) =>
          small(
            x.effectiveFrom +
              ' · ' +
              x.kcal +
              ' kcal · P/C/F ' +
              x.protein +
              '/' +
              x.carbs +
              '/' +
              x.fat,
          ),
        )
        .join(''),
    ),
  'Movement safety': () =>
    note(warning) +
    small(urgent) +
    btn('Edit injuries and symptoms', () => editGroup(2)) +
    exercises()
      .map((e) =>
        link(
          'check',
          e.name,
          blocked(e.id) ||
            (clearance(e.id)?.allowed
              ? 'Approved · ' + clearance(e.id).limits
              : 'No shoulder loading identified'),
          () => manage(e),
        ),
      )
      .join(''),
})
