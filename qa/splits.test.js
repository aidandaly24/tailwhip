import { test } from 'node:test'
import assert from 'node:assert/strict'
import { driver } from '../src/sim.js'
import { courses } from '../src/courses.js'
import { recording } from '../src/ghost.js'
import { packGhost, unpackGhost } from '../src/travel.js'
import { trialTiming, ghostClock } from '../src/splits.js'

const close = (a, b, tolerance = 1e-7) => assert(Math.abs(a - b) < tolerance, a + ' vs ' + b)
const frames = (time, length, start = -4) =>
  Array.from({ length: Math.ceil(time * 10) }, (_, i) => [
    Math.round((start + ((length * 3 - start) * (i / 10)) / time) * 1000),
    0,
    0,
    0,
    0,
    0,
    0,
    0,
  ])

test('lookup is monotone through standing starts and stops, and anchored to the finish time', () => {
  const data = [[-4000], [-4000], [0], [2000], [2000], [2000], [4000], [8000]]
  const at = ghostClock({ data, time: 0.81 }, 3)
  close(at(-4), 0)
  close(at(-2), 0.15)
  close(at(2), 0.3)
  close(at(3), 0.55)
  close(at(9), 0.81)
  close(at(10), 0.81)
  assert.equal(at(NaN), null)
  for (const run of [
    null,
    {},
    { time: 0.5, data: [] },
    { time: 2, data: [[0], [NaN]] },
    { time: 0.4, data: [[0], [1000], [-1000]] },
    { time: 16, data },
  ]) {
    assert.equal(ghostClock(run, 3), null)
  }
})

test('exact lap stamps survive sub-frame crossings, live sector gaps are not cumulative', () => {
  const length = 300
  const ghost = { time: 90, data: frames(90, length, 0), name: 'Dawn' }
  const me = driver(0)
  me.d = 0
  const splits = trialTiming(me, length, ghost, true)
  const sectorTimes = [12, 9, 11, 10, 10, 10, 8, 9, 9]
  let stamp = 0
  for (let i = 0; i < 9; i++) {
    stamp += sectorTimes[i]
    me.d = (i + 1) * 100
    if (i % 3 === 2) me.lastLap = stamp
    if (i === 8) me.done = stamp
    splits.record(stamp)
    const live = splits.live(stamp)
    close(live.ghostD, stamp * 10)
    close(live.delta, stamp - 10 * (i + 1))
    close(live.splitDelta, sectorTimes[i] - 10)
    assert.equal(live.split, 1 + (i % 3))
    assert.equal(live.label, 'Dawn')
  }
  assert.deepEqual(splits.results().seconds, sectorTimes)
  close(splits.results().delta, -2)
  me.d = 0
  me.lastLap = 0
  const noGhost = trialTiming(me, length, null, false)
  me.d = 200
  noGhost.record(21)
  close(noGhost.stamps[0], 10.5)
  assert.equal(noGhost.live(21).delta, null)
  me.d = 300.03
  me.lastLap = 30.001
  noGhost.record(30.005)
  close(noGhost.stamps[2], 30.001)
  assert.equal(noGhost.results(), null)
})
test('old and portable friends’ runs give accurate deltas on every course, including the last incomplete sample', () => {
  for (const { id: track, length } of courses) {
    const time = (3 * length + 4) / 33.59
    const local = { track, time, data: frames(time, length), look: 0, color: 0, character: 0 }
    const portable = unpackGhost(packGhost(local, 'Racer'))
    for (const run of [local, portable]) {
      const at = ghostClock(run, length)
      assert(at)
      for (let i = 1; i <= 9; i++) {
        const d = (i / 3) * length
        close(at(d), (d + 4) / 33.59, 0.005)
      }
    }
  }
})
test('practice ghosts keep exact local splits and update only when the player improves', () => {
  const id = 8,
    length = courses[id].length
  function race(duration) {
    const c = driver(0)
    const tape = recording(id, c, { testDrive: true })
    for (let i = 1; i <= duration * 120; i++) {
      const t = i / 120
      c.d = -4 + (3 * length + 4) * (t / duration)
      c.lap = Math.max(0, Math.floor(c.d / length))
      if (c.lap) c.lastLap = ((c.lap * length + 4) / (3 * length + 4)) * duration
      if (i === duration * 120) c.done = c.lastLap = duration
      tape.record(t)
    }
    return tape
  }
  const a = race(110)
  assert(a.finish())
  assert.equal(a.timing.results().reference, null)
  const b = race(118)
  assert(!b.finish())
  assert.equal(b.time, 110)
  assert.equal(b.timing.results().delta, 8)
  assert.deepEqual(b.timing.results().reference, a.timing.results().seconds)
  assert.equal(b.share().splits, undefined)
  const c = race(108)
  assert(c.finish())
  assert.equal(c.timing.results().delta, -2)
})

test('a broken local recording cannot spoil the next ghost or a friend challenge', () => {
  const prior = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  let stored
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: () => JSON.stringify(stored),
      setItem: (_, json) => {
        stored = JSON.parse(json)
      },
    },
  })
  try {
    const track = 0,
      time = 120,
      length = courses[track].length
    const data = frames(time, length)
    const friend = { track, time, data, color: -1, character: 200 }
    const c = driver(0)
    for (const broken of [
      { time: 0, data },
      { time: 1, data: [data[0]] },
      { time, data: [[], ...data.slice(1)] },
    ]) {
      stored = broken
      const solo = recording(track, c)
      assert.equal(solo.frame(0), null)
      assert.equal(solo.time, undefined)
    }
    const tape = recording(track, c, null, friend)
    const pose = tape.frame(10)
    assert.equal(pose.character, 0)
    assert.equal(pose.color, 0)
    assert.equal(tape.frame(NaN), null)
    for (let i = 0; i < data.length; i++) {
      c.d = data[i][0] / 1000
      tape.record(i / 10)
    }
    c.done = time
    c.d = length * 3
    tape.record(time)
    assert(tape.finish())
    assert.equal(recording(track, c).time, time)
    assert(!recording(track, c).finish())
  } finally {
    if (prior) Object.defineProperty(globalThis, 'localStorage', prior)
    else delete globalThis.localStorage
  }
})
