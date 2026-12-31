// Sunset Key. Coordinates are in metres. Physics, meshes and radar share
// the same landmarks, so a lip or barrier is never just decoration.
export const arenaName = 'Sunset Key'
export const radius = 56
export const limit = 105
export const weaponNames = ['', 'Boomerang', 'Mine', 'Pulse', 'Ram']
export const maxShots = 32
export const circle = Math.PI * 2
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
export const turn = (a) => Math.atan2(Math.sin(a), Math.cos(a))
export const bearing = (x, z) => Math.atan2(x, -z)
export const polar = (a, r) => ({ x: Math.sin(a) * r, z: -Math.cos(a) * r })
const ring = (n, offset, f) => Array.from({ length: n }, (_, i) => f(((i + offset) * circle) / n, i))

// Staggered, round safety islands leave a clear run into the bowl from
// every starting pad. Loop around one to break line of fire.
export const towers = ring(4, 0.25, (a) => ({ ...polar(a, 24), r: 3.9 }))
export const pads = ring(4, 0, (a) => ({ ...polar(a, 14.5), a }))
export const drops = [
  ...ring(8, 0, (a, i) => polar(a, 31 + (i % 3) * 1.5)),
  ...ring(7, 0.5, (a, i) => polar(a, 45 + (i % 3) * 2)),
  ...ring(4, 0.25, (a) => polar(a, 13.5)),
  ...ring(4, 0.05, (a) => polar(a, 23)),
  { x: 0, z: 0 },
]
function smooth(v) {
  v = clamp(v, 0, 1)
  return v * v * (3 - 2 * v)
}
export function ground(x, z) {
  const d = Math.sqrt(x * x + z * z)
  // Bank the perimeter and lift its east and west turns into rolling hills.
  const crest = smooth((d - 29) / 14) * (2.7 + 3.2 * smooth((Math.abs(x) - 14) / 26))
  const bank = smooth((d - 46) / 13) * 2.4
  const hill = 3.8 * smooth((17 - d) / 13)
  const saddle =
    2.3 * smooth((14 - Math.abs(Math.abs(x) - 17)) / 13) * smooth((14 - Math.abs(Math.abs(z) - 17)) / 13)
  return crest + bank + hill + saddle
}
export function blocked(a, b, margin = 0) {
  const dx = b.x - a.x,
    dz = b.z - a.z
  for (const tower of towers) {
    const tx = tower.x - a.x,
      tz = tower.z - a.z
    const k = clamp((tx * dx + tz * dz) / (dx * dx + dz * dz || 1), 0, 1)
    if ((tx - k * dx) ** 2 + (tz - k * dz) ** 2 < (tower.r + margin) ** 2) return true
  }
  return false
}
