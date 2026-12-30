// Share a short-lived random key across tabs. Never use a login, a game
// token or the player's save. A browser without storage can still play.
export function lease(storage, now, random) {
  const key = 'tw.live'
  let stored
  try {
    stored = storage.getItem(key)
  } catch {}
  const [id, seen] = (stored || '').split('.')
  const age = now - Number(seen)
  const value = /^[a-f0-9]{32}$/.test(id) && age >= 0 && age < 50000 ? id : random()
  try {
    storage.setItem(key, value + '.' + now)
  } catch {}
  return value
}

export function onlineCounter(send, update, clock = () => Date.now()) {
  let count = null,
    last = -Infinity,
    pending = false
  const read = () => (clock() - last < 45000 ? count : null)
  async function refresh() {
    if (pending || clock() - last < 15000) return
    pending = true
    try {
      const data = await send()
      count = Number.isSafeInteger(data?.count) && data.count > 0 ? data.count : null
    } catch {
      count = null
    }
    last = clock()
    pending = false
    update(read())
  }
  return { refresh, read }
}

export function startPresence(update) {
  let id,
    seen = 0
  const counter = onlineCounter(async () => {
    let storage
    try {
      storage = localStorage
    } catch {}
    const now = Date.now()
    id = lease(storage, now, () => {
      if (id && now - seen < 50000) return id
      const bytes = crypto.getRandomValues(new Uint8Array(16))
      return Array.from(bytes, (v) => v.toString(16).padStart(2, '0')).join('')
    })
    seen = now
    const response = await fetch('/api/arena', {
      method: 'POST',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      headers: { 'content-type': 'application/json', 'x-race-sync': '1' },
      signal: AbortSignal.timeout(6000),
      body: JSON.stringify({ op: 'presence', key: id }),
    })
    if (response.ok) return response.json()
  }, update)
  const ping = () => {
    if (document.hidden) return
    if (!counter.read()) update(null)
    counter.refresh()
  }
  document.addEventListener('visibilitychange', ping)
  addEventListener('pageshow', ping)
  setInterval(ping, 20000)
  ping()
  return counter
}
