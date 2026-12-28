import { switchSite } from './switches.js'
import * as T from 'three'
import { pi, box, sphere, place, rod, torus, surface, combine } from './parts.js'
import { L, road, courses } from './courses.js'
import { sectorState } from './dynamics.js'
import {
  sites,
  lapOf,
  bridgeX,
  bridgeWidth,
  bridgeLength,
  lipHeight,
  gapSide,
  gapLength,
} from './sector-plan.js'

const { sin, cos } = Math
const ease = (n, a, b) => T.MathUtils.smoothstep(n, a, b)
function group(parent, x = 0, y = 0, z = 0) {
  const object = new T.Group()
  object.position.set(x, y, z)
  parent.add(object)
  return object
}
function lit(color, value = 1.5) {
  return surface(color, 0.37, 0.22, { emissive: color, emissiveIntensity: value })
}
// Instanced flecks give an approaching racer a sense of speed without issuing
// a draw for each individual snowball, spark, bubble or fragment.
function flecks(parent, m, count, geo = new T.OctahedronGeometry(1)) {
  const mesh = new T.InstancedMesh(geo, m, count)
  parent.add(mesh)
  mesh.frustumCulled = false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const point = new T.Object3D()
  return (visible, t, set) => {
    mesh.visible = visible
    if (!visible) return
    for (let i = 0; i < count; i++) {
      point.rotation.set(i + t * 0.7, t + i * 3.3, i * 13 + t)
      set(point, i, (i * 0.618034 + t) % 1)
      point.updateMatrix()
      mesh.setMatrixAt(i, point.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  }
}
function mountain({ root, chrome, beam, ice, steel, sign, compact }) {
  const spill = group(root, -9.94, 0, 0)
  for (let i = 0; i < 65; i++) {
    const lump = place(
      spill,
      new T.DodecahedronGeometry(1),
      i % 7 === 0 ? chrome : ice,
      1.5 * sin(i * 13),
      0.52,
      -22 + i * 0.72,
      i,
      i * 0.7,
      i * 0.16,
    )
    lump.scale.set(1.65, 1.6 + 0.7 * cos(i * 12), 2.36)
  }
  combine(spill)
  const arch = group(root, -9.42, 0, -2)
  for (const x of [-2.83, 2.83]) {
    box(arch, steel, x, 2.45, 0, 0.27, 4.9, 0.49)
    for (let j = 0; j < 5; j++) box(arch, beam, x, 1.1 + j * 0.81, 0.23, 0.29, 0.31, 0.08)
  }
  box(arch, steel, 0, 4.93, 0, 6, 0.52, 0.65)
  box(arch, sign('AVALANCHE'), 0, 4.9, 0.36, 5.8, 1.08, 0.08)
  combine(arch)
  const powder = flecks(root, ice, compact ? 28 : 60, new T.DodecahedronGeometry(0.9))
  return ({ active }, t, open) => {
    spill.position.x = -9.94 - 10 * open
    spill.position.y = 1.28 * sin(pi * open) - 4 * open * open
    spill.rotation.z = open * 0.64
    spill.visible = open < 1
    powder(active && open < 1, t * 0.93, (p, i, u) => {
      p.position.set(-6.9 - open * 7.4 - u * 4, 0.2 + sin(pi * u) * (3.1 + sin(i) * 2.2), sin(i * 8) * 19)
      p.scale.setScalar((0.4 + 0.44 * cos(1.4 * i) ** 2) * sin(u * pi))
    })
  }
}
function drawbridge({ root, beam, steel, chrome, sign, glow }) {
  const hinge = group(root, bridgeX, 0.035, bridgeLength)
  box(hinge, steel, 0, -0.16, -bridgeLength / 2, bridgeWidth, 0.32, bridgeLength)
  for (const sign of [-1, 1]) {
    const x = sign * (bridgeWidth * 0.5 - 0.16)
    box(hinge, glow, x, 0.02, -bridgeLength / 2, 0.19, 0.05, bridgeLength)
    for (let j = 0; j < 4; j++)
      box(hinge, beam, sign * 1.04, 0.031, -1.3 - j * 2.13, 2.34, 0.053, 0.39, 0, 0, -sign * 0.43)
    rod(hinge, chrome, 0.15, [x, -0.38, -0.17], [x, -0.38, -8.74])
  }
  combine(hinge)
  // Suspension frame above both lanes. The right lane remains level.
  const truss = group(root)
  for (const side of [-1, 1]) {
    const x = 7.75 * side
    box(truss, steel, x, 5, 0, 0.76, 10, 1.51)
    box(truss, glow, x, 5, 0.79, 0.18, 10, 0.12)
    for (const dir of [-1, 1]) {
      rod(truss, chrome, 0.12, [x, 9, 0], [x, 0.12, dir * 17])
      rod(truss, beam, 0.068, [x, 8.55, 0], [x, 0.38, dir * 15])
    }
  }
  box(truss, steel, 0, 8.87, 0, 15.67, 1.04, 0.83)
  box(truss, glow, 0, 8.17, 0, 15.47, 0.17, 0.42)
  box(truss, sign('HARBOR LIFT'), 0, 8.91, 0.51, 7.22, 1.29, 0.1)
  combine(truss)
  return (_, t, open, lap) => {
    hinge.rotation.x = Math.atan((lipHeight(lap) * open) / bridgeLength)
    hinge.scale.z = 1 / cos(hinge.rotation.x)
  }
}
function rupture({ id, root, steel, chrome, glow, warning, beam, compact }) {
  const hot = id === 5,
    side = gapSide(id),
    net = group(root),
    bed = group(root)
  const light = hot ? lit(0xff4505, 2) : beam
  for (const band of [bed, net]) {
    const x = band === bed ? 4.05 : 1.05,
      w = band === bed ? 3.91 : 2.1
    if (hot) {
      box(band, light, x * side, -0.27, 0, w, 0.34, gapLength + 0.04)
      for (let i = -5; i <= 5; i++)
        box(
          band,
          warning,
          (x + 0.38 * sin(i * 23)) * side,
          -0.072,
          i,
          w * 0.51,
          0.067,
          0.18,
          0,
          0,
          0.34 * sin(i),
        )
    } else {
      for (let i = 0; i <= 6; i++)
        box(band, glow, (x + w * (i / 6 - 0.5)) * side, -0.21, 0, 0.032, 0.06, gapLength)
      for (let i = -6; i <= 6; i++) box(band, glow, x * side, -0.21, i, w, 0.06, 0.027)
    }
    for (const z of [-6, 6]) {
      box(band, steel, x * side, -0.22, z, w, 0.61, 0.42)
      for (let j = 0; j < 6; j++) {
        box(band, warning, (x + w * (j / 6 - 0.42)) * side, 0.106, z, 0.42, 0.07, 0.25, 0, 0, 0.45)
      }
    }
    combine(band)
  }
  const pontoon = group(root, side * 4.05, -0.27, 0)
  box(pontoon, steel, 0, 0, 0, 3.9, 0.45, 11.9)
  for (let i = -4; i <= 4; i += 2) box(pontoon, chrome, 0, -0.42, i, 3.91, 0.4, 0.4)
  for (const x of [-1.87, 1.87]) box(pontoon, warning, x, 0.23, 0, 0.13, 0.08, 11.96)
  if (!hot)
    for (const j of [-1, 1]) {
      rod(pontoon, glow, 0.71, [0, -0.78, j * 3], [0, -1.55, j * 3], 12, 1.1)
      box(pontoon, glow, 0, -0.32, j * 6, 3.88, 0.18, 0.21)
    }
  combine(pontoon)
  const particles = flecks(root, light, compact ? 23 : 50)
  return ({ edge }, t, open, lap) => {
    bed.visible = open > 0.06
    net.visible = lap === 2 && bed.visible
    pontoon.position.y = -0.27 - 6.4 * open * open
    pontoon.rotation.z = -side * open * 0.57
    pontoon.rotation.x = open * 0.46
    particles(bed.visible, t * (hot ? 0.98 : 0.59), (p, i, u) => {
      const x = edge + 0.6 + (5.26 - edge) * (0.5 + 0.5 * cos(i * 137))
      p.position.set(
        x * side,
        hot ? 0.22 + sin(pi * u) * (1.23 + 0.71 * cos(i * 16)) : 3.4 * u,
        5.48 * sin(i * 31),
      )
      p.scale.set(0.082, 0.212, 0.09).multiplyScalar(sin(u * pi))
    })
  }
}
function locks({ root, steel, chrome, warning, glow, sign }) {
  const frame = group(root)
  for (const s of [-1, 1]) {
    box(frame, steel, s * 7.69, 4, 0, 1.31, 8, 3)
    box(frame, chrome, s * 7.65, 5, 1.61, 1, 6, 0.39)
    for (let n = 0; n < 8; n++) box(frame, warning, 7.63 * s, 1 + n * 0.64, 1.9, 0.87, 0.17, 0.14)
  }
  box(frame, steel, 0, 8.43, 0, 16.8, 1.42, 3.37)
  box(frame, sign('PRESS 07'), 0, 8.28, 1.77, 6.62, 1.35, 0.11)
  combine(frame)
  const pairs = [-1, 1].map((s) => {
    const piston = group(root, s * 3.09, 0, 0)
    for (let j of [-1, 1]) {
      rod(piston, chrome, 0.61, [1.41 * j, 1.24, 0], [1.41 * j, 7.54, 0], 14)
      rod(piston, steel, 0.79, [1.41 * j, 1.09, 0], [1.41 * j, 3.11, 0], 14)
      for (let n = 0; n < 3; n++)
        torus(piston, glow, 1.41 * j, 1.95 + n * 0.39, 0, 0.79, 0.084, 0, pi * 0.5, 16)
    }
    box(piston, steel, 0, 0.62, 0, 5.35, 1.24, 2.89)
    for (let j = -2; j <= 2; j++) box(piston, warning, 1.01 * j, 0.61, 1.47, 0.49, 1.18, 0.05, 0, 0, 0, -0.51)
    box(piston, glow, 0, 0.081, 0, 5.51, 0.14, 3.13)
    combine(piston)
    return { piston, s }
  })
  return ({ sign }, t, open) => {
    for (const { piston, s } of pairs) {
      const down = sign === s ? open : 0
      piston.position.y = (1 - down) * (4.86 + 0.54 * sin(t * 3 + s)) + 0.079
    }
  }
}
// Soft, hinged wing surfaces, with luminous tips.
function manta({ root, beam, chrome, glow, compact }) {
  const ray = group(root),
    skin = surface(0x21558f, 0.34, 0.25, { side: T.DoubleSide, emissive: 0x0f4783, emissiveIntensity: 0.48 }),
    white = lit(0xd4f6ff, 0.48)
  sphere(ray, skin, 0, 0.24, 0, 2.09, 0.84, 2.48, 18)
  sphere(ray, white, 0, -0.078, 0.22, 1.86, 0.54, 2.21, 16)
  for (const s of [-1, 1]) {
    rod(ray, skin, 0.26, [s * 1, 0.24, 1.31], [s * 1.26, 0.5, 3.21], 12, 0.074)
    sphere(ray, glow, 1.28 * s, 0.48, 1.87, 0.35, 0.33, 0.35, 10)
    sphere(ray, chrome, 1.31 * s, 0.48, 2.06, 0.18, 0.21, 0.23, 10)
    for (let j = 0; j < 6; j++)
      sphere(ray, beam, s * (1.03 + 0.2 * sin(j)), 0.96 - 0.024 * j, -1.21 + j * 0.36, 0.112, 0.099, 0.18, 8)
  }
  combine(ray)
  const wings = [1, -1].map((s) => {
    const wing = group(ray, s * 1.22, 0.43, 0)
    const shape = new T.Shape()
    shape.moveTo(-0.18, 1.62)
    shape.bezierCurveTo(1.91, 1.39, 3.11, 0.19, 5.61, -0.93)
    shape.bezierCurveTo(3.05, -0.96, 1.42, -1.73, -0.15, -1.81)
    shape.closePath()
    const geom = new T.ExtrudeGeometry(shape, {
      depth: 0.14,
      curveSegments: 9,
      bevelThickness: 0.047,
      bevelSize: 0.047,
      bevelSegments: 1,
    })
    place(wing, geom, skin, 0, 0.16, 0, pi / 2)
    for (let i = 0; i < 10; i++) {
      const x = 0.28 + i * 0.46
      sphere(wing, i % 3 ? beam : glow, x, 0.215, 1.46 - x * 0.475, 0.17, 0.085, 0.1, 8)
      sphere(wing, glow, x, -0.059, 0.89 - x * 0.4, 0.16, 0.06, 0.094, 8)
    }
    combine(wing)
    wing.scale.x = s
    return { wing, s }
  })
  const tail = group(ray, 0, 0.23, -1.42)
  rod(tail, skin, 0.28, [0, 0, 0], [0, 0.44, -5.62], 9, 0.034)
  sphere(tail, beam, 0, 0.44, -5.55, 0.12, 0.09, 0.47, 8)
  const bubbles = flecks(root, beam, compact ? 17 : 32)
  return ({ x, y, phase }, t, open, lap) => {
    ray.position.set(x, y + (!lap ? 3.7 : 0), 0)
    ray.rotation.y = 0.47 * Math.cos(phase)
    ray.rotation.z = -0.14 * cos(phase)
    for (const { wing, s } of wings) wing.rotation.z = s * (0.36 + 0.26 * sin(t * 2.48))
    tail.rotation.y = 0.29 * sin(t * 1.98)
    bubbles(true, t * 0.41, (p, i, u) => {
      p.position.set(x + sin(i * 19) * 2.7, ray.position.y - 0.6 + u * 5.3, -2.16 - u * 3.87)
      p.scale.setScalar(0.07 * sin(pi * u))
    })
  }
}
function current({ id, root, surfaceLeaf, steel, glow, beam, ice, chrome, compact }) {
  const vortex = group(root),
    hoop = group(vortex, 0, 1.72, 0)
  const timber = surface(id === 9 ? 0xb7522c : 0x753a23, 0.83, 0.02)
  if (id === 4) {
    torus(hoop, chrome, 0, 0, 0, 2.96, 0.19)
    torus(hoop, beam, 0, 0, 0.23, 2.83, 0.051)
    for (let s = 0; s < 16; s++) {
      const theta = (s * pi) / 8
      box(
        hoop,
        s % 2 === 0 ? glow : steel,
        3.13 * sin(theta),
        3.13 * cos(theta),
        0,
        0.112,
        0.58,
        0.45,
        0,
        0,
        0,
        -theta,
      )
    }
  } else if (id === 6) {
    for (const s of [-1, 1]) {
      box(hoop, timber, 2.43 * s, 0, 0, 0.18, 4.66, 0.25)
      for (let i = 0; i < 4; i++) {
        sphere(hoop, glow, 2.43 * s, -0.96 + i * 0.96, 0, 0.31, 0.43, 0.31, 10)
        box(hoop, steel, 2.43 * s, -0.51 + i * 0.96, 0, 0.25, 0.12, 0.25)
      }
    }
    box(hoop, timber, 0, 2.4, 0, 5.93, 0.28, 0.51)
    box(hoop, beam, 0, 2.57, 0, 5.93, 0.083, 0.51)
  } else {
    for (let i = 0; i < 16; i++) {
      const theta = (i - 7.5) * 0.263
      const x = 3.1 * sin(theta),
        y = 3.1 * cos(theta)
      if (id === 10) {
        place(
          hoop,
          new T.ConeGeometry(0.55, 1.47 + 0.32 * sin(i), 5),
          i % 2 ? ice : glow,
          x,
          y,
          0,
          0,
          0,
          -theta,
        )
      } else if (id === 3) {
        const foliage = i % 4 === 0 ? glow : surfaceLeaf
        sphere(hoop, foliage, x, y, 0, 0.66, 0.46, 0.45, 10)
        rod(hoop, timber, 0.176, [x, y, 0], [3.1 * sin(theta + 0.33), 3.1 * cos(theta + 0.33), 0], 7)
      } else if (id === 9) {
        box(hoop, timber, x, y, 0, 0.88, 0.77, 1.06, 0.12, 0, 0, -theta)
      } else {
        sphere(hoop, i % 4 === 0 ? ice : glow, x, y, 0, 0.55, 0.5, 0.51, 10)
      }
    }
    torus(hoop, beam, 0, 0, 0.54, 2.76, 0.049)
  }
  combine(hoop)
  const specks = flecks(vortex, beam, compact ? 14 : 30)
  return ({ active, lane }, t) => {
    vortex.visible = active
    if (!active) return
    vortex.position.x = lane
    if (id === 4) hoop.rotation.z = t * 0.49
    if (id === 2) hoop.scale.y = 1 + 0.07 * sin(t * 3)
    specks(true, t * (id === 6 ? 0.37 : 0.59), (p, i, u) => {
      const theta = i * 9 + t * 1.84
      p.position.set(2.36 * sin(theta), 1.81 + 2.4 * cos(theta), -2.8 + u * 6)
      p.scale.set(0.079, 0.079, 0.17).multiplyScalar(sin(u * pi))
    })
  }
}

export function switchArt(parent, id, label) {
  const s = switchSite(id)
  const root = group(parent)
  const r = road(s.d, s.x, 0.068)
  root.position.copy(r.p)
  root.rotation.set(r.pitch, r.yaw, 0, 'YXZ')
  const pad = group(root),
    neon = lit(0x28fff0, 1.22),
    dark = surface(0x151934, 0.36, 0.36)
  const active = lit(0xffad22, 1.37)
  const motif = s.cafe ? lit(0xf5303a, 0.37) : neon
  const sign = label(s.label, '#f7f5de', s.cafe ? '#d1270d' : '#0f1931')
  box(pad, dark, 0, 0.018, 0, 2.95, 0.082, 3.13, 0.035)
  for (const side of [-1, 1]) {
    box(pad, neon, 1.42 * side, 0.066, 0, 0.086, 0.076, 3.09)
    for (let n = 0; n < 3; n++)
      box(pad, neon, side * 0.56, 0.074, n * 0.95 - 0.9, 1.21, 0.068, 0.21, 0, 0, -side * 0.44)
  }
  const width = s.cafe ? 5.95 : 3.24
  box(pad, sign, 0, 3.4, 0, width, 0.79, 0.16)
  box(pad, motif, 0, 3.87, 0, width + 0.07, 0.15, 0.3)
  if (s.cafe) {
    for (let j = -6; j <= 6; j++)
      box(pad, j % 2 ? motif : active, j * 0.47, 4.15, -1.21, 0.49, 0.12, 3.45, 0, -0.16)
    for (const side of [-1, 1]) {
      box(pad, dark, 2.92 * side, 1.62, 0, 0.24, 3.35, 0.22)
      sphere(pad, motif, 2.55 * side, 2.37, 0, 0.29, 0.46, 0.29, 10)
    }
  }
  combine(pad)
  const windowPane = s.cafe
    ? box(
        root,
        surface(0x8dfbff, 0.11, 0.24, { transparent: true, opacity: 0.38 }),
        0,
        1.49,
        0,
        5.57,
        2.98,
        0.08,
      )
    : null
  const target = group(root, 0, 1.35)
  for (const rad of [0.57, 0.34]) place(target, new T.TorusGeometry(rad, 0.078, 6, 22), neon)
  place(target, new T.OctahedronGeometry(0.24), active)
  combine(target)
  const bits = flecks(root, neon, 20)
  const heli = group(root),
    rotor = group(heli, 0, 0.94)
  const cable = place(heli, new T.CylinderGeometry(0.034, 0.034, 1, 6), neon)
  if (s.heli) {
    sphere(heli, active, 0, 0, 0, 1.31, 1.04, 2.1, 16)
    sphere(heli, dark, 0, 0.2, -0.78, 1.34, 0.87, 1.45, 14)
    rod(heli, active, 0.47, [0, 0.07, 0.45], [0, 0.38, 4.27], 9, 0.14)
    box(heli, motif, 0, 0.72, 4.1, 0.16, 1.45, 0.68)
    for (const side of [-1, 1]) {
      rod(heli, dark, 0.091, [side * 0.91, -1.13, 1.29], [side * 0.91, -1.13, -1.37], 8)
      rod(heli, dark, 0.09, [0, 0, 0], [side * 0.9, -1.15, 0], 7)
    }
    box(rotor, dark, 0, 0.16, 0, 7.84, 0.058, 0.19)
    box(rotor, dark, 0, 0.16, 0, 0.19, 0.058, 7.84)
    cable.userData.keep = true
    combine(heli)
    combine(rotor)
  }
  const path = group(parent)
  if (id === 8) {
    const r = road(s.end, 0, 0.095)
    path.position.copy(r.p)
    path.rotation.set(r.pitch, r.yaw, 0, 'YXZ')
    for (let n = 0; n < 9; n++)
      for (const side of [-1, 1])
        box(path, neon, side * 1.29, 0.01, n * 2.48 - 2, 2.79, 0.055, 0.21, 0, 0, -side * 0.36)
    combine(path)
  }
  return (time, c, reduced) => {
    const z = c ? ((c.d % L) + L) % L : 0
    root.visible = !!c && !c.trial && !c.competitive && z > s.d - 135 && z < s.end + 55
    path.visible = root.visible && id === 8 && !!c.openTime
    if (!root.visible) return
    const active = c.openTime || 0
    pad.visible = s.cafe || !active
    if (windowPane) windowPane.visible = !active
    target.visible = !active
    target.rotation.y = reduced ? 0 : 0.37 * sin(time * 4)
    target.position.y = 1.28 + (reduced ? 0 : 0.17 * sin(time * 3))
    const phase = Math.min(1, (5 - active) * 1.93)
    bits(!reduced && phase < 1, 0, (k, i) => {
      k.position.set(
        sin(i * 3.2) * phase * 3.51,
        1.2 + sin(i * 4) * phase + sin(pi * phase) * 1.7,
        -phase * (4 + (i % 7)),
      )
      k.scale.setScalar(0.19 * (1 - phase))
    })
    heli.visible = s.heli
    if (!s.heli) return
    const d = c.heliPull ? c.d + 14 : s.end + 12 * sin(time * 0.72)
    const targetRoad = road(d, 3.9 * sin(time * 1.23), 7.84 + sin(time * 1.8))
    root.updateWorldMatrix(true, false)
    const offset = root.worldToLocal(targetRoad.p)
    heli.position.copy(offset)
    heli.rotation.y = targetRoad.yaw - r.yaw
    rotor.rotation.y = time * (reduced ? 2 : 27)
    cable.visible = !!c.heliPull
    if (cable.visible) {
      heli.updateWorldMatrix(true, false)
      const a = heli.worldToLocal(road(c.d, c.x, 1 + c.air).p)
      cable.position.copy(a).multiplyScalar(0.5)
      cable.scale.y = a.length()
      cable.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), a.normalize())
    }
  }
}

export function sectorArt(parent, id, compact, label) {
  const site = sites[id],
    anchor = road(site.d),
    root = group(parent)
  root.name = 'Live sector / ' + site.name
  root.position.copy(anchor.p)
  root.rotation.set(anchor.pitch, anchor.yaw, 0, 'YXZ')
  const roadCue = group(root),
    safe = lit(0x23ffc3, 1.35)
  for (let i = 0; i < 3; i++)
    for (const s of [-1, 1])
      box(roadCue, safe, 0.75 * s, 0.12, 2.61 + i * 1.95, 1.76, 0.059, 0.28, 0, 0, -s * 0.47)
  combine(roadCue)
  const style = {
    id,
    root,
    compact,
    ice: surface(0xe7f9ff, 0.49, 0.04),
    steel: surface(0x19233a, 0.36, 0.55),
    chrome: surface(0x8a9cae, 0.31, 0.67),
    warning: lit(0xff6904, 0.88),
    glow: lit(courses[id].accent, 1.26),
    beam: lit(id === 8 ? 0x4afaff : id === 1 ? 0x00e2ff : id === 3 ? 0xfaf34d : 0xfff3c0),
    sign: (name) => label(name, '#14182a', '#ffdb56'),
  }
  if (id === 3) style.surfaceLeaf = surface(0x296f28, 0.89, 0.03)
  const animate = (
    { 0: mountain, 1: drawbridge, 5: rupture, 7: locks, 8: manta, 11: rupture }[id] || current
  )(style)
  const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion:reduce)').matches
  return (time, camera, hidden, d, switched = 0) => {
    let lap = lapOf(d, L)
    const ahead = site.d + lap * L - d
    root.visible =
      !hidden && ahead < 156 && ahead > -72 && camera.position.distanceToSquared(anchor.p) < 165 ** 2
    if (!root.visible) return
    if (switched) {
      if (site.cut || site.launch) lap = 2
      if (site.gap || site.press || site.reef) lap = 0
    }
    const state = sectorState(id, lap, time)
    const open =
      switched && lap && (site.launch || site.cut)
        ? reduced
          ? 1
          : Math.min(1, (5 - switched) * 3)
        : lap
          ? reduced
            ? 1
            : 1 - ease(ahead, site.cut ? 57 : 39, site.cut ? 116 : 88)
          : 0
    roadCue.visible = state.active
    roadCue.position.x = state.lane
    roadCue.position.z = site.gap || site.launch ? 8.18 : 0
    animate(state, time, open, lap)
  }
}
