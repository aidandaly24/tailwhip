import { crew, prizes } from './career.js'
import { order } from './sim.js'

// Room snapshots send millisecond times. Rank at the same precision locally,
// resolving dead heats by grid slot so both clients and the host agree.
export function roomOrder(a, b) {
  if (a.done && b.done) return Math.round(a.done * 1000) - Math.round(b.done * 1000) || a.slot - b.slot
  return order(a, b) || a.slot - b.slot
}
export function standings(room, live = false) {
  const totals = new Map()
  const rounds = room.log.map((r) => r.results)
  if (live)
    rounds.push([...room.cars].sort(roomOrder).map((c, i) => ({ ...c, points: c.done ? prizes[i] : 0 })))
  for (const results of rounds) {
    for (const k of results) {
      const entry = totals.get(k.seat) || { seat: k.seat, points: 0 }
      entry.name = k.bot ? crew[k.character].name : k.name
      entry.character = k.character
      entry.bot = k.bot
      entry.points += k.points
      totals.set(k.seat, entry)
    }
  }
  // The most recent race breaks ties. Departed drivers keep their points.
  const last = new Map(rounds.at(-1)?.map((c, i) => [c.seat, i]))
  return [...totals.values()].sort(
    (a, b) => b.points - a.points || (last.get(a.seat) ?? Infinity) - (last.get(b.seat) ?? Infinity),
  )
}
