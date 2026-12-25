import { L, limits } from './courses.js'

export const items = {
  nitro: ['Nitro', '#ffb21e', 'Speed burst'],
  shield: ['Shield', '#36e7ff', 'Block hits and rails'],
  pulse: ['Pulse', '#c68aff', 'Spin nearby rivals'],
  bolt: ['Zap', '#ff6686', 'Strike the nearest driver in your sights'],
  comet: ['Comet', '#81ff84', 'Speed, shield & auto-steer'],
  missile: ['Seeker', '#ff654a', 'Lock on to a rival in either direction'],
  oil: ['Oil slick', '#e791ff', 'Leave a slippery patch'],
  mine: ['Mine', '#ff9e58', 'Drop an explosive trap'],
  hook: ['Grapple', '#55ebff', 'Tow yourself to a rival'],
  giant: ['Giant', '#ffe85a', 'Grow and flatten rivals'],
  magnet: ['Magnet', '#fb8cff', 'Steal a nearby item'],
  portal: ['Portal', '#bfa1ff', 'Warp forward 28 m'],
  guard: ['Tail guard', '#68ffb6', 'Hold to block · release to fire'],
  freeze: ['Frost', '#82eeff', 'Freeze rivals in the aimed direction'],
  bounce: ['Ricochet', '#b7ff5e', 'Bounce a disc off the rails'],
  crown: ['Crownshot', '#ffbf25', 'Targets first place · Hop or shield to dodge'],
}
export const reel = Object.keys(items)
export const duration = 1.12
// Continuous state belongs to the firing kart. Only the owner resolves its projectile.
// Attack numbers, not item uses, are deduplicated by each peer.
export const netFields = [
  'air',
  'trick',
  'hop',
  'giant',
  'drift',
  'tier',
  'shot',
  'shotD',
  'shotX',
  'tether',
  'blink',
  'iced',
  'draft',
  'guard',
  'hit',
  'loot',
  'reaction',
  'reactionTime',
  'mark',
  'crownCooldown',
  'immune',
  'markSource',
]
const odds = [
  ['shield', 'shield', 'nitro', 'pulse', 'oil', 'mine', 'mine', 'guard', 'guard', 'bounce', 'magnet'],
  [...reel, 'missile', 'nitro', 'pulse', 'bounce', 'hook', 'guard'],
  [...reel, 'missile', 'magnet', 'hook', 'giant', 'comet', 'comet', 'portal', 'nitro', 'bolt', 'freeze'],
]
const launch = { missile: 1, oil: 2, mine: 3, bounce: 4, guard: 5 }
const rearLaunch = { missile: 6, bounce: 7 }
export const canAimBack = (item) =>
  item === 'missile' || item === 'bounce' || item === 'bolt' || item === 'freeze'
// The direction travels with the projectile in the existing shot field.
export const shotModel = (shot) => (shot === 6 ? 1 : shot === 7 ? 4 : shot)
export const shotSpeed = [0, 64, 0, 0, 60, -42, -44, -48]
const live = (o) => !o.done && !o.offline
const bit = (c) => 1 << (c.slot ?? c.i)
const limit = (n, min, max) => Math.max(min, Math.min(n, max))
const physicalGap = (a, b) => ((a - b + L * 4.5) % L) - L * 0.5
const loot = (c) => (c.local === false ? c.loot : reel.indexOf(c.item) + 1)
export function drawItem(c, cars, random = Math.random) {
  const opponents = cars.filter((k) => k !== c && live(k))
  if (!opponents.length) return c.lastItem === 'nitro' ? 'shield' : 'nitro'
  const ahead = opponents.filter((k) => k.d > c.d).length
  const nearby = opponents.some((k) => Math.abs(physicalGap(k.d, c.d)) < 34)
  const steal = opponents.some((k) => Math.abs(physicalGap(k.d, c.d)) <= 48 && loot(k))
  // Race progress stays unwrapped. A lapped kart just in front is not the leader.
  const gap = Math.max(...opponents.map((o) => o.d)) - c.d
  const next = Math.min(...opponents.filter((o) => o.d > c.d).map((o) => o.d - c.d))
  const chase = ahead > 0 && gap >= 55
  const isolated = chase && next > 50
  const ready = gap >= 18 && !crownBusy(cars)
  let pool = odds[!ahead ? 0 : ahead > opponents.length / 2 ? 2 : 1]
  if (isolated)
    pool = [
      'comet',
      'portal',
      'nitro',
      'bolt',
      'portal',
      'comet',
      'missile',
      'hook',
      'crown',
      'crown',
      'crown',
    ]
  else if (chase) pool = [...pool, 'comet', 'portal', 'nitro', 'crown', 'crown', 'crown']
  // A two-player breakaway shouldn't be decided by an unlucky run of boxes.
  if (ready && isolated && c.chaseMisses >= 2 && c.lastItem !== 'crown') return 'crown'
  const available = pool.filter(
    (k) =>
      k !== c.lastItem &&
      (k !== 'crown' || ready) &&
      (!isolated || ((k !== 'hook' || next < 125) && (k !== 'missile' || next < 87))) &&
      (k !== 'pulse' || nearby) &&
      (k !== 'magnet' || steal) &&
      (k !== 'shield' || !c.shield),
  )
  return available[Math.floor(random() * available.length)]
}

export function crownBusy(cars) {
  return cars.some(
    (k) =>
      live(k) &&
      (k.mark > 0 ||
        k.crownCooldown > 0 ||
        k.item === 'crown' ||
        k.pending === 'crown' ||
        (k.local === false && loot(k) === reel.indexOf('crown') + 1)),
  )
}

export const crush = 9,
  crownHit = 10,
  deflect = 11,
  dodge = 12
export const reactionDuration = [0, 0.72, 1.55, 0.77, 1.3, 0.81, 0.52, 2.16, 0.72, 1.45, 1.04, 0.46, 0.35]
function react(c, effect) {
  c.reaction = effect
  c.reactionTime = reactionDuration[effect]
}
// The target runs its own impact clock, so online defense uses local input.
export function markLeader(c, seconds, source) {
  if (c.done || c.mark > 0 || c.crownCooldown > 0 || seconds <= 0) return
  c.mark = seconds
  c.markSource = source
  c.crownCooldown = 14
}
function countdown(c, dt, cars) {
  if (!c.mark) return
  c.mark = Math.max(0, c.mark - dt)
  if (c.mark) return
  if (c.immune > 0) {
    c.notice = 'Protected!'
    return
  }
  if (c.air > 0.18 || c.hop > 0.055) {
    c.notice = 'Dodged!'
    react(c, dodge)
    return
  }
  const origin = cars.find((o) => bit(o) === c.markSource)
  if (strike(c, crownHit) && origin?.local) {
    origin.stats.hits++
    origin.notice = 'Crownshot hit!'
  }
}
export function strike(c, effect) {
  if (c.done || c.immune > 0) return false
  if (c.shield || c.giant || c.guard) {
    if (c.guard) c.guard = 0
    else if (!c.comet) c.shield = 0
    react(c, deflect)
    c.notice = 'Blocked!'
    c.immune = 1.15
    return false
  }
  if (effect === 6) {
    if (!c.item) return false
    c.item = null
    c.loot = 0
    react(c, effect)
    c.notice = 'Item stolen'
    return true
  }
  react(c, effect)
  c.immune = 2.15
  c.boost = c.drift = c.tier = 0
  c.hit = 0.18
  if (effect === 7 || effect === 4) {
    c.iced = effect === 7 ? 1.9 : 1.3
    c.slide += (c.x > 0 ? -1 : 1) * (effect === 4 ? 7 : 2.6)
    c.v *= 0.79
    c.notice = effect === 7 ? 'Frost bite!' : 'Oil slick!'
    return true
  }
  c.stun = 0.64
  c.v *= effect === crownHit ? 0.385 : effect === 8 || effect === crush ? 0.44 : 0.54
  c.notice =
    [
      '',
      'Pulse hit!',
      'Zapped!',
      'Missile hit!',
      '',
      'Mine hit!',
      '',
      '',
      'Smash!',
      'Flattened!',
      'Crownshot!',
    ][effect] || 'Hit!'
  return true
}
function attack(c, targets, effect) {
  if (!targets.length) return
  c.attackSeq++
  c.effect = effect
  c.castTime = 1.6
  c.mask = 0
  for (const t of targets) {
    c.mask |= bit(t)
    if (t.local === false ? !t.shield && !t.giant && !t.immune && !t.guard : strike(t, effect)) c.stats.hits++
  }
}

function fire(c, kind, nearest, backwards = false) {
  const type = launch[kind]
  c.shot = backwards ? rearLaunch[kind] : type
  c.shotX = c.x
  c.shotV = shotSpeed[c.shot]
  c.shotD = c.d + (c.shotV <= 0 ? -1.72 : 1.62)
  c.shotVX = type === 4 ? (c.steer < 0 ? -13 : 13) : type === 5 ? -c.steer * 4 : 0
  c.shotLife = [0, 3.2, 7, 9, 3.1, 1.8][type]
  c.shotTarget = nearest ? bit(nearest) : 0
}
function projectile(c, dt, cars, notify) {
  if (!c.shot) return
  c.shotLife -= dt
  if (c.shotLife <= 0) {
    c.shot = 0
    return
  }
  const type = shotModel(c.shot)
  if (type === 1) {
    const target = cars.find((o) => c.shotTarget === bit(o) && live(o))
    // Stop tracking in the last 11m, giving the victim a chance to dodge.
    if (target && physicalGap(target.d, c.shotD) * Math.sign(c.shotV) > 11)
      c.shotVX = limit((target.x - c.shotX) * 2.8, -9, 9)
    else c.shotVX = 0
  }
  c.shotD += c.shotV * dt
  // The relay accepts coordinates back to −100 m. Wrap a long rear shot
  // from the starting grid onto the equivalent position on the circuit.
  if (c.shotD < -99) c.shotD += L
  c.shotX += c.shotVX * dt
  if (c.shotVX) {
    const [min, max] = limits(c.shotD)
    if (c.shotX < min || c.shotX > max) {
      c.shotVX *= -1
      c.shotX = limit(c.shotX, min, max)
    }
  }
  const trap = c.shot === 2 || c.shot === 3
  for (const o of cars) {
    if (o === c || !live(o) || o.air + o.hop > (trap ? 0.182 : 1.08)) continue
    const gap = physicalGap(o.d, c.shotD)
    // Opposing traffic can cross the whole hitbox in a single 30 Hz step.
    const crossed = c.shotV < 0 && gap > 0 && gap <= (o.v - c.shotV) * dt
    if (!crossed && Math.abs(gap) > (trap ? 1.6 : 1.43)) continue
    if (Math.abs(o.x - c.shotX) > (c.shot === 2 ? 1.69 : 1.13)) continue
    const action = type === 2 ? 4 : type === 3 ? 5 : type === 1 ? 3 : 8
    const before = c.stats.hits
    attack(c, [o], action)
    if (c.stats.hits > before) notify('Direct hit!')
    c.shot = 0
    return
  }
}
function nearestInDirection(c, choices, direction, byProgress) {
  let best = null,
    distance = Infinity
  for (const o of choices) {
    const gap = byProgress ? o.d - c.d : direction * physicalGap(o.d, c.d)
    if (gap > 0 && gap < distance) {
      best = o
      distance = gap
    }
  }
  return best
}
function cast(c, item, cars, notify, rear) {
  const choices = cars.filter((o) => o !== c && live(o))
  const backwards = rear && canAimBack(item)
  const direction = backwards ? -1 : 1
  const nearest = nearestInDirection(c, choices, direction, item === 'hook')
  let empty = false
  let message = items[item][0] + (backwards ? ' · Rear!' : '!')
  c.item = null
  c.stats.uses++
  c.loot = 0
  if (item === 'crown') {
    const leader = choices.reduce((front, o) => (o.d > front.d ? o : front), c)
    if (leader === c || cars.some((o) => live(o) && (o.crownCooldown > 0 || o.mark > 0))) empty = true
    else {
      c.attackSeq++
      c.effect = crownHit
      c.mask = bit(leader)
      c.castTime = 1.6
      c.crownCooldown = 14
      if (leader.local !== false) markLeader(leader, c.castTime, bit(c))
      message = 'Locked on first!'
    }
  } else if (item === 'guard') {
    c.guard = 5
    message = 'Release to fire back'
  } else if (launch[item]) fire(c, item, nearest, backwards)
  else if (item === 'shield') c.shield = 7
  else if (item === 'comet') c.comet = c.shield = c.boost = 2.95
  else if (item === 'nitro') c.boost = 2.25
  else if (item === 'giant') {
    c.giant = 5.5
    c.boost = Math.max(c.boost, 1.5)
  } else if (item === 'portal') {
    // Resolve the warp in the movement integrator so laps and finish times remain correct.
    c.blink = 0.5
    c.warp = 28
    c.boost = Math.max(c.boost, 0.84)
  } else if (item === 'hook') {
    if (nearest && nearest.d - c.d < 125) {
      c.tether = bit(nearest)
      c.pull = 2.65
    } else empty = true
  } else if (item === 'magnet') {
    const targets = choices.filter(
      (o) =>
        loot(o) && !o.shield && !o.guard && !o.giant && !o.immune && Math.abs(physicalGap(o.d, c.d)) <= 48,
    )
    const victim = targets.sort(
      (a, b) => Math.abs(physicalGap(a.d, c.d)) - Math.abs(physicalGap(b.d, c.d)),
    )[0]
    if (victim) {
      c.item = reel[loot(victim) - 1]
      c.loot = loot(c)
      c.wait = 0.46
      attack(c, [victim], 6)
      message = 'Stole ' + items[c.item][0] + '!'
    } else empty = true
  } else {
    const targets =
      item === 'pulse'
        ? choices.filter((o) => Math.abs(physicalGap(o.d, c.d)) <= 34)
        : item === 'freeze'
          ? choices.filter((o) => {
              const gap = direction * physicalGap(o.d, c.d)
              return gap > 0 && gap < 66
            })
          : nearest
            ? [nearest]
            : []
    const effect = item === 'pulse' ? 1 : item === 'bolt' ? 2 : 7
    if (effect === 1) c.wave = 0.58
    if (effect === 2 && targets.length) c.flash = 0.4
    attack(c, targets, effect)
    if (targets.length > 1) message = items[item][0] + ' ×' + targets.length
    empty = !targets.length
  }
  if (empty) {
    c.boost = Math.max(c.boost, 1.28)
    message = 'Clear track · Boost!'
  }
  notify(message)
}
export function powerTick(c, keys, dt, cars, notify) {
  for (const k of [
    'shield',
    'comet',
    'stun',
    'immune',
    'wave',
    'flash',
    'castTime',
    'giant',
    'iced',
    'blink',
    'pull',
    'crownCooldown',
    'reactionTime',
  ])
    if (c[k]) c[k] = Math.max(0, c[k] - dt)
  if (!c.reactionTime) c.reaction = 0
  countdown(c, dt, cars)
  if (c.notice) {
    notify(c.notice)
    c.notice = ''
  }
  c.incoming = 0
  c.incomingRearShot = false
  for (const o of cars) {
    if (o === c || !live(o) || shotModel(o.shot) !== 1) continue
    const speed = shotSpeed[o.shot]
    const gap = physicalGap(c.d, o.shotD) * Math.sign(speed)
    if (gap <= 0 || gap > (speed < 0 ? 55 : 35) || Math.abs(o.shotX - c.x) >= 4.5) continue
    const eta = gap / Math.max(10, Math.abs(speed - c.v))
    if (!c.incoming || eta < c.incoming) {
      c.incoming = eta
      c.incomingRearShot = speed < 0
    }
  }
  if (c.tether) {
    const target = cars.find((o) => bit(o) === c.tether && live(o))
    if (!target || target.d - c.d < 3 || !c.pull || c.stun) c.tether = 0
    else {
      const tension = limit((target.d - c.d - 3) / 18, 0, 1)
      c.v = Math.min(49, c.v + dt * (7 + 19 * tension))
      c.boost = Math.max(c.boost, 0.6)
    }
  }
  projectile(c, dt, cars, notify)
  const pressed = !!keys.use && !c.heldUse
  c.heldUse = !!keys.use
  if (c.guard) {
    c.guard = Math.max(0, c.guard - dt)
    if (!keys.use || !c.guard) {
      c.guard = 0
      fire(c, 'guard', null)
    }
  }
  if (c.roll) {
    c.roll = Math.max(0, c.roll - dt)
    if (!c.roll) {
      c.item = c.pending
      c.lastItem = c.item
      c.loot = loot(c)
      c.pending = null
      c.wait = 0.45 + Math.random() * 1.25
      notify(items[c.item][0] + ' ready')
    }
    return
  }
  if (!c.item) return
  c.wait = Math.max(0, c.wait - dt)
  if (pressed && !c.stun && !c.guard) cast(c, c.item, cars, notify, keys.rear)
}
