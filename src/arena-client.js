import { Online } from './online.js'
import { pack } from './packet.js'
import { encodeInput, decodeInput, seedRun, quickOffer } from './league.js'

export async function postArena(event, account) {
  const res = await fetch(account ? '/api/save' : '/api/arena', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-race-sync': '1' },
    body: JSON.stringify(account ? { op: 'arena', event, account } : event),
    signal: AbortSignal.timeout(8000),
    keepalive: event.op === 'leave',
  })
  if (res.status === 401) return { error: 'Sign in again to enter this event.' }
  if (!res.ok) throw Error('offline')
  return res.json()
}
export class Arena extends Online {
  constructor(request, color, events, character, opts) {
    super(null, color, events, character, { ...opts, defer: true })
    this.publicRace = true
    this.kind = request.kind
    this.watching = request.watch
    this.competitive = this.kind !== 'casual'
    this.room = request.room
    this.account = opts.account
    this.inputs = []
    this.ack = 0
    this.chat = new Map()
    this.muted = new Set()
    this.entry = {
      ...opts.league,
      ...request,
      op: 'join',
      token: this.token,
      name: this.name,
      color,
      character,
      kit: this.kit,
      vote: this.vote,
    }
    this.pump()
  }
  close() {
    if (this.stopped) return
    this.stopped = true
    clearTimeout(this.timer)
    if (this.room && !this.watching && !(this.competitive && this.closed))
      postArena({ op: 'leave', room: this.room, token: this.token, epoch: this.epoch }).catch(() => {})
  }
  input(keys) {
    const n = encodeInput(keys)
    this.inputs.push(n)
    return decodeInput(n)
  }
  move(dt) {
    super.move(dt)
    // The server starts every clean run at the same point. Separate the
    // models on the grid and keep overlapping rivals out of the chase view.
    if (this.competitive) {
      const me = this.cars[0]
      for (const c of this.cars.slice(1)) {
        const scale = Math.max(0, 1 - Math.max(0, me.d + 5) / 32)
        const lane = (c.i % 2 ? 1 : -1) * 2.65
        if (scale) c.x = (c.sample?.state[1] ?? 0) * (1 - scale) + scale * lane
        if (scale) c.d = (c.sample?.state[0] ?? -5) - scale * 3.7 * Math.floor((c.i - 1) / 2)
      }
    }
    for (const c of this.cars) {
      if ((this.closed && !c.done) || this.members.some((p) => p.slot === c.slot && p.offline))
        c.offline = true
      else if (this.competitive && !c.local && !c.done && this.now() - (c.sample?.seen || this.epoch) < 20000)
        c.offline = false
    }
  }
  signal(n) {
    this.pending = n
    this.pump()
  }
  quickPlay() {
    if (!this.stopped && quickOffer(this) && !this.switching) {
      this.switching = true
      this.pump()
      this.events.refresh()
    }
  }
  async report(target, reason) {
    this.muted.add(target)
    try {
      const reply = await postArena({ op: 'report', room: this.room, token: this.token, target, reason })
      this.notice = reply.reported ? 'Reported and muted.' : 'Report unavailable.'
    } catch {
      this.notice = 'Muted. Report failed. Please retry.'
    }
    if (!this.stopped) this.events.refresh()
  }
  packetData() {
    if (this.watching) return { op: 'watch', room: this.room }
    if (this.slot === null) return this.entry
    const msg = {
      op: 'sync',
      room: this.room,
      token: this.token,
      vote: this.vote,
      epoch: this.epoch,
      signal: this.pending,
      gridKnown: !!this.epoch,
      ...(this.switching ? { toQuickPlay: true } : {}),
    }
    this.pending = undefined
    if (this.epoch && !this.closed) {
      if (this.competitive) {
        msg.from = this.ack
        msg.inputs = this.inputs.slice(this.ack, this.ack + 600)
      } else {
        msg.state = this.packet()
        if (this.slot === this.captain)
          msg.bots = this.cars.filter((c) => c.bot).map((c) => ({ slot: c.slot, state: pack(c) }))
      }
    }
    return msg
  }
  async pump() {
    if (this.busy || this.stopped) return
    this.busy = true
    clearTimeout(this.timer)
    const t = Date.now(),
      msg = this.packetData()
    try {
      const r = await postArena(msg, msg.op === 'join' ? this.account : null)
      if (this.stopped) {
        if (msg.op === 'join' && r.room)
          postArena({ op: 'leave', room: r.room, token: this.token }).catch(() => {})
        return
      }
      if (r.switched) {
        this.stopped = true
        this.events.quickPlay()
        return
      }
      if (msg.toQuickPlay || r.start || r.epoch) this.switching = false
      if (r.error) {
        this.error = r.error
        this.stopped = true
        this.events.error()
        return
      }
      const rt = Date.now() - t
      if (rt < this.latency) {
        this.latency = rt
        this.offset = r.now - t - rt / 2
      }
      if (this.retrying) this.events.connection?.('back')
      this.retrying = false
      this.lastSuccess = Date.now()
      this.fails = 0
      this.apply(r)
    } catch (err) {
      if (this.stopped) return
      if (!this.retrying) this.events.connection?.('retry')
      this.retrying = true
      if (
        ++this.fails >= 6 &&
        (!this.competitive || !this.lastSuccess || Date.now() - this.lastSuccess > 20000)
      ) {
        this.error = 'Connection lost. Reopen multiplayer to try again.'
        this.close()
        this.events.error()
        return
      }
      this.events.refresh()
    } finally {
      this.busy = false
      if (!this.stopped && !(this.closed && this.competitive))
        this.timer = setTimeout(
          () => this.pump(),
          this.retrying
            ? 950
            : this.pending !== undefined
              ? 5
              : !this.epoch || this.closed
                ? 780
                : this.watching
                  ? 300
                  : this.competitive
                    ? 220
                    : 135,
        )
    }
  }
  apply(r) {
    const next = this.epoch !== r.epoch,
      wasClosed = this.closed
    Object.assign(this, {
      epoch: r.epoch,
      room: r.room,
      slot: r.slot,
      course: r.course,
      members: r.members,
      startAt: r.start,
      joined: r.joined,
      captain: r.captain,
      closed: r.closed,
      result: r.result,
      deadline: r.deadline,
      ack: r.ack || 0,
    })
    if (!this.epoch) {
      if (this.watching) return this.events.available()
      if (next) {
        this.vote = r.members.find((p) => p.slot === this.slot)?.vote ?? 0
        this.cars = []
        this.events.lobby()
      }
      const stamp = JSON.stringify([
        this.retrying,
        this.startAt,
        quickOffer(this),
        this.switching,
        this.course,
        this.members.map((p) => [
          p.seat,
          p.vote,
          p.signal?.at && r.now - p.signal.at < 3500 ? p.signal.at : 0,
        ]),
      ])
      if (stamp !== this.lobbyStamp) this.events.refresh()
      this.lobbyStamp = stamp
      return
    }
    if (next) {
      this.inputs = []
      this.reporting = this.notice = null
      this.buildGrid(r)
      if (this.competitive) {
        for (const car of this.cars) seedRun(car)
        this.move(0)
      }
      this.events.race(this.cars)
    }
    for (const c of this.cars) {
      if (c.bot) c.local = this.captain === this.slot
      const p = r.members.find((m) => m.slot === c.slot)
      if (p) {
        this.receive(p)
        if (
          p.signal &&
          this.chat.get(p.seat) !== p.signal.at &&
          r.now - p.signal.at < 3200 &&
          !this.muted.has(p.seat)
        ) {
          this.chat.set(p.seat, p.signal.at)
          this.events.signal(c, p.signal.n)
        }
        // Tiny browser/server rounding differences at the line can require
        // one additional tick. Only the server can award the finish.
        if (
          this.competitive &&
          c.local &&
          c.done &&
          !p.state?.[5] &&
          r.ack === this.inputs.length &&
          !r.closed
        ) {
          this.input({ gas: true })
        }
        if (this.competitive && c.local && p.state?.[5]) {
          this.verified = true
          c.done = p.state[5]
          c.d = p.state[0]
        }
      }
    }
    for (const b of r.bots) this.receive({ ...b, bot: true, seen: r.now })
    if (this.closed && this.watching) return
    if (this.closed && !wasClosed) {
      this.move(0)
      this.events.closed()
    }
    this.events.score()
  }
}
