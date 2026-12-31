import { arenaName } from './battle-map.js'
import { fleet, pavement } from './street.js'
import { battleId, streetId, partyGrid, games } from './party-rules.js'
import { adoptParty, exportParty, remotePad } from './party.js'
import { board } from './switches.js'
import { pack, unpackExtra } from './packet.js'
import { wrapKit } from './weekly.js'
import { standings, roomOrder } from './scores.js'
import { courses } from './courses.js'
import { prizes, trackOrder } from './career.js'
import { netFields, resolveClashes, strike, shotSpeed, markLeader, crownHit, scoreHit } from './items.js'
import { crew } from './career.js'
import { btn, panel, icon, face, safeName } from './ui.js'
import { driver, clock, palette, ease } from './sim.js'
const uid = () => crypto.randomUUID().replaceAll('-', '')
export function invite() {
  const r = new URLSearchParams(location.search).get('room')
  return /^[0-9a-f]{32}$/.test(r) ? r : null
}
function linkUi(room) {
  return (
    '<div class="share"><input id="link" aria-label="Room link" readonly value="' +
    room.url +
    '"><button data-action="copy" id="copy">' +
    icon('copy') +
    'Copy link</button></div>'
  )
}
function raceBoard(room, cars, extra, tab) {
  const sorted = [...cars].sort(roomOrder),
    finished = sorted.every((c) => c.done || c.offline)
  const championship = tab ? tab === 'cup' : room.log.length === 3
  const scores = standings(room, true)
  const rows = championship ? scores : sorted
  const board = rows
    .map((entry, i) => {
      const c = championship ? cars.find((d) => d.seat === entry.seat) : entry
      const self = c?.slot === room.slot
      const name = entry.bot ? crew[entry.character].name : safeName(entry.name)
      const time = c?.done ? clock(c.done) : c?.offline ? 'Offline' : c ? 'Racing' : '—'
      return (
        '<li class="' +
        (self ? 'own' : '') +
        '"><b>' +
        (i + 1) +
        '</b>' +
        face(entry.character, c?.look || 0) +
        '<div><strong>' +
        name +
        '</strong>' +
        (self ? '<em>You</em>' : entry.bot ? '<em>CPU</em>' : '') +
        '</div><time>' +
        time +
        '</time><span>' +
        (championship ? entry.points : c.done ? '+' + prizes[i] : '—') +
        '</span></li>'
      )
    })
    .join('')
  const tabs = ['race', 'cup']
    .map(
      (key, i) =>
        '<button data-action="board-' +
        key +
        '" aria-pressed="' +
        (championship === !!i) +
        '">' +
        (i ? 'Championship' : 'This race') +
        '</button>',
    )
    .join('')
  return (
    '<section class="finish friend-finish"><article><header><span class="eyebrow">' +
    courses[room.course].name +
    '</span><b>Round ' +
    (room.log.length + 1) +
    ' / 4</b></header><h2>' +
    (finished ? (room.log.length === 3 ? 'Final standings' : 'Race results') : 'Live results') +
    '</h2><nav class="board-tabs">' +
    tabs +
    '</nav><div class="score-key"><b>Pos</b><b>Driver</b><b>Race time</b><b>Pts</b></div><ol class="scores">' +
    board +
    '</ol>' +
    extra +
    '</article><footer>' +
    (room.slot === 0
      ? btn('rematch', 'Rematch', 'retry', true) + btn('reset', 'Vote next track', 'flag')
      : '<p>Waiting for the host to choose the next race.</p>') +
    '<button class="textbtn" data-action="home">Leave room</button></footer></section>'
  )
}
export function onlineUI(room, phase, cars, extra = '', nickname = '', boardTab = null) {
  if (phase === 'invited' || phase === 'host') {
    const join = phase === 'invited'
    return panel(
      join ? 'Join the grid' : 'Race friends',
      '<form id="room-form"><label>Racing name<input id="room-name" class="code" autocomplete="nickname" maxlength="14" value="' +
        safeName(nickname) +
        '" placeholder="Pick a nickname"></label><p>Friends see this name. Leave it blank for a random one.</p></form>' +
        extra +
        btn(join ? 'join' : 'hostroom', join ? 'Join room' : 'Create room', 'group', true) +
        btn('home', 'Main menu', 'left'),
      'Private race',
    )
  }
  if (room.error)
    return panel(
      'Room unavailable',
      '<p id="problem"></p>' + btn('home', 'Main menu', 'home'),
      'Race friends',
    )
  if (room.slot === null)
    return panel(
      'Connecting…',
      '<p>Opening the starting grid.</p>' + btn('home', 'Cancel', 'left'),
      'Race friends',
    )
  const host = room.slot === 0
  const street = streetId(room.game)
  const battle = street || room.game === battleId
  const completed = room.log.length
  if (phase === 'results') return raceBoard(room, cars, extra, boardTab)
  const score = standings(room)
  const counts = courses.map((c) => room.members.filter((m) => m.vote === c.id).length)
  const votes = trackOrder
    .map((id) => courses[id])
    .map(
      (c) =>
        '<button class="vote ' +
        (room.vote === c.id ? 'chosen' : '') +
        '" style="--tone:' +
        c.accent +
        '" data-action="vote-' +
        c.id +
        '" aria-pressed="' +
        (room.vote === c.id) +
        '">' +
        c.name +
        '<b>' +
        counts[c.id] +
        '</b></button>',
    )
    .join('')
  const list = room.members
    .map(
      (p) =>
        '<div class="result-line ' +
        (room.slot === p.slot ? 'self' : '') +
        '"><i class="dot" style="background:' +
        palette[p.color] +
        '"></i>' +
        p.name +
        (p.slot === room.slot ? ' (you)' : '') +
        ' · ' +
        (street ? fleet[p.model||0].name : room.game === 3 && p.director ? 'Director' : crew[p.character].name) +
        '<span>' +
        (battle
          ? (p.slot === 0 ? 'Host' : 'Ready')
          : (score.find((s) => s.seat === p.seat)?.points || 0) + ' pts') +
        '</span></div>',
    )
    .join('')
  return panel(
    'Race friends',
    linkUi(room) +
      (!room.club
        ? '<div class="rule-pick">' +
          (host
            ? '<button type="button" data-action="rule-prev" aria-label="Previous mode">‹</button>'
            : '') +
          '<span>' +
          games[room.game || 0][0] +
          '</span>' +
          (host ? '<button type="button" data-action="rule-next" aria-label="Next mode">›</button>' : '') +
          '</div><div class="rule-text">' +
          games[room.game || 0][1] +
          '</div>' +
          (room.game === 3 && !host
            ? '<button class="lobby-fill" data-action="director">' +
              (room.director ? '✓ Director · Switch to racing' : 'Watch and vote instead') +
              '</button>'
            : '')
        : '') +
      '<div class="slot-grid">' +
      list +
      '</div>' +
      (street ? '<div class="rule-pick"><button data-action="lobbycar-prev" aria-label="Previous car">‹</button><span>'+fleet[room.model||0].name+'</span><button data-action="lobbycar-next" aria-label="Next car">›</button></div>' : battle ? '<h3>' + arenaName + ' · Arena</h3>'
        : '<h3>Vote for a track</h3><div class="votes">' + votes + '</div>') +
      '<p id="roomhint">' +
      (room.retrying
        ? 'Reconnecting…'
        : room.members.length === 1
          ? 'Send the link to a friend to start.'
          : street ? pavement[room.game-10] + ' · Everyone races the same course' : battle ? '1:45 limit · Most tails wins · Hits break ties'
          : courses[room.course].name + ' leads · Host breaks ties') +
      '</p>' +
      (street ? '' : host
        ? '<button class="lobby-fill" data-action="bots">' +
          (room.fill ? '✓ ' : '') +
          'Fill empty seats with CPU drivers</button>'
        : '<p>Waiting for the host to start.</p>') +
      (host && room.members.length > 1 ? btn('launch', street ? 'Start event' : battle ? 'Start battle' : 'Start race', 'play', true) : '') +
      btn('home', 'Leave room', 'left'),
    room.members.length +
      ' / 8 friends · ' +
      (room.game ? 'Party room' : completed === 4 ? 'New championship' : 'Round ' + (completed + 1) + '/4'),
  )
}
export class Online {
  constructor(join, color, events, character = 0, opts = {}) {
    this.room = join || uid()
    this.url = location.origin + location.pathname + '?room=' + this.room
    this.game = opts.game || 0
    this.model=opts.model||0
    this.alias = opts.alias
    this.director = false
    this.club = opts.club
    this.member = opts.member
    if (this.club) this.url += '&club=' + this.club
    this.token = uid()
    this.slot = null
    this.color = color
    this.character = character
    this.vote = opts.track || 0
    this.fill = opts.fill !== false
    this.kit = ['outfit', 'body', 'wheels', 'exhaust'].map((k) => opts[k] || 0)
    if (opts.looks?.[character]) this.kit.push(opts.looks[character])
    if (opts.gear > 1) {
      this.kit[4] ??= 0
      this.kit.push(opts.gear)
      if (opts.gear === 6 && opts.prestige > 1) this.kit.push(Math.min(6, opts.prestige))
    }
    this.kit = wrapKit(this.kit, opts.wrap)
    this.name = opts.nickname || ''
    this.course = this.vote
    this.log = []
    this.epoch = 0
    this.rev = 0
    this.members = []
    this.cars = []
    this.events = events
    this.stopped = false
    this.fails = 0
    this.misses = 0
    this.busy = false
    this.next = join ? 'join' : 'create'
    this.offset = 0
    this.latency = 1e6
    this.live = false
    this.recent = new Map()
    if (!opts.defer) this.pump()
  }
  start() {
    this.expected = this.members.map((x) => x.slot)
    this.next = 'start'
    this.pump()
  }
  reset() {
    this.next = 'reset'
    this.pump()
  }
  now() {
    return Date.now() + this.offset
  }
  shareState() {
    return this.party
      ? { pad: this.partyPad, world: exportParty(this.party) }
      : { state: this.packet(), bots: this.bots() }
  }
  packet() {
    const c = this.cars[0]
    if (!c) return null
    return pack(c)
  }
  bots() {
    return this.slot === 0 && this.epoch
      ? this.cars.filter((c) => c.bot && c.local).map((c) => ({ slot: c.slot, state: pack(c) }))
      : undefined
  }
  rematch() {
    this.next = 'rematch'
    this.pump()
  }
  close() {
    this.stopped = true
    clearTimeout(this.timer)
    clearTimeout(this.retry)
    clearInterval(this.broadcast)
    this.socket?.close()
    if (this.slot !== null)
      fetch('/api/room', {
        method: 'POST',
        keepalive: true,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ op: 'leave', room: this.room, token: this.token }),
      }).catch(() => {})
  }
  listen() {
    if (this.stopped) return
    const ws = (this.socket = new WebSocket(
      (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/api/room',
    ))
    ws.onopen = () => ws.send(JSON.stringify({ slot: this.slot, room: this.room, token: this.token }))
    ws.onmessage = (e) => {
      const p = JSON.parse(e.data)
      if (p.ready) {
        this.live = true
        return
      }
      if (p.slot !== this.slot && this.epoch && this.epoch === p.epoch) {
        this.recent.set(p.slot, Date.now())
        this.receive(p)
        if (p.slot === 0) for (const bot of p.bots || []) this.receive({ ...bot, bot: true, seen: p.seen })
      }
    }
    ws.onclose = () => {
      this.live = false
      if (!this.stopped) this.retry = setTimeout(() => this.listen(), 4500)
    }
  }
  receive(p) {
    if (this.party) {
      if (p.party?.world && !p.slot) adoptParty(this.party, p.party.world, p.seen)
      if (p.party?.pad && (!p.party.at || this.now() - p.party.at < 1600))
        remotePad(this.party, p.slot, p.party.pad, p.seen)
      return
    }
    if (!p.state) return
    const c = this.cars.find((k) => k.slot === p.slot)
    if (
      !c ||
      c.local ||
      !!c.bot !== !!p.bot ||
      (c.done && !p.state[5]) ||
      (c.sample && p.seen <= c.sample.seen)
    )
      return

    // A cast is repeated in snapshots for lossy links. Apply it once per sender per race.
    const [seq = 0, effect = 0, mask = 0, remaining = 0] = p.state.slice(10)
    if (seq > c.attackSeq) {
      c.attackSeq = seq
      if (effect && remaining * 1000 > this.now() - p.seen) {
        for (const k of this.cars)
          if (k.local && mask & (1 << k.slot)) {
            if (effect === crownHit)
              markLeader(k, Math.min(1.6, remaining - Math.max(0, this.now() - p.seen) / 1000), 1 << p.slot)
            else strike(k, effect, c)
          }
        c.mask = mask
        c.effect = effect
        c.castTime = remaining
        if (effect === 1) c.wave = 0.58
        if (effect === 2) c.flash = 0.4
      }
    }
    if (p.state[30] === crownHit && p.state[31] > 0 && (!c.sample || c.sample.state[30] !== crownHit)) {
      const shooter = this.cars.find((k) => k.local && 1 << k.slot === p.state[35])
      if (shooter) {
        scoreHit(shooter, c)
        shooter.notice = 'Crownshot hit!'
      }
    }
    c.sample = p
    c.done = p.state[5]
    c.offline = false
    if (c.done) c.d = p.state[0]
  }
  move(dt) {
    if (this.party?.primary || this.party?.street || this.party?.id === battleId) return
    const now = this.now()
    for (const c of this.cars) {
      if (c.local) continue
      if (!c.sample) {
        c.offline = now - this.epoch > 12000
        continue
      }
      const [d, x, v, yaw, boost, done, steer] = c.sample.state
      const age = Math.max(0, (now - c.sample.seen) / 1000)
      c.offline = age > 6 && !done
      const target = d + (done ? 0 : v * Math.min(age, 0.36))
      c.d =
        done || this.party?.ended || Math.abs(c.d - target) > 10 ? target : ease(c.d + v * dt, target, 11, dt)
      c.x = ease(c.x, x, 16, dt)
      c.yaw = ease(c.yaw, yaw, 16, dt)
      c.v = v
      unpackExtra(c, c.sample.state, age, dt, this.cars, this.competitive)
      netFields.forEach((k, i) => {
        c[k] = c.sample.state[14 + i] || 0
      })
      for (const [i, k] of ['slides', 'hits', 'tricks', 'clean'].entries())
        c.stats[k] = c.sample.state[48 + i] || 0
      for (const key of [
        'signatureTime',
        'clash',
        'confirm',
        'mark',
        'crownCooldown',
        'reactionTime',
        'immune',
        'iced',
        'giant',
        'guard',
      ])
        c[key] = Math.max(0, c[key] - age)
      if (!c.reactionTime) c.reaction = 0
      if (c.shot) c.shotD += (shotSpeed[c.shot] || 0) * Math.min(0.16, age)
      c.castTime = Math.max(0, (c.sample.state[13] || 0) - age)
      c.air = Math.max(0, c.air)
      c.shield = Math.max(0, (c.sample.state[7] || 0) - age)
      c.comet = Math.max(0, (c.sample.state[8] || 0) - age)
      c.stun = Math.max(0, (c.sample.state[9] || 0) - age)
      c.wave = Math.max(0, c.wave - dt)
      c.flash = Math.max(0, c.flash - dt)
      c.boost = boost
      c.steer = steer
    }
    for (const c of this.cars) if (!c.local) c.openTime = board(c, this.cars)
    resolveClashes(this.cars)
  }
  buildGrid(r) {
    const line = partyGrid(r.grid, this.game)
    const mine = (k) => k.slot === this.slot || k.copilot?.slot === this.slot
    const grid = [...line].sort((a, b) => Number(mine(b)) - Number(mine(a)))
    this.cars = grid.map(({ slot, color, character = 0, kit = [], bot = false, seat, name }, i) => {
      const p = driver(i, color, 0)
      Object.assign(p, {
        slot,
        name,
        seat,
        bot,
        local: slot === this.slot || (bot && this.slot === (r.captain ?? 0)),
        outfit: kit[0] || 0,
        body: streetId(this.game)?(grid[i].model||0):kit[1] || 0,
        wheels: kit[2] || 0,
        exhaust: kit[3] || 0,
        look: kit[4] || 0,
        gear: kit[5] || 1,
        prestige: kit[6] || 1,
        wrap: kit[7] || 0,
      })
      p.character = character
      p.alias = grid[i].alias || null
      if (this.game) p.pilots = [grid[i], grid[i].copilot].filter(Boolean)
      const gridIndex = (p.gridNo = line.findIndex((g) => g.slot === slot))
      const width = grid.length <= 3 ? grid.length : 2
      p.x = ((gridIndex % width) - (width - 1) * 0.5) * 2.97
      p.d = -5 - 3.65 * Math.floor(gridIndex / width)
      return p
    })
  }
  async pump() {
    if (this.busy || this.stopped) return
    this.busy = true
    clearTimeout(this.timer)
    const op = this.next || 'sync'
    this.next = null
    let t = Date.now()
    try {
      const res = await fetch('/api/room', {
        method: 'POST',
        signal: AbortSignal.timeout(8000),
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          op,
          club: this.club,
          member: this.member,
          expected: op === 'start' ? this.expected : undefined,
          room: this.room,
          token: this.token,
          epoch: this.epoch,
          rev: this.rev,
          color: this.color,
          character: this.character,
          kit: this.kit,
          model: this.model,
          vote: this.vote,
          name: this.name,
          fill: this.fill,
          game: this.game,
          alias: this.alias,
          director: this.director,
          ...this.shareState(),
        }),
      })
      if (!res.ok) throw Error('retry')
      const r = await res.json()
      if (this.stopped) return
      if (r.stale || r.rev < this.rev) {
        if (op === 'start' || op === 'reset' || op === 'rematch') this.next = op
        if (++this.misses > 12) {
          if (op === 'start' || op === 'rematch') {
            this.next = null
            this.misses = 0
            this.events.refresh()
            return
          }
          throw Error('stale')
        }
        return
      }
      this.misses = 0
      if (r.error) {
        if (this.slot !== null && op === 'sync' && this.fails < 3) throw Error('retry')
        if (op === 'start') {
          this.events.refresh()
          return
        }
        this.error = r.error
        this.stopped = true
        this.socket?.close()
        clearInterval(this.broadcast)
        this.events.error()
        return
      }
      this.rev = r.rev || 0
      const rt = Date.now() - t
      if (rt < this.latency) {
        this.offset = r.now - t - rt / 2
        this.latency = rt
      }
      if (this.slot === null) {
        this.slot = r.slot
        this.listen()
        this.broadcast = setInterval(() => {
          if (this.epoch && this.live && this.socket.readyState === 1 && this.socket.bufferedAmount < 16384)
            this.socket.send(JSON.stringify({ epoch: this.epoch, ...this.shareState() }))
        }, 50)
      }
      const stamp = () =>
        this.members.map((p) => [p.seat, p.vote, p.color, p.director,p.model].join()).join() +
        '-' +
        this.fill +
        '-' +
        this.course +
        '-' +
        this.game
      const old = stamp()
      this.log = r.log || []
      this.course = r.course
      if (this.slot !== 0) this.fill = r.fill
      if (this.slot !== 0 || r.epoch || this.club) this.game = r.game || 0
      if (this.game !== 3) this.director = false
      this.members = r.members
      const refresh = this.retrying || old !== stamp()
      if (this.retrying) this.events.connection?.('back')
      this.retrying = false
      this.fails = 0
      if (this.epoch !== r.epoch) {
        this.epoch = r.epoch
        this.party = null
        this.partyPad = null
        this.recent.clear()
        if (!r.epoch) {
          this.cars = []
          this.events.lobby()
          return
        }
        this.buildGrid(r)
        this.events.race(this.cars)
      }
      if (r.epoch) {
        r.members.forEach((p) => this.receive(p))
        for (const k of r.bots || [])
          this.receive({ ...k, bot: true, seen: r.members.find((p) => p.slot === 0)?.seen || r.now })
        this.events.score()
      } else if (refresh) this.events.refresh()
    } catch {
      if (this.stopped) return
      this.fails = (this.fails || 0) + 1
      if (!this.retrying) this.events.connection?.('retry')
      this.retrying = true
      if (this.fails >= 5) {
        this.error = 'Could not reach the room. Check your connection and rejoin.'
        this.close()
        this.events.error()
        return
      }
      if (this.slot === null || op === 'reset' || op === 'start' || op === 'rematch') this.next = op
      this.events.refresh()
    } finally {
      this.busy = false
      if (!this.stopped) {
        const fast =
          this.live &&
          (!this.party || this.party.primary || Date.now() - (this.recent.get(0) || 0) < 1000) &&
          this.cars
            .slice(1)
            .filter((c) => !c.bot)
            .every((p) => Date.now() - (this.recent.get(p.slot) || 0) < 1000)
        const delay =
          this.misses > 0
            ? 250
            : this.next
              ? 0
              : this.retrying
                ? 1350
                : !this.epoch
                  ? 850
                  : fast
                    ? 950
                    : this.party
                      ? 78
                      : 125
        this.timer = setTimeout(() => this.pump(), delay)
      }
    }
  }
}
