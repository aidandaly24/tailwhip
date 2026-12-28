import { difficulty } from './difficulty.js'
import { L, courseId, shortcuts, ramps, pads } from './courses.js'
import { canBlock, canSwap } from './items.js'

// These preferences change racing decisions, never a kart's stats. Keep them
// attached to the driver after grid shuffles, rejoins and championship rounds.
const profiles = [
  // Late brake, block, cut, jump, slide, wait for a good target
  [1, 0.5, 0.46, 0.52, 0.64, 0.46], // Ember — dives down the inside
  [0.51, 0.97, 0.31, 0.29, 0.48, 0.72], // Reef — protects a lead
  [0.72, 0.2, 0.98, 1, 0.4, 0.34], // Zippy — takes risks
  [0.67, 0.36, 0.53, 0.35, 1, 0.46], // Cinder — carries speed through bends
  [0.45, 0.64, 0.48, 0.56, 0.55, 1], // Pip — waits for an opening
  [0.85, 0.25, 0.66, 0.75, 0.6, 0.37], // Flurry — aggressive on jumps
  [0.37, 0.67, 0.58, 0.46, 0.76, 0.78], // Bubbles — smooth and patient
  [0.5, 0.72, 0.47, 0.28, 0.82, 0.69], // Orbit — technical
  [0.8, 0.32, 0.83, 0.9, 0.85, 0.57], // Rook — aerial specialist
  [0.92, 0.91, 0.4, 0.39, 0.58, 0.74], // Sol — fights for track position
].map(([attack, block, cut, jump, slide, patience]) => ({ attack, block, cut, jump, slide, patience }))
const bound = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
const ahead = (d, c) => (d - c.d + L * 4) % L
// Seed decisions by lap and sector. A different tick rate should never let a
// driver reroll a missed shortcut, and the item randomizer stays independent.
function choose(c, key) {
  let x = (courseId + 1) * 1571 + (c.lap + 3) * 787 + c.character * 53 + key * 9277
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d)
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b)
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296
}
function route(c, style, tier, pos, line) {
  const level = tier.skill
  const pad = pads.find((p) => ahead(p.d, c) < 40)
  if (pad && choose(c, 1 + Math.trunc(pad.d)) < 0.36 + 0.2 * level + 0.33 * style.block) line = pad.x
  const jump = ramps.find((r) => ahead(r.d, c) < (r.side ? 54 : 33))
  if (jump && choose(c, 2 + Math.trunc(jump.d)) < style.jump * (0.76 + 0.14 * level)) {
    const approach = ahead(jump.d, c)
    return jump.side && approach > 39 ? jump.side * 4.7 : jump.x
  }
  for (let i = 0; i < shortcuts.length; i++) {
    const s = shortcuts[i]
    if (pos < s.start - 26 || pos > s.end) continue
    // Decide once on approach. Gaining or losing protection mid-corner
    // must not suddenly steer the kart across traffic or into the fence.
    const sector = c.lap * shortcuts.length + i
    if (c.cutSector !== sector) {
      const risk = style.cut + (1 - style.cut) * style.block * (c.boost || c.shield ? 0.72 : 0.18)
      c.takeCut = choose(c, i + 10) <= risk * tier.cut
      c.cutSector = sector
    }
    if (!c.takeCut) continue
    if (pos < s.start + 5) return s.side * 4.92
    if (pos < s.end - 35) return s.side * 9.09
    return s.side * 2.1
  }
  return line
}

export function tactics(c, cars, id, preview, corner) {
  const tier = difficulty(id)
  const level = tier.skill
  const style = profiles[c.character] || profiles[0]
  const pos = ((c.d % L) + L) % L
  const phase = (pos / L) * Math.PI * 2
  let front,
    back,
    next = Infinity,
    prev = Infinity
  // Only consider rivals on this local stretch for passing or defending.
  for (const o of cars) {
    if (o === c || o.done || o.offline) continue
    const gap = ((o.d - c.d + 4.5 * L) % L) - L * 0.5
    if (gap > 0 && gap < next) {
      front = o
      next = gap
    }
    if (gap <= 0 && -gap < prev) {
      back = o
      prev = -gap
    }
  }
  const now = c.elapsed
  if (now > c.duelUntil && c.rival == null && Math.min(next, prev) < 9) {
    c.duel = (next < prev ? front : back).character
    c.duelUntil = now + 12
  }
  const rival = c.rival ?? (now < c.duelUntil ? c.duel : null)
  const chase = front && front.character === rival
  const defend = back && back.character === rival
  // A cup opponent remembers the previous round. After a late pass they
  // cover the inside earlier. After a loss they close up for a tow before
  // committing to a pass. A hit can change the direction of their next shot.
  const cover = defend && (c.matchPlan === 'pass' || c.matchPlan === 'defend')
  const tow =
    chase &&
    (c.matchPlan === 'chase' || c.matchPlan === 'pass') &&
    next > 6 &&
    next < 15 &&
    !c.boost &&
    c.v > 17 &&
    Math.abs(corner) < 0.016
  const payback = c.matchPlan === 'payback'
  const sin = Math.sin
  const angle = c.character * 2.4 + c.lap * 1.61
  const apex = bound(corner * 66, -1, 1)
  let line =
    apex * (0.91 + 0.62 * style.attack) +
    sin(phase * 3 + angle) * (1.95 - 1.14 * style.block) +
    0.47 * sin(phase * 7 - angle)
  // One committed change of line at a time, with a refractory period to avoid weaving.
  if (now > 2 && now >= c.nextMove && Math.abs(c.x) < 5.6) {
    const lineUp =
      style.block > 0.6 &&
      front &&
      next > 5.5 &&
      next < 15 &&
      Math.abs(corner) < 0.013 &&
      !c.boost &&
      !c.sling &&
      c.v > 20 &&
      front.v > c.v - 2 &&
      !front.guard
    if (tow || lineUp) {
      c.moveLine = bound(front.x, -4.6, 4.6)
      c.moveUntil = now + 0.22
      c.nextMove = now + 0.22
    } else if (
      front &&
      next < 6 + style.attack * 7 + (chase ? 3 : 0) &&
      (c.v > front.v - 1 || c.giant || chase)
    ) {
      const inside = Math.sign(corner || c.x - front.x || 1)
      const side =
        front.x * inside > 2.65
          ? -inside
          : style.attack > 0.7 || Math.abs(c.x - front.x) < 0.35
            ? inside
            : Math.sign(c.x - front.x)
      c.moveLine = bound(front.x + side * (c.giant ? 0.2 : 2.28), -4.65, 4.65)
      c.moveUntil = now + 0.54
      c.nextMove = now + 0.82 - 0.25 * style.attack
    } else if (
      back &&
      prev < 3 + style.block * 6 + (cover ? 5 : defend ? 2 : 0) &&
      back.v > c.v - 1.3 &&
      (style.block > 0.46 || defend)
    ) {
      const avoid = back.giant || back.shot || c.incoming || (back.v > c.v + 2 && !c.guard && !c.shield)
      c.moveLine = avoid
        ? bound(back.x + (back.x > 0 ? -2.8 : 2.8), -4, 4)
        : bound(back.x + (cover ? apex * 1.05 : 0), -3.8, 3.8)
      c.moveUntil = now + 0.42
      c.nextMove = now + 1.84 - 0.75 * style.block
    }
  }
  if (now < c.moveUntil) line = c.moveLine
  // A late turn-in sometimes costs a few meters. This is a finite error
  // followed by a recovery, so an AI can't stay pinned to a wall.
  const sector = Math.floor(pos / 130)
  const age = pos - sector * 130
  let mistake = 0
  if (age > 48 && age < 94 && choose(c, sector + 50) < tier.error) {
    mistake = sin((Math.PI * (age - 48)) / 46)
    line -= mistake * (1.95 * apex + sin(phase * 7 - angle))
  }
  line = route(c, style, tier, pos, line)
  const held = c.guard || c.trail
  const urgent = (c.incoming > 0 && c.incoming < 0.57) || (c.mark > 0 && c.mark < 0.61)
  const swap =
    urgent &&
    level > 0 &&
    !c.shield &&
    !c.giant &&
    !c.immune &&
    canSwap(c) &&
    !canBlock(c.item) &&
    canBlock(c.reserve)
  const defensive = swap || canBlock(c.item) || c.item === 'comet' || c.item === 'giant'
  const canRear = ['bolt', 'missile', 'freeze', 'bounce'].includes(c.item)
  const rear =
    canRear &&
    !!back &&
    prev < 39 &&
    (next > 36 ||
      (payback && defend && prev < 24) ||
      (prev < next * (defend ? 1.6 : style.block) && !chase)) &&
    !back.immune
  if (rear && c.item === 'missile' && Math.abs(line) < 5 && Math.abs(back.x) < 5) line = back.x
  const prime =
    (c.item === 'sig1' && next > 7 && next < 125) ||
    (c.item === 'sig4' && next > 16 && next < 31) ||
    c.item === 'crown' ||
    c.item === 'portal' ||
    c.item === 'hook' ||
    c.item === 'comet' ||
    c.item === 'shield'
  const trap = c.item === 'oil' || c.item === 'mine' || c.item === 'guard'
  const vulnerable = rear || (front && !front.immune && !front.shield && next < 34)
  const awaitRival =
    payback &&
    canRear &&
    (chase || defend) &&
    ((chase && (front.shield || front.immune)) || (defend && (back.shield || back.immune)))
  const goodShot = trap
    ? prev < 9
    : c.item === 'nitro'
      ? Math.abs(corner) < 0.018
      : prime || (vulnerable && !awaitRival)
  // Give a patient driver a deadline. If an attack is imminent, shields and
  // guards take precedence over the normal reaction delay.
  if (c.item !== c.aimingItem) {
    c.aimingItem = c.item
    c.fireBy = now + 0.9 + 2.75 * style.patience
  }
  const use = held
    ? urgent || (now < c.fireBy && (prev > 8 || Math.abs(back.x - c.x) > 1.2))
    : !!c.item &&
      !c.heldUse &&
      !c.stun &&
      ((urgent && defensive) || (!c.wait && (now > c.fireBy || goodShot || c.reserve != null)))
  const crownDodge =
    c.mark > 0 &&
    c.mark < 0.19 &&
    !c.shield &&
    !held &&
    !defensive &&
    level > 0 &&
    choose(c, 78 + c.attackSeq) < tier.dodge
  const evade =
    (crownDodge || (c.incoming > 0.235 && c.incoming < 0.375 && !defensive && !held)) &&
    !c.heldDrift &&
    !c.slideCool &&
    !c.rail &&
    level > 0 &&
    c.v > 9
  if (!c.drift && !c.heldDrift) {
    c.readExit = choose(c, 98 + Math.floor(pos / 40)) < 0.17 * level + 0.4 * style.slide + 0.21 * style.block
  }
  const committed = c.drift && c.driftDir * preview > 0.006 && (!c.exitWindow || !c.readExit)
  const drift =
    level > 0 &&
    !c.air &&
    (committed || (!c.drift && Math.abs(preview) > 0.024 - 0.012 * style.slide - 0.003 * style.block))
  return { line, use, rear, swap, evade, drift, mistake, style }
}
