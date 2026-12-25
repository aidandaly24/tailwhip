import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  profile,
  crew,
  cupOpen,
  trackOpen,
  trackOrder,
  newCup,
  encodeSave,
  decodeSave,
  soloGrid,
  mystery,
  raceUnlocks,
} from '../src/career.js'
const settings = { character: 0, color: 0 }
const saved = (career, active) => decodeSave(encodeSave(career, settings, [null, null, null], active))
test('a fresh or multiplayer-only profile starts with one track and one cup', () => {
  for (const p of [profile(), profile({ xp: 9000, races: 90 })]) {
    assert.deepEqual(
      trackOrder.filter((id) => trackOpen(p, id)),
      [0],
    )
    assert.deepEqual(
      [0, 1, 2].filter((i) => cupOpen(p, i)),
      [0],
    )
    for (const bad of [null, -1, 6, undefined, '1', 0.5, NaN]) {
      assert(!cupOpen(p, bad))
      assert(!trackOpen(p, bad))
    }
  }
})
test('solo times open one track at a time in every mode, without repeat rewards', () => {
  for (let mode = 0; mode < 4; mode++) {
    let p = profile()
    for (const [i, id] of trackOrder.entries()) {
      assert(trackOpen(p, id))
      const after = profile(p)
      after.records[id][mode] = 123.456
      const next = saved(after).career
      assert.deepEqual(raceUnlocks(p, next), { cup: -1, tracks: trackOrder.slice(i + 1, i + 2) })
      assert.deepEqual(raceUnlocks(next, next), { cup: -1, tracks: [] })
      assert(!cupOpen(next, 1))
      p = next
    }
  }
})
test('a podium earns the next championship and solo records persist across upgrades', () => {
  const p = profile()
  p.records[4][2] = 100
  assert(trackOpen(p, 4))
  assert(trackOpen(p, 5))
  assert(!trackOpen(p, 1))
  for (const medal of [1, 2, 3]) {
    const summit = profile({ cups: [medal] })
    assert.equal(raceUnlocks(p, summit).cup, 1)
    assert(!cupOpen(summit, 2))
    const afterdark = profile({ cups: [medal, medal] })
    assert.equal(raceUnlocks(summit, afterdark).cup, 2)
    assert(trackOrder.every((id) => trackOpen(afterdark, id)))
  }
})
test('an old advanced cup can resume with the same standings and no mystery CPU drivers', () => {
  const career = profile()
  const old = {
    ...newCup(2, 1, 2),
    grid: [1, 2, 3, 4, 5, 6, 7, 8],
    last: [0, 1, 2, 3, 4, 5, 6, 7],
    totals: [15, 12, 10, 8, 6, 4, 2, 1],
    round: 1,
  }
  const { active } = saved(career, old)
  assert(cupOpen(career, 2, active))
  assert.deepEqual(active.totals, old.totals)
  assert(active.grid.every((id) => !mystery(career, id)))
  assert(cupOpen(saved(profile({ cupPass: 2 })).career, 2))
})
test('CPU drivers never spoil a secret, even when the player uses a secret driver', () => {
  for (const player of crew) {
    const grid = soloGrid(player.id)
    assert.equal(grid[0], player.id)
    assert.equal(new Set(grid).size, 8)
    assert(grid.slice(1).every((id) => !crew[id].secret))
  }
  const before = profile({ xp: 99999, cups: [2, 1, 2] })
  const after = saved(profile({ ...before, cups: [2, 1, 3], aerial: true })).career
  for (const id of [8, 9]) {
    assert(mystery(before, id))
    assert(!mystery(after, id))
  }
})
