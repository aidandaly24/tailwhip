// Use the first step on desktop to retire the extra reflection and history
// passes. Keep a full pixel grid until we know the lighter path still misses.
export const lightTier = 0.92
export function raceRatio(width, height, dpr, mobile, scale) {
  const cap = mobile ? 1250000 : 2500000
  const full = Math.min(dpr, 2, Math.sqrt(cap / (width * height)))
  return full * (mobile ? scale : Math.min(1, scale / lightTier))
}

// Lower the render cost on repeated missed refreshes. A shader compilation,
// a network stall or returning from the background is not a sustained load.
export function framePacer() {
  let frames = 0,
    late = 0,
    cost = 0,
    steady = 0,
    stalls = 0,
    recent = 0,
    cooldown = 0
  function reset() {
    frames = late = cost = steady = stalls = recent = cooldown = 0
  }
  function sample(dt, scale) {
    if (!Number.isFinite(dt) || dt < 0.004 || dt > 0.25) return scale
    // Ignore the first frames after a switch, including target reallocation.
    if (cooldown > 0) {
      cooldown--
      return scale
    }
    // Queueing can put one fast frame between GPU stalls. Four frames
    // over 80 ms in the last eight warrant an early step down. An isolated
    // stall on returning to a tab won't change the resolution.
    const slow = Number(dt > 0.08)
    stalls += slow - (recent >> 7)
    recent = ((recent << 1) | slow) & 255
    if (stalls >= 4 && scale > 0.62) {
      reset()
      cooldown = 12
      return Math.max(0.62, scale - 0.2)
    }
    if (dt > 0.12) return scale
    cost += Math.min(0.041, dt)
    late += Number(dt > 0.0186)
    if (++frames < 24) return scale
    const avg = cost / frames
    // A display locked to 30 Hz, or an occasional missed refresh, used to
    // grind all the way to the emergency floor and get stuck there.
    const floor = avg > 0.036 ? 0.62 : avg > 0.026 ? 0.8 : 0.86
    const overloaded = late >= 7 && avg > 0.018 && scale > floor
    const recovery = late <= 2 && avg < 0.018 ? 1 : floor
    frames = late = cost = 0
    steady = scale < recovery ? steady + 1 : 0
    // Prefer sharpness when the current tier can sustain the frame budget.
    let next = scale
    if (overloaded) next = Math.max(floor, scale - (avg > 0.036 ? 0.15 : 0.08))
    else if (steady >= (scale >= lightTier ? 8 : 4)) next = Math.min(recovery, scale + 0.08)
    if (next !== scale) {
      cooldown = overloaded ? 12 : 24
      recent = stalls = 0
      steady = 0
    }
    return next
  }
  return { sample, reset }
}
