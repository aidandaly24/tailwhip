import { test } from 'node:test'
import assert from 'node:assert/strict'
import { scoreStyle, startStyle, styleFor, comboSeconds } from '../src/style.js'
import { pulse } from '../src/feedback.js'
import { trickBuffer } from '../src/steering.js'
import { advance, driver } from '../src/sim.js'
import { encodeInput, decodeInput } from '../src/league.js'

test('one skill per tick, increasing the multiplier until cashout or a crash', () => {
  const c = driver(0)
  const score = startStyle(c)
  c.stats.clean = c.stats.perfect = c.stats.slides = 1
  scoreStyle(c, 1)
  assert.equal(score.multi, 1)
  assert.equal(score.points, 125)
  scoreStyle(c, 1.1)
  assert.equal(score.multi, 1)
  c.stats.tricks++
  c.hit = 0.089
  scoreStyle(c, 1.2)
  assert.equal(score.points, 425)
  scoreStyle(c, 1.2 + comboSeconds)
  assert.equal(score.total, 425)
  assert.equal(score.best, 2)
  assert.equal(score.phase, 'banked')
  scoreStyle(c, 7)
  assert.equal(score.phase, '')
  for (let i = 0; i < 7; i++) {
    c.stats.clean++
    c.stats.slides++
    scoreStyle(c, 8 + i)
  }
  assert.equal(score.multi, 5)
  c.hit = 0.17
  scoreStyle(c, 15)
  assert.equal(score.phase, 'lost')
  assert.equal(score.total, 425)
  c.hit = 0
  c.stats.parries++
  c.done = 16
  scoreStyle(c, 16)
  scoreStyle(c, 17)
  assert.equal(score.total, 550)
  assert.equal(score.best, 2)
  assert.equal(styleFor(driver(0)), undefined)
  assert.equal(startStyle(c).total, 0)
})

test('buffered trick survives encoding and does not change the verifier simulation', () => {
  const c = driver(0)
  const replay = driver(0)
  const buffer = trickBuffer()
  startStyle(c)
  for (let n = 0; n < 170; n++) {
    if (n === 11) {
      c.air = replay.air = 0.6
      c.rise = replay.rise = 7
    }
    const keys = { gas: true, steer: 0, drift: n === 0, trick: buffer.sample(c, n === 0) }
    assert.equal(keys.trick, n === 11)
    const t = (n + 1) / 120
    advance(c, keys, 1 / 120, t)
    advance(replay, decodeInput(encodeInput(keys)), 1 / 120, t)
    scoreStyle(c, t)
  }
  assert.equal(c.stats.tricks, 1)
  assert.deepEqual(c, replay)
})

test('early input expires, is cancelled by stun and clears on pause', () => {
  for (const reset of ['wait', 'stun', 'pause']) {
    const b = trickBuffer()
    b.sample({}, true)
    if (reset === 'wait') for (let i = 0; i < 11; i++) b.sample({}, false)
    if (reset === 'stun') b.sample({ stun: 1 }, false)
    if (reset === 'pause') b.clear()
    assert.equal(b.sample({ air: 1 }, false), false)
  }
})

test('landing rumble stays lighter than collision feedback and tiers scale up', () => {
  const landing = pulse({ hit: 0.089, landed: 0.24 }, 9, false)
  const collision = pulse({ hit: 0.2, landed: 0.24 }, 9, false)
  assert.ok(landing[0] < collision[0] && landing[2] < collision[2])
  assert.ok(pulse({ tier: 1 }, 0, true)[1] < pulse({ tier: 3 }, 0, true)[1])
})
