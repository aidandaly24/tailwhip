// Style is a local race score, never a kart attribute. Keep it out of ghosts,
// network snapshots, ranked verification and the player's XP calculation.
const scores = new WeakMap()
export const comboSeconds = 3.5
export function styleFor(c) {
  return scores.get(c)
}
export function startStyle(c) {
  const score = {
    total: 0,
    best: 0,
    multi: 0,
    points: 0,
    expires: 0,
    phase: '',
    label: '',
    last: { ...c.stats },
  }
  scores.set(c, score)
  return score
}

// Observe after the collision step. A clean exit also increments slides,
// and a strong one can increment perfect and chains on that same tick.
export function scoreStyle(c, time) {
  const s = scores.get(c)
  if (!s) return
  const a = c.stats,
    b = s.last
  const points =
    (a.slides - b.slides) * 50 +
    (a.clean - b.clean) * 50 +
    (a.perfect - b.perfect) * 25 +
    (a.chains - b.chains) * 50 +
    (a.tricks - b.tricks) * 150 +
    (a.parries - b.parries) * 125 +
    (a.drafts - b.drafts) * 75
  if (points) Object.assign(b, a)

  // The brief 0.089 suspension hit is also set on a perfect trick landing.
  const crashed = c.hit > 0.09 || c.stun || c.rail || c.iced
  if (s.multi && (crashed || time >= s.expires)) settle(s, time, crashed)
  if (points > 0 && !crashed) {
    s.multi = Math.min(5, s.multi + 1)
    s.points += s.multi * points
    s.expires = time + comboSeconds
    s.phase = 'live'
    s.label = 'Style ×' + s.multi + ' · ' + s.points
  }
  if (c.done && s.multi) settle(s, time, false)
  if (!s.multi && time >= s.expires) s.phase = ''
}

function settle(s, time, lost) {
  if (!lost) {
    s.total += s.points
    s.best = Math.max(s.best, s.multi)
  }
  s.phase = lost ? 'lost' : 'banked'
  s.label = lost ? 'Style lost' : 'Banked +' + s.points
  s.expires = time + 1.05
  s.points = s.multi = 0
}
