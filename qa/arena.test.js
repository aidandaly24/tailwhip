import test from 'node:test'
import assert from 'node:assert/strict'
import { arena, simulate, delta } from '../server/arena.js'
import { poller, syncBatch } from '../server/arena-batch.js'
import { memoryStore } from '../server/arena-store.js'
import {
  encodeInput,
  decodeInput,
  seedRun,
  rankName,
  dayAt,
  seasonAt,
  opening,
  openingEnd,
  seasonEnd,
  quickOffer,
  earned,
} from '../src/league.js'
import { driver, advance, cpu } from '../src/sim.js'
import { selectCourse, courseId } from '../src/courses.js'

const start = Date.UTC(2026, 9, 3, 12)
const seat = (i) => ({ token: String(i).padStart(32, '0') })
const join = (i, kind = 'ranked') => ({ ...seat(i), kind, op: 'join', name: 'Driver ' + i })
function tape(track = 0, delay = 0) {
  selectCourse(track)
  const c = seedRun(driver(0)),
    inputs = []
  for (let j = 1; j < 35000 && !c.done; j++) {
    const n = encodeInput(j <= delay ? {} : { ...cpu(c, c.d, 1, [c]), touch: true })
    inputs.push(n)
    advance(c, decodeInput(n), 1 / 120, j / 120)
  }
  assert.ok(c.done)
  return { inputs, time: Math.round(c.done * 1000) / 1000 }
}
test('Server replays all twelve circuits from serialized physics checkpoints', () => {
  for (let i = 0; i < 12; i++) {
    const { inputs, time } = tape(i)
    selectCourse(0)
    let p = { color: 0, character: 0, slot: 0, tick: 0 }
    for (let from = 0; from < inputs.length; from += 420) {
      const msg = { from, inputs: inputs.slice(from, from + 420) }
      simulate(p, { course: i, epoch: 0 }, msg, ((from + 421) * 1000) / 120)
      p = JSON.parse(JSON.stringify(p))
    }
    assert.equal(courseId, 0)
    assert.equal(p.state[5], time)
  }
})
test('Casual lobbies, signals, moderation, voting, bot fill, spectator privacy and rematch', async () => {
  const db = memoryStore(),
    call = (msg, t = 0) => arena(db, msg, null, start + t)
  const a = await call(join(1, 'casual'))
  const room = a.room
  const b = await call({ ...join(2, 'casual'), room })
  assert.equal(a.room, b.room)
  const list = await call({ op: 'list' })
  assert.equal(list.online, 2)
  assert.equal(list.casualWaiting, 2)
  assert.equal(list.waiting, 0)
  assert.equal((await call({ op: 'list' }, 16000)).casualWaiting, 0)
  assert.equal((await call({ op: 'list' }, 21000)).online, 0)
  const sync = (i, t, body) => call({ op: 'sync', room, ...seat(i), ...body }, t)
  const c = await sync(1, 200, { vote: 2, signal: 1 })
  assert.equal(c.course, 2)
  assert.equal(c.members[0].signal.n, 1)
  assert.equal((await sync(1, 300, { signal: 2 })).members[0].signal.n, 1)
  assert.ok((await sync(5, 450, {})).error)
  const report = { op: 'report', room, ...seat(1), target: b.members[1].seat, reason: 1 }
  await call(report)
  await call(report)
  assert.equal(db.reports.size, 1)
  await sync(1, 12000, { vote: 2 })
  const r = await sync(2, 15001, {})
  assert.equal(r.grid.filter((g) => g.bot).length, 6)
  assert.ok((await call({ ...join(3, 'casual'), room }, 15100)).error)
  const watcher = await call({ op: 'watch', room }, 15110)
  assert.equal(watcher.slot, -1)
  assert.ok(!JSON.stringify(watcher).includes('token'))
  const state = [4000, 0, 30, 0, 0, 100, 0]
  const epoch = r.epoch
  await sync(1, 21100, {
    state,
    epoch,
    bots: r.grid.filter((g) => g.bot).map((g) => ({ slot: g.slot, state })),
  })
  assert.ok((await sync(2, 21200, { state, epoch })).closed)
  const again = await sync(1, 33300, {})
  assert.equal(again.epoch, 0)
  assert.equal(again.members.length, 2)
  assert.equal(db.drivers.size, 0)
})
test('Competitive seats require accounts, never accept a chosen room, time or bot', async () => {
  const db = memoryStore(),
    call = (m, id, t = 0) => arena(db, m, id, start + t)
  assert.ok((await call(join(1))).error)
  assert.ok((await call({ ...join(1), room: 'mine' }, 'alice')).error)
  const a = await call(join(1), 'alice')
  assert.equal(a.start, 0)
  assert.ok((await call(join(2), 'alice')).error)
  assert.equal((await call({ op: 'list' })).rooms.length, 0)
  assert.ok((await call({ op: 'watch', room: a.room })).error)
  const b = await call(join(2), 'bob')
  const msg = { ...seat(1), op: 'sync', room: b.room }
  const r = await call(msg, null, 9200)
  assert.equal(r.grid.length, 2)
  assert.equal(
    r.grid.some((g) => g.bot),
    false,
  )
  const fake = await call(
    { ...msg, epoch: r.epoch, state: [3800, 0, 40, 0, 0, 2, 0], from: 0, inputs: Array(600).fill(383) },
    null,
    15000,
  )
  assert.equal(fake.ack, 12)
  assert.equal(fake.members[0].state[5], 0)
  const dup = await call({ ...msg, epoch: r.epoch, from: 0, inputs: [383] }, null, 16000)
  assert.equal(dup.ack, 12)
  assert.ok(!JSON.stringify(dup).includes('alice'))
})
test('Five ranked finishes, history, rivals, rewards, repeat settlement, reset and daily standings', async () => {
  const db = memoryStore()
  let now = start
  const settlements = []
  db.settled = (kind, n) => settlements.push([kind, n])
  const call = (m, id) => arena(db, m, id, now)
  const runs = [tape(), tape(0, 500)]
  for (let round = 0; round < 5; round++) {
    const { room } = await call(join(1), 'a')
    now += 5100
    await call(join(2), 'b')
    now += 9100
    const sync = (i, body = {}) => call({ ...seat(i + 1), room, op: 'sync', ...body })
    const { epoch } = await sync(0)
    await sync(1)
    let final
    for (let from = 0; from < runs[1].inputs.length && !final?.closed; from += 500) {
      now = epoch + Math.ceil(((from + 501) * 1000) / 120)
      for (const [i, run] of runs.entries())
        final = await sync(i, { epoch, from, inputs: run.inputs.slice(from, from + 500) })
    }
    assert.ok(final.closed)
    assert.ok(final.result.change < 0)
    assert.equal((await sync(0)).result.time, runs[0].time)
    assert.equal((await sync(0)).result.races, round + 1)
    assert.equal((await call({ op: 'season' })).top.length, round < 4 ? 0 : 2)
  }
  const p = (await call({ op: 'profile' }, 'a')).profile
  assert.equal(p.wins, 5)
  assert.deepEqual(settlements, Array(5).fill(['ranked', 2]))
  assert.equal(p.rivals[0].wins, 5)
  assert.equal(p.history.length, 5)
  assert.equal(p.rank, rankName(p))
  const d = await call({ ...join(1, 'daily'), dress: true, paint: 1 }, 'a')
  assert.equal(d.grid[0].kit[0], 4)
  assert.equal(d.grid[0].kit[7], 9)
  assert.equal(d.course, dayAt(now) % 12)
  const run = tape(d.course)
  await call({ ...seat(1), op: 'sync', room: d.room, epoch: d.epoch })
  for (let from = 0; from < run.inputs.length; from += 500) {
    now = d.epoch + Math.ceil(((from + 501) * 1000) / 120)
    await call({
      ...seat(1),
      op: 'sync',
      room: d.room,
      epoch: d.epoch,
      from,
      inputs: run.inputs.slice(from, from + 500),
    })
  }
  assert.equal((await call({ op: 'day' })).top[0].best, Math.round(run.time * 1000))
  assert.deepEqual(settlements.slice(5), [['daily', 1]])
  now += 86400000
  assert.equal((await call({ op: 'day' })).top.length, 0)
  now += 31 * 86400000
  assert.equal((await call({ op: 'season' })).top.length, 0)
  assert.equal((await call({ op: 'profile' }, 'a')).profile.races, 0)
})
test('A win against a stronger driver pays more. Dead heats are neutral at equal rating.', () => {
  const a = { rating: 900, races: 5, time: 1 }
  const gain = (rating, time = 2) => delta(a, [a, { rating, time }])
  assert.ok(gain(1300) > gain(800))
  assert.equal(gain(900, 1), 0)
})

test('Two isolated ranked queues merge when the skill window expands. Retry reaches the same grid.', async () => {
  const db = memoryStore()
  const a = await arena(db, join(1), 'fast', start)
  const profile = db.drivers.get('fast')
  db.drivers.set('rookie', { ...profile, id: 'rookie', active: null, rating: 600 })
  const b = await arena(db, join(2), 'rookie', start + 1000)
  assert.notEqual(a.room, b.room)
  const poll = { op: 'sync', room: b.room, ...seat(2) }
  const merged = await arena(db, poll, null, start + 6200)
  assert.equal(merged.room, a.room)
  assert.equal(merged.members.length, 2)
  assert.equal((await arena(db, poll, null, start + 6300)).slot, merged.slot)
  assert.equal(db.drivers.get('rookie').active, a.room)
  assert.equal((await arena(db, { op: 'list' }, null, start + 6500)).waiting, 2)
})
test('Disconnect grace, DNF penalty, zero finishers and no fabricated points', async () => {
  const db = memoryStore()
  const a = await arena(db, join(1), 'first', start)
  await arena(db, join(2), 'other', start)
  const sync = (i, t) => arena(db, { op: 'sync', room: a.room, ...seat(i) }, null, start + t)
  const r = await sync(1, 9100)
  assert.equal((await sync(2, 19500)).epoch, r.epoch)
  assert.equal((await sync(1, 30100)).error.includes('Disconnected'), true)
  assert.ok((await sync(2, 41000)).closed)
  assert.equal(db.drivers.get('first').races, 0)
  assert.ok((await arena(db, join(3), 'first', start + 41500)).error)
  assert.ok((await arena(db, join(3), 'first', start + 85000)).room)
})
test('Extended first season preserves December placements and resets exactly once', () => {
  assert.equal(seasonAt(opening - 1), seasonAt(opening))
  assert.equal(seasonAt(opening), seasonAt(seasonEnd - 1))
  assert.equal(seasonAt(seasonEnd), '2027-02')
})
test('Opening week uses the server green light, grants once, limits points per day and keeps the wrap', async () => {
  const db = memoryStore()
  let serial = 1
  const finish = async (when, kind = 'daily') => {
    const a = ++serial
    const { room } = await arena(db, join(a, kind), 'pilot', when)
    if (kind === 'ranked') await arena(db, join(++serial), 'other', when)
    const r = db.rooms.get(room)
    if (!r.epoch) await arena(db, { op: 'sync', room, ...seat(a) }, null, when + 9100)
    assert(r.epoch)
    // Place both server checkpoints one packet from settlement.
    r.players.forEach((p, i) => (p.state = [1300, 0, 40, 0, 0, 90 + i]))
    const packet = { op: 'sync', room, epoch: r.epoch, ...seat(a) }
    const settled = await arena(db, packet, null, r.epoch + 1000)
    const retry = await arena(db, packet, null, r.epoch + 1200)
    assert.deepEqual(retry.result, settled.result)
    return settled.result
  }
  assert(!(await finish(opening - 5701)).unlock.includes(3))
  assert((await finish(opening)).unlock.includes(3))
  assert(!(await finish(opening + 120000)).unlock.includes(3))
  assert.equal(db.drivers.get('pilot').openingScore, 1)
  await finish(opening + 240000, 'ranked')
  await finish(opening + 480000, 'ranked')
  assert.equal(db.drivers.get('pilot').openingScore, 2)
  assert(earned(db.drivers.get('other'))[3])
  assert(!db.drivers.get('other').openingScore)
  await finish(openingEnd - 5701)
  assert.equal(db.drivers.get('pilot').openingScore, 3)
  await finish(openingEnd + 200000)
  const board = await arena(db, { op: 'opening' }, null, openingEnd + 300000)
  assert.deepEqual(
    board.top.map((p) => p.score),
    [3],
  )
  assert(!('id' in board.top[0]))
  const race = await arena(db, { ...join(++serial, 'daily'), paint: 3, badge: 3 }, 'pilot', seasonEnd)
  assert.equal(race.grid[0].kit[7], 11)
  assert.equal(race.grid[0].badge, 3)
  assert.equal(db.drivers.get('pilot').races, 0)
  const other = await arena(db, { ...join(++serial, 'daily'), paint: 3, badge: 3 }, 'new', seasonEnd)
  assert(!other.grid[0].kit[7])
  assert.equal(other.grid[0].badge, undefined)
})
test('Ranked offers Quick Play after 30s, without losing a matching opponent or penalising retries', async () => {
  for (const matched of [true, false]) {
    const db = memoryStore()
    const { room } = await arena(db, join(1), 'one', start)
    const poll = (ms, toQuickPlay = false) =>
      arena(db, { op: 'sync', room, toQuickPlay, ...seat(1) }, null, start + ms)
    const r = await poll(15000)
    assert(!quickOffer({ ...r, now: () => start + 29999 }))
    assert(quickOffer({ ...r, now: () => start + 30000 }))
    assert(!(await poll(29999, true)).switched)
    if (matched) await arena(db, join(2), 'two', start + 30001)
    for (const t of [30002, 31000]) {
      const reply = await poll(t, true)
      if (matched) {
        assert.equal(reply.members.length, 2)
        assert.equal(db.drivers.get('one').active, room)
      } else {
        assert.equal(reply.switched, true)
        assert.equal(db.drivers.get('one').active, null)
        assert.equal(db.drivers.get('one').cooldown, 0)
      }
    }
  }
})
test('No queue estimate without five recent independent grids', async () => {
  const db = memoryStore()
  for (let i = 0; i < 5; i++) {
    const id = String(i),
      epoch = start - i * 1000
    await db.save({
      id,
      kind: 'ranked',
      touched: start,
      epoch,
      players: [],
      matchWait: [3000, 95000, 5000, 6000, 4000][i],
    })
    const out = await arena(db, { op: 'list' }, null, start)
    assert.equal(out.typical, i === 4 ? 5 : undefined)
  }
  assert.equal((await arena(db, { op: 'list' }, null, start + 600001)).typical, undefined)
})
test('One locked read and write per batch, seat validation and committed replies only', async () => {
  const db = memoryStore()
  const { room } = await arena(db, join(1), 'one', start)
  await arena(db, join(2), 'two', start)
  const { epoch } = await arena(db, { ...seat(1), op: 'sync', room }, null, start + 9100)
  let writes = 0,
    reads = 0
  const counted = {
    ...db,
    room: (id) => {
      reads++
      return db.room(id)
    },
    save: (r) => {
      writes++
      return db.save(r)
    },
  }
  const msg = (i) => ({ ...seat(i), room, op: 'sync', epoch, inputs: [383], from: 0, gridKnown: i === 1 })
  const poll = poller(
    (fn) => fn(counted),
    () => epoch + 100,
  )
  const replies = await Promise.all([poll(msg(1)), poll(msg(2)), poll(msg(3))])
  assert.equal(replies[0].ack, 1)
  assert.equal(replies[0].grid, undefined)
  assert.equal(replies[1].grid.length, 2)
  assert(replies[2].error)
  assert.deepEqual([reads, writes], [1, 1])
  await assert.rejects(syncBatch(db, [msg(1), { ...msg(2), room: 'wrong' }], epoch + 100))
  const failing = poller(async () => {
    throw Error('rollback')
  })
  const both = await Promise.allSettled([failing(msg(1)), failing(msg(2))])
  assert(both.every((r) => r.status === 'rejected'))
})
