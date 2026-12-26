// Thin, tapered ribbons and a soft core let an impact read at phone scale.
// Both shapes use the same instance color path as the kart and weapon pools.
import * as T from 'three'

export function sweepGeometry() {
  const positions = [],
    colors = [],
    indices = []
  for (let i = 0; i <= 20; i++) {
    const u = i / 20
    const a = 2.7 * u
    const w = Math.sin(Math.PI * u) ** 0.7 * (0.24 + 0.76 * u)
    for (let edge = -1; edge <= 1; edge++) {
      const r = 1 + edge * 0.072 * w
      positions.push(Math.cos(a) * r, edge * w * 0.056, Math.sin(a) * r)
      const value = edge ? 0.7 : 2.1
      colors.push(value, value, value, Math.sqrt(w))
    }
    if (i) for (let j = i * 3 - 3; j < i * 3 - 1; j++) indices.push(j, j + 1, j + 3, j + 1, j + 4, j + 3)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 4))
  g.setIndex(indices)
  return g
}

export const sweepMaterial = () =>
  new T.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    side: T.DoubleSide,
    depthWrite: false,
    forceSinglePass: true,
  })

// One soft radial falloff for muzzle fire, glowing embers and landing dust.
// Vertex alpha avoids sampled textures and fragment noise on mobile.
export function flareGeometry() {
  const g = new T.CircleGeometry(1, 10)
  const colors = []
  for (let i = 0; i < g.attributes.position.count; i++) colors.push(1, 1, 1, i ? 0 : 0.9)
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 4))
  return g
}
