import * as T from 'three'
import { colors } from './mastery.js'
import { box, surface, combine, torus, sphere } from './parts.js'

const kit = new Map()
const gold = surface(0xffc441, 0.24, 0.68, { emissive: 0xff9200, emissiveIntensity: 0.33 })
const ink = surface(0x17203c, 0.28, 0.4)
function shape(id) {
  if (kit.has(id)) return kit.get(id)
  const color = surface(colors[id], 0.23, 0.36, { emissive: colors[id], emissiveIntensity: 0.19 })
  const wing = new T.Group(),
    scarf = new T.Group(),
    crown = new T.Group()
  // A cantilevered upper plane and swept tips, sized for each silhouette.
  const spread = [0.82, 0.91, 0.78, 0.86, 0.76, 0.9, 0.8, 0.83, 0.92, 0.88][id]
  const rake = [0.32, 0.11, 0.06, 0.44, -0.12, 0.21, 0.15, 0, 0.36, 0.26][id]
  for (const side of [-1, 1]) {
    box(wing, ink, side * 0.314, 0.756, 0.94, 0.05, 0.31, 0.083, 0.012, 0.26)
    box(
      wing,
      color,
      side * spread * 0.495,
      0.878,
      0.983,
      spread + 0.05,
      0.054,
      0.195,
      0.021,
      -0.13,
      -side * rake * 0.33,
      side * 0.055,
    )
    box(wing, ink, side * spread, 0.956, 1, 0.043, 0.196, 0.249, 0.018, -0.24, 0, -side * rake)
    box(wing, gold, side * spread, 0.997, 1, 0.053, 0.034, 0.23, 0.013, -0.24, 0, -side * rake)
  }
  torus(scarf, color, 0, 0, 0, 0.288, 0.066, 0, Math.PI / 2, 20)
  torus(scarf, gold, 0, 0.038, 0, 0.293, 0.024, 0, Math.PI / 2, 20)
  for (const s of [-1, 1]) {
    box(scarf, color, s * 0.17, -0.051, 0.374, 0.142, 0.04, 0.4, 0.008, 0.24, 0.38 * s)
    box(scarf, gold, s * 0.218, -0.082, 0.5, 0.147, 0.047, 0.039, 0.008, 0.24, 0.38 * s)
  }
  torus(crown, gold, 0, 0, 0, 0.16, 0.032, 0, Math.PI / 2, 18)
  for (let j = 0; j < 6; j++) {
    const a = (j * Math.PI) / 3
    const spike = new T.Mesh(new T.ConeGeometry(0.082, 0.16, 5), gold)
    spike.position.set(0.156 * Math.cos(a), 0.077, 0.156 * Math.sin(a))
    crown.add(spike)
    sphere(crown, color, spike.position.x, 0.147, spike.position.z, 0.032, 0.033, 0.032, 6)
  }
  const forms = [combine(wing), combine(scarf), combine(crown)]
  kit.set(id, forms)
  return forms
}
function add(group, id, index) {
  const mesh = shape(id)[index].clone()
  group.add(mesh)
  return mesh
}
export function kartGear(group, id, level, t) {
  const data = group.userData
  if (data.wing && data.wingId !== id) {
    data.body.remove(data.wing)
    data.wing = null
  }
  if (level >= 2 && !data.wing) {
    data.wing = add(data.body, id, 0)
    data.wingId = id
  }
  if (data.wing) data.wing.visible = level >= 2
  if (level >= 5 && data.hub) {
    data.hub.emissive.setHSL((id * 0.137 + t * 0.145) % 1, 0.93, 0.31)
    data.hub.color.setHSL((id * 0.137 + t * 0.145 + 0.09) % 1, 0.82, 0.57)
  }
}
export function driverGear(group, id, level, t) {
  const data = group.userData
  if (data.trimId !== id) {
    if (data.scarf) group.remove(data.scarf)
    if (data.coronet) group.remove(data.coronet)
    data.trimId = id
    data.scarf = data.coronet = null
  }
  if (level >= 3 && !data.scarf) data.scarf = add(group, id, 1)
  if (level >= 6 && !data.coronet) data.coronet = add(group, id, 2)
  if (data.scarf) {
    data.scarf.visible = level >= 3
    data.scarf.position.copy(data.band.position)
    data.scarf.position.y -= 0.031
    data.scarf.rotation.x = 0.12 * Math.sin(9 * t)
  }
  if (data.coronet) {
    data.coronet.visible = level >= 6
    const [x, y, z] = [0, [0.53, 0.62, 0.45, 0.54, 0.57, 0.56, 0.51, 0.48, 0.46, 0.57][id], -0.074]
    data.coronet.position
      .set(x, y + 0.014 * Math.sin(t * 3), z)
      .applyQuaternion(data.head.quaternion)
      .add(data.head.position)
    data.coronet.quaternion.copy(data.head.quaternion)
  }
}
