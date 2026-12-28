export const version = '2.0.0',
  schema = 2;
export const uid = () => crypto.randomUUID(),
  clone = (x) => structuredClone(x);
export const modes = [
  'weighted_reps',
  'bodyweight_reps',
  'duration',
  'cardio',
  'mobility_reps',
  'mobility_duration',
];
export const types = ['working', 'warm-up', 'drop', 'failure'];
export const metrics = ['Weight', 'Waist', 'Chest', 'Hips', 'Arm', 'Thigh', 'Resting notes'];
export const timed = (x) => x.modality.includes('duration') || x.modality === 'cardio';
export const weighted = (x) => x.modality === 'weighted_reps';
export const strength = (x) => weighted(x) || x.modality === 'bodyweight_reps';
export const sum = (xs, fn) => xs.reduce((n, x) => n + fn(x), 0);
export const pad = (n) => String(n).padStart(2, '0');
export const key = (d) =>
  [String(d.getFullYear()).padStart(4, '0'), pad(d.getMonth() + 1), pad(d.getDate())].join('-');
export const local = (s) => new Date(s + 'T12:00:00');
export function today(zone = 'Asia/Manila', now = Date.now()) {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}
export function shift(s, n) {
  let d = local(s);
  d.setDate(d.getDate() + n);
  return key(d);
}
export const diff = (a, b) => Math.round((local(a) - local(b)) / 86400000);
export const monday = (s) => shift(s, -((local(s).getDay() + 6) % 7));
export const validDate = (s) =>
  typeof s === 'string' && /^[1-9]\d{3}-\d\d-\d\d$/.test(s) && key(local(s)) === s;
export const byDate = (a, b) =>
  a.date.localeCompare(b.date) || (a.startedAt || 0) - (b.startedAt || 0) || a.id.localeCompare(b.id);
export const clock = (seconds, full = false) => {
  let s = Math.max(0, Math.floor(seconds));
  return (
    (full || s >= 3600 ? pad(Math.floor(s / 3600)) + ':' : '') +
    pad(Math.floor(s / 60) % 60) +
    ':' +
    pad(s % 60)
  );
};
export const elapsed = (s, now = Date.now()) =>
  s.endedAt
    ? s.duration
    : Math.max(0, Math.floor(((s.pausedAt ?? now) - s.startedAt - s.pausedMs) / 1000));
export const remaining = (t, now = Date.now()) => Math.max(0, t.left ?? t.deadline - now);
export const counted = (t, now = Date.now()) =>
  Math.max(0, t.ms + (t.since === null ? 0 : now - t.since));
export const range = (a, b) => (a == null ? '' : a === b ? String(a) : a + '–' + b);
export const number = (n, dp = 2) =>
  Number(n.toFixed(dp)).toLocaleString('en-US', { maximumFractionDigits: dp });
export const week = (p, date) => Math.floor(diff(date, p.startDate) / 7) + 1;
export const weeks = (p) => p.days.reduce((n, d) => Math.max(n, week(p, d.date)), 1);
export function moveStart(p, start, locked) {
  const offset = diff(start, p.startDate);
  return {
    ...p,
    startDate: start,
    days: p.days.map((d) => (locked(d) ? d : { ...d, date: shift(d.date, offset) })).sort(byDate),
  };
}
export function copyDay(d, date) {
  return {
    ...clone(d),
    id: uid(),
    date,
    originalDate: date,
    skipped: '',
    exercises: d.exercises.map((x) => ({ ...clone(x), id: uid() })),
  };
}
export function blank(date) {
  return {
    id: uid(),
    date,
    originalDate: date,
    type: 'rest',
    title: 'Rest & Recovery',
    phase: 'Training',
    exercises: [],
    notes: '',
    skipped: '',
    rirMin: null,
    rirMax: null,
    plannedCardioMinutes: 0,
  };
}
export const cardio = (d) => sum(d.exercises, (x) => x.plannedCardioMinutes);
export const workCount = (d) => sum(d.exercises, (x) => (strength(x) ? x.setCount : 0));
const equipment = [
  'Leg press machine',
  'Chest press machine',
  'Shoulder press machine',
  'Cable',
  'Mat',
  'Treadmill',
  'Bike',
  'Mat',
  'Mat',
  'Mat',
  'None',
  'Cable',
  'Cable',
  'Leg curl machine',
  'Mat',
  'Dumbbells',
  'None',
  'Dumbbells',
  'Leg extension machine',
  'Dumbbells',
  'Cable',
  'Dumbbells',
  'Pec deck',
  'Calf machine',
  'Treadmill',
  'Mat',
  'Mat',
  'Single weight',
  'Cable',
  'Mat',
  'Hip thrust machine',
  'Cable',
  'Row machine',
  'Leg curl machine',
  'Cable',
  'Dumbbells',
  'Calf machine',
];
const muscles = [
  'Quads',
  'Chest',
  'Shoulders',
  'Triceps',
  'Core',
  'Cardio',
  'Cardio',
  'Core',
  'Spine',
  'Hips',
  'Shoulders',
  'Back',
  'Back',
  'Hamstrings',
  'Glutes',
  'Biceps',
  'Calves',
  'Chest',
  'Quads',
  'Shoulders',
  'Core',
  'Hamstrings',
  'Shoulders',
  'Calves',
  'Cardio',
  'Core',
  'Mobility',
  'Quads',
  'Triceps',
  'Core',
  'Glutes',
  'Back',
  'Back',
  'Hamstrings',
  'Shoulders',
  'Biceps',
  'Calves',
];
const cues = [
  'Keep your hips against the pad and press through the whole foot. Stop before locking your knees.',
  'Set handles level with your chest. Keep shoulder blades supported as you press.',
  'Sit tall against the pad. Press overhead only through a comfortable range.',
  'Keep elbows by your sides. Straighten your arms without rocking forward.',
  'Lie on your back with knees raised. Lower opposite arm and leg slowly while keeping the trunk still.',
  'Use an easy pace where you can speak comfortably. Step onto a stopped belt.',
  'Set the saddle for a slight knee bend at the bottom. Pedal smoothly and keep shoulders relaxed.',
  'From all fours, reach opposite arm and leg long without rotating your hips.',
  'On hands and knees, gently round then extend the spine with your breathing.',
  'In a half kneel, tuck the pelvis slightly and ease forward without arching the back.',
  'Keep the ribs quiet and draw small comfortable circles, gradually widening them.',
  'Pull toward the upper chest with elbows down. Control the return without leaning back.',
  'Sit tall. Draw elbows back toward your waist and release slowly without swinging.',
  'Align your knee with the machine pivot. Curl smoothly while keeping hips supported.',
  'Lie with knees bent. Push through your feet to raise the hips without arching the back.',
  'Keep upper arms still and palms up. Curl smoothly and lower with control.',
  'Use support for balance. Rise evenly onto the balls of the feet, then lower slowly.',
  'Use a gentle incline. Press the weights over the upper chest with wrists stacked over elbows.',
  'Align the knee with the pivot. Extend smoothly, avoiding a hard lockout.',
  'Keep a soft elbow bend. Lift slightly forward of your sides without shrugging.',
  'Hold the rope near your head. Draw ribs toward pelvis without pulling on the neck.',
  'Keep weights close to the thighs and knees soft. Hinge back only as far as you can keep your spine steady.',
  'Keep your chest against the pad. Open your arms without shrugging.',
  'Adjust the pads securely. Rise through the balls of both feet and lower without bouncing.',
  'Increase slope gradually at an easy walking pace. Stay upright and avoid hanging on the rails.',
  'Place elbows under shoulders. Brace from head to heels and keep breathing.',
  'Move the hips, shoulders and spine gently through comfortable ranges. Avoid forcing a stretch.',
  'Hold one weight close to your chest. Sit down between the hips with feet planted.',
  'Keep ribs down and upper arms steady. Extend the elbows without forcing shoulder range.',
  'Lie down with bent knees. Curl the pelvis off the mat slightly without swinging the legs.',
  'Position the pad across the hips. Press through your feet and lift until the trunk is level.',
  'With palms facing, pull elbows toward your sides. Avoid swinging or pulling behind the neck.',
  'Keep the chest on the pad and pull elbows back. Let the arms extend under control.',
  'Line your knees up with the pivot. Bend the knees without lifting the hips.',
  'Pull the rope toward your face with hands separating gently. Avoid leaning backward.',
  'Keep thumbs up. Curl with elbows close to the torso and no swinging.',
  'Rest the pad securely above your knees. Raise and lower the heels slowly.',
];
export function seedData(seed) {
  const exercises = seed.exercises.map((x, i) => ({
    ...x,
    equipment: equipment[i],
    primary: muscles[i],
    secondary: x.sourceMuscles.split(/[,;]/).slice(1).join(',').trim(),
    instructions: cues[i],
    aliases: '',
    allowZero: weighted(x) && /machine|deck/i.test(equipment[i]),
  }));
  const { id, title, startDate } = seed.program;
  return {
    meta: {
      seedVersion: seed.seedVersion,
      fingerprint: seed.sourceSHA256,
      lastBackupAt: null,
      reminder: null,
    },
    settings: {
      active: id,
      theme: 'system',
      zone: 'Asia/Manila',
      motion: false,
      sound: false,
      rest: 90,
      hand: true,
      profile: '',
      dateStyle: 'long',
    },
    exercises,
    programs: [
      {
        id,
        title,
        startDate,
        originalStartDate: startDate,
        goals: '',
        archived: false,
        days: seed.days.map((d) => {
          let { week, weekday, ...day } = d;
          return { ...day, skipped: '' };
        }),
      },
    ],
    routines: [],
    sessions: [],
    measurements: [],
  };
}
export const row = (type = 'working') => ({
  id: uid(),
  type,
  kg: null,
  reps: null,
  sec: null,
  right: null,
  rir: null,
  distance: null,
  incline: null,
  speed: null,
  resistance: null,
  done: false,
  skipped: '',
  completedAt: null,
  notes: '',
});
export function block(x, e, hand) {
  return {
    ...clone(x),
    id: uid(),
    sourceId: x.id,
    primary: e.primary,
    equipment: e.equipment,
    allowZero: e.allowZero,
    load: weighted(x) ? (e.equipment === 'Dumbbells' && hand ? 'per hand' : 'total') : 'none',
    comment: '',
    form: 'unknown',
    sets: Array.from({ length: x.setCount }, () => row()),
  };
}
export function session(d, db, date, link = false, program = null) {
  return {
    id: uid(),
    date,
    title: d.title,
    programId: program,
    dayId: link ? d.id : null,
    snapshot: clone(d),
    startedAt: Date.now(),
    pausedMs: 0,
    pausedAt: null,
    endedAt: null,
    duration: null,
    status: 'draft',
    notes: '',
    readiness: 'unknown',
    sleep: '',
    energy: '',
    soreness: '',
    pain: false,
    difficulty: '',
    rest: null,
    timer: null,
    exercises: d.exercises.map((x) =>
      block(
        x,
        db.exercises.find((e) => e.id === x.exerciseId),
        db.settings.hand,
      ),
    ),
  };
}
export const bounds = {
  kg: [0, 100000],
  reps: [1, 100000, true],
  sec: [1, 604800],
  right: [1, 604800],
  rir: [0, 10, true],
  distance: [0, 10000000],
  incline: [-100, 100],
  speed: [0, 1000],
  resistance: [0, 100000],
};
export function fits(n, [a, b, int]) {
  return Number.isFinite(n) && n >= a && n <= b && (!int || Number.isInteger(n));
}
export function invalid(x, r) {
  for (const [k, v] of Object.entries(bounds))
    if (r[k] !== null && !fits(r[k], v))
      return 'Check ' + k + ' (' + v[0] + '–' + v[1] + (v[2] ? ', whole numbers' : '') + ').';
  if (timed(x) ? !r.sec : !r.reps) return 'Enter the actual ' + (timed(x) ? 'duration.' : 'reps.');
  if (weighted(x) && (r.kg === null || (!x.allowZero && r.kg === 0)))
    return 'Enter the ' + (x.allowZero ? '' : 'positive ') + 'load in kg.';
  if (x.perSide && !timed(x) && r.right !== null && !fits(r.right, bounds.reps))
    return 'Enter whole reps on the right.';
  return '';
}
export const valid = (x, r) => r.done && !r.skipped && !invalid(x, r);
export const eligible = (x, r) => valid(x, r) && r.type !== 'warm-up';
export const allRows = (s) => s.exercises.flatMap((x) => x.sets);
export function complete(s) {
  return (
    !s.timer &&
    allRows(s).length > 0 &&
    s.exercises.every((x) => x.sets.length && x.sets.every((r) => valid(x, r))) &&
    s.snapshot.exercises.every((t) =>
      s.exercises.some(
        (x) =>
          x.sourceId === t.id &&
          x.exerciseId === t.exerciseId &&
          x.sets.filter((r) => eligible(x, r)).length >= t.setCount,
      ),
    )
  );
}
export function adherence(days, sessions) {
  const target = days.filter((d) => d.type !== 'rest');
  const linked = new Map(sessions.filter((s) => s.dayId).map((s) => [s.dayId, s.status]));
  const count = (status) => target.filter((d) => linked.get(d.id) === status).length;
  return {
    target: target.length,
    done: count('completed'),
    partial: count('partial'),
    skipped: target.filter((d) => d.skipped).length,
  };
}
export const reps = (x, r) => (x.perSide ? r.reps + (r.right ?? r.reps) : r.reps);
export const volume = (x, r) =>
  weighted(x) ? r.kg * reps(x, r) * (x.load === 'per hand' && !x.perSide ? 2 : 1) : 0;
export function stats(sessions) {
  const a = { sets: 0, reps: 0, volume: 0, cardio: 0, lifts: 0, time: 0, muscles: {} };
  const muscles = new Map();
  for (const s of sessions) {
    a.time += elapsed(s);
    let lift = false;
    for (const x of s.exercises)
      for (const r of x.sets)
        if (eligible(x, r)) {
          if (x.modality === 'cardio') a.cardio += r.sec / 60;
          if (strength(x)) {
            if (x.targetRirMin != null || s.snapshot.type === 'lifting' || weighted(x)) lift = true;
            a.sets++;
            a.reps += reps(x, r);
            a.volume += volume(x, r);
            muscles.set(x.primary, 1 + (muscles.get(x.primary) || 0));
          }
        }
    if (lift) a.lifts++;
  }
  a.muscles = Object.fromEntries(muscles);
  return a;
}
export const identity = (x) =>
  JSON.stringify([x.exerciseId, x.equipment, x.load, x.modality, x.perSide]);
export function performances(logs, x) {
  return logs
    .flatMap((s) =>
      s.exercises
        .filter((y) => identity(y) === identity(x))
        .map((y) => ({ s, x: y, sets: y.sets.filter((r) => eligible(y, r)) })),
    )
    .filter((p) => p.sets.length);
}
export function previous(logs, x, r) {
  const i = x.sets.filter((y) => y.type === r.type).indexOf(r);
  for (const s of logs)
    for (const y of s.exercises)
      if (identity(x) === identity(y)) {
        const old = y.sets.filter((z) => z.type === r.type)[i];
        if (old && valid(y, old)) return { r: old, date: s.date };
      }
}
export function records(perfs) {
  let best = -1,
    top = -1,
    sessionBest = -1,
    maxReps = 0,
    timeline = [],
    loads = new Map(),
    bySession = new Map();
  for (const { s, x, sets } of [...perfs].reverse()) {
    let tags = [];
    for (const r of sets) {
      const n = x.perSide ? Math.min(r.reps, r.right ?? r.reps) : r.reps;
      if (weighted(x)) {
        const v = volume(x, r);
        bySession.set(s.id, (bySession.get(s.id) || 0) + v);
        if (r.kg > best) {
          best = r.kg;
          tags.push(number(best) + ' kg');
        }
        if (v > top) {
          top = v;
          tags.push(number(top) + ' kg·reps');
        }
        if (n > (loads.get(r.kg) || 0)) {
          loads.set(r.kg, n);
          tags.push(n + ' × ' + number(r.kg) + ' kg');
        }
      } else if (strength(x) && n > maxReps) {
        maxReps = n;
        tags.push(n + ' reps');
      }
    }
    if (bySession.get(s.id) > sessionBest) {
      sessionBest = bySession.get(s.id);
      tags.push('Session ' + number(sessionBest) + ' kg·reps');
    }
    if (tags.length)
      timeline.push({ id: s.id, date: s.date, label: timeline.length ? 'PR' : 'Baseline', tags });
  }
  return { best, top, loads, sessionBest, maxReps, timeline: timeline.reverse() };
}
export function guidance(s, x, last) {
  const hold = 'Hold or reduce. Repeat the week or use two sets instead of three.';
  if (s.pain) return 'Stop for pain, dizziness or unusual breathlessness. Seek medical advice.';
  if (
    s.readiness === 'hold' ||
    s.sleep === 'Poor' ||
    s.soreness === 'High' ||
    s.energy === 'Low' ||
    x.form === 'poor'
  )
    return hold;
  if (!weighted(x))
    return strength(x)
      ? 'Prioritize control, comfortable range and clean reps.'
      : 'Build time or intensity gradually only when recovered.';
  if (!last) return 'No comparable history. Start with a comfortable load.';
  const p = last.x,
    sets = p.sets.filter((r) => r.type !== 'warm-up');
  if (
    p.form === 'poor' ||
    last.s.pain ||
    last.s.sleep === 'Poor' ||
    last.s.readiness === 'hold' ||
    last.s.soreness === 'High' ||
    last.s.energy === 'Low' ||
    sets.length < p.setCount ||
    sets.some(
      (r) =>
        !eligible(p, r) ||
        r.reps < p.targetRepMin ||
        (p.perSide && r.right !== null && r.right < p.targetRepMin) ||
        (r.rir !== null && r.rir < p.targetRirMin) ||
        r.type === 'failure',
    )
  )
    return hold;
  if (
    !p.targetRepMax ||
    p.targetRirMin === null ||
    sets.some((r) => r.rir === null) ||
    p.form !== 'good' ||
    s.readiness !== 'ready'
  )
    return 'Insufficient data. Check recovery, prior form and RIR before increasing.';
  if (
    sets.some(
      (r) => r.reps < p.targetRepMax || (p.perSide && r.right !== null && r.right < p.targetRepMax),
    )
  )
    return 'Maintain load and add controlled reps within range.';
  return 'Consider the smallest available increment if comfortable. Confirm a load yourself.';
}
