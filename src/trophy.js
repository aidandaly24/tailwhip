import * as T from 'three'
import { box, rod, sphere, place, surface, combine } from './parts.js'
import { road } from './courses.js'

// An actual miniature motorized trophy shares the road, lighting and shadows.
export function runawayTrophy(scene) {
  const root = new T.Group()
  root.visible = false
  scene.add(root)
  const metal = surface(0xffb213, 0.26, 0.72, { emissive: 0xb45302, emissiveIntensity: 0.23 })
  const trim = surface(0xfff2ad, 0.23, 0.43)
  const tire = surface(0x171427, 0.49, 0.12)
  const orange = surface(0xfb3713, 0.36, 0.29)
  const led = surface(0x66faff, 0.28, 0.12, { emissive: 0x45ffff, emissiveIntensity: 2.42 })
  const cup = new T.Group()
  root.add(cup)
  box(root, orange, 0, 0.24, 0, 0.8, 0.25, 0.9, 0.09)
  box(root, tire, 0, 0.39, 0, 0.54, 0.18, 0.48, 0.025)
  box(root, led, 0, 0.23, -0.46, 0.49, 0.072, 0.029)
  for (const side of [-1, 1]) {
    for (const axle of [-0.29, 0.29]) {
      place(
        root,
        new T.CylinderGeometry(0.21, 0.21, 0.16, 16),
        tire,
        0.425 * side,
        0.215,
        axle,
        0,
        0,
        Math.PI / 2,
      )
      place(
        root,
        new T.CylinderGeometry(0.102, 0.102, 0.17, 10),
        metal,
        0.427 * side,
        0.215,
        axle,
        0,
        0,
        Math.PI / 2,
      )
    }
    place(cup, new T.TorusGeometry(0.204, 0.048, 8, 16), metal, 0.418 * side, 1.156, 0).scale.y = 1.15
  }
  rod(cup, metal, 0.21, [0, 0.426, 0], [0, 0.705, 0], 14, 0.08)
  rod(cup, metal, 0.16, [0, 0.657, 0], [0, 0.815, 0], 16, 0.32)
  rod(cup, metal, 0.29, [0, 0.79, 0], [0, 1.39, 0], 22, 0.47)
  place(cup, new T.TorusGeometry(0.46, 0.047, 9, 26), trim, 0, 1.396, 0, Math.PI * 0.5)
  box(cup, tire, 0, 1.08, -0.391, 0.21, 0.35, 0.084, 0.02, -0.3)
  box(cup, trim, 0, 1.102, -0.429, 0.074, 0.251, 0.038, 0, -0.3)
  sphere(root, tire, 0, 0.016, 0, 0.57, 0.016, 0.7, 12).castShadow = false
  // A rear brake lamp and twin cyan exhaust rings read at chase distance.
  box(root, orange, 0, 0.255, 0.455, 0.52, 0.085, 0.055)
  for (const s of [-1, 1]) {
    place(root, new T.TorusGeometry(0.093, 0.023, 6, 12), led, s * 0.21, 0.19, 0.49)
    sphere(root, led, s * 0.21, 0.19, 0.488, 0.052, 0.052, 0.13, 9)
  }
  combine(cup)
  combine(root)
  return (shot, reduced) => {
    root.visible =
      !!shot && (shot.chase || (shot.wide && ((shot.index === 0 && !shot.ending) || shot.index === 4)))
    if (!root.visible) return
    const t = shot.clock
    if (shot.chase) {
      const side = reduced ? 0 : Math.sin(t * 2.05) * 0.62
      const lift = reduced ? 0 : 0.16 * Math.sin(t * 4.55) + Math.min(14, shot.pop * shot.pop * 0.0017)
      const r = road(shot.d, shot.x + side, 1.86 + lift)
      root.position.copy(r.p)
      root.rotation.set(r.pitch + 0.11, r.yaw + (reduced ? 0 : 0.13 * Math.sin(t * 3)), side * 0.31, 'YXZ')
      root.scale.setScalar(0.74)
      cup.rotation.z = reduced ? 0 : Math.sin(t * 13) * 0.08
      return
    }
    const p = shot.index === 0 ? Math.max(0, (t - 0.5) / 4) : 0
    const z = reduced || shot.ending ? 5 : shot.index === 0 ? 1.5 + 8 * p * p : 5.54
    const r = road(z, reduced ? 0 : 0.16 * Math.sin(t * 3))
    root.position.copy(r.p)
    root.rotation.set(r.pitch, r.yaw + (reduced ? 0 : 0.14 * Math.sin(t * 4)), 0, 'YXZ')
    cup.rotation.z = reduced ? 0 : Math.sin(t * 13) * 0.062
    root.scale.setScalar(shot.ending ? 0.71 : 0.81)
  }
}
