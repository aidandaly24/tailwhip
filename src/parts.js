import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
export const V = (...a) => new T.Vector3(...a),
  pi = Math.PI
export function canvas(w, h, paint) {
  let el = document.createElement('canvas')
  el.width = w
  el.height = h
  paint(el.getContext('2d'), w, h)
  let tex = new T.CanvasTexture(el)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}
export function surface(color, roughness = 0.55, metalness = 0.08, extra = {}) {
  return new T.MeshStandardMaterial({ color, roughness, metalness, ...extra })
}
export function place(parent, geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  let obj = new T.Mesh(geo, m)
  obj.position.set(x, y, z)
  obj.rotation.set(rx, ry, rz, 'YXZ')
  obj.castShadow = obj.receiveShadow = true
  parent.add(obj)
  return obj
}
export function box(parent, m, x, y, z, w, h, l, r = 0, ...angles) {
  return place(
    parent,
    r ? new RoundedBoxGeometry(w, h, l, 2, r) : new T.BoxGeometry(w, h, l),
    m,
    x,
    y,
    z,
    ...angles,
  )
}
export function sphere(parent, m, x, y, z, w, h, l, detail = 20) {
  let geo = new T.SphereGeometry(1, detail, Math.ceil(detail * 0.65))
  geo.scale(w, h, l)
  return place(parent, geo, m, x, y, z)
}
export function rod(parent, m, r, a, b, n = 12, r2 = r) {
  let q = V(...a),
    p = V(...b),
    seg = p.clone().sub(q),
    center = p.add(q).multiplyScalar(0.5)
  let mesh = place(parent, new T.CylinderGeometry(r2, r, seg.length(), n), m, ...center.toArray())
  mesh.quaternion.setFromUnitVectors(V(0, 1, 0), seg.normalize())
  return mesh
}
export function torus(g, m, x, y, z, r, b, ry = 0, rx = 0, n = 48) {
  return place(g, new T.TorusGeometry(r, b, 10, n), m, x, y, z, rx, ry)
}
export function combine(group) {
  const bins = new Map()
  for (const obj of [...group.children]) {
    if (!obj.isMesh || obj.userData.keep) continue
    obj.updateMatrix()
    let geom = obj.geometry.index ? obj.geometry.toNonIndexed() : obj.geometry
    geom.applyMatrix4(obj.matrix)
    const data = bins.get(obj.material) || []
    data.push(geom)
    bins.set(obj.material, data)
    group.remove(obj)
  }
  for (const [m, geos] of bins) {
    let combined = mergeGeometries(geos)
    place(group, combined, m)
    geos.forEach((g) => g.dispose())
  }
  return group
}
export function lettering(text, ink = '#fff', base = '', s = 1) {
  const map = canvas(512, 200, (c, w, h) => {
    if (base) {
      c.fillStyle = base
      c.fillRect(0, 0, w, h)
    }
    c.translate(w / 2, h / 2)
    c.scale(s, 1)
    c.font = 'italic 800 184px Condensed, sans-serif'
    c.fillStyle = ink
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText(text, 0, -7, (w - 22) / s)
  })
  return surface(0xffffff, 0.34, 0.1, { map, alphaTest: 0.35, side: T.DoubleSide })
}
