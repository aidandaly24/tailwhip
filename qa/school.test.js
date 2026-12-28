import { test } from 'node:test'
import assert from 'node:assert/strict'
import { driver, advance, trickWindow } from '../src/sim.js'
import { lessonDelta, lessonRun } from '../src/school.js'
import { selectCourse } from '../src/courses.js'
selectCourse(0)
function attempt(id, driverID = 0, hz = 120, touch = true) {
  const c = driver(0, driverID)
  const run = lessonRun(id, c)
  let t = 0,
    finished = false
  const step = (duration, input = {}) => {
    const keys = { gas: true, touch, ...input }
    for (let i = 0; i < Math.round(duration * hz) && !finished; i++) {
      if (!run.begin(keys)) continue
      t += 1 / hz
      advance(c, keys, 1 / hz, t)
      finished = run.tick(t)
    }
  }
  return {
    c,
    run,
    step,
    get finished() {
      return finished
    },
  }
}
const right = { steer: 1, drift: true },
  left = { steer: -1, drift: true }
test('the coach preserves normal frame timing and keeps a block playable through long stalls', () => {
  for (const slow of [false, true]) {
    for (const hz of [20, 30, 60, 90, 120]) {
      assert.equal(lessonDelta(1 / hz, slow), (1 / hz) * (slow ? 0.65 : 1))
    }
    const a = attempt(2)
    a.step(1 / 120, { swap: true })
    a.step(1.3)
    assert(a.c.mark > 0 && a.c.mark <= 0.32)
    for (let frame = 0; frame < 4; frame++) a.step(lessonDelta(0.25, slow))
    assert(a.c.mark > 0)
    a.step(1 / 120, { use: true })
    a.step(1)
    assert.equal(a.run.result.stars, 3)
  }
})
test('rolling starts wait for both inputs, preserve the grid and cannot earn competitive progress', () => {
  const { run, c, step } = attempt(0)
  const line = c.d
  step(1, { steer: 1 })
  step(1, { drift: true })
  step(1, left)
  assert(!run.started && c.d === line)
  step(1.49, right)
  assert(c.tier === 3 && c.exitWindow)
  step(0.65)
  assert.equal(run.result.stars, 3)
  assert(!c.done && !c.stats.pickups && c.trial)
  assert(run.result.speed > 138)
})
test('the two drift challenges use achievable windows for ten drivers and both steering models', () => {
  for (let id = 0; id < 10; id++)
    for (const touch of [true, false])
      for (const hz of [30, 60, 120]) {
        const a = attempt(0, id, hz, touch)
        a.step(1.55, right)
        a.step(0.55)
        assert(a.finished && a.run.result.stars === 3, JSON.stringify([id, touch, hz, a.run.result]))
        const b = attempt(1, id, hz, touch)
        b.step(1.2, right)
        b.step(0.2)
        b.step(1.3, left)
        b.step(0.6)
        assert(b.finished && b.run.result.stars === 3, JSON.stringify([id, touch, hz, b.run.result]))
        assert.equal(b.c.stats.chains, 1)
      }
})
test('feedback distinguishes an early release from missing the end of gold', () => {
  for (const [delay, note] of [
    [0.68, 'Early release'],
    [1.8, 'Late release'],
  ]) {
    const a = attempt(0)
    a.step(delay, right)
    a.step(0.6)
    assert(a.finished)
    assert.equal(a.run.result.title, note)
    assert.equal(a.run.result.stars, 1)
  }
})
test('the defense drill waits for a swap and distinguishes a perfect block from an early shield or a hit', () => {
  for (const [when, stars] of [
    [1.39, 3],
    [0.52, 2],
    [1.8, 0],
  ]) {
    const a = attempt(2)
    a.step(1, { use: true })
    assert(!a.run.started && a.c.reserve === 'shield')
    a.step(1 / 120, { swap: true })
    a.step(when)
    a.step(0.02, { use: true })
    a.step(2)
    assert(a.finished)
    assert.equal(a.run.result.stars, stars)
    assert.equal(a.c.stats.parries, Number(stars === 3))
  }
})

test('the airborne trick cue expires exactly when the input stops working', () => {
  selectCourse(2)
  try {
    for (const delay of [0.1, 0.52, 0.64, 0.73]) {
      const c = Object.assign(driver(0), { d: 472.2, x: -3.27, v: 36, trial: true })
      const tick = (trick = false) => advance(c, { gas: true, steer: 0, trick }, 1 / 120, c.elapsed + 1 / 120)
      for (let i = 0; i < Math.round(120 * delay); i++) tick()
      assert(c.air > 0.12)
      const prompted = !!trickWindow(c)
      assert.equal(prompted, delay < 0.6)
      tick(true)
      assert.equal(!!c.trick, prompted)
      assert.equal(trickWindow(c), 0)
      while (c.air) tick()
      assert.equal(c.stats.tricks, Number(prompted))
      assert.equal(c.boost, prompted ? 1.24 : 0)
    }
  } finally {
    selectCourse(0)
  }
})

test('air trick waits for input and teaches a fresh tap for all drivers', () => {
  selectCourse(2)
  try {
    for (let id = 0; id < 10; id++) {
      for (const touch of [true, false]) {
        const a = attempt(3, id, 120, touch)
        a.step(1)
        assert.equal(a.run.started, false)
        a.step(0.06, { drift: true })
        a.step(1.16)
        assert(trickWindow(a.c) > 0)
        a.step(0.05, { drift: true })
        a.step(1.6)
        assert.equal(a.c.stats.tricks, 1)
        assert(a.finished && a.run.result.stars === 3)
      }
    }
    const b = attempt(3)
    b.step(3, { drift: true })
    assert.equal(b.run.result.stars, 1)
    const missed = attempt(3)
    missed.step(0.04, { drift: true })
    missed.step(4, { steer: 1 })
    assert.equal(missed.run.result.stars, 0)
  } finally {
    selectCourse(0)
  }
})

test('a real countersteer on the golden exit beats the Tailwhip lesson, a regular exit earns two', () => {
  selectCourse(0)
  for (let id = 0; id < 10; id++)
    for (const touch of [false, true]) {
      const a = attempt(4, id, 120, touch)
      a.step(1.55, right)
      a.step(1 / 120, { steer: -1 })
      a.step(0.6)
      assert.equal(a.run.result.stars, 3)
      assert.equal(a.c.stats.whips, 1)
      assert(a.finished)
    }
  const b = attempt(4)
  b.step(1.55, right)
  b.step(0.7)
  assert.equal(b.run.result.stars, 2)
  const c = attempt(5)
  c.step(1)
  assert(!c.run.started)
  c.step(1 / 120, { fuse: true })
  c.step(1.3)
  assert(c.finished)
  assert.equal(c.run.result.stars, 3)
  assert.equal(c.c.stats.fusions, 1)
  assert(!c.c.item && !c.c.reserve)
})
