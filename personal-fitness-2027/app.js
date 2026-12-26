import { openDB, D } from './db.js'
import { today, clock, weekday, on } from './core.js'
import { render, routes, state, $, toast, fail, dialog } from './ui.js'
import { tick } from './workout.js'
import './journal.js'
import './progress.js'
import './transfer.js'
let offlineReady = false,
  update,
  lastDay = today()
const reminded = new Set()
function remind() {
  if (document.hidden || dialog.open) return
  const d = today(),
    time = clock(),
    done = on('habitLogs', d)
  const due = D.habits.filter(
    (x) =>
      !x.archived &&
      x.schedule.includes(weekday(d)) &&
      x.reminder === time &&
      !reminded.has(x.id + d) &&
      !done.some((y) => y.habitId === x.id && ['Skipped', 'Done', 'Rest'].includes(y.status)),
  )
  if (due.length) {
    toast('Reminder · ' + due.map((x) => x.name).join(', '))
    due.forEach((x) => reminded.add(x.id + d))
  }
}
function network() {
  let el = $('#network')
  if (!el) return
  el.textContent = navigator.onLine
    ? offlineReady
      ? ''
      : 'Preparing offline access…'
    : 'Offline · local journal'
  el.className = 'muted'
  if (update) {
    let b = document.createElement('button')
    b.textContent = 'Update ready · reload'
    b.onclick = () => {
      if (!dialog.open) update.postMessage('apply')
    }
    el.append(b)
  }
}
routes.tick = () => {
  tick()
  network()
}
try {
  await openDB()
  render()
  setInterval(() => {
    tick()
    if (today() !== lastDay && !dialog.open) {
      if (state.day === lastDay) state.day = today()
      lastDay = today()
      render()
    }
  }, 1000)
  setInterval(remind, 15000)
  document.addEventListener('visibilitychange', tick)
  window.addEventListener('online', network)
  window.addEventListener('offline', network)
  if ('serviceWorker' in navigator) {
    let controlled = !!navigator.serviceWorker.controller
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (controlled) location.reload()
      controlled = true
    })
    let reg = await navigator.serviceWorker.register('./sw.js')
    function inspect() {
      if (reg.waiting && navigator.serviceWorker.controller) {
        update = reg.waiting
        network()
      }
    }
    inspect()
    reg.addEventListener('updatefound', () => reg.installing?.addEventListener('statechange', inspect))
    await navigator.serviceWorker.ready
    offlineReady = true
    network()
  } else toast('Offline installation requires HTTPS and service worker support.')
} catch (e) {
  console.error(e)
  fail(e)
  if ($('.skeleton'))
    $('.skeleton').textContent = 'Could not open local storage. Check browser permissions and reload.'
}
