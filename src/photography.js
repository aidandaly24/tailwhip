import { Vector3 } from 'three'

// Each row pairs the HDR grade with the local climate. Keep the day tracks
// luminous without bleaching the lines on the road or the driver silhouettes.
const looks = [
  [0.96, 0.076, 0.50, 0.095, 0.071, 0xffe4c1],
  [1.06, 0.139, 1.00, 0.160, 0.041, 0x9cb8ff],
  [0.97, 0.080, 0.90, 0.103, 0.101, 0xffeccd],
  [1.06, 0.092, 0.31, 0.189, 0.144, 0xffe8a8],
  [1.01, 0.119, 0.68, 0, 0, 0x9bb6ff],
  [1.03, 0.128, 0.17, 0.161, 0.071, 0xff8256],
  [1.02, 0.112, 0.67, 0.156, 0.092, 0xffaf98],
  [1.02, 0.112, 0.34, 0.190, 0.120, 0xffba6e],
  [1.03, 0.119, 0.66, 0.205, 0.138, 0x6eedff],
  [0.985, 0.055, 0.03, 0.087, 0.067, 0xffcf9b],
  [1.03, 0.124, 0.73, 0.138, 0.045, 0x9ed3ff],
  [0.96, 0.073, 0.65, 0.112, 0.096, 0xffefcf],
].map(([exposure, bloom, polish, mist, shafts, tint]) =>
  Object.freeze({ exposure, bloom, polish, mist, shafts, tint }),
)
export const profile = (id) => looks[id] ?? looks[0]

export function shutter(speed, boost, dt, reduced) {
  if (reduced) return 0
  const t = Math.max(0, Math.min(1, (speed - 8) / 35))
  return Math.min(0.44, (0.0042 + (boost ? 0.0018 : 0)) / Math.max(0.008, dt)) * t * t * (3 - 2 * t)
}

// Snap along the light camera's axes so the projected grid stays fixed
// while the kart moves. The same offset must apply to the light and target.
const key = new Vector3(46, 36, -38)
const right = new Vector3().crossVectors(new Vector3(0, 1, 0), key).normalize()
const up = new Vector3().crossVectors(key, right).normalize()
export function stabilizeSun(sun, focus) {
  const p = sun.target.position.copy(focus)
  const texel = (sun.shadow.camera.right - sun.shadow.camera.left) / sun.shadow.mapSize.x
  for (const axis of [right, up]) {
    const d = focus.dot(axis)
    p.addScaledVector(axis, Math.round(d / texel) * texel - d)
  }
  sun.position.copy(p).add(key)
  sun.target.updateMatrixWorld()
}
