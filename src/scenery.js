import { sites } from './sector-plan.js'
import { districts, buildObstacle, animateObstacle } from './districts.js'
import { formation, relief } from './landforms.js'
import * as T from 'three'
import { pi, canvas, box, rod, torus, place, sphere, surface, combine } from './parts.js'
import { courseId, L, road, hazards, hazardAt, branchWidth } from './courses.js'

function lit(color, amount = 1.5) {
  const mat = surface(color, 0.38, 0.12, { emissive: color, emissiveIntensity: amount })
  mat.userData.noShadow = true
  return mat
}
export function scenery(c) {
  const id = courseId
  const updates = []
  const cone = new T.CylinderGeometry(0.29, 0.51, 1, c.compact ? 6 : 9)
  // Keep props clear of other pieces of the circuit, including shortcut entrances.
  const path = Array.from({ length: 320 }, (_, i) => {
    const d = (i * L) / 320
    return [road(d).p, Math.max(branchWidth(d, 1), branchWidth(d, -1))]
  })
  function clear(p, r = 1) {
    return path.every(([q, w]) => (q.x - p.x) ** 2 + (q.z - p.z) ** 2 > (r + 8 + w) ** 2)
  }
  const context = { ...c, id, updates, cone, clear }
  // Race cameras are already current at track.update. One shared frustum
  // for compact scenery, including changes of lens and the rear camera.
  if (c.compact) {
    const clip = new T.Matrix4()
    const view = new T.Frustum()
    context.view = view
    updates.push((time, camera) => {
      view.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    })
  }
  if (id === 0) alpine(context)
  if (id === 1) harbor(context)
  if (id === 2) beach(context)
  if (id === 3) forest(context)
  if (id === 4) space(context)
  if (id === 5) volcano(context)
  if (id >= 6) districts(context)
  if ([1, 2, 5, 10].includes(id)) sea(context)
  if ([0, 3, 6, 7, 8, 9].includes(id)) highlands(context)
  if (id === 0) resort(context)
  if (id === 2) marina(context)
  if (id === 3) glade(context)
  plantBanks(context)
  audience(context)
  obstacles(context)
  return (t, camera, hide) => {
    for (const update of updates) update(t, camera, hide)
  }
}
// Keep the original tessellation, shared normals and one draw. Only repack
// the index buffer when a tile enters or leaves the camera's field of view.
function tileSurface(mesh, view, updates) {
  if (!view) return
  const geometry = mesh.geometry
  const { widthSegments: nx, heightSegments: nz } = geometry.parameters
  const position = geometry.attributes.position
  const index = geometry.index.setUsage(T.DynamicDrawUsage)
  const tiles = []
  const point = new T.Vector3()
  mesh.updateMatrix()
  for (let z = 0; z < nz; z += 6) {
    for (let x = 0; x < nx; x += 6) {
      const width = Math.min(6, nx - x)
      const depth = Math.min(6, nz - z)
      const bounds = new T.Box3()
      const indices = new Uint16Array(width * depth * 6)
      for (let row = 0; row <= depth; row++) {
        const first = ((z + row) * nx + x) * 6
        if (row < depth) indices.set(index.array.subarray(first, first + width * 6), row * width * 6)
        for (let col = 0; col <= width; col++)
          bounds.expandByPoint(point.fromBufferAttribute(position, (z + row) * (nx + 1) + x + col))
      }
      // Include animated wave displacement, camera jitter and tile seams.
      bounds.applyMatrix4(mesh.matrix).expandByScalar(1.5)
      tiles.push({ bounds, indices, visible: true })
    }
  }
  updates.push((time, camera, hidden) => {
    let dirty = false
    for (const tile of tiles) {
      const visible = hidden || view.intersectsBox(tile.bounds)
      if (tile.visible !== visible) {
        tile.visible = visible
        dirty = true
      }
    }
    if (!dirty) return
    let count = 0
    for (const tile of tiles) {
      if (!tile.visible) continue
      index.array.set(tile.indices, count)
      count += tile.indices.length
    }
    geometry.setDrawRange(0, count)
    if (count) {
      index.clearUpdateRanges()
      index.addUpdateRange(0, count)
      index.needsUpdate = true
    }
  })
}
// Rolling ground fills the long views across the valley. The signed distance
// to the racing surface keeps both the road and the shoulders unobstructed.
function highlands({ scene, center, random, tree, plane, instance, grass, id, updates, view }) {
  const nx = 90,
    nz = 80
  const ground = new T.PlaneGeometry(720, 640, nx, nz)
  ground.rotateX(-pi / 2)
  ground.translate(id === 6 || id === 8 ? -155 : 135, 0, -30)
  const { position, uv } = ground.attributes
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      z = position.getZ(i)
    let best = Infinity,
      base = -2
    for (const p of center) {
      const ds = (p.x - x) ** 2 + (p.z - z) ** 2
      if (ds < best) {
        best = ds
        base = p.y
      }
    }
    const d = Math.sqrt(best)
    const wave =
      Math.sin(0.055 * x + 0.021 * z) +
      0.6 * Math.cos(z * 0.095 - x * 0.013) +
      0.48 * Math.sin(x * 0.14 + z * 0.11)
    const spread = Math.min(1, Math.max(0, (d - 22) / 38))
    const hill = spread * (12 + 5.6 * wave) + Math.max(0, d - 62) * 0.087
    const terrace = id === 0 && x > 14 && x < 45 && z > -20 && z < 24
    const y = base - 3 - Math.max(0, 22 - d) * 0.78 + (terrace ? 0 : hill)
    position.setY(i, y)
    uv.setXY(i, x * 0.049, z * 0.049)
    if (
      id < 6 &&
      d > 25 &&
      d < 140 &&
      random() < (id === 0 ? 0.57 : 0.37) &&
      !(x > 15 && x < 39 && z > -23 && z < 26)
    ) {
      const h = 4.5 + random() * 10
      for (let j = 0; j < 2; j++)
        instance(tree, x, y + h * 0.34, z, 0, j * pi * 0.5 + x, h * 0.48, h, 1, plane)
    }
  }
  ground.computeVertexNormals()
  const terrain = place(scene, ground, grass)
  terrain.castShadow = false
  tileSurface(terrain, view, updates)
}
// Shared instance colors let every chalet, mast and handrail batch with the static props.
function builder({ instance, paint }) {
  return (x, y, z, a = 0, k = 1) =>
    (color, dx, dy, dz, w, h, l, roll = 0, shape = null, pitch = 0) => {
      const c = Math.cos(a),
        s = Math.sin(a)
      instance(
        paint,
        x + k * (dx * c + dz * s),
        y + k * dy,
        z + k * (dz * c - dx * s),
        pitch,
        a,
        k * w,
        k * h,
        k * l,
        shape,
        roll,
        color,
      )
    }
}
function resort(c) {
  const { instance, tree, plane, scene, updates, clear } = c
  const local = builder(c)
  const snow = 0xe7f7fe,
    cedar = 0x813f20,
    red = 0xd4240c,
    ebony = 0x342825
  const lodges = [
    [33, -1.12, 7, -2.21, 0.87],
    [33, -1.4, -11, -2.03, 0.7],
    [-19, -2, -45, 1.13, 0.91],
    [21, -2, -68, -1.14, 1.11],
    [-29, 1, -81, 1.02, 0.87],
  ]
  for (const [x, y, z, a, k] of lodges) {
    const part = local(x, y, z, a, k)
    part(0xe4d0a5, 0, 0.2, 0, 10, 6.3, 8)
    part(cedar, 0, 4, 0, 10.2, 3.64, 8.1)
    for (let j = 0; j < 4; j++) part(cedar, 0, 5.77 + j * 0.58, 0, 9.8 - 2.15 * j, 0.74, 8)
    for (let side of [-1, 1]) {
      part(ebony, side * 2.98, 6.58, 0, 7, 0.45, 10, -side * 0.48)
      part(snow, side * 2.98, 6.87, 0, 7, 0.24, 10.02, -side * 0.48)
      part(ebony, side * 4.77, 2.18, 4.15, 0.24, 7.1, 0.23)
    }
    part(ebony, 2.63, 7.4, 1.88, 1, 2.88, 1)
    part(snow, 2.63, 8.86, 1.88, 1.25, 0.24, 1.25)
    part(new T.Color(2.92, 1.22, 0.39), 0, 6.37, 4.05, 1.5, 0.78, 0.12)
    for (let j = -1; j <= 1; j++) {
      for (let level of [1.47, 4.18]) {
        part(ebony, j * 3, level, 4.1, 1.9, 1.83, 0.15)
        part(new T.Color(2.65, 1.06, 0.28), j * 3, level, 4.2, 1.6, 1.56, 0.12)
        part(ebony, j * 3, level, 4.29, 0.085, 1.58, 0.12)
        part(ebony, j * 3, level, 4.29, 1.58, 0.11, 0.12)
        for (const s of [-1, 1]) part(red, j * 3 + s * 1.17, level, 4.16, 0.43, 1.88, 0.12)
      }
    }
    part(ebony, 0, 3.08, 4.55, 10.3, 0.3, 1.15)
    part(ebony, 0, 3.88, 5.07, 10.3, 0.16, 0.15)
    for (let b = -9; b <= 9; b++) part(cedar, b * 0.53, 3.52, 5.07, 0.23, 0.81, 0.14)
  }
  // Cableway and small red gondolas crossing above the first straight.
  const x0 = -68,
    x1 = 80
  const cable = (x) => 13.5 + x * 0.038 + 0.00093 * x * x
  const lineZ = -76
  for (let i = 0; i < 16; i++) {
    const a = x0 + (i * (x1 - x0)) / 16,
      b = x0 + ((i + 1) * (x1 - x0)) / 16
    const span = local((a + b) * 0.5, (cable(a) + cable(b)) * 0.5, lineZ)
    span(
      ebony,
      0,
      0,
      0,
      Math.hypot(b - a, cable(b) - cable(a)) + 0.05,
      0.18,
      0.18,
      Math.atan2(cable(b) - cable(a), b - a),
    )
  }
  for (const x of [x0, x1]) {
    const tower = local(x, cable(x), lineZ)
    tower(ebony, 0, -10, 0, 0.81, 21, 0.8)
    tower(ebony, 0, 0.16, 0, 1.23, 0.6, 6)
    tower(red, 0, 0.5, 0, 1.36, 0.26, 6.2)
  }
  const cars = new T.InstancedMesh(new T.BoxGeometry(), surface(0xffffff, 0.39, 0.25), 7 * 5)
  cars.frustumCulled = false
  cars.castShadow = false
  scene.add(cars)
  const shapes = [
    [ebony, -0.56, 0.142, 1.23, 0.19],
    [red, -1.24, 3.26, 0.39, 2.73],
    [0x21334a, -2.06, 3, 1.36, 2.52],
    [red, -3.05, 3.24, 0.84, 2.69],
    [snow, -2.73, 3.28, 0.17, 2.73],
  ]
  for (let i = 0; i < cars.count; i++) cars.setColorAt(i, new T.Color(shapes[i % 5][0]))
  const matrix = new T.Matrix4()
  updates.push((time, cam) => {
    cars.visible = cam.position.distanceToSquared({ x: 0, y: 0, z: lineZ }) < 155 * 155
    if (!cars.visible) return
    for (let j = 0; j < 7; j++) {
      const x = x0 + ((time * 2.58 + j * 21.14 + 5) % (x1 - x0))
      for (let i = 0; i < 5; i++) {
        const [, dy, w, h, l] = shapes[i]
        cars.setMatrixAt(j * 5 + i, matrix.makeScale(w, h, l).setPosition(x, cable(x) + dy, lineZ))
      }
    }
    cars.instanceMatrix.needsUpdate = true
  })
}
function alpine({ prop, boulder, rock, random, white, cone, instance, clear }) {
  // A retaining wall and snow-capped rock face on the inside of the avalanche pass.
  for (let d = 65; d < L - 65; d += 7.6) {
    if (Math.sin(d * 0.029 - 0.91) < 0.24) continue
    const p = road(d, 14 + branchWidth(d, 1), -3).p
    if (!clear(p, 5)) continue
    const h = 9 + random() * 16
    instance(rock, p.x, p.y, p.z, 0, d, 10, h, 10, boulder)
    instance(white, p.x, p.y + h * 0.395, p.z, 0.013, d, 6.1, 3.95, 6, boulder)
  }
  for (let i = 0; i < 20; i++) {
    const d = L * 0.45 + i * 3.47
    for (const s of [-1, 1]) {
      prop(rock, d, s * 13.2, 1, 9.1, 13 + random() * 5, 8, 0, 0, boulder)
    }
  }
}
function harbor({ prop, instance, random, clear, steel, dark, plane, cone }) {
  const blue = lit(0x16baff, 3.4),
    pink = lit(0xff2288, 2.8),
    light = lit(0xffbb6a, 3)
  blue.userData.range = pink.userData.range = 244
  const towers = ['#7edcff', '#ff4e90', '#ffb355'].map((color, i) => {
    const windows = canvas(256, 1024, (ctx) => {
      ctx.fillStyle = '#000108'
      ctx.fillRect(0, 0, 256, 1024)
      for (let y = 5; y < 1012; y += 16) {
        const glow = random()
        for (let x = 5; x < 249; x += 12) {
          if (random() < 0.38) continue
          ctx.globalAlpha = 0.12 + 0.55 * glow + 0.28 * random()
          ctx.fillStyle = random() < 0.45 ? color : '#feeccc'
          ctx.fillRect(x, y, 8, 9)
        }
      }
      ctx.globalAlpha = 1
      ctx.fillStyle = color
      ctx.fillRect(0, 0, 3, 1024)
      ctx.fillRect(253, 0, 3, 1024)
      for (let n = 0; n < 2; n++) ctx.fillRect(0, n * 5, 256, 2)
    })
    const m = surface(0x23264b, 0.34, 0.38, {
      emissiveMap: windows,
      emissive: 0xfff6ff,
      emissiveIntensity: 2.4,
    })
    m.userData.range = 300
    return m
  })
  for (let s of [-1, 1]) {
    for (let d = 0; d < L; d += 19.7)
      for (let j = 0; j < 3; j++) {
        const p = road(d, (30 + 41 * j + 21 * random()) * s).p
        const w = 10 + random() * 17,
          h = (j === 0 ? 16 : 38) + random() * (j ? 94 : 43)
        if (!clear(p, w * 0.72)) continue
        const m = towers[Math.floor(random() * 3)]
        instance(m, p.x, -8 + h / 2, p.z, 0, 0, w, h, w)
        instance(dark, p.x, h - 7, p.z, 0, 0, w * 0.69, 3.5, w * 0.69)
        if (random() < 0.57) {
          instance(steel, p.x, h - 3, p.z, 0, 0, 0.26, 8, 0.26)
          instance(pink, p.x, h + 0.99, p.z, 0, 0, 0.74, 0.75, 0.74)
        }
      }
    for (let d = 0; d < L; d += 17.4) {
      prop(dark, d, 8.8 * s, 4.77, 0.21, 10, 0.21)
      prop(steel, d, 7.4 * s, 9.6, 3.3, 0.19, 0.27)
      prop(s > 0 ? pink : blue, d, 6.65 * s, 9.45, 2.1, 0.28, 0.69)
      prop(s > 0 ? pink : blue, d, 8.65 * s, 4.81, 0.088, 8.5, 0.12)
      prop(s > 0 ? blue : pink, d, 7.13 * s, 0.849, 0.08, 0.14, 8.3)
    }
    for (let d = 27; d < 118; d += 12) {
      prop(dark, d, 9.98 * s, 10, 1.83, 21, 1.12)
      prop(pink, d, 8.96 * s, 9.46, 0.27, 18, 0.62)
      prop(blue, d, 9.98 * s, 20.51, 2.1, 0.31, 1.2)
      if (s > 0) {
        prop(steel, d, 0, 17.3, 20.5, 0.53, 0.77)
        prop(blue, d, 0, 16.89, 20.5, 0.16, 0.77)
      }
      prop(steel, d, 7.62 * s, 14.48, 0.39, 7, 0.65, 0, 0, null, -s * 0.706)
    }
  }
  // Twin rows of lanterns flank the glass-fronted harbour bridge.
  for (let d = 18; d < L; d += 98) {
    if (branchWidth(d, -1) || branchWidth(d, 1)) continue
    for (const side of [-1, 1]) {
      prop(steel, d, side * 9, 5, 0.29, 10, 0.29)
      prop(steel, d, side * 7.6, 9.3, 3.1, 0.26, 0.26)
      for (let j = 0; j < 3; j++) {
        const x = side * (6.3 + j * 0.93),
          y = 8.38 - j * 0.75
        prop(steel, d, x, 9.2 - (9 - y) * 0.5, 0.07, 9 - y, 0.07)
        prop(j === 1 ? light : pink, d, x, y, 0.63, 1.1, 0.64, 0, 0, cone)
        prop(dark, d, x, y + 0.58, 0.58, 0.16, 0.58)
        prop(dark, d, x, y - 0.58, 0.75, 0.14, 0.75)
        prop(light, d, x, y - 0.96, 0.12, 0.72, 0.12)
      }
    }
  }
  for (let j = 0; j < 3; j++) {
    const d = 30 + j * 12
    for (const s of [-1, 1]) {
      prop(dark, d, 10 * s, 7.5, 2.1, 11, 2.2)
      for (let row = 0; row < 6; row++)
        prop(
          row < 3 ? blue : pink,
          d - 0.12,
          8.77 * s,
          3.3 + row * 1.27,
          1.15,
          0.42,
          1.48,
          0,
          0,
          null,
          -s * 0.52,
        )
    }
  }
  for (let i = 0; i < 14; i++) {
    const d = L * (0.414 + 0.008 * i)
    prop(dark, d, 0, 7.97, 19, 0.49, 3.78)
    prop(i % 2 ? blue : pink, d, 0, 7.68, 17.5, 0.14, 0.81)
    for (let s of [-1, 1]) prop(light, d, s * 7.28, 2.46, 0.16, 3.6, 0.13)
  }
}
function marina(c) {
  const { clear, instance, paint, random } = c
  const local = builder(c),
    hull = 0x184455
  const accents = [0xff6f14, 0xe91844, 0xffb520, 0x1ba6d2]
  // Curved storm jibs share a single double-sided sail pattern.
  let cloth = new T.BufferGeometry()
  cloth.setAttribute(
    'position',
    new T.Float32BufferAttribute([0, 0, 0, 1, 0.05, 0, 0.35, 0.37, 0.093, 0, 1, 0], 3),
  )
  cloth.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 0.35, 0.37, 0, 1], 2))
  cloth.setIndex([0, 1, 2, 0, 2, 3, 2, 1, 3, 2, 1, 0, 3, 2, 0, 3, 1, 2])
  cloth = cloth.toNonIndexed()
  cloth.computeVertexNormals()
  for (let i = 0; i < 31; i++) {
    const p = road((i * L) / 31, (i % 2 ? -1 : 1) * (36 + random() * 44)).p
    if (!clear(p, 10)) continue
    const tint = accents[i % 4],
      yaw = -0.25 + random() * 0.62,
      k = 0.77 + random() * 0.67,
      ship = local(p.x, -1, p.z, yaw, k)
    ship(hull, 0, 0.26, 0, 9.5, 1.29, 2.6)
    ship(0xfaf9dc, 0, 1.04, 0, 10, 0.44, 2.92)
    ship(0xfaf9dc, 0, 6, 0, 0.12, 11, 0.12)
    ship(tint, 0.08, 2, 0, 4.25, 9.3, 2.7, 0, cloth)
    local(p.x, -1, p.z, yaw + pi, k)(0xfaf9dc, 0.08, 2, 0, 3.37, 6.3, 2, 0, cloth)
    ship(tint, -0.71, 10.8, 0, 1.4, 0.66, 0.1)
  }
  const shade = new T.ConeGeometry(1, 1, 12, 1, true)
  for (let i = 0; i < 44; i++) {
    const d = 19 + (i * L) / 44,
      s = i % 4 < 2 ? 1 : -1
    const spot = road(d, s * (11.3 + branchWidth(d, s)))
    if (!clear(spot.p, 1)) continue
    const parasol = local(spot.p.x, spot.p.y, spot.p.z, spot.yaw)
    parasol(0xdfc798, 0, 0.9, 0, 0.135, 5, 0.135)
    parasol(accents[i % 4], 0, 2.92, 0, 2.58, 0.94, 2.58, 0, shade)
    parasol(0xfff1ca, 0, 3.19, 0, 1.61, 0.61, 1.61, 0, shade)
    parasol(0xdfc798, 0, 3.56, 0, 0.26, 0.32, 0.26)
    for (let j of [-1, 1]) {
      parasol(0xffc47a, j, 0.12, 0, 0.84, 0.15, 2)
      parasol(accents[i % 4], j, 0.49, 0.87, 0.84, 0.14, 1.2, 0, null, -1.09)
    }
  }
}
function glade(c) {
  const { prop, random, paint } = c
  const cap = new T.SphereGeometry(0.5, 8, 4, 0, 2 * pi, 0, pi / 2)
  const local = builder(c)
  for (let j = 0; j < 85; j++) {
    const d = (j * L) / 85
    for (const s of [-1, 1]) {
      const p = road(d, (9.1 + branchWidth(d, s) + random() * 1.25) * s, -0.4).p
      for (let k = 0; k < 3; k++) {
        const stem = local(p.x, p.y, p.z + k * 1.43, j, 0.64 + random() * 1.17)
        stem(0xffd397, 0, 0.65, 0, 0.32, 1.63, 0.32)
        stem(k === 1 ? 0xee8313 : 0xd32a09, 0, 1.36, 0, 2.21, 1.78, 2.21, 0.08, cap)
        stem(0xf4e599, 0, 2.18, 0, 0.64, 0.21, 0.68, 0, cap)
      }
    }
  }
}
function beach({
  scene,
  plane,
  prop,
  instance,
  cone,
  random,
  clear,
  rock,
  white,
  boulder,
  updates,
  compact,
}) {
  const trunk = surface(0x9e6334, 0.86, 0)
  // Each curved frond has a rib and two ranks of thin, tapered leaflets.
  const frond = new T.PlaneGeometry(1, 1, compact ? 2 : 4, compact ? 7 : 12)
  const pos = frond.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const t = pos.getY(i) + 0.5,
      x = pos.getX(i)
    pos.setXYZ(i, x, Math.sin(t * 2.89) * 0.183 - x * x * 0.24, t * 0.975)
  }
  frond.computeVertexNormals()
  const map = canvas(128, 384, (ctx, w, h) => {
    ctx.fillStyle = '#abc45a'
    ctx.fillRect(62, 0, 4, h)
    for (let y = 4; y < h; y += 6)
      for (let side of [-1, 1]) {
        let width = side * (8 + random() * 5 + 46 * Math.sin((y / h) * pi))
        ctx.fillStyle = ['#609701', '#3d811f', '#7ab02d', '#248046', '#85ad2e'][Math.floor(random() * 5)]
        ctx.beginPath()
        ctx.moveTo(64, y)
        ctx.lineTo(64 + width * 0.79, y - 9)
        ctx.lineTo(64 + width, y - 22 - random() * 13)
        ctx.lineTo(64 + width * 0.66, y - 3)
        ctx.lineTo(64, y + 9)
        ctx.fill()
      }
  })
  const green = surface(0xf1ff9a, 0.78, 0, {
    side: T.DoubleSide,
    map,
    alphaTest: 0.35,
    emissive: 0x6b8c26,
    emissiveMap: map,
    emissiveIntensity: 0.38,
  })
  trunk.userData.range = green.userData.range = 215
  for (let d = 0; d < L - 34; d += 13.4) {
    for (let side of [-1, 1]) {
      if (random() < 0.17) continue
      const p = road(d, (11 + random() * 5 + branchWidth(d, side)) * side, -1.61).p
      if (!clear(p, 1)) continue
      const h = 7 + random() * 8,
        a = random() * 6.28,
        lean = 0.34 * (random() - 0.25)
      instance(trunk, p.x, p.y + h * 0.5, p.z, lean, a, 0.61, h, 0.61, cone)
      const x = p.x + Math.sin(a) * h * 0.5 * Math.sin(lean),
        z = p.z + Math.cos(a) * h * 0.5 * Math.sin(lean)
      for (let j = 0; j < 10; j++) {
        const len = h * (0.26 + random() * 0.19)
        instance(
          green,
          x,
          p.y + h - 0.3,
          z,
          j * 0.081 - 0.27,
          j * 2.41 + a,
          len * 0.32,
          len,
          len,
          frond,
          random() * 0.28,
        )
      }
      if (side > 0 && d > L * 0.3 && d < L * 0.71)
        instance(rock, p.x, p.y + 1, p.z, 0.3, a, 5.7, 8.2, 6, boulder)
    }
  }
  const jet = surface(0xa5e9ff, 0.2, 0.04, {
    emissive: 0x88cdff,
    emissiveIntensity: 0.29,
    side: T.DoubleSide,
  })
  jet.userData.noShadow = true
  const foam = new T.SphereGeometry(1, 8, 5)
  const flow = canvas(256, 512, (ctx, w, h) => {
    ctx.fillStyle = '#2bacc8'
    ctx.fillRect(0, 0, w, h)
    for (let x = 0; x < w; x++) {
      ctx.fillStyle = '#075978'
      ctx.globalAlpha = 0.28 + 0.19 * Math.cos(x * 0.17) + 0.08 * Math.sin(x * 0.53)
      ctx.fillRect(x, 0, 1, h)
    }
    for (let i = 0; i < 560; i++) {
      ctx.globalAlpha = 0.12 + random() * 0.55
      ctx.fillStyle = '#fff'
      const x = random() * w,
        y = random() * h,
        l = random() * 150
      ctx.fillRect(x, y, random() * 2, l)
      ctx.fillRect(x, y - h, random() * 2, l)
    }
  })
  flow.wrapT = T.RepeatWrapping
  jet.map = jet.emissiveMap = flow
  // One continuous curtain from the shelf out to the spray at the toe.
  const curtain = new T.PlaneGeometry(1, 1, compact ? 14 : 24, 11)
  const water = curtain.attributes.position
  const lip = formation('karst', compact), cliff = limestone()
  headlands(clear, instance, cliff, lip)
  for (let i = 0; i < water.count; i++) {
    const x = water.getX(i), t = 0.5 - water.getY(i)
    const reach = 0.93 * Math.sin(t * pi / 2) ** 0.44 + 0.055 * Math.cos(23 * x) * t
    water.setXYZ(i, x * (0.73 + 0.25 * t), 1 - t * t + 0.009 * Math.cos(13 * x), reach)
  }
  curtain.computeVertexNormals()
  curtain.userData.cascade = true
  for (const f of [0.081, 0.346, 0.575, 0.831]) {
    const d = L * f
    const { p, yaw } = road(d, 17.2 + branchWidth(d, 1), -0.1)
    const height = 12.8 + 1.66 * Math.cos(f * 30)
    for (let j = -2; j <= 2; j++) {
      const rise = j === 0 ? height + 0.31 : height * (0.96 + random() * 0.42)
      const pos = road(d + j * 5, 19.5 + branchWidth(d + j * 5, 1), -1).p
      if (clear(pos, 7)) instance(cliff, pos.x, pos.y, pos.z, 0, j * 1.41, 12, rise + 1.2, 14, lip)
    }
    instance(jet, p.x, p.y, p.z, 0, yaw - pi / 2, 13, height, 7.35, curtain)
    for (let j = -6; j <= 6; j++) {
      prop(white, d + j * 1.01, 10.03, 0.32, 1.51, 0.49 + 0.56 * random(), 1.17, 0, 0, foam)
      if (Math.abs(j) === 5) prop(rock, d + j * 1.48, 13, 1, 6, 5, 5, 0, 0, boulder)
    }
  }
  updates.push((t) => {
    flow.offset.y = t * 0.69
  })
  const plank = surface(0xaa6a37, 0.77, 0.04)
  for (let i = 0; i < 132; i++) {
    const d = L * 0.45 + i * 0.52
    prop(plank, d, 0, 0.024, 12.8, 0.035, 0.5)
    if (i % 7 === 0) for (let side of [-1, 1]) prop(trunk, d, 8 * side, -1, 0.43, 4.4, 0.43)
  }
}
function redwood(random) {
  const W = 256,
    H = 512
  const ridges = new Float32Array(W * H)
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const u = (x * 2 * pi) / W,
        v = (y * 2 * pi) / H
      const f = u + 0.022 * Math.sin(3 * v + 8 * u) + 0.045 * Math.cos(v + 11 * u)
      ridges[y * W + x] =
        0.46 +
        0.19 * Math.sin(22 * f) +
        0.13 * Math.cos(37 * f + 2 * v) +
        0.082 * Math.sin(53 * f + 3 * v) +
        0.19 * random() -
        0.24 * Math.pow(Math.abs(Math.sin(15 * f + v)), 16)
    }
  const maps = [0, 1, 2].map((mode) =>
    canvas(W, H, (c) => {
      const pixels = c.createImageData(W, H)
      for (let i = 0; i < ridges.length; i++) {
        const offset = i * 4,
          val = ridges[i],
          data = pixels.data
        if (mode === 0) {
          data[offset] = 26 + 129 * val
          data[offset + 1] = 11 + 72 * val
          data[offset + 2] = 6 + 46 * val
        } else if (mode === 1) {
          data[offset] = 128 + (ridges[(i + W * H - 1) % (W * H)] - ridges[(i + 1) % (W * H)]) * 199
          data[offset + 1] = 128 + (ridges[(i + W * H - W) % (W * H)] - ridges[(i + W) % (W * H)]) * 116
          data[offset + 2] = 248
        } else data[offset] = data[offset + 1] = data[offset + 2] = 249 - 43 * val
        data[offset + 3] = 255
      }
      c.putImageData(pixels, 0, 0)
    }),
  )
  for (let t of maps) {
    t.wrapS = t.wrapT = T.RepeatWrapping
    t.repeat.set(4, 2)
  }
  maps[1].colorSpace = maps[2].colorSpace = T.NoColorSpace
  return surface(0xffeae1, 0.96, 0, { map: maps[0], normalMap: maps[1], roughnessMap: maps[2] })
}
function forest({ prop, instance, random, cone, clear, rock, boulder, compact }) {
  const bark = redwood(random)
  const leaves = canvas(256, 256, (c) => {
    for (let i = 0; i < 3300; i++) {
      const g = random()
      c.fillStyle =
        'rgb(' +
        Math.floor(60 + g * 165) +
        ',' +
        Math.floor(100 + g * 155) +
        ',' +
        Math.floor(32 + g * 122) +
        ')'
      c.beginPath()
      c.ellipse(
        256 * random(),
        256 * random(),
        3 + random() * 5,
        1 + random() * 2.5,
        random() * pi,
        0,
        2 * pi,
      )
      c.fill()
    }
  })
  leaves.wrapS = leaves.wrapT = T.RepeatWrapping
  leaves.repeat.set(3, 2)
  const crowns = [0x629426, 0x37683a, 0xa6cd53].map((t) =>
    surface(t, 0.85, 0, { map: leaves, alphaTest: 0.45 }),
  )
  // Keep the skyline past the original cutoff without drawing the fine
  // roots and twigs once their projected width falls below a pixel.
  for (const m of crowns) m.userData.range = 175

  // Shared vertices keep the canopy lighting continuous across the lobes.
  const lobes = new T.SphereGeometry(0.5, compact ? 7 : 8, compact ? 5 : 6)
  const trunk = new T.CylinderGeometry(0.14, 0.45, 1, compact ? 10 : 17, compact ? 4 : 7, true)
  // Straight roots need no length subdivisions. Keep the extra rings on the bent trunks.
  trunk.userData.range = 175
  const root = new T.CylinderGeometry(0.09, 0.56, 1, compact ? 6 : 9, 1, true)
  for (let geo of [lobes, trunk]) {
    const v = geo.attributes.position
    for (let i = 0; i < v.count; i++) {
      const x = v.getX(i),
        z = v.getZ(i),
        y = v.getY(i)
      const a = Math.atan2(z, x)
      const f =
        1 +
        0.11 * Math.sin(a * 7 + 3 * y) +
        0.105 * Math.sin(a * 4 + 6 * y) +
        (geo === trunk ? 0.38 * Math.max(0, -0.24 - y) : 0.13 * Math.cos(25 * y))
      v.setXYZ(i, x * f + 0.058 * Math.sin(y * 7), y, z * f)
    }
    geo.computeVertexNormals()
  }
  const lantern = lit(0xffb735, 3.7)
  const vine = surface(0x47713a, 0.78, 0)
  for (let s of [-1, 1]) {
    for (let d = 0; d < L - 34; d += 10.5) {
      const x = (14 + random() * 6 + branchWidth(d, s)) * s,
        p = road(d, x, -3).p
      if (!clear(p, 4.2)) continue
      const h = 24 + random() * 15,
        w = 5.7 + random() * 3
      instance(bark, p.x, p.y + h * 0.475, p.z, 0.065, d, w, h, w, trunk)
      for (let j = 0; j < 6; j++) {
        const a = d * 2 + j * 2.399
        const sin = Math.sin(a),
          cos = Math.cos(a)
        const dx = p.x + sin * 4.72,
          dz = p.z + cos * 4.72
        const height = p.y + h * (0.435 + j * 0.05)
        if (j < 4) instance(bark, p.x + sin * 2, p.y + 3, p.z, -0.58, a, w * 0.41, h * 0.34, w * 0.41, root)
        instance(bark, dx, height, dz, 1.035, a, w * 0.28, 12, w * 0.28, cone)
        instance(
          bark,
          p.x + sin * 7,
          height + 2.7,
          p.z + cos * 7,
          0.71,
          a + 0.74,
          w * 0.15,
          7,
          w * 0.15,
          cone,
        )
        const r = 10 + random() * 8
        instance(crowns[j % 3], p.x + sin * 8.5, height + 5, p.z + cos * 8.5, 0.06, a, r, 0.56 * r, r, lobes)
        if (j % 2)
          instance(vine, p.x + sin * 7, height + 1, p.z + cos * 7, 0, d, 0.09, 5 + random() * 6, 0.12, cone)
      }
      prop(lantern, d, s * 7.44, 2, 0.39, 0.66, 0.39, 0, 0, lobes)
      prop(bark, d, s * 7.44, 0.96, 0.14, 1.96, 0.14)
    }
  }
  // Strings of warm lamps and vines sag between the high redwoods.
  for (let d of [18, 42, 69, L * 0.32, L * 0.61, L * 0.77, L * 0.92]) {
    for (let j = -8; j <= 8; j++) {
      const x = j * 1.38,
        y = 7.8 + 0.057 * x * x
      prop(vine, d, x, y, 1.66, 0.12, 0.126, 0, 0, null, Math.atan(0.114 * x))
      if (j % 2 === 0) {
        prop(vine, d, x, y - 0.46, 0.09, 0.95, 0.09)
        prop(lantern, d, x, y - 1, 0.73, 1.06, 0.74, 0, 0, lobes)
      }
    }
  }
  // The course dives under exposed roots and into a vaulted cavern.
  for (let d = L * 0.388; d < L * 0.518; d += 4.7) {
    const cave = d > L * 0.426
    if (cave) prop(rock, d, 0, 12.4, 24, 8, 15, 0, 0, boulder)
    else prop(bark, d, 0, 11, 4, 22, 4, 0, 0, cone, pi / 2)
    for (let side of [-1, 1]) {
      prop(cave ? rock : bark, d, 12.75 * side, 4, 8, 15, 11, 0, 0, cave ? boulder : cone, side * 0.11)
      prop(vine, d, 6.7 * side, 8.33, 0.13, 2.7 + random() * 3, 0.11, 0, 0, cone)
      prop(lantern, d, 5.7 * side, 7, 0.45, 0.53, 0.44)
    }
  }
}
function space({ prop, instance, clear, steel, dark, rock, random, boulder }) {
  const neon = lit(0x1fc9ff, 4),
    purple = lit(0xad59ff, 2.8)
  const tube = new T.TorusGeometry(0.5, 0.029, 6, 44)
  for (let i = 0; i < 5; i++) {
    const d0 = [0.018, 0.111, 0.371, 0.551, 0.844][i] * L
    for (let j = 0; j < 5; j++) {
      const d = d0 + j * 11.8
      prop(dark, d, 0, 2, 22, 21, 22, 0, 0, tube)
      prop(j % 2 ? neon : purple, d - 0.36, 0, 2, 21.2, 20.3, 12, 0, 0, tube)
      for (let side of [-1, 1]) {
        prop(steel, d, 8 * side, 2, 0.66, 5, 0.91)
        prop(neon, d, 7.58 * side, 2, 0.16, 4, 0.48)
      }
    }
  }
  for (let i = 0; i < 130; i++) {
    const d = (L * i) / 130
    for (const s of [-1, 1]) {
      prop(i % 3 ? purple : neon, d, 7.06 * s, 0.66, 0.21, 0.24, 8.9)
      prop(steel, d, 5 * s, -3.23, 5.42, 3.7, 4.5, 0, 0, null, s * 0.55)
    }
  }
  // Outboard stations store power in blue-glass solar arrays.
  for (const f of [0.02, 0.055, 0.139, 0.279, 0.42, 0.575, 0.691, 0.821]) {
    const d = f * L
    for (let s of [-1, 1]) {
      const x = s * 18
      prop(steel, d, x, -1.1, 6, 4, 11)
      prop(dark, d, x, 1.15, 4.72, 2.6, 9)
      prop(purple, d, x, 2.36, 4.9, 0.23, 9.1)
      prop(steel, d, x, 6, 0.66, 9, 0.66)
      prop(neon, d, x, 10.5, 1, 0.5, 1)
      for (let j = 0; j < 5; j++) {
        const offset = s * (22 + j * 3.14)
        prop(dark, d, offset, 5.57 + j * 0.85, 3.48, 9.27, 0.35, 0, 0, null, 0.26 * s)
        for (let stripe = 0; stripe < 4; stripe++)
          prop(
            j % 2 ? purple : neon,
            d,
            offset + s * (stripe - 1.5) * 0.63,
            5.57 + j * 0.85 + (stripe - 1.5) * 0.16,
            0.086,
            8.47,
            0.64,
            0,
            0,
            null,
            0.26 * s,
          )
      }
    }
  }
  // Asteroid belts frame the station. Keep the open vista to the planet.
  for (let i = 0; i < 113; i++) {
    const h = 3 + random() * 29
    const p = road((i * L) / 113, (i % 2 ? 1 : -1) * (40 + random() * 100), -31 + random() * 91).p
    if (!clear(p, h * 0.65)) continue
    instance(rock, p.x, p.y, p.z, 1, i, h, h * 0.8, h, boulder)
    if (i % 4 || h < 16) continue
    for (let j = 0; j < 3; j++) {
      const a = i + 1.9 * j
      const x = p.x + h * 0.77 * Math.cos(a), z = p.z + h * 0.6 * Math.sin(a)
      const size = h * (0.12 + 0.08 * j)
      if (clear({ x, z }, size))
        instance(rock, x, p.y - h * 0.36, z, j, a, size, size * 0.67, size, boulder)
    }
  }
}
function volcano({ prop, instance, boulder, dark, random, clear, updates, compact }) {
  const ore = lit(0xff4b0e, 2.65)
  // A hot vein winds through the broken slabs above the lava. The
  // projected UVs join across each rock without a vertical texture seam.
  const basalt = formation('basalt', compact)
  const seams = canvas(256, 128, (ctx, w, h) => {
    ctx.fillStyle = '#080204'
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < w; i++) {
      const a = (2 * pi * i) / w
      const y = h * (0.54 + 0.048 * Math.sin(4 * a) + 0.03 * Math.cos(9 * a) + 0.018 * Math.sin(21 * a))
      const heat = Math.max(0, 0.53 + 0.42 * Math.sin(3 * a) + 0.33 * Math.cos(a * 8))
      ctx.globalAlpha = heat
      ctx.fillStyle = '#a62309'
      ctx.fillRect(i, y - 2, 1, 4)
      ctx.fillStyle = '#ffcc4d'
      ctx.fillRect(i, y - 0.6, 1, 1.2)
      ctx.globalAlpha = 0.75 * (1 - heat)
      ctx.fillStyle = '#ed4016'
      ctx.fillRect(i, y + 18 + 7 * Math.sin(2 * a), 1, 1.5)
    }
  })
  seams.wrapS = seams.wrapT = T.RepeatWrapping
  const block = surface(0xffffff, 0.88, 0, {
    vertexColors: true, emissive: 0xff5b19, emissiveMap: seams, emissiveIntensity: 2.1,
  })
  block.userData.volcanic = true
  block.userData.noShadow = true
  basalt.userData.range = 127
  for (let s of [-1, 1])
    for (let d = 0; d < L - 34; d += 6.1) {
      const p = road(d, (14 + random() * 12 + branchWidth(d, s)) * s, -4).p
      if (!clear(p, 4)) continue
      const h = 3.8 + random() * 12 * (0.69 + Math.sin(d * 0.035 + s) * 0.44)
      instance(block, p.x, p.y, p.z, 0, d, 6.6, h, 6.6, basalt)
      if (random() > 0.73) prop(ore, d, 9.6 * s, 0.25, 2.24, 0.52, 1.84, 0, 0, boulder)
    }
  // Heat-stained steel arches keep the service pipes above the lava.
  for (const f of [0.016, 0.038, 0.06, 0.139, 0.18, 0.32, 0.438, 0.52, 0.62, 0.81, 0.844, 0.91]) {
    const d = f * L
    if (branchWidth(d, 1) || branchWidth(d, -1)) continue
    for (const s of [-1, 1]) {
      prop(dark, d, s * 9.3, 4, 1.98, 15, 2.1)
      prop(dark, d, s * 5.3, 10.6, 1.56, 11.9, 2, 0, 0, null, s * 0.93)
      prop(ore, d - 0.1, s * 4.97, 10.06, 0.25, 11.2, 2.18, 0, 0, null, s * 0.93)
      for (let j = 0; j < 3; j++) {
        prop(ore, d, s * 9.28, 2.68 + j * 0.94, 2.12, 0.28, 2.18)
      }
    }
  }
  // Cut irregular gullies into a shared caldera mesh. The molten streams pulse with the heat.
  const peak = new T.CylinderGeometry(0.083, 0.58, 1, compact ? 48 : 77, compact ? 9 : 14, true)
  const vertices = peak.attributes.position
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i),
      z = vertices.getZ(i),
      y = vertices.getY(i),
      a = Math.atan2(z, x)
    const f =
      1 -
      0.24 * (0.5 + y) * (0.5 - y) +
      0.054 * Math.sin(a * 7 + y * 3) +
      0.065 * Math.cos(a * 16) +
      0.057 * Math.cos(a * 29 + 5 * y)
    vertices.setXYZ(
      i,
      x * f + 0.1 * (y + 0.5) + 0.012 * Math.sin(9 * y + 7 * a),
      y + 0.021 * Math.sin(a * 4 + y * 4) + 0.013 * Math.sin(a * 17 + y * 5),
      z * f + 0.016 * Math.cos(y * 9 + a * 6),
    )
  }
  peak.computeVertexNormals()
  const lava = canvas(512, 256, (c, w, h) => {
    c.fillStyle = '#150405'
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < 11; i++) {
      let x = ((i + 0.5) * w) / 11
      for (let y = 0; y < h; y++) {
        x += 1.4 * (random() - 0.5) + 0.32 * Math.sin(y * 0.056 + i)
        let r = (1.3 + 3.1 * random()) * (0.17 + (1 - y / h) ** 3)
        c.fillStyle = '#fd3605'
        c.fillRect(x - r, y, 2 * r, 1)
        c.fillStyle = '#ffe171'
        c.fillRect(x - r * 0.25, y, r * 0.5, 1)
      }
    }
    c.fillStyle = '#ff6414'
    c.fillRect(0, 0, w, 3)
  })
  const crust = surface(0x976272, 0.89, 0.08, {
    emissiveMap: lava,
    emissive: 0xff5713,
    emissiveIntensity: 2.46,
    flatShading: true,
  })
  crust.userData.volcanic = true
  updates.push((t) => (crust.emissiveIntensity = 2.54 + 0.29 * Math.sin(t * 2) + 0.15 * Math.cos(t * 6)))
  for (let j = 0; j < 12; j++) {
    const a = (j * pi) / 6,
      r = 318 + random() * 69,
      x = 147 + r * Math.cos(a),
      z = r * Math.sin(a),
      h = 60 + random() * 119
    instance(crust, x, h * 0.5 - 24, z, 0, a, 186, h, 186, peak)
    instance(ore, x + Math.cos(a) * 18.6, h - 25, z - Math.sin(a) * 18.6, 0, a, 31, 8, 31, boulder)
  }
  for (let i = 0; i < 36; i++) {
    const d = L * 0.43 + i * 3.1
    for (let s of [-1, 1]) {
      prop(dark, d, s * 6.24, -1.09, 2, 2.28, 2.37)
      prop(ore, d, s * 6.16, 0.126, 0.19, 0.09, 2.1)
    }
  }
}

// Build a whole bank as one colored mesh. The lower lobes face into shade,
// curved leaves catch the key light, and flowers sit on the silhouette.
const banks = {
  0: [0x143c34, 0x598938, 0xb5ce50, 0xec407c, 0xffedf3],
  2: [0x064b48, 0x18a260, 0xace73e, 0xff315d, 0xffcc42],
  3: [0x183e2a, 0x579221, 0xb1dd37, 0x926bff, 0xffb928],
  6: [0x17343d, 0x378666, 0x99c84a, 0xff5297, 0xffdfde],
  11: [0x10514b, 0x70b82f, 0xd2eb53, 0xfe4687, 0xfff478],
}
function flowerBank(palette, compact) {
  const [shade, green, tip, pink, gold] = palette.map((v) => new T.Color(v))
  const group = new T.Group()
  const leaves = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  leaves.userData.range = 109
  leaves.userData.noShadow = compact
  function lobe(x, y, z, w, h, l, dark, light, angle, tilt) {
    const geo = new T.IcosahedronGeometry(1, 0)
    const pos = geo.attributes.position
    const rgb = []
    const col = new T.Color()
    for (let i = 0; i < pos.count; i++) {
      const t = (pos.getY(i) + 1) / 2
      rgb.push(...col.lerpColors(dark, light, t * t).toArray())
    }
    geo.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
    geo.scale(w, h, l)
    place(group, geo, leaves, x, y, z, 0, angle, tilt)
  }
  for (let i = -1; i <= 1; i++) {
    const y = 0.39 - i * i * 0.19
    lobe(0, y, i * 1.25, 1.04, 0.91, 1.14, shade, green, i * 0.41, 0.12)
    const n = compact ? 4 : 7
    for (let j = 0; j < n; j++) {
      const a = (j * 2 * pi) / n + i
      const x = Math.cos(a), z = -Math.sin(a)
      const h = 0.65 + 0.21 * Math.cos(5 * a)
      lobe(x * 0.54, y + 0.44, i * 1.25 + z * 0.62, 0.21, h, 0.27, shade, tip, a, -0.89)
    }
    for (let k = 0; k < (compact ? 2 : 4); k++) {
      const a = k * 2.4 + i
      const petal = (k + i) % 3 ? pink : gold
      lobe(Math.cos(a) * 0.49, y + 0.92 + k * 0.035, i * 1.25 + Math.sin(a) * 0.51,
        0.28, 0.24, 0.25, petal, petal.clone().multiplyScalar(1.85), a, 0.2)
    }
  }
  return combine(group).children[0]
}

// Deterministic patches separated by long sightlines. Avoid moving sectors,
// shortcut tapers and the entire footprint of adjacent sections of the road.
function plantBanks({ id, compact, instance, clear, paint }) {
  if (!banks[id]) return
  const { geometry, material } = flowerBank(banks[id], compact)
  const island = id === 11 ? new T.DodecahedronGeometry(0.5, 0) : null
  for (const s of [-1, 1]) {
    for (let d = 9; d < L - 35; d += 4.05) {
      const wave = Math.sin(d * 0.086 + s * 2.2) + 0.44 * Math.sin(d * 0.173)
      if (wave < -0.22 || branchWidth(d, s) || branchWidth(d + 5, s) || branchWidth(d - 5, s)) continue
      if (Math.abs(d - sites[id].d) < 23 || (id === 0 && d > 0.45 * L - 3 && d < 0.45 * L + 70)) continue
      const { p, yaw, pitch } = road(d, s * (9.62 + 0.25 * Math.sin(d)), id === 2 ? -0.18 : -0.04)
      if (!clear(p, 1.23)) continue
      const scale = 0.85 + 0.2 * wave + 0.16 * Math.sin(4.3 * d)
      const turn = yaw + (Math.sin(d * 1.1) < 0 ? pi : 0)
      instance(material, p.x, p.y, p.z, turn === yaw ? pitch : -pitch, turn,
        1, scale, 0.92 + 0.12 * Math.sin(d), geometry, 0, wave > 0.4 ? 0xfff4cc : 0xe8f9ff)
      if (island) {
        instance(paint, p.x, p.y - 1.95, p.z, pitch, yaw,
          4.37, 4.55, 6.48, island, 0, 0xa17358)
        instance(paint, p.x, p.y - 0.43, p.z, pitch, yaw,
          4.41, 1.05, 6.61, island, 0, 0x84c834)
      }
    }
  }
}

// Fine, continuous strata on the limestone, with vegetation following the
// shelves. Tint and silhouette variations are baked into shared vertices.
function limestone() {
  const mat = relief()
  mat.map = canvas(256, 128, (ctx, w, h) => {
    const pixels = ctx.createImageData(w, h)
    for (let x = 0; x < w; x++) {
      const a = 2 * pi * x / w
      const drip = 7 * Math.cos(a * 21) + 5 * Math.sin(a * 15)
      for (let y = 0; y < h; y++) {
        const b = 2 * pi * y / h + 0.28 * Math.sin(2 * a) + 0.05 * Math.sin(a * 9)
        const val = 229 + drip + 11 * Math.cos(7 * b) + 10 * Math.sin(23 * b + a)
          + 10 * Math.cos(a * 54 + b * 49) - 43 * Math.max(0, Math.cos(6 * b)) ** 10
        const p = (w * y + x) * 4
        pixels.data[p] = pixels.data[p + 1] = pixels.data[p + 2] = val
        pixels.data[p + 3] = 255
      }
    }
    ctx.putImageData(pixels, 0, 0)
  })
  mat.map.wrapS = mat.map.wrapT = T.RepeatWrapping
  mat.map.repeat.set(4, 3)
  return mat
}

function headlands(clear, instance, stone, cliff) {
  for (const [x, z, size] of [[-108, -88, 1], [54, -310, 1.15], [286, 28, 0.92]]) {
    for (let k = -4; k <= 4; k++) {
      const px = x + 14 * k, pz = z + Math.cos(k * 1.4) * 17
      if (!clear({ x: px, z: pz }, 32)) continue
      const h = size * (43 - Math.abs(k) * 7 + 8 * Math.sin(k * 13.4))
      instance(stone, px, -2.5, pz, 0, k, 37, h, 39, cliff)
      instance(stone, px, -1.5, pz + 10, 0, k + 1, 24, h * 0.36, 23, cliff)
    }
  }
}

function sea({ scene, id, updates, compact, view }) {
  const lava = id === 5
  const water = new T.ShaderMaterial({
    uniforms: { clock: { value: 0 }, theme: { value: id } },
    vertexShader: `varying vec3 world;
  uniform float clock;
  void main(){
    vec4 p=modelMatrix*vec4(position,1.);
    p.y+=.26*sin(p.x*.28+p.z*.31+clock*1.62)+.18*cos(p.x*.55-p.z*.31-clock*.81);
    world=p.xyz;
    gl_Position=projectionMatrix*viewMatrix*p;
  }`,
    fragmentShader: `varying vec3 world;
    uniform float clock,theme;
    float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1731,.13783,.14587));q+=dot(q,q.yzx+19.19);return fract((q.x+q.y)*q.z);}
    float n(vec2 p){vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);}
    void main(){
     vec2 p=world.xz;
     float w=n(p*.19+vec2(.36,.09)*clock);
     float w2=n(p*.84+vec2(.25,-.27)*clock+2.2*w);
     float f=w*.65+w2*.35;
     vec3 ray=world-cameraPosition;
     float distanceToEye=length(ray);
     vec3 normalW=normalize(vec3(.2*w2-.1,1.,.23*w-.115));
     vec3 eye=normalize(-ray);
     vec3 refl=reflect(-eye,normalW);
     float horizon=pow(1.-clamp(dot(normalW,eye),0.,1.),4.);
     float spec=max(0.,dot(refl,normalize(vec3(46.,36.,-38.))));
     float nearWater=1.-smoothstep(16.,93.,distanceToEye);
     vec3 c=mix(vec3(.006,.11,.36),vec3(.012,.76,.71),clamp(.36*nearWater+f*f,0.,1.));
     c=mix(c,vec3(.35,.73,1.09),.45*horizon);
     c+=vec3(1.,.9,.73)*(.54*pow(spec,46.)+3.6*pow(spec,357.));
     c+=.75*smoothstep(.727,.836,f)*nearWater;
     c=mix(c,vec3(.23,.61,.92),smoothstep(46.,226.,distanceToEye));
     if(theme==5.)c=mix(vec3(.15,.007,.003),vec3(2.15,.15,.003),smoothstep(.18,.58,f))+vec3(2.5,.93,.016)*smoothstep(.55,.88,w2);
     if(theme==1.)c=.031*c+vec3(.02,.035,.17)*f+vec3(.435,.02,.27)*smoothstep(.72,.82,f);
     if(theme==10.)c=vec3(.005,.06,.13)+vec3(.02,.29,.39)*f*f+vec3(.06,.72,.53)*smoothstep(.65,.85,f)+vec3(.025,.15,.19)*horizon;
     gl_FragColor=vec4(c,1.);
    }`,
  })
  const ocean = place(
    scene,
    new T.PlaneGeometry(1050, 1050, compact ? 38 : 90, compact ? 38 : 90),
    water,
    110,
    lava ? -6 : id === 1 || id === 10 ? -2 : -1.13,
    0,
    -pi / 2,
  )
  ocean.castShadow = ocean.receiveShadow = false
  tileSurface(ocean, view, updates)
  updates.push((t) => (water.uniforms.clock.value = t))
}

function audience({ scene, prop, random, dark, white, orange, updates, compact, view }) {
  // Several seated rows with independent waving arms. One draw for all garments and skin.
  const stands = []
  const seats = 3 * 22,
    parts = 9
  const fanShape = compact ? new T.OctahedronGeometry(0.62) : new T.IcosahedronGeometry(0.565, 0)
  const crowd = new T.InstancedMesh(fanShape, surface(0xffffff, 0.73, 0), seats * parts * 2)
  crowd.frustumCulled = false
  crowd.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(crowd)
  const object = new T.Object3D(),
    color = new T.Color()
  const fabric = [0xff4221, 0x199bff, 0x49ce8d, 0xffe94c, 0xd5dfe9, 0xa136ee, 0xcc0a69]
  const skin = [0x9b5d42, 0xedac78, 0xc9844f, 0xfcc998, 0x683823]
  function set(i, x, y, z, w, h, l, a = 0, tint = null) {
    object.position.set(x, y, z)
    object.scale.set(w, h, l)
    object.rotation.x = a
    object.updateMatrix()
    crowd.setMatrixAt(i, object.matrix)
    if (tint !== null) crowd.setColorAt(i, color.set(tint))
  }
  for (const side of [-1, 1]) {
    prop(dark, -17, side * 13.5, 5.65, 6.75, 0.32, 23)
    prop(orange, -17, side * 10.15, 5.68, 0.21, 0.49, 23)
    for (let d = -27; d < -6; d += 7) prop(white, d, side * 16.29, 2.82, 0.24, 5.64, 0.25)
    for (let row = 0; row < 3; row++) {
      const x = side * (11.81 + row * 1.23)
      prop(dark, -17, x, 0.37 + 0.28 * row, 1.3, 0.93 + 0.56 * row, 22.4)
      for (let j = 0; j < 22; j++) {
        const i = stands.length * parts,
          d = 6.7 + j * 0.956
        const p = road(-d, x, 1.37 + 0.57 * row + random() * 0.175).p
        const shirt = fabric[Math.floor(random() * fabric.length)]
        set(i, p.x, p.y, p.z, 0.45, 0.68, 0.48, 0, shirt)
        const tone = skin[Math.floor(random() * skin.length)]
        set(i + 1, p.x, p.y + 0.486, p.z, 0.39, 0.425, 0.394, 0, tone)
        for (const s of [-1, 1]) {
          set(
            i + (s === 1 ? 5 : 6),
            p.x - side * 0.178,
            p.y + 0.51,
            p.z + s * 0.077,
            0.068,
            0.102,
            0.075,
            0,
            0x111322,
          )
          crowd.setColorAt(i + (s === 1 ? 7 : 8), color.set(tone))
        }
        set(
          i + 2,
          p.x - side * 0.056,
          p.y + 0.692,
          p.z,
          0.47,
          0.12,
          0.38,
          0,
          random() > 0.36 ? shirt : 0x331c19,
        )
        for (let k of [3, 4]) crowd.setColorAt(i + k, color.set(shirt))
        stands.push({ p, i, phase: random() * 6.28 })
      }
    }
  }
  // Store unanimated poses once. If the visible set changes, restore only
  // the displaced seats. Visible spectators keep their faces and both arms.
  if (view) {
    crowd.instanceColor.setUsage(T.DynamicDrawUsage)
    for (const fan of stands) {
      fan.bounds = new T.Sphere(fan.p, 1.25)
      fan.pose = crowd.instanceMatrix.array.slice(fan.i * 16, (fan.i + parts) * 16)
      fan.colors = crowd.instanceColor.array.slice(fan.i * 3, (fan.i + parts) * 3)
    }
  }
  const previous = new Array(stands.length)
  const look = new T.Vector3(),
    delta = new T.Vector3()
  updates.push((time, camera) => {
    const near =
      camera.position.distanceToSquared(stands[0].p) < 86 * 86 &&
      camera.getWorldDirection(look).dot(delta.subVectors(stands[0].p, camera.position)) > -12
    crowd.visible = near
    if (!near) return
    let count = 0,
      changed = false
    for (const fan of stands) {
      if (view && !view.intersectsSphere(fan.bounds)) continue
      const { p, phase } = fan
      const i = count * parts
      if (view && previous[count] !== fan) {
        crowd.instanceMatrix.array.set(fan.pose, i * 16)
        crowd.instanceColor.array.set(fan.colors, i * 3)
        previous[count] = fan
        changed = true
      }
      count++
      const a = 0.92 + 0.64 * Math.sin(time * 5 + phase) + 0.32 * Math.cos(time * 4 + phase * 0.31)
      for (let s of [-1, 1]) {
        set(
          i + (s > 0 ? 7 : 8),
          p.x,
          p.y + 0.25 + 0.56 * Math.cos(a),
          p.z + s * (0.224 + 0.56 * Math.sin(a)),
          0.18,
          0.2,
          0.18,
          s * a,
        )
        set(
          i + (s > 0 ? 3 : 4),
          p.x,
          p.y + 0.25 + 0.283 * Math.cos(a),
          p.z + s * (0.224 + 0.283 * Math.sin(a)),
          0.17,
          0.64,
          0.17,
          s * a,
        )
      }
    }
    crowd.count = count * parts
    crowd.visible = !!crowd.count
    if (!crowd.count) return
    if (changed) {
      crowd.instanceColor.clearUpdateRanges()
      crowd.instanceColor.addUpdateRange(0, crowd.count * 3)
      crowd.instanceColor.needsUpdate = true
    }
    crowd.instanceMatrix.clearUpdateRanges()
    crowd.instanceMatrix.addUpdateRange(0, crowd.count * 16)
    crowd.instanceMatrix.needsUpdate = true
  })
}
function obstacles({ id, scene, prop, rock, dark, white, orange, plane, updates, random }) {
  const hazard = lit(0xff3a06, 1.7)
  const jet = surface(0x20bfd5, 0.17, 0.24, {
    emissive: 0x12b9d7,
    emissiveIntensity: 0.55,
    transparent: true,
    opacity: 0.87,
  })
  const crust = surface(0x793813, 0.74, 0.01),
    heart = surface(0xe2a067, 0.71, 0.01)
  const field = lit(0xff178c, 2.6)
  const warning = surface(0xffffff, 0.44, 0, {
    map: canvas(256, 256, (c) => {
      c.fillStyle = '#290c12'
      c.fillRect(0, 0, 256, 256)
      c.fillStyle = '#ffae00'
      for (let i = 0; i < 8; i++)
        for (let j of [0, 1]) {
          let x = i * 38 - 38,
            y = j * 222
          c.beginPath()
          c.moveTo(x, y)
          c.lineTo(x + 19, y)
          c.lineTo(x + 42, y + 34)
          c.lineTo(x + 23, y + 34)
          c.fill()
        }
      c.font = 'italic 800 166px Condensed,sans-serif'
      c.textAlign = 'center'
      c.fillText('!', 128, 189)
    }),
  })
  warning.emissiveMap = warning.map
  warning.emissive.setScalar(1.45)
  const events = hazards.map((h) => {
    const base = road(h.d),
      mount = new T.Group(),
      moving = new T.Group(),
      icon = new T.Group()
    scene.add(mount)
    mount.add(moving, icon)
    mount.position.copy(base.p)
    mount.rotation.set(base.pitch, base.yaw, 0, 'YXZ')
    const w = h.w,
      lamps = []
    for (const side of [-1, 1]) {
      const lip = side * (7.66 + branchWidth(h.d, side))
      const lamp = sphere(mount, hazard, lip, 2.4, 0, 0.23, 0.23, 0.23, 10)
      lamps.push(lamp)
      box(mount, dark, lip, 1.22, 0, 0.12, 2.44, 0.12)
      prop(warning, h.d - 9, side * 7.71, 1.93, 1.21, 1.34, 1, -side * 0.58, 0, plane)
      prop(dark, h.d - 9, side * 7.71, 0.87, 0.08, 1.74, 0.08)
    }
    const stamp = place(icon, plane, warning, 0, 0.08, 2.33, -pi / 2)
    stamp.scale.set(w, 3.28, 1)
    stamp.castShadow = false
    const sparks = []
    if (id >= 6) buildObstacle(id, moving, w, { dark, white, orange, hazard, heart, crust, field })
    else if (id === 0) {
      sphere(moving, white, 0, 0, 0, 1.49, 1.49, 1.49, 16)
      for (let j = 0; j < 13; j++) {
        let a = j * 2.4,
          z = (j - 6) * 0.142
        sphere(moving, white, Math.cos(a) * 1.22, Math.sin(a) * 1.22, z, 0.28, 0.34, 0.28, 8)
      }
    } else if (id === 1) {
      box(moving, dark, 0, 0.079, 2, w, 0.139, 4)
      for (let s of [-1, 1]) box(moving, hazard, s * (w * 0.5 - 0.084), 0.19, 2, 0.17, 0.15, 4)
      const sign = place(moving, plane, warning, 0, 0.165, 2, -pi / 2)
      sign.scale.set(w - 0.51, 3.72, 1)
    } else if (id === 2) {
      sphere(moving, jet, 0, 0.11, 0, w * 0.56, 1.96, 1.44, 14)
      for (let j = 0; j < 12; j++)
        sphere(
          moving,
          white,
          (j - 5.5) * 0.35,
          1.83 - 0.086 * Math.abs(j - 5.5),
          0.58 + random() * 0.44,
          0.47,
          0.36,
          0.43,
          10,
        )
    } else if (id === 3) {
      rod(moving, crust, 0.86, [-1.77, 0, 0], [1.77, 0, 0], 15)
      rod(moving, heart, 0.72, [-1.79, 0, 0], [1.79, 0, 0], 14)
      for (let j of [-1, 1]) rod(moving, crust, 0.19, [j * 0.86, 0.2, 0], [j * 1.35, 1.16, 0.43])
      for (let j of [-1, 1]) torus(moving, orange, j * 1.35, 0, 0, 0.84, 0.078, pi / 2, 0, 14)
    } else if (id === 4) {
      place(moving, new T.IcosahedronGeometry(0.89, 1), field)
      for (let j of [0, 1, 2]) torus(moving, hazard, 0, 0, 0, 1.32, 0.055, (j * pi) / 3, (j * pi) / 3, 24)
    } else {
      const bedX = hazardAt(h, 0).x
      for (let row = -6; row <= 6; row++) {
        const bed = road(h.d + row, bedX, -0.34)
        box(scene, hazard, ...bed.p.toArray(), w + 0.64, 0.18, 1.55, 0, bed.pitch, bed.yaw)
      }
      rod(moving, hazard, w * 0.49, [0, -0.3, 0], [0, 3, 0], 9, w * 0.27)
      rod(moving, orange, w * 0.43, [0, 0.67, 0], [0, 2.9, 0], 11, w * 0.36)
      for (let i = 0; i < 8; i++) sparks.push(sphere(mount, hazard, 0, 0, 0, 0.148, 0.28, 0.152, 8))
    }
    if (id !== 1) combine(moving)
    return { h, base, mount, moving, lamps, icon, sparks }
  })
  updates.push((time, camera, hidden) => {
    for (const { h, base, mount, moving, lamps, icon, sparks } of events) {
      mount.visible = !hidden && camera.position.distanceToSquared(base.p) < 135 * 135
      if (!mount.visible) continue
      const { x, active, level, phase } = hazardAt(h, time)
      moving.position.set(x, 0, 0)
      if (id >= 6) animateObstacle(id, moving, time, phase, level, x)
      icon.position.x = x
      icon.visible = active
      for (let i = 0; i < 2; i++) lamps[i].visible = active && Math.sin(time * 13 + pi * i) > -0.25
      if (id === 0) {
        moving.position.y = 1.47
        moving.rotation.z = -x / 1.49
      }
      if (id === 1) moving.rotation.x = -0.67 * level
      if (id === 2) {
        moving.scale.y = 0.003 + level
        moving.rotation.x = 0.18 * Math.cos(time * 4)
        moving.visible = level > 0.04
      }
      if (id === 3) {
        moving.position.y = 0.96 + 0.22 * Math.abs(Math.cos(phase))
        moving.rotation.x = time * 2.54
        moving.rotation.y = 0.18 * Math.sin(time * 3)
      }
      if (id === 4) {
        moving.position.y = 1.59 + 0.22 * Math.cos(phase * 4)
        moving.rotation.set(time * 1.5, phase, time * 0.64)
      }
      if (id === 5) {
        moving.scale.y = 0.003 + level * (0.86 + 0.15 * Math.sin(time * 14))
        moving.rotation.y = time * 0.75
        sparks.forEach((m, i) => {
          const a = i * 2.3,
            t = (time * 1.39 + a) % 1
          m.position.set(x + Math.cos(a) * t * 2, level * (1 - t) * (2.46 + 11 * t), Math.sin(a) * t * 2)
          m.visible = active
        })
      }
    }
  })
}
