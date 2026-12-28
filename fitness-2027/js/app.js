import { version, clone, byDate, number } from './core.js';
import * as store from './storage.js';
import {
  A,
  badge,
  dirtySheet,
  $,
  btn,
  icon,
  link,
  title,
  section,
  card,
  list,
  sub,
  notice,
  details,
  actions,
  grid,
  field,
  num,
  area,
  check,
  select,
  form,
  sheet,
  close,
  confirmAction,
  toast,
  assert,
  esc,
  bind,
  render,
  go,
  commit,
  config,
  db,
  program,
  draft,
  logs,
  fmt,
  now,
  persist,
  tick,
  theme,
  warn,
  current,
} from './ui.js';
import { shiftDialog } from './plan.js';
import './logger.js';
import './trends.js';

const privacy =
  'Backups and spreadsheets contain private fitness information in plain text. Save them to a trusted location in Files. Keep them out of your website repository.';
const install =
  'In iPhone Safari, tap Share, then Add to Home Screen. Enable Open as Web App if offered. Launch from that icon online and check offline readiness here. Safari and the installed app may have separate data.';
const warning =
  'Browser storage can be cleared or evicted. Back up regularly. There is no sync between devices or browser profiles.';
function download(name, text, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([text], { type })),
    a = document.createElement('a');
  a.href = url;
  a.download = 'fitness-' + name + '-' + now() + (type === 'application/json' ? '.json' : '.csv');
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
function backup(rescue = false) {
  const body = JSON.stringify(store.envelope(db()));
  const record = () => {
    if (!rescue) {
      db().meta.lastBackupAt = Date.now();
      persist();
      render();
    }
  };
  function save() {
    download('backup', body);
    record();
  }
  const file = new File([body], 'fitness-' + now() + '.json', { type: 'application/json' });
  sheet(
    'Full backup',
    () =>
      notice(privacy) +
      sub(
        'All programs, history, settings, measurements and any active workout. Check the file after saving.',
      ) +
      btn(
        'Download JSON',
        () => {
          close();
          save();
        },
        'primary wide',
      ) +
      (navigator.canShare?.({ files: [file] })
        ? btn(
            'Share to Files',
            async () => {
              await navigator.share({ files: [file] });
              close();
              record();
            },
            'wide outline',
          )
        : '') +
      (navigator.clipboard
        ? btn(
            'Copy JSON to clipboard',
            async () => {
              await navigator.clipboard.writeText(body);
              close();
              toast('Copied. Clear your clipboard after saving.');
            },
            'wide',
          )
        : ''),
  );
}
A.backup = backup;
A.reminder = () => {
  const m = db().meta;
  return logs().length && Date.now() - Math.max(m.lastBackupAt || 0, m.reminder || 0) > 604800000
    ? notice(
        'Keep a copy of your training history.' +
          actions(
            btn('Back up', () => backup()),
            btn('Later', () => {
              m.reminder = Date.now();
              return commit('Reminder paused for a week');
            }),
          ),
      )
    : '';
};
async function restore(el) {
  const file = el.files?.[0];
  if (!file) return;
  el.value = '';
  assert(file.size <= 50 * 1024 * 1024, 'Backup exceeds the 50 MiB restore limit.');
  let cancelled = false;
  sheet(
    'Checking file',
    () =>
      '<p>Reading and validating records…</p>' +
      btn(
        'Stop validation',
        () => {
          cancelled = true;
          close();
        },
        'wide',
      ),
  );
  const dialog = $('dialog'),
    marker = $('p', dialog);
  const stopped = () => cancelled || !dialog.open || !marker.isConnected;
  try {
    const raw = await file.text();
    await new Promise((r) => setTimeout(r, 60));
    if (stopped()) return;
    const data = store.validate(JSON.parse(raw));
    const dates = data.sessions.map((s) => s.date).sort(),
      plan = data.programs.flatMap((p) => p.days.map((d) => d.date)).sort();
    if (stopped()) return;
    sheet(
      'Replace local data?',
      () =>
        notice(privacy) +
        '<p>Replace all local records, settings and drafts. No merging.</p>' +
        card(
          '<b>' +
            data.programs.length +
            ' programs · ' +
            data.routines.length +
            ' routines</b>' +
            sub(plan[0] + ' – ' + plan.at(-1)) +
            sub(data.exercises.length + ' exercises · ' + data.measurements.length + ' body entries') +
            sub(
              data.sessions.length +
                ' workouts ' +
                (dates.length ? dates[0] + ' – ' + dates.at(-1) : ''),
            ) +
            sub(
              data.sessions.some((s) => s.status === 'draft')
                ? 'Includes a draft and its timer timestamps.'
                : 'No draft.',
            ),
        ) +
        btn('Back up current data first', () => backup(), 'outline wide') +
        form(
          check('Replace all data on this device', 'agree', false, 'required'),
          'Replace all records',
          () => replace(data, 'Backup restored'),
          'danger',
        ),
    );
  } catch (e) {
    if (!stopped()) {
      close();
      toast('Restore stopped. ' + (e instanceof SyntaxError ? 'Invalid JSON.' : e.message));
    }
  }
}
async function replace(data, message) {
  store.validate(store.envelope(data));
  close();
  const app = $('#app');
  app.inert = true;
  $('footer').inert = true;
  try {
    await store.replace(data);
    A.resetEdit();
    A.resetPlan();
    A.data = data;
    A.scroll = {};
    go('today');
    render();
    toast(message);
  } finally {
    app.inert = false;
    $('footer').inert = false;
  }
}
function reset(all) {
  sheet(
    all ? 'Reset to starter plan' : 'Clear workout history',
    () =>
      notice(
        all
          ? 'Permanently erase all programs, exercises, measurements, settings, logs and drafts, then reload the original plan.'
          : 'Permanently erase all saved sessions and the active workout. Plans and measurements remain.',
      ) +
      btn('Back up first', () => backup(), 'outline wide') +
      form(
        field('Type DELETE to confirm', 'confirm', '', 'text', 'required'),
        'Permanently erase',
        async (v) => {
          assert(v.confirm === 'DELETE', 'Type DELETE exactly.');
          const next = all ? await store.starter() : { ...db(), sessions: [] };
          return replace(next, 'Reset complete');
        },
        'danger',
      ),
  );
}
function backupPage() {
  return (
    title('Data & backup', '', 'more') +
    notice(privacy) +
    sub(warning) +
    section('Save a copy') +
    btn('Full JSON backup', () => backup(), 'primary wide') +
    sub(
      db().meta.lastBackupAt
        ? 'Last export requested ' + new Date(db().meta.lastBackupAt).toLocaleString()
        : 'No export requested yet.',
    ) +
    section('Spreadsheets & plan') +
    actions(
      ...['sessions', 'sets'].map((k) =>
        btn(k + ' CSV', () => download(k, store.downloads(logs())[k], 'text/csv'), 'outline'),
      ),
    ) +
    btn(
      'Current plan JSON',
      () => download('plan', JSON.stringify({ program: program(), exercises: db().exercises })),
      'outline wide',
    ) +
    sub('Only full JSON backups can restore the app.') +
    section('Restore from Files') +
    field(
      'Choose a backup · 50 MiB maximum',
      'backup',
      '',
      'file',
      'accept=".json,application/json" ' + bind(restore, 'change'),
    ) +
    sub('Review dates and counts before replacing anything.') +
    section('Erase local data') +
    btn('Clear workout history', () => reset(false), 'danger wide') +
    btn('Reset app to starter plan', () => reset(true), 'danger wide')
  );
}
const menu = (name, route, iconName) =>
  link(badge(iconName) + '<span class="grow">' + esc(name) + '</span>' + icon('next'), route);
function more() {
  return (
    title('More') +
    '<div class="identity"><img width="56" height="56" alt="" src="./assets/apple.png"><div><h2>Personal Fitness</h2>' +
    sub('2027 · Your training space') +
    '</div></div>' +
    section('Training') +
    list(
      menu('Exercise library', 'library', 'gym') +
        menu('Programs & routines', 'programs', 'Plan') +
        menu('Body log', 'metrics', 'scale'),
    ) +
    section('Preferences & data') +
    list(menu('Settings', 'settings', 'settings') + menu('Data & backup', 'backup', 'save')) +
    A.reminder() +
    section('On this device') +
    card(
      '<b id="offline"></b>' +
        sub(warning) +
        '<p id="storage" class="sub"></p>' +
        btn('Request persistent storage', requestStorage, 'outline wide') +
        '<div id="update"></div>' +
        btn(
          'Check for updates',
          async () => {
            assert(reg, 'Offline features unavailable.');
            await reg.update();
            checkUpdate();
            toast('Update check requested.');
          },
          'wide',
        ),
    ) +
    details('Install on iPhone', '<p>' + install + '</p>') +
    details(
      'Timing & privacy',
      '<p>Timers use timestamps. iOS can suspend background apps. Sound, alerts and vibration are unreliable while locked. Reopen to check elapsed time. No push server, wearable integration, accounts or telemetry.</p><p>' +
        privacy +
        '</p>',
    ) +
    sub('Personal Fitness 2027 · v' + version)
  );
}
function settings() {
  const zones = [
    ...new Set([
      config().zone,
      'Asia/Manila',
      Intl.DateTimeFormat().resolvedOptions().timeZone,
      'UTC',
      ...(Intl.supportedValuesOf?.('timeZone') || []),
    ]),
  ];
  return (
    title('Settings', '', 'more') +
    form(
      section('Display') +
        select(
          'Appearance',
          'theme',
          [
            ['system', 'System'],
            ['light', 'Light'],
            ['dark', 'Dark'],
          ],
          config().theme,
        ) +
        check('Reduce transparency', 'opaque', config().opaque) +
        check('Reduce motion', 'motion', config().motion) +
        section('Calendar') +
        select('Local calendar time zone', 'zone', zones, config().zone) +
        select(
          'Date display',
          'dateStyle',
          [
            ['long', 'January 4, 2027'],
            ['short', 'Jan 4, 2027'],
          ],
          config().dateStyle,
        ) +
        section('Training defaults') +
        sub('Metric units · kg, km, minutes and seconds.') +
        check('Record dumbbell loads per hand', 'hand', config().hand) +
        sub('Otherwise record the total. Existing workouts keep their convention.') +
        num('Default rest for new exercises · seconds', 'rest', config().rest, 0, 86400, 1, 'required') +
        check('Rest sound when app is open', 'sound', config().sound) +
        area('Private profile & training goals', 'profile', config().profile),
      'Save settings',
      (v) => {
        Object.assign(config(), {
          theme: v.theme,
          zone: v.zone,
          dateStyle: v.dateStyle,
          motion: !!v.motion,
          opaque: !!v.opaque,
          hand: !!v.hand,
          rest: +v.rest,
          sound: !!v.sound,
          profile: v.profile,
        });
        return commit('Settings saved');
      },
    ) +
    btn(
      'Change plan start · ' + fmt(program().startDate, 'year'),
      () => shiftDialog(program()),
      'wide',
    ) +
    link('Backups & storage', 'backup', 'wide')
  );
}
Object.assign(A.renderers, { more, settings, backup: backupPage });
let reg,
  storage = 'Checking storage…',
  offline = 'Cache not verified',
  pending = false;
function info() {
  if ($('#offline'))
    $('#offline').textContent = offline + ' · ' + (navigator.onLine ? 'Network available' : 'Offline');
  if ($('#storage')) $('#storage').textContent = storage;
  if ($('#update'))
    $('#update').innerHTML = pending
      ? draft()
        ? sub('Update pending. Finish your workout to install.')
        : btn(
            'Install update',
            () =>
              confirmAction(
                'Apply update?',
                'Back up first. The app will reload. Close other tabs.',
                async () => {
                  assert(!draft() && !A.failed, 'Save your work first.');
                  const worker = reg.waiting || reg.active;
                  const channel = new MessageChannel();
                  channel.port1.onmessage = () => {
                    if (!draft()) location.reload();
                  };
                  worker.postMessage('apply', [channel.port2]);
                },
                'Reload & update',
              ),
            'primary wide',
          )
      : '';
}
async function storageInfo() {
  try {
    const n = navigator.storage,
      est = await n?.estimate?.(),
      kept = await n?.persisted?.();
    storage =
      (kept
        ? 'Persistent storage granted.'
        : kept === false
          ? 'Storage is best effort.'
          : 'Persistence status unavailable.') +
      (est?.quota
        ? ' Origin usage ' + number(est.usage / 1048576) + ' / ' + number(est.quota / 1048576) + ' MiB.'
        : '');
  } catch {
    storage = 'Storage status unavailable.';
  }
  info();
}
async function requestStorage() {
  if (!navigator.storage?.persist) return toast('Persistence requests are unsupported.');
  const granted = await navigator.storage.persist();
  await storageInfo();
  toast(granted ? 'Persistent storage granted' : 'Persistence not granted');
}
function checkUpdate() {
  if (!reg) return;
  pending = !!reg.waiting;
  const w = reg.active;
  if (w) {
    const channel = new MessageChannel();
    channel.port1.onmessage = ({ data }) => {
      offline = data.ready ? 'Offline ready' : 'Cache incomplete';
      pending = !!reg.waiting || data.pending;
      info();
    };
    w.postMessage('check', [channel.port2]);
  }
  info();
}
async function setup() {
  try {
    reg = await navigator.serviceWorker.register('./sw.js', { scope: './', updateViaCache: 'none' });
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w?.addEventListener('statechange', () => {
        if (w.state === 'installed' || w.state === 'activated') setTimeout(checkUpdate, 200);
      });
    });
    await navigator.serviceWorker.ready;
    checkUpdate();
  } catch {
    offline = 'Offline setup unavailable';
    info();
  }
}
A.afterRender = info;
async function init() {
  document.querySelector('.skeleton').dataset.opening = 'true';
  try {
    const data = await store.connect(() =>
      warn(Error('Another tab changed Fitness. Reload before editing.')),
    );
    A.data = data || (await store.starter());
    if (!data) await persist();
  } catch (e) {
    $('#app').innerHTML =
      title('Storage unavailable') +
      notice(esc(e.message)) +
      '<p>Enable site storage, close other tabs and check your connection. Logging is paused to protect your data.</p>' +
      btn('Try again', () => location.reload(), 'primary wide');
    return;
  }
  render(true);
  let date = now();
  addEventListener('hashchange', () => {
    if (dirtySheet()) {
      history.replaceState(null, '', '#' + A.route);
      $('dialog').dispatchEvent(new Event('cancel', { cancelable: true }));
      return;
    }
    render(true);
    info();
    if (current() === 'more') {
      checkUpdate();
      storageInfo();
    }
  });
  addEventListener('online', checkUpdate);
  addEventListener('offline', checkUpdate);
  addEventListener('pageshow', tick);
  document.addEventListener('visibilitychange', () => {
    tick();
    if (!document.hidden) {
      checkUpdate();
      if (date !== now()) {
        date = now();
        if (current() === 'today' && !$('dialog').open) render();
      }
    }
  });
  matchMedia('(prefers-color-scheme:dark)').addEventListener?.('change', theme);
  setInterval(tick, 500);
  const viewport = window.visualViewport;
  const size = () => {
    const editing = document.activeElement?.matches('input,textarea,select');
    const keyboard = editing && viewport.scale === 1 && innerHeight - viewport.height > 100;
    document.body.classList.toggle('typing', !!keyboard);
    const sheet = $('dialog');
    sheet.style.maxHeight = keyboard ? Math.max(160, viewport.height - 12) + 'px' : '';
    sheet.style.bottom = keyboard
      ? Math.max(0, innerHeight - viewport.height - viewport.offsetTop) + 'px'
      : '';
  };
  if (viewport) {
    viewport.addEventListener('resize', size);
    viewport.addEventListener('scroll', size);
    document.addEventListener('focusout', () => requestAnimationFrame(size));
  }
  document.addEventListener('focusin', (e) => {
    if (e.target.matches('input,textarea'))
      setTimeout(() => {
        if (e.target !== document.activeElement) return;
        const r = e.target.getBoundingClientRect();
        if (
          r.top < ($('.live')?.offsetHeight || 64) ||
          r.bottom > (viewport?.height || innerHeight) - 120
        )
          e.target.scrollIntoView({ block: 'center' });
      }, 340);
  });
  storageInfo();
  setup();
}
init();
