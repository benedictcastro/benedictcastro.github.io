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
export const linked = (d) => db().sessions.find((s) => s.dayId === d?.id);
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
  draft: '▶',
  planned: '●',
  completed: '✓',
  partial: '◐',
  skipped: '–',
  rest: 'R',
  '': '',
};
export const states = (d) => symbols[status(d)] + ' ' + (status(d) === 'draft' ? 'active' : status(d));
const paths = {
  Today:
    'M6 3v4M18 3v4M3 10h18M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2M7 14h3v3H7z',
  Plan: 'M8 5H5v16h14V5h-3M9 3h6v4H9zM9 12h6M9 16h5',
  History: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 3',
  Progress: 'M4 20v-5h2v5zM11 20V9h2v11zM18 20V4h2v16z',
  More: 'M4 11a1 1 0 1 0 0 2 1 1 0 1 0 0-2M12 11a1 1 0 1 0 0 2 1 1 0 1 0 0-2M20 11a1 1 0 1 0 0 2 1 1 0 1 0 0-2',
  settings:
    'M9.5 4 10 2h4l.5 2 2 .9 2.1-.8 2.4 3.4-1.5 1.9.4 2.1L22 13l-1.2 4-2.5.1-1.8 1.6.1 2.1-4.5 1.4-1.3-2-2.1-.6-2.3 1-3-3 1.1-2.2-.7-2.1L2 12l.9-4 2.4-.4 1.4-2-.1-1.5zM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
  back: 'm15 5-7 7 7 7',
  next: 'm9 5 7 7-7 7',
  plus: 'M12 4v16M4 12h16',
  close: 'M5 5l14 14M19 5 5 19',
  check: 'm4 12 5 5L20 6',
  timer: 'M9 2h6M12 2v3M18 7l2-2M21 14a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 14l4-4',
  play: 'M6 3v18l14-9z',
  gym: 'M1 12h2m18 0h2M3 8v8m18-8v8M6 5v14m12-14v14M6 12h12',
  pulse: 'M1 12h5l3-9 5 18 3-9h6',
  aim: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 12h.1',
  info: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v6m0-10v.4',
  up: 'm5 15 7-7 7 7',
  down: 'm5 9 7 7 7-7',
  pause: 'M8 5v14m8-14v14',
};
export const icon = (n) =>
  `<svg aria-hidden="true" viewBox="0 0 24 24" fill="${n === 'play' ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[n]}"/></svg>`;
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
  `<div class="between section"><h3>${esc(text)}</h3>${extra}</div>`;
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
let previousFocus;
export function sheet(name, body) {
  if (!dialog.open) previousFocus = document.activeElement;
  modalHandlers.clear();
  modal = true;
  try {
    dialog.innerHTML =
      '<div class="titlebar"><h2 id="sheet-title">' +
      esc(name) +
      '</h2>' +
      ib('close', 'Cancel', close) +
      '</div><div role="alert" id="sheet-error" class="error"></div>' +
      body() +
      btn('Cancel', close, 'wide');
  } finally {
    modal = false;
  }
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  $('button', dialog)?.focus({ preventScroll: true });
}
export function close() {
  if (dialog.open) {
    dialog.close();
    previousFocus?.focus({ preventScroll: true });
  }
}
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
  document.documentElement.classList.toggle(
    'dark',
    config().theme === 'dark' ||
      (config().theme === 'system' && matchMedia('(prefers-color-scheme:dark)').matches),
  );
  document.documentElement.classList.toggle('reduce', config().motion);
}
export const current = () => location.hash.slice(1) || 'today';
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
  const live = page === 'active' && s;
  document.body.classList.toggle('active', !!s);
  const fn = Object.hasOwn(A.renderers, page) ? A.renderers[page] : A.renderers.today;
  app.innerHTML = fn(id, arg) || notice('This item is no longer available.') + link('Today', 'today');
  A.afterRender?.();
  if (!nav)
    app.querySelectorAll('details').forEach((e, i) => {
      if (opened[i]) e.open = true;
    });
  const names = ['Today', 'Plan', 'History', 'Progress', 'More'];
  const tab =
    {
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
    }[page] || page;
  $('footer').innerHTML = live
    ? A.toolbar(s)
    : (s
        ? link(
            '<span class="grow left">' +
              esc(s.title) +
              '</span><b data-elapsed></b> Resume ' +
              icon('next'),
            'active',
            'resume',
          )
        : '') +
      '<nav aria-label="Main">' +
      names
        .map(
          (n) =>
            `<a href="#${n.toLowerCase()}" ${tab === n.toLowerCase() ? 'aria-current="page"' : ''}>${icon(n) + n}</a>`,
        )
        .join('') +
      '</nav>';
  if (nav) {
    app.classList.remove('enter');
    void app.offsetWidth;
    app.classList.add('enter');
    scrollTo(0, A.scroll[path] || 0);
    const chosen = $('.week .selected');
    if (chosen)
      chosen.parentElement.scrollLeft =
        chosen.offsetLeft - chosen.parentElement.offsetLeft - chosen.parentElement.clientWidth / 2;
  }
  tick();
}
export function tick() {
  const s = draft();
  if (!s) return;
  document.querySelectorAll('[data-elapsed]').forEach((e) => (e.textContent = clock(elapsed(s), true)));
  if (s.timer)
    document
      .querySelectorAll('[data-counted]')
      .forEach((e) => (e.textContent = clock(counted(s.timer) / 1000)));
  if (s.rest) {
    const ms = remaining(s.rest);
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
