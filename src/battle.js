import { keyOf } from './party-rules.js'
import { difficulty } from './difficulty.js'
import { deck } from './items.js'
import {
  ground,
  circle,
  limit,
  pads,
  polar,
  radius,
  drops,
  towers,
  blocked,
  maxShots,
  bearing,
  turn,
  clamp,
} from './battle-map.js'

const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const aim = (a, b) => turn(bearing(b.x - a.x, b.z - a.z) - a.a)
const cooldowns = ['boost', 'stun', 'hit', 'confirm', 'landed', 'gestureTime', 'roll']
const timers = ['immune', 'ram', 'jump', 'reload']
const weapons = ['', 'hook', 'mine', 'pulse', 'nitro']

// One captain rolls the drops and resolves collisions. Guests never choose
// their item, victim, position or score. A seed makes simulations replayable.
export function startBattle(p, seed = Math.floor(Math.random() * 0x100000000)) {
  p.seed = seed >>> 0
  p.deadline = limit
  p.shots = []
  p.serial = 0
  p.drops = drops.map(({ x, z }) => ({ x, z, ready: 0, y: ground(x, z) }))
  for (const [i, c] of p.ordered.entries()) {
    const a = (i * circle) / p.ordered.length
    const spot = polar(a, 43)
    c.battle = {
      ...spot,
      y: ground(spot.x, spot.z),
      a: turn(a + Math.PI),
      speed: 0,
      tails: 3,
      weapon: 0,
      immune: 0,
      ram: 0,
      jump: 0,
      reload: 0,
      out: 0,
      by: -1,
      victim: -1,
      brain: { next: 0 },
    }
    c.v = c.d = c.steer = c.x = 0
  }
}

function random(p) {
  p.seed = (Math.imul(p.seed, 1664525) + 1013904223) >>> 0
  return p.seed / 4294967296
}

// Last survivor wins. At the horn, compare tails then tags. Among knocked
// out karts surviving longer matters first. Identical scores share a place.
export function compareBattle(c, d) {
  const a = c.battle,
    b = d.battle
  return b.tails - a.tails || b.out - a.out || d.partyPoints - c.partyPoints
}
export function battleFocus(p) {
  if (p.target.battle.tails) return p.target
  const alive = p.ordered.filter((c) => c.battle.tails > 0)
  return alive.find((c) => keyOf(c) === p.watching) || alive.sort(compareBattle)[0] || p.target
}
export function switchFocus(p) {
  const alive = p.ordered.filter((c) => c.battle.tails > 0)
  if (!alive.length || p.target.battle.tails) return
  p.watching = keyOf(alive[(alive.indexOf(battleFocus(p)) + 1) % alive.length])
}
export function endBattle(p) {
  if (p.ordered.filter((c) => c.battle.tails && !c.done).length > 1 && p.time < limit - 1e-6) return
  p.ended = true
  for (const c of p.ordered) c.done = Math.max(0.001, p.time)
}

function hit(p, attacker, victim, weapon=4) {
  const b = victim.battle
  if (!b.tails || b.immune > 0 || victim === attacker) return false
  b.tails--
  b.lastHit=weapon
  b.immune = 3.15
  b.ram = 0
  b.speed *= 0.48
  b.by = keyOf(attacker)
  victim.stun = 0.42
  victim.hit = 0.32
  victim.boost = victim.drift = 0
  if (!b.tails) {
    b.out = Math.max(1, Math.round(p.time * 1000))
    b.speed = victim.v = b.weapon = 0
    if (victim === p.target) p.watching = b.by
  }
  attacker.partyPoints++
  attacker.battle.victim = keyOf(victim)
  attacker.confirm = 0.55
  attacker.stats.hits++
  return true
}

function throwAngle(p, c, rear) {
  const b = c.battle,
    a = b.a + (rear ? Math.PI : 0)
  let angle = a,
    best = 0.29
  // Lead a nearby rival a little only if already in the firing cone.
  for (const other of p.ordered) {
    const t = other.battle
    if (other === c || !t.tails || t.immune || blocked(b, t)) continue
    const d = distance(b, t),
      error = Math.abs(turn(bearing(t.x - b.x, t.z - b.z) - a))
    if (d > 38 || error + 0.002 * d >= best) continue
    best = error + 0.002 * d
    const lead = t.speed * Math.min(d / 59, 0.43)
    const h = bearing(t.x - b.x + lead * Math.sin(t.a), t.z - b.z - lead * Math.cos(t.a))
    angle = a + clamp(turn(h - a), -0.48, 0.48)
  }
  return turn(angle)
}

function fire(p, c, rear) {
  const b = c.battle,
    type = b.weapon
  b.weapon = 0
  b.reload = 1.1
  c.roll = 0
  c.stats.uses++
  c.gesture = deck.indexOf(weapons[type]) + 1
  c.gestureTime = 0.32
  c.shotId++
  if (type === 4) {
    b.ram = 1.12
    c.boost = 1.12
    return
  }
  const a = type === 1 ? throwAngle(p, c, rear) : b.a
  const offset = type === 2 ? -2.25 : type === 1 ? 0.65 : 0
  let x = b.x + Math.sin(a) * offset,
    z = b.z - Math.cos(a) * offset
  if (Math.hypot(x, z) > radius - 0.6 || blocked(b, { x, z }, 0.45)) {
    x = b.x
    z = b.z
  }
  if (p.shots.length >= maxShots) {
    const oldestMine = p.shots.findIndex((s) => s.type === 2)
    p.shots.splice(Math.max(0, oldestMine), 1)
  }
  p.shots.push({ id: ++p.serial, slot: keyOf(c), type, x, z, a, age: 0, mask: 0, back: false })
}

function shots(p, dt) {
  for (let i = p.shots.length - 1; i >= 0; i--) {
    const s = p.shots[i],
      owner = p.ordered.find((c) => keyOf(c) === s.slot)
    const b = owner.battle
    s.age += dt
    let spent = false,
      reach
    if (s.type === 2) {
      if (s.age < 0.32) continue
      spent = s.age > 15
      reach = 2.45
    } else if (s.type === 1) {
      if (s.age > 0.66 || Math.hypot(s.x, s.z) > radius - 1) s.back = true
      if (s.back) {
        if (distance(s, b) < 1.7) spent = true
        s.a = bearing(b.x - s.x, b.z - s.z)
      }
      const step = (s.back ? 58 : 49) * dt
      s.x += Math.sin(s.a) * step
      s.z -= Math.cos(s.a) * step
      if (blocked(s, s, 0.4)) {
        s.x -= Math.sin(s.a) * step
        s.z += Math.cos(s.a) * step
        if (s.back) spent = true
        s.back = true
      }
      spent ||= s.age > 2.35
      reach = 2.25
    } else {
      spent = s.age > 0.36
      reach = 1.6 + s.age * 26
    }
    if (!spent)
      for (const c of p.ordered) {
        const t = c.battle,
          mask = 1 << keyOf(c)
        if (c === owner || !t.tails || s.mask & mask || distance(s, t) > reach) continue
        if (s.type === 3 ? blocked(s, t) : c.air > (s.type === 1 ? 2.2 : 1.05)) continue
        if (hit(p, owner, c, s.type)) {
          s.mask |= mask
          if (s.type === 2) {
            spent = true
            break
          }
        }
      }
    if (spent) p.shots.splice(i, 1)
  }
}

function pickup(p, c) {
  const b = c.battle
  if (b.weapon || b.reload || c.air > 2.2 || c.stun) return
  for (const drop of p.drops) {
    if (drop.ready > p.time || distance(drop, b) > 2.55) continue
    const roll = random(p)
    b.weapon = roll < 0.4 ? 1 : roll < 0.64 ? 2 : roll < 0.81 ? 3 : 4
    c.roll = 0.18
    drop.ready = p.time + 3.1 + random(p) * 2.1
    break
  }
}

function constrain(b) {
  const d = Math.hypot(b.x, b.z)
  if (d > radius - 1.22) {
    b.x *= (radius - 1.22) / d
    b.z *= (radius - 1.22) / d
    bounce(b, -b.x, -b.z, true)
  }
  for (const t of towers) {
    const dx = b.x - t.x,
      dz = b.z - t.z,
      gap = Math.hypot(dx, dz)
    if (gap >= t.r + 1.08) continue
    b.x = t.x + (gap ? dx / gap : 1) * (t.r + 1.08)
    b.z = t.z + (gap ? dz / gap : 0) * (t.r + 1.08)
    bounce(b, b.x - t.x, b.z - t.z)
  }
}

function bounce(b, x, z, outer = false) {
  const normal = bearing(x, z),
    dir = b.speed < 0 ? Math.PI : 0
  const approach = turn(b.a + dir - normal)
  if (Math.abs(approach) < Math.PI / 2) return
  const force = -Math.cos(approach)
  // The padded outer wall kicks glancing blows back into play.
  // A shallow bounce off an inner island still lets you skim its edge.
  const deflect = outer ? 1.25 - force * 0.84 : 1.47 - force * 0.71
  b.a = turn(normal + Math.sign(approach) * deflect - dir)
  b.speed *= 1 - 0.4 * force
}

function move(p, c, keys, dt) {
  const b = c.battle
  for (const k of timers) b[k] = Math.max(0, b[k] - dt)
  for (const k of cooldowns) c[k] = Math.max(0, c[k] - dt)
  const gas = keys.gas,
    brake = !!keys.brake
  c.braking = brake
  c.heldDrift = !!keys.drift
  c.steer += ((keys.steer || 0) - c.steer) * (1 - Math.exp(-18 * dt))
  const sliding = keys.drift && Math.abs(c.steer) > 0.18 && b.speed > 8 && !c.stun && !brake
  if (sliding) {
    c.drift += dt
    c.driftDir = Math.sign(c.steer)
  } else {
    if (c.drift > 0.48 && !c.stun && !brake) {
      c.boost = Math.max(c.boost, Math.min(0.74, 0.21 + c.drift * 0.33))
      c.stats.slides++
    }
    c.drift = 0
  }
  c.tier = c.drift > 1.25 ? 2 : c.drift > 0.48 ? 1 : 0
  if (keys.use && !c.heldUse && b.weapon && !c.stun) fire(p, c, keys.rear)
  // A hit on the firing tick must not leave a CPU or held button
  // latched forever. Allow one shot when steering control returns.
  c.heldUse = !!keys.use && !c.stun
  const top = keys.top || 24
  const target = c.stun
    ? 3
    : brake
      ? -10
      : b.ram
        ? 37
        : c.boost
          ? 31
          : gas
            ? top * (sliding ? 0.87 : 1 - Math.abs(c.steer) * 0.06)
            : 0
  const acceleration = brake || c.stun ? 39 : b.ram || c.boost ? 44 : gas ? 18 : 9
  b.speed += clamp(target - b.speed, -acceleration * dt, acceleration * dt)
  const yaw = (sliding ? 2.87 : 2.08) * (c.stun ? 0.24 : c.air ? 0.62 : 1)
  b.a = turn(b.a + yaw * c.steer * dt * (b.speed < -0.5 ? -1 : 1))
  c.yaw += ((sliding ? 0.38 : 0.062) * c.steer - c.yaw) * (1 - Math.exp(-8 * dt))
  c.slide = -b.speed * c.yaw
  b.x += Math.sin(b.a) * b.speed * dt
  b.z -= Math.cos(b.a) * b.speed * dt
  constrain(b)
  c.v = Math.abs(b.speed)
  c.d += b.speed * dt
  const floor = ground(b.x, b.z)
  if (!b.jump && !c.air && b.speed > 10) {
    for (const pad of pads) {
      if (distance(b, pad) > 2.95 || Math.cos(b.a - pad.a) > -0.48) continue
      b.jump = 1.3
      c.rise = 12.8
      c.boost = Math.max(c.boost, 0.88)
      break
    }
  }
  if (c.rise || c.air) {
    c.rise -= 22 * dt
    b.y += c.rise * dt
    c.air = Math.max(0, b.y - floor)
    if (!c.air) {
      c.rise = 0
      c.landed = 0.22
    }
  }
  if (!c.air) b.y = floor
  pickup(p, c)
}

function contact(p, c, d) {
  const b = c.battle,
    t = d.battle
  const dx = t.x - b.x,
    dz = t.z - b.z,
    gap = Math.hypot(dx, dz)
  if (gap >= 2.25 || Math.abs(b.y - t.y) > 1.6) return
  const dx2 = (gap ? dx / gap : 1) * (2.25 - gap) * 0.5
  const dz2 = (gap ? dz / gap : 0) * (2.25 - gap) * 0.5
  b.x -= dx2
  b.z -= dz2
  t.x += dx2
  t.z += dz2
  constrain(b)
  constrain(t)
  if (b.ram && t.ram) {
    b.ram = t.ram = 0
    b.speed = t.speed = 12
  } else {
    // A pass, scrape or rear-end crash cannot steal a tail. The nose of
    // the powered kart must be travelling into the other kart.
    const forward=(k,x,z)=>k.ram>0&&k.speed>6&&(Math.sin(k.a)*x-Math.cos(k.a)*z)>gap*.46
    if(forward(b,dx,dz)&&hit(p,c,d))b.ram=0
    else if(forward(t,-dx,-dz)&&hit(p,d,c))t.ram=0
  }
}

export function battleStep(p, dt, keys) {
  if (p.ended || !p.primary) return
  p.time += dt
  for (const c of p.ordered) if (c.battle.tails) move(p, c, keys(c), dt)
  for (let i = 0; i < p.ordered.length; i++) {
    const c = p.ordered[i]
    for (let j = i + 1; j < p.ordered.length; j++) {
      const d = p.ordered[j]
      if (c.battle.tails && d.battle.tails) contact(p, c, d)
    }
  }
  shots(p, dt)
  endBattle(p)
}

// The CPU uses the same turn rate, drift, pickup radius and shots as
// players. It commits to a target for a short interval to avoid oscillation.
export function battleBot(p, c, level) {
  const b = c.battle,
    brain = b.brain,
    skill = difficulty(level).skill
  if (!brain.route || (p.time > brain.cruise && brain.used !== c.stats.uses)) {
    // Regroup on the ring between attacks. Stagger approaches so the
    // whole grid doesn't fire into the spawn pile on the same frame.
    brain.used = c.stats.uses
    brain.cruise = p.time + (c.stats.uses ? 3.4 - skill * 0.69 : keyOf(c) % 3 ? 1.7 : 0) + random(p) * 1.65
    const spin = keyOf(c) % 2 ? -1 : 1
    brain.route = polar(bearing(b.x, b.z) + spin * (0.75 + random(p) * 0.7), 40 + random(p) * 8)
    brain.next = 0
  }
  if (p.time >= brain.next || !brain.goal || brain.item !== b.weapon) {
    brain.next = p.time + 0.22 + random(p) * 0.18 - skill * 0.04
    brain.item = b.weapon
    brain.error = (random(p) - 0.5) * (0.38 - skill * 0.12)
    const armed = b.weapon || b.ram
    let best = Infinity
    const options = armed ? p.ordered : p.drops
    for (const o of options) {
      const t = armed ? o.battle : o
      if (armed ? c === o || !t.tails : t.ready > p.time) continue
      const d = distance(b, t)
      const cost =
        d +
        Math.abs(aim(b, t)) * 7 +
        (t.immune ? 20 : 0) +
        (blocked(b, t, 1) ? 9 : 0) +
        (brain.goal === t ? -5 : 0) +
        random(p) * 3
      if (cost < best) {
        best = cost
        brain.goal = t
      }
    }
    if (!isFinite(best)) brain.goal = { x: 0, z: 0 }
    if (b.weapon && !brain.armed) brain.armed = p.time
    if (!b.weapon) brain.armed = 0
  }
  const cruise = !b.ram && p.time < brain.cruise
  const t = cruise ? brain.route : brain.goal,
    d = distance(b, t),
    a = aim(b, t)
  if (cruise && d < 5) brain.cruise = p.time
  let angle = a
  // Intercept a moving opponent instead of chasing its exhaust all the
  // way around the ring. Cut inside when the target will reach the wall.
  if (!cruise && t.speed && !t.out) {
    const lead = t.speed * Math.min(d / (b.weapon === 1 ? 59 : 32), 0.54 + skill * 0.11)
    const x = t.x + Math.sin(t.a) * lead,
      z = t.z - Math.cos(t.a) * lead
    const scale = Math.min(1, (radius - 6) / (Math.hypot(x, z) || 1))
    angle = aim(b, { x: x * scale, z: z * scale })
  }
  // Aim at a tangent around the nearest island in the driving line.
  for (const tower of towers) {
    const h = distance(b, tower)
    if (h > Math.min(17, d + 1)) continue
    const away = aim(b, tower),
      side = turn(angle - away)
    const cone = Math.asin(Math.min(1, 7.3 / h))
    if (Math.abs(side) < cone) angle = turn(away + (side < 0 ? -1 : 1) * (cone + 0.12))
  }
  if (Math.hypot(b.x, b.z) > radius - 6 && Math.abs(aim(b, { x: 0, z: 0 })) > 1.53)
    angle = aim(b, { x: 0, z: 0 })
  if (skill >= 1)
    for (const s of p.shots) {
      if (s.type !== 2 || s.slot === keyOf(c) || distance(s, b) > 9) continue
      const angleToMine = aim(b, s)
      if (Math.abs(angleToMine) < 0.46) angle = angleToMine > 0 ? -0.85 : 0.85
    }
  const behind = Math.abs(a) > Math.PI - 0.36
  const clear = !t.immune && !blocked(b, t)
  const ready = !c.stun && !cruise && brain.armed && p.time - brain.armed > 1.25 - skill * 0.27
  const use =
    ready &&
    (p.time - brain.armed > 6 ||
      (b.weapon === 1
        ? d < 32 && clear && (Math.abs(a + brain.error) < 0.3 || behind)
        : b.weapon === 2
          ? (d < 13 && Math.abs(a) > 1.6) || p.time - brain.armed > 2.8
          : b.weapon === 3
            ? d < 8.4 && clear
            : b.weapon === 4 && d < 19 && clear && Math.abs(a) < 0.46))
  const turning = Math.abs(angle) > 1.12
  // Slow enough to turn inside a missed pickup instead of orbiting it.
  const pivot = !cruise && !b.weapon && !b.ram && d < 10 && turning
  return {
    gas: true,
    steer: clamp(angle * 1.85, -1, 1),
    drift: turning && !pivot && b.speed > 12,
    top: pivot ? 3.5 : turning ? 10.8 : (18.4 + skill * 2.15) * (d < 9 && Math.abs(angle) > 0.53 ? 0.65 : 1),
    use,
    rear: behind,
    ai: true,
  }
}
