import {
  uid,
  clone,
  row,
  session,
  block,
  timed,
  strength,
  weighted,
  types,
  elapsed,
  clock,
  counted,
  remaining,
  stats,
  invalid,
  complete,
  previous,
  performances,
  records,
  number,
  range,
  workCount,
  guidance,
  allRows,
  blank,
  byDate,
  bounds,
  fits,
  validDate,
} from './core.js';
import {
  A,
  $,
  btn,
  ib,
  icon,
  link,
  title,
  section,
  card,
  list,
  sub,
  notice,
  metric,
  line,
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
  lib,
  linked,
  fmt,
  now,
  status,
  persist,
  current,
} from './ui.js';
import { movementGlyph, badge, toolsBar, tick, rings } from './ui.js';
import { prescription, pickExercise, itemForm, reorder } from './plan.js';
let audio, editing;
A.resetEdit = () => {
  editing = null;
};
function enableSound() {
  if (!config().sound) return;
  try {
    audio ??= new AudioContext();
    audio.resume().catch(() => {});
  } catch {}
}
A.beep = () => {
  if (!config().sound || !audio) return;
  const osc = audio.createOscillator(),
    gain = audio.createGain();
  osc.connect(gain);
  gain.connect(audio.destination);
  osc.frequency.value = 780;
  gain.gain.setValueAtTime(0.13, audio.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.45);
  osc.start();
  osc.stop(audio.currentTime + 0.46);
};
A.start = async (d, linkDay = false) => {
  if (draft()) return go('active');
  if (linkDay && linked(d)) return toast('Already linked to a saved session.');
  if (A.failed) return toast('Retry saving or export first.');
  const source = d || { ...blank(now()), title: 'Open workout', type: 'lifting' };
  const s = session(source, db(), now(), linkDay, linkDay ? program().id : null);
  db().sessions.push(s);
  enableSound();
  if (await persist(s)) {
    A.scroll.active = 0;
    go('active');
  }
};
const live = (s) => s.status === 'draft';
function update(s, refresh = true) {
  if (live(s)) persist(s);
  if (refresh) render();
}
function readiness(s) {
  sheet('Workout details', () =>
    form(
      field('Session name', 'title', s.title, 'text', 'required') +
        field('Actual workout date', 'date', s.date, 'date', 'required') +
        (s.dayId ? sub('Plan stays linked to ' + fmt(s.snapshot.date, 'year')) : '') +
        select(
          'Recovery',
          'ready',
          [
            ['unknown', 'Not checked'],
            ['ready', 'Recovered'],
            ['hold', 'Hold or repeat'],
          ],
          s.readiness,
        ) +
        grid(
          select('Sleep', 'sleep', ['', 'Good', 'Poor'], s.sleep),
          select('Energy', 'energy', ['', 'Good', 'Low'], s.energy),
        ) +
        select('Soreness', 'sore', ['', 'Low', 'Moderate', 'High'], s.soreness) +
        check('Joint pain or unusual discomfort', 'pain', s.pain) +
        notice(
          'Stop if you feel sharp pain, dizziness or unusual breathlessness. Seek medical advice. If tired, hold the load or repeat a week.',
        ) +
        area('Workout notes', 'notes', s.notes),
      'Save details',
      (v) => {
        assert(v.title.trim() && validDate(v.date), 'Enter a title and valid date.');
        Object.assign(s, {
          title: v.title,
          date: v.date,
          readiness: v.ready,
          sleep: v.sleep,
          energy: v.energy,
          soreness: v.sore,
          pain: !!v.pain,
          notes: v.notes,
        });
        close();
        update(s);
      },
    ),
  );
}
function timerAction(s, action) {
  const t = s.rest;
  if (action === 'Skip') s.rest = null;
  else if (action === 'Restart') {
    t.deadline = Date.now() + 1000 * t.seconds;
    t.left = null;
    t.announced = false;
  } else if (action === 'Pause') t.left = remaining(t);
  else if (action === 'Resume') {
    t.deadline = Date.now() + t.left;
    t.left = null;
  } else {
    const ms = Math.max(0, remaining(t) + Number(action) * 1000);
    if (t.left === null) t.deadline = Date.now() + ms;
    else t.left = ms;
    if (ms) t.announced = false;
  }
  update(s, false);
  toolsBar(s);
  tick();
}
function startRest(s, r, x) {
  if (x.restSec && live(s)) {
    enableSound();
    s.rest = {
      seconds: x.restSec,
      id: r.id,
      deadline: Date.now() + x.restSec * 1000,
      left: null,
      announced: false,
    };
  }
}
A.toolbar = (s) => {
  if (!s.rest)
    return (
      '<div class="tools frost">' +
      link(icon('down') + 'Today', 'today') +
      btn(icon('plus') + 'Exercise', () => add(s), 'primary') +
      btn(icon('list') + 'Details', () => readiness(s)) +
      '</div>'
    );
  const t = s.rest,
    waiting = t.left !== null;
  return (
    '<div class="rest"><div class="between"><span>' +
    icon('timer') +
    (waiting ? ' Paused' : ' Rest') +
    '</span><b data-rest></b>' +
    ib('History', 'Restart', () => timerAction(s, 'Restart')) +
    '</div><progress data-rest-meter aria-label="Rest remaining" max="' +
    t.seconds * 1000 +
    '" value="' +
    remaining(t) +
    '"></progress><div class="tools">' +
    btn('−15', () => timerAction(s, '-15'), '', '-15') +
    btn('+15', () => timerAction(s, '+15')) +
    btn(icon(waiting ? 'play' : 'pause') + (waiting ? 'Resume' : 'Pause'), () =>
      timerAction(s, waiting ? 'Resume' : 'Pause'),
    ) +
    btn('Skip', () => timerAction(s, 'Skip')) +
    '</div></div>'
  );
};
function timer(s, r, action) {
  const t = s.timer,
    n = Date.now();
  if (!t) s.timer = { id: r.id, since: n, ms: 0 };
  else if (action === 'Pause') {
    t.ms = counted(t, n);
    t.since = null;
  } else if (action === 'Resume') t.since = n;
  else if (action === 'Finish timer') {
    const seconds = Math.floor(counted(t, n) / 1000);
    assert(seconds >= 1 && seconds <= 604800, 'Record at least one second, up to seven days.');
    r.sec = seconds;
    s.timer = null;
    toast('Time entered. Check the set to count it.');
  } else s.timer = null;
  update(s);
}
function pause(s) {
  if (s.pausedAt) {
    s.pausedMs += Math.max(0, Date.now() - s.pausedAt);
    s.pausedAt = null;
  } else {
    s.pausedAt = Date.now();
    if (s.timer?.since) {
      s.timer.ms = counted(s.timer);
      s.timer.since = null;
    }
  }
  update(s);
}
function detach(s, r) {
  r.done = false;
  r.completedAt = null;
  if (s.rest?.id === r.id) s.rest = null;
}
function removeTimers(s, x) {
  if (x.sets.some((r) => r.id === s.rest?.id)) s.rest = null;
  if (x.sets.some((r) => r.id === s.timer?.id)) s.timer = null;
}
function liveStatus(s) {
  const rows = allRows(s),
    count = rows.filter((r) => r.done).length,
    ex = s.exercises.filter((x) => x.sets.length && x.sets.every((r) => r.done)).length;
  return (
    '<div class="sessionStats">' +
    [
      ['gym', ex + ' / ' + s.exercises.length, 'Exercises'],
      ['layers', count + ' / ' + rows.length, 'Sets'],
      ['volume', number(stats([s]).volume), 'kg·reps'],
    ]
      .map(([n, v, k]) => '<div>' + icon(n) + '<span><b>' + v + '</b>' + sub(k) + '</span></div>')
      .join('') +
    '</div><progress aria-label="Checked sets" value="' +
    count +
    '" max="' +
    Math.max(rows.length, 1) +
    '"></progress>'
  );
}
function toggle(s, x, r, el, name) {
  if (r.done) detach(s, r);
  else {
    assert(!s.pausedAt, 'Resume the workout first.');
    assert(s.timer?.id !== r.id, 'Finish the timer first.');
    const msg = invalid(x, r);
    assert(!msg, msg);
    r.done = true;
    r.skipped = '';
    r.completedAt = Date.now();
    startRest(s, r, x);
  }
  update(s, false);
  const set = el.closest('.set');
  set.classList.toggle('done', r.done);
  set.querySelectorAll('input').forEach((input) => (input.readOnly = r.done));
  el.classList.toggle('checked', r.done);
  el.setAttribute('aria-label', (r.done ? 'Undo ' : 'Complete ') + name);
  const timerButton = set.nextElementSibling;
  if (timerButton?.matches('.interval')) timerButton.hidden = r.done;
  $('#sessionStats').innerHTML = liveStatus(s);
  if (live(s)) {
    toolsBar(s);
    tick();
  }
  toast(r.done ? 'Set completed' : 'Set unchecked');
}
function setOptions(s, x, r, i) {
  sheet(
    'Set ' + (i + 1),
    () =>
      form(
        select('Type', 'type', types, r.type) +
          (strength(x) ? num('Reps in reserve (optional)', 'rir', r.rir, 0, 10) : '') +
          (x.perSide
            ? num(
                'Right ' + (timed(x) ? 'seconds' : 'reps') + ' · blank matches left',
                'right',
                r.right,
                1,
                timed(x) ? 604800 : 100000,
                timed(x) ? 'any' : 1,
              )
            : '') +
          (x.modality === 'cardio'
            ? grid(
                num(
                  'Distance · km',
                  'km',
                  r.distance === null ? '' : r.distance / 1000,
                  0,
                  10000,
                  'any',
                ),
                num('Incline · %', 'incline', r.incline, -100, 100, 'any'),
                num('Speed · km/h', 'speed', r.speed, 0, 1000, 'any'),
                num('Resistance', 'resistance', r.resistance, 0, 100000, 'any'),
              )
            : '') +
          area('Set notes', 'notes', r.notes) +
          field('Skip reason · blank to include', 'skip', r.skipped),
        'Save set details',
        (v) => {
          for (const k of ['rir', 'right', 'incline', 'speed', 'resistance']) r[k] = v[k] ? +v[k] : null;
          r.distance = v.km ? +v.km * 1000 : null;
          r.type = v.type;
          r.notes = v.notes;
          r.skipped = v.skip.trim();
          if (r.skipped) {
            detach(s, r);
            if (s.timer?.id === r.id) s.timer = null;
          }
          close();
          update(s);
        },
      ) +
      btn(
        'Remove set',
        () =>
          confirmAction(
            'Remove set?',
            'This removes its values from this session.',
            () => {
              detach(s, r);
              if (r.id === s.timer?.id) s.timer = null;
              x.sets.splice(i, 1);
              update(s);
            },
            'Remove',
          ),
        'danger wide',
      ),
  );
}
export function actual(x, r) {
  const value = timed(x) ? clock(r.sec) : r.reps + ' reps';
  return (
    (weighted(x) ? number(r.kg) + ' kg × ' : '') +
    value +
    (x.perSide
      ? r.right !== null
        ? ' left / ' + (timed(x) ? clock(r.right) : r.right) + ' right'
        : ' / side'
      : '')
  );
}
export function extra(r) {
  return [
    r.type !== 'working' ? r.type : '',
    r.rir !== null ? 'RIR ' + r.rir : '',
    r.distance !== null ? number(r.distance / 1000, 4) + ' km' : '',
    r.speed !== null ? r.speed + ' km/h' : '',
    r.incline !== null ? r.incline + '%' : '',
    r.resistance !== null ? 'Level ' + r.resistance : '',
    r.notes,
  ]
    .filter(Boolean)
    .join(' · ');
}
function setLine(s, x, r, i, prior) {
  const prev = previous(prior, x, r),
    kg = weighted(x),
    unit = x.modality === 'cardio' ? 'min' : timed(x) ? 'sec' : 'reps';
  const name = x.name + ' set ' + (i + 1);
  const options = () => setOptions(s, x, r, i);
  function input(k, scale = 1) {
    const [min, max, int] = bounds[k];
    const val = r[k] === null ? '' : scale === 1 ? r[k] : Number((r[k] / scale).toFixed(5));
    return `<input aria-label="${esc(name + ' ' + (k === 'kg' ? 'kg' : unit))}" type="number" inputmode="${int ? 'numeric' : 'decimal'}" min="${min / scale}" max="${max / scale}" step="${int ? 1 : 'any'}" value="${val}" placeholder="–" ${r.done || s.timer?.id === r.id ? 'readonly' : ''} ${bind(
      (el) => {
        const n = el.value === '' ? null : +el.value * scale;
        r[k] = fits(n, bounds[k]) ? n : null;
        el.setAttribute('aria-invalid', String(n !== null && r[k] === null));
        el.setCustomValidity(n !== null && r[k] === null ? 'Check this value.' : '');
        update(s, false);
      },
      'input',
    )} ${bind((el) => {
      if (!el.validity.valid) {
        toast('Check the ' + k + ' value. Invalid entry cleared.');
        el.value = '';
        el.setCustomValidity('');
      }
    }, 'change')}>`;
  }
  if (r.skipped)
    return btn('Set ' + (i + 1) + ' skipped · ' + esc(r.skipped) + ' · Edit', options, 'soft wide');
  const copy = () => {
    assert(!r.done && s.timer?.id !== r.id, 'Uncheck or stop timing before copying.');
    for (const k of ['kg', 'reps', 'sec', 'right']) r[k] = prev.r[k];
    update(s);
  };
  const c = prev
    ? btn(
        (kg ? number(prev.r.kg) + '×' + prev.r.reps : timed(x) ? clock(prev.r.sec) : prev.r.reps) +
          (x.perSide && prev.r.right !== null ? '/' + prev.r.right : '') +
          sub(fmt(prev.date)),
        copy,
        'prev',
        'Copy ' + actual(x, prev.r) + ' from ' + prev.date,
      )
    : '<span class="muted">—</span>';
  const t = s.timer?.id === r.id ? s.timer : null;
  return (
    '<div class="set ' +
    (kg ? '' : 'short') +
    (r.done ? ' done' : '') +
    '">' +
    btn(
      r.type === 'working' ? i + 1 : esc(r.type === 'warm-up' ? 'W' : r.type === 'drop' ? 'D' : 'F'),
      options,
      'setIndex',
      name + ' options',
    ) +
    c +
    (kg ? input('kg') : '') +
    input(timed(x) ? 'sec' : 'reps', unit === 'min' ? 60 : 1) +
    btn(
      icon('check'),
      (el) => toggle(s, x, r, el, name),
      'check ' + (r.done ? 'checked' : ''),
      (r.done ? 'Undo ' : 'Complete ') + name,
    ) +
    '</div>' +
    (timed(x) && live(s)
      ? t
        ? '<div class="between"><b data-counted></b>' +
          btn(t.since ? 'Pause' : 'Resume', () => {
            assert(!s.pausedAt, 'Resume workout first.');
            timer(s, r, t.since ? 'Pause' : 'Resume');
          }) +
          btn('Finish timer', () => timer(s, r, 'Finish timer'), 'primary') +
          ib('close', 'Cancel timer', () => timer(s, r, 'Cancel')) +
          '</div>'
        : '<div class="interval" ' +
          (r.done ? 'hidden' : '') +
          '>' +
          btn(
            icon('timer') + 'Start timer',
            () => {
              assert(!s.timer && !s.pausedAt, 'Resume workout or finish the other timer first.');
              timer(s, r, 'Start');
            },
            'outline wide',
          ) +
          '</div>'
      : '') +
    (extra(r) || r.right !== null
      ? sub([extra(r), r.right !== null ? 'Right ' + r.right : ''].filter(Boolean).join(' · '))
      : '') +
    (x.perSide || x.modality === 'cardio'
      ? btn(
          (x.perSide ? 'Right side' : 'Distance & intensity') + ' · Set ' + (i + 1) + icon('next'),
          options,
          'small',
        )
      : '')
  );
}
function add(s, index = null) {
  const x = index === null ? null : s.exercises[index];
  pickExercise(
    (e) =>
      itemForm(
        e,
        (y) => {
          const fresh = block(y, e, config().hand);
          if (x) {
            removeTimers(s, x);
            s.exercises[index] = fresh;
          } else s.exercises.push(fresh);
          update(s);
          if (!x) document.querySelectorAll('.log')[s.exercises.length - 1]?.scrollIntoView();
        },
        x ? { ...x, notes: '', targetLoadKg: null } : null,
        s.snapshot,
      ),
    x,
  );
}
function movementOptions(s, x, i) {
  const move = (n) => {
    reorder(s.exercises, i, n);
    close();
    update(s);
  };
  sheet(
    x.name,
    () =>
      link('History & records', 'exercise/' + x.exerciseId, 'outline wide') +
      form(
        num('Rest seconds · 0 disables', 'rest', x.restSec || 0, 0, 86400, 1, 'required') +
          (strength(x)
            ? select(
                'Form',
                'form',
                [
                  ['unknown', 'Not checked'],
                  ['good', 'Good throughout'],
                  ['poor', 'Needs work'],
                ],
                x.form,
              )
            : '') +
          (weighted(x) && x.equipment === 'Dumbbells' && !x.sets.some((r) => r.kg !== null)
            ? select('Load convention', 'load', ['total', 'per hand'], x.load)
            : '') +
          area('Exercise notes', 'comment', x.comment),
        'Update movement',
        (v) => {
          x.restSec = +v.rest;
          x.form = v.form || 'unknown';
          x.comment = v.comment;
          if (v.load) x.load = v.load;
          if (!x.restSec && x.sets.some((r) => r.id === s.rest?.id)) s.rest = null;
          close();
          update(s);
        },
      ) +
      actions(
        i ? btn('Move up', () => move(-1)) : '',
        i < s.exercises.length - 1 ? btn('Move down', () => move(1)) : '',
      ) +
      actions(
        btn(
          'Replace',
          () =>
            confirmAction(
              'Replace exercise?',
              'The replacement starts with blank sets. The original target stays in the plan snapshot.',
              () => add(s, i),
              'Choose exercise',
            ),
          'outline',
        ),
        btn(
          'Remove',
          () =>
            confirmAction(
              'Remove exercise?',
              'Remove its sets from this session only.',
              () => {
                removeTimers(s, x);
                s.exercises.splice(i, 1);
                update(s);
              },
              'Remove',
            ),
          'danger',
        ),
      ),
  );
}
function suggest(s, x, last) {
  const message = guidance(s, x, last);
  sheet(
    'Progression',
    () =>
      '<p>' +
      esc(message) +
      '</p>' +
      sub(
        'Based on comparable working sets, form, recovery and reps in reserve. No automatic increases.',
      ) +
      (weighted(x) && !s.pain
        ? form(
            num(
              'Load for blank sets · kg ' + x.load,
              'kg',
              '',
              x.allowZero ? 0 : 0.001,
              100000,
              'any',
              'required',
            ),
            'Confirm load',
            (v) => {
              const rows = x.sets.filter(
                (r) => !r.done && !r.skipped && r.kg === null && r.type === 'working',
              );
              assert(rows.length, 'There are no blank working loads.');
              rows.forEach((r) => (r.kg = +v.kg));
              close();
              update(s);
            },
          )
        : '') +
      btn(
        'Dismiss guidance',
        () => {
          x.dismissed = true;
          close();
          update(s);
        },
        'wide',
      ),
  );
}
function movement(s, x, i, prior) {
  const perf = performances(prior, x),
    rec = records(perf),
    options = () => movementOptions(s, x, i);
  const kg = weighted(x),
    info = guidance(s, x, perf[0]);
  return (
    '<section class="card log"><div class="row logTitle">' +
    movementGlyph(x) +
    '<div class="grow"><h2>' +
    esc(x.name) +
    '</h2>' +
    sub(x.sourceMuscles) +
    '</div>' +
    ib('More', x.name + ' menu', options) +
    '</div>' +
    '<div class="tag">' +
    icon('aim') +
    '<span>Target · ' +
    esc(prescription(x).split(' · Rest ')[0]) +
    '</span></div>' +
    (kg && (x.load === 'per hand' || x.allowZero)
      ? sub(
          (x.load === 'per hand' ? 'kg per hand' : 'Total load') +
            (x.allowZero ? ' · 0 for unloaded' : ''),
        )
      : '') +
    (x.perSide
      ? '<p class="small">Per side · enter the left value. Right matches unless edited.</p>'
      : '') +
    '<div class="set set-label ' +
    (kg ? '' : 'short') +
    '"><span>Set</span><span>Previous</span>' +
    (kg ? '<span>kg</span>' : '') +
    '<span>' +
    (timed(x) ? (x.modality === 'cardio' ? 'Min' : 'Sec') : 'Reps') +
    '</span><span>Done</span></div>' +
    x.sets.map((r, j) => setLine(s, x, r, j, prior)).join('') +
    actions(
      btn(
        icon('plus') + 'Add set',
        () => {
          assert(x.sets.length < 500, 'Set limit for this card. Add another movement.');
          x.sets.push(row());
          update(s);
        },
        'outline',
      ),
      btn(icon('timer') + (x.restSec ? clock(x.restSec) : 'Rest off'), options, 'outline'),
    ) +
    details(
      'Technique, form & progression',
      sub(x.notes) +
        '<p>' +
        esc(lib(x.exerciseId).instructions) +
        '</p>' +
        (perf.length
          ? link(
              (kg ? 'Best ' + number(rec.best) + ' kg · ' : '') + 'History' + icon('next'),
              'exercise/' + x.exerciseId,
              'small',
            )
          : '') +
        (x.comment ? '<p>' + esc(x.comment) + '</p>' : '') +
        (strength(x)
          ? select(
              'Form',
              'form',
              [
                ['unknown', 'Not checked'],
                ['good', 'Good throughout'],
                ['poor', 'Needs work'],
              ],
              x.form,
              bind((el) => {
                x.form = el.value;
                update(s);
              }, 'change'),
            )
          : '') +
        (live(s) && !x.dismissed
          ? btn(esc(info) + icon('next'), () => suggest(s, x, perf[0]), 'small left wide soft')
          : '') +
        '',
    ) +
    '</section>'
  );
}
export function totals(s) {
  const a = stats([s]);
  return metric([
    ['Working sets / plan', a.sets + ' / ' + workCount(s.snapshot)],
    ['Strength reps', number(a.reps)],
    ['External kg·reps', number(a.volume)],
    ['Cardio min', number(a.cardio)],
  ]);
}
function finish(s) {
  assert(!s.timer, 'Finish the movement timer before saving.');
  const done = complete(s),
    rows = allRows(s);
  assert(
    rows.some((r) => r.done),
    'Check at least one set, or discard this workout.',
  );
  const prs = s.exercises.flatMap((x) =>
    records(performances([s, ...logs().filter((l) => l.id !== s.id)].sort(byDate).reverse(), x))
      .timeline.filter((t) => t.id === s.id && t.label === 'PR')
      .map((t) => x.name + ' · ' + t.tags.join(' · ')),
  );
  const last = logs().find((v) => v.id !== s.id && byDate(v, s) < 0 && v.title === s.title);
  const count = s.exercises.filter((x) => x.sets.length && x.sets.every((r) => r.done)).length;
  const comparison = last ? line('Working sets on ' + fmt(last.date, 'year'), stats([last]).sets) : '';
  sheet(
    done ? 'Finish workout' : 'Partial workout',
    () =>
      '<div class="finishIntro">' +
      badge(done ? 'check' : 'layers') +
      '<h3>' +
      esc(s.title) +
      '</h3>' +
      sub(clock(elapsed(s), true) + ' · ' + fmt(s.date, 'year')) +
      '<p>' +
      count +
      ' / ' +
      s.exercises.length +
      ' exercises complete</p></div>' +
      (!done
        ? notice('Some work is incomplete. Only checked sets count. Cancel to keep logging.')
        : '') +
      totals(s) +
      comparison +
      section('Logged sets') +
      s.exercises
        .map((x) => line(x.name, x.sets.filter((r) => r.done).length + ' / ' + x.sets.length))
        .join('') +
      (prs.length ? section('New records') + prs.map(sub).join('') : '') +
      form(
        field('Actual workout date', 'date', s.date, 'date', 'required') +
          select('Difficulty', 'difficulty', ['', 'Easy', 'Moderate', 'Hard'], s.difficulty) +
          select('Soreness', 'soreness', ['', 'Low', 'Moderate', 'High'], s.soreness) +
          area('Notes', 'notes', s.notes) +
          (!done ? check('Mark unchecked sets skipped', 'skip') : ''),
        live(s) ? (done ? 'Save workout' : 'Save partial workout') : 'Confirm history changes',
        async (v) => {
          assert(validDate(v.date), 'Check the date.');
          if ((live(s) && s !== draft()) || (!live(s) && s !== editing)) return;
          if (A.saving) return;
          const saved = clone(s);
          saved.duration = elapsed(s);
          saved.endedAt = s.endedAt || Math.max(s.startedAt, Date.now());
          Object.assign(saved, {
            pausedAt: null,
            rest: null,
            timer: null,
            date: v.date,
            notes: v.notes,
            soreness: v.soreness,
            difficulty: v.difficulty,
            status: done ? 'completed' : 'partial',
          });
          if (v.skip)
            allRows(saved).forEach((r) => {
              if (!r.done && !r.skipped) r.skipped = 'Skipped at finish';
            });
          close();
          editing = null;
          A.saving = true;
          db().sessions = db().sessions.map((y) => (y.id === s.id ? saved : y));
          const ok = await persist(saved);
          A.saving = false;
          if (ok) {
            A.justSaved = done ? saved.id : null;
            go('session/' + saved.id);
            toast('Workout saved');
          }
        },
      ),
  );
}
function logger(id) {
  const old = id && logs().find((s) => s.id === id);
  if (id && !old) return;
  if (old && editing?.id !== id) editing = clone(old);
  const s = old ? editing : draft();
  if (!s)
    return (
      title('Workout') + notice('No active workout.') + link('Go to Today', 'today', 'primary wide')
    );
  const rows = allRows(s),
    prior = logs().filter((v) => v.id !== s.id && byDate(v, s) < 0);
  const menu = () =>
    sheet(
      'Session options',
      () =>
        btn('Readiness & details', () => readiness(s), 'wide outline') +
        (live(s)
          ? btn(
              s.pausedAt ? 'Resume workout' : 'Pause workout',
              () => {
                close();
                pause(s);
              },
              'wide',
            ) +
            btn(
              'Discard workout',
              () =>
                confirmAction(
                  'Discard workout?',
                  'All entries in this draft will be removed.',
                  () => {
                    db().sessions = db().sessions.filter((y) => y.id !== s.id);
                    return commit('Draft discarded', 'today');
                  },
                  'Discard',
                ),
              'danger wide',
            )
          : btn(
              'Cancel changes',
              () => {
                editing = null;
                go('session/' + id);
              },
              'wide',
            )),
    );
  return (
    '<header class="live"><div class="between">' +
    (old
      ? ib('back', 'Cancel changes', () => {
          editing = null;
          go('session/' + id);
        })
      : link(icon('down'), 'today', 'ico ambient', 'Minimize workout')) +
    '<div class="grow"><h1>' +
    (old ? 'Edit workout' : 'Active workout') +
    '</h1><div class="elapsed" ' +
    (old ? '' : 'data-elapsed') +
    '>' +
    clock(elapsed(s), true) +
    '</div></div>' +
    (old
      ? ''
      : ib(s.pausedAt ? 'play' : 'pause', s.pausedAt ? 'Resume workout' : 'Pause workout', () =>
          pause(s),
        )) +
    btn(old ? 'Save' : 'Finish', () => finish(s), 'primary finish') +
    '</div></header><div class="between workoutName"><div><h2>' +
    esc(s.title) +
    '</h2>' +
    sub(fmt(s.date, 'year') + (s.pausedAt ? ' · Paused' : '')) +
    '</div>' +
    ib('More', 'Session options', menu) +
    '</div>' +
    '<div id="sessionStats">' +
    liveStatus(s) +
    '</div>' +
    btn(icon('pulse') + 'Readiness & notes' + icon('next'), () => readiness(s), 'small') +
    (s.pain
      ? notice('Stop for pain, dizziness or unusual breathlessness and seek medical advice.')
      : '') +
    sub('Tap a set number for RIR, type or notes.') +
    s.exercises.map((x, i) => movement(s, x, i, prior)).join('') +
    btn(icon('plus') + 'Add exercise', () => add(s), 'primary wide') +
    area(
      'Session notes',
      'notes',
      s.notes,
      bind((el) => {
        s.notes = el.value;
        update(s, false);
      }, 'input'),
    ) +
    (old
      ? btn(
          'Cancel changes',
          () => {
            editing = null;
            go('session/' + id);
          },
          'wide',
        )
      : '')
  );
}
Object.assign(A.renderers, { active: () => logger(), revise: (id) => logger(id) });
