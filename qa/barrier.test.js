import { test } from 'node:test'
import assert from 'node:assert/strict'
import { courses, limits, selectCourse, L } from '../src/courses.js'
import { driver, advance } from '../src/sim.js'
import { stillTouching } from '../src/steering.js'
import { encodeInput, decodeInput } from '../src/league.js'

function run(c, keys, seconds, hz = 120) {
  for (let i = 0; i < Math.round(seconds * hz); i++)
    advance(c, keys, 1 / hz, c.elapsed + 1 / hz)
}

function crash(side, hz, touch) {
  const d = L + 19
  const edge = limits(d)[side > 0 ? 1 : 0]
  const c = Object.assign(driver(0, 1), {
    trial: true, d, lap: 1, x: edge - side * 0.001, v: 31,
    heading: side * 0.29, slide: side * 8, steer: side,
  })
  const input = { gas: true, steer: side, touch }
  for (let i = 0; i < 2 * hz && !c.rail; i++) run(c, input, 1 / hz, hz)
  assert.equal(c.rail, side)
  assert.equal(c.v, 0)
  return c
}

test('both rails release neutral and held controls from rest across the full track list', () => {
  for (const { id } of courses) {
    selectCourse(id)
    for (const side of [-1, 1]) for (const hz of [30, 60, 120]) for (const touch of [true, false]) {
      for (const steer of [side, 0]) {
        const c = crash(side, hz, touch)
        const start = c.d, x = c.x
        const input = { gas: true, steer, touch, drift: true }
        run(c, input, 0.4, hz)
        assert(c.blocked && !c.v && c.d === start)
        run(c, input, 0.8, hz)
        assert(!c.blocked && !c.rail && !c.boost && c.v > 4 && c.d > start + 0.6, [id, side, hz, touch, steer].join('/'))
        assert((x - c.x) * side > 0.18)
        assert.equal(c.lap, 1)
      }
    }
  }
})

test('Redrock lap two respects brake and releases instantly on a steering correction', () => {
  selectCourse(9)
  for (const side of [-1, 1]) {
    const c = crash(side, 120, true), d = c.d
    run(c, { gas: true, touch: true, steer: side, brake: true, drift: true }, 2)
    assert(!c.rail && c.d === d && c.v === 0)
    run(c, { gas: true, touch: true, steer: 0 }, 0.5)
    assert(c.v > 6 && c.d > d + 1)
    const manual = crash(side, 120, true)
    run(manual, { gas: true, touch: true, steer: -side * 0.14 }, 1 / 120)
    assert(!manual.rail && !manual.railAssist && manual.v > 0)
  }
})

test('ranked replay agrees on recovery and an unattended phone cannot complete the course', () => {
  selectCourse(9)
  const local = crash(-1, 120, true), server = structuredClone(local)
  const start = local.d
  for (let i = 0; i < 120 * 60; i++) {
    const keys = { gas: true, touch: true, steer: i < 92 ? -1 : 0, drift: i < 86 }
    run(local, keys, 1 / 120)
    run(server, decodeInput(encodeInput(keys)), 1 / 120)
  }
  assert.equal(local.d, server.d)
  assert.equal(local.x, server.x)
  assert(local.d > start + 2 && local.d < start + L && local.rail)
  run(local, { gas: true, touch: true, steer: -local.rail }, 0.45)
  assert(!local.rail && local.v > 5)
})

test('native steering follows the original finger across buttons independently of pointer IDs', () => {
  const icon = {}, left = { contains: (t) => t === icon }
  const thumb = { identifier: 0, target: icon }
  const drift = { identifier: 7, target: {} }
  const state = { id: 7, target: left }
  const event = (type, touches, changedTouches) => ({ type, touches, changedTouches })
  assert(stillTouching(state, event('touchstart', [thumb], [thumb])))
  assert.equal(state.touchId, 0)
  assert(stillTouching(state, event('touchstart', [thumb, drift], [drift])))
  assert(stillTouching(state, event('touchend', [thumb], [drift])))
  assert(!stillTouching(state, event('touchend', [drift], [thumb])))
  assert(!stillTouching(state, event('touchcancel', [], [thumb])))
  const next = { identifier: 9, target: icon }
  assert(!stillTouching(state, event('touchstart', [next], [next])))
})
