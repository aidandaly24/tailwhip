// The balance grid uses the eight regular drivers. Rook and Sol only race
// when selected, so exercise each one in the player seat for full cups.
import assert from 'node:assert/strict'
import { advance, collide, cpu, driver, order } from '../src/sim.js'
import { rivals } from '../src/difficulty.js'
import { selectCourse } from '../src/courses.js'
import { crew, cups, newCup, scoreCup, validateCup, prizes, profile } from '../src/career.js'
import { cupDuel } from '../src/duel.js'
import { updatePlaces, finishReel } from '../src/replay.js'

const save = profile({ aerial: true, cups: [3, 3, 3], xp: 60000 })
const grid = [5, 1, 2, 3, 4, 0, 6, 7]
const points = prizes.reduce((sum, prize) => sum + prize, 0)
const stats = { races: 0, reloads: 0, frames: 0 }

function round(series) {
  const { id, round, character, totals, level } = series
  selectCourse(cups[id].tracks[round])
  const cars = series.grid.map((driverId, i) => {
    const car = driver(i, (i + character) % crew.length, grid[i])
    car.character = driverId
    car.bot = i !== 0
    if (round) {
      const [closest] = totals
        .map((p, q) => ({ q, gap: Math.abs(p - totals[i]) }))
        .filter((x) => x.q !== i)
        .sort((a, b) => a.gap - b.gap)
      car.rival = series.grid[closest.q]
    }
    return car
  })
  const duel = cupDuel(series, cars)
  const film = finishReel(cars)
  const slot = series.rivalry?.slot
  if (round) assert.equal(duel.opponent.i, slot)
  const dt = 1 / 120
  let t = 0
  // As in solo play, settle the result when the player crosses the line.
  while (t < 330 && !cars[0].done) {
    t += dt
    for (const c of cars) {
      if (!c.done) advance(c, cpu(c, cars[0].d, level, cars), dt, t, undefined, cars)
    }
    for (let a = 0; a < cars.length; a++) for (let b = a + 1; b < cars.length; b++) collide(cars[a], cars[b])
    if (Math.floor(t * 10) !== Math.floor((t - dt) * 10)) {
      updatePlaces(cars, t)
      duel.observe(t)
    }
    film.record(t)
  }
  assert(cars[0].done > 0 && cars[0].done < 330)
  assert.equal(cars[0].character, character)
  const highlights = film.highlights()
  assert(highlights.some((h) => h.category === 'finish' || h.category === 'personal'))
  for (const h of highlights) {
    const clip = film.clip(h.category)
    const frames = Math.round(24 * clip.duration)
    for (let i = 0; i < frames; i++) {
      clip.seek(i / (frames - 1))
      assert(clip.cars.every((c) => Number.isFinite(c.x + c.yaw + c.d + c.v)))
      stats.frames++
    }
  }
  const ranking = [...cars].sort(order)
  const match = duel.settle(ranking)
  if (round) assert.equal(match.slot, slot)
  scoreCup(series, ranking)
  assert.equal(match.races, round + 1)
  assert.equal(
    totals.reduce((sum, n) => sum + n, 0),
    points * (round + 1),
  )
  stats.races++
}

const original = Math.random
try {
  for (const driver of crew.filter((k) => k.secret)) {
    for (const { id: level, name } of rivals) {
      for (const [id, cup] of cups.entries()) {
        let seed = driver.id * 100 + level * 10 + id
        Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
        let series = newCup(id, driver.id, level)
        for (let i = 0; i < cup.tracks.length; i++) {
          round(series)
          if (series.round === cup.tracks.length) break
          const restored = validateCup(JSON.parse(JSON.stringify(series)), save)
          assert.deepEqual(restored, series)
          series = restored
          stats.reloads++
        }
        assert.equal(series.round, cup.tracks.length)
        console.log(driver.name, cup.name, name, 'passed')
      }
    }
  }
} finally {
  Math.random = original
}
console.log(stats)
