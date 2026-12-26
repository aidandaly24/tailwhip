import { test } from 'node:test'
import assert from 'node:assert/strict'
import { driver, advance, collide } from '../src/sim.js'
import { selectCourse } from '../src/courses.js'

selectCourse(0)
const rates = [30, 60, 120, 240]

function run(hz, d = 705, x = -2) {
  const car = Object.assign(driver(0), { d, x, v: 34, trial: true })
  const messages = []
  function drive(seconds, steer, drift = false, measure) {
    const controls = { gas: true, touch: true, steer, drift }
    for (let i = 0; i < Math.round(seconds * hz); i++) {
      advance(car, controls, 1 / hz, car.elapsed + 1 / hz, (text) => messages.push(text))
      measure?.(car, i)
    }
  }
  return { car, drive, messages }
}

test('held hops progressively load the rear tires without a sharp lateral impulse on contact', () => {
  for (const hz of rates) {
    const { drive } = run(hz)
    let slide = 0
    let lastLoad
    drive(0.3, 1, true, (c, i) => {
      const load = (c.slide - slide) * hz
      slide = c.slide
      // Measure the load transition after the 75 ms takeoff push.
      if (i / hz < 0.08 || i / hz > 0.24) return
      if (lastLoad !== undefined) assert(Math.abs(load - lastLoad) < 11)
      assert(load > -33)
      lastLoad = load
    })
    assert(slide > 1.5 && slide < 4)
  }
})

test('lift from a charged Alpine sweeper rolls out without snapping or oscillating', () => {
  for (const hz of rates) {
    const { car, drive } = run(hz)
    drive(1.5, 1, true)
    assert(car.yaw > 0.5 && car.tier === 3)
    let last = car.yaw,
      peak = 0
    drive(0.3, 0, false, (c, i) => {
      const rate = (last - c.yaw) * hz
      if (i === 0) assert(rate < 3.5 && rate > 0)
      if (i < 0.15 * hz) assert(rate > 0)
      peak = Math.max(peak, rate)
      last = c.yaw
    })
    assert(peak < 5.5)
    assert(Math.abs(car.yaw) < 0.06 && Math.abs(car.yaw - car.heading) < 0.025)
    assert.equal(car.stats.clean, 1)
  }
})

test('fine analog response and countersteer maintain the chosen drift until an actual release', () => {
  for (const hz of rates) {
    const fine = run(hz, 0, 0),
      neutral = run(hz, 0, 0)
    fine.drive(0.1, 0.28)
    neutral.drive(0.1, 0)
    assert(fine.car.slide - neutral.car.slide > 0.71)
    const { car, drive } = run(hz)
    drive(0.6, 1, true)
    assert(car.slide > 0)
    let reversedAt
    drive(0.3, -1, true, (c, i) => {
      if (!reversedAt && c.slide < 0) reversedAt = (i + 1) / hz
      assert.equal(c.driftDir, 1)
      assert(c.yaw > 0.08)
    })
    assert(reversedAt > 0.04 && reversedAt <= 0.1)
  }
})

test('immediate re-press into the other turn cannot lock the old direction at high tick rates', () => {
  for (const hz of rates) {
    const { car, drive } = run(hz)
    drive(1.5, 1, true)
    drive(1 / hz, 0)
    drive(0.15, -1, true)
    assert.equal(car.driftDir, -1)
    assert(car.slide < 0 && !car.hit)
    const exit = run(hz)
    exit.drive(1.5, 1, true)
    exit.drive(0.1, -1)
    assert(exit.car.slide < -1.2)
  }
})

function switchback(hz, interrupt = false) {
  const { car, drive, messages } = run(hz, 110, -0.5)
  for (const dir of [1, -1]) {
    for (let i = 0; i < 2.4 * hz && !car.exitWindow; i++) drive(1 / hz, dir, true)
    assert(car.exitWindow && !car.rail && !car.hit)
    drive(0.2, 0)
    if (dir === 1 && interrupt) car.hit = 0.025
  }
  return { car, messages, drive }
}
test('two opposing Alpine apexes earn one link with a limited duration bonus and no extra top speed', () => {
  for (const hz of rates) {
    const { car, messages } = switchback(hz)
    const broken = switchback(hz, true).car
    assert.equal(car.stats.clean, 2)
    assert.equal(car.stats.chains, 1)
    assert.equal(car.chain, 2)
    assert.equal(broken.stats.clean, 2)
    assert.equal(broken.chain, 1)
    assert.equal(broken.stats.chains, 0)
    assert.equal(messages.filter((m) => m.includes('Switchback')).length, 1)
    assert(car.boost - broken.boost > 0.19 && car.boost - broken.boost < 0.23)
    assert(car.v === broken.v && car.v <= 49)
    assert(car.d > 230 && car.d < 237 && Math.abs(car.x) < 4)
  }
})
test('a clean exit expires on a straight and cannot be farmed by flicking drift', () => {
  const { car, drive } = run(120, 0, 0)
  Object.assign(car, { chain: 1, chainTime: 0.12, linkDir: -1 })
  drive(0.14, 0)
  assert.equal(car.chain, 0)
  for (let i = 0; i < 8; i++) {
    drive(0.09, i % 2 ? 0.5 : -0.5, true)
    drive(0.09, 0)
  }
  assert.equal(car.stats.chains, 0)
  assert.equal(car.stats.clean, 0)
  assert.equal(car.boost, 0)
})

test('a local giant confirms a single hit while driving over a rival', () => {
  const big = Object.assign(driver(0), { giant: 2 })
  const small = Object.assign(driver(1), { x: big.x, d: big.d })
  collide(big, small)
  collide(big, small)
  assert.equal(big.stats.hits, 1)
  assert.equal(big.confirm, 0.45)
})
