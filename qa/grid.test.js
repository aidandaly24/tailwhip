import { test } from 'node:test'
import assert from 'node:assert/strict'
import { driver, advance, bend, cpu, collide } from '../src/sim.js'
import { courses, selectCourse } from '../src/courses.js'
import { revGrid, launchCue } from '../src/start.js'

test('timed starts use the visible digit and only award a launch once, independent of frame rate', () => {
  for (const hz of [30, 60, 120, 144]) {
    for (const [start, expected] of [
      [3, 0],
      [2.2, 0],
      [2, 2],
      [1.35, 2],
      [1, 1],
      [0.65, 1],
      [0.1, 0],
      [0, 0],
    ]) {
      const c = driver(0)
      for (let i = hz * 3; i >= 0; i--) {
        revGrid(c, i / hz, i / hz <= start && start > 0, 1 / hz)
        if (i) assert.equal(c.v, 0)
      }
      assert.equal(c.startGrade, expected)
      assert.equal(c.boost, [0, 0.32, 0.56][expected])
      assert.equal(c.v, [0, 2.6, 5.2][expected])
      c.boost = 0
      revGrid(c, -0.08, true, 1 / hz)
      assert.equal(c.boost, 0)
    }
  }
})

test('an early rev can be retried on 2, releasing before GO loses the boost', () => {
  for (const hold of [true, false]) {
    const c = driver(0)
    assert.equal(launchCue(c, 3), '')
    assert.equal(launchCue(c, 2), '')
    revGrid(c, 2.4, true, 0.2)
    assert.equal(launchCue(c, 2.4), '')
    revGrid(c, 2.1, false, 0.1)
    revGrid(c, 1.6, true, 0.2)
    assert.equal(launchCue(c, 1.6), '')
    revGrid(c, 0.1, hold, 0.1)
    revGrid(c, 0, hold, 0.1)
    assert.equal(c.startGrade, hold ? 2 : 0)
  }
})

function slide(d, x, direction, adjust, hz, touch, presteer = 0) {
  const c = Object.assign(driver(0), { d, x, v: 34, trial: true })
  for (let i = -Math.round(presteer * hz); i < Math.round(1.5 * hz); i++) {
    const steer = i / hz < 0.6 ? direction : direction * adjust
    advance(c, { steer, gas: true, drift: i >= 0, touch }, 1 / hz, (i + 1) / hz)
  }
  return c
}
test('Alpine sweeper, full lock can charge violet from center and time its release without touching the rail', () => {
  selectCourse(0)
  for (const hz of [30, 60, 120, 240])
    for (const touch of [false, true]) {
      const c = slide(705, 0, 1, 1, hz, touch)
      assert.equal(c.tier, 3)
      assert(c.x > 4 && c.x < 5.9 && c.v >= 37 && c.exitWindow > 0)
      for (let i = 0; i < hz * 0.2; i++)
        advance(c, { gas: true, steer: 0, touch }, 1 / hz, 1.5 + (i + 1) / hz)
      assert.equal(c.stats.clean, 1)
      assert(!c.rail && !c.hit && c.boost > 2.1 && c.v > 40 && c.stats.perfect === 1)
    }
})

test('on real bends after turn-in, countersteer widens the arc while the body stays pointed into the corner', () => {
  for (const track of courses) {
    selectCourse(track.id)
    const d = [705, 645, 750, 585, 545, 810, 590, 740, 840, 640, 870, 850][track.id]
    const dir = Math.sign(bend(d + 30, 40))
    const [outer, mid, inner] = [-1, 0, 1].map((axis) => slide(d, -1.5 * dir, dir, axis, 120, true, 0.25))
    for (const car of [outer, mid, inner]) {
      assert(car.v > 32 && !car.rail && !car.hit)
      assert.equal(car.driftDir, dir)
      assert(car.yaw * dir > 0.08)
    }
    assert((inner.x - mid.x) * dir > 1.6)
    assert((mid.x - outer.x) * dir > 1.6)
    assert.equal(outer.tier, 3)
    assert.equal(inner.tier, 3)
    assert.equal(mid.tier, 2)
  }
  selectCourse(0)
})

test('bumpers separate wheel and nose contact while a rounded corner allows close passes', () => {
  const pair = (x, d) => {
    const a = Object.assign(driver(0), { d: 200, x: 0, v: 28 })
    const b = Object.assign(driver(1), { d: 200 + d, x, v: 24 })
    return [a, b]
  }
  const [me, ahead] = pair(0.05, 2.33)
  collide(me, ahead)
  assert(Math.abs(ahead.d - me.d - 2.54) < 1e-6)
  assert(me.v < 28 && ahead.v > 24)
  const [left, right] = pair(1.72, 0.2)
  collide(left, right)
  assert(right.x - left.x >= 1.86)
  const close = pair(1.76, 2.43)
  const clear = structuredClone(close)
  collide(...close)
  assert.deepEqual(close, clear)

  // Approaching over the finish-line seam behaves like any other stretch.
  const [local, remote] = pair(0, 2.29)
  remote.d -= courses[0].length
  remote.local = false
  const snapshot = structuredClone(remote)
  collide(local, remote, true)
  assert.deepEqual(remote, snapshot)
  assert(local.v < 28)
})

test('a clean timed launch gains places without ramming the next kart or breaking pulse range', () => {
  selectCourse(0)
  function run(n, press) {
    const cars = Array.from({ length: n }, (_, i) =>
      Object.assign(driver(i, i, n === 1 ? 0 : i === 0 ? 5 : i === 5 ? 0 : i), { bot: i > 0 }),
    )
    const c = cars[0]
    revGrid(c, press, true, 0.1)
    revGrid(c, 0, true, 0.1)
    for (let i = 1; i <= 360; i++) {
      for (const k of cars)
        advance(k, k.i ? cpu(k, c.d, 1) : { gas: true, touch: true }, 1 / 120, i / 120, undefined, cars)
      for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) collide(cars[a], cars[b])
      if (press === 1.7 && i <= 120) assert(!c.hit)
    }
    return { d: c.d, place: 1 + cars.filter((k) => k.d > c.d).length }
  }
  const early = run(1, 2.2),
    quick = run(1, 0.6),
    perfect = run(1, 1.7)
  assert(perfect.d > quick.d + 5 && quick.d > early.d + 5 && perfect.d - early.d < 30)
  assert(run(8, 1.7).place < run(8, 2.2).place)
})
