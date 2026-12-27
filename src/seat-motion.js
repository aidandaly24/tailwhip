// Presentation only. A damped seat/neck response follows changes in velocity,
// so a constant speed or a held damage flag cannot keep shaking the camera.
const clamp = (x, lo = -1, hi = 1) => Math.max(lo, Math.min(hi, x))

export function seatMotion() {
  let at, speed, slide, lift, lastHit, lastStun, lastLand
  let pitchRate, sideRate, dropRate, stop
  const pose = { pitch: 0, side: 0, drop: 0, hold: 0 }
  return (car, time, reset = false) => {
    const dt = time - at
    const v = car?.v || 0
    const x = car?.slide || 0
    const hit = car?.hit || 0
    const stun = car?.stun || 0
    const land = car?.landed || 0
    if (!car || reset || !(dt >= 0 && dt < 0.16)) {
      pose.pitch = pose.side = pose.drop = pose.hold = 0
      pitchRate = sideRate = dropRate = stop = 0
    } else if (dt > 0) {
      // The simulation marks landings as light hits too. Route those only
      // through the vertical suspension, not the collision freeze.
      const touchdown = land > lastLand && !car.settle
      const impact = stun > lastStun || (hit > lastHit && !touchdown)
      const dv = v - speed
      const dx = x - slide
      const strength = impact ? clamp(Math.max(-dv / 17, Math.abs(dx) / 13, stun, hit * 2.4), 0, 1) : 0
      if (strength > 0.5) stop = Math.max(stop, 0.039 * strength)
      stop = Math.max(0, stop - dt)
      pose.hold = stop
      // Closed-form underdamped response. Store velocity divided by the
      // oscillation frequency. Decay uses simulation time, including replays.
      const damp = Math.exp(-10 * dt)
      const s = Math.sin(19 * dt) * damp
      const c = Math.cos(19 * dt) * damp
      pitchRate = clamp(pitchRate + dv * 0.095, -1.86, 1.86)
      sideRate = clamp(sideRate - dx * 0.13, -1.7, 1.7)
      if (touchdown) dropRate = clamp(-lift * 0.173, 0, 1.86)
      const p = pose.pitch
      const r = pose.side
      const h = pose.drop
      pose.pitch = clamp(p * c + pitchRate * s)
      pose.side = clamp(r * c + sideRate * s)
      pose.drop = clamp(h * c + dropRate * s)
      pitchRate = pitchRate * c - p * s
      sideRate = sideRate * c - r * s
      dropRate = dropRate * c - h * s
    }
    at = time
    speed = v
    slide = x
    lift = car?.rise || 0
    lastHit = hit
    lastStun = stun
    lastLand = land
    return pose
  }
}

export function chaseLens(near, reduced, speed, power, giant, burst) {
  const base = (near ? 65 : 57) + giant * 3
  if (reduced) return base + 4
  const u = clamp((speed || 0) / 49, 0, 1)
  return base + 7 * u * u * (3 - 2 * u) + power * (3 + 4 * u) + burst
}
