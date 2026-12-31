import { test } from 'node:test'
import assert from 'node:assert/strict'
import { driver } from '../src/sim.js'
import { raceMetrics } from '../src/diagnostics.js'
import { selectCourse } from '../src/courses.js'
import { battleId } from '../src/party-rules.js'
import {
  party,
  partyKeys,
  partyStandings,
  sendPad,
  remotePad,
  exportParty,
  adoptParty,
} from '../src/party.js'
import { battleBot, battleFocus, battleStep, compareBattle, startBattle, switchFocus } from '../src/battle.js'
import { ground, limit, maxShots, radius, towers } from '../src/battle-map.js'
import { validBattle } from '../src/battle-wire.js'
import { partyEnvelope } from '../server/party.js'

selectCourse(0)

function arena(n = 2, slot = null, seed = 77) {
  const grid = Array.from({ length: n }, (_, i) => i)
  if (slot) grid.unshift(...grid.splice(slot, 1))
  const cars = grid.map((key, i) => Object.assign(driver(i), { slot: key, gridNo: key, bot: false }))
  const p = party(battleId, cars, slot === null ? null : { slot, members: [] })
  startBattle(p, seed)
  return p
}

function place(c, x, z, a = 0) {
  Object.assign(c.battle, { x, z, a, y: ground(x, z), speed: 0 })
}

const idle = () => ({})
function run(p, seconds, keys = idle) {
  for (let tick = 0; tick < Math.round(seconds * 120); tick++) battleStep(p, 1 / 120, keys)
}

function use(p, weapon, rear = false) {
  p.target.battle.weapon = weapon
  run(p, 1 / 120, (c) => ({ use: c === p.target, rear }))
}

test('party analytics count the arena separately from the last selected circuit', () => {
  const sent = []
  const metrics = raceMetrics((keys) => sent.push(...keys))
  metrics.start('friends', 5, 2, battleId)
  metrics.finish()
  assert(sent.includes('party_' + battleId) && sent.includes('finish_friends'))
  assert(!sent.some((key) => key.startsWith('track_')))
})

test('Sunset Key fits every private grid and offers 24 reachable respawning pickups', () => {
  for (let size = 2; size <= 8; size++) {
    const p = arena(size)
    assert.equal(p.drops.length, 24)
    for (const c of p.cars) {
      const b = c.battle
      assert.equal(b.tails, 3)
      assert.equal(b.weapon, 0)
      assert.equal(b.y, ground(b.x, b.z))
      for (const other of p.cars)
        if (c !== other) assert(Math.hypot(b.x - other.battle.x, b.z - other.battle.z) > 10)
    }
    for (const d of p.drops) {
      assert(Math.hypot(d.x, d.z) < radius - 1.22)
      for (const t of towers) assert(Math.hypot(d.x - t.x, d.z - t.z) > t.r + 1.08)
    }
  }
  const p = arena()
  const c = p.target,
    [first, second] = p.drops
  place(c, first.x, first.z)
  run(p, 0.1)
  const held = c.battle.weapon
  assert(held >= 1 && held <= 4)
  assert(first.ready > 3.1 && first.ready < 5.3)
  place(c, second.x, second.z)
  run(p, 0.2)
  assert.equal(second.ready, 0)
  assert.equal(c.battle.weapon, held)
  place(c, first.x, first.z)
  use(p, held)
  run(p, 0.6)
  assert.equal(c.battle.weapon, 0)
  place(c, first.x, first.z)
  const old = first.ready
  run(p, old - p.time - 0.05)
  assert.equal(c.battle.weapon, 0)
  run(p, 0.1)
  assert(c.battle.weapon > 0 && first.ready > old)
})

test('boomerangs can hit on the outward or return path and only once per rival', () => {
  const p = arena(3),
    [c, straight, late] = p.cars
  place(c, 0, 0)
  place(straight, 0, -12)
  use(p, 1)
  run(p, 0.7)
  assert.equal(straight.battle.tails, 2)
  assert(p.shots[0].back)
  place(late, 0, -21)
  run(p, 1)
  assert.equal(p.shots.length, 0)
  assert.equal(late.battle.tails, 2)
  assert.equal(straight.battle.tails, 2)
  assert.equal(c.partyPoints, 2)
  assert.equal(c.battle.tails, 3)
  const q = arena()
  place(q.cars[0], 0, 0)
  place(q.cars[1], 0, 15)
  use(q, 1, true)
  run(q, 0.39)
  assert.equal(q.cars[1].battle.tails, 2)
})

test('a mine arms behind its owner, ignores the owner, expires and detonates once', () => {
  const p = arena(3),
    [owner, a, b] = p.cars
  place(owner, 0, 0)
  use(p, 2)
  assert.equal(p.shots[0].z, 2.25)
  place(a, 1.25, 3)
  place(b, -1.25, 3)
  run(p, 0.28)
  assert.equal(owner.partyPoints, 0)
  run(p, 0.08)
  assert.equal(owner.battle.tails, 3)
  assert.equal(owner.partyPoints, 1)
  assert.equal(a.battle.tails + b.battle.tails, 5)
  assert.equal(p.shots.length, 0)
  const q = arena()
  place(q.target, 0, 0)
  use(q, 2)
  run(q, 15.1)
  assert.equal(q.shots.length, 0)
  assert.equal(q.target.battle.tails, 3)
})

test('a pulse expands through a group, respecting cover and immunity', () => {
  const p = arena(4),
    [a, b, c, d] = p.cars
  place(a, 0, 0)
  place(b, 0, -7)
  place(c, 8, 0)
  place(d, 0, 13)
  use(p, 3)
  run(p, 0.12)
  assert.equal(a.partyPoints, 0)
  run(p, 0.3)
  assert.equal(a.partyPoints, 2)
  assert.deepEqual(
    p.cars.map((c) => c.battle.tails),
    [3, 2, 2, 3],
  )
  use(p, 3)
  run(p, 0.5)
  assert.equal(a.partyPoints, 2)
  for (const item of [1, 3]) {
    const q = arena(),
      t = towers[0]
    place(q.target, t.x, t.z + 5.1)
    place(q.cars[1], t.x, t.z - 5.1)
    use(q, item)
    run(q, 0.61)
    assert.equal(q.cars[1].battle.tails, 3)
  }
})

test('ordinary contact is harmless and a Ram needs a real collision', () => {
  for (const ram of [false, true]) {
    const p = arena(),
      [a, b] = p.cars
    place(a, 0, 0)
    place(b, 0, -8)
    if (ram) use(p, 4)
    run(p, 1.02, (c) => ({ gas: c === a }))
    assert.equal(b.battle.tails, ram ? 2 : 3)
    assert.equal(a.battle.tails, 3)
    assert.equal(a.partyPoints, ram ? 1 : 0)
  }
})

test('free steering, reverse and ramp launches follow the arena surface', () => {
  const p = arena(),
    c = p.target
  place(c, 0, -22, Math.PI)
  run(p, 1, (car) => ({ gas: car === c }))
  assert(c.air > 1.4 && c.rise > 0)
  run(p, 1.5)
  assert.equal(c.air, 0)
  assert.equal(c.battle.y, ground(c.battle.x, c.battle.z))
  run(p, 1.5, (car) => ({ brake: car === c, steer: 1 }))
  assert(c.battle.speed < 0)
  for (const t of towers) {
    place(c, t.x, t.z)
    run(p, 0.05)
    assert(Math.hypot(c.battle.x - t.x, c.battle.z - t.z) >= t.r + 1.0799)
  }
  place(c, radius - 1.23, 0, Math.PI / 2)
  run(p, 1.1, (car) => ({ gas: car === c }))
  assert(Math.hypot(c.battle.x, c.battle.z) < radius - 1)
  assert(c.battle.x < radius - 3)
})

test('three separated hits eliminate, transfer the camera and decide the last kart standing', () => {
  const p = arena(3),
    [a, b, c] = p.cars
  place(a, 0, 0)
  place(b, 0, -5)
  place(c, 0, 5)
  b.battle.tails = 1
  c.battle.immune = 3
  use(p, 3)
  run(p, 0.44)
  assert.equal(b.battle.tails, 0)
  assert(!p.ended && b.battle.out)
  p.target = b
  assert.equal(battleFocus(p), a)
  switchFocus(p)
  assert.equal(battleFocus(p), c)
  p.target = a
  for (let i = 0; i < 3; i++) {
    run(p, 3.3)
    use(p, 3)
    run(p, 0.4)
    assert.equal(c.battle.tails, 2 - i)
  }
  assert(p.ended)
  assert(p.cars.every((c) => c.done))
  assert.deepEqual(
    partyStandings(p).map((c) => c.slot),
    [0, 2, 1],
  )
  const frozen = exportParty(p)
  run(p, 2)
  assert.deepEqual(exportParty(p), frozen)
})

test('at the horn remaining tails beat tags, then tags break ties and equals share a place', () => {
  const p = arena(4)
  p.cars[0].battle.tails = 1
  p.cars[0].partyPoints = 0
  p.cars[2].partyPoints = p.cars[3].partyPoints = 1
  p.time = limit - 0.2
  run(p, 0.22)
  assert(p.ended)
  const first = partyStandings(p)
  assert.deepEqual(
    first.map((c) => c.slot),
    [2, 3, 1, 0],
  )
  assert.equal(compareBattle(first[0], first[1]), 0)
  assert(validBattle(exportParty(p)))
})

test('a fast backwards tap between guest uploads fires exactly once with its original aim', () => {
  const host = arena(2, 0),
    guest = arena(2, 1)
  const c = host.cars[1]
  c.battle.weapon = 1
  sendPad(guest, { use: true, rear: true })
  sendPad(guest, { use: false, rear: false })
  remotePad(host, 1, guest.room.partyPad, 23)
  const keys = (kart) => partyKeys(host, kart, {}, 1, false)
  run(host, 0.06, keys)
  assert.equal(c.stats.uses, 1)
  assert.equal(host.shots.length, 1)
  assert(host.shots[0].z > c.battle.z)
  assert(!keys(c).use)
  assert(!exportParty(guest))
  assert(!partyEnvelope({ world: exportParty(host) }, 1, battleId).world)
  assert(!partyEnvelope({ world: exportParty(host) }, 0, 1).world)
})

test('the captain sends a bounded world in grid order, guests ignore stale or malformed updates', () => {
  const p = arena(8, 0),
    guest = arena(8, 3)
  run(p, 0.5, (c) => ({ gas: true, steer: 0.3 }))
  use(p, 2)
  const w = exportParty(p)
  assert(validBattle(w))
  assert.deepEqual(partyEnvelope({ world: w }, 0, battleId).world, w)
  adoptParty(guest, w, 2)
  assert.equal(guest.cars[0].slot, 3)
  assert.equal(guest.target, guest.cars[0])
  assert.equal(guest.target.battle.x, w.rows[3][1] / 100)
  assert.equal(guest.shots.length, 1)
  assert.equal(guest.time, w.time / 1000)
  run(p, 0.1)
  adoptParty(guest, exportParty(p), 1)
  assert.equal(guest.seen, 2)
  for (const mutate of [
    (x) => (x.rows[1][0] = 0),
    (x) => (x.rows[1][6] = 4),
    (x) => (x.rows[1][7] = 5),
    (x) => (x.rows[1][13] = 2),
    (x) => (x.rows[1][10] = 1),
    (x) => (x.rows[5][3] = Infinity),
    (x) => (x.shots[0][2] = 0),
    (x) => (x.shots[0][4] = NaN),
    (x) => x.drops.pop(),
    (x) => (x.shots = Array(maxShots + 1).fill(x.shots[0])),
  ]) {
    const copy = structuredClone(w)
    mutate(copy)
    assert(!validBattle(copy))
    adoptParty(guest, copy, 3)
    assert.equal(guest.seen, 2)
  }
  w.shots = Array.from({ length: maxShots }, (_, i) => [i + 1, i % 8, 2, 4123, -1144, 1502, 13987, 0])
  assert(validBattle(w))
  assert(Buffer.byteLength(JSON.stringify(w)) < 8192)
})

test('CPU battles are deterministic and all awarded hits correspond to lost tails', () => {
  const play = (n, level, seed) => {
    const p = arena(n, null, seed)
    for (let i = 0; !p.ended && i < limit * 120 + 1; i++) {
      battleStep(p, 1 / 120, (c) => battleBot(p, c, level))
      if (i % 120 === 0) assert(validBattle(exportParty(p)))
    }
    assert(p.ended)
    assert.equal(
      p.cars.reduce((sum, c) => sum + c.partyPoints + c.battle.tails, 0),
      3 * n,
    )
    assert.equal(p.cars.filter((c) => c.battle.tails > 0).length, 1)
    return exportParty(p)
  }
  for (const n of [2, 8])
    for (const level of [0, 2, 4]) {
      const w = play(n, level, 71)
      assert.deepEqual(play(n, level, 71), w)
    }
})
