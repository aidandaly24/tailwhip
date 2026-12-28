import { recipes } from './fusion.js'
import { crush, deflect, dodge } from './items.js'
import { crew } from './career.js'
import { passTracker } from './passes.js'
import { L, order } from './sim.js'

// Fixed memory, no video encoding on the race thread. Keep the last four
// seconds at 20 Hz and interpolate the actual chassis motion at display rate.
const hz = 20,
  cap = 81
const keys = [
  'd',
  'x',
  'yaw',
  'v',
  'air',
  'hop',
  'steer',
  'boost',
  'drift',
  'trick',
  'giant',
  'reactionTime',
  'stun',
  'shield',
  'heading',
  'gestureTime',
  'parry',
  'exitPerfect',
  'reaction',
  'mark',
  'iced',
  'slide',
  'tier',
  'driftDir',
  'shot',
  'shotX',
  'shotD',
  'wave',
  'flash',
  'signatureTime',
  'signatureID',
  'guard',
  'trail',
  'braking',
  'confirm',
  'settle',
  'hopDir',
  'hit',
  'shotId',
  'castTime',
  'clash',
  'clashD',
  'clashX',
  'effect',
  'rail',
  'mask',
  'tether',
  'comet',
  'blink',
  'chain',
  'hopTime',
  'landed',
  'rise',
  'draft',
  'offline',
  'done',
  'shotVX',
  'shotV',
  'gesture',
  'exitWindow',
  'exitTier',
  'driftExit',
  'passAt',
  'passSide',
  'passStart',
  'passBy',
  'whip',
  'whipDir',
  'whiff',
  'paint',
  'surfCharge',
  'surfFlash',
  'fireTime',
  'fusionID',
  'fusionTime',
  'glacier',
  'iceD',
  'iceX',
  'vortex',
  'stampede',
  'gateD',
  'gateX',
  'switchType',
  'switchTime',
  'openTime',
  'heliPull',
  'emote',
  'emoteTime',
  'lookSide',
]
const smooth = keys.indexOf('reaction'),
  countdowns = keys.indexOf('gestureTime')
const roll = keys.indexOf('trick')
// Keep a short rolling history and the best play in each category. The
// backing arrays are reused when a better moment replaces an earlier one.
export function finishReel(cars) {
  const stride = cars.length * keys.length
  const data = new Float32Array(cap * stride),
    times = new Float64Array(cap)
  const saved = {},
    pending = {}
  let size = 0,
    write = 0,
    last = -1,
    finished = false
  let overtake = 0,
    impact = false,
    previousSpeed = 0
  let whips = 0,
    fusions = 0,
    surfs = 0,
    saves = 0
  let slides = 0,
    clean = 0,
    tricks = 0,
    hits = 0,
    reaction = 0,
    clash = 0,
    parries = 0
  const me = cars[0]
  const passes = passTracker(cars)
  function save(category, info, span) {
    if (size < 10) return
    const dest = saved[category] || { data: new Float32Array(data.length), times: new Float64Array(cap) }
    const start = (write + cap - size) % cap
    const count = Math.min(size, cap - start)
    dest.data.set(data.subarray(start * stride, (start + count) * stride))
    dest.times.set(times.subarray(start, start + count))
    if (count < size) {
      dest.data.set(data.subarray(0, (size - count) * stride), count * stride)
      dest.times.set(times.subarray(0, size - count), count)
    }
    Object.assign(dest, info, { category, size, end: last, start: Math.max(last - span, dest.times[0]) })
    saved[category] = dest
  }
  function nominate(category, title, score, focus = 0) {
    if (last < 1.15 || score <= (pending[category] || saved[category])?.score) return
    pending[category] = { title, score, focus, stamp: last }
  }
  function captureMoments() {
    const s = me.stats
    const crash = !!(me.stun || me.rail || (me.hit > 0.12 && !me.landed))
    if (crash && !impact && previousSpeed > 13)
      nominate(
        'crash',
        'Crash reel',
        Math.round(10 * (previousSpeed + Math.max(0, previousSpeed - me.v) * 2 + (me.stun ? 10 : 0))),
      )
    previousSpeed = me.v
    impact = crash
    if (me.passAt > 0 && me.passStart === last) {
      if (me.rival === me.passBy) nominate('battle', 'Rival pass', 7)
      else nominate('battle', 'Overtake', 2)
    }
    if (me.rivalPass > overtake) {
      overtake = me.rivalPass
      nominate('battle', 'Head to head', 22)
    }
    if (s.clean > clean) {
      if (me.chain > 1) nominate('skill', 'Switchback ×' + me.chain, 12 + me.chain)
      else nominate('skill', 'Clean exit', 8 + me.v / 50)
    } else if (s.slides > slides) nominate('skill', 'Drift boost', 2 + me.v / 50)
    if (s.tricks > tricks) nominate('skill', 'Trick landing', 6 + me.v / 50)
    if (me.reaction !== reaction) {
      if (me.reaction === dodge) nominate('battle', 'Last-second dodge', 11)
      if (me.reaction === deflect) nominate('battle', 'Blocked!', 5)
      if (me.reaction === crush) nominate('battle', 'Flattened!', 8)
    }
    if (me.clash && !clash) nominate('battle', 'Interception', 10)
    if (s.parries > parries) nominate('battle', 'Perfect block', 15)
    if (s.hits > hits) {
      const victim = cars[me.lastVictim]
      const target = victim && Math.abs(victim.d - me.d) < 12
      const n = s.hits - hits
      if (victim?.reaction === crush) nominate('battle', 'Giant smash', 16)
      else if (n > 1) nominate('battle', n === 2 ? 'Double hit' : n === 3 ? 'Triple hit' : n + ' hits', 9 + n)
      else if (target && victim.character === me.rival) nominate('battle', 'Rival hit', 9)
      else if (target) nominate('battle', 'Direct hit', 4)
      else if (victim) nominate('battle', 'Long shot', 3, me.lastVictim)
    }
    if (s.whips > whips) nominate('skill', 'Tailwhip' + (me.chain > 1 ? ' ×' + me.chain : ''), 18 + me.chain)
    if (s.surfs > surfs) nominate('skill', 'Line boost', 11)
    if (s.saves > saves) nominate('battle', me.whip ? 'Whip save' : 'Return to sender', 21)
    if (s.fusions > fusions) nominate('battle', recipes[me.fusionID - 1]?.[2] || 'Fusion', 13)
    whips = s.whips
    fusions = s.fusions
    surfs = s.surfs
    saves = s.saves
    slides = s.slides
    clean = s.clean
    tricks = s.tricks
    hits = s.hits
    parries = s.parries
    reaction = me.reaction
    clash = me.clash
    for (const category of ['battle', 'skill', 'crash']) {
      const moment = pending[category]
      if (moment && (last >= moment.stamp + 1.12 || me.done)) {
        save(category, moment, 2.86)
        pending[category] = null
      }
    }
  }
  function record(t) {
    if (t < last + 1 / hz - 0.000001) {
      if (finished || (!me.done && (saved.finish || !cars.some((c) => c.done)))) return
    }
    last = t
    passes(t) // Keep animating the field for online spectators after our finish.
    if (finished) return
    times[write] = t
    let off = write * stride
    for (const c of cars) for (const key of keys) data[off++] = c[key] || 0
    write = (write + 1) % cap
    size = Math.min(cap, size + 1)
    captureMoments()
    if (!saved.finish && cars.some((c) => c.done)) {
      const [leader, runner] = cars.filter((c) => !c.offline).sort(order)
      if (leader?.done) {
        const gap = runner?.done ? runner.done - leader.done : null
        const atStripe =
          runner &&
          Math.abs(leader.d - runner.d) < 16 &&
          (gap != null ? gap < 0.55 : (3 * L - runner.d) / Math.max(1, runner.v) < 0.55)
        const photo = !!atStripe
        save(
          'finish',
          {
            title: photo ? 'Photo finish' : 'Final stretch',
            focus: cars.indexOf(leader),
            photo,
            gap,
            stamp: t,
          },
          2.45,
        )
      }
    }
    if (me.done) {
      finished = true
      if (saved.finish && saved.finish.focus !== 0) {
        save('personal', { title: 'Your finish', focus: 0, stamp: t }, 2.45)
      }
    }
  }
  function highlights() {
    const primary = saved.finish?.photo || !saved.personal ? saved.finish : saved.personal
    const extra = primary === saved.finish ? saved.personal : null
    return [primary, saved.skill, saved.battle, extra, saved.crash]
      .filter(Boolean)
      .map(({ category, title, stamp, photo }) => ({ category, title, stamp, photo: !!photo }))
  }
  function clip(category) {
    const shot = saved[category || highlights()[0]?.category]
    if (!shot) return
    // A separate copy for every playback keeps animation state, seeking and
    // later network updates out of the original race and other clips.
    const copy = cars.map((c) => ({
      ...c,
      stats: { ...c.stats },
      line: [],
      lineClock: 0,
      strikes: c.strikes?.slice(),
      times: [...c.times],
    }))
    const { size, start, end, data, times, focus, title } = shot
    const finish = shot.category === 'finish' || shot.category === 'personal'
    const duration = finish ? 3.5 : 4.25
    // Place the lens on the open side of the road for the whole clip.
    // A scrub across the center line must not flip the shot.
    let lateral = 0
    for (let i = 0; i < size; i++) {
      if (times[i] >= start) lateral += data[i * stride + focus * keys.length + keys.indexOf('x')]
    }
    const phaseFor = (u) => (finish ? 1 - (1 - u) ** 1.68 : u + 0.089 * Math.sin(2 * Math.PI * u))
    const fire = keys.indexOf('fireTime'),
      paint = keys.indexOf('paint'),
      air = keys.indexOf('air'),
      stun = keys.indexOf('stun')
    return {
      phase: phaseFor,
      score: shot.score,
      side: lateral > 0 ? -1 : 1,
      photo: !!shot.photo,
      gap: shot.gap,
      focus,
      title,
      category: shot.category,
      stamp: shot.stamp,
      cars: copy,
      progress: 0,
      time: start,
      duration,
      elapsed: 0,
      paused: false,
      angle: 0,
      changed: true,
      seek(fraction) {
        const u = (this.progress = Math.max(0, Math.min(1, fraction)))
        this.elapsed = u * duration
        // Slow through the contact or apex, then follow the recovery.
        const phase = phaseFor(u)
        this.time = start + (end - start) * phase
        let i = size - 1
        while (i > 0 && times[i] > this.time) i--
        const b = Math.min(i + 1, size - 1)
        const blend =
          times[b] === times[i] ? 0 : Math.min(1, Math.max(0, (this.time - times[i]) / (times[b] - times[i])))
        let a0 = i * stride,
          b0 = b * stride
        for (const car of copy) {
          // A seek (including backwards) rebuilds the visible trace from
          // saved points, never from the live race's final state.
          car.line.length = 0
          car.lineClock = this.time
          for (let j = Math.max(0, i - 53); j <= i; j++) {
            const base = j * stride + car.i * keys.length
            const hot = data[base + fire] > 0
            if (
              (!hot && !data[base + paint]) ||
              data[base + air] > 0.45 ||
              data[base + stun] ||
              data[base + 3] < 6
            )
              continue
            car.line.push({ d: data[base], x: data[base + 1], t: times[j], hot })
          }
          for (let k = 0; k < keys.length; k++) {
            const a = data[a0++],
              next = data[b0++]
            // One full revolution and zero have the same orientation.
            // Land upright instead of playing a whole turn in reverse.
            if (k === roll && a > 0 && next === 0 && blend < 1) {
              car.trick = a + (1 - a) * blend
              continue
            }
            // Preserve instantaneous starts when a countdown jumps up.
            const starts = k >= countdowns && next > a
            car[keys[k]] =
              k < smooth && !starts && Math.abs(next - a) < (k === 0 ? 10 : 6)
                ? a + (next - a) * blend
                : blend < 0.5
                  ? a
                  : next
          }
        }
      },
      sample(dt) {
        if (this.paused) return true
        const elapsed = this.elapsed + dt
        this.seek(elapsed / duration)
        this.elapsed = elapsed
        return elapsed < duration + (finish ? 0.65 : 0.25)
      },
    }
  }
  return { record, clip, highlights }
}
export function honors(cars) {
  const finished = cars.filter((c) => !c.offline).sort(order)
  if (finished.length < 2) return []
  const win = (label, score, suffix = '') => {
    const top = finished.slice().sort((a, b) => score(b) - score(a))[0]
    const points = score(top)
    if (!points) return null
    return {
      label,
      name: top.bot || !top.name ? crew[top.character].name : top.name,
      points: points + suffix,
    }
  }
  return [
    win('Drift king', (c) => c.stats.clean || 0, ' clean') ||
      win('Drift king', (c) => c.stats.slides, ' boosts'),
    win('Comeback', (c) => Math.max(0, (c.worst || 0) - finished.indexOf(c) - 1), ' gained'),
    win('Wrecking crew', (c) => c.stats.hits, ' hits'),
  ].filter(Boolean)
}
export function updatePlaces(cars, t) {
  if (t < 2) return
  for (const c of cars) {
    if (c.done || c.offline) continue
    let place = 1
    for (const o of cars) if (o !== c && !o.offline && (o.done || o.d > c.d)) place++
    c.worst = Math.max(c.worst || 1, place)
  }
}
