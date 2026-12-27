// Calendar arithmetic is shared with the server. Monday 00:00 UTC starts a
// new event, regardless of local time zone, DST or the player's sign-in state.
const day = 86400000
export const weekAt = (now = Date.now()) => Math.floor((+now + 3 * day) / (7 * day))
export const starts = (week) => (week * 7 - 3) * day

// The base and foil pairs use stable IDs 1–4 and 5–8 in saves and room kits.
// Everyone can finish the base objective solo, including in Time Trial.
export const designs = [
  { name: 'Sunburst', colors: ['#e32343', '#ffce29'], stat: 'finishes', verb: 'Finish', unit: 'races', goal: 2 },
  { name: 'High Tide', colors: ['#194bda', '#38ffe1'], stat: 'slides', verb: 'Get', unit: 'drift boosts', goal: 5 },
  { name: 'Acid Pop', colors: ['#6b22b1', '#c6ff1a'], stat: 'pads', verb: 'Hit', unit: 'boost strips', goal: 6 },
  { name: 'Berry Blitz', colors: ['#c30a85', '#ffa7df'], stat: 'tricks', verb: 'Land', unit: 'tricks', goal: 2 },
]
export function event(week = weekAt()) {
  const id = week % designs.length
  const d = designs[id]
  // Two dedicated players can complete the foil goal together. A single
  // save can't run away with it, even if they keep grinding after the cap.
  const objective = d.verb + ' ' + d.goal + ' ' + d.unit
  return { ...d, objective, week, base: id + 1, foil: id + 5, cap: d.goal * 2, target: d.goal * 4 }
}
export const validKey = (v) => typeof v === 'string' && /^[0-9a-f]{32}$/.test(v)
const integer = (n, max) => Number.isSafeInteger(n) && n > 0 && n <= max
const bit = (id) => 1 << (id - 1)
export const ownsWrap = (rally, id) => id === 0 || (integer(id, 8) && !!(rally?.wraps & bit(id)))
export const wrapName = (id) =>
  id ? designs[(id - 1) % 4].name + (id > 4 ? ' Foil' : '') : 'Base paint'

// Old room packets end after the last equipped slot. Copy, never mutate,
// because the current race grid and replay must keep their starting livery.
export function wrapKit(kit, id) {
  if (!integer(id, 8) || kit[7] === id) return kit
  const next = kit.slice()
  next[4] ??= 0
  next[5] ??= 1
  next[6] ??= 1
  next[7] = id
  return next
}

function entry(v) {
  if (!integer(v?.week, 1e6) || !validKey(v.key) || !integer(v.points, event(v.week).cap)) return
  return { week: v.week, key: v.key, points: v.points }
}
export function restoreRally(data) {
  const wraps = integer(data?.wraps, 255) ? data.wraps : 0
  const wear = ownsWrap({ wraps }, data?.wear) ? data.wear : 0
  const play = entry(data?.play)
  const prior = entry(data?.prior)
  if (!play && !wraps) return
  // Keep at most one earlier receipt to collect a foil earned after closing
  // the game. Never regenerate an identity when decoding a cloud save.
  return { wraps, wear, ...(play && { play }), ...(prior && (!play || prior.week < play.week) && { prior }) }
}

function newKey() {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  return Array.from(bytes, (v) => v.toString(16).padStart(2, '0')).join('')
}
function grant(rally, id) {
  if (ownsWrap(rally, id)) return
  rally.wraps |= bit(id)
  return id
}
export function recordRally(profile, stats, week = weekAt()) {
  if (profile.testDrive) return
  const e = event(week)
  const amount = e.stat === 'finishes' ? 1 : stats?.[e.stat]
  const r = profile.rally
  const old = r?.play
  const start = old?.week === week ? old.points : 0
  const points = Math.min(e.cap, start + (integer(amount, 1e6) ? amount : 0))
  const result = { week, points, gained: points - start, prizes: [] }
  if (!result.gained || old?.week > week) return result
  const rally = (profile.rally ??= { wraps: 0, wear: 0 })
  if (old && old.week !== week) {
    const last = event(old.week)
    if (old.points >= last.goal && !ownsWrap(rally, last.foil)) rally.prior = old
  }
  rally.play = { week, points, key: start ? old.key : newKey() }
  if (points >= e.goal && grant(rally, e.base)) result.prizes.push(e.base)
  return result
}

// Send cumulative totals. Lost responses, retries, multiple browser tabs and
// restoring a cloud save never add the same contribution a second time.
export function requests(rally, week = weekAt()) {
  const current = rally?.play?.week === week
  const jobs = [current ? { ...rally.play } : { week }]
  for (const row of [rally?.play, rally?.prior]) {
    if (!row || row.week >= week) continue
    const e = event(row.week)
    if (row.points >= e.goal && !ownsWrap(rally, e.foil)) jobs.push({ week: row.week, key: row.key })
  }
  return jobs
}

export function acceptScore(rally, job, score) {
  const e = event(job.week)
  if (
    score?.week !== job.week ||
    !Number.isSafeInteger(score.total) ||
    !Number.isSafeInteger(score.mine) ||
    score.mine < 0 ||
    score.total < score.mine ||
    score.mine > e.cap ||
    score.mine < (job.points || 0)
  ) throw Error('Invalid weekly score')
  const awards = []
  if (!job.key) return awards
  const row = [rally?.play, rally?.prior].find((v) => v?.week === job.week && v.key === job.key)
  if (!row) return awards
  row.points = Math.max(row.points, score.mine)
  if (score.mine >= e.goal) {
    if (grant(rally, e.base)) awards.push(e.base)
    if (score.total >= e.target && grant(rally, e.foil)) awards.push(e.foil)
  }
  // Read-only historical checks are final. Active receipts remain in the
  // save until another week is played, even if this week is fully complete.
  if (row === rally.prior) delete rally.prior
  else if (!job.points) delete rally.play
  return awards
}
