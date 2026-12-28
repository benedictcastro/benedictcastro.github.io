import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as c from '../js/core.js';
import * as io from '../js/storage.js';
const seed = JSON.parse(readFileSync(new URL('../data/initial-workout-plan.json', import.meta.url)));
const fresh = () => c.seedData(structuredClone(seed));
const db = fresh(),
  p = db.programs[0],
  days = p.days,
  day = days[0];
function logged() {
  const s = c.session(day, db, day.date, true, p.id);
  const x = s.exercises[0],
    r = x.sets[0];
  Object.assign(r, { kg: 20, reps: 15, rir: 5, done: true, completedAt: Date.now() });
  x.form = 'good';
  s.readiness = 'ready';
  return { s, x, r };
}
test('SEED-01–04 exact counts, progression and null actuals', () => {
  assert.deepEqual(
    days.reduce((n, d) => ({ ...n, [d.type]: 1 + (n[d.type] || 0) }), {}),
    { lifting: 46, cardio: 14, rest: 24 },
  );
  assert.equal(new Set(days.map((d) => d.date)).size, 84);
  assert.equal(c.sum(days, c.cardio), 1120);
  assert.equal(days.flatMap((d) => d.exercises).length, 431);
  assert.equal(db.exercises.length, 37);
  assert.equal(days[7].title, 'Posterior Foundation');
  assert.equal(days.slice(14, 21).filter((d) => d.type === 'lifting').length, 4);
  assert.equal(days[43].exercises.at(-1).rawTargetText, '15 min');
  assert.equal(days[56].exercises[0].setCount, 3);
  assert.ok(days.flatMap((d) => d.exercises).every((x) => x.targetLoadKg === null));
  assert.deepEqual(db.sessions, []);
  assert.deepEqual(db.measurements, []);
  io.validate(io.envelope(db));
});
test('CAL-01/02 Manila and calendar dates across DST, copies and locks', () => {
  assert.equal(c.today('Asia/Manila', Date.parse('2027-01-03T16:05Z')), day.date);
  assert.equal(c.shift('2027-03-13', 2), '2027-03-15');
  assert.equal(c.diff('2027-03-15', '2027-03-13'), 2);
  assert.equal(c.validDate('2027-02-29'), false);
  const shifted = c.moveStart(p, '2027-01-18', () => false);
  shifted.days.forEach((d, i) => {
    assert.equal(c.diff(d.date, d.originalDate), 14);
    assert.equal(d.id, days[i].id);
  });
  assert.equal(c.moveStart(p, '2027-01-18', (d) => d === day).days[0], day);
  const copy = c.copyDay(day, '2027-05-01');
  assert.notEqual(copy.id, day.id);
  assert.notEqual(copy.exercises[0].id, day.exercises[0].id);
});
test('LOG-01 validation and independent prescription snapshot', () => {
  const { s, x, r } = logged();
  x.targetRepMin = 9;
  assert.equal(s.snapshot.exercises[0].targetRepMin, 12);
  for (const k of [
    { kg: null },
    { reps: 0 },
    { reps: 1.5 },
    { kg: -1 },
    { rir: 11 },
    { rir: 1.5 },
    { kg: Infinity },
  ])
    assert.ok(c.invalid(x, { ...r, ...k }));
  assert.equal(c.invalid(x, { ...r, kg: 0 }), '');
  assert.ok(c.invalid({ ...x, allowZero: false }, { ...r, kg: 0 }));
  assert.equal(c.invalid(x, { ...r, reps: 4 }), '');
  assert.equal(c.complete(s), false);
});
test('LOG-02 timer arithmetic and pauses', () => {
  assert.equal(c.remaining({ deadline: 1000 }, 1500), 0);
  assert.equal(c.remaining({ deadline: 2000, left: 75 }, 5000), 75);
  assert.equal(c.counted({ ms: 300, since: 400 }, 1000), 900);
  assert.equal(c.elapsed({ startedAt: 5000, pausedMs: 3000, pausedAt: 13000 }, 17000), 5);
});
test('LOG-04 previous comparable ordinal, no mixing variants or warm-ups', () => {
  const { s, x } = logged(),
    other = logged().x;
  assert.equal(c.previous([s], other, other.sets[0]).r.kg, 20);
  for (const d of [{ equipment: 'Different' }, { load: 'per hand' }, { exerciseId: 'another' }])
    assert.equal(c.previous([s], { ...other, ...d }, other.sets[0]), undefined);
  x.sets[0].type = 'warm-up';
  assert.equal(c.previous([s], other, other.sets[0]), undefined);
});
test('PROG-01/02 requires recovery, RIR, form, full sets and no pain', () => {
  const { s, x, r } = logged();
  const advice = () => c.guidance(s, x, { s, x });
  assert.match(advice(), /smallest/);
  r.rir = null;
  assert.match(advice(), /Insufficient/);
  r.rir = 4;
  assert.match(advice(), /Hold/);
  r.rir = 5;
  r.reps = 12;
  assert.match(advice(), /Maintain/);
  r.reps = 10;
  assert.match(advice(), /Hold/);
  r.reps = 15;
  x.form = 'poor';
  assert.match(advice(), /Hold/);
  x.form = 'good';
  s.pain = true;
  assert.match(advice(), /Stop/);
  s.pain = false;
  s.sleep = 'Poor';
  assert.match(advice(), /Hold/);
});
test('STAT-01/02 actuals and records exclude skipped, unchecked and warm-ups', () => {
  const { s, x, r } = logged();
  r.reps = 10;
  x.sets.push(
    { ...r, id: c.uid(), reps: 12 },
    { ...r, id: c.uid(), type: 'warm-up', kg: 80 },
    { ...r, id: c.uid(), done: false, kg: 100 },
  );
  Object.assign(s.exercises.at(-1).sets[0], { done: true, sec: 300 });
  const a = c.stats([s]);
  assert.deepEqual([a.volume, a.sets, a.cardio], [440, 2, 5]);
  const rec = c.records(c.performances([s], x));
  assert.equal(rec.best, 20);
  assert.equal(rec.sessionBest, 440);
  assert.equal(rec.top, 240);
  assert.equal(rec.timeline[0].label, 'Baseline');
  assert.equal(c.records([]).timeline.length, 0);
  s.status = 'completed';
  assert.deepEqual(c.adherence(days, [s, s, { ...s, dayId: null }]), {
    target: 60,
    done: 1,
    partial: 0,
    skipped: 0,
  });
  assert.equal(c.adherence(days, []).done, 0);
});
test('BACK-01 export/restore and schema 1 migration', () => {
  const db = fresh(),
    { s } = logged();
  db.sessions.push(s);
  const file = JSON.parse(JSON.stringify(io.envelope(db)));
  assert.deepEqual(io.validate(file), db);
  delete file.stores.measurements;
  delete file.stores.meta.reminder;
  file.schemaVersion = 1;
  assert.deepEqual(io.validate(file), db);
  assert.match(
    io.csv([['=NOW()', ' @evil', '+1', '-1', 5.25, 'a"b']]),
    /^"'=NOW\(\)","' @evil","'\+1","'-1","5.25","a""b"/,
  );
});
test('BACK-02 reject invalid versions, dates, duplicate IDs, types and broken references', () => {
  const data = fresh(),
    { s } = logged();
  data.sessions.push(s);
  for (const change of [
    (f) => f.schemaVersion++,
    (f) => f.stores.sessions.push(s),
    (f) => (f.stores.sessions[0].status = 'invalid'),
    (f) => (f.stores.sessions[0].date = '2027-02-31'),
    (f) => (f.stores.programs[0].days[0].exercises[0].exerciseId = 'gone'),
    (f) => (f.stores.sessions[0].exercises[0].sets[0].reps = -1),
    (f) => (f.stores.sessions[0].dayId = 'missing'),
  ]) {
    const f = io.envelope(structuredClone(data));
    change(f);
    assert.throws(() => io.validate(f));
  }
});

test('Adaptive Glass text, graphics, gradient stops and glass contrast', () => {
  const css = readFileSync(new URL('../tokens.css', import.meta.url), 'utf8');
  const [light, dark] = css.split(':root.dark');
  const vars = (text) =>
    Object.fromEntries([...text.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2]]));
  function rgb(hex) {
    const raw = hex.slice(1);
    return (raw.length === 3 ? [...raw].map((x) => x + x) : raw.match(/../g)).map((v) =>
      parseInt(v, 16),
    );
  }
  const luminance = (hex) =>
    hex
      .map((v) => v / 255)
      .map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4))
      .reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0.05);
  const issues = [];
  for (const [name, t] of [
    ['light', vars(light)],
    ['dark', { ...vars(light), ...vars(dark) }],
  ]) {
    function check(fg, bg, min = 4.5) {
      const l1 = luminance(rgb(t[fg])),
        l2 = luminance(bg);
      const ratio = Math.max(l1 / l2, l2 / l1);
      if (!(ratio >= min)) issues.push(name + ' ' + fg + ' on ' + bg + ' ' + ratio.toFixed(2));
    }
    const stops = (key) => t[key].match(/#[0-9a-f]+/gi).map(rgb);
    for (const s of ['surface', 'elevated', 'secondary', 'canvas', 'ambient']) {
      for (const bg of stops(s)) {
        for (const fg of [
          'ink',
          'subtle',
          'muted',
          'interactive',
          'brand',
          'warning',
          'error',
          'success',
          'info',
        ])
          check(fg, bg);
        for (const fg of ['focus', 'border', 'graph', 'graph2', 'gold']) check(fg, bg, 3);
      }
    }
    for (const [key, fg] of [
      ['indicator', 'indicator-ink'],
      ['button', 'on-button'],
      ['hero', 'hero-ink'],
      ['hero', 'hero-light'],
      ['tile', 'brand'],
    ]) {
      for (const bg of stops(key)) check(fg, bg);
    }
    for (const key of ['glass', 'glass-high', 'glass-ambient']) {
      const [r, g, b, a] = t[key].match(/[\d.]+/g).map(Number);
      for (const under of [0, 255]) {
        const bg = [r, g, b].map((v) => v * a + under * (1 - a));
        for (const fg of key === 'glass-ambient' ? ['ink'] : ['ink', 'subtle', 'interactive', 'muted'])
          check(fg, bg);
      }
    }
    for (const fg of ['graph', 'graph2', 'gold']) check(fg, rgb(t.track), 3);
  }
  assert.deepEqual(issues, []);
});
