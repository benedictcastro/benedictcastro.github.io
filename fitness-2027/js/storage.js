import {
  version,
  schema,
  uid,
  clone,
  validDate,
  modes,
  types,
  metrics,
  timed,
  weighted,
  invalid,
  bounds,
  fits,
  cardio,
  seedData,
  complete,
} from './core.js';
const format = 'personal-fitness-2027-backup';
const tables = ['programs', 'exercises', 'sessions', 'routines', 'measurements'];
export const envelope = (data) => ({
  format,
  schemaVersion: schema,
  appVersion: version,
  exportedAt: Date.now(),
  stores: data,
});
export function migrate(file) {
  if (file?.format !== format) throw Error('Choose a full Personal Fitness JSON backup.');
  if (file.schemaVersion === 1) {
    file.stores.meta.reminder ??= null;
    file.stores.measurements ??= [];
    file.schemaVersion = 2;
  }
  if (file.schemaVersion !== schema) throw Error('Unsupported backup version.');
  return file;
}
export function validate(file) {
  let section = 'header';
  function check(b) {
    if (!b) throw Error('Invalid ' + section + '. No replacement made.');
  }
  const str = (s, required = false) =>
    check(typeof s === 'string' && s.length <= 30000 && (!required || s.trim()));
  const flag = (b) => check(typeof b === 'boolean');
  const time = (n, optional = false) =>
    check((optional && n === null) || fits(n, [0, 8640000000000000, true]));
  const num = (n, b, optional = false) => check((optional && n === null) || fits(n, b));
  const id = (i) => check(typeof i === 'string' && /^[a-z0-9_-]{1,128}$/i.test(i));
  const date = (d) => check(validDate(d));
  const list = (a, max = 100000) => {
    check(Array.isArray(a) && a.length <= max);
    const seen = new Set();
    for (const x of a) {
      id(x.id);
      check(!seen.has(x.id));
      seen.add(x.id);
    }
    return seen;
  };
  const data = migrate(file).stores;
  time(file.exportedAt);
  str(file.appVersion, true);
  for (const t of tables) list(data[t]);
  const { settings: c, meta: m } = data;
  section = 'settings';
  str(m.fingerprint, true);
  str(m.seedVersion, true);
  time(m.lastBackupAt, true);
  time(m.reminder, true);
  str(c.profile);
  str(c.zone, true);
  new Intl.DateTimeFormat('en', { timeZone: c.zone });
  flag(c.hand);
  flag(c.motion);
  if (c.opaque !== undefined) flag(c.opaque);
  flag(c.sound);
  num(c.rest, [0, 86400, true]);
  check(['system', 'light', 'dark'].includes(c.theme) && ['short', 'long'].includes(c.dateStyle));
  check(data.programs.some((p) => p.id === c.active && !p.archived));
  section = 'exercise library';
  const lib = new Map();
  for (const e of data.exercises) {
    for (const k of ['name', 'primary', 'equipment', 'sourceMuscles']) str(e[k], true);
    str(e.aliases);
    str(e.secondary);
    str(e.instructions);
    flag(e.archived);
    flag(e.allowZero);
    check(modes.includes(e.modality));
    lib.set(e.id, e);
  }
  const rir = (a, b) => {
    num(a, bounds.rir, true);
    num(b, bounds.rir, true);
    check((a === null) === (b === null) && a <= b);
  };
  function item(x) {
    check(lib.get(x.exerciseId)?.modality === x.modality && modes.includes(x.modality));
    str(x.name, true);
    str(x.sourceMuscles, true);
    str(x.rawTargetText, true);
    if (x.notes !== null) str(x.notes);
    num(x.setCount, [1, 500, true]);
    num(x.restSec, [0, 86400, true], true);
    num(x.targetLoadKg, bounds.kg, true);
    flag(x.perSide);
    rir(x.targetRirMin, x.targetRirMax);
    for (const [a, b, t] of [
      [x.targetDurationMinSec, x.targetDurationMaxSec, true],
      [x.targetRepMin, x.targetRepMax, false],
    ]) {
      if (timed(x) === t) {
        num(a, t ? bounds.sec : bounds.reps);
        num(b, t ? bounds.sec : bounds.reps);
        check(a <= b);
      } else check(a === null && b === null);
    }
    num(x.plannedCardioMinutes, [0, 5040000]);
    check(x.modality === 'cardio' || x.plannedCardioMinutes === 0);
  }
  function day(d) {
    id(d.id);
    date(d.date);
    date(d.originalDate);
    str(d.title, true);
    str(d.phase, true);
    str(d.skipped);
    if (d.notes !== null) str(d.notes);
    check(['lifting', 'cardio', 'rest'].includes(d.type));
    rir(d.rirMin, d.rirMax);
    list(d.exercises, 2000);
    d.exercises.forEach(item);
    check(d.plannedCardioMinutes === cardio(d));
    check(d.type !== 'rest' || !d.exercises.length);
  }
  const days = new Map(),
    used = new Set(),
    setIds = new Set(),
    blocks = new Set(),
    programs = list(data.programs);
  section = 'calendar or routine';
  for (const p of data.programs) {
    date(p.startDate);
    date(p.originalStartDate);
    str(p.title, true);
    str(p.goals);
    flag(p.archived);
    list(p.days);
    check(p.days.length && new Set(p.days.map((d) => d.date)).size === p.days.length);
    for (const d of p.days) {
      day(d);
      check(!days.has(d.id));
      days.set(d.id, { p, d });
    }
  }
  for (const d of data.routines) {
    day(d);
    flag(d.archived);
  }
  let drafts = 0;
  for (const s of data.sessions) {
    section = 'workout';
    date(s.date);
    day(s.snapshot);
    str(s.title, true);
    str(s.notes);
    time(s.startedAt);
    time(s.endedAt, true);
    time(s.pausedMs);
    time(s.pausedAt, true);
    check(s.programId === null || programs.has(s.programId));
    if (s.dayId !== null) {
      const ref = days.get(s.dayId);
      check(
        ref &&
          ref.p.id === s.programId &&
          ref.d.type !== 'rest' &&
          !ref.d.skipped &&
          !used.has(s.dayId) &&
          s.snapshot.id === s.dayId,
      );
      used.add(s.dayId);
    }
    flag(s.pain);
    check(['ready', 'hold', 'unknown'].includes(s.readiness));
    check(
      ['', 'Good', 'Poor'].includes(s.sleep) &&
        ['', 'Low', 'Moderate', 'High'].includes(s.soreness) &&
        ['', 'Good', 'Low'].includes(s.energy) &&
        ['', 'Easy', 'Moderate', 'Hard'].includes(s.difficulty),
    );
    check(['draft', 'completed', 'partial'].includes(s.status));
    if (s.status === 'draft') {
      check(++drafts === 1 && s.endedAt === null && s.duration === null);
    } else {
      time(s.duration);
      check(s.endedAt >= s.startedAt && !s.rest && !s.timer && !s.pausedAt);
    }
    list(s.exercises, 2000);
    const rows = new Map();
    for (const x of s.exercises) {
      section = 'workout movement';
      check(!blocks.has(x.id));
      blocks.add(x.id);
      item(x);
      id(x.sourceId);
      str(x.equipment, true);
      str(x.primary, true);
      flag(x.allowZero);
      str(x.comment);
      check(['unknown', 'good', 'poor'].includes(x.form));
      check(weighted(x) ? ['per hand', 'total'].includes(x.load) : x.load === 'none');
      if (x.dismissed !== undefined) flag(x.dismissed);
      list(x.sets, 500);
      for (const r of x.sets) {
        section = 'set';
        check(!setIds.has(r.id));
        setIds.add(r.id);
        rows.set(r.id, { x, r });
        check(types.includes(r.type));
        flag(r.done);
        str(r.skipped);
        str(r.notes);
        for (const k in bounds) num(r[k], bounds[k], true);
        time(r.completedAt, true);
        check(r.done ? !r.skipped && !invalid(x, r) && r.completedAt !== null : r.completedAt === null);
        check(timed(x) || r.right === null || fits(r.right, bounds.reps));
        check(
          (weighted(x) || r.kg === null) &&
            (timed(x) ? r.reps === null : r.sec === null) &&
            (x.perSide || r.right === null),
        );
      }
    }
    if (s.status === 'completed') check(complete(s));
    if (s.status !== 'draft') check([...rows.values()].some((o) => o.r.done));
    section = 'timer';
    if (s.timer !== null) {
      const t = s.timer,
        f = rows.get(t.id);
      check(f && timed(f.x) && !f.r.done && !f.r.skipped);
      time(t.since, true);
      time(t.ms);
    }
    if (s.rest !== null) {
      const t = s.rest;
      check(rows.get(t.id)?.r.done);
      flag(t.announced);
      time(t.deadline);
      time(t.left, true);
      num(t.seconds, [1, 86400, true]);
    }
  }
  section = 'measurement';
  for (const r of data.measurements) {
    date(r.date);
    check(metrics.includes(r.type));
    str(r.notes);
    if (r.type === metrics.at(-1)) check(r.value === null && r.notes.trim());
    else num(r.value, [0.01, 10000]);
  }
  return data;
}
export function csv(rows) {
  return rows
    .map((row) =>
      row
        .map((v) => {
          const raw = String(v ?? ''),
            prefix = typeof v === 'string' && /^(?:\s*[=+@-]|[\t\r\n])/.test(raw) ? "'" : '';
          return '"' + prefix + raw.replaceAll('"', '""') + '"';
        })
        .join(','),
    )
    .join('\r\n');
}
export function downloads(logs) {
  const sessions = [
      ['id', 'date', 'title', 'status', 'seconds', 'notes', 'dayId', 'readiness', 'difficulty'],
    ],
    sets = [
      [
        'session',
        'date',
        'exercise',
        'equipment',
        'load convention',
        'set',
        'type',
        'done',
        'kg',
        'reps',
        'seconds',
        'per side',
        'right',
        'RIR',
        'meters',
        'incline %',
        'km/h',
        'resistance',
        'skipped',
        'notes',
        'movement notes',
        'target',
      ],
    ];
  for (const s of logs) {
    sessions.push([
      s.id,
      s.date,
      s.title,
      s.status,
      s.duration,
      s.notes,
      s.dayId,
      s.readiness,
      s.difficulty,
    ]);
    for (const x of s.exercises)
      x.sets.forEach((r, i) =>
        sets.push([
          s.id,
          s.date,
          x.name,
          x.equipment,
          x.load,
          i + 1,
          r.type,
          r.done,
          r.kg,
          r.reps,
          r.sec,
          x.perSide,
          r.right,
          r.rir,
          r.distance,
          r.incline,
          r.speed,
          r.resistance,
          r.skipped,
          r.notes,
          x.comment,
          x.rawTargetText,
        ]),
      );
  }
  return { sessions: csv(sessions), sets: csv(sets) };
}

// The revision and all affected records are written in the same transaction.
// A stale tab can never overwrite a later committed draft.
let db,
  revision = null,
  chain = Promise.resolve(),
  failure = null,
  channel;
const name = 'fitness2027:' + new URL('../', import.meta.url).pathname;
export function connect(onConflict) {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open(name, schema);
    r.onupgradeneeded = () => {
      const d = r.result;
      for (const t of [...tables, 'control'])
        if (!d.objectStoreNames.contains(t)) {
          const store = d.createObjectStore(t, { keyPath: 'id' });
          if (t === 'sessions') {
            store.createIndex('date', 'date');
            store.createIndex('status', 'status');
            store.createIndex('exercise', 'exerciseIds', { multiEntry: true });
          }
          if (t === 'exercises') store.createIndex('name', 'name');
          if (t === 'measurements') store.createIndex('metric', ['type', 'date']);
        }
    };
    r.onblocked = () => reject(Error('Close other Fitness tabs, then reopen.'));
    r.onerror = () => reject(r.error);
    r.onsuccess = () => {
      db = r.result;
      db.onversionchange = () => {
        db.close();
        onConflict();
      };
      if ('BroadcastChannel' in globalThis) {
        channel = new BroadcastChannel(name);
        channel.onmessage = () => {
          if (revision) onConflict();
        };
      }
      const tx = db.transaction([...tables, 'control'], 'readonly'),
        data = {};
      const info = tx.objectStore('control').get('state');
      for (const t of tables) {
        const q = tx.objectStore(t).getAll();
        q.onsuccess = () => (data[t] = q.result);
      }
      tx.onabort = () => reject(tx.error);
      tx.oncomplete = () => {
        if (!info.result) {
          if (tables.some((t) => data[t].length)) return reject(Error('Missing database metadata.'));
          return resolve(null);
        }
        const { rev, settings, meta } = info.result;
        revision = rev;
        meta.reminder ??= null;
        for (const s of data.sessions) delete s.exerciseIds;
        resolve({ ...data, settings, meta });
      };
    };
  });
}
export async function starter() {
  const response = await fetch('./data/initial-workout-plan.json');
  if (!response.ok) throw Error('Starter file unavailable. Reconnect and retry.');
  return validate(envelope(seedData(await response.json())));
}
function write(data, one) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(one ? ['control', 'sessions'] : ['control', ...tables], 'readwrite');
    const store = tx.objectStore('control'),
      q = store.get('state'),
      next = uid();
    let err;
    tx.oncomplete = () => {
      revision = next;
      channel?.postMessage(next);
      resolve();
    };
    tx.onabort = () => reject(err || tx.error || Error('Storage unavailable'));
    q.onsuccess = () => {
      if ((q.result?.rev ?? null) !== revision) {
        err = Error('Another tab saved changes. Export this copy before reloading.');
        tx.abort();
        return;
      }
      try {
        store.put({ id: 'state', rev: next, settings: data.settings, meta: data.meta, schema });
        for (const t of one ? ['sessions'] : tables) {
          const table = tx.objectStore(t);
          if (!one) table.clear();
          for (const v of data[t])
            table.put(
              t === 'sessions' ? { ...v, exerciseIds: v.exercises.map((x) => x.exerciseId) } : v,
            );
        }
      } catch (e) {
        err = e;
        tx.abort();
      }
    };
  });
}
export function save(data, session = null) {
  const snapshot = clone(
    session ? { settings: data.settings, meta: data.meta, sessions: [session] } : data,
  );
  const task = chain.then(async () => {
    if (failure) throw failure;
    try {
      await write(snapshot, !!session);
    } catch (e) {
      failure = e;
      throw e;
    }
  });
  chain = task.catch(() => {});
  return task;
}
export async function retry(data) {
  await chain;
  failure = null;
  return save(data);
}
export async function replace(data) {
  await chain;
  if (failure) throw failure;
  await write(data, false);
}
