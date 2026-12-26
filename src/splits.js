// Split timing uses the unwrapped race distance. Never compare track-local
// positions across laps or turn a stationary ghost into a division by zero.
export const ghostRate = 10
const sectors = 9
export function ghostClock(run, length) {
  if (
    !Array.isArray(run?.data) ||
    run.data.length < 2 ||
    run.data.length > 9010 ||
    !Number.isFinite(run.time) ||
    run.time <= 0 ||
    !Number.isFinite(length) ||
    length <= 0
  )
    return null
  const finish = length * 3
  const distance = [],
    times = []
  for (let i = 0; i < run.data.length && i / ghostRate < run.time; i++) {
    const d = run.data[i]?.[0] / 1000
    if (!Number.isFinite(d) || (i && d < distance[i - 1])) return null
    if (d >= finish) break
    distance.push(d)
    times.push(i / ghostRate)
  }
  // A portable link can end a stride before the flag and pad its remaining
  // frames. Interpolate from the final real point to the official time.
  while (distance.length > 1 && distance.at(-1) === distance.at(-2)) {
    distance.pop()
    times.pop()
  }
  if (
    distance.length < 2 ||
    distance[0] > 1 ||
    finish - distance.at(-1) > 115 ||
    run.time - times.at(-1) > 2.1
  )
    return null
  distance.push(finish)
  times.push(run.time)
  return (d) => {
    if (!Number.isFinite(d)) return null
    if (d <= distance[0]) return 0
    if (d >= finish) return run.time
    // Lower bound returns first arrival at a stop. Immediately beyond it,
    // the last sample from the stop is used for interpolation.
    let lo = 0,
      hi = distance.length - 1
    while (hi > lo + 1) {
      const mid = (lo + hi) >> 1
      if (distance[mid] >= d) hi = mid
      else lo = mid
    }
    return times[lo] + ((times[hi] - times[lo]) * (d - distance[lo])) / (distance[hi] - distance[lo])
  }
}

const durations = (stamps) => stamps.map((stamp, i) => stamp - (stamps[i - 1] || 0))
export function trialTiming(c, length, ghost, opponent) {
  const at = ghostClock(ghost, length)
  const lines = Array.from({ length: sectors }, (_, i) => ((i + 1) / 3) * length)
  const stamps = []
  const local = !opponent && ghost?.splits
  const exact =
    Array.isArray(local) &&
    local.length === sectors &&
    local.every((v, i) => Number.isFinite(v) && v > (local[i - 1] || 0)) &&
    local.at(-1) === ghost.time
  const reference = !at ? null : durations(exact ? local : lines.map(at))
  const label = opponent ? ghost?.name || 'Rival' : 'PB'
  const pace = { label, delta: null, split: 0, seconds: 0, splitDelta: null, until: 0, ghostD: null }
  let previousD = c.d,
    previousT = 0
  function record(t) {
    if (c.d > previousD) {
      while (stamps.length < sectors && c.d >= lines[stamps.length]) {
        const i = stamps.length
        // Use the physics integrator's exact lap/finish timestamp at the
        // stripe and interpolate between 120 Hz updates at intermediate gates.
        const fraction = Math.max(0, (lines[i] - previousD) / (c.d - previousD))
        const time = (i % 3 === 2 && c.lastLap) || previousT + fraction * (t - previousT)
        const seconds = time - (stamps[i - 1] || 0)
        stamps.push(time)
        pace.until = time + 2
        pace.split = (i % 3) + 1
        pace.seconds = seconds
        pace.splitDelta = reference ? seconds - reference[i] : null
      }
    }
    previousD = c.d
    previousT = t
  }
  return {
    stamps,
    record,
    live(t) {
      if (at) {
        pace.delta = (c.done || t) - at(c.d)
        const row = ghost.data[Math.max(0, Math.floor(t * ghostRate))]
        pace.ghostD = t >= ghost.time ? length * 3 : row ? row[0] / 1000 : null
      }
      return pace
    },
    results() {
      if (stamps.length < sectors) return null
      return {
        seconds: durations(stamps),
        reference,
        label,
        delta: at ? stamps[sectors - 1] - ghost.time : null,
      }
    },
  }
}
