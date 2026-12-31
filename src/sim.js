import { board, runSwitch } from './switches.js'
import { snap, trace, surf } from './lines.js'
import { difficulty } from './difficulty.js'
import { sectorStep, sectorLine } from './dynamics.js'
import { tactics } from './rivals.js'
import { gridLane } from './start.js'
import { pickup, powerTick, strike, crush, scoreHit, gestureDuration } from './items.js'
import {
  road,
  L,
  bend,
  gates,
  pads,
  ramps,
  hazards,
  hazardAt,
  jumpWidth,
  limits,
  wetness,
  courseId,
} from './courses.js'
export { road, L, bend, gates, pads }
export const laps = 3
export const palette = [
  '#ff3b08',
  '#00b9ff',
  '#ffca08',
  '#9c46ff',
  '#42e98c',
  '#fbf8ef',
  '#fa2463',
  '#142132',
  '#4955e6',
  '#ff8826',
  '#ff7067',
  '#2870e2', '#16afa8', '#3165e9', '#b494fa', '#b34c32', '#191929',
]
export const clamp = (a, b, c) => Math.max(b, Math.min(a, c))
export const mod = (n, d) => ((n % d) + d) % d
export const ease = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt))
export const handling = [
  [3, 3, 3, 3],
  [4, 2, 2, 4],
  [2, 5, 4, 1],
  [4, 2, 3, 4],
  [2, 4, 5, 2],
  [3, 5, 2, 2],
  [2, 4, 4, 3],
  [4, 2, 3, 5],
  [3, 3, 5, 2],
  [5, 1, 2, 5],
  [3, 4, 4, 2],
  [4, 3, 2, 4], [4,2,3,5], [4,3,4,2], [3,4,5,1], [5,2,1,5], [4,4,3,2],
].map(([speed, accel, grip, weight]) => ({ speed, accel, grip, weight }))
const spec = (c) => handling[c.character] || handling[0]
const weight = (c) => (c.giant ? 4 : 0.67 + spec(c).weight * 0.11)
const silent = () => {}
export function driver(i, color = i, grid = i) {
  return {
    i,
    color,
    character: color,
    local: true,
    d: -4 - 3.65 * grid,
    x: gridLane(grid),
    v: 0,
    revAt: 0,
    rev: 0,
    startGrade: 0,
    launched: false,
    driftExit: 0,
    exitPerfect: 0,
    exitWindow: 0,
    exitSpan: 0,
    exitTier: 0,
    chain: 0,
    chainTime: 0,
    linkDir: 0,
    exitDir: 0,
    yawRate: 0,
    apex: 0,
    cornerIntent: 0,
    cornerWork: 0,
    straightTime: 0,
    driftAge: 0,
    exitOpen: false,
    rival: null,
    matchPlan: null,
    lastVictim: -1,
    hitCount: 0,
    strikes: new Uint16Array(8),
    duel: null,
    duelUntil: 0,
    moveLine: 0,
    moveUntil: 0,
    nextMove: 0,
    fireBy: 0,
    aimingItem: null,
    reserveLoot: 0,
    trail: 0,
    signatureID: 0,
    signatureTime: 0,
    clash: 0,
    clashD: 0,
    clashX: 0,
    clashVictim: 0,
    clashShot: 0,
    shotId: 0,
    confirm: 0,
    shotTarget: 0,
    reserve: null,
    pendingReserve: null,
    lockSlot: -1,
    steer: 0,
    heading: 0,
    yaw: 0,
    slide: 0,
    drift: 0,
    tier: 0,
    heldDrift: false,
    boost: 0,
    driftDir: 0,
    air: 0,
    rise: 0,
    hop: 0,
    hopTime: 0,
    hopPush: 0,
    hopDir: 0,
    flight: 0,
    trick: 0,
    trickLength: 0,
    landed: 0,
    draft: 0,
    sling: 0,
    blocked: false,
    rail: 0,
    railAge: 0,
    railAssist: 0,
    railRecovered: false,
    wallLoad: 0,
    item: null,
    roll: 0,
    pending: null,
    lastItem: null,
    wait: 0,
    heldUse: false,
    shield: 0,
    parryWindow: 0,
    parry: 0,
    heldSwap: false,
    comet: 0,
    stun: 0,
    immune: 0,
    wave: 0,
    flash: 0,
    effect: 0,
    mask: 0,
    castTime: 0,
    gesture: 0,
    gestureTime: 0,
    shot: 0,
    shotD: 0,
    shotX: 0,
    giant: 0,
    warp: 0,
    tether: 0,
    blink: 0,
    iced: 0,
    guard: 0,
    loot: 0,
    reaction: 0,
    reactionTime: 0,
    mark: 0,
    crownCooldown: 0,
    markSource: 0,
    chaseMisses: 0,
    attackSeq: 0,
    incoming: 0,
    pull: 0,
    whip: 0,
    whipDir: 0,
    counterAge: 0,
    paint: 0,
    surfCharge: 0,
    stats: {
      switches: 0,
      whips: 0,
      taps: 0,
      surfs: 0,
      fusions: 0,
      saves: 0,
      uses: 0,
      slides: 0,
      pads: 0,
      pickups: 0,
      tricks: 0,
      drafts: 0,
      hits: 0,
      parries: 0,
      shortcuts: 0,
      perfect: 0,
      clean: 0,
      chains: 0,
    },
    cool: 0,
    lap: 0,
    lastLap: 0,
    times: [],
    done: 0,
    hit: 0,
    pad: false,
    elapsed: 0,
    branch: false,
    slideCool: 0,
  }
}
export function order(a, b) {
  return a.done && b.done ? a.done - b.done : a.done ? -1 : b.done ? 1 : b.d - a.d
}

// Look through the next apex. Feed the same steering and throttle inputs as a human;
// bots get no extra speed cap or hidden teleport when they are behind.
export function cpu(c, leader, level = 1, cars = []) {
  // Pace against nearby race progress using equal rules for every seat.
  let progress = 0,
    active = 0
  for (const o of cars)
    if (!o.done && !o.offline) {
      progress += o.d
      active++
    }
  const gap = clamp(((active ? progress / active : leader) - c.d) / 62, -1, 1)
  const preview = bend(c.d + c.v * 0.29, 16),
    corner = bend(c.d + c.v * 0.65, 24)
  const tier = difficulty(level)
  const tacticsNow = tactics(c, cars, level, preview, corner)
  const { style, mistake, evade, use, rear, drift, swap } = tacticsNow
  let line = tacticsNow.line
  const hazard = hazards.find((h) => mod(h.d - c.d, L) < 38)
  if (hazard && Math.abs(line) < 7) {
    const p = hazardAt(hazard, c.elapsed + mod(hazard.d - c.d, L) / Math.max(c.v, 9))
    if (p.active && Math.abs(p.x - line) < p.w * 0.5 + 1.2) line = p.x > 0 ? -3.05 : 3.05
  }
  // The racing line and braking point vary by character, never by grid slot.
  const aggression = style.attack - 0.65
  const setup = spec(c)
  const turnIn = Math.min(1, Math.abs(corner) * 48)
  const pace = (setup.speed - 3) * (1 - turnIn) + (setup.grip - 3) * turnIn
  const desired =
    (tier.pace + pace * 0.14) * (1 - Math.min(0.32, Math.abs(corner) * (5.23 - aggression * 0.36))) +
    gap * 1.97 -
    mistake * (4.5 - tier.skill)
  // Spend a boost on a straight. The regular braking point takes over as
  // the bend tightens, even for a driver who likes braking late.
  const runout = c.boost
    ? (0.51 + tier.skill * 2.3 + style.jump * 1.2 + style.block * 1.47) *
      Math.max(0, 1 - 25 * Math.abs(corner))
    : 0
  line = sectorLine(c, line)
  const turn = clamp((line - c.x) * 0.237 - c.heading * 1.25 - c.slide * 0.019 + preview * c.v * 0.59, -1, 1)
  return {
    ai: true,
    evade,
    gas: c.v < desired || !!c.rail,
    brake: c.v > desired + 3.83 + aggression * 0.62 + runout,
    steer: c.rail ? -c.rail : evade ? (c.x > 0 ? -1 : 1) : turn,
    use,
    rear,
    swap,
    drift: evade || drift,
    snap:
      difficulty(level).skill >= 1.5 &&
      Math.abs(c.x) < 4 &&
      (difficulty(level).skill > 2 || Math.abs(turn) < 0.43),
    fuse: difficulty(level).skill >= 1 && use && !rear,
    trick:
      c.flight > 0.21 - 0.11 * style.jump && (style.jump > 0.7 || level > 0 || (c.lap + courseId) % 2 === 0),
  }
}

const jumpGravity = () => (courseId === 4 ? 10.9 : 21.5)

// Use the same time to touchdown for the coach, the HUD and the input check.
export function trickWindow(c) {
  if (!c.air || c.trick || c.stun) return 0
  const gravity = jumpGravity()
  const remaining = (c.rise + Math.sqrt(c.rise * c.rise + 2 * gravity * c.air)) / gravity
  return remaining > 0.24 ? remaining : 0
}

function aerial(c, keys, dt, notify) {
  if (!c.air) return
  c.flight += dt
  const gravity = jumpGravity()
  const remaining = trickWindow(c)
  if (remaining && (keys.trick || (keys.drift && !c.heldDrift))) {
    c.trick = 0.001
    c.trickLength = Math.min(remaining, 0.69)
  }
  if (c.trick) c.trick = Math.min(1, c.trick + dt / c.trickLength)
  c.air = Math.max(0, c.air + dt * (c.rise - 0.5 * gravity * dt))
  c.rise -= gravity * dt
  if (!c.air) {
    if (c.trick && !c.stun) {
      c.stats.tricks++
      c.boost = Math.max(c.boost, 1.24)
      notify('Trick landing!')
    }
    c.settle = 0
    c.landed = 0.24
    c.hit = Math.max(c.hit, 0.089)
    c.flight = c.rise = c.trick = 0
  }
}
export const driftBands = [0.38, 0.89, 1.48]
const smooth = (t) => t * t * (3 - 2 * t)
function drifting(c, keys, dt, notify, cars) {
  if (keys.drift) c.counterAge = -c.driftDir * keys.steer >= 0.64 ? c.counterAge + dt : 0
  if (c.chain && (!c.chainTime || c.stun || c.comet || c.rail || c.wallLoad || c.hit || c.iced))
    c.chainTime = c.chain = 0
  const pressed = keys.drift && !c.heldDrift
  c.heldDrift = !!keys.drift
  if (pressed && !c.slideCool && c.v > 9 && !c.air && !c.stun && !c.comet) {
    c.hopTime = 0.24
    c.slideCool = 0.48
  }
  // Allow the two buttons to arrive a few frames apart. The impulse fires
  // once at takeoff, carrying existing sideways momentum through the air.
  if (c.hopTime > 0.156 && !c.hopDir && Math.abs(keys.steer) >= 0.72 && (!keys.ai || keys.evade)) {
    c.hopDir = Math.sign(keys.steer)
    // Load the tires for a few frames, then apply the lateral push over
    // 75 ms. The integral is independent of refresh rate.
    c.hopPush = (c.hopDir * (4.48 + 0.066 * c.v)) / Math.sqrt(weight(c))
    c.hopTime = 0.36 - (0.24 - c.hopTime)
    c.slideCool = 0.69
  }
  if (c.hopTime) {
    const previous = c.hopTime
    c.hopTime = Math.max(0, previous - dt)
    if (c.hopDir && c.hopPush) {
      const t = clamp((0.36 - previous) / 0.075, 0, 1)
      const part = Math.min(1, dt / Math.max(0.0001, 0.075 * (1 - t)))
      c.slide += c.hopPush * part
      c.hopPush *= 1 - part
    }
    // Both hop types share the takeoff curve during the input grace period.
    const elapsed = (c.hopDir ? 0.36 : 0.24) - c.hopTime
    const peak = c.hopDir ? 0.256 : 0.149
    const arc = c.hopDir ? 0.326 : 0.206
    const t = clamp((elapsed - 0.034) / arc, 0, 1)
    c.hop = c.hopTime ? 4 * peak * t * (1 - t) : 0
    if (!c.hopTime) {
      c.hopPush = c.hopDir = 0
      c.settle = 0.18
      c.landed = 0.18
    }
  }
  // A quick re-press in an S can arrive while the steering filter
  // is still returning to center. Commit the new input, not the old arc.
  const switching = !keys.ai && c.driftExit && keys.steer * c.exitDir < -0.15
  const engaged = Math.abs(c.steer) > (keys.touch && !keys.ai ? 0.095 : 0.12)
  const drifting =
    !!keys.drift &&
    !c.stun &&
    !c.comet &&
    !c.rail &&
    !c.hit &&
    !c.air &&
    c.v > 10 &&
    (engaged || !!switching || !!c.drift)
  if (drifting) {
    if (!c.driftDir || !c.drift) {
      c.driftDir = Math.sign(switching ? keys.steer : c.steer)
      c.apex = c.cornerIntent = c.cornerWork = c.driftAge = c.straightTime = c.exitWindow = 0
      c.exitOpen = false
    }
    c.driftAge += dt
    // Steering at entry commits a direction. Countersteer can widen the arc,
    // but neutral on a straight must never bank a high-level boost.
    const arc = c.driftDir * bend(c.d, 16)
    const future = c.driftDir * bend(c.d + c.v * 0.27, 16)
    const work = clamp((arc - 0.0036) * 117, 0, 1)
    const effort = clamp((Math.abs(c.steer) - 0.065) * 5.95, 0, 1)
    const speed = clamp((c.v - 10) / 15, 0.34, 1)
    const onLine = clamp(1 - Math.max(0, Math.abs(c.x) - 4.75) * 0.22, 0.62, 1)
    c.apex = Math.max(c.apex, arc)
    c.cornerIntent = Math.min(1, c.cornerIntent + dt * effort * 3.4)
    c.cornerWork += dt * work * (0.44 * c.cornerIntent + 0.56 * effort)
    c.straightTime = work > 0.1 || effort > 0.15 ? 0 : c.straightTime + dt
    // A deliberately held lateral slide can earn blue. Higher tiers require
    // genuine curved distance, at speed, in the chosen direction.
    const charge =
      (0.93 * effort + work * (0.45 * c.cornerIntent + 0.045 * effort)) * (0.72 + 0.28 * speed) * onLine
    const limit = driftBands[0] + 0.08 + 1.85 * c.cornerWork
    c.drift = Math.min(3, limit, c.drift + dt * charge * (c.character === 8 ? 1.16 : 1))
    if (c.straightTime > 0.36) c.drift = Math.max(0.001, c.drift - 0.42 * dt)
    c.tier = c.drift >= driftBands[2] ? 3 : c.drift >= driftBands[1] ? 2 : c.drift >= driftBands[0] ? 1 : 0
    // Open one short release window as the corner unwinds past its apex.
    if (
      !c.exitOpen &&
      c.tier &&
      c.cornerWork > 0.23 &&
      c.apex > 0.009 &&
      future < c.apex * 0.59 &&
      future < arc
    ) {
      c.exitOpen = true
      c.exitSpan = c.exitWindow = keys.driftAssist ? 0.49 : 0.36
    }
    c.driftExit = 0
  } else if (c.drift || c.driftDir) {
    const released = c.tier && !c.hit && !c.rail && !c.stun && !c.air && !keys.drift
    const clean = released && c.exitWindow > 0 && !c.iced && !c.wallLoad
    if (!clean) c.chainTime = c.chain = 0
    if (released) {
      if (!keys.ai) {
        c.driftExit = 0.24
        c.exitTier = c.tier
        c.exitDir = c.driftDir
      }
      if (clean) {
        c.exitPerfect = 0.55
        c.stats.clean++
        // Require two real apexes, an opposite direction and uninterrupted
        // control. A chain only extends boost duration, never the speed cap.
        if (!keys.ai) {
          c.chain = c.chainTime && c.linkDir === -c.driftDir ? c.chain + 1 : 1
          c.linkDir = c.driftDir
          c.chainTime = 2.65
          if (c.chain > 1) c.stats.chains++
        }
        c.v = Math.min(49, c.v + 2.7)
      }
      const linked = clean && c.chain > 1
      const bonus = linked ? Math.min(0.72, 0.37 + (c.chain - 1) * 0.21) : clean ? 0.37 : 0
      c.boost = Math.max(c.boost, [0, 0.66, 1.24, 2.18][c.tier] + bonus)
      c.stats.slides++
      if (c.tier === 3) {
        c.stats.perfect++
        if (!c.gestureTime) {
          c.gesture = 0
          c.gestureTime = gestureDuration
        }
      }
      const move = snap(c, keys, clean, cars)
      notify(
        move ||
          (linked
            ? `Switchback ×${c.chain}!`
            : clean
              ? 'Clean exit!'
              : ['', 'Drift boost', 'Super drift', 'Perfect drift!'][c.tier]),
      )
    }
    c.counterAge = c.exitWindow = c.driftAge = c.drift = c.tier = c.driftDir = 0
  }
  return drifting
}
function slipstream(c, cars, dt, notify) {
  if (c.sling || c.stun || c.v < 15 || c.air) {
    c.draft = 0
    return
  }
  const aligned = cars.some(
    (o) =>
      o !== c &&
      !o.done &&
      !o.offline &&
      o.v > 15 &&
      o.d > c.d + 1.6 &&
      o.d - c.d < 16 &&
      Math.abs(o.x - c.x) < 1.34,
  )
  c.draft = clamp(c.draft + dt * (aligned ? 1.12 : -2.6), 0, 1)
  if (c.draft >= 1) {
    c.stats.drafts++
    c.draft = 0
    c.sling = 2.45
    c.boost = Math.max(c.boost, 1.12)
    notify('Slipstream!')
  }
}
function barrier(c, steer, dt, notify) {
  const [lo, hi] = limits(c.d, c.openTime)
  const side = c.x <= lo ? -1 : c.x >= hi ? 1 : 0
  const protectedCar = c.shield || c.giant
  if (c.rail) {
    // Countersteering always wins. Bound the stop even with a neutral or
    // stuck thumb. Use simulation time so ranked replays take the same line.
    c.railAge += dt
    const clear = c.x > lo + 0.6 && c.x < hi - 0.6
    const manual = steer * c.rail < -0.085 || protectedCar || clear
    if (manual || (!c.railRecovered && c.railAge >= 0.75)) {
      if (!manual) {
        c.railRecovered = true
        c.railAssist = -c.rail * 0.5
      }
      c.slide = -c.rail * 3.3
      c.heading = -c.rail * 0.24
      c.steer = manual ? steer : 0
      c.wallLoad = c.railAge = c.rail = 0
      c.blocked = false
      c.x = clamp(c.x, lo + 0.06, hi - 0.06)
    } else {
      c.v = 0
      c.slide = 0
      c.x = clamp(c.x, lo, hi)
      return
    }
    return
  }
  if (side) {
    const penetration = side > 0 ? c.x - hi : lo - c.x
    c.x = side > 0 ? hi - 0.001 : lo + 0.001
    // A grazing tire should scrub a little speed, while a sideways impact
    // should drop the boost and kick the kart away from the barrier.
    const normal = Math.max(
      0,
      (penetration - 0.08) * 26,
      c.slide * side,
      Math.sin(c.heading) * c.v * side * 0.75,
    )
    const severity = clamp(normal / Math.max(7, c.v * 0.35), 0, 1)
    if (!protectedCar && c.v > 4 && !c.cool) {
      c.wallLoad += 0.54 + 0.16 * severity
      c.v *= 0.947 - 0.42 * severity ** 1.35
      if (severity > 0.24) {
        c.exitWindow = c.boost = c.drift = c.driftDir = c.tier = 0
        c.hit = 0.09 + 0.16 * severity
        notify('Barrier')
      }
      c.cool = 0.4
    }
    // Repeated contact costs speed even if the driver uses the automatic release.
    if (!protectedCar && steer * side >= -0.085) c.wallLoad += dt * 5
    if (!protectedCar && c.wallLoad > 1 && steer * side >= -0.085) {
      c.rail = side
      c.railAge = c.railAssist = 0
      c.blocked = true
      c.v = c.slide = 0
      c.heading = side * 0.36
    } else {
      c.slide = -side * (protectedCar ? 3.3 : 1.15 + 1.55 * severity)
      c.heading = -side * (0.039 + 0.043 * severity)
    }
  } else if (c.wallLoad) {
    const wall = c.x < lo + 0.85 ? -1 : c.x > hi - 0.85 ? 1 : 0
    if (!wall || steer * wall < -0.085 || protectedCar) c.wallLoad = 0
    else c.wallLoad = Math.max(0, c.wallLoad + dt * (steer * wall * 1.15 - 0.055))
  }
}
// Each hard grid owns a fresh bank of pickup times. A failed pickup never
// consumes the box, and taking one side cannot consume its neighbour.
export function sharedPickups(cars,level){
  const times = [2,3,4].includes(level) ? new Float64Array(gates.length) : null
  for(const c of cars)c.pickupsAt=times
}
function events(c, last, elapsed, notify, cars) {
  const distance = c.d - last
  if (distance <= 0) return
  runSwitch(c, last, notify)
  sectorStep(c, last, elapsed, notify, strike)
  if (!c.trial && !c.roll && !c.reserve) {
    let target=-1, nearest=1.57
    for(let i=0;i<gates.length;i++){
      const g=gates[i], offset=Math.abs(g.x-c.x)
      if(offset>=nearest || mod(g.d-last,L)>=distance || c.pickupsAt?.[i]>elapsed)continue
      target=i;nearest=offset
    }
    if(target>=0 && pickup(c,cars,gates[target]) && c.pickupsAt)c.pickupsAt[target]=elapsed+2
  }
  for (const p of pads)
    if (mod(p.d - last, L) < distance && Math.abs(p.x - c.x) < 1.95 && c.air < 0.8) {
      c.boost = Math.max(c.boost, 1.3)
      c.stats.pads++
      notify('Boost strip')
    }
  for (const r of ramps)
    if (mod(r.d - last, L) < distance && Math.abs(r.x - c.x) <= r.w * 0.5) {
      c.air = 0.6
      c.rise = Math.min(8.6, 2 + c.v * 0.174)
      c.hopPush = c.hopDir = c.hop = c.hopTime = c.trick = c.flight = 0
    }
  if (c.air < 0.86 && !c.shield && !c.giant)
    for (const h of hazards) {
      if (mod(h.d - last, L) >= distance) continue
      const p = hazardAt(h, elapsed)
      if (p.active && Math.abs(c.x - p.x) < p.w * 0.5 + 0.5) {
        if (strike(c, 8))
          c.notice = {
            avalanche: 'Avalanche!',
            bridge: 'Bridge lifting!',
            wave: 'Wipeout!',
            log: 'Timber!',
            plasma: 'Plasma!',
            lava: 'Lava!',
            drum: 'Rolling drum!',
            press: 'Crushed!',
            jelly: 'Stung!',
            tumbleweed: 'Tumbleweed!',
            ice: 'Ice spike!',
            balloon: 'Balloon strike!',
          }[h.kind]
      }
    }
}
export function advance(c, keys, dt, elapsed, notify = silent, cars = [c]) {
  if (c.done || c.local === false) return
  const last = c.d,
    specSheet = spec(c)
  if (c.chain && (c.hit || c.stun)) c.chain = c.chainTime = 0
  c.braking = !!keys.brake
  c.elapsed = elapsed
  for (const k of [
    'cool',
    'hit',
    'boost',
    'sling',
    'slideCool',
    'landed',
    'settle',
    'driftExit',
    'exitPerfect',
    'exitWindow',
    'switchTime',
    'heliPull',
    'chainTime',
    'whip',
    'whiff',
    'whipCool',
    'paint',
    'surfCool',
    'surfFlash',
  ])
    if (c[k]) c[k] = Math.max(0, c[k] - dt)
  c.openTime = board(c, cars)
  powerTick(c, keys, dt, cars, notify)
  aerial(c, keys, dt, notify)
  let steer = c.stun ? 0 : clamp(keys.steer || 0, -1, 1)
  // One automatic release per driving attempt. An unattended phone with
  // auto-throttle must not be able to complete laps by bouncing off walls.
  if (Math.abs(steer) > 0.085 || keys.brake || keys.drift || keys.use || !keys.gas)
    c.railRecovered = false
  if (c.railAssist && !c.stun && !keys.brake && (keys.gas || c.v > 0)) {
    // Hold just enough inward steering to clear the rail from rest, without
    // moving the kart forward artificially or delaying a deliberate turn.
    const away = Math.sign(c.railAssist)
    if (away * steer > 0.085) c.railAssist = 0
    else {
      steer = away * 0.56
      c.railAssist = away * Math.max(0, Math.abs(c.railAssist) - dt)
    }
  }
  // Small thumb movements get a finer steering range. Reversing the wheel
  // bypasses some of the damping, but the chassis and tires keep momentum.
  const input = keys.touch ? steer * (0.78 + 0.22 * Math.abs(steer)) : steer
  const reversing = input * c.steer < 0
  const fine = keys.touch && !keys.ai ? 1 - Math.abs(input) : 0
  const wheelRate = reversing
    ? keys.ai
      ? 38
      : 51
    : Math.abs(input) < Math.abs(c.steer)
      ? 31
      : 22 + 14 * fine
  c.steer = ease(c.steer, input, wheelRate, dt)
  const hopping = c.hopDir && c.hopTime
  const sliding = drifting(c, keys, dt, notify, cars)
  trace(c, dt)
  surf(c, cars, dt, notify, strike, scoreHit)
  slipstream(c, cars, dt, notify)

  // Heading is relative to the circuit tangent. Changing road curvature rotates
  // that tangent beneath the kart. Steering rotates the chassis and lateral
  // tire grip brings the velocity vector around over a separate response time.
  const speed = c.v
  const curve = bend(c.d, 11),
    gravityGrip = courseId === 4 ? 1.12 : 1
  const traction = (1 + (specSheet.grip - 3) * 0.047) * (1 - wetness(elapsed) * 0.114) * gravityGrip
  const topSpeed = 38 + (specSheet.speed - 3) * 1.04
  const motor = 13.5 + (specSheet.accel - 3) * 0.84 + 4 * Math.max(0, 1 - speed / 10)
  const load = Math.abs(curve) * speed * speed
  const drag = c.air ? 0 : Math.max(0, load - (sliding ? 28 : 16) * traction) * 0.55
  let acc = c.stun
    ? -6
    : keys.brake
      ? -25
      : c.boost
        ? 26
        : keys.gas
          ? motor - 7 * (speed / topSpeed) ** 2
          : -5
  if (!c.boost) acc -= drag + (speed > topSpeed ? 17 : 0)
  const [lo, hi] = limits(c.d, c.openTime)
  if ((c.x < lo + 0.19 || c.x > hi - 0.19) && !c.shield) acc -= Math.min(9, speed * 0.55)
  if(c.comet)acc=44
  c.v = clamp(speed + acc * dt, 0, c.comet?59:c.boost ? 49 : Math.max(topSpeed, speed - dt * 9))
  const steeringRate =
    (c.stampede ? 0.84 : sliding ? 1.55 : 1.29) *
    (1 + (specSheet.grip - 3) * 0.036) *
    Math.min(1, c.v * 0.5) *
    (1 + 1.6 * Math.max(0, 1 - c.v / 20))
  const assist = keys.touch ? 0.57 : 0.42
  const yawDrag = sliding ? 3.34 : 3.65
  const throttle = c.v * curve
  // Limit lateral speed during a boost so identical taps stay predictable.
  const speedScale = 1 / (1 + Math.max(0, c.v - 28) * 0.016)
  const desired = c.steer * (c.iced ? (c.reaction === 4 ? 0.76 : 0.42) : 1) * steeringRate * speedScale
  const counter = clamp(-input * c.slide * 0.65, 0, 1)
  const controlled = sliding && !keys.ai
  if (c.comet || c.tether) {
    const target = c.tether && cars.find((o) => 1 << (o.slot ?? o.i) === c.tether)
    const line = target?.x || 0
    c.heading = ease(c.heading, clamp((line - c.x) * 0.082, -0.31, 0.31), 8, dt)
  } else if (controlled) {
    // The tires follow a shallow arc while the body points into the turn.
    // Steering tightens or widens the arc instead of flipping the rear end.
    const dir = c.driftDir
    const turn = dir * c.steer
    // Give small corrections enough bite to hold the middle line, with
    // unchanged lock-to-lock travel at either end of the stick.
    const bite = turn * (1 + 0.24 * (1 - Math.abs(turn)))
    const across = dir * (0.49 + bite * (turn > 0 ? 3.1 : 3.62))
    const wash = clamp(throttle * c.v * 0.044, -3.1, 3.1)
    let lateral = across - wash
    if (keys.driftAssist) {
      // Damp only the outward component approaching a rail. Use the actual
      // opening so players can still choose a side jump or shortcut.
      const clearance = lateral > 0 ? hi - c.x : c.x - lo
      lateral *= clamp((clearance - 0.26) / 2.1, -0.25, 1)
    }
    const target = lateral / Math.max(31, c.v)
    c.heading = ease(c.heading, target, 10 + 15 * clamp(-dir * input * 2, 0, 1), dt)
  } else {
    // Keep the exit line stable when still holding into the bend. Permit
    // an immediate correction in the other direction as tires hook up.
    const unwind = c.steer * c.exitDir > 0 ? smooth(c.driftExit / 0.24) : 0
    const rotational = desired * (1 - 0.64 * unwind) - throttle * (1 - assist)
    const response = sliding ? 6.1 + 6 * counter : 9 + 4 * counter + 5 * (1 - Math.abs(input))
    c.heading = clamp(ease(c.heading, rotational / yawDrag, response, dt), -0.72, 0.72)
  }
  // Load the tires progressively at release. If steering across the line,
  // let the front wheels bite immediately instead of fighting the correction.
  const recovery = c.driftExit ? smooth(c.driftExit / 0.24) * (1 - counter) : 0
  const roadGrip = controlled
    ? 12 + counter * 5
    : sliding
      ? 6.9
      : 16.4 + Math.max(0, 12 - c.v) - 4.4 * recovery
  const grip = c.air ? 3.3 : c.iced ? (c.reaction === 4 ? 1.32 + counter * 4 : 1.7) : roadGrip + 4 * counter
  // Split the contact tick. A short hop carries its impulse until the tires
  // actually touch down, even if landing falls between simulation steps.
  // A short tap carries the full side-hop impulse. On a hold, the
  // rear tires start taking load before touchdown so the kart settles.
  const contact = controlled ? smooth(clamp((0.295 - c.hopTime) / 0.1, 0, 1)) : 0
  const flight = c.hopDir ? dt * (1 - contact) : c.air ? 0 : Math.min(hopping, dt)
  const targetSlide = Math.sin(c.heading) * c.v
  if (flight) {
    const start = c.slide
    c.slide = ease(start, targetSlide, (1.05 + 1.7 * counter) * traction, flight)
    c.x += (start + c.slide) * 0.5 * flight
  }
  c.slide = ease(c.slide, targetSlide, grip * traction, dt - flight)
  c.x += c.slide * (dt - flight)
  const slipAngle = controlled
    ? (0.379 + 0.019 * c.tier) * c.driftDir + 0.121 * c.steer
    : 0.237 * c.driftDir + 0.087 * c.steer
  const angle = (sliding ? slipAngle * Math.min(1, c.driftAge / 0.24) : 0) + c.heading
  const targetYaw = clamp(angle, -0.91, 0.91)
  if (keys.ai) c.yaw = ease(c.yaw, targetYaw, 12, dt)
  else {
    // Analytic critically damped chassis spring. Preserve angular velocity
    // through a lift/reversal instead of snapping at the release frame.
    const rate = sliding ? 27 : 24
    const delta = c.yaw - targetYaw
    const step = (c.yawRate + rate * delta) * dt
    const decay = Math.exp(-rate * dt)
    c.yaw = targetYaw + (delta + step) * decay
    c.yawRate = (c.yawRate - rate * step) * decay
  }
  barrier(c, steer, dt, notify)
  const verge = Math.abs(c.x) > 6.58 && jumpWidth(c.d, Math.sign(c.x)) > 0
  if (verge && !c.air && !c.hop && !c.boost && !c.shield) c.v = Math.max(0, c.v - 5.8 * dt)
  const branch = Math.abs(c.x) > 7 && !verge
  if (branch && !c.branch) {
    c.stats.shortcuts++
    notify('Shortcut!')
  }
  c.branch = branch
  c.d += ((c.v * dt * Math.cos(c.heading)) / (1 - clamp(curve * c.x, -0.17, 0.17))) * (branch ? 1.35 : 1)
  events(c, last, elapsed, notify, cars)
  const warped=!!c.warp, goal=c.raceLaps||laps
  if (warped) {
    c.d = Math.min(c.d + c.warp, L * goal)
    c.warp = c.heading = c.slide = c.rail = c.railAge = c.railAssist = c.wallLoad = 0
    c.railRecovered = c.blocked = false
    c.x = clamp(c.x, -4.7, 4.7)
  }
  const lap = Math.min(goal,Math.floor(c.d / L))
  if (lap > c.lap) {
    // A warp can cross multiple timing lines on a single tick. Interpolate
    // only within this tick and never award items from the skipped ground.
    for(let n=c.lap+1;n<=lap;n++){
      const after=(c.d-n*L)/Math.max(.00001,c.d-last)
      const time=Math.max(c.lastLap,elapsed-(warped?dt*clamp(after,0,1):(c.d-n*L)/Math.max(.01,c.v)))
      c.times.push(time-c.lastLap)
      c.lastLap=time
    }
    c.lap=lap
    if(lap===goal)c.done=c.lastLap
    else notify(lap===goal-1?'Final lap':'Lap '+(lap+1))
  }
}

export function collide(a, b, remote = false) {
  if (a.done || b.done || a.offline || b.offline || Math.abs(a.air - b.air) > 1.15) return
  const z = mod(b.d - a.d + L * 0.5, L) - L * 0.5,
    x = b.x - a.x
  // The splitter sits 1.33 m forward of the center, the rear bumper
  // 1.20 m behind and the outside tire faces about 0.93 m to either side.
  const large = !!(a.giant || b.giant)
  const reach = large ? 2.21 : 1.86,
    length = large ? 3.02 : 2.54
  let lateral = reach - Math.abs(x),
    longitudinal = length - Math.abs(z)
  if (longitudinal < 0 || lateral < 0) return
  // Round the four corners so a grazing pass won't snag a square edge.
  const radius = 0.58
  if (longitudinal < radius && lateral < radius) {
    const dx = radius - lateral,
      dz = radius - longitudinal
    if (dx * dx + dz * dz > radius * radius) return
    lateral = Math.sqrt(radius * radius - dz * dz) - dx
    longitudinal = Math.sqrt(radius * radius - dx * dx) - dz
  }
  const localA = a.local !== false,
    localB = !remote && b.local !== false
  // Once flattened, let the wheels pass over the victim. Normal separation
  // would stop the giant on contact and shove the other kart sideways.
  if ((a.reaction === crush && a.reactionTime > 0.55) || (b.reaction === crush && b.reactionTime > 0.55))
    return
  if (!!a.giant !== !!b.giant) {
    const [big, small, ownBig, ownSmall] = a.giant ? [a, b, localA, localB] : [b, a, localB, localA]
    if (!ownSmall) return
    if (strike(small, crush)) {
      if (ownBig) scoreHit(big, small)
      return
    }
  }
  const wa = weight(a),
    wb = weight(b)
  if (Math.abs(z) > 1.35 && longitudinal <= lateral) {
    const rear = z > 0 ? a : b,
      front = z > 0 ? b : a
    if (rear.local !== false && (!remote || rear === a)) {
      rear.d = Math.max(-38, rear.d - longitudinal)
      const delta = Math.max(0, rear.v - front.v)
      const kick = (delta * weight(rear)) / (wa + wb)
      if (front.local !== false && !remote && !front.rail) front.v = Math.min(49, front.v + kick * 0.65)
      if (delta > 6) rear.hit = 0.17
      rear.v = Math.max(0, rear.v - delta * 0.78 - kick * 0.1)
      rear.slide += Math.sign(rear.x - front.x || 1) * Math.min(2, delta * 0.14)
    }
  } else {
    const side = x < 0 ? -1 : 1,
      depth = (lateral + 0.01) * side
    const kick = Math.max(0, (a.slide - b.slide) * side) * 1.36
    if (localA) {
      a.x -= depth * (localB ? wb / (wa + wb) : 1)
      a.slide -= (side * kick * wb) / (wa + wb)
      if (kick > 4) a.hit = 0.11
    }
    if (localB) {
      b.x += depth * (localA ? wa / (wa + wb) : 1)
      b.slide += (side * kick * wa) / (wa + wb)
      if (kick > 4) b.hit = 0.11
    }
  }
}
export function clock(t) {
  const centiseconds = Math.max(0, Math.round(t * 100))
  return Math.floor(centiseconds / 6000) + ':' + ((centiseconds % 6000) / 100).toFixed(2).padStart(5, '0')
}
