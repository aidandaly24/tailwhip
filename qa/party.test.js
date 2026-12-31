import { test } from 'node:test'
import assert from 'node:assert/strict'
import { driver } from '../src/sim.js'
import { L, selectCourse } from '../src/courses.js'
import {
  party,
  partyTick,
  partyKeys,
  partyStandings,
  exportParty,
  adoptParty,
  sendPad,
  remotePad,
  takeVault,
  saveVault,
  corners,
} from '../src/party.js'
import { games, partyGrid, pairGrid, battleId, validPad, readPad, newPad, writePad } from '../src/party-rules.js'
import { partyEnvelope } from '../server/party.js'
const drivers = (n = 8) =>
  Array.from({ length: n }, (_, i) =>
    Object.assign(driver(i), {
      slot: i,
      x: 0,
      d: 18 + i * 14,
      v: 31,
      bot: i > 0,
      character: i,
      name: 'Racer ' + i,
    }),
  )
selectCourse(0)

test('team lobbies pair humans first, supply CPU partners and exclude directors only in Chaos', () => {
  for (let n = 2; n <= 8; n++) {
    const players = drivers(n).map((c) => ({ ...c, bot: false }))
    const seats = pairGrid(players, 4, [0, 1, 2, 3, 4, 5, 6, 7])
    assert(seats.length >= 4 && seats.length % 2 === 0)
    assert.equal(new Set(seats.map((c) => c.slot)).size, seats.length)
    const grid = partyGrid(seats, 4)
    assert.equal(grid[0].copilot.slot, 1)
    assert(grid.every((c) => c.copilot))
    players[1].director = true
    assert.equal(partyGrid(players, 3).length, n - 1)
    assert.equal(partyGrid(players, 7).length, n)
  }
})

test('input snapshots keep a quick tap exactly once, ignore stale repeats and restrict guest authority', () => {
  const p = newPad(),
    old = newPad()
  writePad(p, { use: true, steer: 1 }, 2)
  writePad(p, { use: false, steer: -0.65 }, 1)
  assert(validPad(p))
  assert.equal(readPad(p, old).use, true)
  assert.equal(readPad(p, old).use, false)
  assert.equal(readPad(p, old).steer, -0.65)
  assert.equal(validPad([...p, 1]), null)
  for (const [i, v] of [
    [0, 1001],
    [1, -2],
    [4, 0.01],
    [5, 65536],
    [8, 4],
  ])
    assert.equal(validPad(p.with(i, v)), null)
  const host = party(2, drivers(), { slot: 0, members: [], epoch: 19000 })
  const first = exportParty(host)
  assert.equal(partyEnvelope({ world: first, pad: p }, 1).world, undefined)
  assert.deepEqual(partyEnvelope({ world: first, pad: p }, 0).world, first)
  const visitors = structuredClone(first)
  visitors.rows[0][2][1] = 10
  visitors.rows[1][2][1] = 16
  assert.deepEqual(partyEnvelope({ world: visitors }, 0).world, visitors)
  remotePad(host, 1, p, 5)
  remotePad(host, 1, old.with(8, 3), 4)
  assert.equal(host.pads.get(1).current[8], 1)
  for (const edit of [
    (w) => (w.rows[0][2][1] = 17),
    (w) => (w.rows[0][2][0] = 18),
    (w) => (w.rows[0][1][2] = Infinity),
    (w) => (w.meta[3] = 4),
    (w) => (w.rows[2] = w.rows[1]),
    (w) => (w.rows[0][1] = [0, 0, 0, 0, 0, 0, 0]),
  ]) {
    const world = structuredClone(first)
    edit(world)
    assert.equal(partyEnvelope({ world }, 0).world, undefined)
  }
})
test('the core changes hands once per contact window and detonates on its holder', () => {
  const p = party(1, drivers())
  const victim = p.cars[0]
  victim.d = p.holder.d + 0.05
  partyTick(p, 1)
  assert.equal(p.holder, victim)
  partyTick(p, 1.1)
  assert.equal(p.holder, victim)
  victim.d = 300
  partyTick(p, 11.01)
  assert.equal(victim.damage, 1)
  assert(victim.v < 30)
  assert(!victim.core)
  assert.equal(p.cars.filter((c) => c.core).length, 1)
})
test('bounty targets rotate and one tag cannot score on every simulation tick', () => {
  const p = party(2, drivers(4))
  const [me, a, b] = p.cars
  assert.equal(me.aim, a)
  me.d = a.d + 0.3
  partyTick(p, 1)
  assert.equal(me.aim, b)
  assert.equal(me.partyPoints, 3)
  me.d = b.d
  partyTick(p, 1.1)
  assert.equal(me.partyPoints, 3)
  partyTick(p, 3.5)
  assert.equal(me.partyPoints, 6)
  me.d = 400
  p.cars.forEach((c, i) => {
    c.done = 10 + i
  })
  partyTick(p, 14)
  assert.equal(me.partyPoints, 10)
  partyTick(p, 20)
  assert.equal(me.partyPoints, 10)
})
test('active directors decide a round exclusively, racing inputs cannot outvote them', () => {
  const p = party(3, drivers(3), { members: [{ slot: 4, director: true }], epoch: 13, slot: 0 })
  p.time = 10.9
  p.ballot = 1
  sendPad(p, {})
  remotePad(p, 1, writePad(newPad(), {}, 1), 1)
  remotePad(p, 4, writePad(newPad(), {}, 3), 1)
  partyTick(p, 11.05)
  assert.equal(p.event, 3)
  assert.equal(p.cycle, 1)
  assert(p.cars.every((c) => c.iced > 0))
  partyTick(p, 12)
  assert.equal(p.cycle, 1)
})
test('relay hands off a single physical kart and returns it at the lap line', () => {
  const p = party(4, drivers())
  const c = p.cars[0]
  assert.equal(p.cars.length, 4)
  c.d = L / 2 + 0.01
  partyTick(p, 11)
  assert.equal(c.pilot, 4)
  assert.equal(c.character, 4)
  assert.equal(c.pilotIndex, 1)
  assert(c.boost)
  c.d = L + 0.01
  partyTick(p, 23)
  assert.equal(c.pilot, 0)
  assert.equal(c.character, 0)
  assert.equal(c.raceLaps, 2)
})
test('every circuit has contestable corners, a stronger drift transfers one crown', () => {
  for (let i = 0; i < 12; i++) {
    selectCourse(i)
    assert(corners().length >= 1)
  }
  selectCourse(0)
  const p = party(5, drivers(2))
  const [a, b] = p.cars,
    t = p.turns[0]
  for (const [i, c] of p.cars.entries()) {
    c.d = t.end + 0.05
    c.lastD = t.end - 0.3
    c.crossed = 25 + i * 30
    partyTick(p, 3 + i)
    assert.equal(t.owner, c)
    assert.equal(c.partyPoints, 1)
  }
  assert.equal(a.partyPoints, 0)
  assert.equal(b.partyPoints, 1)
})
test('Risk It rewards chains, locks banked points and loses only the exposed pot', () => {
  const p = party(6, drivers())
  const c = p.cars[0]
  c.stats.slides++
  partyTick(p, 1)
  c.stats.clean++
  partyTick(p, 2)
  assert.equal(c.multiplier, 2)
  assert.equal(c.pot, 135)
  partyKeys(p, c, { bank: true }, 1, false)
  assert.equal(c.bank, 135)
  assert.equal(c.pot, 0)
  c.stats.whips++
  partyTick(p, 4)
  assert.equal(c.pot, 90)
  c.stun = 0.3
  partyTick(p, 4.2)
  assert.equal(c.bank, 135)
  assert.equal(c.pot, 0)
})
test('photo sprint ranks distance after 30 seconds and resolves equal wire distances by seat', () => {
  const p = party(7, drivers(3))
  p.cars[0].d = 611.2001
  p.cars[1].d = 611.2002
  p.cars[2].d = 599
  partyTick(p, 29.99)
  assert(!p.ended)
  partyTick(p, 30)
  assert.equal(p.ended, true)
  assert(p.cars.every((c) => c.done === 30))
  assert.deepEqual(
    partyStandings(p).map((c) => c.i),
    [0, 1, 2],
  )
})
test('Double Trouble consumes an item only once, syncs both signatures, ranks the last driver', () => {
  const p = party(8, drivers(4))
  const [a, b, c, d] = p.cars
  takeVault(a)
  assert.equal(a.item, 'nitro')
  a.item = a.reserve
  a.reserve = null
  saveVault(a, 1 / 120)
  assert.equal(b.item, 'shield')
  assert.equal(b.reserve, null)
  p.time = 6
  partyKeys(p, a, { duo: true }, 1, false)
  assert.equal(a.duoReady, b.duoReady)
  assert.equal(a.duoReady, 24)
  assert(a.boost > 0 && b.boost > 0)
  a.done = 38
  b.done = 43
  c.done = 40
  d.done = 41
  assert.deepEqual(
    partyStandings(p).map((c) => c.i),
    [2, 0],
  )
})
test('kart captain snapshots round-trip, terminal order survives guest-first sorting', () => {
  for (let id = 1; id <= battleId; id++) {
    const p = party(id, drivers())
    const cars = p.ordered
      .map((c) => Object.assign(driver(c.i), { slot: c.slot, gridNo: c.i, pilots: c.pilots }))
      .reverse()
    const guest = party(id, cars, { members: [], slot: 1 })
    for (const c of p.cars) {
      c.done = 19 + c.i / 1000
      c.d += 100
    }
    partyTick(p, 30)
    const world = partyEnvelope({ world: exportParty(p) }, 0).world
    assert.ok(world, 'party ' + id)
    adoptParty(guest, world, 1700)
    assert.equal(guest.ended, true)
    assert.deepEqual(
      partyStandings(guest).map((c) => c.slot),
      partyStandings(p).map((c) => c.slot),
    )
  }
})
