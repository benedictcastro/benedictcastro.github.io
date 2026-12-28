import { byDate, local, today, clock, elapsed, remaining, counted } from './core.js';
import * as store from './storage.js';
export const A = { data: null, scroll: {}, renderers: {}, ready: false };
export const $ = (query, root = document) => root.querySelector(query);
export const esc = (v) =>
  String(v ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
export const db = () => A.data,
  config = () => db().settings,
  program = () => db().programs.find((p) => p.id === config().active);
export const now = () => today(config().zone);
export const draft = () => db().sessions.find((s) => s.status === 'draft');
export const logs = () =>
  db()
    .sessions.filter((s) => s.status !== 'draft')
    .sort(byDate)
    .reverse();
export const lib = (id) => db().exercises.find((e) => e.id === id);
export const linked = (d) => d && db().sessions.find((s) => s.dayId === d.id);
export const fmt = (date, mode = 'short') =>
  local(date).toLocaleDateString(
    'en-US',
    mode === 'full'
      ? { weekday: 'long', month: config().dateStyle, day: 'numeric', year: 'numeric' }
      : mode === 'year'
        ? { month: 'short', day: 'numeric', year: 'numeric' }
        : mode === 'month'
          ? { month: 'long', year: 'numeric' }
          : { month: 'short', day: 'numeric' },
  );
export const status = (d) =>
  linked(d)?.status || (d?.skipped ? 'skipped' : d?.type === 'rest' ? 'rest' : d ? 'planned' : '');
export const symbols = {
  draft: '▶︎',
  planned: '●',
  completed: '✓',
  partial: '◐',
  skipped: '–',
  rest: 'R',
  '': '',
};
export const states = (d) => symbols[status(d)] + ' ' + (status(d) === 'draft' ? 'active' : status(d));
const paths = {
  Today: 'M3 10 12 3l9 7v9a2 2 0 0 1-2 2h-5v-7h-4v7H5a2 2 0 0 1-2-2z',
  Plan: 'M7 2v4m10-4v4M3 10h18M5 4h14q2 0 2 2v13q0 2-2 2H5q-2 0-2-2V6q0-2 2-2M8 14h1m3 0h1m3 0h.1M8 17h1m3 0h1',
  History: 'M3 5v5h5M3.5 10A9 9 0 1 1 5 18M12 7v5l3 2',
  Progress: 'M3 20V12h3v8zm7 0V8h3v12zm7 0V4h3v16z',
  More: 'M4 11a1 1 0 1 0 0 2 1 1 0 1 0 0-2M12 11a1 1 0 1 0 0 2 1 1 0 1 0 0-2M20 11a1 1 0 1 0 0 2 1 1 0 1 0 0-2',
  settings:
    'M10 2h4l.7 2.3 2.1.9 2.2-1 2.8 3-1.2 2.2.9 2.2 1.5.7-.9 4-2.3.3-1.5 1.9.1 2.1-3.8 1.6-1.5-1.8h-2.3l-1.6 1.8-3.8-1.7.2-2.2-1.5-1.9-2.2-.3-.8-4 1.9-1 .7-2.1-1-2.2L6 4.1l2 1 1.6-.9zM15.7 12a3.7 3.7 0 1 1-7.4 0 3.7 3.7 0 1 1 7.4 0',
  back: 'm15 5-7 7 7 7',
  next: 'm9 5 7 7-7 7',
  plus: 'M12 4v16M4 12h16',
  close: 'M5 5l14 14M19 5 5 19',
  check: 'm5 12 4.5 4.5L19 7',
  timer: 'M9 2h6M12 2v3M18 7l2-2M20.5 13.5a8.5 8.5 0 1 1-17 0 8.5 8.5 0 1 1 17 0M12 13.5l4-4',
  play: 'M7 4.7v14.6L19 12z',
  gym: 'M1 12h2m18 0h2M3 8v8m18-8v8M6 5v14m12-14v14M6 12h12',
  pulse: 'M1 12h5l3-9 5 18 3-9h6',
  aim: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 12h.1',
  info: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v6m0-10v.4',
  up: 'm5 15 7-7 7 7',
  down: 'm5 9 7 7 7-7',
  pause: 'M8 5v14m8-14v14',
  arrow: 'M4 12h16m-7-7 7 7-7 7',
  clock: 'M12 7v5l3 2m6-2a9 9 0 1 1-18 0 9 9 0 1 1 18 0',
  layers: 'm12 3 10 5-10 5L2 8zm-9 9 9 5 9-5M3 16l9 5 9-5',
  volume: 'M6 9h12l3 12H3zM15 6a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  leaf: 'M5 18C1 9 10 6 20 3c1 11-1 20-12 17M3 22l12-12',
  missed: 'M12 5v8m0 5v.2',
  skip: 'M5 12h14',
  split: 'M12 3v18M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0',
  run: 'M17 4a1.8 1.8 0 1 1-3.6 0 1.8 1.8 0 1 1 3.6 0M4 10l4-4 5 2 3 4 5-1M13 8l-4 6 6 2 1 6M10 13l-4 5-5-1',
  leg: 'M2 20h20M4 16l4 4m-4-4h7l7-12M4 12l3 4m4 0 2 4M20 4l-7 12M15 4l5 3',
  press: 'M3 20h18M9 20V7h6v13m-7-5h8M5 10l-2-5h5M19 10l2-5h-5M3 11h4m10 0h4',
  cable: 'M4 21h16M6 21V3h12v18M5 6h14M12 6v6m-5 2 5-2 5 2M9 18h6',
  bench: 'M2 18h20M5 18V7l6 6h9m-9 0v5m8-5v5M3 5l7 6',
  bike: 'M9 15a3.7 3.7 0 1 1-7.4 0 3.7 3.7 0 1 1 7.4 0M22 15a3.7 3.7 0 1 1-7.4 0 3.7 3.7 0 1 1 7.4 0M5 15l4-7h6l-4 7H5m6 0L7 5H5m13 10L14 4h3',
  trophy: 'M7 3h10v6a5 5 0 0 1-10 0zM7 5H3q0 7 5 7m9-7h4q0 7-5 7m-4 2v6m-4 1h8',
  scale: 'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2M7 8q5-4 10 0l-2 4H9zM12 12l1-3',
  save: 'M12 3v12m-5-5 5 5 5-5M3 14v5q0 2 2 2h14q2 0 2-2v-5',
  list: 'M9 6h12M9 12h12M9 18h12M3 6h1m-1 6h1m-1 6h1',
  filter:
    'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0m6 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
};
export function movementGlyph(x) {
  const name = x.name.toLowerCase();
  const kind = name.includes('bike')
    ? 'bike'
    : x.modality === 'cardio'
      ? 'run'
      : /cable|pulldown|pushdown/.test(name)
        ? 'cable'
        : /leg press|leg extension/.test(name)
          ? 'leg'
          : /machine|pec deck/.test(name)
            ? 'press'
            : /row|leg curl|thrust/.test(name)
              ? 'bench'
              : x.modality.includes('mobility')
                ? 'leaf'
                : x.modality === 'weighted_reps'
                  ? 'gym'
                  : 'pulse';
  return badge(kind);
}
export const badge = (n) => '<span class="glyph">' + icon(n) + '</span>';
export function rings(ratios, label, center = '') {
  return (
    '<div class="rings"><svg aria-hidden="true" viewBox="0 0 112 112">' +
    ratios
      .map((ratio, i) => {
        const size = ratios.length === 1 ? 48 : 51 - 11 * i;
        return (
          '<g class="ring r' +
          i +
          '" transform="rotate(-90 56 56)"><circle cx="56" cy="56" r="' +
          size +
          '"/>' +
          (ratio > 0
            ? '<circle class="arc" cx="56" cy="56" r="' +
              size +
              '" pathLength="100" stroke-dasharray="100" stroke-dashoffset="' +
              (100 - 100 * Math.min(1, ratio)) +
              '"/>'
            : '') +
          '</g>'
        );
      })
      .join('') +
    '</svg><div><b>' +
    esc(center) +
    '</b>' +
    esc(label) +
    '</div></div>'
  );
}
export const empty = (symbol, name, note, action = '') =>
  '<section class="card empty">' +
  badge(symbol) +
  '<h2>' +
  esc(name) +
  '</h2><p>' +
  esc(note) +
  '</p>' +
  action +
  '</section>';
export const icon = (n) =>
  `<svg aria-hidden="true" viewBox="0 0 24 24" fill="${n === 'play' ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[n]}"/></svg>`;
let serial = 0,
  handlers = new Map(),
  modalHandlers = new Map(),
  modal = false;
export function bind(fn, attr = 'click') {
  const id = ++serial;
  (modal ? modalHandlers : handlers).set(id, fn);
  return 'data-' + attr + '="' + id + '"';
}
export const btn = (label, fn, cls = '', aria = '') =>
  `<button type="button" class="${cls}" ${aria ? 'aria-label="' + esc(aria) + '"' : ''} ${bind(fn)}>${label}</button>`;
export const ib = (name, aria, fn) => btn(icon(name), fn, 'ico', aria);
export const go = (route) => {
  close();
  if (location.hash === '#' + route) render();
  else location.hash = route;
};
export const link = (text, route, cls = '', aria = '') =>
  `<a href="#${esc(route)}" class="${cls}" ${aria ? 'aria-label="' + esc(aria) + '"' : ''}>${text}</a>`;
export const title = (text, extra = '', back = '') =>
  `<div class="titlebar">${back ? link(icon('back'), back, 'ico', 'Back') : ''}<h1 class="grow">${esc(text)}</h1>${extra}</div>`;
export const section = (text, extra = '') =>
  `<div class="between section"><h2>${esc(text)}</h2>${extra}</div>`;
export const card = (body) => '<section class="card">' + body + '</section>';
export const list = (body) => '<div class="list">' + body + '</div>';
export const sub = (v) => '<small>' + esc(v) + '</small>';
export const notice = (v) => '<div class="notice">' + v + '</div>';
export const line = (name, value) =>
  `<div class="line"><span>${esc(name)}</span><strong>${esc(value)}</strong></div>`;
export const metric = (items) =>
  '<div class="metrics">' +
  items.map(([name, value]) => '<div><b>' + esc(value) + '</b>' + sub(name) + '</div>').join('') +
  '</div>';
export const details = (name, body, open = false) =>
  `<details ${open ? 'open' : ''}><summary>${esc(name)}</summary>${body}</details>`;
export const actions = (...items) => '<div class="actions">' + items.join('') + '</div>';
export const grid = (...items) => '<div class="grid">' + items.join('') + '</div>';
export const field = (label, name, value = '', type = 'text', extra = '') =>
  `<label>${esc(label)}<input type="${type}" ${type === 'text' || type === 'search' ? 'maxlength=1000' : ''} name="${name}" value="${esc(value)}" ${type === 'date' ? 'min="1000-01-01" max="9999-12-31"' : ''} ${extra}></label>`;
export const num = (label, name, v, min = 0, max = 100000, step = 1, extra = '') =>
  field(
    label,
    name,
    v,
    'number',
    `min="${min}" max="${max}" step="${step}" inputmode="${step === 1 ? 'numeric' : 'decimal'}" ${extra}`,
  );
export const area = (label, name, v = '', extra = '') =>
  `<label>${esc(label)}<textarea name="${name}" maxlength="30000" ${extra}>${esc(v)}</textarea></label>`;
export const check = (label, name, on = false, extra = '') =>
  `<label><input type="checkbox" name="${name}" ${on ? 'checked' : ''} ${extra}>${esc(label)}</label>`;
export const select = (label, name, options, value, extra = '') =>
  `<label>${esc(label)}<select name="${name}" ${extra}>${options
    .map((o) => {
      let [v, n] = Array.isArray(o) ? o : [o, o];
      return (
        '<option value="' +
        esc(v) +
        '" ' +
        (String(v) === String(value) ? 'selected' : '') +
        '>' +
        esc(n) +
        '</option>'
      );
    })
    .join('')}</select></label>`;
export function form(content, submit, fn, cls = 'primary') {
  return `<form ${bind((el) => fn(Object.fromEntries(new FormData(el)), el), 'submit')}>${content}<div class="error" role="alert"></div><button class="${cls} wide" type="submit">${esc(submit)}</button></form>`;
}
export const dialog = $('dialog');
let previousFocus,
  changed = false;
function cancelSheet() {
  if (changed && $('form', dialog)) {
    const prompt = $('#discard', dialog);
    prompt.hidden = false;
    $('.sheetBody', dialog).inert = true;
    $('#keep', dialog).focus();
    return;
  }
  close();
}
dialog.addEventListener('cancel', (e) => {
  e.preventDefault();
  cancelSheet();
});
dialog.addEventListener('input', (e) => {
  if (e.target.closest('form')) changed = true;
});
export function sheet(name, body) {
  if (!dialog.open) previousFocus = document.activeElement;
  modalHandlers.clear();
  modal = true;
  changed = false;
  try {
    dialog.innerHTML =
      '<div class="handle" aria-hidden="true"></div><div class="titlebar"><h2 id="sheet-title">' +
      esc(name) +
      '</h2>' +
      ib('close', 'Cancel', cancelSheet) +
      '</div><div hidden id="discard" role="alert"><p>Discard unsaved changes?</p><div class="actions"><button type="button" id="keep" class="primary">Keep editing</button><button type="button" id="lose" class="danger">Discard</button></div></div><div class="sheetBody"><div role="alert" id="sheet-error" class="error"></div>' +
      body() +
      btn('Cancel', cancelSheet, 'wide') +
      '</div>';
  } finally {
    modal = false;
  }
  $('#keep', dialog).onclick = () => {
    $('#discard', dialog).hidden = true;
    $('.sheetBody', dialog).inert = false;
    $('.titlebar button', dialog).focus();
  };
  $('#lose', dialog).onclick = close;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  $('button', dialog).focus({ preventScroll: true });
}
export function close() {
  if (dialog.open) {
    changed = false;
    dialog.close();
    previousFocus?.focus({ preventScroll: true });
  }
}
export const dirtySheet = () => dialog.open && changed;
export const confirmAction = (name, msg, fn, label = 'Confirm') =>
  sheet(
    name,
    () =>
      '<p>' +
      esc(msg) +
      '</p>' +
      btn(
        label,
        () => {
          close();
          return fn();
        },
        'primary wide',
      ),
  );
let timeout;
export function toast(msg) {
  if (dialog.open) {
    $('#sheet-error').textContent = msg;
    return;
  }
  clearTimeout(timeout);
  $('#toast').textContent = msg;
  timeout = setTimeout(() => ($('#toast').textContent = ''), 3900);
}
export function assert(ok, message) {
  if (!ok) throw Error(message);
}
for (const kind of ['click', 'input', 'change', 'submit'])
  document.addEventListener(kind, async (e) => {
    const el = e.target.closest('[data-' + kind + ']');
    if (!el) return;
    const fn = handlers.get(+el.dataset[kind]) || modalHandlers.get(+el.dataset[kind]);
    if (!fn) return;
    if (kind === 'submit') e.preventDefault();
    if (el.dataset.busy) return;
    el.dataset.busy = '1';
    try {
      await fn(el, e);
    } catch (err) {
      const error = el.querySelector('.error');
      if (error && el.isConnected) {
        error.textContent = err.message;
        error.scrollIntoView({ block: 'center' });
      } else toast(err.message);
    } finally {
      delete el.dataset.busy;
    }
  });
export function warn(e) {
  A.failed = true;
  close();
  const w = $('#warning');
  w.innerHTML =
    '<b>Changes may be unsaved</b><p>' +
    esc(e.message) +
    '</p><button id="retry">Retry save</button><button id="rescue">Export copy</button><button id="reload">Reload</button>';
  $('#retry').onclick = async () => {
    try {
      await store.retry(db());
      A.failed = false;
      w.innerHTML = '';
      toast('Saved on this device');
      render();
    } catch (err) {
      warn(err);
    }
  };
  $('#rescue').onclick = () => A.backup(true);
  $('#reload').onclick = () =>
    confirmAction(
      'Reload saved data?',
      'Unsaved changes will be lost. Export a copy first.',
      () => location.reload(),
      'Reload',
    );
}
export async function persist(s = null) {
  try {
    await store.save(db(), s);
    return true;
  } catch (e) {
    warn(e);
    return false;
  }
}
export async function commit(msg, route) {
  close();
  if (await persist()) {
    if (route) go(route);
    else render();
    if (msg) toast(msg);
  }
}
export function theme() {
  const targetDark =
    config().theme === 'dark' ||
    (config().theme === 'system' && matchMedia('(prefers-color-scheme:dark)').matches);
  if (targetDark !== document.documentElement.classList.contains('dark')) {
    document.documentElement.classList.add('switching');
    setTimeout(() => document.documentElement.classList.remove('switching'), 250);
  }
  document.documentElement.classList.toggle(
    'dark',
    config().theme === 'dark' ||
      (config().theme === 'system' && matchMedia('(prefers-color-scheme:dark)').matches),
  );
  document.documentElement.classList.toggle('reduce', config().motion);
  document.documentElement.classList.toggle('opaque', !!config().opaque);
  const isDark = document.documentElement.classList.contains('dark');
  $('meta[name=theme-color]').content = isDark ? '#0b2019' : '#f3f8f6';
  try {
    localStorage.setItem(
      'appearance:' + location.pathname.replace(/index\.html$/, ''),
      JSON.stringify({ theme: config().theme, opaque: !!config().opaque, motion: config().motion }),
    );
  } catch {}
}
export const current = () => location.hash.slice(1) || 'today';
const labels = ['Today', 'Plan', 'History', 'Progress', 'More'];
const destinations = {};
const groups = {
  day: 'plan',
  edit: 'plan',
  programs: 'plan',
  routine: 'plan',
  session: 'history',
  revise: 'history',
  exercise: 'more',
  library: 'more',
  settings: 'more',
  backup: 'more',
  metrics: 'progress',
};
export function toolsBar(s) {
  const dock = $('#minibar');
  if (!dock) return;
  dock.querySelectorAll('[data-click]').forEach((b) => handlers.delete(+b.dataset.click));
  dock.innerHTML =
    s && current() === 'active'
      ? A.toolbar(s)
      : s
        ? link(
            icon('timer') +
              '<span class="grow left">' +
              esc(s.title) +
              '</span><b data-elapsed></b> Resume ' +
              icon('next'),
            'active',
            'resume',
          )
        : '';
  document.body.classList.toggle('resting', !!s?.rest && current() === 'active');
}
function navigation(page, s) {
  const tab = Object.hasOwn(groups, page)
    ? groups[page]
    : labels.some((n) => n.toLowerCase() === page)
      ? page
      : 'today';
  const live = page === 'active' && s;
  const footer = $('footer');
  if (!$('nav', footer))
    footer.innerHTML =
      '<div id="minibar"></div><nav class="frost" aria-label="Main">' +
      labels.map((n) => '<a href="#' + n.toLowerCase() + '">' + icon(n) + n + '</a>').join('') +
      '</nav>';
  const nav = $('nav', footer);
  nav.hidden = !!live;
  if (['today', 'plan'].includes(page)) destinations[page] = current();
  nav.querySelectorAll('a').forEach((a, i) => {
    const t = labels[i].toLowerCase();
    if (tab === t) {
      a.setAttribute('aria-current', 'page');
      nav.dataset.index = i;
    } else a.removeAttribute('aria-current');
    a.setAttribute('href', '#' + (t === tab ? t : destinations[t] || t));
  });
  toolsBar(s);
}
history.scrollRestoration = 'manual';
export function render(nav = false) {
  if (!db()) return;
  const path = current(),
    [page, id, arg] = path.split('/'),
    s = draft();
  theme();
  if (nav) {
    close();
    if (A.route) A.scroll[A.route] = scrollY;
    A.route = path;
  }
  const opened = nav ? [] : [...document.querySelectorAll('main details')].map((e) => e.open);
  handlers.clear();
  const app = $('#app');
  document.body.classList.toggle('active', !!s);
  document.body.classList.toggle('logging', !!s && page === 'active');
  const known = Object.hasOwn(A.renderers, page);
  app.dataset.view = known ? page : 'today';
  const fn = known ? A.renderers[page] : A.renderers.today;
  const html =
    fn(id, arg) ||
    empty('info', 'Item unavailable', 'This item may have moved.', link('Today', 'today'));
  const tabFocus = !nav && document.activeElement?.closest('.tabs');
  let focusKey;
  if (!nav && app.contains(document.activeElement))
    focusKey = document.activeElement.getAttribute('aria-label');
  app.innerHTML = html;
  app
    .querySelectorAll('.tabs button,.week button,.month button')
    .forEach((e) => e.setAttribute('aria-pressed', e.classList.contains('selected')));
  A.afterRender?.();
  if (!nav)
    app.querySelectorAll('details').forEach((e, i) => {
      if (opened[i]) e.open = true;
    });
  navigation(page, s);
  if (nav) {
    document.title = ($('h1', app)?.textContent || 'Workout') + ' · Personal Fitness 2027';
    app.classList.remove('enter');
    void app.offsetWidth;
    app.classList.add('enter');
    scrollTo(0, A.scroll[path] || 0);
    app.focus({ preventScroll: true });
  } else if (tabFocus) {
    app.querySelector('.tabs .selected')?.focus({ preventScroll: true });
  } else if (focusKey) {
    app.querySelector('[aria-label="' + CSS.escape(focusKey) + '"]')?.focus({ preventScroll: true });
  }
  for (const selected of app.querySelectorAll('.tabs .selected,.week .selected')) {
    const parent = selected.parentElement;
    parent.scrollLeft = selected.offsetLeft - parent.clientWidth / 2 + selected.offsetWidth / 2;
  }
  tick();
}
export function tick() {
  const s = draft();
  if (!s) return;
  document.querySelectorAll('[data-elapsed]').forEach((e) => {
    const value = clock(elapsed(s), true);
    if (e.textContent !== value) e.textContent = value;
  });
  if (s.timer)
    document
      .querySelectorAll('[data-counted]')
      .forEach((e) => (e.textContent = clock(counted(s.timer) / 1000)));
  if (s.rest) {
    const ms = remaining(s.rest);
    const meter = $('[data-rest-meter]');
    if (meter) meter.value = Math.min(s.rest.seconds * 1000, ms);
    document
      .querySelectorAll('[data-rest]')
      .forEach((e) => (e.textContent = ms ? clock(Math.ceil(ms / 1000)) : 'Rest complete'));
    if (!ms && !s.rest.announced && !document.hidden) {
      s.rest.announced = true;
      toast('Rest complete');
      persist(s);
      A.beep?.();
    }
  }
}
export function monthGrid(date, mark, pick, change) {
  const first = date.slice(0, 8) + '01',
    offset = (local(first).getDay() + 6) % 7;
  return (
    '<div class="navdate between">' +
    ib('back', 'Previous month', () => change(new Date(local(first).setDate(0)))) +
    fmt(date, 'month') +
    ib('next', 'Next month', () =>
      change(new Date(local(first).setMonth(local(first).getMonth() + 1))),
    ) +
    '</div><div class="month">' +
    ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((t) => '<span>' + t + '</span>').join('') +
    Array.from({ length: 42 }, (_, i) => {
      let d = local(first);
      d.setDate(i - offset + 1);
      let k = [
        d.getFullYear(),
        String(d.getMonth() + 1).padStart(2, '0'),
        String(d.getDate()).padStart(2, '0'),
      ].join('-');
      let [symbol, label] = mark(k);
      return btn(
        d.getDate() + '<i>' + esc(symbol) + '</i>',
        () => pick(k),
        k === date ? 'selected' : k.slice(0, 7) !== date.slice(0, 7) ? 'outside' : '',
        fmt(k, 'year') + ' ' + label,
      );
    }).join('') +
    '</div>'
  );
}
