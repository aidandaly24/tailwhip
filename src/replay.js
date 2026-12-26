import { crew } from './career.js'
import { L, order } from './sim.js'

// Fixed memory, no video encoding on the race thread. Keep the last four
// seconds at 20 Hz and interpolate the actual chassis motion at display rate.
const hz = 20,
  cap = 81
const keys = [
  'd',
  'x',
  'yaw',
  'v',
  'air',
  'hop',
  'steer',
  'boost',
  'drift',
  'trick',
  'giant',
  'reactionTime',
  'stun',
  'shield',
  'heading',
  'reaction',
  'mark',
  'iced',
  'slide',
  'tier',
  'driftDir',
  'shot',
  'shotX',
  'shotD',
  'wave',
  'flash',
  'signatureTime',
  'signatureID',
  'guard',
  'trail',
  'braking',
  'confirm',
  'settle',
  'hopDir',
  'exitPerfect',
  'hit',
  'shotId',
  'castTime',
  'clash',
  'clashD',
  'clashX',
  'effect',
  'rail',
  'mask',
  'tether',
  'comet',
  'blink',
  'chain',
]
const smooth = 15
export function finishReel(cars) {
  const stride = cars.length * keys.length,
    data = new Float32Array(cap * stride),
    times = new Float64Array(cap)
  let size = 0,
    write = 0,
    last = -1,
    finished = false,
    leader = null
  const copy = cars.map((c) => ({ ...c, stats: { ...c.stats } }))
  function record(t) {
    if (finished || (t < last + 1 / hz - 0.000001 && !cars.some((c) => c.done))) return
    const front = cars.find((c) => c.done)
    if (front) {
      finished = true
      leader = cars.slice().sort(order)[0]
    }
    last = t
    times[write] = t
    let off = write * stride
    for (const c of cars) for (const key of keys) data[off++] = c[key] || 0
    write = (write + 1) % cap
    size = Math.min(cap, size + 1)
  }
  function clip() {
    if (!leader || size < 10) return
    const focus = cars.indexOf(leader),
      end = last
    const sorted = cars.slice().sort(order)
    const runner = sorted[1]
    const gap = runner?.done ? runner.done - leader.done : null
    const close = runner && (gap != null ? gap < 0.55 : (3 * L - runner.d) / Math.max(1, runner.v) < 0.55)
    const frame = (write + cap - 1) % cap
    const separation = Math.abs(
      data[frame * stride + focus * keys.length] - data[frame * stride + cars.indexOf(runner) * keys.length],
    )
    const photo = !!close && separation < 16
    const span = Math.min(2.45, last - times[(write + cap - size) % cap])
    let elapsed = 0
    const playback = {
      photo,
      focus,
      cars: copy,
      gap,
      elapsed,
      progress: 0,
      time: end - span,
      title: photo ? 'Photo finish' : 'Final stretch',
      sample(dt) {
        elapsed += dt
        // Ease into the stripe, hold the moment of the crossing, then cut away.
        const u = (this.progress = Math.min(1, elapsed / 3.5))
        this.time = end - span * (1 - u) ** 1.68
        let i = frame
        for (let j = 1; j < size && times[i] > this.time; j++) i = (i + cap - 1) % cap
        const b = i === frame ? i : (i + 1) % cap,
          blend =
            times[b] === times[i]
              ? 0
              : Math.max(0, Math.min(1, (this.time - times[i]) / (times[b] - times[i])))
        let a0 = i * stride,
          b0 = b * stride
        for (const car of copy) {
          for (let k = 0; k < keys.length; k++) {
            const a = data[a0++],
              b = data[b0++]
            car[keys[k]] =
              k < smooth && Math.abs(b - a) < (k === 0 ? 10 : 6) ? a + (b - a) * blend : blend < 0.5 ? a : b
          }
        }
        return elapsed < 4.15
      },
    }
    return playback
  }
  return { record, clip }
}
export function honors(cars) {
  const finished = cars.filter((c) => !c.offline).sort(order)
  if (finished.length < 2) return []
  const win = (label, score, suffix = '') => {
    const top = finished.slice().sort((a, b) => score(b) - score(a))[0]
    const points = score(top)
    if (!points) return null
    return {
      label,
      name: top.bot || !top.name ? crew[top.character].name : top.name,
      points: points + suffix,
    }
  }
  return [
    win('Drift king', (c) => c.stats.clean || 0, ' clean') ||
      win('Drift king', (c) => c.stats.slides, ' boosts'),
    win('Comeback', (c) => Math.max(0, (c.worst || 0) - finished.indexOf(c) - 1), ' gained'),
    win('Wrecking crew', (c) => c.stats.hits, ' hits'),
  ].filter(Boolean)
}
export function updatePlaces(cars, t) {
  if (t < 2) return
  for (const c of cars) {
    if (c.done || c.offline) continue
    let place = 1
    for (const o of cars) if (o !== c && !o.offline && (o.done || o.d > c.d)) place++
    c.worst = Math.max(c.worst || 1, place)
  }
}
