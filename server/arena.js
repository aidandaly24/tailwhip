import { createHash, randomBytes } from 'node:crypto'
import { clean, cleanBots, pick, kit, vote } from './packets.js'
import { summary } from './arena-store.js'
import { advance, driver } from '../src/sim.js'
import { selectCourse, courseId } from '../src/courses.js'
import {
  decodeInput,
  seedRun,
  rankName,
  isOpening,
  dayAt,
  seasonAt,
  dailyTrack,
  earned,
  flags,
  signals,
} from '../src/league.js'
import { pack } from '../src/packet.js'
const uid = () => randomBytes(16).toString('hex')
const digest = (s) => createHash('sha256').update(s).digest('hex')
const human = (p, now) => !p.left && now - p.seen < 20000
const error = (message) => ({ error: message })
const idx = (n, max) => Number.isInteger(n) && n >= 0 && n < max
function badge(p) {
  return {
    name: p.name,
    flag: p.flag,
    character: p.character,
    rating: p.rating,
    races: p.races,
    wins: p.wins,
    rank: rankName(p),
    best: p.best,
    score: p.openingScore || 0,
  }
}
async function profile(store, id, now) {
  const season = seasonAt(now),
    day = dayAt(now)
  let p = await store.profile(id)
  if (p?.season !== season)
    p = {
      id,
      season,
      races: 0,
      wins: 0,
      podiums: 0,
      places: 0,
      rating: 1000,
      history: [],
      rivals: [],
      name: p?.name || 'Racer',
      flag: p?.flag || 0,
      character: p?.character || 0,
      active: p?.active,
      ...(p?.founder ? { founder: true } : {}),
      cooldown: p?.cooldown || 0,
    }
  if (p.day !== day) Object.assign(p, { day, best: null, dailyFinishes: 0 })
  return p
}
function personal(p) {
  if (!p) return null
  const { id, active, rivals, ...data } = p
  return {
    ...data,
    rank: rankName(p),
    rivals: rivals.map(({ name, wins, losses }) => ({ name, wins, losses })),
  }
}
function member(p) {
  const { slot, seat, color, character, kit, name, vote, flag, rank, badge } = p
  return { slot, seat, color, character, kit, name, vote, flag, rank, badge }
}
async function save(store, r, now) {
  r.touched = now
  r.summary = summary(r)
  await store.save(r)
}
function reset(r, now) {
  r.players = r.players.filter((p) => human(p, now))
  for (const p of r.players) {
    p.state = null
    p.signal = null
    p.vote = (r.course + 1) % 12
  }
  Object.assign(r, { created: now, start: now + 15000, epoch: 0, grid: [], bots: [], closed: 0, deadline: 0 })
}
function lobby(r, now) {
  r.players = r.players.filter((p) => human(p, now))
  if (!r.players.length) return
  r.course = r.kind === 'daily' ? dailyTrack(now) : vote(r.players)
  if (r.kind === 'ranked') {
    if (r.players.length < 2) r.start = 0
    else if (!r.start) r.start = now + 9000
  }
  if (!r.start || now < r.start) return
  if (r.kind === 'ranked') {
    const [first, second] = r.players.map((p) => p.joined).sort((a, b) => a - b)
    r.matchWait = Math.max(0, second - first)
  }
  r.epoch = now + 5700
  r.deadline = r.epoch + 360000
  r.grid = r.players.map(member)
  r.captain = r.grid[0].slot
  if (r.kind === 'casual') {
    for (let slot = 0; slot < 8; slot++) {
      if (r.grid.some((k) => k.slot === slot)) continue
      const character = Array.from({ length: 10 }, (_, i) => i).find(
        (i) => !r.grid.some((k) => k.character === i),
      )
      r.grid.push({
        slot,
        bot: true,
        character,
        color: character,
        kit: [slot % 4, 0, slot % 3, slot % 4],
        name: 'CPU',
        seat: 'cpu' + slot,
      })
    }
  }
  const used = new Set()
  for (const g of r.grid) {
    while (used.has(g.color)) g.color = (g.color + 1) % 17
    used.add(g.color)
  }
}
// Server owns the authoritative physics checkpoint. Each batch identifies its
// first tick, so retries after a lost response cannot advance the clock twice.
export function simulate(p, r, msg, now) {
  const { from, inputs } = msg
  if (
    !Array.isArray(inputs) ||
    !inputs.length ||
    inputs.length > 600 ||
    !Number.isSafeInteger(from) ||
    from < 0 ||
    from > p.tick ||
    inputs.some((n) => !idx(n, 16384) || (n & 255) === 255)
  )
    return
  const end = Math.min(from + inputs.length, Math.floor((now - r.epoch) * 0.12))
  if (end <= p.tick) return
  // Course selection is module-scoped. Do not await between select and restore.
  const prev = courseId
  try {
    selectCourse(r.course)
    const c = (p.run ??= seedRun(
      Object.assign(driver(0, p.color, 0), { character: p.character, slot: p.slot }),
    ))
    while (p.tick < end && !c.done) {
      const keys = decodeInput(inputs[p.tick - from])
      advance(c, keys, 1 / 120, ++p.tick / 120)
    }
    p.state = pack(c)
  } finally {
    selectCourse(prev)
  }
}
export function delta(me, players) {
  const others = players.filter((o) => o !== me)
  const sum = others.reduce((s, o) => {
    const observed = me.time === o.time ? 0.5 : me.time < o.time ? 1 : 0
    return s + observed - 1 / (1 + 10 ** ((o.rating - me.rating) / 400))
  }, 0)
  return Math.round(((me.races < 5 ? 120 : 64) * sum) / others.length)
}
async function settle(store, r, now) {
  if (!r.epoch || r.closed) return
  const casual = r.kind === 'casual'
  for (const p of r.players) {
    if (!p.state?.[5] && !human(p, now)) p.left = true
  }
  const running = r.players.filter((p) => !p.left && !p.state?.[5])
  if (casual && !r.players.some((p) => p.slot === r.captain && human(p, now))) {
    r.captain = r.players.find((p) => human(p, now))?.slot
  }
  const finishers = r.players.filter((p) => p.state?.[5])
  if (finishers.length) r.deadline = Math.min(r.deadline, now + (casual ? 30000 : 45000))
  const waitingBots = casual && r.grid.some((g) => g.bot && !r.bots.find((b) => b.slot === g.slot)?.state[5])
  if (now < r.deadline && (running.length || (waitingBots && r.players.some((p) => human(p, now))))) return
  r.closed = now
  // This branch runs once while holding the room lock, including batched polls.
  store.settled?.(r.kind, finishers.length)
  if (casual) return
  const players = r.players
    .map((p) => ({ ...p, time: p.state?.[5] || Infinity }))
    .sort((a, b) => a.time - b.time || a.slot - b.slot)
  const sameSeason = seasonAt(now) === seasonAt(r.epoch) && seasonAt(r.created) === seasonAt(r.epoch)
  for (const [i, k] of players.entries()) {
    const p = await profile(store, k.id, now)
    if (p.active !== r.id) continue
    const before = rankName(p),
      had = earned(p)
    const finished = Number.isFinite(k.time)
    const daily = r.kind === 'daily'
    let change = 0
    if (daily) {
      if (finished && dayAt(now) === dayAt(r.epoch)) {
        p.best = Math.min(p.best || Infinity, Math.round(k.time * 1000))
        p.dailyFinishes++
      }
    } else if (sameSeason) {
      if (!finished) p.cooldown = Math.max(k.seen, r.epoch) + 60000
      if (finishers.length) {
        const initial = p.rating
        p.rating = Math.max(0, p.rating + delta(k, players))
        change = p.rating - initial
        p.races++
        p.places += finished ? i + 1 : players.length
        if (finished && i === 0) p.wins++
        if (finished && i < 3) p.podiums++
        for (const o of players) {
          if (o === k || o.time === k.time) continue
          const h = p.rivals.find((x) => x.id === o.id) || { id: o.id, wins: 0, losses: 0 }
          h.name = o.name
          h[k.time < o.time ? 'wins' : 'losses']++
          p.rivals = [h, ...p.rivals.filter((x) => x.id !== o.id)].slice(0, 20)
        }
      }
    }
    // Use the green light, never a client clock or retry timestamp.
    if (finished && isOpening(r.epoch)) {
      p.founder = true
      const key = dayAt(r.epoch) + (daily ? '-cup' : '-win')
      const stamps = (p.stamps ??= [])
      if ((daily || i === 0) && !stamps.includes(key)) {
        stamps.push(key)
        p.openingScore = stamps.length
        p.openingAt = now
      }
    }
    const record = {
      at: r.epoch,
      course: r.course,
      kind: r.kind,
      place: finished ? i + 1 : 0,
      count: players.length,
      time: finished ? k.time : 0,
      change,
    }
    p.history = [record, ...p.history].slice(0, 30)
    p.active = null
    await store.write(p)
    r.players.find((x) => x.slot === k.slot).result = {
      ...record,
      before,
      rank: rankName(p),
      races: p.races,
      rating: p.rating,
      best: p.best,
      unlock: earned(p)
        .map((e, j) => (e && !had[j] ? j : -1))
        .filter((j) => j >= 0),
    }
  }
}
function info(r, p, now) {
  const members = r.players.map((k) => ({
    ...member(k),
    state: k.state,
    seen: k.seen,
    offline: k.left && !k.state?.[5],
    signal: k.signal,
  }))
  return {
    now,
    room: r.id,
    kind: r.kind,
    slot: p?.slot ?? -1,
    start: r.start,
    epoch: r.epoch,
    course: r.course,
    grid: r.grid,
    members,
    bots: r.bots,
    captain: r.captain,
    closed: r.closed,
    deadline: r.deadline,
    result: p?.result,
    ack: p?.tick,
    joined: p?.joined,
  }
}
async function available(store, now, kind) {
  return (await store.list(now - 20000, kind))
    .map((r) => ({ ...r, players: r.players.filter((p) => human(p, now)) }))
    .filter((r) => r.players.length)
}
function match(rooms, kind, rating, now, skip) {
  return rooms
    .filter(
      (r) =>
        !r.epoch &&
        r.id !== skip &&
        r.players.length < 8 &&
        (!r.start || r.start > now) &&
        (kind !== 'ranked' ||
          Math.abs(rating - r.players[0].rating) <=
            150 + Math.floor((now - r.players[0].joined) / 5000) * 300),
    )
    .sort((a, b) => b.players.length - a.players.length || a.created - b.created)[0]
}
async function join(store, msg, id, now, token) {
  const { kind } = msg
  if (!['casual', 'daily', 'ranked'].includes(kind)) return error('Choose a race.')
  if (kind !== 'casual' && !id) return error('Sign in to enter this event.')
  if (kind !== 'casual' && (msg.room || msg.create)) return error('Solo queue only.')
  await store.lock()
  await store.sweep(now - 1800000)
  let user = id ? await profile(store, id, now) : null
  if (user?.active && kind !== 'casual') {
    const prior = await store.room(user.active)
    const me = prior?.players.find((p) => p.id === id)
    if (prior && me) {
      await settle(store, prior, now)
      if (!prior.epoch) lobby(prior, now)
      await save(store, prior, now)
      if (!prior.closed && prior.players.includes(me)) {
        if (me.token === token) return info(prior, me, now)
        return error(
          'You already have an event in progress. Wait for it to finish or reconnect from your original tab.',
        )
      }
      user = await profile(store, id, now)
    }
  }
  if (kind === 'ranked' && user.cooldown > now)
    return error('Left a race early. Try again in ' + Math.ceil((user.cooldown - now) / 1000) + 's.')
  const rooms = kind === 'daily' ? [] : await available(store, now, kind)
  const candidate = msg.room
    ? rooms.find((r) => r.id === msg.room)
    : msg.create
      ? null
      : match(rooms, kind, user?.rating, now)
  let r = candidate ? await store.room(candidate.id) : null
  if (r) {
    const duplicate = r.players.find((p) => p.token === token)
    if (duplicate) return info(r, duplicate, now)
    if (r.epoch || (r.start && r.start <= now) || r.players.filter((p) => human(p, now)).length >= 8) r = null
  }
  if (msg.room && !r) return error('Grid locked. Choose another lobby.')
  if (!r) {
    if (rooms.length >= 160) return error('All grids are busy. Please try again.')
    r = {
      id: uid(),
      kind,
      created: now,
      course: 0,
      players: [],
      start: kind === 'daily' ? now : kind === 'casual' ? now + 15000 : 0,
      epoch: 0,
      closed: 0,
      grid: [],
      bots: [],
    }
  }
  r.players = r.players.filter((p) => human(p, now))
  if (id && r.players.some((p) => p.id === id)) return error('You are already on this grid.')
  const slot = [0, 1, 2, 3, 4, 5, 6, 7].find((i) => !r.players.some((p) => p.slot === i))
  const character = pick(msg.character, 16)
  const name =
    String(msg.name || '')
      .replace(/[^a-zA-Z0-9 _.-]/g, '')
      .trim()
      .slice(0, 14) || 'Racer ' + (slot + 1)
  const flag = pick(msg.flag, flags.length - 1)
  const p = {
    slot,
    seat: uid(),
    id,
    token,
    name,
    flag,
    character,
    kit: kit(msg.kit),
    vote: pick(msg.vote),
    color: pick(msg.color, 16),
    joined: now,
    seen: now,
    tick: 0,
    rank: user ? rankName(user) : 'Guest',
    rating: user?.rating,
    races: user?.races,
  }
  if (user) {
    const gear = earned(user)
    if (msg.dress && gear[0]) p.kit[0] = 4
    if ([1, 2, 3].includes(msg.paint) && gear[msg.paint]) p.kit[7] = 8 + msg.paint
    if (gear[msg.badge] === true && idx(msg.badge, 4)) p.badge = msg.badge
    if (kind !== 'casual') {
      Object.assign(user, { name, flag, character, active: r.id })
      await store.write(user)
    }
  }
  r.players.push(p)
  lobby(r, now)
  await save(store, r, now)
  return info(r, p, now)
}
export async function arena(store, msg, id = null, now = Date.now()) {
  const { op } = msg
  if (op === 'list') {
    const recent = await store.list(now - 600000)
    const waits = recent
      .filter((r) => r.kind === 'ranked' && r.epoch > now - 600000 && Number.isFinite(r.matchWait))
      .map((r) => r.matchWait)
      .sort((a, b) => a - b)
    const rooms = recent
      .filter((r) => r.kind !== 'daily')
      .map((r) => ({ ...r, players: r.players.filter((p) => human(p, now)) }))
      .filter((r) => r.players.length)
    return {
      now,
      ...(waits.length >= 5
        ? { typical: Math.max(1, Math.round(waits[Math.floor(waits.length / 2)] / 1000)) }
        : {}),
      online: rooms.reduce((n, r) => n + r.players.length, 0),
      waiting: rooms.filter((r) => r.kind === 'ranked' && !r.epoch).reduce((n, r) => n + r.players.length, 0),
      casualWaiting: rooms
        .filter((r) => r.kind === 'casual' && !r.epoch && (!r.start || r.start > now) && r.players.length < 8)
        .reduce((n, r) => n + r.players.length, 0),
      rooms: rooms
        .filter((r) => r.kind === 'casual')
        .map(({ id, course, epoch, players, start }) => ({ id, course, epoch, count: players.length, start }))
        .slice(0, 40),
    }
  }
  if (op === 'opening') return { now, top: (await store.top(op)).map(badge) }
  if (op === 'season' || op === 'day') {
    const key = op === 'day' ? dayAt(now) : seasonAt(now)
    return { now, key, top: (await store.top(op, key)).map(badge) }
  }
  if (op === 'profile') return { now, profile: id ? personal(await profile(store, id, now)) : null }
  const token = digest(msg.token || '')
  if (op === 'join') return join(store, msg, id, now, token)
  const r = await store.room(msg.room, op === 'watch')
  if (!r) return error('This room has closed.')
  if (op === 'watch') {
    if (r.kind !== 'casual') return error('Private grid.')
    if (!r.players.some((p) => human(p, now))) return error('The drivers have left this room.')
    return info(r, null, now)
  }
  const me = r.players.find((k) => k.token === token)
  if (!me) {
    if (op === 'sync' && msg.toQuickPlay && r.switched === token) return { switched: true }
    // A lost response to a merge must not strand a driver in the old room.
    if (r.redirect && op === 'sync') {
      const target = await store.room(r.redirect, true)
      const moved = target?.players.find((p) => p.token === token)
      if (moved) return info(target, moved, now)
    }
    return error('Your seat has expired.')
  }
  if (op === 'report') {
    const target = r.players.find((p) => p.seat === msg.target)
    if (!target || target === me || !idx(msg.reason, 3)) return error('Choose a driver and reason.')
    await store.report({
      race: r.id + ':' + r.epoch,
      reporter: me.id || token,
      subject: target.id || target.token,
      info: { name: target.name, reason: ['name', 'play', 'spam'][msg.reason] },
    })
    return { reported: true }
  }
  if (!['sync', 'leave'].includes(op)) return error('Invalid action.')
  if (!r.epoch && !human(me, now)) return error('Your seat has expired.')
  if (r.closed && r.kind !== 'casual') return info(r, me, now)
  if (r.epoch) await settle(store, r, now)
  if (me.left && !r.closed) {
    await save(store, r, now)
    return error('Disconnected for over 20s. Return to multiplayer.')
  }
  if (op === 'leave') {
    me.left = true
    me.seen = now
  } else me.seen = now
  if (idx(msg.signal, signals.length) && (!me.signal || now - me.signal.at >= 1800))
    me.signal = { at: now, n: msg.signal }
  if (!r.epoch) {
    if (idx(msg.vote, 12)) me.vote = msg.vote
    lobby(r, now)
    // Compare and leave under the same row lock. A new opponent always wins
    // the race with this request. A lost response can be retried safely.
    if (
      op === 'sync' &&
      msg.toQuickPlay === true &&
      r.kind === 'ranked' &&
      r.players.length === 1 &&
      !r.epoch &&
      now - me.joined >= 30000
    ) {
      const owner = await profile(store, me.id, now)
      if (owner.active === r.id) {
        owner.active = null
        await store.write(owner)
      }
      r.players = []
      r.switched = token
      await save(store, r, now)
      return { switched: true }
    }
    if (
      r.kind === 'ranked' &&
      !r.epoch &&
      r.players.length === 1 &&
      r.players[0] === me &&
      now - (r.search || r.created) >= 5000
    ) {
      // Only move a singleton to an older queue. This lock order prevents
      // two simultaneous polls from trying to move into each other's room.
      r.search = now
      const options = (await available(store, now, 'ranked')).filter(
        (k) => k.created < r.created || (k.created === r.created && k.id < r.id),
      )
      const target = match(options, 'ranked', me.rating, now, r.id)
      if (target) {
        const older = await store.room(target.id)
        if (
          older &&
          !older.epoch &&
          (!older.start || older.start > now) &&
          older.players.length < 8 &&
          older.players.some((p) => human(p, now))
        ) {
          const driver = await profile(store, me.id, now)
          if (driver.active === r.id) {
            r.players = []
            r.redirect = older.id
            await save(store, r, now)
            me.slot = [0, 1, 2, 3, 4, 5, 6, 7].find((n) => !older.players.some((p) => p.slot === n))
            older.players.push(me)
            driver.active = older.id
            await store.write(driver)
            lobby(older, now)
            await save(store, older, now)
            return info(older, me, now)
          }
        }
      }
    }
  } else if (!r.closed && msg.epoch === r.epoch && now >= r.epoch) {
    if (r.kind === 'casual') {
      if (!me.state?.[5]) me.state = clean(msg.state) || me.state
      if (r.captain === me.slot)
        r.bots = cleanBots(msg.bots).filter((b) => r.grid.some((g) => g.bot && g.slot === b.slot))
    } else if (!me.state?.[5]) simulate(me, r, msg, now)
    await settle(store, r, now)
  }
  if (op === 'leave' && r.epoch) await settle(store, r, now)
  if (r.kind === 'casual' && r.closed && now >= r.closed + 12000) reset(r, now)
  await save(store, r, now)
  return info(r, me, now)
}
