import test from 'node:test'
import assert from 'node:assert/strict'
import { profile, encodeSave, decodeSave } from '../src/career.js'
import { driver, L } from '../src/sim.js'
import { standing, awardMastery } from '../src/mastery.js'
import { updatePlaces, finishReel, honors } from '../src/replay.js'
import { deviceClub, packGhost, unpackGhost } from '../src/travel.js'
import { recording } from '../src/ghost.js'
import { controller, feedback } from '../src/feedback.js'

test('Challenge rewards stay with one driver across a save round trip', () => {
  const p = profile(),
    c = driver(0, 0)
  c.character = 0
  c.stats.clean = 2
  const r = awardMastery(p, c, 1)
  assert(r.met && r.level === 2)
  assert.deepEqual(r.prizes, ['Afterburn wing'])
  assert.equal(p.mastery[1], 0)
  p.hiddenGear = 1
  const next = decodeSave(encodeSave(p, { character: 0, color: 0 }, [null, null, null])).career
  assert.deepEqual(next.mastery, p.mastery)
  assert.equal(next.hiddenGear, 1)
  assert.equal(standing(2400).prestige, 2)
  assert.equal(standing(2399).prestige, 1)
  assert.equal(profile({ xp: 930 }).mastery.length, 10)
})
test('A late reported finish can be replayed twice without changing live cars', () => {
  const a = driver(0),
    b = driver(1),
    cars = [a, b]
  a.character = 0
  b.character = 1
  a.stats.hits = 4
  b.stats.clean = 6
  const film = finishReel(cars)
  a.d = 0
  b.d = 5
  updatePlaces(cars, 3)
  for (let i = 0; i < 700; i++) {
    a.d = L * 3 - (35 * (700 - i)) / 120
    b.d = a.d - 3
    a.v = b.v = 35
    film.record(i / 120)
  }
  a.d = 3 * L
  a.done = 5.71
  film.record(5.84)
  const clip = film.clip()
  assert(clip.photo)
  clip.sample(0.12)
  const first = clip.cars[0].d
  assert(first < a.d - 33)
  assert(clip.sample(1))
  assert(clip.cars[0].d > first)
  assert(!clip.sample(4))
  assert.equal(a.d, L * 3)
  const again = film.clip()
  again.sample(0.12)
  assert.equal(again.cars[0].d, first)
  assert.deepEqual(
    honors(cars).map((a) => a.points),
    ['6 clean', '1 gained', '4 hits'],
  )
})
test('Portable ghosts have bounded input and keep personal records separate', () => {
  for (const length of [254, 1050, 1810, 8999]) {
    const data = Array.from({ length }, (_, i) => [i * 1240, 500, 100, 200, 0, 0, 0, 0])
    const time = length / 10
    const code = packGhost({ track: 3, character: 0, look: 0, color: 0, time, data }, 'Friend')
    assert(code.length <= 4096)
    const run = unpackGhost(code)
    assert.equal(run.name, 'Friend')
    assert.equal(run.time, time)
    const c = driver(0)
    c.done = time + 1
    const ghost = recording(3, c, null, run)
    assert(Math.abs(ghost.frame(1.5).d - 18.6) < 0.1)
    assert.equal(ghost.frame(time + 1), null)
  }
  for (const bad of ['', 'v1.34', 'v1.' + 'a'.repeat(9999), 'v1.' + btoa('[]|')])
    assert.equal(unpackGhost(bad), null)
})
test('Device clubs only include shared finishes in the selected group', () => {
  const rows = [
    { name: 'A', time: 100, you: true },
    { name: 'B', time: 104 },
  ]
  const a = deviceClub('a', 'Club!', [
    { team: 'a', entries: rows, course: 1 },
    { team: 'b', entries: rows, course: 2 },
    { team: 'a', entries: rows.slice(0, 1), course: 0 },
    { team: 'a', entries: rows, course: 3 },
  ])
  assert.equal(a.races, 2)
  assert.equal(a.rows[0].points, 30)
  assert.deepEqual(a.rows[0].bests, { 1: 100, 3: 100 })
})
test('Controller deadzone, rear throw and rumble on hit edges', () => {
  const pad = {
    mapping: 'standard',
    axes: [0.1],
    buttons: [],
    vibrationActuator: {
      playEffect() {
        count++
      },
    },
  }
  let count = 0
  const saved = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  try {
    Object.defineProperty(globalThis, 'navigator', {
      value: { getGamepads: () => [null, pad] },
      configurable: true,
    })
    assert.equal(controller().axis, 0)
    pad.buttons[2] = { pressed: true }
    pad.axes[0] = -1
    assert(controller().rear && controller().use)
    assert.equal(controller().axis, -1)
    const car = { tier: 0 }
    feedback(car, true, false)
    car.hit = 1
    feedback(car, true, false)
    feedback(car, true, false)
    assert.equal(count, 1)
    car.tier = 1
    feedback(car, false, false)
    assert.equal(count, 1)
  } finally {
    if (saved) Object.defineProperty(globalThis, 'navigator', saved)
    else delete globalThis.navigator
  }
})
