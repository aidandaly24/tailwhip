import { wrapKit } from '../src/weekly.js'
import { trackOrder } from '../src/career.js'
const slots = [0, 1, 2, 3, 4, 5, 6, 7]
function clean(a) {
  if (!Array.isArray(a) || ![7, 14, 30, 36, 48, 52, 68].includes(a.length) || !a.every(Number.isFinite))
    return null
  const [d, x, v, yaw, boost, done, steer] = a
  if (
    d < -50 ||
    d > 6700 ||
    Math.abs(x) > 17 ||
    v < 0 ||
    v > 60 ||
    Math.abs(yaw) > 1.6 ||
    boost < 0 ||
    boost > 7 ||
    done < 0 ||
    done > 7200 ||
    Math.abs(steer) > 1
  )
    return null
  if (a.length >= 14) {
    const [shield, comet, stun, seq, effect, mask, ttl] = a.slice(7)
    if (
      shield < 0 ||
      shield > 10 ||
      comet < 0 ||
      comet > 3 ||
      stun < 0 ||
      stun > 2 ||
      ttl < 0 ||
      ttl > 1.61 ||
      ![seq, effect, mask].every(Number.isInteger) ||
      seq < 0 ||
      seq > 250 ||
      effect < 0 ||
      effect > 10 ||
      mask < 0 ||
      mask > 255
    )
      return null
  }
  if (a.length >= 30) {
    const max = [
      16, 1, 2, 12, 10, 3, 7, 10000, 18, 255, 12, 12, 5, 12, 12, 28, 12, 2.2, 1.61, 14, 2.2, 255,
      // Reserve, trailer, signature, impact, peer cancellation and aim.
      28, 5, 12, 1.17, 0.48, 10000, 18, 255, 65535, 65535, 0.46, 255, 1000, 1000, 1000, 1000, 420, 2, 1280, 8,
      1160, 1900, 6000, 680000, 3600, 4200, 3650, 9000, 12, 4000, 15, 640,
    ]
    if (a.length >= 36 && ![a[29], a[30], a[35]].every(Number.isInteger)) return null
    if (
      a.length >= 48 &&
      (![a[36], a[37], a[38], a[43], a[44], a[45], a[47], ...a.slice(48)].every(Number.isInteger) ||
        ![0, 2, 3, 5].includes(a[37]))
    )
      return null
    if (
      a
        .slice(14)
        .some((v, i) => v > max[i] || v < (i === 7 || i === 27 ? -100 : i === 8 || i === 28 ? -18 : 0))
    )
      return null
  }
  return a
}
function cleanBots(a) {
  if (!Array.isArray(a) || a.length > 7) return []
  return a
    .filter((k) => k && slots.includes(k.slot) && k.slot >= 0 && clean(k.state))
    .map(({ slot, state }) => ({ slot, state }))
}
const pick = (x, hi = trackOrder.length - 1) => Math.max(0, Math.min(hi, x | 0))
const kit = (m) =>
  wrapKit(
    Array.from({ length: m?.[5] === 6 && m?.[6] ? 7 : m?.[5] ? 6 : m?.[4] ? 5 : 4 }, (_, i) =>
      pick(m?.[i], i >= 5 ? 6 : 3),
    ),
    m?.[7],
  )
function vote(grid) {
  const counts = Array(trackOrder.length).fill(0)
  for (const p of grid) if (!p.bot) counts[p.vote]++
  return grid.find((p) => !p.bot && counts[p.vote] === Math.max(...counts)).vote
}
export { clean, cleanBots, pick, kit, vote }
