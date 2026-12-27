import { test } from 'node:test'
import assert from 'node:assert/strict'
import { seatMotion, chaseLens } from '../src/seat-motion.js'

test('a side impact moves the restrained pilot against the change of velocity, then settles', () => {
  for (const hz of [24, 30, 60, 90, 120, 144, 240]) {
    const sample = seatMotion()
    sample({ v: 40 }, 0)
    const car = Object.freeze({ v: 24, slide: -7, hit: 0.17, stun: 0.64 })
    let peak = 0
    for (let i = 1; i <= hz; i++) {
      const pose = sample(car, i / hz)
      peak = Math.max(peak, -pose.pitch)
      if (i === 1) assert(pose.side > 0)
      if (i / hz > 0.04) assert.equal(pose.hold, 0)
      if (i === hz) assert(Math.abs(pose.side) + Math.abs(pose.pitch) < 0.0001)
    }
    assert(peak > 0.7 && peak < 0.78)
  }
})

test('impact strength and direction come from motion, not time spent stunned', () => {
  const hit = (v, slide) => {
    const sample = seatMotion()
    sample({ v: 40 }, 0)
    return sample({ v, slide, hit: 0.11 }, 0.016)
  }
  assert(hit(20, 8).hold > 0)
  assert.equal(hit(39, 1).hold, 0)
  assert.equal(hit(20, 8).side, -hit(20, -8).side)
  assert(hit(20, 8).pitch < hit(35, 8).pitch)
  assert.equal(hit(40, 0).pitch, 0)
})

test('touchdown compresses by descent speed, hops skip it, cuts and seeks clear forces', () => {
  const rest = { side: 0, pitch: 0, drop: 0, hold: 0 }
  const sample = seatMotion()
  const car = Object.freeze({ v: 29, landed: 0.24, hit: 0.089 })
  function land(rise, settle = 0) {
    sample({ v: 29, rise }, 0, true)
    const pose = sample({ ...car, settle }, 1 / 60)
    assert.equal(pose.hold, 0)
    return pose.drop
  }
  assert(land(-9) > land(-4))
  assert.equal(land(-9, 0.12), 0)
  for (const reset of [() => sample(car, 0), () => sample(car, 0.1, true), () => sample(car, 1)]) {
    assert(land(-9) > 0)
    assert.deepEqual(reset(), rest)
  }
})

test('chase lens scales with speed and cuts boost and speed zoom for reduced motion', () => {
  for (const near of [false, true]) {
    let prev = 0
    for (let speed = 0; speed <= 60; speed++) {
      const fov = chaseLens(near, false, speed, 1, 1, 4.4)
      assert(fov >= prev && fov < 87)
      assert.equal(chaseLens(near, true, speed, 1, 0, 4.4), near ? 69 : 61)
      prev = fov
    }
  }
})
