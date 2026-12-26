import { driver } from './sim.js'
import { mystery } from './career.js'
// One sample every 12 simulation steps. Playback interpolates chassis position and heading.
// Replay data stays separate from transferable progress so a full store cannot lose XP.
const fields = ['d', 'x', 'yaw', 'steer', 'air', 'trick', 'hop', 'boost']
const rate = 10
// Practice ghosts last for this tab's current test drive only.
const practice = new Map()
export function recording(track, c, career, rival = null) {
  const key = 'trial.v2.' + track
  let best = null
  try {
    best = career?.testDrive ? practice.get(track) : JSON.parse(localStorage.getItem(key))
  } catch {}
  const localTime = best?.time
  if (rival?.track === track) best = rival
  const history = [],
    ghost = driver(0, best?.color || 0)
  ghost.character = best?.character ?? 0
  ghost.look = Math.min(3, Math.max(0, best?.look | 0))
  if (career && mystery(career, ghost.character)) {
    ghost.character = 0
    ghost.look = 0
  }
  return {
    get time() {
      return best?.time
    },
    record(t) {
      if (history.length < 9000 && t >= history.length / rate)
        history.push(fields.map((k) => Math.round(c[k] * 1000)))
    },
    frame(t) {
      if (!best || t > best.time) return null
      const frame = t * rate,
        index = Math.floor(frame)
      const a = best.data?.[index],
        b = best.data?.[index + 1] || a
      if (!a) return null
      fields.forEach((k, i) => {
        ghost[k] = (a[i] + (b[i] - a[i]) * (frame - index)) / 1000
      })
      return ghost
    },
    share() {
      if (!c.done || history.length >= 9000) return null
      return { character: c.character, color: c.color, look: c.look || 0, time: c.done, track, data: history }
    },
    finish() {
      if (!c.done || localTime <= c.done || history.length >= 9000) return false
      try {
        const run = {
          color: c.color,
          character: c.character,
          look: c.look || 0,
          time: c.done,
          data: history,
        }
        if (career?.testDrive) practice.set(track, run)
        else localStorage.setItem(key, JSON.stringify(run))
        return true
      } catch {
        return false
      }
    },
  }
}
