import { test } from 'node:test'
import assert from 'node:assert/strict'
import { driver, collide, cpu } from '../src/sim.js'
import { powerTick, scoreHit } from '../src/items.js'
import { cupDuel } from '../src/duel.js'
import { newCup, scoreCup, profile, validateCup, encodeSave, decodeSave, settle } from '../src/career.js'

function setup() {
  const series = newCup(0, 0, 1)
  const cars = series.grid.map((id, i) =>
    Object.assign(driver(i, id), { d: 120 + i * 14, v: 31, elapsed: 20 }),
  )
  return { series, cars, duel: cupDuel(series, cars) }
}
test('cup rivalry follows actual hits, ignores blocked attacks and can survive a cloud save round trip', () => {
  const { series, cars, duel } = setup()
  const [me, rival, blocked] = cars
  blocked.shield = 1
  me.item = 'pulse'
  powerTick(me, { use: true }, 1 / 120, cars, () => {})
  assert.equal(me.strikes[1], 1)
  assert.equal(me.strikes[2], 0)
  assert.equal(me.lastVictim, 1)
  duel.observe(19.9)
  assert.equal(duel.opponent, null)
  duel.observe(20)
  assert.equal(duel.opponent, rival)
  assert.equal(rival.rival, me.character)
  // Lock to this one opponent, even after others attack.
  scoreHit(blocked, me)
  scoreHit(blocked, me)
  duel.observe(40)
  assert.equal(duel.opponent, rival)
  const result = duel.settle(cars)
  scoreCup(series, cars)
  assert(result.won && result.roundHits === 1 && !result.roundTaken)
  const save = encodeSave(profile(), { character: 0, color: 0 }, [null, null, null], series)
  const loaded = decodeSave(save).active
  assert.deepEqual(loaded, series)
  const next = setup().cars
  const rematch = cupDuel(loaded, next)
  assert.equal(rematch.opponent, next[1])
  assert.equal(next[1].matchPlan, 'payback')
  assert.equal(next[1].rival, 0)
  const response = rematch.settle(next.slice().reverse())
  assert.equal(response.wins, 1)
  assert.equal(response.races, 2)
  assert.equal(response.dealt, 1)
  assert.equal(response.roundHits, 0)
})
test('late passes require a genuine change of order, not side-by-side jitter or passing the grid', () => {
  const { cars, duel } = setup()
  const [me, rival] = cars
  rival.d = me.d + 4
  duel.observe(20)
  for (let i = 1; i < 10; i++) {
    rival.d = me.d + (i % 2 ? 1.4 : -1.5)
    duel.observe(20 + i / 10)
  }
  rival.d = me.d - 3
  duel.observe(21.1)
  me.elapsed = 27
  const match = duel.settle(cars)
  assert(match.late)
  assert.equal(match.roundPasses, 1)
  assert.equal(match.last, 'pass')
})
test('a giant gets exactly one duel hit per squash and a cup win adds XP without altering points', () => {
  const { cars, duel, series } = setup()
  const [me, rival] = cars
  me.giant = 2
  Object.assign(rival, { x: me.x, d: me.d })
  collide(me, rival)
  collide(me, rival)
  const match = duel.settle(cars)
  scoreCup(series, cars)
  assert.equal(match.dealt, 1)
  assert.equal(series.totals[0], 15)
  const run = (options) => settle(profile(), me, 1, false, undefined, options).gain
  assert.equal(run({ cup: 0, rivalWin: true }) - run({ cup: 0 }), 25)
  assert.equal(run({ rivalWin: true }), run({}))
})
test('unknown and damaged rivalry data never invalidate a legitimate older cup', () => {
  const { series, cars } = setup()
  scoreCup(series, cars)
  assert.deepEqual(validateCup(series, profile()), series)
  for (const data of [{ slot: 12 }, { slot: -1 }, {}, { wins: 999, slot: 4 }, null]) {
    assert.deepEqual(validateCup({ ...series, rivalry: data }, profile()), series)
  }
})
test('payback changes shot direction only when the rival is in range, without changing kart speed', () => {
  const chase = (plan) => {
    const [me, opponent, other] = setup().cars
    Object.assign(me, { d: 102, shield: 0 })
    Object.assign(opponent, { d: 120, item: 'bolt', rival: me.character, matchPlan: plan })
    Object.assign(other, { d: 124 })
    const keys = cpu(opponent, me.d, 1, [me, opponent, other])
    return keys
  }
  const normal = chase(null),
    payback = chase('payback')
  assert(!normal.rear && payback.rear)
  assert.equal(normal.gas, payback.gas)
  assert.equal(normal.brake, payback.brake)
})
