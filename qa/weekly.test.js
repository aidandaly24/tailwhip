import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { Group, MeshStandardMaterial } from 'three'
import { kartGear } from '../src/regalia.js'
import { finishReel } from '../src/replay.js'
import { driver, L } from '../src/sim.js'
import { encodeSave, decodeSave, profile, newCup } from '../src/career.js'
import { event, weekAt, starts, recordRally, requests, acceptScore, ownsWrap, wrapName } from '../src/weekly.js'
import { weeklyClient } from '../src/weekly-client.js'
import { board, collection } from '../src/weekly-ui.js'

const wk = 2973
const key = '0123456789abcdef'.repeat(2)
const e = event(wk)
const result = (job, total = e.target, mine = job.points) => ({ week: job.week, total, mine })

test('Weekly objectives and wraps rotate together at Monday 00:00 UTC', () => {
  const monday = Date.parse('2026-12-28T00:00:00Z')
  assert.equal(weekAt(monday - 1), wk)
  assert.equal(weekAt(monday), wk + 1)
  assert.equal(starts(wk + 1), monday)
  assert.equal(weekAt(new Date('2026-12-27T16:00:00-08:00')), wk + 1)
  assert.equal(weekAt(new Date('2026-12-28T08:00:00+09:00')), wk)
  const all = Array.from({ length: 4 }, (_, i) => event(wk + i))
  assert.equal(new Set(all.map((d) => d.stat)).size, 4)
  assert.equal(new Set(all.flatMap((d) => [d.base, d.foil])).size, 8)
  for (const d of all) {
    assert.equal(event(d.week + 4).name, d.name)
    assert.equal(d.target, 2 * d.cap)
    assert(d.goal < d.cap && d.cap <= 12)
    assert.equal(wrapName(d.foil), d.name + ' Foil')
  }
})

test('Solo finishes earn the permanent base wrap once, each save is capped and test drives are excluded', () => {
  const p = profile()
  const keys = new Set()
  for (let week = wk; week < wk + 4; week++) {
    const d = event(week)
    for (let n = 1; n <= d.cap + 2; n++) {
      const earned = recordRally(p, { [d.stat]: 1 }, week)
      assert.equal(earned.points, Math.min(n, d.cap))
      assert.deepEqual(earned.prizes, n === d.goal ? [d.base] : [])
      assert.equal(ownsWrap(p.rally, d.base), n >= d.goal)
      keys.add(p.rally.play.key)
    }
    assert(ownsWrap(p.rally, d.base))
    assert(!ownsWrap(p.rally, d.foil))
  }
  assert.equal(keys.size, 4)
  assert.equal(p.rally.wraps, 15)
  assert.equal(recordRally({ testDrive: true }, { slides: 5 }, wk), undefined)
  const first = profile()
  assert.equal(recordRally(first, { slides: 0 }, wk).points, 0)
  assert(!first.rally)
  assert.deepEqual(requests(first.rally, wk), [{ week: wk }])
  for (const bad of [-3, -0.5, NaN, 0.75, Infinity, '12']) {
    assert.equal(recordRally(first, { slides: bad }, wk).points, 0)
  }
})

test('Both goals must clear for foil, even on catch-up. Old totals are read-only', () => {
  const p = profile()
  recordRally(p, { slides: 4 }, wk)
  let job = requests(p.rally, wk)[0]
  assert.deepEqual(acceptScore(p.rally, job, result(job)), [])
  assert(!ownsWrap(p.rally, e.foil))
  recordRally(p, { slides: 9 }, wk)
  job = requests(p.rally, wk)[0]
  assert.deepEqual(acceptScore(p.rally, job, result(job, e.target - 1)), [])
  assert.deepEqual(requests(p.rally, wk + 1), [{ week: wk + 1 }, { week: wk, key: job.key }])
  recordRally(p, { pads: 6 }, wk + 1)
  const [fresh, old] = requests(p.rally, wk + 1)
  assert.notEqual(fresh.key, job.key)
  assert.deepEqual(old, { week: wk, key: job.key })
  assert.deepEqual(acceptScore(p.rally, old, result(old, e.target, 10)), [e.foil])
  assert.deepEqual(acceptScore(p.rally, old, result(old, e.target, 10)), [])
  assert(ownsWrap(p.rally, e.foil))
  assert(!p.rally.prior)
  assert.deepEqual(requests(p.rally, wk + 1), [fresh])

  const offline = profile()
  recordRally(offline, { slides: 5 }, wk)
  const delayed = requests(offline.rally, wk + 1)[1]
  assert.deepEqual(acceptScore(offline.rally, delayed, result(delayed, e.target, 0)), [])
  assert(!ownsWrap(offline.rally, e.foil))
  assert.deepEqual(requests(offline.rally, wk + 1), [{ week: wk + 1 }])
  assert.throws(() => acceptScore(p.rally, fresh, { week: wk, total: 20, mine: 8 }))
  assert.throws(() => acceptScore(p.rally, fresh, result(fresh, 20, 23)))
})

test('Existing GP2 payloads remain unchanged. Fully populated cloud saves keep wraps, receipts and equipment under 4096 bytes', () => {
  const ordinary = profile()
  assert(!Object.hasOwn(ordinary, 'rally'))
  const bests = Array(3).fill(223.12345678901234)
  const settings = { character: 0, color: 8, looks: Array(10).fill(3) }
  const legacy = encodeSave(ordinary, settings, bests)
  const decoded = decodeSave(legacy)
  assert.equal(encodeSave(decoded.career, decoded, decoded.bests), legacy)
  const full = profile({
    mastery: Array(10).fill(9999999), xp: 1e8, races: 1e8, stars: Array(10).fill(3),
    cups: [3, 3, 3], hiddenGear: 1023, cupPass: 2, aerial: true,
    records: Array.from({ length: 12 }, () => Array(4).fill(0.000001234567891234567)),
    daily: { id: 1e8, n: 1e8 }, weekly: { id: 1e8, n: 1e8 },
    rally: {
      wraps: 255, wear: 8,
      play: { week: wk, points: 10, key }, prior: { week: wk - 1, points: 4, key: 'c'.repeat(32) },
    },
  })
  const cup = { ...newCup(2, 0, 2), round: 3, totals: Array(8).fill(20), last: [0,1,2,3,4,5,6,7] }
  const code = encodeSave(full, settings, bests, cup)
  assert(code.length < 4096, String(code.length))
  assert.deepEqual(decodeSave(code).career, full)
  const malformed = profile({ rally: { wraps: 1, wear: 8, play: { week: wk, points: 300, key } } })
  assert.deepEqual(malformed.rally, { wraps: 1, wear: 0 })
  assert.equal(profile({ rally: { wraps: -1, wear: '1' } }).rally, undefined)
  assert.equal(profile({ rally: { play: { week: wk, points: 1, key: 'private name' } } }).rally, undefined)
})

test('New sessions skip startup traffic, retry offline totals, and ignore replies to a superseded save', async () => {
  let p = profile()
  const active = event()
  for (let i = 0; i < active.goal; i++) recordRally(p, { [active.stat]: 1 })
  const changes = []
  let sends = 0
  const client = weeklyClient(() => p, (ids, dirty) => { if (dirty) changes.push(ids) }, true, async (job) => {
    if (++sends === 1) throw Error('No network')
    return result(job, active.target)
  })
  assert.equal(sends, 0)
  await client.refresh()
  assert.equal(client.state.offline, true)
  await client.refresh()
  assert.equal(client.state.offline, false)
  assert.equal(client.state.total, active.target)
  assert.deepEqual(changes, [[active.foil]])
  const stale = client.refresh()
  p = profile()
  await stale
  assert(!p.rally)
  const disabled = weeklyClient(() => p, () => {}, false, async () => assert.fail('Unexpected network request'))
  await disabled.refresh()
  assert(disabled.state.offline)
})

test('Wraps layer over ordinary kart paint without rebuilding meshes or overriding champion equipment', () => {
  const group = new Group()
  const data = group.userData
  data.paint = new MeshStandardMaterial({ color: 0xbbccee })
  data.body = new Group()
  kartGear(group, 0, 1, 0, 1, 0)
  assert(!data.foil)
  kartGear(group, 0, 1, 1, 1, 1)
  const version = data.paint.version
  const first = data.foil.low.value
  assert.equal(data.foil.wrap.value, 1)
  kartGear(group, 0, 6, 2, 2, 6)
  assert.equal(data.foil.value.x, 1)
  assert.equal(data.foil.wrap.value, 6)
  assert.notEqual(data.foil.low.value, first)
  kartGear(group, 0, 1, 3)
  assert.equal(data.foil.wrap.value, 0)
  assert.equal(data.foil.value.x, 0)
  assert.equal(data.paint.version, version)
  assert.equal(data.paint.color.getHex(), 0xbbccee)
})

test('Replays retain each kart’s wrap without altering the live paint selection', () => {
  const cars = [driver(0), driver(1)]
  cars[0].wrap = 6
  cars[1].wrap = 2
  const reel = finishReel(cars)
  for (let i = 0; i <= 90; i++) {
    cars[0].d = 3 * L - 3 * (90 - i)
    cars[1].d = cars[0].d - 2
    if (i === 90) cars[0].done = 3
    reel.record(i / 30)
  }
  const clip = reel.clip()
  clip.sample(1)
  assert.deepEqual(clip.cars.map((c) => c.wrap), [6, 2])
  clip.cars[0].wrap = 0
  assert.equal(cars[0].wrap, 6)
  assert.equal(reel.clip().cars[0].wrap, 6)
})

test('The challenge card shows unavailable scores honestly and previews keep locked wraps unequippable', () => {
  const offline = board(null, { week: wk, offline: true }, starts(wk) + 3600000)
  assert.match(offline, /Offline/)
  const both = board({ wraps: 255 }, { week: wk, offline: true }, starts(wk))
  assert.match(both, /Both wraps collected/)
  assert.doesNotMatch(both, /Sync before/)
  assert.match(offline, /— \/ 20/)
  assert.match(offline, /Monday 00:00 UTC/)
  assert.match(offline, /6d 23h left/)
  assert.doesNotMatch(collection(null, 8, () => ''), /wrapwear-8/)
  assert.match(collection({ wraps: 128 }, 8, () => ''), /wrapwear-8/)
})

test('Local same-origin API is anonymous, capped, idempotent and monotonic under concurrent retries', async (t) => {
  // Never use a development shell's DB connection in the portable HTTP test.
  delete process.env.RACING_DATABASE_URL
  delete process.env.VERCEL
  const { default: weekly } = await import('../api/weekly.js')
  const server = createServer(weekly)
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  const origin = 'http://127.0.0.1:' + server.address().port
  async function post(body, status = 200, extra = {}) {
    const res = await fetch(origin + '/api/weekly', {
      method: 'POST',
      headers: { origin, 'x-race-sync': '1', 'content-type': 'application/json', ...extra },
      body: JSON.stringify(body),
    })
    assert.equal(res.status, status)
    assert.equal(res.headers.get('cache-control'), 'private, no-store')
    return res.json()
  }
  const { week, cap, target } = event()
  const write = { week, key, points: cap }
  assert.deepEqual(await post({ week }), { week, total: 0, mine: 0 })
  const replies = await Promise.all([1, cap, 2, cap - 1, cap].map((points) => post({ ...write, points })))
  for (const v of replies) assert(v.mine <= cap && v.total <= cap)
  assert.deepEqual(await post(write), { week, total: cap, mine: cap })
  assert.deepEqual(await post({ ...write, key: 'b'.repeat(32) }), { week, total: target, mine: cap })
  assert.deepEqual(await post({ week }), { week, total: target, mine: 0 })
  assert.deepEqual(await post({ week: week - 1, key }), { week: week - 1, total: 0, mine: 0 })
  await post({ ...write, week: week + 1, points: 1 }, 409)
  await post({ ...write, week: week - 1, points: 1 }, 409)
  await post({ ...write, points: cap + 1 }, 400)
  await post({ ...write, points: 1.5 }, 400)
  await post({ ...write, key: 'A player name' }, 400)
  await post({ week, points: 1 }, 400)
  await post({ week }, 403, { origin: 'https://other.example' })
  await post({ week }, 403, { 'x-race-sync': '' })
  await post({ week, extra: '0'.repeat(300) }, 413)
})
