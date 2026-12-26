import { test } from 'node:test'
import assert from 'node:assert/strict'
import { driver, cpu } from '../src/sim.js'
import {
  blockWindow,
  powerTick,
  deck,
  markLeader,
  strike,
  deflect,
  crownHit,
  scoreHit,
} from '../src/items.js'

const step = (c, keys = {}, others = [], dt = 1 / 120) => powerTick(c, keys, dt, [c, ...others], () => {})
const pair = () => Object.assign(driver(0), { item: 'nitro', reserve: 'shield', v: 30 })

test('multi-hit feedback counts only actual victims and expires independently of total hits', () => {
  const c = driver(0)
  const others = [driver(1), driver(2), driver(3)]
  for (const target of others) target.d = c.d + 4
  others[2].shield = 2
  c.item = 'pulse'
  step(c, { use: true }, others)
  assert.equal(c.hitCount, 2)
  assert.deepEqual([...c.strikes.slice(1, 4)], [1, 1, 0])
  assert.equal(others[2].reaction, deflect)
  step(c, {}, others, 0.32)
  scoreHit(c, others[0])
  assert.equal(c.hitCount, 1)
  assert.equal(c.stats.hits, 3)
})

test('one swap per press, with matching item codes for remote inventory and no lost item', () => {
  const c = pair()
  for (let i = 0; i < 32; i++) step(c, { swap: true })
  assert.equal(c.item, 'shield')
  assert.equal(c.reserve, 'nitro')
  assert.equal(c.loot, deck.indexOf('shield') + 1)
  assert.equal(c.reserveLoot, deck.indexOf('nitro') + 1)
  assert.equal(c.stats.uses, 0)
  step(c)
  step(c, { swap: true })
  assert.equal(c.item, 'nitro')
  step(c)
  step(c, { swap: true, use: true })
  assert(c.shield && !c.boost)
  assert.equal(c.stats.uses, 1)
  assert.equal(c.item, 'nitro')
  assert.equal(c.reserveLoot, 0)
  step(c, { use: true })
  assert.equal(c.stats.uses, 1)
})
test('no swap through a roll, held item, stun, empty pocket or trailing mine', () => {
  for (const state of [
    { roll: 0.5 },
    { stun: 0.3 },
    { heldUse: true },
    { reserve: null },
    { guard: 2, guardItem: 'mine' },
  ]) {
    const c = Object.assign(pair(), state)
    step(c, { swap: true, use: !!c.guard })
    assert.equal(c.item, 'nitro')
    assert.equal(c.stats.uses, 0)
    assert.equal(c.reserve, state.reserve === null ? null : 'shield')
  }
})

test('a timed defense absorbs one hit, awards a boost and spends only the activated slot', () => {
  for (const item of ['shield', 'mine', 'oil', 'guard']) {
    const c = Object.assign(pair(), { item, reserve: 'nitro' })
    step(c, { use: true })
    assert(c.parryWindow === blockWindow)
    assert.equal(strike(c, 3), false)
    assert.equal(c.reaction, deflect)
    assert.equal(c.stats.parries, 1)
    assert(c.parry && c.boost === 0.95 && !c.stun)
    assert(!c.guard && !c.trail && !c.shield)
    assert.equal(c.item, 'nitro')
    assert.equal(strike(c, crownHit), false)
    step(c)
    assert.equal(c.stats.parries, 1)
    assert(!c.shot)
  }
})
test('normal blocks, expired or released guards and passive immunity grant no perfect block', () => {
  for (const item of ['shield', 'guard', 'mine', 'oil', 'comet', 'giant', 'sig6']) {
    const c = Object.assign(driver(0), { item })
    step(c, { use: true })
    for (let k = 0; k < 40; k++) step(c, { use: true })
    assert(!strike(c, 2))
    assert.equal(c.stats.parries, 0)
    assert(!c.parry)
  }
  const released = Object.assign(driver(0), { item: 'mine' })
  step(released, { use: true })
  step(released)
  assert(released.shot)
  assert(strike(released, 3))
  assert.equal(released.stats.parries, 0)
})
test('a late shield beats a Crownshot on the target clock and the shooter gains no hit', () => {
  const c = pair(),
    attacker = driver(1)
  markLeader(c, 1.6, 2)
  step(c, { swap: true }, [attacker])
  for (let i = 0; i < 158; i++) step(c, {}, [attacker])
  step(c, { use: true }, [attacker])
  for (let i = 0; i < 45; i++) step(c, {}, [attacker])
  assert(!c.mark && !c.stun && !c.shield)
  assert.equal(c.stats.parries, 1)
  assert.equal(attacker.stats.hits, 0)
})
test('a threatened CPU can draw a reserve defense and activate it in one tick', () => {
  const c = pair(),
    attacker = driver(1)
  c.mark = 0.26
  c.wait = 1
  const input = cpu(c, c.d, 1, [c, attacker])
  assert(input.swap && input.use)
  step(c, input, [attacker])
  assert(c.shield && c.item === 'nitro')
})
test('the last input tick before impact counts, but a press after contact cannot undo it', () => {
  for (const onTime of [false, true]) {
    const c = Object.assign(driver(0), { item: 'shield' })
    markLeader(c, 0.004, 2)
    step(c, { use: onTime })
    step(c, { use: true })
    assert.equal(c.stats.parries, Number(onTime))
    assert.equal(!!c.stun, !onTime)
  }
})
