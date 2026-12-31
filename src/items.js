import { hitSupport, tow } from './switches.js'
import { fusion, partners, recipes } from './fusion.js'
import { L, limits, gates } from './courses.js'

export const items = {
  nitro: ['Nitro', '#ffb21e', 'Speed burst'],
  shield: ['Shield', '#36e7ff', 'Block hits and rails'],
  pulse: ['Pulse', '#c68aff', 'Spin nearby rivals'],
  bolt: ['Zap', '#ff6686', 'Strike the nearest driver in your sights'],
  comet: ['Comet', '#81ff84', 'Fifth or lower · Rocket ahead on autopilot'],
  missile: ['Seeker', '#ff654a', 'Lock on to a rival in either direction'],
  oil: ['Oil slick', '#e791ff', 'Hold to guard · release to drop oil'],
  mine: ['Mine', '#ff9e58', 'Hold to guard · release to drop a mine'],
  hook: ['Grapple', '#55ebff', 'Tow yourself to a rival'],
  giant: ['Giant', '#ffe85a', 'Grow and flatten rivals'],
  magnet: ['Magnet', '#fb8cff', 'Steal a nearby item'],
  portal: ['Portal', '#bfa1ff', 'Warp 28–85 m to close the gap'],
  guard: ['Tail guard', '#68ffb6', 'Hold to block · release to fire'],
  freeze: ['Frost', '#82eeff', 'Freeze rivals in the aimed direction'],
  bounce: ['Ricochet', '#b7ff5e', 'Bounce a disc off the rails'],
  crown: ['Crownshot', '#ffbf25', 'Targets first place · Hop or shield to dodge'],
}
export const reel = Object.keys(items)
// The regular reel stays stable for older clients. A signature only rolls
// for its own driver and has no unlock, level or equipment modifiers.
const specials = [
  ['Foxfire', '#ff5a17', 'Dash and scorch pursuers within 21 m'],
  ['Riptide', '#2fb4ff', 'Armored tow to the closest rival ahead'],
  ['Wingbeat', '#ffcc14', 'Launch with a midair burst and a free trick'],
  ['Fire breath', '#ff7434', 'Blast a cone of racers up to 44 m ahead'],
  ['Leapfrog', '#89ec35', 'Vault just past a nearby kart'],
  ['Whiteout', '#a4efff', 'Freeze your pursuers for a clean getaway'],
  ['Bubble bath', '#ff7ebf', 'Clear oil or ice and bubble up against hits'],
  ['Overload', '#32f9ee', 'Short out the nearest rivals on both sides'],
  ['Night wing', '#ae95fe', 'Slip through attacks and warp forward'],
  ['Sun roar', '#ffc451', 'Scatter nearby rivals while growing larger'],
  ['Nine lives', '#ff8e7c', 'Dodge hits for two seconds. Get a longer boost on oil or ice'],
  ['Icebreaker', '#60faff', 'Thaw out and freeze the nearest kart ahead within 24 m'],
  ['Wrecker', '#48dfc1', 'Grow a reinforced bumper and blast through trouble'],
  ['Intercept', '#3f97ff', 'Close a gap of up to 42 m under cover'],
  ['Cold snap', '#d692ff', 'Ice rivals beside you within 16 m'],
  ['Thunderclap', '#ffa052', 'Shock the closest driver ahead and behind'],
  ['Double zero', '#ffd141', 'Blink through traffic and slip free of a spin'],
]
export const signatures = specials.map((_, i) => 'sig' + i)
for (const [i, key] of signatures.entries()) items[key] = specials[i]
export const deck = [...reel, ...signatures]
export const duration = 1.12
export const blockWindow = 0.32
export const gestureDuration = 0.73
// A pose belongs to the cast, even if the projectile is destroyed immediately.
// The sign preserves a backwards throw when the player releases rear view.
function gesture(c, item, backwards) {
  c.gesture = (deck.indexOf(item) + 1) * (backwards ? -1 : 1)
  c.gestureTime = gestureDuration
}
export const canBlock = (k) => k === 'shield' || k === 'guard' || k === 'mine' || k === 'oil'
export const canSwap = (c) => !!(c.item && c.reserve && !c.guard && !c.roll && !c.stun && !c.heldUse)
export function doubleGate(gate, bank = gates) {
  const i = bank.indexOf(gate)
  return i >= 0 && (i % 8 === 3 || i % 8 === 4)
}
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
  'reserveLoot',
  'trail',
  'signatureID',
  'signatureTime',
  'clash',
  'clashD',
  'clashX',
  'clashVictim',
  'clashShot',
  'shotId',
  'confirm',
  'shotTarget',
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
const loot = (c) => (c.local === false ? c.loot : deck.indexOf(c.item) + 1)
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
      (k !== 'comet' || ahead >= 4) &&
      (!isolated || ((k !== 'hook' || next < 125) && (k !== 'missile' || next < 87))) &&
      (k !== 'pulse' || nearby) &&
      (k !== 'magnet' || steal) &&
      (k !== 'shield' || !c.shield),
  )
  return available[Math.floor(random() * available.length)]
}

// A double is one pickup with two different rewards. Keep a held item
// available until the player actually spends it, including during a spin.
export function pickup(c, cars, gate, random = Math.random) {
  if (c.trial || c.roll || c.reserve || !live(c)) return false
  const isolated =
    cars.some((o) => live(o) && o.d > c.d + 50) && !cars.some((o) => live(o) && o.d > c.d && o.d <= c.d + 50)
  const first = drawItem(c, cars, random)
  const special = signatures[c.character]
  const signature =
    !!special &&
    !c.signatureCool &&
    c.lastItem !== special &&
    c.item !== special &&
    first !== 'crown' &&
    cars.some((o) => o !== c && live(o)) &&
    random() < 0.084
  c.pending = signature ? special : first
  // There is one live projectile per kart. Pair ordnance with a utility
  // item so spending the backup never removes the primary shot in flight.
  if (launch[c.item] && launch[c.pending]) c.pending = c.shield ? 'nitro' : 'shield'
  c.pendingReserve = null
  if (!c.item && doubleGate(gate)) {
    // Keep the backup useful for offense and defense. It never contains
    // another Crownshot, signature or copy of the front power.
    const catchUp=cars.filter(o=>live(o)&&o.d>c.d).length>=4
    const spare = (
      isolated ? ['nitro', 'shield', 'portal', 'comet'] : ['nitro', 'shield', 'guard', 'bounce', 'mine']
    ).filter((k) => (k!=='comet'||catchUp) && k !== c.pending && !(launch[c.pending] && launch[k]) && (k !== 'shield' || !c.shield))
    const possible = partners[c.pending]?.filter(k=>k!=='comet'||catchUp)
    const bin = possible?.length && !isolated && random() < 0.36 ? possible : spare
    c.pendingReserve = bin[Math.floor(random() * bin.length)]
  }
  c.chaseMisses = isolated && !crownBusy(cars) ? (c.chaseMisses || 0) + 1 : 0
  if (signature) c.signatureCool = 17
  c.roll = duration
  c.stats.pickups++
  return true
}
function refill(c) {
  if (!c.item && c.reserve) {
    c.item = c.reserve
    c.reserve = null
    c.wait = 0.5
  }
  c.reserveLoot = deck.indexOf(c.reserve) + 1
  c.loot = loot(c)
}
export function crownBusy(cars) {
  return cars.some(
    (k) =>
      live(k) &&
      (k.mark > 0 ||
        k.crownCooldown > 0 ||
        k.item === 'crown' ||
        k.pending === 'crown' ||
        k.reserve === 'crown' ||
        k.pendingReserve === 'crown' ||
        k.reserveLoot === deck.indexOf('crown') + 1 ||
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
// Attribute a successful hit at impact, including delayed projectiles. An
// attempted hit, a shield pop or touching the same flattened kart twice
// should never count towards a head-to-head.
export function scoreHit(c, victim) {
  c.stats.hits++
  c.hitCount = c.confirm > 0.31 ? c.hitCount + 1 : 1
  c.confirm = 0.45
  c.lastVictim = victim.i
  if (c.strikes) c.strikes[victim.i]++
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
    scoreHit(origin, c)
    origin.notice = 'Crownshot hit!'
  }
}
export function strike(c, effect, source) {
  if (c.done || c.immune > 0) return false
  const projectile = effect === 3 || (effect === 8 && !!source)
  if ((projectile && (c.whip || c.vortex)) || (c.counter && c.shield)) {
    const capture = c.vortex && projectile
    const returnFire = !capture && c.counter
    if (returnFire) c.counter = c.shield = 0
    react(c, deflect)
    c.stats.saves++
    c.parry = 0.72
    c.parryWindow = 0
    c.boost = Math.max(c.boost, capture ? 1.35 : 0.78)
    c.notice = capture ? 'Captured!' : returnFire ? 'Return fire!' : 'Whip save!'
    // Only the defending peer may spawn a return shot. Holding an active
    // projectile preserves it and queues the retaliation behind it.
    if (returnFire) {
      c.returnTo = source ? bit(source) : 0
      c.returnDelay = 3.6
      c.returnRear = !!source && physicalGap(source.d, c.d) < 0
    }
    return false
  }
  if (c.shield || c.giant || c.guard) {
    const timed = c.parryWindow > 0 && (c.guard || c.shield) && !c.giant && !c.comet
    c.parryWindow = 0
    if (c.guard) {
      c.guard = c.trail = 0
      c.guardItem = null
    } else if (!c.comet) c.shield = 0
    react(c, deflect)
    if (timed) {
      c.parry = 0.72
      c.boost = Math.max(c.boost, 0.95)
      c.stats.parries++
    }
    c.notice = timed ? 'Perfect block!' : 'Blocked!'
    c.immune = 1.15
    return false
  }
  if (effect === 6) {
    if (!c.item) return false
    c.item = null
    refill(c)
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
    if (
      t.local === false
        ? !t.shield && !t.giant && !t.immune && !t.guard && !t.whip && !t.vortex
        : strike(t, effect, c)
    ) {
      scoreHit(c, t)
    }
  }
}

function fire(c, kind, nearest, backwards = false) {
  c.shotId = ((c.shotId || 0) % 65535) + 1
  const type = launch[kind]
  c.shot = backwards ? rearLaunch[kind] : type
  c.shotX = c.x
  c.shotV = shotSpeed[c.shot]
  c.shotD = c.d + (c.shotV <= 0 ? -1.72 : 1.62)
  c.shotVX = type === 4 ? (c.steer < 0 ? -13 : 13) : type === 5 ? -c.steer * 4 : 0
  c.shotLife = [0, 3.2, 7, 9, 3.1, 1.8][type]
  c.shotTarget = nearest ? bit(nearest) : 0
}
// A collision is attached to a distinct projectile rather than to its owner.
// Late data from an old explosion cannot cancel a newly launched projectile.
export function resolveClashes(cars) {
  for (const c of cars) {
    if (!c.clash || !c.clashVictim || !c.clashShot) continue
    for (const other of cars) {
      if (c !== other && c.clashVictim === bit(other) && other.shotId === c.clashShot) other.shot = 0
    }
  }
}
function intercept(c, o, notify) {
  c.clash = 0.47
  c.clashD = o.shotD
  c.clashX = o.shotX
  c.clashVictim = bit(o)
  c.clashShot = o.shotId || 0
  c.shot = 0
  if (o.local !== false) {
    o.shot = 0
    o.notice = 'Intercepted!'
  }
  notify('Intercepted!')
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
  const previousD = c.shotD
  c.shotD += c.shotV * dt
  hitSupport(c, previousD, notify)
  if (!c.shot) return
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
  // Check the swept interval before testing karts. A disc or missile can
  // clear a mine, cut through an oil slick, or intercept a moving shot.
  for (const other of cars) {
    if (other === c || !live(other)) continue
    if (other.clash && other.clashVictim === bit(c) && other.clashShot === c.shotId) {
      c.shot = 0
      return
    }
    if (!other.shot || (trap && !shotSpeed[other.shot])) continue
    const radius = c.shot === 2 || other.shot === 2 ? 1.46 : 0.79
    const gap = physicalGap(c.shotD, other.shotD)
    if (Math.abs(gap) > radius && Math.abs(gap - c.shotV * dt) > radius && gap * (gap - c.shotV * dt) > 0)
      continue
    if (Math.abs(other.shotX - c.shotX) > radius) continue
    intercept(c, other, notify)
    return
  }
  for (const o of cars) {
    if (o === c || !live(o) || o.air + o.hop > (trap ? 0.182 : 1.08)) continue
    const gap = physicalGap(o.d, c.shotD)
    // The trailing model is a real hitbox; it absorbs a pursuing shot
    // even before the projectile reaches the kart's rear axle.
    if (o.vortex && !trap && Math.abs(gap) < 6 && Math.abs(c.shotX - o.x) < 4.4) {
      attack(c, [o], type === 1 ? 3 : 8)
      c.shot = 0
      notify('Captured!')
      return
    }
    const trailing = o.guard && !trap && c.shotV > 0 && Math.abs(gap - 2.28) < 1.1
    // Opposing traffic can cross the whole hitbox in a single 30 Hz step.
    const crossed = c.shotV < 0 && gap > 0 && gap <= (o.v - c.shotV) * dt
    if (!trailing && !crossed && Math.abs(gap) > (trap ? 1.6 : 1.43)) continue
    if (Math.abs(o.x - c.shotX) > (c.shot === 2 ? 1.69 : 1.13)) continue
    const action = type === 2 ? 4 : type === 3 ? 5 : type === 1 ? 3 : 8
    const before = c.stats.hits
    attack(c, [o], action)
    if (c.stats.hits > before) notify('Direct hit!')
    else notify('Deflected!')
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
// Reuse the same targeting rules for the HUD and firing. Nearest by race
// progress matters for a Grapple. A Seeker cares about physical direction.
function previewLock(c, cars, rear) {
  c.lockSlot = -1
  c.lockRear = false
  const k = c.item
  if (!k || c.guard) return
  const back = rear && canAimBack(k)
  const progress = k === 'hook' || k === 'sig1' || k === 'sig4'
  const chaser = k === 'sig0' || k === 'sig5'
  const leader = k === 'crown'
  const steal = k === 'magnet'
  if (!(
    progress ||
    leader ||
    steal ||
    chaser ||
    k === 'missile' ||
    k === 'bolt' ||
    k === 'freeze' ||
    k === 'sig3'
  ))
    return
  let candidate = null
  let nearest = leader ? c.d : Infinity
  for (const other of cars) {
    if (other === c || !live(other)) continue
    const physical = physicalGap(other.d, c.d)
    let gap = progress ? other.d - c.d : steal ? Math.abs(physical) : (back || chaser ? -1 : 1) * physical
    if (leader) {
      if (other.d <= nearest) continue
      nearest = other.d
    } else {
      if (gap <= 0 || gap >= nearest) continue
      if (
        (progress && gap >= (k === 'sig4' ? 31 : 125)) ||
        (k === 'freeze' && gap >= 66) ||
        (k === 'sig0' && Math.abs(other.x - c.x) >= 3.2) ||
        (k === 'sig3' && (gap >= 44 || Math.abs(other.x - c.x) >= 1.84 + gap * 0.088)) ||
        (chaser && gap >= (k === 'sig0' ? 21 : 34))
      )
        continue
      if (steal && (!loot(other) || other.shield || other.guard || other.giant || other.immune || gap > 48))
        continue
      nearest = gap
    }
    candidate = other
  }
  if (candidate) {
    c.lockSlot = candidate.slot ?? candidate.i
    c.lockRear = !!(back || chaser || (steal && physicalGap(candidate.d, c.d) < 0))
  }
}
export function teamSignature(c, enemies) {
  signature(c, signatures[c.character], enemies.filter(live))
}
function signature(c, key, others) {
  const id = signatures.indexOf(key)
  c.signatureID = id + 1
  c.signatureTime = 1.16
  const boost = (t) => {
    c.boost = Math.max(c.boost, t)
  }
  const front = nearestInDirection(c, others, 1, true)
  const proximity = (o) => physicalGap(o.d, c.d)
  const wake = (d) => others.filter((o) => proximity(o) < 0 && proximity(o) > -d)
  switch (id) {
    case 0: // Ember leaves a short-lived wake behind the dash.
      boost(2.02)
      attack(
        c,
        wake(21).filter((o) => Math.abs(o.x - c.x) < 3.2),
        3,
      )
      break
    case 1: // Reef rides a protected tow line.
      c.shield = Math.max(c.shield, 2.15)
      if (front && front.d - c.d < 125) {
        c.tether = bit(front)
        c.pull = 2.65
      }
      boost(1.38)
      break
    case 2: // Zippy can launch a trick even off flat ground.
      c.hop = c.hopTime = c.hopPush = c.hopDir = 0
      c.air = Math.max(c.air, 0.42)
      c.rise = Math.max(c.rise, 7.5)
      c.trick = 0.001
      c.trickLength = 0.62
      boost(1.35)
      break
    case 3: {
      const cone = others.filter((o) => {
        const d = proximity(o)
        return d > 0 && d < 44 && Math.abs(o.x - c.x) < 1.84 + d * 0.088
      })
      attack(c, cone, 3)
      boost(cone.length ? 0.86 : 1.78)
      break
    }
    case 4: // Resolve the short leap in the integrator, including the stripe.
      c.warp = front && front.d - c.d < 31 ? Math.max(12, front.d - c.d + 4) : 17
      c.blink = 0.5
      c.air = Math.max(c.air, 0.31)
      c.rise = Math.max(c.rise, 5.95)
      boost(1.13)
      break
    case 5:
      attack(c, wake(34), 7)
      boost(1.52)
      break
    case 6:
      c.iced = c.slide = 0
      if (c.reaction === 4 || c.reaction === 7) c.reaction = c.reactionTime = 0
      c.shield = Math.max(c.shield, 4.5)
      c.immune = Math.max(c.immune, 1.1)
      boost(1.1)
      break
    case 7: {
      const arc = [1, -1]
        .map((dir) => nearestInDirection(c, others, dir, false))
        .filter((o) => o && Math.abs(proximity(o)) < 42)
      c.flash = 0.4
      attack(c, arc, 2)
      boost(arc.length ? 0.84 : 1.62)
      break
    }
    case 8:
      c.immune = Math.max(c.immune, 1.65)
      c.blink = 0.5
      c.warp = 19
      boost(1.11)
      break
    case 9:
      c.giant = Math.max(c.giant, 2.5)
      c.wave = 0.58
      attack(
        c,
        others.filter((o) => Math.abs(proximity(o)) < 16),
        1,
      )
      boost(1.26)
      break
    case 10:
      boost(c.stun || c.iced || c.slide ? 1.92 : 1.21)
      c.slide = c.stun = c.iced = c.reactionTime = c.reaction = 0
      c.immune = Math.max(c.immune, 2)
      break
    case 11:
      c.iced = 0
      if (c.reaction === 7) c.reaction = c.reactionTime = 0
      if (front && proximity(front) < 24) attack(c, [front], 7)
      boost(1.37)
      break
    case 12:
      c.giant=Math.max(c.giant,2)
      c.shield=Math.max(c.shield,1.3)
      boost(1.56)
      break
    case 13:
      c.warp=front?Math.min(42,Math.max(0,front.d-c.d-2.5)):0
      c.blink=.45
      c.immune=Math.max(c.immune,1.42)
      boost(c.warp>6?.8:1.75)
      break
    case 14:
      c.wave=.57
      attack(c,others.filter(o=>Math.abs(proximity(o))<16),7)
      boost(1.37)
      break
    case 15:
      c.wave=.57
      attack(c,[1,-1].map(dir=>nearestInDirection(c,others,dir,false)).filter(o=>o&&Math.abs(proximity(o))<28),1)
      boost(1.49)
      break
    case 16:
      c.slide=c.iced=c.stun=c.reactionTime=c.reaction=0
      c.immune=Math.max(c.immune,1.31)
      c.warp=24
      c.blink=.5
      boost(.94)
      break
  }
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
  gesture(c, item, backwards)
  c.loot = 0
  // Only a fresh, deliberately raised defense can return energy on impact.
  // Passive protection from a signature, giant or comet never starts a window.
  if (canBlock(item)) c.parryWindow = blockWindow
  const before = c.stats.hits
  if (signatures.includes(item)) signature(c, item, choices)
  else if (item === 'crown') {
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
  } else if (item === 'guard' || item === 'mine' || item === 'oil') {
    c.guard = item === 'guard' ? 5 : 3.7
    c.trail = launch[item]
    c.guardItem = item
    if (!c.shot) {
      c.shotD = c.d - 2.28
      c.shotV = 0
      c.shotX = c.x
    }
    message = item === 'guard' ? 'Release to fire back' : 'Release to drop'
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
    c.warp = limit(Math.max(0,...choices.map(o=>o.d-c.d))*.42,28,85)
    c.boost = Math.max(c.boost, 0.84)
  } else if (item === 'hook') {
    if (tow(c)) message = 'Helicopter tow!'
    else if (nearest && nearest.d - c.d < 125) {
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
      c.item = deck[loot(victim) - 1]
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
  if (c.stats.hits > before && item !== 'magnet')
    message =
      items[item][0] + ' · ' + (c.stats.hits - before === 1 ? 'Hit!' : c.stats.hits - before + ' hits')
  refill(c)
  notify(message)
}
function combine(c, id, cars, notify) {
  const targets = cars.filter((o) => o !== c && live(o))
  const target = nearestInDirection(c, targets, 1, true)
  c.fusionID = id
  c.fusionTime = 1.16
  c.stats.uses += 2
  c.stats.fusions++
  gesture(c, c.item, false)
  c.item = c.reserve = null
  refill(c)
  switch (id) {
    case 1:
      c.boost = Math.max(c.boost, 2.3)
      c.fireTime = 1.9
      break
    case 2:
      c.shield = c.counter = 5.5
      break
    case 3:
      c.boost = Math.max(c.boost, 1.12)
      if (target && target.d - c.d < 145) {
        c.tether = bit(target)
        c.pull = 2.65
        c.catapult = true
      } else c.boost = Math.max(c.boost, 2.4)
      break
    case 4:
      c.iceD = c.d - 2.65
      c.iceX = c.x
      c.glacier = 6
      break
    case 5:
      fire(c, 'bounce', null)
      c.shotD = c.d + 23
      c.shotX = limit(c.x, ...limits(c.shotD))
      c.gateD = c.shotD
      c.gateX = c.shotX
      break
    case 6:
      c.vortex = 4.2
      c.shield = Math.max(c.shield, 4.2)
      break
    case 7:
      c.giant = c.stampede = 3.65
      c.boost = Math.max(c.boost, 3.65)
      c.v = Math.min(49, c.v + 11)
      break
    case 9: {
      const gap=Math.max(0,...targets.map(o=>o.d-c.d))
      c.warp=Math.max(0,gap-3.8)
      c.blink=.65
      c.shield=Math.max(c.shield,gap>3.8?1.4:3)
      c.boost=Math.max(c.boost,.9)
      break
    }
    case 8:
      c.wave = 0.58
      attack(
        c,
        targets.filter((o) => Math.abs(physicalGap(o.d, c.d)) < 38),
        7,
      )
      break
  }
  notify(recipes[id - 1][2] + '!')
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
    'gestureTime',
    'giant',
    'iced',
    'blink',
    'pull',
    'crownCooldown',
    'reactionTime',
    'signatureTime',
    'signatureCool',
    'clash',
    'confirm',
    'parryWindow',
    'parry',
    'fusionTime',
    'fireTime',
    'counter',
    'stampede',
    'glacier',
    'vortex',
    'returnDelay',
  ])
    if (c[k]) c[k] = Math.max(0, c[k] - dt)
  if (!c.reactionTime) c.reaction = 0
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
  if (!c.shield) c.counter = 0
  if (c.returnDelay && !c.shot && !c.guard) {
    const returnTarget = cars.find((o) => bit(o) === c.returnTo && live(o))
    fire(c, 'missile', returnTarget, c.returnRear)
    c.returnDelay = 0
  }
  if (!c.trial && c.air + c.hop < 0.18)
    for (const o of cars) {
      if (
        o === c ||
        !o.glacier ||
        o.offline ||
        Math.abs(physicalGap(c.d, o.iceD)) > 5.4 ||
        Math.abs(c.x - o.iceX) > 3.5 ||
        c.iced
      )
        continue
      if (strike(c, 7) && o.local !== false) scoreHit(o, c)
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
  if (c.catapult && !c.tether) {
    c.catapult = false
    if (!c.stun) {
      c.v = Math.min(49, c.v + 8)
      c.boost = Math.max(c.boost, 1.8)
      notify('Launched!')
    }
  }
  projectile(c, dt, cars, notify)
  const id = keys.fuse && !c.heldFuse ? fusion(c) : 0
  c.heldFuse = !!keys.fuse
  if (id && !(id === 5 && c.shot)) combine(c, id, cars, notify)
  else if (id === 5 && !keys.ai) notify('Disc already in flight')
  const swap = keys.swap && !c.heldSwap && canSwap(c)
  c.heldSwap = !!keys.swap
  if (swap) {
    const front = c.item
    c.item = c.reserve
    c.reserve = front
    refill(c)
    if (!keys.use) notify(items[c.item][0] + ' ready')
  }
  let pressed = !!keys.use && !c.heldUse
  c.heldUse = !!keys.use
  if (c.guard) {
    c.guard = Math.max(0, c.guard - dt)
    if (!keys.use || !c.guard) {
      c.guard = c.parryWindow = 0
      gesture(c, c.guardItem || 'guard', true)
      fire(c, c.guardItem || 'guard', null)
      c.guardItem = null
      c.trail = 0
    }
  }
  if (c.roll) {
    c.roll = Math.max(0, c.roll - dt)
    if (!c.roll) {
      const held = c.item
      c.item = held || c.pending
      c.reserve = held ? c.pending : c.pendingReserve
      c.lastItem = c.reserve || c.item
      c.pending = c.pendingReserve = null
      refill(c)
      if (!held) c.wait = 0.45 + Math.random() * 1.25
      notify(c.reserve ? 'Two items ready' : items[c.item][0] + ' ready')
      if (!held) pressed = false
    }
  }
  if (c.item) {
    c.wait = Math.max(0, c.wait - dt)
    if (pressed && !c.stun && !c.guard) cast(c, c.item, cars, notify, keys.rear)
  }
  // A defense pressed before the last simulation step counts, even when
  // the warning clock has less than a single step remaining.
  countdown(c, dt, cars)
  if (c.notice) {
    notify(c.notice)
    c.notice = ''
  }
  previewLock(c, cars, keys.rear)
}
