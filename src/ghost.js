import { driver, palette } from './sim.js'
import { mystery, crew } from './career.js'
import { courses } from './courses.js'
import { ghostRate as rate, trialTiming } from './splits.js'
// One sample every 12 simulation steps. Playback interpolates chassis position and heading.
// Replay data stays separate from transferable progress so a full store cannot lose XP.
const fields = ['d', 'x', 'yaw', 'steer', 'air', 'trick', 'hop', 'boost']
// Validate once when loading, before an incomplete recording can send
// non-finite poses to the renderer or prevent a new best from being saved.
function playable(run) {
  return (
    Number.isFinite(run?.time) &&
    run.time > 0 &&
    run.time <= 900 &&
    Array.isArray(run.data) &&
    run.data.length >= Math.max(2, Math.floor(run.time * rate)) &&
    run.data.length <= 9010 &&
    run.data.every(
      (row) =>
        Array.isArray(row) && fields.every((_, i) => Number.isFinite(row[i]) && Math.abs(row[i]) < 1e8),
    )
  )
}
// Practice ghosts last for this tab's current test drive only.
const practice = new Map()
export function recording(track, c, career, rival = null) {
  const key = 'trial.v2.' + track
  let best = null
  try {
    best = career?.testDrive ? practice.get(track) : JSON.parse(localStorage.getItem(key))
  } catch {}
  if (!playable(best)) best = null
  const localTime = best?.time
  if (rival?.track === track && playable(rival)) best = rival
  const timing = trialTiming(c, courses[track].length, best, !!rival && rival === best)
  const history = [],
    ghost = driver(0, Number.isInteger(best?.color) && palette[best.color] ? best.color : 0)
  ghost.character = Number.isInteger(best?.character) && crew[best.character] ? best.character : 0
  ghost.look = Math.min(3, Math.max(0, best?.look | 0))
  if (career && mystery(career, ghost.character)) {
    ghost.character = 0
    ghost.look = 0
  }
  return {
    timing,
    get time() {
      return best?.time
    },
    record(t) {
      timing.record(t)
      if (history.length < 9000 && t >= history.length / rate)
        history.push(fields.map((k) => Math.round(c[k] * 1000)))
    },
    frame(t) {
      if (!best || !Number.isFinite(t) || t < 0 || t > best.time) return null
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
          splits: timing.stamps,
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
