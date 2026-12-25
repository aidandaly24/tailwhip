import test from 'node:test'
import assert from 'node:assert/strict'
import {
  profile,
  settle,
  newCup,
  podiumOrder,
  scoreCup,
  encodeSave,
  decodeSave,
  goals,
  unlocked,
  crew,
} from '../src/career.js'
import { fracture, selectCourse, hazards, hazardAt } from '../src/courses.js'
const make = (stats = {}) => ({ character: 0, stats: { slides: 0, uses: 0, tricks: 0, ...stats } })
test('four rounds settle ties on final result, first gold unlocks Sol and backup includes current cup', () => {
  const cup = newCup(0, 0, 2)
  let p = profile(),
    rank = [0, 1, 2, 3, 4, 5, 6, 7]
  for (let i = 1; i <= 4; i++) {
    ;[rank[1], rank[0]] = [rank[0], rank[1]]
    let medal = scoreCup(
      cup,
      rank.map((i) => ({ i })),
    )
    assert.equal(medal, i < 4 ? 0 : 3)
    const result = settle(p, make({ tricks: 3 }), rank.indexOf(0) + 1, false, undefined, { cup: 0, medal })
    p = result.next
    assert(unlocked(p, crew[8]))
    assert.equal(unlocked(p, crew[9]), i === 4)
    if (i < 4)
      assert.deepEqual(
        decodeSave(encodeSave(p, { color: 0, character: 0 }, [null, null, null], cup)).active,
        cup,
      )
  }
  assert.equal(podiumOrder(cup)[0], 0)
  assert.equal(cup.totals[0], cup.totals[1])
  assert.deepEqual(p.cups, [3, 0, 0])
})
test('invalid championship never reaches the grid', () => {
  const cup = newCup(1, 0, 0)
  cup.last = [2, 2, 1, 3, 4, 5, 6, 7]
  cup.round = 1
  assert.throws(() => decodeSave(encodeSave(profile(), { color: 0, character: 0 }, [null, null, null], cup)))
})
test('challenges pay once per period and refresh', () => {
  const now = new Date(2026, 11, 21, 14)
  let p = profile()
  const car = make({ slides: 45, uses: 55, pads: 15, tricks: 11 })
  const payouts = []
  for (let i = 0; i < 10; i++) {
    const reward = settle(p, car, 1, false, undefined, { now })
    p = reward.next
    payouts.push(...reward.bonuses.map((b) => b[0]))
  }
  for (const k of ['Daily', 'Weekly']) assert.equal(payouts.filter((q) => q === k).length, 1)
  assert(goals(p, new Date(2026, 11, 28, 11)).every((g) => g.n === 0))
})
test('the volcanic lane falls with the eruption, with an open lane to escape', () => {
  try {
    selectCourse(5)
    for (const h of hazards) {
      const peak = (Math.PI / 2 - h.phase) / 1.02
      const { x } = hazardAt(h, peak)
      assert(fracture(h.d, x, peak) < -0.45)
      assert.equal(Math.abs(fracture(h.d, x, peak + Math.PI / 1.02)), 0)
      assert.equal(fracture(h.d, -x, peak), 0)
    }
  } finally {
    selectCourse(0)
  }
})
test('legacy backups keep all three Alpine GP records', () => {
  const src = 'APEX1-' + btoa(JSON.stringify([224, 1, [1], 0, 2, [118.5, null, 110.1]]))
  const result = decodeSave(src)
  assert.deepEqual(result.career.records[0], [118.5, null, 110.1, null])
  assert.equal(result.career.xp, 224)
})
