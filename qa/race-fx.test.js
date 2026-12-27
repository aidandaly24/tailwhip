import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ramps } from '../src/courses.js'
import { powerTick, strike } from '../src/items.js'
import { raceEffects } from '../src/race-fx.js'
import { advance, driver } from '../src/sim.js'

const dt = 1 / 120
const noop = () => {}
const connect = (target) => target

// Keep the real audio event detector and simulation. Record each new
// source, including the sweeps, without relying on wall-clock playback.
function record(c) {
  const started = []
  const faded = []
  const param = { setValueAtTime: noop, linearRampToValueAtTime: noop, exponentialRampToValueAtTime: noop }
  const source = (key) => ({
    key,
    connect,
    frequency: param,
    start() {
      started.push(this)
    },
    stop: noop,
  })
  const ctx = {
    currentTime: 0,
    createGain: () => ({ connect, gain: param }),
    createOscillator: () => source('tone'),
    createBuffer: (_, n) => ({ getChannelData: () => new Float32Array(n) }),
    createBufferSource: () => source('air'),
    createBiquadFilter: () => ({ connect, frequency: param, Q: {} }),
  }
  const shot = (key, offset, length, volume, rate) => {
    const node = source(key)
    node.start()
    return { source: Object.assign(node, { offset, length, volume, rate }) }
  }
  const update = raceEffects(ctx, {}, shot, (sample) => faded.push(sample.source))
  update(c)
  const played = (key) => started.filter((s) => s.key === key)
  return { update, started, faded, played }
}

test('a ramp landing makes one thump, and a flip earns one boost even during nitro', () => {
  const r = ramps[0]
  for (const trick of [false, true]) {
    const c = Object.assign(driver(0), { x: r.x, d: r.d - 0.1, v: 29, boost: 2.5 })
    const { update, played } = record(c)
    for (let i = 1; i < 360 && !c.landed; i++) {
      advance(c, { gas: true, trick }, dt, i * dt)
      update(c)
      update(c)
    }
    assert(c.landed && c.hit && c.boost)
    assert.equal(c.stats.tricks, Number(trick))
    assert.equal(played('impact').length, 1)
    assert.equal(played('boost').length, Number(trick))
    assert.equal(played('air').length, trick ? 2 : 0)
  }
})

test('arming a mine, holding past its pose, then dropping it makes two distinct cues', () => {
  const c = driver(0)
  const { update, started } = record(c)
  c.item = 'mine'
  for (let i = 0; i < 120; i++) {
    powerTick(c, { use: true }, dt, [c], noop)
    update(c)
  }
  assert(c.guard && !c.gestureTime)
  assert.equal(started.length, 1)
  powerTick(c, {}, dt, [c], noop)
  update(c)
  update(c)
  assert(c.shot && !c.guard)
  assert.equal(started.length, 2)
})

test('a timed block replaces a sustained tow boost, and mute drops stale sounds', () => {
  const c = driver(0)
  const { update, started, faded, played } = record(c)
  c.boost = 0.6
  for (let i = 0; i < 120; i++) update(c)
  assert.equal(played('boost').length, 1)
  c.item = 'shield'
  powerTick(c, { use: true }, dt, [c], noop)
  update(c)
  assert.equal(strike(c, 1), false)
  update(c)
  assert(c.parry)
  assert.equal(played('boost').length, 2)
  assert.deepEqual(faded, [played('boost')[0]])
  played('boost')[0].onended()
  update(null)
  assert.equal(faded.length, started.length)
  const n = started.length
  c.hit = 0.18
  update(c)
  update(c)
  assert.equal(started.length, n)
})

test('a Crownshot warns once per stage and a camera switch skips old impacts', () => {
  const c = driver(0)
  const { update, started, faded } = record(c)
  for (const mark of [1.6, 1.5, 0.9, 0.8, 0.3, 0.2, 0]) {
    c.mark = mark
    update(c)
  }
  assert.equal(started.length, 3)
  const other = Object.assign(driver(1), { hit: 0.16, boost: 1.2, confirm: 0.38 })
  update(other)
  update(other)
  assert.equal(started.length, 3)
  assert.equal(faded.length, 3)
})

test('clean releases escalate through a switchback without doubling the boost', () => {
  const c = driver(0)
  const { update, played } = record(c)
  for (const chain of [1, 2]) {
    c.chain = chain
    c.exitDir = chain === 1 ? 1 : -1
    c.stats.slides++
    c.exitPerfect = 0.55
    c.boost = 1.8
    update(c)
    c.exitPerfect = 0
    c.boost -= 0.55
    update(c)
  }
  const boosts = played('boost')
  assert.equal(boosts.length, 2)
  assert(boosts[1].rate > boosts[0].rate)
})

test('a projectile fired under boost and a strike on landing each have one attack', () => {
  const c = Object.assign(driver(0), { boost: 1.5, item: 'missile' })
  const { update, played } = record(c)
  powerTick(c, { use: true, rear: true }, dt, [c], noop)
  update(c)
  update(c)
  assert(c.shot && c.gesture < 0)
  assert.equal(played('air').length, 1)
  assert.equal(played('boost').length, 0)
  c.landed = 0.24
  assert(strike(c, 3))
  update(c)
  c.hit -= dt
  update(c)
  const impacts = played('impact')
  assert.equal(impacts.filter((n) => n.offset === 0).length, 1)
  assert.equal(impacts.filter((n) => n.offset > 0).length, 1)
})
