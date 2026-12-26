import * as T from 'three'
import { sweepGeometry, sweepMaterial } from './spectacle.js'
import { L, road } from './courses.js'
import { shotModel } from './items.js'
import { pi, combine, place, sphere, torus, rod, box, surface } from './parts.js'

const group = () => new T.Group()
function luminous(r, g, b) {
  return new T.MeshBasicMaterial({ color: new T.Color(r, g, b) })
}
function shapes() {
  const dark = surface(0x1e233a, 0.24, 0.6),
    white = surface(0xfffceb, 0.21, 0.45),
    orange = surface(0xff4b14, 0.28, 0.26)
  const heat = luminous(3.8, 0.29, 0.035),
    hot = luminous(4, 1.82, 0.12),
    ice = luminous(0.02, 2.3, 3.5)
  const teal = luminous(0.055, 3.3, 0.91),
    lime = luminous(1.23, 2.8, 0.04),
    pink = luminous(2.3, 0.14, 3.3)
  const missile = group()
  rod(missile, white, 0.177, [0, 0, -0.33], [0, 0, 0.44], 16)
  rod(missile, orange, 0.024, [0, 0, -0.68], [0, 0, -0.32], 16, 0.178)
  rod(missile, dark, 0.184, [0, 0, 0.22], [0, 0, 0.52], 16, 0.144)
  torus(missile, heat, 0, 0, -0.23, 0.174, 0.025)
  for (let i = 0; i < 3; i++) {
    const a = (i * 2 * pi) / 3
    box(missile, orange, 0.212 * Math.cos(a), 0.212 * Math.sin(a), 0.32, 0.245, 0.042, 0.3, 0.018, 0, 0, a)
  }
  rod(missile, heat, 0.124, [0, 0, 0.52], [0, 0, 1.4], 12, 0.002)
  rod(missile, hot, 0.136, [0, 0, 0.52], [0, 0, 0.91], 12, 0.042)
  const mine = group()
  rod(mine, dark, 0.58, [0, 0, 0], [0, 0.23, 0], 12, 0.45)
  torus(mine, heat, 0, 0.078, 0, 0.528, 0.036, 0, pi / 2, 18)
  sphere(mine, heat, 0, 0.233, 0, 0.209, 0.146, 0.209, 12)
  for (let i = 0; i < 8; i++) {
    const a = (pi * i) / 4
    box(mine, hot, Math.sin(a) * 0.397, 0.244, Math.cos(a) * 0.397, 0.109, 0.052, 0.157, 0.019, 0, a)
  }
  const oil = group()
  const sheen = surface(0x160437, 0.14, 0.44, { emissive: 0x220542, emissiveIntensity: 0.45 })
  sphere(oil, sheen, 0, 0.004, 0, 1.48, 0.034, 1.71, 26)
  for (let i = 0; i < 9; i++) {
    const a = (i * pi * 2) / 9
    sphere(
      oil,
      sheen,
      Math.cos(a) * 1.22,
      0.007,
      Math.sin(a) * 1.46,
      0.36 + 0.13 * Math.sin(i * 3),
      0.032,
      0.39 + 0.14 * Math.cos(i),
      14,
    )
  }
  const violet = surface(0x4a305e, 0.21, 0.46, { emissive: 0x4e1688, emissiveIntensity: 1.5 })
  for (let i = 1; i <= 3; i++) {
    const a = place(
      oil,
      new T.TorusGeometry(i * 0.42, 0.027, 6, 24, pi * 1.52),
      i === 2 ? violet : pink,
      0,
      0.035,
      0,
      pi / 2,
      i * 2,
    )
    a.scale.set(1, 0.77, 0.23)
  }
  const drone = group()
  sphere(drone, dark, 0, 0, 0, 0.37, 0.35, 0.356, 16)
  torus(drone, teal, 0, 0, 0, 0.375, 0.048, 0, pi / 2, 24)
  for (const s of [-1, 1]) {
    box(drone, teal, s * 0.128, 0.092, 0.323, 0.117, 0.055, 0.052, 0.021, 0, s * 0.25, s * 0.33)
    rod(drone, white, 0.071, [s * 0.312, 0.04, 0], [s * 0.62, 0.15, 0], 8, 0.024)
  }
  const disc = group()
  rod(disc, dark, 0.42, [0, -0.098, 0], [0, 0.098, 0], 16)
  torus(disc, lime, 0, 0, 0, 0.444, 0.052, 0, pi / 2, 24)
  for (let i = 0; i < 8; i++) {
    const a = (pi * i) / 4
    box(disc, lime, Math.sin(a) * 0.474, 0.04, Math.cos(a) * 0.474, 0.196, 0.055, 0.156, 0, 0, a + 0.64)
  }
  const portal = group()
  torus(portal, pink, 0, 0, 0, 1.53, 0.06)
  torus(portal, ice, 0, 0, 0, 1.68, 0.027)
  for (let i = 0; i < 14; i++) {
    const a = (2 * pi * i) / 14
    box(portal, pink, Math.cos(a) * 1.34, Math.sin(a) * 1.34, 0, 0.13, 0.29, 0.047, 0, 0, a - 0.26)
  }
  const snow = group()
  for (let i = 0; i < 13; i++) {
    const a = (2 * pi * i) / 13
    const shard = place(
      snow,
      new T.OctahedronGeometry(0.11),
      i % 2 ? white : ice,
      Math.cos(a) * 1.18,
      0.29 + 0.25 * Math.sin(i * 2.21),
      Math.sin(a) * 1.18,
      0,
      a,
      a * 0.42,
    )
    shard.scale.y = 1.73
  }
  const magnet = group()
  for (const s of [-1, 1]) torus(magnet, s > 0 ? pink : teal, 0, 0, 0, 0.32, 0.055, (s * pi) / 3, 0, 18)
  sphere(magnet, white, 0, 0, 0, 0.151, 0.151, 0.151, 10)
  // A hanging canister keeps a held slick legible before it hits the asphalt.
  const can = group()
  rod(can, violet, 0.28, [0, -0.31, 0], [0, 0.23, 0], 12)
  for (const y of [-0.26, 0.18]) torus(can, pink, 0, y, 0, 0.282, 0.033, 0, pi / 2, 14)
  rod(can, dark, 0.15, [0, 0.24, 0], [0, 0.36, 0], 12)
  sphere(can, white, 0, -0.05, 0.276, 0.083, 0.106, 0.035, 8)
  const models = [missile, oil, mine, disc, drone, portal, snow, magnet, can]
  for (const g of models) {
    combine(g)
    for (const o of g.children) o.castShadow = o.receiveShadow = false
  }
  return models
}
// Share geometries across all eight lanes. Reuse line buffers and pose objects each frame.
export function weapons(scene) {
  const models = shapes(),
    wire = new T.LineBasicMaterial({
      color: new T.Color(0.12, 1.9, 3.6),
      transparent: true,
      opacity: 0.89,
    })
  const count = 24
  const slots = Array.from({ length: 8 }, () => {
    const container = group()
    const all = models.map((m) => m.clone())
    const trailer = group()
    // Separate drawables allow deployment while a projectile is still live.
    const cargo = [models[4].clone(), models[2].clone(), models[8].clone()]
    const arm = surface(0x242d4b, 0.32, 0.6)
    rod(trailer, arm, 0.037, [0, 0.11, -0.91], [0, 0, 0], 6)
    trailer.add(...cargo)

    const coords = new T.BufferAttribute(new Float32Array((count + 1) * 3), 3)
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', coords)
    const cable = new T.Line(geometry, wire)
    cable.frustumCulled = false
    container.add(...all, cable, trailer)
    container.visible = false
    scene.add(container)
    return { container, all, coords, cable, trailer, cargo }
  })
  const reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion:reduce)').matches
  // Tracking chevrons sit above the chosen racer. Their depth is tested so
  // they vanish behind hills or barriers rather than pointing through them.
  const target = group(),
    outline = luminous(0.022, 0.018, 0.05),
    gold = luminous(3.8, 1.13, 0.08)
  for (const side of [-1, 1]) {
    box(target, outline, 0.132 * side, 0.043, 0, 0.422, 0.17, 0.032, 0, 0, 0, side * 0.62)
    box(target, gold, 0.132 * side, 0.043, 0, 0.34, 0.086, 0.05, 0, 0, 0, side * 0.62)
  }
  combine(target)
  target.visible = false
  scene.add(target)
  // Position samples stay in world space so the wake follows rail bounces,
  // homing turns and track slopes. A new shot never inherits a stale trail.
  const wakes = slots.map(() => ({ id: -1, points: Array.from({ length: 8 }, () => new T.Vector3()) }))
  const piece = new T.Object3D(),
    hue = new T.Color(),
    axis = new T.Vector3(0, 0, 1),
    delta = new T.Vector3()
  const debris = new T.InstancedMesh(new T.OctahedronGeometry(1), new T.MeshBasicMaterial(), 8 * 40)
  const waves = new T.InstancedMesh(sweepGeometry(), sweepMaterial(), 8 * 6)
  for (const batch of [debris, waves]) {
    batch.frustumCulled = false
    batch.visible = false
    batch.count = 0
    batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(batch)
  }
  function draw(batch, color, strength = 1) {
    if (batch.count >= batch.instanceMatrix.count) return
    piece.updateMatrix()
    batch.setMatrixAt(batch.count, piece.matrix)
    batch.setColorAt(batch.count++, hue.setHex(color).multiplyScalar(strength))
  }
  function wake(i, shot, id, pos, time) {
    const w = wakes[i]
    const points = w.points
    const disc = shot === 4,
      rocket = shot === 1
    const color = rocket ? 0xff5b09 : disc ? 0xa2fc0b : 0x00ffb4
    const dist = points[0].distanceToSquared(pos)
    if (w.id !== id || dist > 10 * 10) {
      w.id = id
      for (const point of points) point.copy(pos)
    } else if (dist > 0.41 * 0.41) {
      for (let j = points.length - 1; j > 0; j--) points[j].copy(points[j - 1])
      points[0].copy(pos)
    }
    for (let j = 1; j < points.length; j++) {
      const a = j === 1 ? pos : points[j - 1],
        b = points[j]
      delta.subVectors(a, b)
      const length = delta.length()
      if (length < 0.01) break
      const u = j / points.length
      const width = (1 - u) * (rocket ? 0.172 : disc ? 0.29 : 0.124)
      piece.position.lerpVectors(a, b, 0.5)
      piece.quaternion.setFromUnitVectors(axis, delta.multiplyScalar(1 / length))
      piece.scale.set(width, disc ? 0.048 : width, 0.74 * length)
      draw(debris, rocket && j < 3 ? 0xffc131 : color, 2.89 - 2 * u)
    }
    if (!rocket) {
      piece.position.copy(pos)
      piece.rotation.set(disc ? 0.18 : 0.8, time * (disc ? -11 : 9), 0.08)
      piece.scale.setScalar(disc ? 0.68 : 0.51)
      draw(waves, color, 1.6)
    }
  }
  function clash(c) {
    const u = 1 - Math.min(1, c.clash / 0.47)
    const pos = road(c.clashD, c.clashX, 0.71)
    const r = reduced ? 0.73 : 0.36 + 2.64 * (1 - (1 - u) ** 2)
    const hot = u < 0.28
    // Two cutting planes peel apart as the incandescent core contracts.
    for (let j = 0; j < (reduced ? 2 : 4); j++) {
      piece.position.copy(pos.p)
      piece.rotation.set(pos.pitch + (j < 2 ? 0.19 : 1.18), pi * (j % 2) - u * 3, j < 2 ? 0 : 0.73, 'ZXY')
      piece.scale.set(r, r, r * (j < 2 ? 1 : 0.72)).multiplyScalar(1 - u ** 5)
      draw(waves, j < 2 ? 0xff7a15 : 0x8aeaff, 2.42)
    }
    if (reduced) return
    for (let j = 0; j < 24; j++) {
      const a = j * 2.39996323,
        f = Math.min(1, u * (1.21 + 0.22 * Math.sin(j * 11)))
      const distance = (0.27 + (1 - (1 - f) ** 2) * 2.28) * (1 + 0.37 * Math.sin(j * 9))
      const fragment = j % 3 === 0
      delta.set(Math.cos(a), 0.38 + 0.59 * Math.sin(j * 4), Math.sin(a)).normalize()
      piece.position.copy(pos.p).addScaledVector(delta, distance)
      piece.position.y -= 1.21 * f * f
      piece.quaternion.setFromUnitVectors(axis, delta)
      if (fragment) piece.rotateY(a + f * 8)
      const width = fragment ? 0.151 : 0.072
      piece.scale.set(width, width, fragment ? 0.207 : 0.68).multiplyScalar(1 - f)
      draw(debris, fragment && !hot ? 0x283253 : j % 2 ? 0xff5411 : 0xffd85a, fragment ? 1.36 : 3.28)
    }
    if (u < 0.39) {
      piece.position.copy(pos.p)
      piece.rotation.set(u * 4, u * 7, 0)
      piece.scale.setScalar(1.14 * (1 - u / 0.39))
      draw(debris, hot ? 0xffe694 : 0xff4c1a, 3)
    }
  }
  return (cars, time) => {
    const d = cars?.[0]?.d ?? 0
    debris.count = waves.count = 0
    target.visible = false
    for (let i = 0; i < slots.length; i++) {
      const c = cars?.[i],
        { container, all, coords, cable, trailer, cargo } = slots[i]
      container.visible = false
      if (!c?.shot || c.done || c.offline) wakes[i].id = -1
      if (!c || c.done || c.offline) continue
      const gap = ((c.d - d + 4.5 * L) % L) - 0.5 * L
      if (i > 0 && cars[0].lockSlot === (c.slot ?? c.i) && Math.abs(gap) < 76) {
        const h = c.giant ? 3.83 : 2.68
        const pos = road(c.d, c.x, h + c.air + c.hop + (reduced ? 0 : 0.073 * Math.sin(time * 10)))
        target.visible = true
        target.position.copy(pos.p)
        target.rotation.y = pos.yaw
        target.scale.setScalar(1 + Math.abs(gap) * 0.041)
      }
      if (c.clash && Math.abs(((c.clashD - d + 4.5 * L) % L) - 0.5 * L) < 120) {
        clash(c)
      }
      const shot = shotModel(c.shot)
      const steal = c.effect === 6 && c.castTime > 1.01
      if (!shot && !c.guard && !c.tether && !c.blink && !c.iced && !steal) continue
      for (const model of all) model.visible = false
      cable.visible = trailer.visible = false
      if (c.guard && Math.abs(gap) < 125) {
        const held = road(c.d - 2.28, c.x, 0.62 + c.air + c.hop + (reduced ? 0 : 0.061 * Math.sin(time * 9)))
        trailer.position.copy(held.p)
        trailer.rotation.set(held.pitch, held.yaw, reduced ? 0 : 0.12 * Math.cos(time * 7.4), 'YXZ')
        const index = c.trail === 2 ? 2 : c.trail === 3 ? 1 : 0
        cargo.forEach((g, indexOf) => {
          g.visible = index === indexOf
        })
        cargo[index].rotation.y = reduced ? 0 : time * 2.52
        trailer.visible = container.visible = true
      }
      const [missile, oil, mine, disc, drone, portal, snow, magnet] = all
      if (Number.isInteger(shot) && shot > 0 && shot <= 5) {
        const localD = c.shotD
        const dist = ((localD - d + L * 4.5) % L) - L * 0.5
        if (dist > -175 && dist < 175) {
          const h = shot === 2 || shot === 3 ? 0.047 : shot === 1 ? 0.97 : 0.67 + Math.sin(time * 7) * 0.086
          const p = road(localD, c.shotX, h),
            g = all[shot - 1]
          if (!reduced && Math.abs(dist) < 92 && (shot === 1 || shot === 4 || shot === 5))
            wake(i, shot, c.shotId, p.p, time)
          if (!reduced && Math.abs(dist) < 68 && (shot === 2 || shot === 3)) {
            const mine = shot === 3
            piece.position.copy(p.p)
            piece.position.y += mine ? 0.13 : 0.049
            piece.rotation.set(p.pitch, p.yaw + time * (mine ? -4 : 0.91), 0, 'YXZ')
            piece.scale.setScalar(mine ? 0.74 + 0.092 * Math.sin(12 * time) : 1.43)
            draw(waves, mine ? 0xff3e08 : 0xe554ff, 1.89)
          }
          g.position.copy(p.p)
          g.rotation.set(p.pitch, p.yaw, 0, 'YXZ')
          if (g === missile) {
            if (c.shot === 6) g.rotateY(pi)
            g.rotateZ(time * 10)
          }
          if (g === disc) {
            g.rotateY(time * 19)
            g.rotateZ(0.163)
          }
          if (g === drone) g.rotateZ(0.23 * Math.cos(time * 7.4))
          if (g === mine) g.scale.y = 1 + 0.19 * Math.sin(time * 11)
          container.visible = g.visible = true
        }
      }
      if (Math.abs(((c.d - d + L * 4.5) % L) - L * 0.5) > 175) continue
      if (c.blink) {
        const t = 1 - c.blink * 2,
          p = road(c.d + 1.94 - t * 6, c.x, 1.11 + c.air)
        portal.position.copy(p.p)
        portal.rotation.set(p.pitch, p.yaw, t * 4, 'YXZ')
        portal.scale.setScalar(1.13 - t * t)
        container.visible = portal.visible = true
      }
      if (c.iced && c.reaction !== 4) {
        const p = road(c.d, c.x, c.air)
        snow.position.copy(p.p)
        snow.rotation.set(p.pitch, p.yaw + time * 4, 0, 'YXZ')
        snow.scale.setScalar(Math.min(1, c.iced * 2.3))
        snow.visible = container.visible = true
      }
      if (c.tether || steal) {
        const target = cars.find((o) => (1 << (o.slot ?? o.i)) & (c.tether || c.mask))
        if (!target) continue
        const gap = ((target.d - c.d + L * 4.5) % L) - L * 0.5
        if (steal) {
          const t = 1 - (1.6 - c.castTime) / 0.59
          magnet.position.copy(road(c.d + gap * t, c.x + (target.x - c.x) * t, 1.5 + 2 * Math.sin(t * pi)).p)
          magnet.rotation.y = time * 9
          magnet.visible = container.visible = true
        }
        if (c.tether) {
          for (let j = 0; j <= count; j++) {
            const t = j / count
            const h =
              0.72 +
              c.air * (1 - t) +
              target.air * t +
              Math.sin(t * pi) * (0.36 + 0.053 * Math.sin(time * 23 - j))
            const p = road(c.d + gap * t, c.x + (target.x - c.x) * t, h).p
            coords.setXYZ(j, p.x, p.y, p.z)
          }
          if (!reduced)
            for (let k = 0; k < 3; k++) {
              const j = Math.round((1 - ((time * 1.47 + k / 3) % 1)) * count)
              piece.position.fromBufferAttribute(coords, j)
              piece.rotation.set(0, time * 6, 0)
              piece.scale.set(0.12, 0.12, 0.21)
              draw(debris, c.signatureID === 2 && c.signatureTime ? 0x1e89ff : 0x76faff, 2.8)
            }
          coords.needsUpdate = true
          cable.visible = container.visible = true
        }
      }
    }
    for (const batch of [debris, waves]) {
      batch.visible = batch.count > 0
      if (batch.visible) batch.instanceMatrix.needsUpdate = batch.instanceColor.needsUpdate = true
    }
  }
}
