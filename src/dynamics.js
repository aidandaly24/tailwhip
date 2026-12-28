// Race events use unwrapped distance for the lap and race time for motion.
// Trials ignore all player switches and follow lap-based changes only.
import { L, courseId } from './courses.js'
import {
  sites,
  lapOf,
  bridgeWidth,
  bridgeX,
  lipHeight,
  gapInset,
  gapSide,
  gapLength,
  cutStart,
} from './sector-plan.js'

// Point at the first actionable edge of a changed section, not the middle
// of the hole. Estimate the manta's side when the driver will actually arrive.
export function approach(car, time) {
  if (car.d < L || car.done || car.d >= L * 3) return null
  const lap = lapOf(car.d, L),
    site = sites[courseId]
  const turn = site.cut ? cutStart : site.d - (site.gap ? gapLength / 2 : 0)
  const distance = turn + lap * L - car.d
  if (distance < 0 || distance > Math.max(88, car.v * 2.7)) return null
  const { lane, label } = sectorState(courseId, lap, time + (site.d + lap * L - car.d) / Math.max(12, car.v))
  return {
    name: site.cut
      ? 'Mountain cut'
      : site.press
        ? 'Press'
        : site.gap
          ? courseId === 5
            ? 'Lava'
            : 'Deck'
          : site.reef
            ? 'Manta'
            : site.name,
    x: lane,
    distance: Math.ceil(distance),
    turn,
    label,
    danger: !!(site.reef || site.press || site.gap),
  }
}

export function sectorState(id, lap, t) {
  const active = lap > 0
  // The safe side is also marked by arrows on the pavement.
  const site = sites[id]
  if (site.cut) return { active, lane: -9.1, label: 'Mountain cut left' }
  if (site.launch) return { active, lane: bridgeX, label: 'Drawbridge left' }
  if (site.gap) {
    const sign = gapSide(id)
    return {
      active,
      lane: -sign * 3.05,
      label: site.name + (sign === 1 ? ' · Left' : ' · Right'),
      sign,
      edge: gapInset(lap),
    }
  }
  if (site.press) {
    const sign = lap === 1 ? 1 : -1
    return { active, lane: -sign * 3.1, label: sign === 1 ? 'Press · Keep left' : 'Press · Keep right', sign }
  }
  if (site.reef) {
    const phase = t * (lap === 2 ? 0.77 : 0.58)
    const x = Math.sin(phase) * 4.7
    // Clearing the road on the return stroke keeps one predictable safe interval.
    const y = 1.33 + 5.8 * Math.pow(Math.max(0, -Math.cos(phase)), 1.2)
    return { active, lane: x < 0 ? 3.9 : -3.9, label: 'Manta crossing', x, y, phase }
  }
  const sign = (id + lap) % 2 === 0 ? 1 : -1
  return { active, lane: sign * 3.06, label: site.name + (sign === 1 ? ' · Right' : ' · Left') }
}

function lift(c, height, speed) {
  c.air = height
  c.rise = speed
  c.hopPush = c.hopDir = c.hop = c.hopTime = c.trick = c.flight = 0
}

// Crossing tests use [last,d) so even a long step only activates once.
export function sectorStep(c, last, elapsed, notify, strike) {
  const switched = !!c.openTime && !c.trial && !c.competitive
  if ((last < L && !(switched && courseId === 1)) || c.d <= last) return
  const lap = lapOf(last, L),
    site = sites[courseId]
  const d = site.d + lap * L
  if (last > d || c.d <= d - 87) return
  if (switched && (site.press || site.gap || site.reef || site.cut)) return
  if (last <= d - 87 && !c.stun && !switched) notify(sectorState(courseId, lap, elapsed).label)
  const impact = site.gap ? d - gapLength / 2 : d
  if (last > impact || c.d <= impact) return
  const state = sectorState(courseId, lap, elapsed)
  if (site.launch) {
    if (c.air || Math.abs(c.x - bridgeX) > bridgeWidth * 0.5) return
    lift(c, lipHeight(switched ? 2 : lap), Math.min(9.5, 3.2 + c.v * 0.15 + lap * 0.42))
    notify('Bridge jump!')
  } else if (site.gap) {
    if (c.x * state.sign < state.edge - 0.12 || c.air > 0.38 || c.hop > 0.15) return
    // Impact throws the kart over the broken panels. A safety net remains
    // visible under the gap for stopped racers and emergency recoveries.
    const hit = strike(c, 8)
    if (hit) {
      c.notice = courseId === 5 ? 'Lava burst!' : 'Deck collapse!'
      c.slide = -state.sign * 5.6
    }
    lift(c, 0.23, hit ? 7.4 : 6.2)
  } else if (site.press) {
    if (c.x * state.sign > 0 && strike(c, 9)) c.notice = 'Pressed flat!'
  } else if (site.reef) {
    if (state.y < 2.5 + c.air + c.hop && Math.abs(c.x - state.x) < 2.34) {
      if (strike(c, 8)) c.notice = 'Manta strike!'
    } else if (Math.abs(c.x - state.lane) < 1.65) {
      c.boost = Math.max(c.boost, 0.94)
      notify('Reef current!')
    }
  } else if (Math.abs(c.x - state.lane) < (site.cut ? 2.1 : 1.97) && !c.stun) {
    c.boost = Math.max(c.boost, lap === 2 ? 1.65 : 1.02)
    if (!site.cut) c.stats.pads++
    notify(site.cut ? 'Mountain cut!' : site.name + '!')
  }
}

export function sectorLine(c, line) {
  if (c.d < L) return line
  const site = sites[courseId],
    lap = lapOf(c.d, L),
    dist = site.d + lap * L - c.d
  if (dist > 70 || dist < -11) return line
  const state = sectorState(courseId, lap, c.elapsed + Math.max(0, dist) / Math.max(12, c.v))
  const approach = (c.character + courseId + lap) % 3
  if (site.cut) {
    if (approach === 1) return dist > 40 ? -4.85 : state.lane
    return line
  }
  if (site.launch && approach === 1) return 3
  // Leave room for a pass. CPU drivers do not all occupy the boost centre.
  return state.lane + (approach - 1) * (site.reef ? 0.62 : 1.13)
}
