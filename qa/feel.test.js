import { test } from 'node:test'
import assert from 'node:assert/strict'
import { advance, driver, cpu, collide } from '../src/sim.js'
import { courses, limits, selectCourse } from '../src/courses.js'

function kart(overrides) {
  return Object.assign(driver(0), { x: 0, d: 0, v: 32, trial: true }, overrides)
}
function drive(c, seconds, steer, overrides = {}, hz = 120) {
  const input = { touch: true, gas: true, steer, ...overrides }
  for (let i = 0; i < Math.round(seconds * hz); i++) advance(c, input, 1 / hz, c.elapsed + 1 / hz)
}

// Compare to a coasting reference on the same section, so the track's bend
// doesn't count as reaction time or momentum from a tap.
test('a 100 ms thumb tap responds during the press and settles after release', () => {
  for (const direction of [-1, 1]) {
    const neutral = kart()
    const c = kart()
    drive(c, 0.1, direction)
    drive(neutral, 0.1, 0)
    assert((c.x - neutral.x) * direction > 0.06)
    assert(c.steer * direction > 0.8 && c.steer * direction < 1)
    assert((c.slide - neutral.slide) * direction > 1.5)
    drive(c, 0.35, 0)
    drive(neutral, 0.35, 0)
    assert(Math.abs(c.slide - neutral.slide) < 0.5)
    assert(Math.abs(c.steer) < 0.001)
    assert(Math.abs(c.x - neutral.x) > 0.62 && Math.abs(c.x - neutral.x) < 0.92)
  }
})

test('a reversal preserves momentum for the first few frames, then bites within 160 ms', () => {
  const c = kart()
  drive(c, 0.25, 1)
  const start = c.x
  drive(c, 0.05, -1)
  assert(c.steer < 0 && c.slide > 0)
  drive(c, 0.108, -1)
  assert(c.slide < 0 && c.x - start < 0.75)
})

test('thumb travel is progressive, with small corrections and a full digital turn', () => {
  let last
  for (const amount of [0, 0.1, 0.2, 0.4, 0.6, 0.8, 1]) {
    const c = kart()
    drive(c, 0.2, amount)
    drive(c, 0.35, 0)
    if (last !== undefined) assert(c.x - last > 0.08 && c.x - last < 0.5)
    last = c.x
  }
})

test('a tap stays under a meter at boost speed with consistent travel across tick rates', () => {
  for (const v of [12, 20, 32, 38, 49]) {
    const distances = []
    for (const hz of [30, 60, 120, 240]) {
      const delta = [1, 0].map((steer) => {
        const c = kart({ v, boost: v === 49 ? 2 : 0 })
        drive(c, 0.1, steer, {}, hz)
        drive(c, 0.7, 0, {}, hz)
        return c.x
      })
      distances.push(delta[0] - delta[1])
    }
    const min = Math.min(...distances)
    const max = Math.max(...distances)
    assert(min > 0.45 && max < 1 && max - min < 0.05)
  }
})

test('countersteering adjusts a held drift without losing charge or flipping drift direction', () => {
  const c = kart({ x: -2 })
  drive(c, 0.3, 0.55, { drift: true })
  const initial = c.drift
  assert(c.slide > 0 && c.driftDir === 1 && initial > 0.25)
  drive(c, 0.225, -1, { drift: true })
  assert(c.slide < 0 && c.driftDir === 1 && c.drift > initial && c.tier === 1)
  drive(c, 0.05, 0)
  assert(c.boost > 0.5 && c.stats.slides === 1)
})

test('air control can shorten a side hop but cannot cancel the launch impulse', () => {
  const jump = (steer) => {
    const c = kart()
    drive(c, 0.1, 1, { drift: true })
    drive(c, 0.26, steer)
    const landing = c.x
    drive(c, 0.24, 0)
    assert(c.hop === 0 && c.v > 32 && c.stats.slides === 0)
    return { landing, settled: c.x }
  }
  const back = jump(-1)
  const free = jump(0)
  assert(back.landing > 1.3 && back.landing < free.landing - 0.3)
  assert(free.settled - back.settled > 1)
})

test('grazing contact keeps speed, repeated pressure stops the kart, a small tap frees it', () => {
  for (const side of [-1, 1]) {
    const edge = limits(0)[side === 1 ? 1 : 0]
    const x = edge - side * 0.001
    const soft = kart({ x, heading: side * 0.03, slide: side })
    const hard = kart({ x, heading: side * 0.28, slide: side * 9, steer: side })
    drive(soft, 1 / 120, 0)
    drive(hard, 1 / 120, side)
    assert(soft.v > 28.8 && soft.v < 32 && !soft.hit)
    assert(hard.v < 24 && hard.v > 15 && hard.hit && !hard.blocked)
    drive(hard, 0.7, side)
    assert(hard.blocked && hard.v === 0)
    drive(hard, 0.2, 0)
    assert(hard.blocked)
    drive(hard, 1 / 120, -0.15 * side)
    assert(!hard.blocked && !hard.rail)
    drive(hard, 0.45, 0)
    assert(hard.v > 6 && (edge - hard.x) * side > 0.15)
  }
})

// Enable with KART_MATRIX=1 npm test. Each cell runs a full eight-kart race
// including weapons, collision resolution and a fixed seed for item draws.
if (process.env.KART_MATRIX)
  test('all AI drivers finish every course at every difficulty', () => {
    let seed = 912
    const random = Math.random
    Math.random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
    try {
      for (const course of courses) {
        selectCourse(course.id)
        const means = []
        for (let level = 0; level < 3; level++) {
          const cars = Array.from({ length: 8 }, (_, n) => driver(n, (course.id + n) % 10))
          for (let i = 1; i <= 120 * 245; i++) {
            for (const c of cars) {
              advance(c, cpu(c, cars[0].d, level), 1 / 120, i / 120, undefined, cars)
              assert(Number.isFinite(c.d + c.x + c.v + c.yaw))
            }
            for (const a of cars) for (const b of cars) if (a.i < b.i) collide(a, b)
            if (cars.every((c) => c.done)) break
          }
          assert(
            cars.every((c) => c.done && c.times.length === 3),
            course.name + ' level ' + level,
          )
          means.push(cars.reduce((sum, c) => sum + c.done, 0) / cars.length)
        }
        console.log(
          course.name,
          'mean finish times in seconds',
          means.map((t) => t.toFixed(2)),
        )
        assert(means[0] > means[1] && means[1] > means[2])
      }
    } finally {
      selectCourse(0)
      Math.random = random
    }
  })
