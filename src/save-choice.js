import { decodeSave, trackOpen } from './career.js'
import { event, ownsWrap } from './weekly.js'

const atLeast = (next, prev) => prev.every((value, i) => next[i] >= value)
const records = (next, prev) => prev.every((time, i) => time == null || (next[i] != null && next[i] <= time))
const hasBits = (next, prev) => (next & prev) === (prev | 0)

function keepsRally(next, prev) {
  if (!hasBits(next?.wraps, prev?.wraps)) return false
  for (const receipt of [prev?.play, prev?.prior]) {
    if (!receipt) continue
    const kept = [next?.play, next?.prior].some(
      (row) => row?.week === receipt.week && row.key === receipt.key && row.points >= receipt.points,
    )
    if (kept) continue
    const e = event(receipt.week)
    if (next?.play?.week > receipt.week && (receipt.points < e.goal || ownsWrap(next, e.foil))) continue
    return false
  }
  return true
}

// Progress is a partial order. XP alone cannot replace a faster time,
// a secret driver, an unclaimed weekly reward, or a different unfinished cup.
function covers(a, b) {
  const p = a.career,
    q = b.career
  if (q.zero && !p.zero) return false
  if ((p.journey || 0) < (q.journey || 0) || !hasBits(p.medallions,q.medallions)) return false
  for (const k of ['strip','pursuit','highway','vmax'])
    if ((p.street?.[k] || 0) < (q.street?.[k] || 0)) return false
  if (q.street?.drag && (!p.street?.drag || p.street.drag > q.street.drag)) return false
  if (!hasBits(p.partyModes || 0, q.partyModes || 0)) return false
  if ((p.tour || 0) < (q.tour || 0) || !hasBits(p.badges || 0, q.badges || 0)) return false
  if (p.xp < q.xp || p.races < q.races || (q.aerial && !p.aerial)) return false
  if ((p.cupPass || 0) < (q.cupPass || 0) || !hasBits(p.hiddenGear, q.hiddenGear)) return false
  if (!atLeast(p.stars, q.stars) || !atLeast(p.cups, q.cups) || !atLeast(p.mastery, q.mastery)) return false
  if (!records(a.bests, b.bests) || !keepsRally(p.rally, q.rally)) return false
  for (const [i, row] of q.records.entries()) {
    if (!records(p.records[i], row) || (trackOpen(q, i) && !trackOpen(p, i))) return false
  }
  for (const key of ['daily', 'weekly']) {
    if (q[key].n && (p[key].id < q[key].id || (p[key].id === q[key].id && p[key].n < q[key].n))) return false
  }
  if (!b.active) return true
  const x = a.active,
    y = b.active
  if (!x || x.id !== y.id || x.character !== y.character || x.level !== y.level) return false
  if (x.round === y.round) return JSON.stringify(x) === JSON.stringify(y)
  return x.round > y.round && p.races - q.races >= x.round - y.round && atLeast(x.totals, y.totals)
}

export function saveChoice(local, remote) {
  const a = decodeSave(local),
    b = decodeSave(remote)
  // If only the selected driver, paint or equipment differs, prefer the
  // account on sign-in or on a stale write. New selections still save normally.
  if (covers(b, a)) return 'account'
  if (covers(a, b)) return 'device'
  return 'ask'
}
