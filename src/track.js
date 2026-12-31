import { pennant } from './banners.js'
import { doubleGate } from './items.js'
import { roadsideBatch, roadSurface } from './visibility.js'
import { sectorArt, switchArt } from './sector-art.js'
import { sites, lapOf, gapLength, gapSide, gapInset } from './sector-plan.js'
import { gridLane } from './start.js'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { V, pi, place, surface, canvas, box, rod, combine } from './parts.js'
import {
  road,
  L,
  gates,
  pads,
  bend,
  courseId,
  courses,
  branchWidth,
  jumpWidth,
  hazards,
  fracture,
  hazardAt,
  ramps,
  shortcuts,
} from './courses.js'
import { scenery } from './scenery.js'
import { desertFloor } from './redrock.js'
import { atmosphere } from './weather.js'
const mod = (n, d) => ((n % d) + d) % d
function label(title, color, base) {
  const map = canvas(1024, 144, (c, w, h) => {
    c.fillStyle = base
    c.fillRect(0, 0, w, h)
    c.fillStyle = color
    c.font = 'italic 800 134px Condensed, sans-serif'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText(title, w / 2, 65, 905)
    for (let i of [0, 1, 2]) {
      c.fillStyle = '#ff500c'
      c.setTransform(1, 0, -0.25, 1, 0, 0)
      c.fillRect(25 + i * 31, 0, 18, h)
      c.fillRect(w - 50 - i * 31, 0, 18, h)
    }
  })
  return surface(0xffffff, 0.71, 0.02, { map, side: T.DoubleSide })
}
export function tailPickup() {
  // A two-sided brush, polished to a warm edge. The inset tip is raised
  // on each face so the pickup has a clear silhouette even seen in reverse.
  const core = surface(0xff7b10, 0.23, 0.61, { emissive: 0xf33c06, emissiveIntensity: 0.32 })
  const rim = surface(0xffce32, 0.24, 0.52, { emissive: 0xff910e, emissiveIntensity: 1.28 })
  const mark = surface(0xfff9cf, 0.2, 0.22, { emissive: 0xffe9ad, emissiveIntensity: 1.75 })
  const token = new T.Group()
  const tail = new T.Shape()
  tail.moveTo(-0.52, -0.52)
  tail.bezierCurveTo(-0.4, -0.2, -0.49, 0.1, -0.21, 0.33)
  tail.bezierCurveTo(0.02, 0.52, 0.32, 0.35, 0.49, 0.61)
  tail.bezierCurveTo(0.61, 0.17, 0.53, -0.31, 0.18, -0.45)
  tail.bezierCurveTo(-0.09, -0.57, -0.27, -0.38, -0.52, -0.52)
  const tip = new T.Shape()
  tip.moveTo(-0.07, 0.435)
  tip.bezierCurveTo(0.14, 0.485, 0.36, 0.429, 0.49, 0.61)
  tip.bezierCurveTo(0.57, 0.37, 0.584, 0.164, 0.51, -0.044)
  tip.lineTo(0.33, 0.13)
  tip.lineTo(0.25, 0.025)
  tip.lineTo(0.16, 0.25)
  tip.lineTo(0.04, 0.195)
  tip.lineTo(-0.07, 0.435)
  const brush = (shape, depth, bevel) =>
    new T.ExtrudeGeometry(shape, {
      depth,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 2,
      curveSegments: 7,
    })
  place(token, brush(tail, 0.16, 0.045), core, 0, 0, -0.08)
  for (const side of [-1, 1]) {
    place(token, brush(tip, 0.015, 0.009), mark, 0, 0, side * 0.134 - 0.0075)
    place(
      token,
      new T.TorusGeometry(0.744, 0.036, 6, 34, Math.PI * 1.63),
      rim,
      0,
      0,
      0.055 * side,
      0,
      0,
      -0.51,
    )
  }
  place(token, new T.OctahedronGeometry(0.115), mark, 0.754, 0, 0)
  combine(token)
  return { token, core }
}

// A single HDR texture set and road reflection shader survive circuit changes.
export function circuit(scene) {
  const track = {}
  let built = -1
  function rebuild() {
    if (courseId === built) return
    if (track.root) {
      const retained = new Set([track.asphalt, track.rock, track.tree, track.grass])
      const geometry = new Set(),
        materials = new Set()
      track.root.traverse((obj) => {
        if (obj.isInstancedMesh) obj.dispose()
        if (obj.geometry) geometry.add(obj.geometry)
        if (obj.material && !retained.has(obj.material)) materials.add(obj.material)
      })
      track.root.removeFromParent()
      for (const geo of geometry) geo.dispose()
      for (const m of materials) {
        for (const tex of new Set([m.map, m.emissiveMap, m.alphaMap, m.normalMap, m.roughnessMap]))
          if (tex?.isCanvasTexture) tex.dispose()
        m.dispose()
      }
    }
    const root = new T.Group()
    scene.add(root)
    Object.assign(track, { root }, build(root, track))
    built = courseId
    track.refresh?.()
  }
  track.rebuild = rebuild
  rebuild()
  return track
}
function build(scene, prev) {
  const id = courseId,
    spec = courses[id]
  let seed = 8974 + id * 479
  function random() {
    return (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  }
  const world = new T.Group()
  scene.add(world)
  const steel = surface(0xa7b0b5, 0.38, 0.73),
    dark = surface(0x21232a, 0.56, 0.4),
    concrete = surface(0xa3a29c, 0.92),
    red = surface(id ? spec.accent : 0xf4280b, 0.49),
    white = surface(0xf4f3e9, 0.56),
    orange = surface(spec.accent, 0.36)
  if ([1, 4, 5, 7, 8, 10].includes(id)) {
    orange.emissive.set(spec.accent)
    orange.emissiveIntensity = 1.4
  }
  const face = label('TAILWHIP', '#ffffff', '#101521')
  const sponsor = [
    face,
    label('VELOCITY', '#0e1723', '#f6f4ed'),
    label(
      spec.name.toUpperCase(),
      '#ffffff',
      [
        '#e33607',
        '#7e119a',
        '#008888',
        '#015c46',
        '#1348ab',
        '#ba3007',
        '#b12743',
        '#ad5102',
        '#155a88',
        '#b94810',
        '#164899',
        '#276cbe',
      ][id],
    ),
  ]
  const asphalt = prev.asphalt || surface(0x4c4d50, 0.86, 0, { side: T.DoubleSide })
  const grass = prev.grass || surface(0x717a3a, 0.93, 0, { side: T.DoubleSide })
  const ground = id === 9 ? desertFloor() : grass
  const rumble = surface(0xffffff, 0.58, 0.04, { side: T.DoubleSide, vertexColors: true })
  const stripes = surface(0xeee8d7, 0.53, 0.01, { side: T.DoubleSide })
  const edge = surface(0x3e4245, 0.72, 0.09, { side: T.DoubleSide })
  const rail = surface(0xa6acb2, 0.36, 0.7, { side: T.DoubleSide })
  const shoulder = (d, x) => (Math.abs(x) < 5.74 ? x : x + Math.sign(x) * branchWidth(d, Math.sign(x)))
  const compact = matchMedia('(pointer:coarse)').matches || Math.min(innerWidth, innerHeight) < 520
  const broken = [],
    gapVertices = []
  const breach = sites[id].gap ? sites[id] : null
  // Each road material has one draw. Selecting contiguous index runs per visible
  // sector keeps off-screen turns out of the GPU without changing their shape.
  const sectorCount = Math.ceil(L / 22)
  const sectors = Array.from({ length: sectorCount }, (_, i) => ({
    p: road(((i + 0.5) * L) / sectorCount).p,
    visible: false,
  }))
  const ribbons = new Map()
  const strip = (mat, path, count = 1152, reps = 1, col = null) => {
    const v = [],
      u = [],
      indx = [],
      rgb = []
    const offsets = []
    for (let i = 0; i < count; i++) {
      const sector = Math.floor((i * sectorCount) / count)
      if (offsets.length <= sector) offsets.push(indx.length)
      let a = (i * L) / count,
        b = ((i + 1) * L) / count
      let color = col?.(i)
      const fault = id === 5 && mat === asphalt && hazards.find((h) => Math.abs(h.d - (a + b) * 0.5) < 8.7)
      if (breach && mat === asphalt && Math.abs((a + b) * 0.5 - breach.d) < gapLength * 0.5) {
        // Preserve UVs and normals of each individual slab. Collapse one
        // outer lane on lap two and peel away the inner lip on lap three.
        const sign = gapSide(id)
        const cuts = [-6.65, 6.65, 0, gapInset(1) * sign, 6 * sign].sort((a, b) => a - b)
        for (let col = 0; col < cuts.length - 1; col++) {
          let n = v.length / 3
          const middle = (cuts[col] + cuts[col + 1]) * 0.5 * sign
          const first = middle > gapInset(1) ? 1 : 2
          for (const [d, q] of [
            [a, col],
            [a, col + 1],
            [b, col + 1],
            [b, col],
          ]) {
            const lane = cuts[q],
              pos = road(d, lane).p
            if (middle > 0 && middle < 6)
              gapVertices.push({
                offset: v.length + 1,
                base: pos.y,
                first,
                depth: 6.65 + Math.sin(a * 8 + lane * 0.34) * 1.74,
              })
            v.push(...pos.toArray())
            u.push(lane / 5, (d / L) * reps)
          }
          indx.push(n, n + 1, n + 2, n, n + 2, n + 3)
        }
        continue
      }
      if (fault) {
        const { x, w } = hazardAt(fault, 0)
        const cuts = [
          -6.65,
          x - w * 0.5 - 0.64,
          x - w * 0.5,
          x - 0.3,
          x + 0.3,
          x + w * 0.5,
          x + w * 0.5 + 0.64,
          6.65,
        ]
        const center = (a + b) * 0.5
        for (let col = 0; col < cuts.length - 1; col++) {
          let n = v.length / 3
          for (const [d, q] of [
            [a, col],
            [a, col + 1],
            [b, col + 1],
            [b, col],
          ]) {
            const lane = cuts[q],
              p = road(d, lane).p
            const weight = fracture(center, lane, (Math.PI / 2 - fault.phase) / 1.02)
            if (weight) broken.push({ offset: v.length + 1, base: p.y, fault, weight })
            v.push(p.x, p.y, p.z)
            u.push(lane / 5, (d / L) * reps)
          }
          indx.push(n, n + 1, n + 2, n, n + 2, n + 3)
        }
        continue
      }
      for (let j = 0; j < path.length - 1; j++) {
        let n = v.length / 3
        for (let [d, q] of [
          [a, j],
          [a, j + 1],
          [b, j + 1],
          [b, j],
        ]) {
          const [x, y] = path[q],
            point = road(
              d,
              shoulder(d, x) -
                (mat === asphalt || (mat === stripes && y < 0.02) || mat === rumble
                  ? Math.sign(x) * jumpWidth(d, Math.sign(x))
                  : 0),
              y,
            ).p
          v.push(...point.toArray())
          u.push(x / 5, (d / L) * reps)
          if (color) rgb.push(color.r, color.g, color.b)
        }
        indx.push(n, n + 1, n + 2, n, n + 2, n + 3)
      }
    }
    let geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(v, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(u, 2))
    if (col) geo.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
    geo.setIndex(indx)
    geo.computeVertexNormals()
    offsets.push(indx.length)
    if (!ribbons.has(mat)) ribbons.set(mat, [])
    ribbons.get(mat).push({ geo, offsets })
  }
  strip(
    asphalt,
    [
      [-6.65, 0],
      [6.65, 0],
    ],
    1536,
    Math.round(L / 5),
  )
  for (let s of [-1, 1]) {
    let pts = (p) => (s > 0 ? p : p.map(([x, h]) => [-x, h]).reverse())
    strip(
      stripes,
      pts([
        [5.76, 0.01],
        [5.93, 0.01],
      ]),
    )
    strip(
      edge,
      pts([
        [6.61, 0.001],
        [7.68, 0.001],
      ]),
    )
    strip(
      rumble,
      pts([
        [6, 0.006],
        [6.15, 0.051],
        [6.64, 0.051],
      ]),
      Math.round(L / 3) * 2,
      1,
      (i) => (i % 2 ? red.color : white.color),
    )
    if (id !== 4 && id !== 11)
      strip(
        ground,
        pts([
          [7.56, -0.02],
          ...(id === 2
            ? [
                [11, -0.4],
                [18, -1.5],
                [29, -8],
              ]
            : [1, 5, 10].includes(id)
              ? [
                  [9, -0.12],
                  [11, -7],
                ]
              : [
                  [13, -0.14],
                  [22, -0.85],
                  [37, -4.5],
                  [55, -20],
                ]),
        ]),
        520,
        Math.round(L / 5),
      )
    strip(
      rail,
      pts([
        [7.29, 0.12],
        [7.19, 0.205],
        [7.29, 0.32],
        [7.19, 0.45],
        [7.29, 0.551],
        [7.19, 0.655],
        [7.29, 0.733],
      ]),
      640,
    )
    strip(
      stripes,
      pts([
        [7.18, 0.69],
        [7.31, 0.745],
      ]),
      640,
    )
  }
  // Preserve the live vertex buffer for Volcano Run's animated fracture.
  let pavement
  const surfaces = []
  for (const [material, pieces] of ribbons) {
    const geo = pieces.length === 1 ? pieces[0].geo : mergeGeometries(pieces.map((x) => x.geo))
    const mesh = place(scene, geo, material)
    mesh.castShadow = material === rail
    if (material === asphalt) pavement = mesh
    const source = geo.index.array.slice()
    const spans = []
    let start = 0
    for (const { geo: piece, offsets } of pieces) {
      for (let i = 0; i < sectorCount; i++) {
        spans.push({
          sector: sectors[i],
          range: source.subarray(start + offsets[i], start + offsets[i + 1]),
        })
      }
      start += piece.index.count
      if (piece !== geo) piece.dispose()
    }
    geo.index.setUsage(T.DynamicDrawUsage)
    surfaces.push(roadSurface(mesh, spans, material === asphalt && (breach || broken.length)))
  }
  ribbons.clear()
  const bins = new Map(),
    o = new T.Object3D()
  const paint = surface(0xffffff, 0.63, 0.09)
  function instance(m, x, y, z, pitch, yaw, w, h, l, geometry = null, roll = 0, tint = null) {
    if (
      !geometry &&
      (m === white || m === concrete || m === dark || (m === orange && m.emissive.getHex() === 0))
    ) {
      tint = m.color
      m = paint
    }
    const bucket = m.uuid + (geometry?.uuid || '')
    if (!bins.has(bucket))
      bins.set(bucket, { mat: m, geo: geometry || new T.BoxGeometry(1, 1, 1), poses: [], colors: [] })
    o.position.set(x, y, z)
    o.scale.set(w, h, l)
    o.rotation.set(pitch, yaw, roll, 'YXZ')
    o.updateMatrix()
    const list = bins.get(bucket)
    list.poses.push(o.matrix.clone())
    if (tint != null) list.colors.push(new T.Color(tint))
  }
  function prop(m, d, x, y, w, h, l, yaw = 0, pitch = 0, shape = null, roll = 0) {
    const r = road(d, shoulder(d, x), y)
    instance(m, ...r.p.toArray(), r.pitch + pitch, r.yaw + yaw, w, h, l, shape, roll)
  }
  const tree = prev.tree || surface(0x326029, 0.93, 0, { side: T.DoubleSide }),
    plane = new T.PlaneGeometry(1, 1)
  const rock = prev.rock || surface(0x6c655b, 0.94, 0, { flatShading: true }),
    boulder = new T.DodecahedronGeometry(0.5, compact ? 1 : 2)
  const pos = boulder.attributes.position
  for (let j = 0; j < pos.count; j++) {
    const q = V().fromBufferAttribute(pos, j)
    const amount = 1 + Math.sin(q.x * 11 + q.z * 17) * 0.115 + Math.cos(q.y * 21 + q.z * 9) * 0.085
    q.multiplyScalar(amount)
    pos.setXYZ(j, q.x, q.y, q.z)
  }
  boulder.computeVertexNormals()
  const fabric = pennant(compact)
  const flag = label(
    ' TAILWHIP ',
    '#fff',
    id
      ? [
          '',
          '#b312a6',
          '#008781',
          '#207537',
          '#093e97',
          '#c63905',
          '#c41d47',
          '#aa4c00',
          '#186cad',
          '#ae370e',
          '#134ca0',
          '#2354b4',
        ][id]
      : '#ff3e07',
  )
  const arrow = surface(0xffffff, 0.41, 0.08, {
    side: T.DoubleSide,
    map: canvas(256, 256, (c) => {
      c.fillStyle = '#171c25'
      c.fillRect(0, 0, 256, 256)
      c.fillStyle = '#ff5906'
      c.beginPath()
      for (const [x, y] of [
        [10, 12],
        [119, 12],
        [238, 128],
        [119, 244],
        [10, 244],
        [129, 128],
      ])
        c.lineTo(x, y)
      c.fill()
    }),
  })
  // Static sponsor boards share one texture atlas and one material.
  const signs = surface(0xffffff, 0.71, 0.02, {
    side: T.DoubleSide,
    map: canvas(1024, 432, (ctx) => {
      sponsor.forEach((m, i) => ctx.drawImage(m.map.image, 0, i * 144))
    }),
  })
  const center = Array.from({ length: 200 }, (_, i) => road((i * L) / 200).p)
  for (const s of [-1, 1]) {
    for (let d = 0; d < L; d += 3.6) prop(steel, d, s * 7.38, 0.36, 0.115, 0.86, 0.124)
    for (let d = 0; d < L; d += 13) {
      const k = bend(d - 3, 26)
      if (k * s < -0.019) {
        prop(dark, d, s * 7.68, 1.29, 0.065, 1.7, 0.065)
        prop(arrow, d, s * 7.65, 1.65, 1.58, 1.32, 0.06, s * 1.03, 0, plane)
      }
    }
    for (let d = 0; d < L; d += 9.4) {
      if (!branchWidth(d, s) && (d < 65 || d > L - 54 || Math.sin(d * 0.037 + s) > 0.64)) {
        const sign = new T.PlaneGeometry(8.9, 0.92)
        const uv = sign.attributes.uv
        const row = 2 - Math.floor(mod(d, 26) / 9)
        for (let i = 0; i < uv.count; i++) uv.setY(i, (row + uv.getY(i)) / 3)
        const pose = road(d, s * 7.119, 0.562)
        const board = place(world, sign, signs, ...pose.p.toArray(), pose.pitch, pose.yaw - (s * pi) / 2)
        board.receiveShadow = true
        prop(dark, d, s * 7.253, 0.556, 0.107, 0.98, 8.98)
      }
    }
    for (let d = -46; d < 68; d += 11.5) {
      if (s === 1 && Math.abs(d - 11.5) < 0.3) continue
      prop(steel, d, s * 8.14, 2.8, 0.083, 5.6, 0.083)
      prop(flag, d, s * 8.14, 3.71, 3.84, 0.8, 1, s > 0 ? -0.46 : 0.46, 0, fabric.mesh, pi / 2)
    }
    if (id === 0 || id === 3)
      for (let d = 0; d < L; d += id === 3 ? 1.64 : 2.15) {
        const x = (12 + random() * 27) * s
        if (d > L - 35) continue
        if ((d < 75 || d > L - 72) && random() < 0.81) continue
        let point = road(d, shoulder(d, x), -2).p
        if (center.some((q) => q.distanceToSquared(point) < 185)) continue
        const h = (id === 3 ? 1.57 : 1) * (5 + random() * 12) * (Math.sin(0.033 * d + s) * 0.38 + 0.83)
        for (let r = 0; r < 2; r++)
          instance(
            tree,
            point.x,
            point.y + h * 0.42,
            point.z,
            0,
            (r * pi) / 2 + d,
            h * (0.43 + 0.13 * random()),
            h,
            1,
            plane,
          )
        if (Math.sin(0.036 * d + s) > 0.12)
          instance(
            rock,
            point.x,
            point.y,
            point.z,
            random(),
            d,
            6 + random() * 6,
            4 + random() * 8,
            8,
            boulder,
          )
      }
  }
  // Start gantry, lamps, lattice and grid boxes
  for (let s of [-1, 1]) {
    for (let z of [-0.58, 0.58]) for (let x of [7.75, 8.42]) box(world, steel, x * s, 3, z, 0.152, 6, 0.152)
    for (let i = 0; i < 6; i++)
      for (let j of [-1, 1])
        rod(world, steel, 0.055, [s * 7.75, i, 0.58 * j], [s * 7.75, i + 1, -0.58 * j], 6)
    box(world, concrete, 8.06 * s, 0.71, 0, 1.22, 1.45, 1.94, 0.09)
    box(world, orange, 8.06 * s, 1.385, 0, 1.24, 0.115, 1.96)
    for (let j = 0; j < 4; j++) box(world, steel, 0, 5.31 + j * 0.51, s * 0.632, 17, 0.066, 0.066)
    place(world, new T.PlaneGeometry(16.94, 1.95), face, 0, 6.15, s * 0.747, 0, s < 0 ? pi : 0)
  }
  box(world, dark, 0, 6.14, 0, 16.92, 1.91, 1.47)
  box(world, orange, 0, 5.154, 0, 17.06, 0.091, 1.43)
  box(world, dark, 0, 4.803, 0, 4.03, 0.631, 0.511)
  // One instanced draw for the five lenses. Keep their independent countdown values.
  const lamps = Array.from({ length: 5 }, () => ({
    material: { emissive: new T.Color(0xff1800), emissiveIntensity: 1.3 },
  }))
  const lens = surface(0x431909, 0.23, 0.1, { emissive: 0xffffff })
  lens.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      'totalEmissiveRadiance *= vColor.rgb;',
    )
  }
  const signals = new T.InstancedMesh(new T.CylinderGeometry(0.223, 0.223, 0.08, 16), lens, 5)
  const lightColor = new T.Color()
  lamps.forEach((_, i) => {
    signals.setMatrixAt(i, new T.Matrix4().makeRotationX(pi / 2).setPosition((i - 2) * 0.758, 4.79, 0.278))
    signals.setColorAt(i, lightColor)
  })
  scene.add(signals)
  for (let i = 0; i < 26; i++)
    for (let j = 0; j < 2; j++)
      prop((i + j) % 2 ? white : dark, -j * 0.46, -5.75 + i * 0.46, 0.014, 0.46, 0.009, 0.46)
  for (let i = 0; i < 8; i++) {
    let d = -4 - i * 3.65,
      x = gridLane(i)
    prop(white, d + 1.39, x, 0.014, 2.8, 0.008, 0.118)
    for (let s of [-1, 1]) prop(white, d + 0.91, x + s * 1.37, 0.014, 0.088, 0.008, 1)
  }
  // Enclosed rock gallery on the far straight
  if (id === 0)
    for (let i = 0; i < 13; i++) {
      let d = L * 0.45 + i * 4.2
      prop(concrete, d, 0, 6.95, 18, 1, 4.95)
      for (let s of [-1, 1]) {
        prop(concrete, d, 8.1 * s, 3.3, 1, 6.63, 0.94)
        prop(orange, d, 7.56 * s, 2, 0.055, 2.14, 0.77)
        prop(white, d, 5 * s, 6.35, 0.325, 0.14, 2.34)
      }
    }
  const padMat = surface(0xffffff, 0.32, 0.34, {
    map: canvas(256, 512, (c) => {
      c.fillStyle = '#111926'
      c.fillRect(0, 0, 256, 512)
      c.fillStyle = '#ff6000'
      for (let y = 0; y < 480; y += 111) {
        c.beginPath()
        for (let [x, j] of [
          [5, 74],
          [128, 8],
          [251, 74],
          [251, 116],
          [128, 52],
          [5, 116],
        ])
          c.lineTo(x, y + j)
        c.fill()
      }
    }),
    emissive: 0xff5e0b,
    emissiveIntensity: 0.26,
  })
  for (let p of pads) prop(padMat, p.d, p.x, 0.037, 3.2, 5.3, 1, 0, -pi / 2, plane)
  const launch = surface(0xffffff, 0.47, 0.2, {
    map: canvas(256, 256, (ctx) => {
      ctx.fillStyle = '#08111e'
      ctx.fillRect(0, 0, 256, 256)
      ctx.fillStyle = '#27ffeb'
      for (let i = -24; i < 255; i += 59) {
        ctx.beginPath()
        ;[
          [0, i + 48],
          [128, i],
          [256, i + 48],
          [256, i + 74],
          [128, i + 26],
          [0, i + 74],
        ].forEach(([x, y]) => ctx.lineTo(x, y))
        ctx.fill()
      }
      ctx.fillRect(0, 0, 7, 256)
      ctx.fillRect(249, 0, 7, 256)
    }),
  })
  launch.emissiveMap = launch.map
  launch.emissive.set(0x81e9ed)
  launch.emissiveIntensity = 0.65
  for (const { d, x, w, side } of ramps) {
    if (side) {
      // The grass detour grows out of a continuous curb. Keep its UVs in
      // metres, even along the tapered ends, so the texture never stretches.
      const pos = [],
        uv = [],
        index = []
      for (let n = 0; n <= 184; n++) {
        const at = d - 54 + n * 0.75
        for (const lateral of [6.61, 6.71 + jumpWidth(at, side)]) {
          pos.push(...road(at, side * lateral, -0.001).p.toArray())
          uv.push(lateral * 0.31, at * 0.31)
        }
        if (n) {
          const k = n * 2
          if (side === 1) index.push(k - 2, k - 1, k, k, k - 1, k + 1)
          else index.push(k - 1, k - 2, k, k - 1, k, k + 1)
        }
      }
      const geo = new T.BufferGeometry()
      geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
      geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
      geo.setIndex(index)
      geo.computeVertexNormals()
      const infield = (id >= 4 ? rock : grass).clone()
      infield.color.set(
        [
          0x9ee04b, 0x438f91, 0xd7df67, 0x98d747, 0x779af8, 0x963821, 0x914051, 0x8f6237, 0x369abb, 0xff9c54,
          0xb5fbff, 0x588baa,
        ][id],
      )
      infield.userData.infield = id
      infield.side = T.DoubleSide
      place(world, geo, infield).castShadow = false
      const sign = label(side > 0 ? 'AIR    >>>' : '<<<    AIR', '#12121a', '#ffce3f')
      for (const at of [d - 42, d - 24]) {
        prop(dark, at, side * 7.68, 1.19, 0.1, 2.32, 0.1)
        prop(sign, at, side * 7.07, 2.1, 4.25, 1.12, 1, -side * 0.31, 0, plane)
      }
      // A pair of short pennants makes the lip visible across the grass.
      for (const edge of [-1, 1]) {
        const r = road(d, x + edge * (w * 0.5 + 0.06), 1)
        instance(white, ...r.p.toArray(), 0, r.yaw, 0.081, 2, 0.081)
        r.p.y += 0.64
        instance(orange, ...r.p.toArray(), 0, r.yaw, 0.32, 0.7, 0.12)
      }
    }
    const at = road(d - 3, x, 0.008)
    // Match the physics surface even on a banked approach.
    const pitch = at.pitch + Math.atan(0.1)
    instance(dark, ...at.p.toArray(), pitch, at.yaw, w, 0.587, 6)
    at.p.y += 0.314
    instance(launch, ...at.p.toArray(), pitch - pi / 2, at.yaw, w, 6.04, 1, plane)
  }
  // Offset ribbons create distinct faster lines. Luminous studs and a painted divider mark the coast back to the main road.
  const shortcutMat = surface(0x18ffdd, 0.35, 0.4, { emissive: 0x1ad9c9, emissiveIntensity: 1.4 })
  for (const { start, end, side } of shortcuts) {
    const sign = label(side > 0 ? 'CUT   >>>' : '<<<   CUT', '#00182c', '#28edcc')
    for (let d = start + 19; d < end - 19; d += 2.2) {
      const x = (5.75 + branchWidth(d, side) * 0.5) * side
      const r = road(d, x, 0.039)
      instance(shortcutMat, ...r.p.toArray(), r.pitch, r.yaw, 0.19, 0.03, 1.45)
      if (d >= start + 29 && d < end - 29) {
        const q = road(d, 6.78 * side, 0.08)
        instance(dark, ...q.p.toArray(), r.pitch, r.yaw, 0.93, 0.13, 2.34)
        q.p.y += 0.085
        instance(shortcutMat, ...q.p.toArray(), r.pitch, r.yaw, 0.47, 0.06, 0.67)
      }
    }
    for (let d of [start - 5, start + 16]) {
      prop(dark, d, side * 7.98, 1.5, 0.085, 3, 0.085)
      prop(sign, d, side * 7.94, 2.52, 4.52, 1.19, 1, -side * 0.35, 0, plane)
    }
  }
  const advance = scenery({
    scene,
    prop,
    instance,
    center,
    random,
    plane,
    boulder,
    rock,
    steel,
    dark,
    white,
    concrete,
    orange,
    shortcutMat,
    tree,
    compact,
    paint,
    grass: ground,
  })
  const sector = sectorArt(scene, id, compact, label)
  const panel = switchArt(scene, id, label)
  const weather = atmosphere(scene, compact)
  combine(world)
  const batches = []
  for (let { mat, geo, poses, colors } of bins.values()) {
    let mesh = new T.InstancedMesh(geo, mat, poses.length)
    poses.forEach((m, i) => mesh.setMatrixAt(i, m))
    colors.forEach((color, i) => mesh.setColorAt(i, color))
    mesh.receiveShadow = true
    mesh.castShadow = mat !== padMat && !mat.userData.noShadow
    world.add(mesh)
    if (poses.length > 12 || mat.userData.range) {
      mesh.frustumCulled = false
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      if (mesh.instanceColor) mesh.instanceColor.setUsage(T.DynamicDrawUsage)
      const range =
        geo.userData.range || mat.userData.range || (mat === tree ? 315 : mat === rock ? 155 : 135)
      batches.push(roadsideBatch(mesh, poses, colors, compact && range < 230 ? range * 0.84 : range, submit))
    }
  }
  const { token, core } = tailPickup()
  // All gates share four instanced parts. The view animates light-weight transforms.
  const doubles = gates.map((g) => doubleGate(g))
  const capacity = gates.length + doubles.filter(Boolean).length
  const tokens = token.children.map(({ geometry, material }) => {
    const mesh = new T.InstancedMesh(geometry, material, capacity)
    mesh.frustumCulled = false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.receiveShadow = true
    mesh.castShadow = material === core
    scene.add(mesh)
    return mesh
  })
  const items = gates.map(({ d, x }, index) => {
    const g = new T.Object3D(),
      r = road(d, x, 1.04)
    g.position.copy(r.p)
    g.userData = { yaw: r.yaw, height: r.p.y, double: doubles[index] }
    if (doubles[index]) g.scale.setScalar(0.89)
    return g
  })
  function submit(mesh, n) {
    mesh.visible = n > 0
    mesh.count = n
    if (!n) return
    for (const attr of [mesh.instanceMatrix, mesh.instanceColor]) {
      if (!attr) continue
      attr.clearUpdateRanges()
      attr.addUpdateRange(0, n * attr.itemSize)
      attr.needsUpdate = true
    }
  }
  const upper = new T.Matrix4()
  const projection = new T.Matrix4(),
    cameraBounds = new T.Frustum()
  const dir = V(),
    v = V()
  // Retain the reflected view between mirror updates to avoid repacking
  // every other frame. Tight bounds serve both views and the shadow pass.
  let reflected = null
  const combined = {
    intersectsSphere: (s) => cameraBounds.intersectsSphere(s) || reflected.intersectsSphere(s),
    intersectsBox: (b) => cameraBounds.intersectsBox(b) || reflected.intersectsBox(b),
  }
  function cull(cam, shadows = null, mirror = null) {
    let count = 0
    for (const item of items)
      if (item.visible) {
        item.updateMatrix()
        for (const part of tokens) part.setMatrixAt(count, item.matrix)
        count++
        if (item.userData.double) {
          upper.copy(item.matrix)
          upper.elements[13] += 1.29
          for (const part of tokens) part.setMatrixAt(count, upper)
          count++
        }
      }
    for (const part of tokens) submit(part, count)
    const eye = cam.position
    cam.getWorldDirection(dir)
    if (shadows)
      cameraBounds.setFromProjectionMatrix(
        projection.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse),
      )
    reflected = mirror
    const view = mirror ? combined : shadows && cameraBounds
    // Cull whole roadside props, retaining a near margin for shadows and mirrors.
    const tangent = Math.tan((cam.fov * 0.5 * pi) / 180) * Math.max(1, cam.aspect)
    const threshold = Math.cos(Math.min(pi * 0.5, Math.atan(tangent) + 0.39))
    for (const sector of sectors) {
      v.subVectors(sector.p, eye)
      const d = v.length()
      sector.visible = d < 52 || (d < (compact ? 225 : 315) && (!!view || v.dot(dir) > threshold * d - 42))
    }
    for (const surface of surfaces) surface(view, shadows)
    for (const batch of batches) batch(eye, dir, threshold, view, shadows)
  }
  let previousDrop = -1
  function update(time, camera, hidden = false, distance = 0, reduced = false, focus = null) {
    fabric.update(time, reduced)
    panel(time, hidden ? null : focus, reduced)
    const switched = hidden ? 0 : focus?.openTime || 0
    sector(time, camera, hidden, distance, switched)
    if (breach) {
      const lap = lapOf(distance, L)
      const ahead = breach.d + lap * L - distance
      const drop = hidden || switched || !lap ? 0 : 1 - T.MathUtils.smoothstep(ahead, 39, 88)
      const key = lap + drop * 0.5
      if (previousDrop !== key) {
        const attr = pavement.geometry.attributes.position
        for (const k of gapVertices) attr.array[k.offset] = k.base - k.depth * (lap >= k.first ? drop : 0)
        attr.needsUpdate = true
        previousDrop = key
      }
    }
    for (let i = 0; i < lamps.length; i++) {
      const { emissive, emissiveIntensity } = lamps[i].material
      signals.setColorAt(i, lightColor.copy(emissive).multiplyScalar(Math.max(0.015, emissiveIntensity)))
    }
    signals.instanceColor.needsUpdate = true
    if (broken.length) {
      const attr = pavement.geometry.attributes.position
      let fault, level
      for (const k of broken) {
        if (fault !== k.fault) {
          fault = k.fault
          level = hazardAt(fault, time).level
        }
        attr.array[k.offset] = k.base + k.weight * level
      }
      attr.needsUpdate = true
    }
    advance(time, camera, hidden)
    weather(time, camera)
    if (prev.clock) prev.clock.value = time
  }
  return { asphalt, grass, tree, rock, pavement, items, lamps, world, cull, update }
}
