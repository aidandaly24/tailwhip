// Fixed, versioned replay format. Only motion data and the driver's chosen
// display name travel in a link. No inventory, room credentials or progress.
export const motionKeys = [
  'd',
  'x',
  'v',
  'yaw',
  'steer',
  'boost',
  'air',
  'hop',
  'trick',
  'drift',
  'stun',
  'whip',
  'whipDir',
  'emote',
  'emoteTime',
  'tier',
  'exitPerfect',
  'giant',
  'shield',
  'fusionID',
  'fusionTime',
  'iced',
  'hit',
  'reaction',
  'reactionTime',
  'wave',
  'parry',
  'paint',
  'fireTime',
  'shot',
  'shotD',
  'shotX',
  'signatureID',
  'signatureTime',
  'openTime',
  'blink',
  'surfFlash',
  'heading',
  'driftDir',
  'slide',
  'driftAge',
  'chain',
  'hopTime',
  'driftExit',
  'yawRate',
  'switchTime',
  'switchType',
  'gateD',
  'gateX',
]
const max = [
  6900, 18, 60, 1.7, 1, 8, 20, 2, 1, 12, 3, 0.42, 1, 15, 4, 3, 1, 12, 14, 8, 2, 4, 1, 12, 3, 1, 1, 1.3, 2, 7,
  1e4, 18, 12, 2, 6, 1, 1, 1.5, 1, 16, 15, 24, 1, 2, 9, 15, 15, 10000, 18,
]
const min = {
  d: -50,
  x: -18,
  heading: -1.5,
  driftDir: -1,
  slide: -16,
  yawRate: -9,
  gateX: -18,
  yaw: -1.7,
  steer: -1,
  whipDir: -1,
  shotD: -100,
  shotX: -18,
}
const ints = new Set([
  'whipDir',
  'tier',
  'fusionID',
  'shot',
  'reaction',
  'signatureID',
  'emote',
  'driftDir',
  'switchType',
])
export const motionScale = motionKeys.map((k) => (ints.has(k) ? 1 : k === 'd' || k === 'shotD' ? 100 : 1000))
const limit = (n, k) => Math.min(max[k], Math.max(min[motionKeys[k]] || 0, Number.isFinite(+n) ? +n : 0))
export const encodeFrame = (c) =>
  motionKeys.map((key, j) => Math.round(limit(c[key] || 0, j) * motionScale[j]))
export const momentName = (s) =>
  String(s || '')
    .replace(/[^A-Za-z0-9 ._-]/g, '')
    .trim()
    .slice(0, 14)
export const captions = [
  'Final stretch',
  'Photo finish',
  'Tailwhip',
  'Near miss',
  'Overtake',
  'Line boost',
  'Rival pass',
  'Crash reel',
  'Power play',
  'Drift line',
  'Trick landing',
  'Payback',
]
const valid = (n, a, b) => Number.isInteger(n) && n >= a && n <= b
export function cleanMoment(m) {
  if (
    !m ||
    m.version !== 1 ||
    !valid(m.track, 0, 11) ||
    !valid(m.title, 0, captions.length - 1) ||
    !valid(m.length, 240, 5000) ||
    !valid(m.gap, 0, 7200000) ||
    !valid(m.focus, 0, 3) ||
    !valid(m.side, -1, 1) ||
    !Array.isArray(m.cars) ||
    m.cars.length < 1 ||
    m.cars.length > 4 ||
    m.focus >= m.cars.length ||
    !Array.isArray(m.frames) ||
    m.frames.length !== 61 ||
    !valid(m.day, 0, 100000) ||
    !valid(m.start, 0, 7200e3)
  )
    return null
  for (const spec of m.cars)
    if (!Array.isArray(spec) || spec.length !== 4 || !spec.every((v, i) => valid(v, 0, i < 2 ? 11 : 3)))
      return null
  for (const frame of m.frames) {
    if (!Array.isArray(frame) || frame.length !== m.cars.length) return null
    for (const car of frame) {
      if (
        !Array.isArray(car) ||
        car.length !== motionKeys.length ||
        car.some((v, j) => !valid(v, (min[motionKeys[j]] || 0) * motionScale[j], max[j] * motionScale[j]))
      )
        return null
    }
  }
  return {
    version: 1,
    track: m.track,
    title: m.title,
    length: m.length,
    focus: m.focus,
    gap: m.gap,
    start: m.start,
    day: m.day,
    name: (typeof m.name === 'string' && momentName(m.name)) || 'Racer',
    side: m.side || 1,
    cars: m.cars,
    frames: m.frames,
  }
}
