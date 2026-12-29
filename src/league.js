// Online seasons and daily events roll over at midnight UTC.
export const dayAt = (ms) => Math.floor(ms / 86400000)
export const opening = Date.UTC(2027, 0, 1)
export const openingEnd = opening + 7 * 86400000
export const firstGrid = opening + 20 * 3600000
export const seasonEnd = Date.UTC(2027, 1, 1)
export const isOpening = (ms) => ms >= opening && ms < openingEnd
// Preserve existing placements and streaks through January.
export const seasonAt = (ms) =>
  ms >= opening && ms < seasonEnd ? '2026-12' : new Date(ms).toISOString().slice(0, 7)
export const seasonLabel = (ms) =>
  seasonAt(ms) === '2026-12' ? 'Season 1 · Ends Feb 1 UTC' : 'Season · ' + seasonAt(ms)
export const quickOffer = (r) =>
  r.kind === 'ranked' && !r.epoch && !r.startAt && r.members.length === 1 && r.now() - r.joined >= 30000
export const dailyTrack = (ms) => dayAt(ms) % 12
export const tiers = ['Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond', 'Master', 'Legend']
export const thresholds = [0, 800, 1100, 1400, 1700, 2000, 2400]
export const tier = (rating) => thresholds.findLastIndex((min) => rating >= min)
export const rankName = (p) => (p?.races >= 5 ? tiers[tier(p.rating)] : 'Placement')
export const signals = ['👋 Hey!', '🔥 Nice drift!', '😮 How?!', '🏁 GG!', '⚡ Rematch?']
export const flags = [
  '🏁',
  '🚩',
  '🇺🇸',
  '🇨🇦',
  '🇲🇽',
  '🇧🇷',
  '🇦🇷',
  '🇬🇧',
  '🇮🇪',
  '🇫🇷',
  '🇩🇪',
  '🇪🇸',
  '🇮🇹',
  '🇵🇹',
  '🇳🇱',
  '🇸🇪',
  '🇵🇱',
  '🇺🇦',
  '🇮🇳',
  '🇯🇵',
  '🇰🇷',
  '🇨🇳',
  '🇵🇭',
  '🇮🇩',
  '🇦🇺',
  '🇳🇿',
  '🇿🇦',
  '🇳🇬',
]
export const medals = ['Grid rookie', 'Pole position', 'Daybreak', 'Founder']
export const prizes = ['Polar suit', 'Solar flare wrap', 'Daybreak wrap', 'Founder’s wrap']
export const earned = (p) => [p.races >= 5, p.wins > 0, !!p.dailyFinishes, !!p.founder]
export const finishes = [
  ['#53155a', '#ff962e'],
  ['#133d68', '#60ffce'],
  ['#162244', '#ffb12a'],
]

// One integer per physics tick. Both runtimes steer with the same precision.
// No client-supplied positions, pickups, boosts or times in a competitive run.
const keys = ['gas', 'brake', 'drift', 'trick', 'touch', 'driftAssist']
export function encodeInput(input) {
  return keys.reduce(
    (n, k, i) => n + (input[k] ? 256 << i : 0),
    127 + Math.round(Math.max(-1, Math.min(1, input.steer || 0)) * 127),
  )
}
export function decodeInput(n) {
  const input = { steer: ((n & 255) - 127) / 127 }
  keys.forEach((k, i) => (input[k] = !!(n & (256 << i))))
  return input
}
export function seedRun(car) {
  Object.assign(car, { d: -5, x: 0, trial: true, launched: true, competitive: true })
  return car
}
