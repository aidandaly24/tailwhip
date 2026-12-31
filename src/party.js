import { battleBot, compareBattle, endBattle, startBattle } from './battle.js'
import { battlePacket, receiveBattle } from './battle-wire.js'
import { startStreet,motorBot } from './street.js'
import { streetPacket,receiveStreet } from './street-wire.js'
import { battleId, streetId, partyId, keyOf, eventNames, newPad, readPad, writePad } from './party-rules.js'
import { L, bend, gates } from './courses.js'
import { crew } from './career.js'
import { cpu, order } from './sim.js'
import { teamSignature, strike, deck } from './items.js'
import { pack } from './packet.js'

export const seats = (c) => c.pilots || [{ slot: keyOf(c), character: c.character, bot: c.bot, name: c.name }]
const name = (c) => (!c ? 'Racer' : c.bot ? crew[c.character].name : c.name || crew[c.character].name)
const live = (c) => !!c && !c.done && !c.offline
const gaps = (a, b) => Math.abs(((a.d - b.d + L * 4.5) % L) - L * 0.5)
export function touch(a, b) {
  return (
    live(a) && live(b) && Math.abs(a.air - b.air) < 0.96 && Math.abs(a.x - b.x) < 2.06 && gaps(a, b) < 2.86
  )
}
function nearby(c, cars) {
  return cars.find((o) => o !== c && touch(o, c))
}
function announce(p, c, text, time) {
  if (!c || c === p.cars[0]) {
    p.flash = text
    p.flashUntil = time + 1.26
  }
}
export function corners() {
  const turns = []
  let start = 0,
    weight = 0,
    peak = 0
  for (let d = 10; d < L; d += 4) {
    const power = Math.abs(bend(d, 22))
    if (power > 0.007 && d < L - 15) {
      if (!start) start = d
      if (power > weight) {
        weight = power
        peak = d
      }
    } else if (start) {
      if (d - start >= 18) turns.push({ start, end: d, d: peak, score: 0, owner: null })
      start = weight = peak = 0
    }
  }
  return turns
}
export function party(id, cars, room = null, options = {}) {
  if (!partyId(id)) return null
  if (!room && id === 4) {
    const drivers = cars.splice(4)
    for (const [i, c] of cars.entries()) c.pilots = [...seats(c), ...seats(drivers[i])]
  }
  const ordered = [...cars].sort((a, b) => (a.gridNo ?? a.i) - (b.gridNo ?? b.i))
  const p = {
    id,
    cars,
    ordered,
    room,
    me: room?.slot ?? 0,
    time: 0,
    primary: !room || room.slot === 0,
    turns: id === 5 ? corners() : [],
    ended: false,
    deadline: id === 7 ? 30 : 0,
    cycle: 0,
    next: 11,
    cool: 0,
    holder: null,
    boom: null,
    event: 0,
    ballot: 0,
    flash: '',
    flashUntil: 0,
    bank: false,
    duo: false,
    seen: 0,
  }
  const pilots = ordered.flatMap(seats)
  const directors = (room?.members || []).filter((m) => m.director && id === 3)
  p.directors = directors.map((d) => d.slot)
  p.pads = new Map(
    [...pilots.map((m) => m.slot), ...p.directors].map((slot) => [
      slot,
      { current: newPad(), old: newPad(), at: 0 },
    ]),
  )
  if (room) {
    room.party = p
    room.partyPad = newPad()
  }
  for (const [i, c] of ordered.entries()) {
    c.partyId = id
    c.raceLaps = id === 4 || id === 5 ? 2 : id === 7 ? 3 : 1
    c.partyPoints = c.pot = c.multiplier = c.bank = c.damage = 0
    c.pilots = seats(c)
    c.pilot = c.pilots[0].slot
    c.pilotIndex = 0
    c.nextGate = L / 2
    c.partyStats = { ...c.stats }
    c.bot = !!c.pilots[0].bot
    c.local = p.primary
    if (id === 2) c.aim = ordered[(i + 1) % ordered.length]
    c.tagCool = 0
    c.lastD = c.d
    c.duoReady = 5
    c.crossed = 0
    c.comboTimer = 0
    c.strikesAt = 0
    if (id === 7) {
      c.d = -3 - 2.65 * Math.floor(i / 3)
      c.x = ((i % 3) - 1) * 2.46
      c.boost = 1.43
      c.lastD = c.d
    }
    if (id === 8) {
      c.partner = ordered[i ^ 1]
      c.team = Math.floor(i / 2)
      if (!(i % 2)) {
        c.vault = { item: 'nitro', reserve: 'shield' }
        c.partner.vault = c.vault
      }
    }
  }
  p.holder = ordered[(Math.floor((room?.epoch || 0) / 1000) + 1) % ordered.length]
  if (id === 1) p.holder.core = true
  p.target = cars.find((c) => c.pilots.some((t) => t.slot === p.me)) || cars[0]
  if (id === battleId) startBattle(p)
  if (streetId(id)) startStreet(p,options)
  return p
}

export function sendPad(p, controls) {
  const room = p.room
  const press = { ...controls, bank: !!(controls.bank || p.bank), duo: !!(controls.duo || p.duo) }
  p.bank = p.duo = false
  if (!room) return press
  // In Tail Battle the otherwise unused vote field remembers the direction
  // of a quick throw, even if the button was released before the next sync.
  // In drag races a tap can land entirely between two 50 ms snapshots.
  // Nitro reuses the trick counter since there are no jumps on the strip.
  if (p.street?.kind === 'drag') press.trick = !!press.drift
  const use = room.partyPad[2]
  writePad(room.partyPad, press, p.ballot)
  if (p.id === battleId) {
    if (room.partyPad[2] !== use) p.throwRear = !!press.rear
    room.partyPad[8] = +!!p.throwRear
  }
  const state = p.pads.get(p.me)
  if (state) {
    state.current = room.partyPad
    state.at = p.time
  }
  return press
}
export function remotePad(p, slot, pad, seen = 0) {
  if (!p?.primary || !pad || slot === p.me) return
  const s = p.pads.get(slot)
  if (s && (!seen || !s.seen || s.seen < seen)) {
    s.current = pad
    s.at = p.time
    s.seen = seen
  }
}
export function partyKeys(p, c, controls, level, auto) {
  const slot = c.pilot
  const seat = c.pilots[c.pilotIndex]
  const pad = p.pads.get(slot)
  let keys
  if (!seat.bot && slot === p.me && !auto) keys = controls
  else if (p.room && !seat.bot && slot !== p.me && pad && p.time - pad.at < 2.2) {
    keys = readPad(pad.current, pad.old)
    if (p.street?.kind === 'drag') keys.drift ||= keys.trick
    if (p.id === battleId && keys.use) keys.rear = !!pad.current[8]
  } else {
    if (p.street) return motorBot(p,c)
    if (p.id === battleId) return battleBot(p, c, level)
    keys = cpu(c, p.cars[0].d, level, p.cars)
    keys.bank = c.multiplier >= 2 + (keyOf(c) % 3)
    keys.duo = p.time >= c.duoReady + 2
    if (p.id === 1 && p.holder === c) {
      const nearby = p.ordered.find((o) => o !== c && live(o) && gaps(o, c) < 4.5)
      if (nearby) keys.steer = Math.max(-1, Math.min(1, (nearby.x - c.x) * 0.64))
    }
  }
  if (p.id === 6 && keys.bank && !c.heldBank) deposit(p, c)
  if (p.id === 8 && keys.duo && p.time >= c.duoReady && !c.stun && live(c.partner)) {
    for (const actor of [c, c.partner]) {
      actor.duoReady = p.time + 18
      teamSignature(
        actor,
        p.cars.filter((o) => o.team !== c.team),
      )
      actor.boost = Math.max(actor.boost, 1.27)
    }
    announce(p, null, 'Double trouble!', p.time)
  }
  c.heldBank = !!keys.bank
  return keys
}

// The vault is the sole source of truth, including pending rolls. Each
// teammate commits changes before the other's controls are evaluated.
const vaultFields = ['item', 'reserve', 'roll', 'pending', 'pendingReserve', 'lastItem', 'signatureCool']
export function takeVault(c) {
  if (c.partyId !== 8) return
  const v = c.vault
  for (const k of vaultFields) c[k] = v[k] ?? (k === 'roll' || k === 'signatureCool' ? 0 : null)
  c.loot = deck.indexOf(c.item) + 1
  c.reserveLoot = deck.indexOf(c.reserve) + 1
}
export function saveVault(c, dt) {
  if (c.partyId !== 8) return
  const v = c.vault
  for (const k of vaultFields) v[k] = c[k]
  // A two-driver roll advances twice per tick. Reimburse half the step
  // while both racers are active, including when one picks up a double.
  if (c.roll && live(c.partner)) v.roll += dt * 0.5
  takeVault(c.partner)
}
function deposit(p, c) {
  if (!c.pot) return
  c.bank += c.pot
  announce(p, c, 'Banked +' + c.pot, p.time)
  c.pot = c.multiplier = 0
}
function points(p, c) {
  const s = c.stats,
    b = c.partyStats
  const value =
    (s.slides - b.slides) * 25 +
    (s.clean - b.clean) * 55 +
    (s.tricks - b.tricks) * 60 +
    (s.whips - b.whips) * 90 +
    (s.hits - b.hits) * 40 +
    (s.surfs - b.surfs) * 40 +
    (s.pads - b.pads) * 15 +
    (s.drafts - b.drafts) * 25 +
    (s.parries - b.parries) * 65
  if (value) Object.assign(b, s)
  if (c.stun || c.rail || c.hit > 0.09 || c.iced) {
    if (c.pot) announce(p, c, 'Dropped ' + c.pot, p.time)
    c.pot = c.multiplier = 0
  } else if (value > 0) {
    c.multiplier = Math.min(8, c.multiplier + 1)
    c.pot += c.multiplier * value
  }
  if (c.done) deposit(p, c)
  c.partyPoints = c.bank
}
function claim(p, c) {
  const z = ((c.d % L) + L) % L
  let next = p.turns.find((turn) => turn.end >= z) || p.turns[0]
  if (!next) return
  c.turn = p.turns.indexOf(next) + 1
  c.bendOwner = next.owner ? keyOf(next.owner) + 1 : 0
  c.gateMarker = next.start
  c.targetScore = next.score
  const delta = Math.min(1, Math.max(0, c.d - c.lastD))
  if (z >= next.start && z < next.end) {
    const line = Math.max(0, 1 - Math.abs(c.x - 2.4 * Math.sign(bend(c.d))) / 10)
    if (!c.stun && !c.rail) c.crossed += (delta * line * (c.drift ? 2 + c.tier : 1) * c.v) / 32
    if (c.exitPerfect) c.crossed += delta * 2
  }
  if (c.d > 0 && c.d > c.lastD && p.turns.some((t) => (t.end - c.lastD + 4 * L) % L <= c.d - c.lastD)) {
    const turn = p.turns.find((t) => (t.end - c.lastD + 4 * L) % L <= c.d - c.lastD)
    const total = Math.round(c.crossed)
    if (total > turn.score) {
      if (turn.owner) turn.owner.partyPoints--
      turn.owner = c
      turn.score = total
      c.partyPoints++
      announce(p, c, 'Corner ' + (p.turns.indexOf(turn) + 1) + ' · ' + total, p.time)
    }
    c.crossed = 0
  }
}
function bounty(p, c) {
  if (!live(c)) return
  if (!live(c.aim)) {
    c.aim = p.ordered.find((o) => o !== c && live(o))
    c.strikesAt = c.aim ? c.strikes[c.aim.i] : 0
  }
  if (!c.aim) return
  if (p.time > c.tagCool && (touch(c, c.aim) || c.strikes[c.aim.i] > c.strikesAt)) {
    c.partyPoints += 3
    c.tagCool = p.time + 2.3
    const next = p.ordered.slice(p.ordered.indexOf(c.aim) + 1).concat(p.ordered)
    c.aim = next.find((o) => live(o) && o !== c && o !== c.aim) || c.aim
    c.strikesAt = c.strikes[c.aim.i]
    announce(p, c, 'Bounty +3', p.time)
  }
  if (c.aim && p.time <= c.tagCool) c.strikesAt = c.strikes[c.aim.i]
}
function relay(p, c) {
  c.gateMarker = c.nextGate
  if (c.done || c.d < c.nextGate) return
  c.pilotIndex = 1 - c.pilotIndex
  const driver = c.pilots[c.pilotIndex]
  c.pilot = driver.slot
  c.character = driver.character
  c.nextGate += L / 2
  const s = p.pads.get(c.pilot)
  if (s) s.old = s.current.slice()
  c.heldUse = c.heldSwap = c.heldFuse = false
  c.boost = Math.max(c.boost, 0.78)
  announce(p, c, 'Handoff · ' + (driver.bot ? crew[driver.character].name : driver.name), p.time)
}
function potato(p) {
  if (!live(p.holder)) p.holder = p.ordered.find(live)
  if (!p.holder) return
  const bump = nearby(p.holder, p.ordered)
  if (bump && p.cool <= p.time) {
    p.cool = p.time + 1
    p.holder = bump
    announce(p, bump, 'Pass the core!', p.time)
  }
  if (p.time >= p.next) {
    const victim = p.holder
    p.boom = victim
    victim.damage++
    strike(victim, 5)
    victim.boost = 0
    victim.v *= 0.6
    victim.wave = 0.58
    announce(p, victim, 'Core overload!', p.time)
    p.holder = p.ordered.filter((o) => o !== victim && live(o)).sort(order)[0] || victim
    p.next = p.time + 11
    p.cool = p.time + 1.5
  }
  for (const c of p.cars) c.core = p.holder === c
}
function chaos(p) {
  if (p.time < p.next) return
  p.next += 12
  const scores = [0, 0, 0]
  for (const [slot, pad] of p.pads) {
    if (p.directors.length && !p.directors.includes(slot)) continue
    const vote = pad.current[8]
    if (vote && p.time - pad.at < 3) scores[vote - 1]++
  }
  if (!p.room && p.ballot) scores[p.ballot - 1]++
  p.event = Math.max(...scores) ? scores.indexOf(Math.max(...scores)) + 1 : 1 + (p.cycle % 3)
  p.cycle++
  for (const c of p.cars)
    if (live(c)) {
      if (p.event === 1) c.boost = Math.max(2.32, c.boost)
      if (p.event === 2) {
        c.air = Math.max(c.air, 0.71)
        c.rise = 9.2
        c.hop = c.hopTime = 0
      }
      if (p.event === 3) {
        c.iced = 1.48
        c.reaction = 7
        c.reactionTime = 1.5
      }
    }
  announce(p, null, eventNames[p.event - 1] + '!', p.time)
}
export function partyTick(p, time) {
  if (!p.primary || p.ended) return
  p.time = time
  if (p.id === battleId) return endBattle(p)
  if (p.id === 1) potato(p)
  if (p.id === 3) chaos(p)
  for (const c of p.cars) {
    if (!c.partyFinished) {
      if (p.id === 2) bounty(p, c)
      if (p.id === 4) relay(p, c)
      if (p.id === 5) claim(p, c)
      if (p.id === 6) points(p, c)
      if (p.id === 7 && time >= 30 - 1e-6) {
        // Freeze the captain's distance at the same precision the guests receive.
        c.d = Math.round(c.d * 1000) / 1000
        c.done = 30
      }
      if (c.done) {
        c.partyFinished = true
        if (!p.deadline) p.deadline = time + 14
      }
    }
    c.lastD = c.d
  }
  if ((p.deadline && time >= p.deadline) || !p.cars.some(live) || time >= 240) {
    for (const c of p.cars) {
      if (!c.done) c.dnf = true
      if (p.id === 6) {
        deposit(p, c)
        c.partyPoints = c.bank
      }
      if (p.id === 2 && c.done) c.partyPoints += p.cars.length - [...p.cars].sort(order).indexOf(c)
    }
    p.ended = true
  }
}
export function partyStandings(p) {
  if (p.id === battleId) return [...p.ordered].sort(compareBattle)
  const list = [...p.cars]
  const precise = (a, b) =>
    (a.done && b.done
      ? Math.round(a.done * 1000) - Math.round(b.done * 1000)
      : a.done
        ? -1
        : b.done
          ? 1
          : Math.round(b.d * 1000) - Math.round(a.d * 1000)) || keyOf(a) - keyOf(b)
  if (p.id === 7)
    return list.sort((a, b) => Math.round(b.d * 1000) - Math.round(a.d * 1000) || keyOf(a) - keyOf(b))
  if (p.id === 8) {
    const teams = p.ordered.filter((_, i) => !(i % 2))
    const slow = (c) => (precise(c, c.partner) < 0 ? c.partner : c)
    return teams.sort((a, b) => precise(slow(a), slow(b)))
  }
  return list.sort((a, b) => b.partyPoints - a.partyPoints || precise(a, b))
}
export function partyLabel(p) {
  const c = p.target,
    when = (s) => Math.max(0, Math.ceil(s - p.time)) + 's'
  if (p.id === 7) return 'Sprint · ' + when(30) + ' · ' + Math.max(0, Math.floor(c.d)) + ' m'
  if (p.flashUntil > p.time) return p.flash
  if (p.ended || c.done) return 'Waiting for finishers · ' + when(p.deadline)
  if (p.id === 1)
    return (p.holder === c ? 'Pass the core!' : 'Core · ' + name(p.holder)) + ' · ' + when(p.next)
  if (p.id === 2) return (c.aim ? 'Hunt ' + name(c.aim) : 'Bring it home') + ' · ' + c.partyPoints + ' pts'
  if (p.id === 3) return (p.event ? eventNames[p.event - 1] : 'Vote now') + ' · ' + when(p.next)
  if (p.id === 4)
    return (
      (c.pilot === p.me ? 'Your turn' : 'Riding with ' + name(c.pilots[c.pilotIndex])) +
      ' · ' +
      Math.max(0, Math.round(c.nextGate - c.d)) +
      ' m'
    )
  if (p.id === 5)
    return (
      c.partyPoints + ' owned · Turn ' + (c.turn || 1) + (c.targetScore ? ' · Beat ' + c.targetScore : '')
    )
  if (p.id === 6) return 'Bank ' + c.bank + ' · ' + c.pot + ' at ×' + c.multiplier
  return name(c.partner) + ' · ' + (p.time >= c.duoReady ? 'Duo ready' : when(c.duoReady))
}

// The captain simulates a single world from all team inputs. This avoids
// two simultaneous owners during a handoff or a contested item use.
const ms = (n) => Math.max(0, Math.min(1e6, Math.round((n || 0) * 1000)))
export function exportParty(p) {
  if (!p?.primary) return
  if (p.street) return streetPacket(p)
  if (p.id === battleId) return battlePacket(p)
  const meta = [
    ms(p.time),
    p.id === 1 && p.holder ? keyOf(p.holder) + 1 : 0,
    ms(p.next),
    p.event,
    p.ended ? 1 : 0,
    ms(p.deadline),
    p.cycle,
    p.turns.length,
    p.directors.length,
  ]
  const rows = p.ordered.map((c) => [
    keyOf(c),
    pack(c),
    [
      c.pilot,
      c.character,
      c.partyPoints,
      c.pot,
      c.aim ? keyOf(c.aim) + 1 : 0,
      c.multiplier,
      c.bank,
      c.bendOwner || 0,
      ms(c.duoReady),
      ms(c.nextGate / L),
      c.lap,
      c.targetScore || 0,
    ],
  ])
  const cooldowns=p.cars[0].pickupsAt
  return { meta, rows, ...(cooldowns?{boxes:Array.from(cooldowns,v=>Math.max(0,Math.round((v-p.time)*1000)))}:{}) }
}
export function adoptParty(p, world, seen) {
  if (!p || p.primary || !world || seen <= p.seen || p.ended) return
  if (p.street) return receiveStreet(p, world, seen)
  if (world.street) return
  if (p.id === battleId) return receiveBattle(p, world, seen)
  if (world.battle) return
  const { meta, rows } = world
  const find = (key) => p.cars.find((c) => keyOf(c) === key)
  const byTime = meta[0] / 1000
  if (byTime < p.time - 0.05) return
  p.seen = seen
  p.time = byTime
  if(world.boxes?.length===gates.length){
    const times=Float64Array.from(world.boxes,v=>v?byTime+v/1000:0)
    for(const c of p.cars)c.pickupsAt=times
  }
  p.next = meta[2] / 1000
  p.holder = find(meta[1] - 1)
  p.event = meta[3]
  p.ended = !!meta[4]
  p.deadline = meta[5] / 1000
  p.cycle = meta[6]
  for (const [key, state, d] of rows) {
    const c = find(key)
    if (!c) continue
    c.sample = { state, seen }
    c.done = state[5]
    if (c.done || p.ended) c.d = state[0]
    c.pilot = d[0]
    c.pilotIndex = Math.max(
      0,
      c.pilots.findIndex((t) => t.slot === c.pilot),
    )
    c.character = d[1]
    if (p.ended && !c.done) c.dnf = true
    c.partyPoints = d[2]
    c.pot = d[3]
    c.aim = find(d[4] - 1)
    c.multiplier = d[5]
    c.bank = d[6]
    c.bendOwner = d[7]
    c.duoReady = d[8] / 1000
    c.nextGate = (d[9] * L) / 1000
    c.lap = d[10]
    c.targetScore = d[11]
    c.item = deck[state[29] - 1] || null
    c.reserve = deck[state[36] - 1] || null
    c.core = c === p.holder
    if (p.id === 4) c.gateMarker = c.nextGate
    if (p.id === 5) {
      c.turn = p.turns.findIndex((t) => t.end > c.d % L) + 1 || 1
      c.gateMarker = p.turns[c.turn - 1]?.start
    }
  }
}
