import { renderReport, newFailures } from './pitwall-report.js'
const byId = (id) => document.getElementById(id)
const titles = { home: 'Race activity', online: 'Multiplayer', speed: 'Performance', health: 'Reliability' }
let tab = 'home',
  data,
  task
const label = document.title
const watch = byId('watch')
const notice = byId('notice')
const prompt = notice.textContent
let interval,
  fresh = 0
function status() {
  document.title = fresh ? '(' + fresh + ') ' + label : label
  notice.toggleAttribute('data-alert', !!fresh)
  notice.textContent = !watch.checked
    ? prompt
    : fresh
      ? fresh + ' new error report' + (fresh === 1 ? '' : 's') + '. See Reliability. Refresh to clear.'
      : 'Checking for new errors every minute in this tab.'
}
function setWatch() {
  clearInterval(interval)
  fresh = 0
  status()
  if (watch.checked) interval = setInterval(() => update(true), 60000)
}
watch.onchange = setWatch
function draw() {
  if (!data) return
  const output = renderReport(data, +byId('window').value, tab)
  byId('title').textContent = titles[tab]
  byId('stamp').textContent = 'Owner view  /  ' + new Date(data.at).toUTCString().replace('GMT', 'UTC')
  byId('issues').innerHTML = output.issues
  byId('report').innerHTML = output.html
  byId('gate').hidden = true
  byId('panel').hidden = false
}
function clear() {
  watch.checked = false
  setWatch()
  task?.abort()
  data = null
  byId('panel').hidden = true
  byId('issues').replaceChildren()
  byId('report').replaceChildren()
  byId('gate').hidden = false
  byId('gate').textContent = 'Checking your game session…'
}
function locked(message) {
  clear()
  byId('gate').textContent = message
  const link = document.createElement('a')
  link.href = '/'
  link.textContent = 'Open Tailwhip'
  byId('gate').append(document.createElement('br'), link)
}
async function update(automatic = false) {
  if (automatic && (!watch.checked || !data)) return
  task?.abort()
  const controller = (task = new AbortController())
  const timer = setTimeout(() => controller.abort(), 15000)
  try {
    let account
    try {
      account = JSON.parse(localStorage.getItem('tailwhipAccountV2'))?.account
    } catch {}
    if (!account) return locked('Sign in to Tailwhip as the owner, then return here.')
    const response = await fetch('/api/save', {
      method: 'POST',
      cache: 'no-store',
      credentials: 'same-origin',
      headers: { 'content-type': 'application/json', 'x-race-sync': '1' },
      body: JSON.stringify({ op: 'metrics', account }),
      signal: controller.signal,
    })
    if (task !== controller) return
    if (response.status === 403) return locked('This dashboard is for the game owner.')
    if (response.status === 401) return locked('Sign in to Tailwhip again, then refresh this page.')
    if (!response.ok) throw Error()
    const result = await response.json()
    if (task !== controller) return
    if (watch.checked) {
      fresh = automatic ? fresh + newFailures(data, result) : 0
      status()
    }
    data = result
    draw()
  } catch {
    if (task === controller) {
      locked('Could not load the dashboard. Try refreshing.')
      const retry = document.createElement('button')
      retry.textContent = 'Retry'
      retry.onclick = () => update()
      byId('gate').append(document.createElement('br'), retry)
    }
  } finally {
    clearTimeout(timer)
  }
}
byId('refresh').onclick = () => update()
byId('window').onchange = draw
const buttons = document.querySelectorAll('[data-tab]')
for (const button of buttons)
  button.onclick = () => {
    tab = button.dataset.tab
    for (const b of buttons) b.setAttribute('aria-pressed', String(b === button))
    draw()
  }
window.addEventListener('pagehide', () => {
  clear()
  task = null
})
window.addEventListener('pageshow', (event) => {
  if (event.persisted) update()
})
window.addEventListener('storage', (event) => {
  if (!event.key || event.key === 'tailwhipAccountV2') {
    try {
      if (event.key && JSON.parse(event.newValue)?.account === JSON.parse(event.oldValue)?.account) return
    } catch {}
    clear()
    update()
  }
})
update()
