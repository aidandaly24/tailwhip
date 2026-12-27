import { test } from 'node:test'
import assert from 'node:assert/strict'
import { encodeSave, profile, newCup } from '../src/career.js'
import { saveChoice } from '../src/save-choice.js'

function save(data = {}, active = null, character = 0, best = null) {
  const p = profile({ ...profile(), ...data })
  return encodeSave(p, { character, color: character }, [best, null, null], active)
}
const blank = save()
const raced = { races: 4, xp: 760, cups: [1], stars: [2], mastery: [320] }

test('a fresh install follows the account, and an advanced device can catch the account up', () => {
  for (let i = 1; i < 96; i++) {
    const newer = save({ races: i, xp: 125 * i })
    const older = save({ races: i - 1, xp: 125 * (i - 1) })
    assert.equal(saveChoice(older, newer), 'account')
    assert.equal(saveChoice(newer, older), 'device')
    assert.equal(saveChoice(newer, newer), 'account')
  }
  assert.equal(saveChoice(blank, save(raced)), 'account')
  assert.equal(saveChoice(save(raced, null, 1), save(raced, null, 2)), 'account')
})

test('unique records, earned gear, goals, stars or medals cannot be traded away for XP', () => {
  for (const delta of [
    { aerial: true }, { cups: [2] }, { legacyTracks: 32 }, { stars: [3] },
    { mastery: [420] }, { cupPass: 2 }, { hiddenGear: 8 }, { rally: { wraps: 2 } },
    { records: [[null, 79]] }, { daily: { id: 100, n: 1 } }, { weekly: { id: 10, n: 2 } },
  ]) {
    const other = save({ ...delta, races: 1, xp: 150 })
    assert.equal(saveChoice(other, save(raced)), 'ask', JSON.stringify(delta))
    assert.equal(saveChoice(save(raced), other), 'ask', JSON.stringify(delta))
  }
  const record = save({}, null, 0, 63)
  assert.equal(saveChoice(record, save(raced, null, 0, 66)), 'ask')
  assert.equal(saveChoice(record, save(raced, null, 0, 61)), 'account')
})

test('a continuing cup follows its next round and keeps independent standings separate', () => {
  const cup = newCup(0, 0, 1)
  const round = { ...cup, round: 1, totals: [15, 12, 10, 8, 6, 4, 2, 1], last: [0, 1, 2, 3, 4, 5, 6, 7] }
  assert.equal(saveChoice(save({}, cup), save(raced, round)), 'account')
  assert.equal(saveChoice(save(raced, round), save({}, cup)), 'device')
  assert.equal(saveChoice(save({}, cup), save(raced, { ...round, id: 1 })), 'ask')
  assert.equal(saveChoice(save({}, cup), save(raced)), 'ask')
  assert.equal(saveChoice(save({}, round), save(raced, { ...round, last: [...round.last].reverse() })), 'ask')
})

test('weekly receipts remain tied to their own key and totals never add twice', () => {
  const result = (key, points, races) => save({
    races, xp: races * 125, rally: { play: { week: 2020, points, key: key.repeat(32) } },
  })
  assert.equal(saveChoice(result('a', 1, 1), result('a', 2, 2)), 'account')
  assert.equal(saveChoice(result('a', 1, 1), result('b', 2, 2)), 'ask')
  assert.equal(saveChoice(result('a', 2, 1), result('a', 1, 2)), 'ask')
})
