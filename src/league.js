// Online seasons and daily events roll over at midnight UTC.
export const dayAt = (ms) => Math.floor(ms / 86400000)
export const seasonAt = (ms) => new Date(ms).toISOString().slice(0, 7)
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
export const medals = ['Grid rookie', 'Pole position', 'Daybreak']
export const prizes = ['Polar suit', 'Solar flare wrap', 'Daybreak wrap']
export const earned = (p) => [p.races >= 5, p.wins > 0, !!p.dailyFinishes]
export const finishes = [
  ['#53155a', '#ff962e'],
  ['#133d68', '#60ffce'],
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
