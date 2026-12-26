// Lower the render cost on repeated missed refreshes. A shader compilation,
// a network stall or returning from the background is not a sustained load.
export function framePacer() {
  let frames = 0,
    late = 0,
    cost = 0,
    steady = 0,
    cooldown = 0
  function reset() {
    frames = late = cost = steady = cooldown = 0
  }
  function sample(dt, scale) {
    if (!Number.isFinite(dt) || dt < 0.004 || dt > 0.12) return scale
    if (cooldown > 0) {
      cooldown--
      return scale
    }
    cost += Math.min(0.041, dt)
    late += Number(dt > 0.0186)
    if (++frames < 24) return scale
    const avg = cost / frames
    const overloaded = late >= 7 && avg > 0.018
    const healthy = late <= 1 && avg < 0.01755
    frames = late = cost = 0
    steady = healthy ? steady + 1 : 0
    // Prefer sharpness when the current tier can sustain the frame budget.
    let next = scale
    if (overloaded) next = Math.max(0.62, scale - (avg > 0.026 ? 0.15 : 0.08))
    else if (steady >= 7) next = Math.min(1, scale + 0.05)
    if (next !== scale) {
      cooldown = overloaded ? 12 : 42
      steady = 0
    }
    return next
  }
  return { sample, reset }
}
