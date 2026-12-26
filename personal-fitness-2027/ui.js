import { save, D, settings, del, put } from './db.js'
import { days, check, safeText, today, validDate } from './core.js'
export const $ = (s) => document.querySelector(s),
  dialog = $('dialog'),
  main = $('main')
export const h = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (x) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[x],
  )
const paths = {
  sun: 'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
  moon: 'M21 14A9 9 0 0 1 10 3a9 9 0 1 0 11 11',
  arrow: 'M3 12h18m-7-7 7 7-7 7',
  back: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  close: 'M5 5l14 14M19 5 5 19',
  upload: 'M12 16V3m-5 5 5-5 5 5M3 14v6h18v-6',
  Today: 'M3 10l9-8 9 8v11h-6v-7H9v7H3z',
  Train: 'M2 10v4m3-8v12m3-9v6m0-3h8m0-3v6m3-9v12m3-8v4',
  Nutrition: 'M3 3v6q4 4 8 0V3M7 3v18M20 21V3q-6 4-5 11h5',
  Progress: 'M4 20v-5m5 5V9m5 11V5m5 15V2',
  Coach: 'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0',
  calendar: 'M3 5h18v16H3zM7 3v4m10-4v4M3 10h18m-14 5h1m4 0h1m4 0h.1',
  settings:
    'M9 4l1-2h4l1 2 3 1 2 0 2 4-2 2v2l2 2-2 4h-3l-2 1-1 2h-4l-1-2-2-1H4l-2-4 2-2v-2L2 9l2-4h2zM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  drop: 'M12 2C9 7 5 11 5 15a7 7 0 0 0 14 0c0-4-4-8-7-13Z',
  plus: 'M4 12h16M12 4v16',
  check: 'M4 12l5 5L20 6',
  book: 'M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v6l4 2',
}
export const icon = (k) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' + paths[k] + '"/></svg>'
let handlers = {},
  serial = 0,
  busy = false,
  timeout,
  urls = []
export const bind = (fn) => {
  handlers[++serial] = fn
  return serial
}
export const btn = (label, fn, cls = '', title = '') =>
  '<button type="button" class="' +
  cls +
  '" data-act="' +
  bind(fn) +
  '" ' +
  (title ? 'aria-label="' + h(title) + '"' : '') +
  '>' +
  label +
  '</button>'
export const ico = (k, fn, label = k) => btn(icon(k), fn, 'icon', label)
export const link = (k, title, sub, fn) =>
  btn(icon(k) + '<span>' + h(title) + small(sub) + '</span>' + icon('next'), fn, 'link')
export const small = (t) => (t ? '<small>' + h(t) + '</small>' : ''),
  note = (t) => '<div class="notice">' + h(t) + '</div>',
  card = (v) => '<section class="card">' + v + '</section>',
  fold = (t, v) =>
    '<details><summary>' + h(t) + '</summary><div class="stack">' + v + '</div></details>',
  row = (...xs) => '<div class="row">' + xs.join('') + '</div>',
  stack = (...xs) => '<div class="stack">' + xs.join('') + '</div>',
  title = (t) => '<h2>' + h(t) + '</h2>'
export function toast(t) {
  clearTimeout(timeout)
  $('aside').textContent = t
  timeout = setTimeout(() => ($('aside').textContent = ''), 2100)
}
export function fail(e) {
  let msg =
    e?.name === 'QuotaExceededError' ? 'Storage full. Free space and retry.' : e.message || String(e)
  if (dialog.open) {
    $('.error').textContent = msg
    $('.error').scrollIntoView({ block: 'nearest' })
  } else toast(msg)
}
async function run(fn, e) {
  if (busy) return
  busy = true
  try {
    await fn(e)
  } catch (err) {
    fail(err)
  } finally {
    busy = false
  }
}
document.addEventListener('click', (e) => {
  let b = e.target.closest('[data-act]')
  if (b) run(handlers[b.dataset.act], e)
})
document.addEventListener('submit', (e) => {
  e.preventDefault()
  run(handlers[e.target.dataset.form], e)
})
export const close = () => dialog.close()
export function sheet(t, v) {
  dialog.innerHTML =
    '<header><h2>' +
    h(t) +
    '</h2>' +
    ico('close', close) +
    '</header>' +
    stack(v, '<div class="error" role="alert"></div>')
  if (!dialog.open) dialog.showModal()
  dialog.scrollTop = 0
}
export const ask = (t, v, fn, label = 'Confirm') => sheet(t, v + btn(label, fn, 'primary'))
export function field(k, s, o) {
  const [name, type = 'text', min, max, def, opt] = s,
    val = Object.hasOwn(o, k) ? o[k] : def
  const n = ' name="' + k + '" ' + (k === 'meal' ? 'list="meals" ' : ''),
    req = opt ? '' : ' required ',
    value = ' value="' + h(val) + '" '
  if (type === 'check')
    return (
      '<label class="check"><input type="checkbox" ' +
      n +
      (val ? 'checked' : '') +
      '>' +
      h(name) +
      '</label>'
    )
  let el = Array.isArray(type)
    ? '<select ' +
      n +
      req +
      '>' +
      type
        .map((item) => {
          let [id, text] = Array.isArray(item) ? item : [item, item]
          return (
            '<option value="' +
            h(id) +
            '" ' +
            (String(id) === String(val) ? 'selected' : '') +
            '>' +
            h(text) +
            '</option>'
          )
        })
        .join('') +
      '</select>'
    : type === 'area'
      ? '<textarea ' + n + req + ' maxlength="' + (max || 500) + '">' + h(val) + '</textarea>'
      : '<input ' +
        n +
        req +
        value +
        (['int', 'num'].includes(type)
          ? 'type="number" inputmode="' +
            (type === 'int' ? 'numeric' : 'decimal') +
            '" step="' +
            (type === 'int' ? 1 : 'any') +
            '" min="' +
            min +
            '" max="' +
            max +
            '"'
          : 'type="' +
            type +
            '" maxlength="' +
            (max || 80) +
            '" ' +
            (type === 'date'
              ? 'min="' + (min || '1900-01-01') + '" max="' + (max || '2199-12-31') + '"'
              : '')) +
        '>'
  return (
    '<label>' +
    h(name) +
    el +
    (k === 'meal'
      ? '<datalist id="meals"><option>Breakfast</option><option>Lunch</option><option>Dinner</option><option>Snack</option></datalist>'
      : '') +
    '</label>'
  )
}
export const optional = (name) => [name, 'text', null, 80, null, true],
  notes = (name = 'Notes') => [name, 'area', null, 500, null, true],
  date = (d = today(), past = false) => ['Date', 'date', null, past ? today() : null, d],
  rating = (name) => [name + ' · 1 low to 5 high', 'int', 1, 5, null, true]
export function form(fields, o, fn, label = 'Save', intro = '', extra = '') {
  return (
    '<form data-form="' +
    bind((e) => {
      const fd = new FormData(e.target),
        v = {}
      for (let [k, [name, type]] of Object.entries(fields)) {
        let val = fd.get(k)?.trim()
        v[k] =
          type === 'check' ? fd.has(k) : !val ? null : ['int', 'num'].includes(type) ? Number(val) : val
        check(v[k] !== null || fields[k][5], 'Enter ' + name)
        if (type === 'date' && v[k]) check(validDate(v[k]), 'Invalid date')
        if (typeof v[k] === 'string' && k !== 'json')
          check(safeText(v[k], 500), 'Remove angle brackets from ' + name)
      }
      return fn(v)
    }) +
    '">' +
    intro +
    '<div>' +
    Object.entries(fields)
      .map(([k, s]) => field(k, s, o))
      .join('') +
    '</div>' +
    extra +
    '<button class="primary">' +
    h(label) +
    '</button></form>'
  )
}
export const edit = (t, ...args) => sheet(t, form(...args))
export const routes = {},
  state = { tab: 'Today', page: 'Today', day: today(), args: null }
let trail = []
export function go(page, args, root = false) {
  if (root) {
    trail = []
    state.tab = page
  } else trail.push([state.page, state.args, scrollY])
  state.page = page
  state.args = args
  render(true)
}
export function back() {
  let p = trail.pop()
  if (!p) return go(state.tab, null, true)
  ;[state.page, state.args] = p
  render(true)
  window.scrollTo(0, p[2])
}
export const open = (p) => () => go(p)
export const photoURL = (b) => {
  const url = URL.createObjectURL(b)
  urls.push(url)
  return url
}
export function theme(mode = settings().theme) {
  const dark =
    mode === 'Dark' ||
    ((!mode || mode === 'System') && matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.classList.toggle('dark', dark)
  $('meta[name=theme-color]').content = dark ? '#151412' : '#fff7ea'
}
matchMedia('(prefers-color-scheme: dark)').onchange = () => theme()
export const appearance = () =>
  ico(
    document.documentElement.classList.contains('dark') ? 'moon' : 'sun',
    () =>
      commit(() =>
        put('settings', {
          id: 'prefs',
          theme: document.documentElement.classList.contains('dark') ? 'Light' : 'Dark',
        }),
      ),
    'Change appearance',
  )
export function render(top = false) {
  close()
  handlers = {}
  urls.forEach(URL.revokeObjectURL)
  urls = []
  theme()
  const first = !D.profile.length,
    p = first ? 'Welcome' : state.page
  const body = routes[p](state.args)
  main.innerHTML =
    (first
      ? ''
      : '<header>' +
        (trail.length ? ico('back', back, 'Back') : '') +
        '<h1>' +
        h(p) +
        '</h1>' +
        ico('calendar', open('Calendar'), 'Calendar') +
        ico('settings', open('Settings'), 'Settings') +
        '</header><div id="network"></div>') +
    '<div class="stack appear">' +
    body +
    '</div>'
  $('nav').innerHTML = first
    ? ''
    : ['Today', 'Train', 'Nutrition', 'Progress', 'Coach']
        .map((k) => btn(icon(k) + k, () => go(k, null, true), k === state.tab ? 'active' : ''))
        .join('')
  if (top) window.scrollTo(0, 0)
  routes.tick?.()
}
export async function commit(fn, msg = 'Saved', after = render) {
  await save(fn)
  after()
  if (msg) toast(msg)
}
export const remove = (s, id, after = render) =>
  btn(
    'Delete',
    () =>
      ask(
        'Delete record?',
        small('This cannot be undone.'),
        () => commit(() => del(s, id), 'Deleted', after),
        'Delete',
      ),
    'danger',
  )
export function download(name, content, type = 'application/json') {
  let a = document.createElement('a')
  a.href = URL.createObjectURL(content instanceof Blob ? content : new Blob([content], { type }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 60000)
}
export const searchable = (items, make) =>
  '<input type="search" placeholder="Search" aria-label="Search" data-search><div class="stack">' +
  items.map(make).join('') +
  '</div>'
document.addEventListener('input', (e) => {
  if (e.target.hasAttribute('data-search'))
    for (let c of e.target.nextElementSibling.children)
      c.hidden = !c.textContent.toLowerCase().includes(e.target.value.toLowerCase())
})
window.visualViewport?.addEventListener('resize', () => {
  dialog.style.setProperty('--vv', visualViewport.height + 'px')
  dialog.style.bottom =
    Math.max(0, innerHeight - visualViewport.height - visualViewport.offsetTop) + 'px'
})
