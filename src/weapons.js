import * as T from 'three'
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
  const models = [missile, oil, mine, disc, drone, portal, snow, magnet]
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
    const coords = new T.BufferAttribute(new Float32Array((count + 1) * 3), 3)
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', coords)
    const cable = new T.Line(geometry, wire)
    cable.frustumCulled = false
    container.add(...all, cable)
    container.visible = false
    scene.add(container)
    return { container, all, coords, cable }
  })
  return (cars, time) => {
    const d = cars?.[0]?.d ?? 0
    for (let i = 0; i < slots.length; i++) {
      const c = cars?.[i],
        { container, all, coords, cable } = slots[i]
      container.visible = false
      if (!c || c.done || c.offline) continue
      const shot = c.guard ? 5 : shotModel(c.shot)
      const steal = c.effect === 6 && c.castTime > 1.01
      if (!shot && !c.tether && !c.blink && !c.iced && !steal) continue
      for (const model of all) model.visible = false
      cable.visible = false
      const [missile, oil, mine, disc, drone, portal, snow, magnet] = all
      if (Number.isInteger(shot) && shot > 0 && shot <= 5) {
        const localD = c.guard ? c.d - 1.82 : c.shotD
        const dist = ((localD - d + L * 4.5) % L) - L * 0.5
        if (dist > -175 && dist < 175) {
          const h = c.guard
            ? 0.85 + c.air
            : shot === 2 || shot === 3
              ? 0.047
              : shot === 1
                ? 0.97
                : 0.67 + Math.sin(time * 7) * 0.086
          const p = road(localD, c.guard ? c.x : c.shotX, h),
            g = all[shot - 1]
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
          coords.needsUpdate = true
          cable.visible = container.visible = true
        }
      }
    }
  }
}
