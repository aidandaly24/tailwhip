import { wrapKit } from '../src/weekly.js'
import { validId, openClub, closeClub, clubRound } from './paddock.js'
import { trackOrder } from '../src/career.js'
import http from 'node:http'

import { WebSocketServer } from 'ws'
import { neon } from '@neondatabase/serverless'
import { createHash } from 'node:crypto'

// The room URL is a bearer invitation. A second, private token owns each seat.
// Each player writes only their own snapshot. The host owns the official race grid.
const local = new Map(),
  sockets = new Map(),
  locks = new Map()
const now = () => Date.now(),
  slots = [0, 1, 2, 3, 4, 5, 6, 7]
const digest = (value) => createHash('sha256').update(value).digest('hex')
const db = process.env.RACING_DATABASE_URL ? neon(process.env.RACING_DATABASE_URL) : null
const conflict = Symbol('update conflict')
async function snapshot(room) {
  if (!db) {
    if (process.env.VERCEL) throw Error('Storage unavailable')
    return structuredClone(local.get(room) || Array(9).fill(null))
  }
  const rows =
    await db`SELECT seat,payload FROM public.kart_rooms WHERE room=${digest(room)} AND expires_at>now()`
  const result = Array(9).fill(null)
  for (const row of rows) result[row.seat] = row.payload
  return result
}
async function commit(room, prior, me, control) {
  const prev = prior[me.slot],
    rev = prior[8]?.rev || 0
  const changed = rev !== control.rev
  // Keep lobby polling read-only between heartbeats. WebSockets carry the 20 Hz movement stream.
  if (
    !changed &&
    prev?.token === me.token &&
    !me.left &&
    prev.vote === me.vote &&
    prev.kit?.[7] === me.kit?.[7] &&
    prev.epoch === me.epoch &&
    now() - prev.seen < 9000 &&
    JSON.stringify(prev.state) === JSON.stringify(me.state) &&
    JSON.stringify(prev.bots) === JSON.stringify(me.bots)
  )
    return true
  if (!db) {
    const updated = prior.slice()
    updated[me.slot] = me
    if (changed) updated[8] = control
    local.set(room, structuredClone(updated))
    return true
  }
  const lineup = changed
    ? Object.fromEntries(
        prior
          .slice(0, 8)
          .filter(Boolean)
          .map((p) => [p.slot, p.seat]),
      )
    : null
  const [out] = await db`SELECT public.write_kart_room(${digest(room)},${me.slot}::smallint,
  ${prev ? JSON.stringify(prev) : null}::jsonb,${JSON.stringify(me)}::jsonb,${rev}::bigint,
  ${changed ? JSON.stringify(control) : null}::jsonb,${lineup ? JSON.stringify(lineup) : null}::jsonb) AS ok`
  return out.ok
}
const valid = (s) => typeof s === 'string' && /^[a-f0-9]{32}$/.test(s)
const fail = (error) => ({ error, now: now() })
function clean(a) {
  if (!Array.isArray(a) || ![7, 14, 30, 36, 48, 52].includes(a.length) || !a.every(Number.isFinite))
    return null
  const [d, x, v, yaw, boost, done, steer] = a
  if (
    d < -50 ||
    d > 6700 ||
    Math.abs(x) > 17 ||
    v < 0 ||
    v > 60 ||
    Math.abs(yaw) > 1.6 ||
    boost < 0 ||
    boost > 7 ||
    done < 0 ||
    done > 7200 ||
    Math.abs(steer) > 1
  )
    return null
  if (a.length >= 14) {
    const [shield, comet, stun, seq, effect, mask, ttl] = a.slice(7)
    if (
      shield < 0 ||
      shield > 10 ||
      comet < 0 ||
      comet > 3 ||
      stun < 0 ||
      stun > 2 ||
      ttl < 0 ||
      ttl > 1.61 ||
      ![seq, effect, mask].every(Number.isInteger) ||
      seq < 0 ||
      seq > 250 ||
      effect < 0 ||
      effect > 10 ||
      mask < 0 ||
      mask > 255
    )
      return null
  }
  if (a.length >= 30) {
    const max = [
      16, 1, 2, 12, 10, 3, 7, 10000, 18, 255, 12, 12, 5, 12, 12, 26, 12, 2.2, 1.61, 14, 2.2, 255,
      // Reserve, trailer, signature, impact, peer cancellation and aim.
      26, 5, 10, 1.17, 0.48, 10000, 18, 255, 65535, 65535, 0.46, 255, 1000, 1000, 1000, 1000,
    ]
    if (a.length >= 36 && ![a[29], a[30], a[35]].every(Number.isInteger)) return null
    if (
      a.length >= 48 &&
      (![a[36], a[37], a[38], a[43], a[44], a[45], a[47], ...a.slice(48)].every(Number.isInteger) ||
        ![0, 2, 3, 5].includes(a[37]))
    )
      return null
    if (
      a
        .slice(14)
        .some((v, i) => v > max[i] || v < (i === 7 || i === 27 ? -100 : i === 8 || i === 28 ? -18 : 0))
    )
      return null
  }
  return a
}
function cleanBots(a) {
  if (!Array.isArray(a) || a.length > 7) return []
  return a
    .filter((k) => k && slots.includes(k.slot) && k.slot > 0 && clean(k.state))
    .map(({ slot, state }) => ({ slot, state }))
}
const pick = (x, hi = trackOrder.length - 1) => Math.max(0, Math.min(hi, x | 0))
const kit = (m) =>
  wrapKit(
    Array.from({ length: m?.[5] === 6 && m?.[6] ? 7 : m?.[5] ? 6 : m?.[4] ? 5 : 4 }, (_, i) =>
      pick(m?.[i], i >= 5 ? 6 : 3),
    ),
    m?.[7],
  )
function vote(grid) {
  const counts = Array(trackOrder.length).fill(0)
  for (const p of grid) if (!p.bot) counts[p.vote]++
  return grid.find((p) => !p.bot && counts[p.vote] === Math.max(...counts)).vote
}
function finalize(control, records) {
  const times = control.grid
    .map((p) => {
      const who = records[p.bot ? 0 : p.slot]
      const s =
        who?.epoch === control.epoch
          ? p.bot
            ? who.bots?.find((k) => k.slot === p.slot)?.state
            : who.state
          : null
      return {
        slot: p.slot,
        time: s?.[5] || 0,
        bot: !!p.bot,
        character: p.character,
        name: p.name,
        seat: p.seat,
      }
    })
    .sort((a, b) => (a.time || Infinity) - (b.time || Infinity) || a.slot - b.slot)
  const results = times.map((k, i) => ({ ...k, points: k.time ? [15, 12, 10, 8, 6, 4, 2, 1][i] : 0 }))
  if (results.some((k) => k.time)) control.log.push({ epoch: control.epoch, course: control.course, results })
}

function present(v, withCar = true) {
  return {
    slot: v.slot,
    color: v.color,
    character: v.character ?? 0,
    number: v.number,
    seat: v.seat,
    kit: v.kit,
    vote: v.vote,
    name: v.name,
    seen: v.seen,
    state: withCar ? v.state : null,
  }
}
async function handle(msg) {
  const { room, token, op } = msg
  if (!valid(room) || !valid(token)) return fail('Invalid invitation')
  const prior = await snapshot(room)
  const records = structuredClone(prior)
  const control = records.pop() || { rev: 0, epoch: 0, grid: [], log: [], course: 0, fill: true }
  if (Number(msg.rev) > control.rev) return { stale: true }
  const privateSeat = digest(token)
  let host = records[0],
    me = records.find((p) => p?.token === privateSeat)
  const active = (p) => p && !p.left && now() - p.seen < 30000
  if (op === 'create' && !host) {
    if (validId(msg.club)) {
      if (!(await openClub(msg.club, room))) return fail('Club not found.')
    }
    host = me = {
      ...(validId(msg.club) ? { club: msg.club } : {}),
      slot: 0,
      number: 27,
      token: privateSeat,
      epoch: 0,
      seen: now(),
      color: Math.max(0, Math.min(9, msg.color | 0)),
    }
  } else if (
    !host ||
    host.left ||
    (!active(host) && host.token !== privateSeat && now() - host.seen > 90000)
  ) {
    return fail('This room has closed.')
  }
  if (!me && op === 'sync') return { stale: true }
  if (!me) {
    if (op !== 'join' || control.epoch)
      return fail(
        control.epoch ? 'Race in progress. Ask the host to reopen the lobby.' : 'Your seat has expired.',
      )
    const slot = slots.find((i) => i > 0 && !active(records[i]))
    if (!slot) return fail('This room is full.')
    const color = [msg.color | 0, ...slots, 8, 9].find(
      (c) => c >= 0 && c < 10 && !records.some((p) => active(p) && p.color === c),
    )
    me = { slot, token: privateSeat, color, number: [27, 5, 88, 14, 62, 33, 19, 42][slot] }
  }
  if (me.character === undefined) {
    if (host.club) {
      if (msg.club !== host.club || !validId(msg.member)) return fail('Open the club invite to join.')
      me.member = digest(host.club + msg.member)
      if (records.some((p) => active(p) && p !== me && p.member === me.member))
        return fail('You already have a seat in this club race.')
    }
    me.character = pick(msg.character, 9)
    me.vote = pick(msg.vote)
    me.seat = String(now()) + '-' + me.slot
    me.kit = kit(msg.kit)
    me.name =
      String(msg.name || '')
        .replace(/[^a-zA-Z0-9 _.-]/g, '')
        .trim()
        .slice(0, 14) || (me.slot ? 'Player ' + (me.slot + 1) : 'Host')
  }
  if (!control.epoch && Number.isInteger(msg.vote)) me.vote = pick(msg.vote)
  if (me.slot === 0 && !control.epoch && typeof msg.fill === 'boolean' && msg.fill !== control.fill) {
    control.fill = msg.fill
    control.rev = Math.max(control.rev + 1, now())
  }
  if (op === 'leave') {
    me.left = true
    if (!(await commit(room, prior, me, control))) return conflict
    if (!me.slot && host.club) {
      if (control.epoch) await clubRound(host.club, control, records, true)
      await closeClub(host.club, room)
    }
    return { left: true }
  }
  if (me.left && op !== 'join') return fail('You have left this room.')
  // A wrap earned on the podium belongs on the next grid. Preserve the
  // locked grid and all other kit slots while this race is still running.
  const wrap = msg.kit?.[7]
  if (
    wrap &&
    wrap !== me.kit?.[7] &&
    msg.epoch === control.epoch &&
    ((me.epoch === control.epoch && me.state?.[5]) || clean(msg.state)?.[5])
  )
    me.kit = wrapKit(me.kit || [0, 0, 0, 0], wrap)
  const rematch = op === 'rematch'
  const reset = op === 'reset'
  if (!me.slot && (rematch || reset) && control.epoch) {
    if (msg.epoch && control.epoch !== msg.epoch) return { stale: true }
    if (msg.epoch === control.epoch) {
      if (clean(msg.state)) me.state = msg.state
      if (Array.isArray(msg.bots)) me.bots = cleanBots(msg.bots)
    }
    if (host.club) await clubRound(host.club, control, records, true)
    finalize(control, records)
    control.epoch = 0
    control.grid = []
    control.rev = Math.max(now(), control.rev + 1)
  }
  if (!me.slot && (op === 'start' || rematch) && !control.epoch) {
    const grid = records.filter((p) => p === me || active(p)).map((p) => present(p, false))
    if (!rematch && Array.isArray(msg.expected) && msg.expected.some((s) => !grid.some((p) => p.slot === s)))
      return { stale: true }
    if (grid.length < 2) return fail('Wait for another driver.')
    if (control.log.length >= 4) control.log = []
    control.course = rematch ? control.course : vote(grid)
    if (control.fill) {
      for (const slot of slots) {
        if (grid.some((k) => k.slot === slot)) continue
        const id = slots.find((i) => !grid.some((k) => k.character === i)) ?? slot
        grid.push({
          slot,
          color: id,
          character: id,
          bot: true,
          kit: [slot % 4, 0, slot % 3, slot % 4],
          name: 'CPU',
          seat: 'bot' + slot,
        })
      }
    }
    const used = new Set()
    for (const seat of grid) {
      if (used.has(seat.color)) seat.color = slots.find((c) => !used.has(c))
      used.add(seat.color)
    }
    control.grid = grid
    control.epoch = now() + 5700
    control.rev = Math.max(control.rev + 1, now())
  }
  me.seen = now()
  me.left = op === 'leave'
  if (control.epoch && msg.epoch === control.epoch) {
    const next = clean(msg.state)
    if (next && (!me.state || me.epoch !== control.epoch || !me.state[5])) me.state = next
    if (!me.slot) if (Array.isArray(msg.bots)) me.bots = cleanBots(msg.bots)
  } else if (me.epoch !== control.epoch || !control.epoch) {
    me.state = null
    me.bots = []
  }
  me.epoch = control.epoch
  records[me.slot] = me
  if (!(await commit(room, prior, me, control))) return conflict
  if (
    host.club &&
    control.epoch &&
    me.state?.[5] &&
    (!prior[me.slot]?.state?.[5] || prior[me.slot].epoch !== control.epoch)
  ) {
    // Simultaneous finishers can have read snapshots without the other's time.
    const latest = await snapshot(room)
    if (latest[8]?.epoch === control.epoch) await clubRound(host.club, control, latest)
  }
  const members = records
    .filter((p) => active(p) || (p?.state?.[5] && p.epoch === control.epoch && control.epoch))
    .map((p) => present(p, p.epoch === control.epoch))
  return {
    now: now(),
    rev: control.rev,
    slot: me.slot,
    members,
    epoch: control.epoch,
    grid: control.grid,
    bots: control.epoch && records[0]?.epoch === control.epoch ? records[0]?.bots || [] : [],
    course: control.epoch ? control.course : vote(members),
    fill: control.fill,
    log: control.log,
  }
}
async function resolve(msg) {
  for (let retry = 0; retry < 10; retry++) {
    const outcome = await handle(msg)
    if (outcome !== conflict) return outcome
  }
  return { stale: true }
}
function serialized(msg) {
  if (db) return resolve(msg)
  const pending = locks.get(msg.room) || Promise.resolve()
  const next = pending.catch(() => {}).then(() => resolve(msg))
  locks.set(msg.room, next)
  return next.finally(() => {
    if (locks.get(msg.room) === next) locks.delete(msg.room)
  })
}
const server = http.createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('Content-Type', 'application/json')
  if (req.method !== 'POST' || !req.headers['content-type']?.startsWith('application/json'))
    return res.writeHead(405).end('{}')
  try {
    let data = ''
    for await (const chunk of req) {
      data += chunk
      if (data.length > 8192) return res.writeHead(413).end('{}')
    }
    const msg = JSON.parse(data)
    if (!valid(msg?.room) || !valid(msg?.token)) return res.writeHead(400).end('{}')
    const reply = await serialized(msg)
    res.end(JSON.stringify(reply))
  } catch (e) {
    res.writeHead(503).end(JSON.stringify(fail('Room server unavailable.')))
  }
})
// Fast path for drivers on the same function instance. Across instances and
// during a reconnect, regional snapshots above still carry the full race state.
const wss = new WebSocketServer({ server, maxPayload: 8192 })
wss.on('connection', (socket, req) => {
  if (
    req.headers.origin &&
    (!URL.canParse(req.headers.origin) || new URL(req.headers.origin).host !== req.headers.host)
  )
    return socket.close()
  let user,
    group,
    last = 0
  const expiry = setTimeout(() => socket.close(), 270000)
  const hello = setTimeout(() => {
    if (!user) socket.close()
  }, 8000)
  socket.on('error', () => {})
  socket.on('close', () => {
    clearTimeout(expiry)
    clearTimeout(hello)
    if (!group) return
    group.delete(socket)
    if (!group.size) sockets.delete(user.room)
  })
  socket.on('message', async (data) => {
    try {
      const m = JSON.parse(String(data))
      if (!user) {
        if (!valid(m.room) || !valid(m.token) || !slots.includes(m.slot)) return socket.close()
        const p = (await snapshot(m.room))[m.slot]
        if (user || p?.token !== digest(m.token) || p.left || socket.readyState !== 1) return socket.close()
        user = { room: m.room, slot: m.slot }
        group = sockets.get(m.room) || new Set()
        sockets.set(m.room, group)
        group.add(socket)
        socket.send('{"ready":true}')
        return
      }
      if (now() - last < 33 || !clean(m.state) || !Number.isFinite(m.epoch)) return
      last = now()
      const update = JSON.stringify({
        slot: user.slot,
        epoch: m.epoch,
        seen: last,
        state: m.state,
        bots: !user.slot ? cleanBots(m.bots) : [],
      })
      for (const peer of group)
        if (peer !== socket && peer.readyState === 1 && peer.bufferedAmount < 16384) peer.send(update)
    } catch {
      socket.close()
    }
  })
})
export default server
