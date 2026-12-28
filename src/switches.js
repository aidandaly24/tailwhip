import { courseId, L, shortcuts } from './courses.js'
import { sites } from './sector-plan.js'

const names = [
  ['Blast the pass', 'Avalanche!', 'Cut left', 'BLAST'],
  ['Raise bridge', 'Bridge raised!', 'Jump left', 'LIFT'],
  ['Grapple heli', 'Air tow!', 'Heli boost', 'TOW'],
  ['Open canopy', 'Canopy open!', 'Green lane', 'OPEN'],
  ['Reverse gravity', 'Gravity off!', 'Moon jump', 'FLIP'],
  ['Divert lava', 'Lava diverted!', 'Cooled lane', 'VENT'],
  ['Smash window', 'Dinner rush!', 'Diner cut', 'NOODLES'],
  ['Stop press', 'Press stalled!', 'Press clear', 'STOP'],
  ['Call manta', 'Surf the wake!', 'Ride wake', 'CALL'],
  ['Open canyon', 'Canyon open!', 'Canyon cut', 'OPEN'],
  ['Break ice', 'Ice broken!', 'Aurora jump', 'BREAK'],
  ['Raise deck', 'Deck raised!', 'Deck clear', 'LIFT'],
]
export function switchSite(id = courseId) {
  const u = sites[id],
    cut = shortcuts[0]
  const cafe = id === 6,
    heli = id === 2,
    gate = id === 9
  const lane = cafe
    ? 9.2
    : gate
      ? -9.2
      : id === 1
        ? -2.98
        : id === 5
          ? 3.6
          : id === 11
            ? -3.5
            : id % 2
              ? 3.12
              : -3.12
  const end = cafe || gate ? cut.start + 62 : u.d
  const d = cafe ? cut.start + 32 : gate ? cut.start - 26 : end - (id === 0 ? 103 : 67)
  const [name, message, hint, label] = names[id]
  return {
    id,
    d,
    end,
    lane,
    x: cafe ? 9.2 : id === 0 || gate ? -4.48 : id % 2 ? 4.48 : -4.48,
    name,
    message,
    hint,
    label,
    cafe,
    heli,
  }
}
const local = (d) => ((d % L) + L) % L
export function board(c, cars) {
  if (c.trial || c.competitive) return 0
  let now = 0
  for (const o of cars)
    if (!o.offline && o.switchType === courseId + 1 && o.switchTime > now) now = o.switchTime
  return now
}
export function nextSwitch(c) {
  if (c.trial || c.competitive || c.done || c.d < 0) return null
  const s = switchSite(),
    z = local(c.d),
    left = s.d - z
  const active = c.openTime > 0
  if (!active && left > 0 && left < Math.max(77, c.v * 2.46)) {
    const name = s.heli && c.item !== 'hook' ? 'Tow pad' : s.name
    return { name, x: s.x, distance: Math.ceil(left), turn: s.d, label: name }
  }
  if (active && z < s.end && s.end - z < 122)
    return {
      name: s.hint,
      x: s.id === 0 ? -9.1 : s.lane,
      distance: Math.ceil(s.end - z),
      turn: s.end,
      label: s.message,
    }
  return null
}
export function setSwitch(c, notify) {
  const s = switchSite()
  if (c.trial || c.competitive || c.done || c.switchTime > 0) return
  c.switchTime = c.openTime = 5
  c.switchType = courseId + 1
  c.stats.switches++
  notify(s.message)
}
export function hitSupport(c, lastD, notify) {
  if (c.trial || c.competitive || c.openTime || !c.shot || !(c.shotV > 0)) return
  const s = switchSite()
  if (local(s.d - lastD) > c.shotD - lastD || Math.abs(c.shotX - s.x) > 1.95) return
  c.shot = 0
  c.clash = 0.44
  c.clashD = c.shotD
  c.clashX = c.shotX
  c.clashVictim = c.clashShot = 0
  setSwitch(c, notify)
}
export function tow(c) {
  if (courseId !== 2 || c.trial || c.competitive || Math.abs(local(c.d) - sites[2].d) > 105) return false
  setSwitch(c, () => {})
  c.heliPull = 1.64
  c.v = Math.min(49, c.v + 8)
  c.boost = Math.max(c.boost, 2.4)
  c.air = Math.max(0.34, c.air)
  c.rise = 8.4
  return true
}
export function runSwitch(c, last, notify) {
  if (c.trial || c.competitive || c.stun || c.done || c.d <= last) return
  const s = switchSite(),
    near = Math.abs(c.x - s.x)
  const crossed = local(s.d - last) < c.d - last
  const flick = c.whip && Math.abs(local(c.d) - s.d) < 4 && near < 4.68
  if (!c.openTime && ((crossed && near < 1.48 && c.air < 0.75) || flick)) {
    if (s.cafe && c.v < 23 && !flick) {
      c.v *= 0.7
      c.slide -= 4
      notify('Smash at 85 km/h')
    } else {
      setSwitch(c, notify)
      if (s.heli) {
        c.boost = Math.max(c.boost, 1.5)
        c.heliPull = 1.12
      }
    }
  }
  if (!c.openTime || local(s.end - last) >= c.d - last) return
  if ((s.id === 4 || s.id === 10) && Math.abs(c.x - s.lane) < 2.45) {
    c.air = 0.38
    c.rise = s.id === 4 ? 7.6 : 9.6
    c.trick = c.hop = c.hopTime = 0
    notify(s.hint + '!')
  } else if (s.id === 8) {
    // The manta lifts above the road. Its illuminated slipstream follows
    // the centre channel rather than the ordinary crossing lane.
    if (Math.abs(c.x) < 2.8) {
      c.boost = Math.max(c.boost, 2.25)
      c.v = Math.min(49, c.v + 6)
      c.stats.surfs++
      c.surfFlash = 0.64
      notify('Manta wake!')
    }
  } else if (s.id !== 1 && Math.abs(c.x - (s.id === 0 ? -9.1 : s.lane)) < 2.65) {
    c.boost = Math.max(c.boost, 1.96)
    c.v = Math.min(49, c.v + 4.2)
    if (s.cafe || s.id === 9) c.warp = 17
    notify(s.hint + '!')
  }
}
