import { shove, trace } from './lines.js'
// Optional tail keeps the original 52-value wire format for legacy states.
// Times use milliseconds, positions use centimeters with a positive bias.
function extras(c) {
  if (!(
    c.whip ||
    c.paint ||
    c.fusionTime ||
    c.fireTime ||
    c.glacier ||
    c.vortex ||
    c.stampede ||
    c.switchTime ||
    c.emoteTime ||
    c.surfFlash
  ))
    return []
  const ms = (t) => Math.round((t || 0) * 1000)
  return [
    ms(c.whip),
    (c.whipDir || 0) + 1,
    ms(c.paint),
    c.fusionID || 0,
    ms(c.fusionTime),
    ms(c.fireTime),
    ms(c.glacier),
    Math.round(100 * (100 + (c.iceD || 0))),
    Math.round(100 * (18 + (c.iceX || 0))),
    ms(c.vortex),
    ms(c.stampede),
    ms(c.switchTime),
    c.switchType || 0,
    ms(c.emoteTime),
    c.emote || 0,
    ms(c.surfFlash),
  ]
}

export function unpackExtra(c, state, age, dt, cars, competitive) {
  const timer = (i) => Math.max(0, (state[i] || 0) / 1000 - age)
  const old = c.whip
  c.whip = timer(52)
  c.whipDir = (state[53] || 1) - 1
  c.fusionID = state[55] || 0
  c.fusionTime = timer(56)
  c.emote = state[66] || 0
  c.emoteTime = timer(65)
  if (competitive) return
  c.paint = timer(54)
  c.fireTime = timer(57)
  c.glacier = timer(58)
  c.iceD = state[59] / 100 - 100 || 0
  c.iceX = state[60] / 100 - 18 || 0
  c.vortex = timer(61)
  c.stampede = timer(62)
  c.switchTime = timer(63)
  c.switchType = state[64] || 0
  c.surfFlash = timer(67)
  if (c.whip && !old) for (const t of cars) if (t.local) shove(c, t)
  trace(c, dt)
}
import { netFields, deck } from './items.js'
const fmt = (n) => Math.round(n * 1000) / 1000
export function pack(c) {
  return [
    c.d,
    c.x,
    c.v,
    c.yaw,
    c.boost,
    c.done,
    c.steer,
    c.shield,
    c.comet,
    c.stun,
    c.attackSeq,
    c.effect,
    c.mask,
    c.castTime,
    ...netFields.map((k) => (k === 'loot' ? deck.indexOf(c.item) + 1 : Number(c[k]) || 0)),
    ...['slides', 'hits', 'tricks', 'clean'].map((k) => Math.min(1000, c.stats[k] || 0)),
    ...extras(c),
  ].map(fmt)
}
