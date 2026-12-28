import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { finishReel } from '../src/replay.js'
import { freezeMoment, cinematic } from '../src/moments.js'
import { recording } from '../src/ghost.js'
import { driver } from '../src/sim.js'
const id = () => randomBytes(16).toString('hex')
const origin = 'http://127.0.0.1:' + (process.env.QA_PORT || 4173)
async function post(payload, endpoint = 'paddock', code = 200) {
  const res = await fetch(origin + '/api/' + endpoint, {
    method: 'POST',
    headers: { origin, 'content-type': 'application/json', 'x-race-sync': '1' },
    body: JSON.stringify(payload),
  })
  assert.equal(res.status, code)
  const json = await res.json()
  if (json.error) throw Error(json.error)
  return json
}
const group = (await post({ op: 'create', name: 'Rally Club' })).id
const room = id(),
  host = id(),
  guest = id(),
  one = id(),
  two = id()
let epoch = 0,
  rev = 0
const get = (member) => post({ op: 'club', id: group, member })
async function send(token, op, data = {}) {
  const body = await post(
    {
      op,
      room,
      token,
      epoch,
      rev,
      club: group,
      member: token === host ? one : two,
      name: token === host ? 'Red' : 'Blue',
      ...data,
    },
    'room',
  )
  rev = body.rev
  epoch = body.epoch
  return body
}
await send(host, 'create', { vote: 0 })
assert.equal((await get(two)).room, room)
await send(guest, 'join', { vote: 0 })
await send(host, 'start', { expected: [0, 1] })
const stop = (token, t) => send(token, 'sync', { state: [3671, 0, 0, 0, 0, t, 0] })
await stop(guest, 104)
assert.deepEqual((await get(one)).rows, [])
await stop(host, 102)
await stop(guest, 104)
assert.equal((await get(one)).races, 1)
await send(host, 'rematch')
await stop(guest, 100)
await stop(host, 110)
await send(host, 'leave')
const a = await get(two)
assert.equal(a.room, null)
assert.equal(a.races, 2)
assert.deepEqual(
  a.rows.map((r) => r.points),
  [27, 27],
)
assert.equal(a.rows.find((r) => r.you).bests[0], 100)
assert.equal((await get(one)).rows.find((r) => r.you).bests[0], 102)
await post({ op: 'club', id: id(), member: one }, 'paddock', 404)
console.log('Club membership, two races, duplicate finish, records, leave, invite isolation passed.')
const c = driver(0, 1)
c.character = 1
const tape = recording(0, c)
for (let i = 0; i < 300; i++) {
  c.d = i * 3
  tape.record(i / 10)
}
c.done = 30
const run = tape.share()
const code = (await post({ op: 'share', name: 'Blue', run })).id
const rival = await post({ op: 'ghost', id: code })
assert.equal(rival.name, 'Blue')
assert.equal(recording(0, c, null, rival).frame(3.55).d, 106.5)
run.data[22][0] = 1e9
await post({ op: 'share', run }, 'paddock', 400)
console.log('Ghost link, interpolation and validation passed.')

const film = finishReel([c])
c.done = 0
c.v = 28
for (let i = 0; i <= 80; i++) {
  c.d = (28 * i) / 20
  if (i === 80) c.done = 4
  film.record(i / 20)
}
const movie = freezeMoment(film.clip(), 0, 'Blue')
const moment = (await post({ op: 'momentShare', run: movie })).id
const clip = await post({ op: 'moment', id: moment })
assert.equal(cinematic(clip).m.name, 'Blue')
await post({ op: 'moment', id: code }, 'paddock', 404)
await post({ op: 'ghost', id: moment }, 'paddock', 404)
movie.frames[4][0][2] = 1e9
await post({ op: 'momentShare', run: movie }, 'paddock', 400)
console.log('Replay link, type separation and bounded data passed.')
