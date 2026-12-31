import { profile, settle, crew, encodeSave, decodeSave } from '../src/career.js'
import { drawItem, strike, powerTick, reel } from '../src/items.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { advance, cpu, driver, road, L, pads, gates, order, collide, clock } from '../src/sim.js'
test('the race clock carries a rounded split into the next minute', () => {
  assert.equal(clock(59.994), '0:59.99')
  assert.equal(clock(59.999), '1:00.00')
  assert.equal(clock(185.3), '3:05.30')
})
test('track wraps at the stripe, every sample is finite', () => {
  assert(road(0).p.distanceTo(road(L).p) < 0.0001)
  for (let n = -10; n < 1300; n++) assert(Number.isFinite(road(n).p.length()))
})
test('shuffling a token takes time, item waits for a new use press, boost strips activate once', () => {
  const c = driver(0)
  c.d = gates[0].d - 0.1
  c.x = gates[0].x
  c.v = 25
  advance(c, { gas: true }, 1 / 120, 0)
  assert(!c.item && c.roll > 1)
  const reward = c.pending
  for (let i = 0; i < 150; i++) advance(c, { gas: true, use: true }, 1 / 120, i / 120)
  assert.equal(c.item, reward)
  advance(c, { gas: true }, 1 / 120, 1.3)
  advance(c, { gas: true, use: true }, 1 / 120, 1.31)
  assert.equal(c.stats.uses, 1)
  assert(!c.item)
  assert(c.boost || c.shield)
  c.v = 25
  c.d = pads[0].d - 0.1
  c.x = pads[0].x
  c.boost = 0
  advance(c, { gas: true }, 1 / 120, 2)
  assert(c.boost > 1)
})
test('release a charged drift for boost, wall impact cancels it', () => {
  const c = driver(0)
  c.d = 3
  c.v = 19
  for (let k = 0; k < 60; k++) advance(c, { gas: true, steer: 0.48, drift: true }, 1 / 120, k / 120)
  advance(c, {}, 1 / 120, 0.51)
  assert(c.boost > 0)
  c.x = 6.5
  advance(c, {}, 1 / 120, 0.52)
  assert(c.v < 20 && c.boost === 0)
})
test('a race ends on lap 3, lap splits equal the official time, places are stable', () => {
  const cars = Array.from({ length: 8 }, (_, i) => driver(i, i, i === 0 ? 5 : i === 5 ? 0 : i))
  for (let i = 0; i < 24000; i++) {
    for (let c of cars) advance(c, cpu(c, cars[0].d, 1), 1 / 120, (i + 1) / 120, undefined, cars)
    for (let a of cars) for (let b of cars) if (a.i < b.i) collide(a, b)
    if (cars.every((x) => x.done)) break
  }
  for (let c of cars) {
    assert(c.done > 70 && c.done < 200)
    assert.equal(c.times.length, 3)
    assert(Math.abs(c.times.reduce((a, b) => a + b) - c.done) < 0.00001)
  }
  assert.equal(cars.sort(order)[0].done, Math.min(...cars.map((c) => c.done)))
})

test('weighting gives access to all powers in the pack and avoids consecutive repeats', () => {
  const c = driver(0),
    a = driver(1),
    b = driver(2)
  a.d = b.d = 20
  b.item = 'nitro' // Only offer theft when there is something to steal.
  const suite = new Set()
  for (let i = 0; i < 100; i++) suite.add(drawItem(c, [a, b, c, {...a,i:3},{...b,i:4}], () => i / 100))
  assert.deepEqual(suite, new Set(reel))
  c.lastItem = 'shield'
  c.d = 24
  for (let i = 0; i < 100; i++)
    assert(
      ['pulse', 'oil', 'nitro', 'bounce', 'magnet', 'mine', 'guard'].includes(
        drawItem(c, [a, b, c], () => i / 100),
      ),
    )
})
test('zap targets one rival ahead, pulse catches multiple rivals, shield blocks one and immunity prevents chaining', () => {
  const c = driver(0),
    a = driver(1),
    b = driver(2),
    d = driver(3)
  const cars = [c, a, b, d]
  a.d = 2
  b.d = -9
  d.d = 42
  c.item = 'bolt'
  powerTick(c, { use: true }, 0.01, cars, () => {})
  assert(a.stun && !b.stun && !d.stun)
  assert.equal(c.mask, 2)
  a.stun = 0
  c.heldUse = false
  c.item = 'pulse'
  b.shield = 4
  powerTick(c, { use: true }, 0.01, cars, () => {})
  assert.equal(c.mask, 6)
  assert(!a.stun && !b.stun && !d.stun && !b.shield)
  b.immune = 0
  strike(b, 1)
  assert(b.stun)
})
test('comet accelerates, grants a shield and expires, regular nitro does not add protection', () => {
  const c = driver(0)
  c.item = 'comet'
  advance(c, { use: true }, 0.01, 0.01)
  assert(c.boost && c.comet && c.shield)
  for (let n = 0; n < 400; n++) advance(c, {}, 0.01, n * 0.01)
  assert(!c.comet && !c.shield)
  c.item = 'nitro'
  advance(c, { use: true }, 0.01, 4.1)
  assert(c.boost && !c.shield)
})
test('a full race always unlocks Zippy, replaying earns smaller star bonuses, backup roundtrips', () => {
  let c = driver(0)
  const first = settle(profile(), c, 8, false)
  assert.deepEqual(
    first.unlocks.map((k) => k.name),
    ['Zippy'],
  )
  const second = settle(first.next, c, 8, false)
  assert.equal(second.earned, 0)
  const third = settle(second.next, c, 1, false)
  assert.equal(third.earned, 2)
  const stats = { character: 2, color: 5, bests: [91.35, null, 85.2] }
  const raw = encodeSave(third.next, stats, stats.bests)
  assert.deepEqual(decodeSave(raw), { career: third.next, ...stats })
  assert.throws(() => decodeSave('bad code'))
  assert.throws(() => decodeSave(encodeSave(third.next, { character: 7, color: 0 }, stats.bests)))
  let p = third.next
  for (let i = 0; i < 25; i++) p = settle(p, c, 4, false).next
  assert(p.xp >= crew.at(-1).xp)
})

test('the kart can accelerate and steer away from a rail even from zero speed', () => {
  const c = driver(0)
  c.x = 6.1
  for (let i = 0; i < 120; i++) advance(c, { gas: true, steer: -1 }, 1 / 120, i / 120)
  assert(c.v > 9 && c.x < 4)
})
