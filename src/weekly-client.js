import { acceptScore, requests, weekAt } from './weekly.js'

async function send(job) {
  const res = await fetch('/api/weekly', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-race-sync': '1' },
    credentials: 'omit',
    body: JSON.stringify(job),
    signal: AbortSignal.timeout(8000),
  })
  if (!res.ok) throw Error('Weekly scores unavailable')
  return res.json()
}

// A completed race or opening Challenges triggers a sync. Booting the game,
// previewing a wrap and racing while disconnected never need a network round trip.
export function weeklyClient(current, changed, enabled = true, post = send) {
  let revision = 0
  let state = {}
  const refresh = async () => {
    const ticket = ++revision
    const profile = current()
    if (profile.testDrive) return
    const week = weekAt()
    const jobs = requests(profile.rally, week)
    state = { week, pending: enabled, offline: !enabled, awards: [] }
    changed([], false)
    if (!enabled) return
    const replies = await Promise.allSettled(jobs.map(post))
    if (ticket !== revision || current() !== profile) return
    if (weekAt() !== week) return refresh()
    const before = JSON.stringify(profile.rally)
    state.pending = false
    for (const [i, job] of jobs.entries()) {
      try {
        const reply = replies[i].value
        state.awards.push(...acceptScore(profile.rally, job, reply))
        if (!i) state.total = reply.total
      } catch {
        if (!i) state.offline = true
      }
    }
    changed(state.awards, before !== JSON.stringify(profile.rally))
  }
  return {
    refresh,
    get state() {
      return state
    },
  }
}
