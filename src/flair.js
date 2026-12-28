import * as T from 'three'
import { road } from './courses.js'
import { lineLife, arcDuration, wrapGap } from './lines.js'
import { recipes } from './fusion.js'

// Draw every continuous trail as one mesh. No meshes, materials or GPU
// attributes are created when a power activates or the camera switches.
const tau = Math.PI * 2
const paint = [
  0xff6831, 0x25d9ff, 0xffce26, 0xd99bff, 0x4dff95, 0xfdffff, 0xff739f, 0x42fff5, 0x7ea8ff, 0xffb931,
]
const flux = paint.map((hex) => new T.Color(hex).multiplyScalar(1.9))
const gold = new T.Color(0xffd060).multiplyScalar(2.1)
const ember = new T.Color(0xff3406).multiplyScalar(2.6)
const frost = new T.Color(0x95ffff).multiplyScalar(1.4)
export function whipPose(car, reduced) {
  return !car.whip || reduced
    ? 0
    : Math.sin(Math.PI * Math.pow(1 - car.whip / arcDuration, 0.72)) * car.whipDir
}

export function racingFlair(scene) {
  const max = 8 * 102 * 18 + 512
  const geo = new T.BufferGeometry()
  const pos = new T.BufferAttribute(new Float32Array(max * 3), 3).setUsage(T.DynamicDrawUsage)
  const rgb = new T.BufferAttribute(new Float32Array(max * 4), 4).setUsage(T.DynamicDrawUsage)
  geo.setAttribute('position', pos)
  geo.setAttribute('color', rgb)
  const stripe = new T.Mesh(
    geo,
    new T.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      side: T.DoubleSide,
      depthWrite: false,
      forceSinglePass: true,
    }),
  )
  stripe.frustumCulled = false
  stripe.renderOrder = 1
  scene.add(stripe)
  const batch = (geometry, capacity, shine = false) => {
    const material = shine
      ? new T.MeshBasicMaterial({ transparent: true, opacity: 0.78, depthWrite: false })
      : new T.MeshStandardMaterial({ metalness: 0.14, roughness: 0.5 })
    const m = new T.InstancedMesh(geometry, material, capacity)
    m.instanceMatrix.setUsage(T.DynamicDrawUsage)
    m.frustumCulled = false
    m.count = 0
    scene.add(m)
    return m
  }
  const drops = batch(new T.SphereGeometry(1, 10, 8), 160)
  const rings = batch(new T.TorusGeometry(1, 0.036, 6, 32), 40, true)
  const plane = batch(new T.CircleGeometry(1, 24), 8, true)
  const dummy = new T.Object3D(),
    tint = new T.Color()
  function draw(mesh, color, x, y, z, sx, sy, sz, rx, ry, rz, base = null) {
    if (mesh.count >= mesh.instanceMatrix.count) return
    dummy.position.set(x, y, z)
    dummy.rotation.set(rx, ry, rz, 'YXZ')
    dummy.scale.set(sx, sy, sz)
    dummy.updateMatrix()
    if (base) dummy.matrix.premultiply(base)
    mesh.setMatrixAt(mesh.count, dummy.matrix)
    mesh.setColorAt(mesh.count++, tint.set(color).multiplyScalar(mesh === drops ? 1 : 1.6))
  }
  let i = 0
  const point = (r, x, h, color, alpha) => {
    const xw = r.p.x + x * r.right,
      zw = r.p.z - x * r.lateral
    pos.setXYZ(i, xw, r.p.y + h, zw)
    rgb.setXYZW(i++, color.r, color.g, color.b, alpha * r.alpha)
  }
  const ribbon = (a, b, left, right, h, color, alpha) => {
    point(a, left, h, color, alpha)
    point(b, left, h, color, alpha)
    point(a, right, h, color, alpha)
    point(a, right, h, color, alpha)
    point(b, left, h, color, alpha)
    point(b, right, h, color, alpha)
  }
  // Smooth tapered brushes use a swept, tangent-aligned elliptical profile.
  const brushGeometry = new T.BufferGeometry(),
    segments = 22,
    radial = 10
  const vertices = 8 * (segments + 1) * radial,
    idx = []
  const brushPos = new T.BufferAttribute(new Float32Array(vertices * 3), 3).setUsage(T.DynamicDrawUsage)
  const brushColor = new T.BufferAttribute(new Float32Array(vertices * 3), 3).setUsage(T.DynamicDrawUsage)
  for (let j = 0; j < vertices; j += radial) {
    if (j % (radial * (segments + 1)) === segments * radial) continue
    for (let h = 0; h < radial; h++) {
      const a = j + h,
        b = j + ((h + 1) % radial)
      idx.push(a, a + radial, b, b, a + radial, b + radial)
    }
  }
  brushGeometry.setAttribute('position', brushPos)
  brushGeometry.setAttribute('color', brushColor)
  brushGeometry.setIndex(idx)
  const brush = new T.Mesh(
    brushGeometry,
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.56, side: T.DoubleSide }),
  )
  brush.frustumCulled = false
  scene.add(brush)
  const pt = new T.Vector3(),
    axis = new T.Vector3(),
    across = new T.Vector3(),
    vertical = new T.Vector3()
  let tails = 0
  function tail(car, model, reduced) {
    const id = car.character,
      sgn = car.whipDir || 1
    const t = 1 - car.whip / arcDuration
    const amp = Math.sin(Math.PI * Math.pow(t, 0.74))
    const reach = reduced ? 0.68 : amp
    const robot = id === 7,
      tongue = id === 4,
      shark = id === 1
    const color = tongue ? 0xff5a83 : paint[id]
    const m = model.matrix
    const start = tails * (segments + 1) * radial
    const grow = reduced ? 0.72 : Math.min(1, amp * 2.5)
    if (!robot) tails++
    const length = tongue ? 3.08 : robot ? 2.61 : 2.86
    const z0 = tongue ? -0.65 : 0.52
    const y0 = tongue ? 1.52 : 1.08
    for (let j = 0; j <= segments; j++) {
      const p = j / segments
      const x = sgn * (0.21 + reach * p * length)
      const y = y0 + 0.16 * Math.sin(p * Math.PI) + p * (robot ? 0 : 0.31 * amp)
      const z = z0 + Math.sin(p * 3.04) * reach * (robot ? 0.12 : 1.02)
      if (robot) {
        if (j % 4 === 0) {
          draw(
            drops,
            j % 8 === 0 ? 0xeaffff : 0x17dfff,
            x,
            y,
            z,
            0.45 * reach,
            0.21 * (1 - p * 0.8),
            0.21 * (1 - p * 0.8),
            0,
            0,
            0,
            m,
          )
          draw(rings, 0x40ffff, x, y, z, 0.28 - 0.18 * p, 0.28 - 0.18 * p, 0.94, 0, Math.PI * 0.5, 0, m)
        }
        continue
      }
      axis
        .set(
          sgn * length * reach,
          0.16 * Math.PI * Math.cos(p * Math.PI) + 0.31 * amp,
          3.04 * Math.cos(p * 3.04) * reach * 1.02,
        )
        .normalize()
      across.set(-axis.z, 0, axis.x).normalize()
      vertical.crossVectors(across, axis)
      const w =
        grow *
        (tongue
          ? 0.072
          : shark
            ? 0.24 + 0.08 * Math.cos(p * Math.PI)
            : 0.1 + 0.205 * Math.sin(Math.pow(p, 1.13) * Math.PI)) *
        Math.min(1, (1 - p) * 5.6)
      for (let h = 0; h < radial; h++) {
        const q = (h * tau) / radial
        const tuft = id === 0 || id === 9 ? 0.035 * Math.cos(q * 5) : 0
        pt.set(x, y, z)
          .addScaledVector(across, w * Math.cos(q))
          .addScaledVector(vertical, w * 1.17 * Math.sin(q))
          .applyMatrix4(m)
        const index = start + j * radial + h
        brushPos.setXYZ(index, pt.x, pt.y, pt.z)
        tint.set(!tongue && !shark && p > 0.585 + tuft ? 0xfff5d0 : color)
        brushColor.setXYZ(index, tint.r, tint.g, tint.b)
      }
      if (j === segments && shark)
        for (const side of [-1, 1])
          draw(
            drops,
            0x12c4f8,
            x + 0.06 * sgn,
            y + 0.19 * side,
            z,
            0.16,
            0.47 * amp,
            0.13,
            0,
            0,
            -sgn * side * 0.6,
            m,
          )
      if (j === segments && tongue) draw(drops, 0xff7fa0, x, y, z, 0.29, 0.16, 0.16, 0, 0, 0, m)
    }
    draw(
      rings,
      robot ? 0x45ffff : 0xffe980,
      sgn * reach * 1.15,
      0.67,
      0.75,
      1.92 * amp,
      0.99 * amp,
      1,
      Math.PI * 0.5,
      0,
      0,
      m,
    )
  }
  const meshes = [drops, plane, rings]
  return (cars, karts, focus, time, reduced) => {
    i = tails = 0
    for (const mesh of meshes) mesh.count = 0
    if (cars)
      for (let j = 0; j < cars.length; j++) {
        const c = cars[j]
        if (c.offline) continue
        const model = karts[j]
        if (model?.visible && c.core) {
          model.updateMatrix()
          const pulse = reduced ? 0.27 : 0.28 + 0.035 * Math.sin(time * 12)
          draw(drops, 0xff400b, 0, 2.68, 0, pulse, pulse, pulse, 0, 0, 0, model.matrix)
          for (const side of [-1, 1])
            draw(
              rings,
              0xffaf3b,
              0,
              2.68,
              0,
              0.43,
              0.43,
              1.6,
              side * 0.92,
              reduced ? 0 : time * 4,
              0.3,
              model.matrix,
            )
        }
        if (model?.visible && focus.partyId === 2 && c === focus.aim) {
          model.updateMatrix()
          draw(rings, 0xff4722, 0, 2.68, 0, 0.46, 0.46, 1.22, 0, 0, 0, model.matrix)
          draw(drops, 0xffbd44, 0, 2.68, 0, 0.12, 0.12, 0.12, 0, 0, 0, model.matrix)
        }
        if (model?.visible && (c.whip || c.vortex || c.fusionTime || c.surfFlash)) {
          model.updateMatrix()
          if (c.whip) tail(c, model, reduced)
          if (c.vortex)
            for (let n = 0; n < 3; n++) {
              const a = (n * tau) / 3 + (reduced ? 0 : time * 5)
              draw(rings, 0xff65fa, 0, 0.78, 0, 1.95, 0.69, 1, 1.18, a, 0.12, model.matrix)
            }
          if (c.fusionTime || c.surfFlash) {
            const k = c.surfFlash ? c.surfFlash / 0.64 : c.fusionTime / 1.16
            const col = c.surfFlash ? 0x6cffff : recipes[c.fusionID - 1]?.[4] || 0xffdd92
            const size = c.fusionID === 8 ? 1 + (1 - k) * 16 : 1.96 - k * 0.57
            draw(rings, col, 0, 0.12 + 1.3 * k, 0, size, size, k, Math.PI / 2, 0, 0, model.matrix)
          }
        }
        if (c.fusionID === 5 && c.fusionTime && c.gateD) {
          const r = road(c.gateD, c.gateX, 0.96)
          draw(rings, 0xbd74ff, r.p.x, r.p.y, r.p.z, 1, 1.25, 3, 0, r.yaw, 0)
        }
        if (c.glacier && Math.abs(wrapGap(c.iceD, focus.d)) < 115) {
          const r = road(c.iceD, c.iceX, 0.062)
          for (const mesh of [rings, plane])
            draw(
              mesh,
              mesh === rings ? 0xffffff : 0x4cbfff,
              r.p.x,
              r.p.y,
              r.p.z,
              3.5,
              5.4,
              1,
              r.pitch - Math.PI / 2,
              r.yaw,
              0,
            )
        }
        if (!c.line?.length) continue
        let prev
        for (const p of c.line) {
          if (Math.abs(wrapGap(p.d, focus.d)) > 128) {
            prev = null
            continue
          }
          const r = (p.r ||= road(p.d, p.x, 0.073))
          r.alpha = Math.min(1, Math.max(0, (lineLife - (c.lineClock - p.t)) * 1.6))
          r.right = Math.cos(r.yaw)
          r.lateral = Math.sin(r.yaw)
          if (prev && p.d - prev.d <= 6 && p.d > prev.d && prev.hot === p.hot && i < max - 18) {
            const col = p.hot ? ember : flux[c.character] || frost
            ribbon(prev.r, r, -0.74, 0.74, 0.002, col, p.hot ? 0.69 : 0.22)
            const edge = p.hot ? gold : frost
            ribbon(prev.r, r, -0.78, -0.66, 0.018, edge, 0.86)
            ribbon(prev.r, r, 0.66, 0.78, 0.018, edge, 0.86)
            if (p.hot && !reduced && Math.floor(p.d) % 4 < 2 && Math.abs(wrapGap(p.d, focus.d)) < 46)
              draw(
                drops,
                0xff9b19,
                r.p.x,
                r.p.y + 0.13,
                r.p.z,
                0.15,
                0.2 + 0.18 * Math.sin(time * 14 + p.d),
                0.2,
                0,
                r.yaw,
                0.4,
              )
          }
          prev = p
        }
      }
    if (cars && focus.gateMarker != null && Math.abs(wrapGap(focus.gateMarker, focus.d)) < 80) {
      const r = road(focus.gateMarker, 0, 0.093)
      const color = focus.partyId === 4 ? 0x65fbf4 : 0xffb312
      draw(rings, color, r.p.x, r.p.y, r.p.z, 6.39, 4.87, 2, 0, r.yaw, 0)
    }
    brush.visible = tails > 0
    if (tails) {
      brushGeometry.computeVertexNormals()
      brushGeometry.setDrawRange(0, tails * segments * radial * 6)
      for (const attr of [brushPos, brushColor]) {
        attr.clearUpdateRanges()
        attr.addUpdateRange(0, tails * (segments + 1) * radial * 3)
        attr.needsUpdate = true
      }
    }
    stripe.visible = i > 0
    if (i) {
      geo.setDrawRange(0, i)
      for (const attr of [pos, rgb]) {
        attr.clearUpdateRanges()
        attr.addUpdateRange(0, i * attr.itemSize)
        attr.needsUpdate = true
      }
    }
    for (const m of meshes) {
      m.visible = !!m.count
      if (m.count) {
        m.instanceMatrix.needsUpdate = true
        m.instanceColor.needsUpdate = true
      }
    }
  }
}
