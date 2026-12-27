// Only release the wheel on a clear stretch. The renderer checks again
// between the 20 Hz samples so a trick, hit or item always takes priority.
export function canReact(c) {
  return (
    c.v > 8 &&
    !c.offline &&
    !c.done &&
    !c.trial &&
    !c.stun &&
    !c.hit &&
    !c.air &&
    !c.hop &&
    !c.drift &&
    !c.trick &&
    !c.gestureTime &&
    !c.parry &&
    !(c.exitPerfect && c.chain > 1) &&
    !c.rail &&
    Math.abs(c.steer || 0) < 0.74
  )
}

// Decide once per sample, independently of which drivers the camera can see.
// A race has at most 28 pairs. Keep their history and scratch space off the
// frame allocator and never infer a pass from the standings alone.
export function passTracker(cars) {
  const entries = cars.map((car) => {
    car.passAt = car.passSide = car.passStart = 0
    car.passBy = -1
    return { car, d: 0, x: 0, moving: false }
  })
  const pairs = []
  for (let i = 0; i < entries.length; i++)
    for (let j = i + 1; j < entries.length; j++)
      pairs.push({ a: entries[i], b: entries[j], lead: 0, at: 0 })
  let last = -1
  return (t) => {
    const dt = t - last
    last = t
    for (const entry of entries) {
      const c = entry.car
      const travel = c.d - entry.d
      // Reject respawns, warp items and stale or discontinuous remote snapshots.
      entry.moving =
        t >= 3 &&
        dt > 0 &&
        dt <= 0.16 &&
        !c.offline &&
        !c.trial &&
        !c.done &&
        !c.stun &&
        !c.hit &&
        !c.air &&
        c.v > 8 &&
        travel > c.v * dt * 0.38 &&
        travel < 70 * dt + 0.15 &&
        Math.abs(c.x - entry.x) < 25 * dt + 0.25
      entry.d = c.d
      entry.x = c.x
    }
    for (const pair of pairs) {
      const a = pair.a.car,
        b = pair.b.car
      // Unwrapped distance excludes backmarkers, even at the lap seam.
      const gap = a.d - b.d,
        dx = b.x - a.x
      if (!pair.a.moving || !pair.b.moving || Math.abs(gap) > 8 || Math.abs(dx) > 5.5) {
        pair.lead = 0
        continue
      }
      // Require a clear lead on both sides of the exchange. Ties, jostling
      // and a stale lead from a long side-by-side run don't trigger it.
      if (Math.abs(gap) < 1.1) continue
      const lead = Math.sign(gap)
      if (
        lead === -pair.lead &&
        t - pair.at < 1.8 &&
        Math.abs(dx) > 1 &&
        t - Math.abs(a.passAt) > 1.6 &&
        t - Math.abs(b.passAt) > 1.6
      ) {
        // A signed simulation timestamp survives a camera cut or a replay
        // scrub. Positive for the passer, negative for the surprised driver.
        a.passAt = t * lead
        b.passAt = -a.passAt
        a.passSide = Math.sign(dx)
        b.passSide = -a.passSide
        a.passBy = b.character
        b.passBy = a.character
        a.passStart = b.passStart = 0
      }
      pair.lead = lead
      pair.at = t
    }
    // Let a throw or drift finish before starting the wave, for up to a
    // third of a second. An interrupted wave stays cancelled for this pass.
    for (const { car } of entries) {
      const age = t - Math.abs(car.passAt)
      if (!car.passAt || age > 1.55 || car.passStart < 0) continue
      if (!car.passStart) {
        if (age <= 0.35 && canReact(car)) car.passStart = t
      } else if (!canReact(car)) car.passStart = -1
    }
  }
}
