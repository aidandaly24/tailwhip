// node qa/balance.mjs [--level=rookie|sport|turbo|pro|elite] [--seeds=3] [--json]
// Run the same 120 Hz simulation as a solo race, using AI for the player's
// controls too. Compare controls by seat and character separately. Seat 0
// starts sixth, so its seat number is not its starting grid position.
import { parseArgs } from 'node:util'
import { advance, collide, cpu, driver, order } from '../src/sim.js'
import { courses, selectCourse } from '../src/courses.js'
import { crew } from '../src/career.js'

const { values } = parseArgs({
  options: {
    level: { type: 'string', default: 'sport' },
    seeds: { type: 'string', default: '3' },
    json: { type: 'boolean' },
  },
})
const level = ['rookie', 'sport', 'pro', 'turbo', 'elite'].indexOf(
  values.level === 'easy' ? 'rookie' : values.level,
)
const seeds = Number(values.seeds)
if (level < 0 || !Number.isSafeInteger(seeds) || seeds < 1)
  throw new Error('Choose rookie, sport, turbo, pro or elite and at least one integer seed.')
const grid = [5, 1, 2, 3, 4, 0, 6, 7]
const seconds = 330
function race(track, seed) {
  let x = seed * 1253 + track.id + 37
  Math.random = () => (x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296
  selectCourse(track.id)
  const cars = grid.map((start, i) =>
    Object.assign(driver(i, i, start), {
      character: (i + track.id + seed * 3) % 8,
      bot: i !== 0,
    }),
  )
  for (let tick = 1; tick <= seconds * 120; tick++) {
    for (const c of cars) advance(c, cpu(c, cars[0].d, level, cars), 1 / 120, tick / 120, undefined, cars)
    for (let a = 0; a < cars.length; a++) for (let b = a + 1; b < cars.length; b++) collide(cars[a], cars[b])
    if (cars.every((c) => c.done)) break
  }
  const finish = cars.sort(order).map(({ i, character, done, stats }, place) => ({
    seat: i,
    character,
    time: done || null,
    place: done ? place + 1 : null,
    uses: stats.uses,
    hits: stats.hits,
    shortcuts: stats.shortcuts,
  }))
  const gap = finish[1].time ? finish[1].time - finish[0].time : null
  return { course: track.name, seed, gap, finish }
}

const races = []
const original = Math.random
try {
  for (let seed = 1; seed <= seeds; seed++) for (const track of courses) races.push(race(track, seed))
} finally {
  Math.random = original
}
const all = races.flatMap((r) => r.finish)
const round = (n) => Math.round(n * 100) / 100
const rates = (rows) =>
  Object.fromEntries(
    ['uses', 'hits', 'shortcuts'].map((k) => [k, round(rows.reduce((s, x) => s + x[k], 0) / rows.length)]),
  )
function measure(rows) {
  const finished = rows.filter((c) => c.place)
  return {
    wins: rows.filter((c) => c.place === 1).length,
    meanPlace: finished.length ? round(finished.reduce((s, c) => s + c.place, 0) / finished.length) : null,
    dnf: rows.length - finished.length,
    ...rates(rows),
  }
}
const gaps = races
  .map((r) => r.gap)
  .filter((g) => g != null)
  .sort((a, b) => a - b)
const mid = gaps.length >> 1
const under = gaps.filter((g) => g < 1).length
const report = {
  level: values.level,
  seeds,
  races: races.length,
  starts: all.length,
  dnf: all.filter((c) => !c.time).length,
  medianGapSeconds: gaps.length ? round((gaps[mid] + gaps[(gaps.length - 1) >> 1]) / 2) : null,
  subSecondFinishes: under,
  subSecondPercent: gaps.length ? round((100 * under) / gaps.length) : null,
  perKart: rates(all),
  bySeat: grid.map((start, seat) => ({
    seat,
    grid: start + 1,
    ...measure(all.filter((c) => c.seat === seat)),
  })),
  byCharacter: grid.map((_, id) => ({
    name: crew[id].name,
    ...measure(all.filter((c) => c.character === id)),
  })),
}
if (values.json) console.log(JSON.stringify({ ...report, results: races }))
else {
  console.log(report.level, report.races, 'races,', report.starts, 'starts,', report.dnf, 'DNFs')
  console.log(
    'Median gap (s)',
    report.medianGapSeconds,
    '· sub-second finishes',
    under,
    'of',
    gaps.length,
    '(' + report.subSecondPercent + '%)',
  )
  console.log('Mean per kart', report.perKart)
  console.table(report.bySeat)
  console.table(report.byCharacter)
}
if (report.dnf) {
  for (const r of races)
    for (const c of r.finish)
      if (!c.time)
        console.error(
          'DNF at',
          seconds,
          'seconds',
          r.course,
          'seed',
          r.seed,
          'seat',
          c.seat,
          crew[c.character].name,
        )
  process.exitCode = 1
}
