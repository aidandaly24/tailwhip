import test from 'node:test'
import assert from 'node:assert/strict'
import { advance, collide, driver, L } from '../src/sim.js'
import {
  drawItem,
  crownBusy,
  crush,
  crownHit,
  deflect,
  dodge,
  markLeader,
  powerTick,
  strike,
} from '../src/items.js'

const kart = (i, d = 15) => Object.assign(driver(i), { slot: i, d, x: 0, v: 28 })
const tick = (c, cars, dt = 1 / 120, keys = {}) => powerTick(c, keys, dt, cars, () => {})
function fire(cars) {
  cars[0].item = 'crown'
  tick(cars[0], cars, 1 / 120, { use: true })
}

test('Crownshot locks the active leader across laps and hits only after the warning', () => {
  const a = kart(0),
    b = kart(1, 45),
    c = kart(2, L + 13),
    d = kart(3, 2 * L),
    e = kart(4, 3 * L)
  d.offline = true
  e.done = 55
  const cars = [a, b, c, d, e]
  fire(cars)
  assert.equal(a.mask, 4)
  assert(!b.mark && !d.mark && !e.mark && c.mark)
  assert(crownBusy(cars))
  tick(c, cars, 1.5)
  assert.equal(c.v, 28)
  tick(c, cars, 0.11)
  assert.equal(c.reaction, crownHit)
  assert.equal(a.stats.hits, 1)
  assert(c.v < 11 && c.stun)
  tick(c, cars, 0.06)
  assert.equal(a.stats.hits, 1)
  for (const o of cars) tick(o, cars, 15)
  assert(!crownBusy(cars))
})
test('timed neutral and sideways hops dodge a Crownshot at three simulation rates, early hops miss', () => {
  for (const hz of [30, 60, 120])
    for (const steer of [0, 1])
      for (const early of [true, false]) {
        const c = kart(1, 4)
        markLeader(c, 1.6, 1)
        for (let f = 0; f < 1.65 * hz; f++) {
          const press = f === Math.round((early ? 1.12 : 1.48) * hz)
          advance(c, { gas: true, drift: press, steer: press ? steer : 0 }, 1 / hz, f / hz)
        }
        assert.equal(c.reaction, early ? crownHit : dodge, JSON.stringify({ hz, steer, early }))
      }
})
test('Crownshot respects shield, Giant, Tail guard and immunity, and becomes a boost in first', () => {
  for (const protection of ['shield', 'giant', 'guard', 'immune']) {
    const a = kart(0),
      c = kart(1, 104),
      cars = [a, c]
    fire(cars)
    c[protection] = 4
    tick(c, cars, 1.61, { use: true })
    assert(!c.stun && !c.mark && !a.stats.hits)
    assert.equal(c.v, 28)
    if (protection !== 'immune') assert.equal(c.reaction, deflect)
    markLeader(c, 1, 1)
    assert(!c.mark)
  }
  const c = kart(0, 100)
  fire([c, kart(1)])
  assert(c.boost && !c.mark)
})
test('a lone chaser gets more travel items and a guaranteed lock after two eligible misses', () => {
  const a = kart(0),
    b = kart(1, 145),
    cars = [a, b]
  const draw = (kart) => Array.from({ length: 1000 }, (_, i) => drawItem(kart, cars, () => i / 1000))
  const distant = draw(a)
  assert(distant.filter((k) => k === 'crown').length > 200)
  assert(!draw(b).includes('crown'))
  b.d = 24
  assert(!draw(a).includes('crown'))
  b.d = 145
  a.chaseMisses = 2
  assert.equal(
    drawItem(a, cars, () => 0),
    'crown',
  )
  for (const key of ['item', 'pending', 'mark', 'crownCooldown']) {
    b[key] = key === 'item' || key === 'pending' ? 'crown' : 1
    assert(!draw(a).includes('crown'))
    b[key] = 0
  }
})
test('Giant passes over the victim once, leaves shields usable and recovers from a squash', () => {
  for (const remote of [true, false]) {
    const big = kart(1, 14),
      small = kart(0, 15)
    big.giant = 2
    big.local = !remote
    collide(small, big, remote)
    assert.equal(small.reaction, crush)
    assert(small.stun && small.v < 13)
    assert.equal(big.v, 28)
    collide(small, big, remote)
    assert.equal(big.stats.hits, remote ? 0 : 1)
    assert.equal(small.x, 0)
    tick(small, [small, big], 1.5)
    assert(!small.reaction && !small.stun)
    small.shield = 2
    small.immune = 0
    collide(small, big, remote)
    assert.equal(small.reaction, deflect)
    assert(!small.stun && !small.shield)
  }
})
test('Oil kicks the rear out harder than Frost, and has faster countersteering', () => {
  const oil = kart(0),
    frost = kart(1)
  strike(oil, 4)
  strike(frost, 7)
  assert(oil.slide > frost.slide)
  for (const c of [oil, frost])
    for (let i = 0; i < 24; i++) advance(c, { steer: -1, gas: true }, 1 / 120, i / 120)
  assert(oil.slide < frost.slide)
  assert.equal(oil.reaction, 4)
  assert.equal(frost.reaction, 7)
})
test('the online target controls defense, latency shortens the fuse, and repeated packets cannot repeat a hit', async () => {
  globalThis.matchMedia = () => ({ matches: false })
  const { Online } = await import('../src/online.js')
  delete globalThis.matchMedia
  const a = kart(3),
    b = Object.assign(kart(7, 212), { local: false })
  const v = kart(7, 212),
    r = Object.assign(kart(3), { local: false })
  const peer = (cars) => Object.assign(Object.create(Online.prototype), { cars, now: () => 250 })
  const left = peer([a, b]),
    right = peer([v, r])
  fire(left.cars)
  const send = (from, to, seen) => {
    to.receive({ slot: from.cars[0].slot, seen, state: from.packet() })
    to.move(0)
  }
  send(left, right, 150)
  assert.equal(v.mark, 1.5)
  tick(v, right.cars, 0.75)
  send(left, right, 200)
  assert.equal(v.mark, 0.75)
  tick(v, right.cars, 0.76)
  assert.equal(v.reaction, crownHit)
  send(right, left, 203)
  send(right, left, 217)
  assert.equal(b.reaction, crownHit)
  assert.equal(a.stats.hits, 1)
  assert(!b.mark && b.crownCooldown > 10)
})
