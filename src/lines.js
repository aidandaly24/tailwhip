import { L } from './courses.js'

// Effects that have continuous geometry live on the driver. No global state
// survives a restart or enters competitive input verification.
export const arcDuration = 0.42
export const lineLife = 2.65
export const wrapGap = (a, b) => ((a - b + 5.5 * L) % L) - L * 0.5
export function snap(c, keys, clean, cars) {
  if (clean && !c.trial) c.paint = 1.28
  // Countersteering to correct a slide is always free. Only a fresh flick
  // through full lock at the release of a charged drift attempts a whip.
  if (
    keys.ai
      ? !keys.snap || !clean
      : !(-c.driftDir * keys.steer >= (keys.touch ? 0.66 : 0.78)) || c.counterAge > 0.24
  )
    return ''
  if (c.whipCool || c.comet || c.tether) return ''
  c.whipCool = 1.12
  if (!clean) {
    c.v *= 0.89
    c.boost = Math.max(0, c.boost - 0.46)
    c.whiff = 0.34
    return c.exitOpen ? 'Late flick' : 'Early flick'
  }
  const side = (c.whipDir = -c.driftDir)
  c.whip = arcDuration
  c.stats.whips++
  c.heading = 0.4 * c.heading + side * 0.088
  c.slide = 0.45 * c.slide + side * 3.85
  c.v = Math.min(49, c.v + 3.6)
  c.boost += 0.23
  if (!c.trial)
    for (const other of cars) {
      if (other === c || other.local === false) continue
      shove(c, other)
    }
  return 'Tailwhip!' + (c.chain > 1 ? ' ×' + c.chain : '')
}

export function shove(source, target) {
  if (
    !source.whipDir ||
    target.trial ||
    target.done ||
    target.offline ||
    target.giant ||
    target.immune ||
    target.shield ||
    target.whip ||
    target.stun ||
    target.air > 0.35
  )
    return
  const side = source.whipDir
  const reach = side * (target.x - source.x)
  const gap = wrapGap(target.d, source.d)
  if (reach < 0.2 || reach > 4.1 || gap < -3.8 || gap > 1.15) return
  target.slide += side * 5.8
  target.heading += side * 0.048
  target.immune = 0.37
  target.notice = 'Tail tapped!'
  source.stats.taps++
}

// Points are bounded even if a kart stops or a network snapshot jumps.
// Keep their individual birth times for a soft falloff along the strip.
export function trace(c, dt) {
  if (c.trial) return
  c.lineClock = (c.lineClock || 0) + dt
  const line = c.line
  if (line) while (line.length && c.lineClock - line[0].t > lineLife) line.shift()
  const hot = c.fireTime > 0
  if ((!hot && !c.paint) || c.air > 0.45 || c.stun || c.done || c.offline || c.v < 6) return
  const last = line?.at(-1)
  if (last && c.d - last.d < 1.45 && c.d >= last.d && last.hot === hot) return
  const list = (c.line ||= [])
  list.push({ d: c.d, x: c.x, t: c.lineClock, hot })
  if (list.length > 100) list.shift()
}

function contact(line, c) {
  if (!line?.length) return
  for (let j = line.length - 1; j > 0; --j) {
    const a = line[j - 1],
      b = line[j],
      gap = wrapGap(c.d, a.d)
    if (gap < 0 || gap > b.d - a.d || b.d - a.d > 6 || b.d <= a.d || a.hot !== b.hot) continue
    const x = a.x + ((b.x - a.x) * gap) / (b.d - a.d)
    if (Math.abs(c.x - x) < (a.hot ? 1.48 : 1.08)) return a
  }
}

export function surf(c, cars, dt, notify, strike, credit) {
  if (c.trial || cars.length < 2) return
  let following = false
  if (!c.air && !c.hop && !c.stun && c.v > 6) {
    for (const o of cars) {
      if (o === c || !o.line?.length || o.offline) continue
      const p = contact(o.line, c)
      if (!p) continue
      if (p.hot) {
        if (strike(c, 4)) {
          c.notice = 'Scorched!'
          if (o.local !== false) credit(o, c)
        }
        break
      }
      following = true
    }
  }
  c.surfCharge = Math.max(0, (c.surfCharge || 0) + dt * (following && !c.surfCool ? 1.9 : -2.4))
  if (c.surfCharge >= 1) {
    c.surfCharge = 0
    c.surfCool = 2.7
    c.surfFlash = 0.64
    c.stats.surfs++
    c.boost = Math.max(c.boost, 1.04)
    c.v = Math.min(49, c.v + 2.4)
    notify('Line boost!')
  }
}
