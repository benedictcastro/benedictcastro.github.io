export const names =
  'profile goals clearances exercises programs programVersions programActivations planTrials calendar workouts sets timerState foodLibrary foodLogs dayLogs waterLogs sleepLogs fastLogs measurements photos habits habitLogs groceries reviews suggestions settings'.split(
    ' ',
  )
export const empty = () => Object.fromEntries(names.map((n) => [n, []]))
export const D = empty(),
  now = () => new Date().toISOString(),
  uid = () => crypto.randomUUID()
export const get = (s, id) => D[s].find((x) => x.id === id),
  profile = () => D.profile[0],
  settings = () => D.settings.find((x) => x.id === 'prefs') || {}
let db, rev, dirty
export function put(s, v) {
  const id = v.id || uid(),
    old = get(s, id),
    t = now(),
    r = { ...old, ...v, id, createdAt: old?.createdAt || t, updatedAt: t }
  if (old) D[s][D[s].indexOf(old)] = r
  else D[s].push(r)
  dirty[s].set(id, r)
  return r
}
export function del(s, id) {
  D[s] = D[s].filter((x) => x.id !== id)
  dirty[s].set(id, null)
}
export async function openDB() {
  db = await new Promise((resolve, reject) => {
    let q = indexedDB.open('personal-fitness', 1)
    q.onupgradeneeded = () => {
      const indexes = {
        goals: 'effectiveFrom',
        clearances: 'exerciseId',
        programActivations: 'effectiveFrom',
        planTrials: 'activationId',
        calendar: 'localDate activationId',
        workouts: 'localDate status activationId',
        sets: 'workoutId exerciseId',
        foodLogs: 'localDate',
        waterLogs: 'localDate',
        sleepLogs: 'localDate',
        fastLogs: 'startAt',
        measurements: 'localDate',
        photos: 'localDate',
        habitLogs: 'localDate',
      }
      for (let n of [...names, 'meta']) {
        let s = q.result.createObjectStore(n, { keyPath: 'id' })
        for (let k of indexes[n]?.split(' ') || []) s.createIndex(k, k)
        if (n === 'programVersions')
          s.createIndex('revision', ['programId', 'versionNumber'], { unique: true })
        if (n === 'habitLogs') s.createIndex('once', ['habitId', 'localDate'], { unique: true })
        if (n === 'dayLogs') s.createIndex('day', 'localDate', { unique: true })
      }
    }
    q.onerror = () => reject(q.error)
    q.onsuccess = () => resolve(q.result)
  })
  db.onversionchange = () => db.close()
  await new Promise((resolve, reject) => {
    let t = db.transaction([...names, 'meta'])
    for (let n of names)
      t.objectStore(n).getAll().onsuccess = (e) =>
        (D[n] = e.target.result.sort((a, b) => a.createdAt.localeCompare(b.createdAt)))
    t.objectStore('meta').get('rev').onsuccess = (e) => (rev = e.target.result?.value || 0)
    t.oncomplete = resolve
    t.onabort = () => reject(t.error)
  })
}
// Replace objects on write. A single transaction checks the generation and commits linked rows.
export async function save(fn, replace) {
  if (dirty) throw Error('Saving. Please try again.')
  const before = { ...D }
  dirty = Object.fromEntries(names.map((s) => [s, new Map()]))
  try {
    for (let n of names) D[n] = replace ? replace[n] : D[n].slice()
    let result = fn?.()
    await new Promise((resolve, reject) => {
      let t = db.transaction([...names, 'meta'], 'readwrite'),
        m = t.objectStore('meta'),
        error
      t.oncomplete = () => {
        rev++
        resolve()
      }
      t.onabort = () => reject(error || t.error || Error('Write failed'))
      m.get('rev').onsuccess = (e) => {
        try {
          if ((e.target.result?.value || 0) !== rev)
            throw Error('Data changed elsewhere. Reload before saving.')
          for (let n of names) {
            const s = t.objectStore(n)
            if (replace) {
              s.clear()
              for (let row of D[n]) s.add(row)
            } else for (let [id, row] of dirty[n]) row ? s.put(row) : s.delete(id)
          }
          m.put({ id: 'rev', value: rev + 1 })
        } catch (e) {
          error = e
          t.abort()
        }
      }
    })
    return result
  } catch (e) {
    Object.assign(D, before)
    throw e
  } finally {
    dirty = null
  }
}
