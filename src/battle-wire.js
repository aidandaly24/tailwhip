import { keyOf } from './party-rules.js'
import { drops, limit, maxShots } from './battle-map.js'

// Centimetres and milliseconds keep the complete world well below the
// room's 8 KiB limit even with all eight seats and a full field of mines.
const cm = (v) => Math.round(v * 100)
const ms = (v) => Math.round(v * 1000)
export function battlePacket(p) {
  return {
    battle: 1,
    time: ms(p.time),
    ended: +p.ended,
    rows: p.ordered.map((c) => {
      const b = c.battle
      return [
        keyOf(c),
        cm(b.x),
        cm(b.z),
        cm(b.y),
        ms(b.a),
        cm(b.speed),
        b.tails,
        b.weapon,
        ms(b.immune),
        ms(b.ram),
        b.out,
        b.by,
        b.victim,
        c.partyPoints,
        ms(c.done),
        cm(c.d),
        cm(c.steer),
        cm(c.yaw),
        cm(c.air),
        ms(c.stun),
        ms(c.boost),
        ms(c.drift),
        ms(c.confirm),
        ms(c.roll),
        c.stats.uses,
        c.gesture,
        ms(c.gestureTime),
        ms(c.landed),
        ms(c.hit),
        c.tier,
        cm(c.rise),
        b.lastHit||0,
      ]
    }),
    drops: p.drops.map((d) => ms(d.ready)),
    shots: p.shots.map((s) => [s.id, s.slot, s.type, cm(s.x), cm(s.z), ms(s.a), ms(s.age), +s.back]),
  }
}

const end = limit * 1000 + 50
// A negative limit allows a signed field.
const bounds = [
  7,
  -5600,
  -5600,
  2400,
  -3142,
  -4000,
  3,
  4,
  3300,
  1200,
  end,
  -7,
  -7,
  24,
  end,
  -500000,
  -100,
  -100,
  1500,
  500,
  1400,
  end,
  600,
  200,
  300,
  32,
  400,
  240,
  400,
  2,
  -3200,
  4,
]
const shotBounds = [2500, 7, 3, -5800, -5800, -3142, 15100, 1]
const uint = (v, n) => Number.isInteger(v) && v >= 0 && v <= n
const rowOK = (a, limits) =>
  Array.isArray(a) &&
  a.length === limits.length &&
  limits.every((n, i) => (n < 0 ? Number.isInteger(a[i]) && Math.abs(a[i]) <= -n : uint(a[i], n)))

export function validBattle(world) {
  if (!world) return
  const { battle, time, ended, rows, shots, drops: timers } = world
  if (
    battle !== 1 ||
    !uint(time, end) ||
    !uint(ended, 1) ||
    !Array.isArray(rows) ||
    rows.length < 2 ||
    rows.length > 8 ||
    !Array.isArray(shots) ||
    shots.length > maxShots ||
    !Array.isArray(timers) ||
    timers.length !== drops.length ||
    !timers.every((t) => uint(t, end + 5300))
  )
    return
  const slots = new Set()
  let total = 0
  for (const row of rows) {
    if (
      !rowOK(row, row?.length===31?bounds.slice(0,-1):bounds) ||
      slots.has(row[0]) ||
      row[11] < -1 ||
      row[12] < -1 ||
      row[10] > time ||
      !!row[10] === !!row[6] ||
      row[14] > time ||
      !!row[14] !== !!ended
    )
      return
    slots.add(row[0])
    total += row[6] + row[13]
  }
  // Every lost tail awards one hit. Reject impossible scores and IDs.
  if (total !== 3 * rows.length || !slots.has(0)) return
  if (rows.some((r) => (r[11] !== -1 && !slots.has(r[11])) || (r[12] !== -1 && !slots.has(r[12])))) return
  if (shots.some((s) => !rowOK(s, shotBounds) || !slots.has(s[1]) || !s[2])) return
  return { battle, time, ended, rows, drops: timers, shots }
}

export function receiveBattle(p, world, seen) {
  if (
    !validBattle(world) ||
    world.rows.length !== p.ordered.length ||
    world.rows.some((r, i) => r[0] !== keyOf(p.ordered[i])) ||
    world.time < ms(p.time)
  )
    return
  p.seen = seen
  p.time = world.time / 1000
  p.ended = !!world.ended
  p.elapsed = 0
  for (const [i, r] of world.rows.entries()) {
    const c = p.ordered[i],
      b = c.battle
    if (c === p.target && !r[6] && b.tails) p.watching = r[11]
    Object.assign(b, {
      x: r[1] / 100,
      z: r[2] / 100,
      y: r[3] / 100,
      a: r[4] / 1000,
      speed: r[5] / 100,
      tails: r[6],
      weapon: r[7],
      immune: r[8] / 1000,
      ram: r[9] / 1000,
      out: r[10],
      by: r[11],
      victim: r[12],
      lastHit:r[31]||0,
    })
    Object.assign(c, {
      v: Math.abs(b.speed),
      partyPoints: r[13],
      done: r[14] / 1000,
      d: r[15] / 100,
      steer: r[16] / 100,
      yaw: r[17] / 100,
      air: r[18] / 100,
      stun: r[19] / 1000,
      boost: r[20] / 1000,
      drift: r[21] / 1000,
      confirm: r[22] / 1000,
      roll: r[23] / 1000,
      gesture: r[25],
      gestureTime: r[26] / 1000,
      landed: r[27] / 1000,
      hit: r[28] / 1000,
      tier: r[29],
      rise: r[30] / 100,
    })
    c.stats.uses = c.shotId = r[24]
    c.driftDir = Math.sign(c.steer)
    c.slide = -b.speed * c.yaw
  }
  p.drops.forEach((d, i) => (d.ready = world.drops[i] / 1000))
  p.shots = world.shots.map(([id, slot, type, x, z, a, age, back]) => ({
    id,
    slot,
    type,
    x: x / 100,
    z: z / 100,
    a: a / 1000,
    age: age / 1000,
    back: !!back,
  }))
}
