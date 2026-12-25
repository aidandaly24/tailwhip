import { test } from 'node:test'
import assert from 'node:assert/strict'
import { roomOrder, standings } from '../src/scores.js'
const host = { slot: 0, seat: 'a', name: 'Skipper', character: 0, done: 72.411 }
const guest = { slot: 1, seat: 'b', name: 'SeaFox', character: 1, done: 72.41 }
test('dead heats give the same order on both clients', () => {
  const local = { ...guest, done: 72.4109 }
  for (const cars of [
    [host, local],
    [local, host],
  ])
    assert.equal(cars.sort(roomOrder)[0].seat, host.seat)
})
test('friend championship ties go to the higher finisher in the latest race', () => {
  const log = [
    {
      results: [
        { ...host, points: 15 },
        { ...guest, points: 12 },
      ],
    },
  ]
  for (const cars of [
    [host, guest],
    [guest, host],
  ]) {
    const board = standings({ log, cars }, true)
    assert.deepEqual(
      board.map((e) => [e.name, e.points]),
      [
        ['SeaFox', 27],
        ['Skipper', 27],
      ],
    )
  }
  assert.equal(standings({ log })[0].seat, host.seat)
})
test('unfinished racers earn no points and a reused slot belongs to a different driver', () => {
  const log = [
    {
      results: [
        { ...host, points: 15 },
        { ...guest, points: 12 },
      ],
    },
  ]
  const board = standings({ log, cars: [host, { ...guest, seat: 'c', done: 0 }] }, true)
  assert.deepEqual(
    board.map((e) => [e.seat, e.points]),
    [
      ['a', 30],
      ['b', 12],
      ['c', 0],
    ],
  )
})
