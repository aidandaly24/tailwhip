import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  profile,
  crew,
  cups,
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
    for (const bad of [null, -1, 12, undefined, '1', 0.5, NaN]) {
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
  const old = profile()
  old.records.length = 6
  old.records[4][2] = 100
  const p = saved(old).career
  assert.equal(p.records[4][2], 100)
  assert(trackOpen(p, 4))
  assert(trackOpen(p, 5))
  assert(!trackOpen(p, 1))
  for (const medal of [1, 2, 3]) {
    const summit = profile({ cups: [medal] })
    assert.equal(raceUnlocks(p, summit).cup, 1)
    assert(!cupOpen(summit, 2))
    const afterdark = profile({ cups: [medal, medal] })
    assert.equal(raceUnlocks(summit, afterdark).cup, 2)
    assert.deepEqual(
      trackOrder.filter((id) => trackOpen(saved(afterdark).career, id)),
      [0, 2, 3, 1, 4, 5],
    )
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

test('every championship has four exclusive circuits with a complete unlock path', () => {
  assert.equal(cups.length, 3)
  for (const c of cups) assert.equal(c.tracks.length, 4)
  assert.deepEqual(
    [...trackOrder].sort((a, b) => a - b),
    Array.from({ length: 12 }, (_, i) => i),
  )
  const p = profile()
  p.cups = [3, 3, 3]
  assert.deepEqual(
    trackOrder.filter((id) => trackOpen(saved(p).career, id)),
    [0],
  )
})

test('all 512 combinations of old medals and records keep their six-track access through cloud sync', () => {
  const ids = [0, 2, 3, 1, 4, 5]
  const schedules = [
    [0, 2, 3, 1],
    [1, 3, 4, 5],
    [5, 2, 0, 4],
  ]
  for (let wins = 0; wins < 8; wins++)
    for (let times = 0; times < 64; times++) {
      const data = {
        xp: 0,
        races: 4,
        cups: schedules.map((_, i) => Number(Boolean(wins & (1 << i)))),
        records: ids.map((_, i) => [times & (1 << i) ? 100 : null]),
      }
      const old = 'GP2-' + btoa(JSON.stringify([data, 0, 0, [null, null, null], [0, 0, 0, 0], null]))
      const migrated = decodeSave(old).career
      const synced = saved(migrated).career
      const played = (id) =>
        data.records[id].some(Boolean) || schedules.some((tracks, i) => data.cups[i] && tracks.includes(id))
      for (const [i, id] of ids.entries()) {
        const open = i === 0 || played(id) || played(ids[i - 1])
        assert.equal(trackOpen(migrated, id), open)
        assert.equal(trackOpen(synced, id), open)
      }
    }
})
