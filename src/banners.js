import { PlaneGeometry, DynamicDrawUsage } from 'three'

// All banners on a course reuse one displaced mesh. The two free edges
// respond to gusts with a slight phase difference. The pole stays fixed.
export function pennant(compact) {
  const n = compact ? 6 : 12
  const mesh = new PlaneGeometry(1, 1, n, 2)
  const pos = mesh.attributes.position.setUsage(DynamicDrawUsage)
  const velocity = new Float32Array(pos.count)
  let last = -Infinity
  function update(time, still) {
    if ((last === time && !still) || (still && last === -Infinity)) return
    const dt = time - last
    if (still || dt < 0 || dt > 0.25) {
      for (let i = 0; i < pos.count; i++) pos.setZ(i, 0)
      velocity.fill(0)
      last = still ? -Infinity : time
    } else {
      const ticks = Math.floor(dt * 60 + 1e-7)
      if (ticks === 0) return
      for (let step = 0; step < ticks; step++) {
        last += 1 / 60
        for (let i = 0; i < pos.count; i++) {
          const y = pos.getY(i)
          if (y === 0) continue
          const x = pos.getX(i)
          const gust = 0.058 * Math.sin(last * 5.4 + x * 6 + y) + 0.031 * Math.sin(last * 8.3 + x * 13)
          const z = pos.getZ(i)
          velocity[i] += ((gust - z) * 142 - velocity[i] * 13) / 60
          pos.setZ(i, z + velocity[i] / 60)
        }
      }
    }
    pos.needsUpdate = true
    mesh.computeVertexNormals()
  }
  return { mesh, update }
}
