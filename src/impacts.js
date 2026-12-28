import * as T from 'three'
import { sweepGeometry, sweepMaterial, flareGeometry } from './spectacle.js'
import { crush, crownHit, deflect, dodge, reactionDuration, signatures, items } from './items.js'

const pi = Math.PI,
  { sin, cos } = Math
const smooth = (from, to, t) => T.MathUtils.smoothstep(t, from, to)
const saturate = (t) => Math.min(1, Math.max(0, t))
const up = new T.Vector3(0, 1, 0)
const signatureTints = signatures.map((key) => parseInt(items[key][1].slice(1), 16))
const starGold = 0xffbe08,
  amber = 0xff720a,
  cyan = 0x47edff
const accents = [
  0,
  0xc454ff,
  0xff3766,
  amber,
  0x623299,
  amber,
  0xf971f3,
  cyan,
  0xade824,
  starGold,
  starGold,
  cyan,
  0x91ffa4,
]

// Face the camera even when the kart spins, and keep the contact effects in
// world space so they aren't flattened along with the driver.
function star() {
  const shape = new T.Shape()
  for (let i = 0; i < 10; i++) {
    const a = pi * 0.5 + i * pi * 0.2,
      r = i % 2 ? 0.43 : 1
    shape[i ? 'lineTo' : 'moveTo'](r * cos(a), r * sin(a))
  }
  shape.closePath()
  return new T.ExtrudeGeometry(shape, {
    depth: 0.16,
    bevelEnabled: true,
    bevelSize: 0.035,
    bevelThickness: 0.024,
    bevelSegments: 1,
  })
}
function crown() {
  const pts = []
  for (let i = 0; i < 14; i++) {
    const a = (i * pi) / 7,
      b = ((i + 1) * pi) / 7
    const next = (r) => [r * sin(b), r * cos(b)]
    const [x, z] = next(0.47)
    const point = (n, v) => [sin(n) * (v ? 0.65 : 0.48), v ? 0.55 : 0.18, cos(n) * (v ? 0.65 : 0.48)]
    const bottom = [sin(a) * 0.47, 0, cos(a) * 0.47],
      top = point(a, i % 2)
    pts.push(...bottom, x, 0, z, ...top, x, 0, z, ...point(b, (i + 1) % 2), ...top)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
  geo.computeVertexNormals()
  return geo
}
export function impactEffects(scene, camera) {
  const batches = [],
    temp = new T.Object3D(),
    dir = new T.Vector3(),
    tint = new T.Color()
  function pool(geometry, capacity, material = new T.MeshBasicMaterial()) {
    const batch = new T.InstancedMesh(geometry, material, capacity)
    batch.frustumCulled = false
    batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
    batch.count = 0
    batch.visible = false
    scene.add(batch)
    batches.push(batch)
    return (color, strength = 1) => {
      if (batch.count >= capacity) return
      temp.updateMatrix()
      batch.setMatrixAt(batch.count, temp.matrix)
      batch.setColorAt(batch.count++, tint.setHex(color).multiplyScalar(strength))
    }
  }
  const gold = () =>
    new T.MeshStandardMaterial({
      roughness: 0.28,
      metalness: 0.24,
      emissive: 0xff7000,
      emissiveIntensity: 0.63,
      side: T.DoubleSide,
    })
  const stars = pool(star(), 64, gold()),
    sparks = pool(new T.OctahedronGeometry(), 224)
  const rings = pool(new T.TorusGeometry(1, 0.019, 5, 48), 72)
  const crowns = pool(crown(), 16, gold())
  const shells = pool(
    new T.IcosahedronGeometry(1, 1),
    8,
    new T.MeshStandardMaterial({
      transparent: true,
      opacity: 0.38,
      flatShading: true,
      roughness: 0.17,
      depthWrite: false,
    }),
  )
  function ring(p, r, y, color, rotation) {
    temp.position.copy(p)
    temp.position.y += y
    temp.rotation.set(pi / 2 + rotation.x, rotation.y, 0, 'YXZ')
    temp.scale.setScalar(r)
    rings(color, 1.8)
  }
  function burst(p, t, color, type) {
    for (let i = 0; i < 14; i++) {
      const angle = (2 * pi * i) / 14,
        f = t / (0.3 + 0.15 * (0.5 + 0.5 * sin(i * 34)))
      if (f <= 0 || f >= 1) continue
      dir.set(cos(angle), 0.18 + Math.abs(cos(31 * i)) * 0.84, sin(angle)).normalize()
      const r = 0.51 + (1 - (1 - f) ** 2) * (1.34 + 0.46 * sin(i * 13.7))
      temp.position.copy(p).addScaledVector(dir, r)
      temp.position.y += (type === 7 ? 1 : 0.32) - 0.43 * f * f
      temp.quaternion.setFromUnitVectors(up, dir)
      const width = type === 7 || type === 4 ? 0.154 : 0.059
      temp.scale.set(width, type === 4 ? 0.13 : 0.36, width).multiplyScalar(1 - f)
      sparks(type === 4 && i % 2 ? 0x171024 : i % 2 ? color : 0xfff6c5, type === 4 ? 0.78 : 2.4)
    }
  }
  // The whole grid shares these batches and needs no draw calls when idle.
  const streak = pool(new T.OctahedronGeometry(1), 8 * 40)
  const beads = pool(
    new T.IcosahedronGeometry(1, 1),
    8 * 20,
    new T.MeshStandardMaterial({
      transparent: true,
      opacity: 0.56,
      roughness: 0.11,
      metalness: 0.12,
      depthWrite: false,
    }),
  )
  const sweep = pool(sweepGeometry(), 8 * 14, sweepMaterial())
  const smoke = pool(
    flareGeometry(),
    8 * 22,
    new T.MeshBasicMaterial({
      transparent: true,
      vertexColors: true,
      depthWrite: false,
    }),
  )
  function arc(g, color, radius, height, angle, pitch = 0, bank = 0, stretch = 1) {
    temp.position.copy(g.position)
    temp.position.y += height
    temp.rotation.set(pitch, angle, bank, 'XZY')
    temp.quaternion.premultiply(g.quaternion)
    temp.scale.set(radius, radius, radius * stretch)
    sweep(color, 1.55)
  }
  function puff(p, x, y, z, size, hue, light = 1) {
    temp.position.set(x, y, z).add(p)
    temp.quaternion.copy(camera.quaternion)
    temp.scale.setScalar(size)
    smoke(hue, light)
  }
  // The suspension uses a short hit timer on touchdown too. A launch should
  // kick up a low sheet of spray at the tires, never look like a crash.
  function contactFX(g, c, compact) {
    const speed = saturate(c.v / 49)
    if (c.landed && !c.settle && !c.reaction && c.hit <= 0.09 && !c.air && !c.hop) {
      const age = saturate(1 - c.landed / 0.24)
      const spread = Math.sqrt(age)
      const heat = c.boost ? 1 : 0
      const scale = (0.46 + 0.54 * speed) * (1 - age * age)
      const n = compact ? 2 : 4
      for (let s = -1; s <= 1; s += 2) {
        for (let i = 0; i < n; i++) {
          const f = i / n
          temp.position
            .set(
              s * (0.7 + spread * (0.48 + 0.63 * f + 0.35 * speed)) - c.slide * age * 0.035,
              0.11 + (0.09 + 0.12 * f) * sin(pi * age),
              0.68 + age * (0.7 + speed * 0.96) - 1.14 * f,
            )
            .applyQuaternion(g.quaternion)
            .add(g.position)
          temp.quaternion.copy(camera.quaternion)
          temp.scale.setScalar((0.27 + 0.23 * spread + 0.09 * sin(i * 11)) * scale)
          smoke(heat && !i ? 0xffbf32 : 0xc9e6ff, heat && !i ? 2.1 : 0.78)
        }
      }
      return
    }
    if (!c.hit || c.reaction) return
    const side = c.rail || (c.wallLoad ? Math.sign(c.x) : Math.abs(c.slide) > 2 ? -Math.sign(c.slide) : 0)
    const load = saturate(Math.abs(c.slide) / 7)
    const strength = saturate(0.25 + 0.48 * speed + 0.4 * load + (c.rail ? 0.36 : 0))
    const u = saturate(1 - c.hit / 0.25)
    const kick = sin(pi * u) * strength
    g.rotation.z += side * kick * 0.083
    g.rotation.x += side ? 0 : kick * 0.063
    // Evaluate from the contact countdown so slow motion, spectator snapshots
    // and scrubbing need no extra history. Launch from the struck corner.
    const n = compact ? 6 : 12
    for (let i = 0; i < n; i++) {
      const seed = i * 13.59 + (c.slot ?? c.i ?? 0) * 2.65
      const t = u * 0.25
      const vx = (side ? -side * (0.19 + 0.61 * sin(seed)) : 3.8 * sin(seed)) * strength
      const vy = (1.4 + 2.5 * cos(seed * 3.41)) * strength
      const vz = (side ? 3.2 + speed * 6.3 : -0.47 + 1.33 * speed) + 1.85 * sin(seed * 1.3)
      // Analytic bounce off the local road plane under constant acceleration.
      const fall = Math.sqrt(vy * vy + 2 * 21.5 * 0.18)
      const rebound = t - (vy + fall) / 21.5
      const bounced = rebound > 0
      const age = bounced ? rebound : t
      const lift = bounced ? fall * 0.43 : vy
      const y = (bounced ? 0 : 0.18) + (lift - 10.75 * age) * age
      if (y < 0) continue
      temp.position
        .set(side ? side * 0.89 + vx * t : 0.66 * cos(seed) + vx * t, y + 0.05, (side ? 0.09 : -1.1) + vz * t)
        .applyQuaternion(g.quaternion)
        .add(g.position)
      dir.set(vx, lift - 21.5 * age, vz).applyQuaternion(g.quaternion)
      const length = Math.min(0.26, 0.07 + dir.length() * 0.024)
      temp.quaternion.setFromUnitVectors(up, dir.normalize())
      temp.scale.set(0.031, length, 0.031).multiplyScalar((0.61 + strength * 0.54) * (1 - u * u))
      sparks(i % 2 ? 0xff7413 : 0xffef83, 1.4 + strength * 1.9)
    }
  }
  // A pair of widening fans marks the release of a charged exit. The
  // wheel streaks stay below the driver's head even at maximum speed.
  function release(g, c, compact) {
    if (!c.exitPerfect || !c.boost || c.air || c.hop || c.hit || c.stun) return
    const u = (0.55 - c.exitPerfect) / 0.32
    if (u < 0 || u >= 1) return
    const linked = c.chain > 1
    const speed = saturate(c.v / 49)
    const heat = 0.55 + speed * 0.25 + 0.2 * saturate((c.exitTier || 1) / 3)
    const n = compact ? 3 : linked ? 7 : 5
    for (let s = -1; s <= 1; s += 2) {
      for (let i = 0; i < n; i++) {
        const f = (i + 0.5) / n
        const t = saturate(u * 1.28 - f * 0.28)
        if (!t || t === 1) continue
        const spread = (0.29 + 0.84 * f) * heat
        const yaw = s * spread * 0.31 - c.slide * 0.014
        temp.position
          .set(
            s * (0.75 + spread * t) - c.slide * t * 0.043,
            0.135 + t * (1 - t) * (0.48 + 0.98 * f),
            1.05 + t * (1.16 + 1.27 * speed + 0.52 * cos(i * 5.48)),
          )
          .applyQuaternion(g.quaternion)
          .add(g.position)
        temp.rotation.set((t - 0.5) * 0.43, yaw, 0, 'YXZ')
        temp.quaternion.premultiply(g.quaternion)
        temp.scale.set(0.038, 0.039, 0.34 + speed * 0.22).multiplyScalar(heat * sin(pi * t))
        streak(i % 3 ? (linked ? 0x30ffb1 : starGold) : 0xfff6ce, 1.85 + heat)
      }
    }
  }
  // Use the existing countdowns so online spectators see the same casts
  // without introducing frame-dependent events or a second network clock.
  function cast(g, c, compact) {
    const top = c.giant ? 3.16 : 2.25
    // A timed deflection splits the shield down the middle. Fragments peel
    // back in two fans, then gather behind the tires as the boost takes over.
    if (c.parry) {
      const u = saturate(1 - c.parry / 0.72)
      const fan = sin(pi * u)
      for (let s = -1; s <= 1; s += 2) {
        for (let j = 0; j < 7; j++) {
          const f = j / 6,
            age = saturate((u - f * 0.17) / 0.83)
          if (!age || age === 1) continue
          const spread = sin(pi * age)
          temp.position
            .set(
              s * (0.76 + (0.55 + f * 0.86) * spread),
              0.21 + 0.93 * (1 - age) ** 2 + (1.25 - f) * spread,
              -0.84 + (4.6 + f * 1.27) * age,
            )
            .applyQuaternion(g.quaternion)
            .add(g.position)
          temp.rotation.set(age * 0.6 - 0.21, s * (0.56 + f * 0.37) * cos(pi * age), 0, 'YXZ')
          temp.quaternion.premultiply(g.quaternion)
          temp.scale.set(0.058, 0.063, 0.52 + 0.68 * age).multiplyScalar(spread)
          streak(j % 3 ? cyan : 0xe6ffff, 2.7)
        }
        if (u < 0.58)
          arc(
            g,
            s === 1 ? cyan : 0xd2ffff,
            1.26 + 0.52 * fan,
            1.02 - u,
            (s * pi) / 2 - u * 5,
            0.58 - u,
            s * (0.88 - u),
            1.1,
          )
      }
    }
    if (c.confirm > 0) {
      const u = saturate(1 - c.confirm / 0.45)
      // Four short inward-moving glints snap together, then peel away.
      for (let i = 0; i < 4; i++) {
        const a = ((i + 0.5) * pi) / 2,
          r = 0.18 + 0.31 * (1 - smooth(0, 0.18, u)) + 0.42 * u * u
        temp.position
          .set(r * cos(a), r * sin(a), 0)
          .applyQuaternion(camera.quaternion)
          .add(g.position)
        temp.position.y += top + 0.2 * u
        temp.quaternion.copy(camera.quaternion)
        temp.rotateZ(a)
        temp.scale.set(0.165, 0.059, 0.062).multiplyScalar(1 - u * u)
        sparks(i % 2 ? starGold : 0xfff5c2, 2.8)
      }
    }
    contactFX(g, c, compact)
    release(g, c, compact)
    if (c.guard) {
      const oil = c.trail === 2,
        mine = c.trail === 3
      const phase = (mine || oil ? 3.7 : 5) - c.guard
      // Different colors and orbits signal what is hanging off the tail.
      for (let i = 0; i < 2; i++) {
        temp.position.set(0, 0.69, 2.28).applyQuaternion(g.quaternion).add(g.position)
        temp.rotation.set(oil ? 0.54 : mine ? 0.12 : 1.15, phase * 5 + pi * i, 0.31, 'XZY')
        temp.quaternion.premultiply(g.quaternion)
        temp.scale.setScalar(mine ? 0.74 : 0.58)
        sweep(mine ? 0xff5806 : oil ? 0xe151ff : 0x21ffb6, 1.71)
      }
    }
    if (c.signatureTime > 0) return
    if (c.comet || c.boost > 1.45) {
      const comet = !!c.comet,
        t = comet ? 2.95 - c.comet : 2.25 - c.boost
      const fade = saturate(comet ? c.comet * 3 : (c.boost - 1.45) * 3)
      for (let i = 0; i < 10; i++) {
        const u = (i * 0.39 + t * 2.5 + 16) % 1,
          side = i % 2 ? -1 : 1
        temp.position
          .set(
            side * (0.42 + u * (comet ? 0.78 : 0.24)),
            0.39 + u * (comet ? 0.72 : 0.16) + 0.09 * sin(i * 6.8),
            1.17 + u * (comet ? 3.1 : 1.7),
          )
          .applyQuaternion(g.quaternion)
          .add(g.position)
        temp.rotation.set(comet ? -0.23 : -0.08, side * 0.16, 0)
        temp.quaternion.premultiply(g.quaternion)
        temp.scale.set(0.084, 0.077, 0.91).multiplyScalar(fade * sin(pi * u))
        streak(i % 3 ? (comet ? 0x64ff43 : 0xff5d06) : 0xfff0ae, 3)
      }
      if (comet)
        for (let j = 0; j < 2; j++) arc(g, 0x99ff45, 1.36 * fade, 0.89, t * 7 + j * pi, 0.48 * (j ? -1 : 1))
    }
    if (c.shield > 6.25) {
      const t = 7 - c.shield
      for (let j = 0; j < 2; j++)
        arc(g, cyan, 1.42 * sin((t + 0.13) * 3.55), 0.13 + t * 2.7, j * pi - t * 8, 0, 0.19)
    }
    if (c.giant > 4.9) {
      const u = saturate((5.5 - c.giant) / 0.6)
      for (let i = 0; i < 8; i++) {
        const a = (i * pi) / 4,
          r = 1.19 + u * 0.67
        temp.position.set(r * cos(a), 0.22 + u * 2.14, r * sin(a)).add(g.position)
        temp.scale.set(0.086, 0.71, 0.086).multiplyScalar(sin(pi * u))
        temp.quaternion.identity()
        streak(i % 2 ? starGold : 0xff7a13, 2.35)
      }
    }
    if (c.blink) {
      for (let i = 0; i < 3; i++)
        arc(g, i % 2 ? cyan : 0xca4aff, 1.32, 1.08, 2 * i + 10 * c.blink, pi / 2, 0.32 * cos(8 * c.blink + i))
    }
    if (c.tether) arc(g, cyan, 1.14, 0.44, (c.d % 12) * 0.54 + pi, 0.12)
    if (!(c.castTime > 1.02)) return
    const t = 1.6 - c.castTime,
      f = sin(pi * saturate(t / 0.58))
    if (c.effect === 1) {
      for (let i = 0; i < 3; i++)
        arc(g, 0xba56ff, 0.8 + 6 * t, 0.88 + 0.38 * cos(7 * t), i * 2 - 7 * t, 0.11, 0.14)
    } else if (c.effect === crownHit) {
      temp.position.copy(g.position)
      temp.position.y += 1.85 + t * 6
      temp.rotation.set(0, t * 11, 0)
      temp.scale.setScalar(1.15 * f)
      crowns(starGold)
    } else if (c.effect === 7 || c.effect === 6 || c.effect === 2) {
      const hue = accents[c.effect]
      const magnet = c.effect === 6
      for (let i = 0; i < 2; i++)
        arc(
          g,
          i && magnet ? cyan : hue,
          magnet ? 1.63 - 1.47 * t : 0.41 + 1.68 * f,
          0.7 + f * 0.48,
          i * pi - 9 * t,
          c.effect === 2 ? 1.06 : -0.4,
          0.22,
        )
    }
  }
  function response(g, k, t, color) {
    const p = g.position
    if (k === crush || k === crownHit || k === 5 || k === 3) {
      const squash = k === crush || k === crownHit
      const landing = k === crush ? 1.25 : k === crownHit ? 0.81 : k === 5 ? 0.58 : 0.49
      const hit = t < landing
      const u = (hit ? t : t - landing) / (hit ? 0.48 : 0.21)
      if (u < 1) {
        const boom = !squash && hit
        const radius = (hit ? 1 : 0.69) * (0.72 + 1.62 * Math.sqrt(u))
        for (let j = 0; j < 10; j++) {
          const a = (2 * pi * j) / 10,
            r = radius * (0.91 + 0.16 * sin(j * 24))
          const hot = boom && u < 0.43
          const y = boom ? (k === 3 ? 0.87 : 0.22) + u * (1.4 + sin(15 * j)) : 0.12 + u * 0.24
          const size = (boom ? 0.77 : 0.43) * (1 + sin(j) * 0.24) * (1 - u * u)
          puff(
            p,
            cos(a) * r,
            y,
            sin(a) * r,
            size,
            hot ? (j % 2 ? 0xff6305 : 0xffcd46) : boom ? 0x514851 : 0xffdfa4,
            hot ? 3 : 0.91,
          )
        }
        for (let j = 0; j < 2; j++)
          arc(
            g,
            hit ? color : 0xffe6b0,
            radius,
            0.13 + 0.35 * sin(pi * u) - 0.92 * smooth(0.77, 1, u),
            j * pi - u * 3,
            boom ? 0.34 : 0,
            0,
          )
      }
    } else if (k === 2) {
      // Broken current crawls up the body as the stun discharges.
      const fade = 1 - smooth(1.07, 1.55, t)
      for (let i = 0; i < 12; i++) {
        const a = (i >> 2) * 2.09 + t * 5,
          j = i % 4
        const zig = (j % 2 ? -1 : 1) * (0.12 + 0.05 * sin(i * 17 + t * 27))
        temp.position.set(0.85 * cos(a) + zig * 0.5, 0.32 + j * 0.36, 0.85 * sin(a)).add(p)
        temp.rotation.set(0, 0, zig * 5)
        temp.scale.set(0.054, 0.29, 0.048).multiplyScalar(fade)
        streak(j % 2 ? 0xff2154 : 0xffcfa5, 2.7)
      }
    } else if (k === 4) {
      const fade = 1 - smooth(0.98, 1.3, t)
      for (let i = 0; i < 2; i++)
        arc(g, i ? 0x8243df : 0xf154ee, 1.19 * fade, 0.097, i * pi - t * 8, 0, 0, 1.36)
      for (let j = 0; j < 8; j++) {
        const u = (t * 1.77 + j * 0.41) % 1
        const s = j % 2 ? -1 : 1
        temp.position
          .set(s * (0.64 + 0.71 * u), 0.11 + sin(pi * u) * (0.22 + 0.51 * cos(j) ** 2), 0.7 + 1.28 * u)
          .applyQuaternion(g.quaternion)
          .add(p)
        temp.scale.set(0.124, 0.141, 0.155).multiplyScalar((1 - u) * (1 - smooth(1, 1.3, t)))
        temp.quaternion.identity()
        sparks(j % 2 ? 0x492069 : 0xf56fff, 1.47)
      }
    } else if (k === 7 && t > 1.78) {
      for (let i = 0; i < 9; i++) {
        const a = (i * 2 * pi) / 9,
          u = saturate((t - 1.78) / 0.38)
        const r = 1 + u * (1.24 + 0.42 * sin(i))
        temp.position.set(cos(a) * r, 0.73 + u * (3.47 + sin(34 * i)) - u * u * 3.45, sin(a) * r).add(p)
        temp.rotation.set(a + u * 6, a, u * 9)
        temp.scale.set(0.14, 0.38, 0.13).multiplyScalar(1 - u * u)
        streak(i % 2 ? cyan : 0xddffff, 2.1)
      }
    } else if (k === 1 || k === 8 || k === deflect || k === dodge || k === 6) {
      const u = saturate(t / reactionDuration[k])
      for (let i = 0; i < 2; i++) {
        const r = k === 6 ? 1.46 * (1 - u) : k === dodge ? 1.24 : 0.83 + u
        arc(
          g,
          i === 1 && k === deflect ? 0xfaffff : color,
          r * (1 - smooth(0.72, 1, u)),
          0.68 + u * 0.83,
          i * pi - 10 * t,
          k === 8 ? 0.34 : k === deflect ? 1.04 : 0,
          k === 1 ? 0.47 : 0.17,
        )
      }
    }
  }
  function flourish(g, c, reduced) {
    const id = c.signatureID - 1
    const t = 1.16 - c.signatureTime
    const glow = smooth(0, 0.09, t) * (1 - smooth(0.67, 1.16, t))
    const hue = signatureTints[id]
    const { contact } = g.userData
    if (reduced) {
      ring(contact.position, 1.26, 0.09, hue, contact.rotation)
      return
    }
    // Speed plumes, feathered wings, arcing wakes, electrical rings and suds.
    const position = (x, y, z) => temp.position.set(x, y, z).applyQuaternion(g.quaternion).add(g.position)
    // Each special has a distinctive silhouette even before its target reacts.
    if (id === 10 || id === 11) {
      for (let j = 0; j < 3; j++) {
        const u = (t * 1.76 + j / 3) % 1
        position(0, id === 10 ? 0.1 + u : 0.16, id === 10 ? 0 : -5*u)
        ring(temp.position, 0.76+u, 0.09*(1-u), hue, contact.rotation)
      }
    } else if (id === 0 || id === 3) {
      const forward = id === 3
      for (let j = 0; j < 12; j++) {
        const u = (j * 0.37 + t * 1.79) % 1
        const side = j % 2 ? -1 : 1
        position(
          side * (0.42 + u * (forward ? 1.17 : 0.21)),
          0.47 + 0.4 * sin(u * pi) + 0.16 * sin(j * 17),
          (forward ? -1 : 1) * (1.04 + u * (forward ? 7.21 : 2.57)),
        )
        temp.quaternion.copy(camera.quaternion)
        temp.scale.setScalar((forward ? 0.34 + 0.94 * u : 0.48) * sin(pi * u) * glow)
        smoke(u < 0.3 ? 0xffb504 : 0xff4114, 2.97)
      }
    } else if (id === 1) {
      for (let i = 0; i < 2; i++) arc(g, i ? cyan : hue, 1.47 * glow, 0.61, i * pi - 5 * t, 0.44, 0.24, 1.58)
    } else if (id === 2 || id === 8) {
      for (let i = 0; i < 4; i++) {
        const side = i % 2 ? -1 : 1
        const u = (i * 0.34 + t * 1.28) % 1
        position(side * (0.93 + u), 1.38 + 0.38 * sin(i * 4 + u), 0.21 + u * 1.69)
        temp.quaternion.copy(camera.quaternion)
        temp.rotateZ(t * 3 + i)
        temp.scale.setScalar(0.131 * sin(pi * u) * glow)
        if (id === 2) stars(starGold)
        else {
          temp.scale.y *= 2.5
          streak(0xcd92ff, 2.36)
        }
      }
    } else if (id === 4) {
      for (let i = 0; i < 2; i++) arc(g, hue, glow * (1.12 + 0.32 * i), 0.72, pi * i - t * 6, 1.02, 0.21)
    } else if (id === 5) {
      for (let i = 0; i < 9; i++) {
        const u = (i * 0.38 + t * 1.96) % 1
        position((1 + 0.93 * u) * sin(i * 17), 0.61 + u * 0.82, 0.78 + u * 2.82)
        temp.quaternion.copy(camera.quaternion)
        temp.scale.setScalar(0.44 * glow * sin(pi * u))
        smoke(i % 2 ? 0xf5ffff : 0x7bd8ff, 1.36)
      }
    } else if (id === 6 || id === 7) {
      for (let i = 0; i < 2; i++)
        arc(g, i ? hue : cyan, glow * 1.36, 0.94, i * pi - t * 7, id === 7 ? 1.12 : 0.31, 0.42)
    } else if (id === 9) {
      for (let i = 0; i < 2; i++)
        arc(g, i ? 0xff6614 : hue, glow * (1.47 + 1.8 * t), 0.6 + t, pi * i - t * 5, 0.22, 0.26)
    }
    if (id === 7 || id === 9 || id === 4) {
      for (let j = 0; j < 3; j++) {
        const u = saturate((t - j * 0.105) / 0.83)
        if (u <= 0 || u === 1) continue
        ring(
          contact.position,
          0.32 + (id === 9 ? 4.22 : 2.22) * Math.sqrt(u),
          0.13 + sin(pi * u) * (id === 7 ? 1.69 : 0.19),
          j === 1 ? 0xfff3ab : hue,
          contact.rotation,
        )
      }
    }
    for (let j = 0; j < 18; j++) {
      const f = (j >> 1) / 8,
        side = j % 2 ? -1 : 1
      const a = (2 * pi * j) / 18
      const p = (j * 0.618 + t * 1.8) % 1
      let color = j % 3 ? hue : 0xfff5cc
      if (id === 2 || id === 8) {
        const wing = id === 2
        const beat = sin(t * (wing ? 31 : 9) + f)
        const length = (1 + f * 0.82) * glow
        position(side * (0.72 + length * 0.58), 1.31 - f * 0.37 + beat * 0.31, 0.03 + f * 0.6)
        temp.rotation.set(0.13, side * (-0.4 + f * 0.76), side * (1.02 + f * 0.35 + beat * 0.22), 'YXZ')
        temp.quaternion.premultiply(g.quaternion)
        temp.scale.set(0.157, length * 0.52, 0.085).multiplyScalar(glow)
        if (wing) color = j % 3 ? 0xc6faff : 0xffcb15
        else color = j % 4 < 2 ? 0x5324da : 0xc079ff
      } else if (id === 6) {
        const radius = 1.13 + 0.36 * sin(23 * j)
        position(radius * cos(a + 2 * t), 0.34 + p * 2.4, radius * sin(a + 2 * t))
        temp.scale.setScalar((0.115 + 0.077 * sin(j * 23)) * glow * sin(pi * p))
        temp.quaternion.identity()
        beads(j % 2 ? 0xfba4ff : 0x79eeff, 1.65)
        continue
      } else if (id === 7 || id === 9 || id === 4) {
        const radius = id === 4 ? 1.35 : 1.48 + 0.6 * p
        position(cos(a) * radius, 0.3 + 0.68 * p, sin(a) * radius)
        temp.rotation.set(0, pi / 2 - a, 0)
        temp.quaternion.premultiply(g.quaternion)
        temp.scale.set(0.062, 0.106, 0.4 * (1 - p)).multiplyScalar(glow)
      } else if (id === 1 || id === 5) {
        const z = -1.56 + p * 4.55
        position(side * (0.94 + 0.64 * p), 0.28 + sin(p * pi) * (0.75 + 0.38 * cos(j)), z)
        temp.rotation.set(pi * 0.23, 0, side * 0.21)
        temp.quaternion.premultiply(g.quaternion)
        temp.scale.set(0.121, 0.31, 0.081).multiplyScalar(glow * sin(p * pi))
        if (id === 5 && j % 2) color = 0xd9ffff
      } else {
        const fire = id === 3
        position(
          side * (0.49 + p * (fire ? 1.62 : 0.35)),
          0.41 + 0.48 * p + 0.26 * sin(j * 41),
          (fire ? -1 : 1) * (1.22 + p * (fire ? 6.8 : 2.37)),
        )
        temp.rotation.set(-0.1, side * (fire ? -0.33 : 0.14), 0)
        temp.quaternion.premultiply(g.quaternion)
        temp.scale.set(0.121, 0.177, 0.8).multiplyScalar(glow * sin(p * pi))
      }
      streak(color, 1.45)
    }
  }
  function apply(g, c, far, reduced, compact = false) {
    if (!far && !reduced) cast(g, c, compact)
    if (c.signatureTime > 0 && c.signatureID > 0 && !far) flourish(g, c, reduced)
    const k = c.reaction
    if (!k && !c.mark) return
    const { contact, avatar } = g.userData
    const head = avatar.userData.head
    const t = Math.max(0, reactionDuration[k] - c.reactionTime)
    const p = g.position,
      fx = !far && !reduced
    if (c.mark && !far) {
      const left = saturate(c.mark / 1.6)
      ring(contact.position, 1.17 + left * 0.91, 0.065, left < 0.23 ? 0xff4212 : starGold, contact.rotation)
      const height = 2.48 + (reduced ? 0 : 0.08 * sin(left * 23)) - 2.23 * (1 - smooth(0, 0.32, c.mark))
      temp.position.copy(p)
      temp.position.y += height
      temp.rotation.set(0, left * (reduced ? 1 : 11), 0)
      temp.scale.setScalar(0.95)
      crowns(starGold)
      ring(p, 0.457, height + 0.083, 0xff3b1b, contact.rotation)
    }
    if (!k) return
    const color = accents[k]
    if (k === crush || k === crownHit) {
      const crushed = k === crush
      const release = crushed ? 0.8 : 0.37
      const a = smooth(0, 0.095, t) * (1 - smooth(release, release + 0.218, t))
      const s = Math.max(0, t - release - 0.214)
      const bounce = reduced ? 0 : sin(27 * s) * Math.exp(-7.6 * s)
      const recover = crushed ? 0.062 * smooth(0.33, 0.56, t) * (1 - smooth(0.73, 0.91, t)) : 0
      const sy = 1 - (crushed ? 0.865 : 0.48) * a + 0.361 * bounce + recover
      g.scale.x *= 1 + 0.231 * a - 0.092 * bounce
      g.scale.y *= sy
      g.scale.z *= 1 + 0.071 * a - 0.065 * bounce
      contact.scale.x *= 1 + 0.214 * a
      contact.scale.z *= 1 + 0.123 * a
      if (fx) {
        // Stretch out of compression, then kick up a short landing plume.
        if (s > 0 && s < 0.28)
          for (let i = 0; i < 8; i++) {
            const a = (pi * i) / 4
            const r = 1.21 + 0.66 * s
            temp.position.set(cos(a) * r, 0.32 + 4.4 * s, sin(a) * r).add(p)
            temp.quaternion.identity()
            temp.scale.set(0.041, 0.42, 0.041).multiplyScalar(sin((pi * s) / 0.28))
            streak(i % 2 ? starGold : 0xffec81, 2)
          }
        const leap = saturate(s / 0.29)
        p.y += 1.04 * leap * (1 - leap)
        g.rotation.z += bounce * 0.085
        g.rotation.y +=
          0.125 * sin(t * 13) * smooth(0.21, 0.41, t) * (1 - smooth(release - 0.15, release + 0.49, t))
        head.rotation.z += 0.18 * sin(t * 11) * a
        head.rotation.x -= bounce * 0.39
        head.morphTargetInfluences[0] = Math.min(1, a * 1.74)
        head.morphTargetInfluences[1] = 0
        for (let i = 0; i < 4; i++) {
          const angle = i * pi * 0.5 + 9 * t
          const v = smooth(0.13, 0.3, t) * (1 - smooth(release + 0.038 * i, release + 0.33 + 0.03 * i, t))
          if (v <= 0) continue
          const radius = 0.81 + 0.21 * (1 - v)
          temp.position
            .set(cos(angle) * radius, sy * 1.55 + 0.47 + 0.133 * sin(angle + t), sin(angle) * radius)
            .add(p)
          temp.quaternion.copy(camera.quaternion)
          temp.rotateZ(angle * 0.85)
          temp.scale.setScalar(0.164 * v)
          stars(starGold)
        }
      }
    } else if (k === 2) {
      const zap = smooth(0, 0.084, t) * (1 - smooth(1.11, 1.52, t))
      g.scale.multiplyScalar(1 - 0.38 * zap)
      contact.scale.multiplyScalar(1 - 0.29 * zap)
      if (fx) g.rotation.z += 0.093 * sin(t * 52) * zap
    } else if (k === 3 && fx) {
      const recoil = sin(pi * saturate(t / 0.55))
      p.y += recoil * 0.28
      g.rotation.x += recoil * 0.168
      if (t < 0.31) ring(p, 0.5 + 4 * t, 0.24 + t, amber, contact.rotation)
    } else if (k === 8 && fx) {
      const tilt = sin(t * 15) * Math.exp(-4 * t)
      p.y += Math.abs(tilt) * 0.316
      g.rotation.z += tilt * 0.48
    } else if (k === 6 && fx) {
      ring(p, 0.98 * (1 - t / 0.54), 0.52 + 3 * t, 0xea5bff, contact.rotation)
      head.rotation.y += 0.38 * sin(pi * saturate(t / 0.52))
    } else if (k === 4) {
      if (fx) g.rotation.y += 0.46 * sin(12 * t) * Math.exp(-1.9 * t)
    } else if (k === 5 && fx) {
      const kick = sin(pi * saturate(t / 0.63))
      p.y += 0.74 * kick
      g.rotation.x += 0.39 * kick
      g.rotation.z += 0.24 * sin(t * 10) * kick
      contact.scale.multiplyScalar(1 - 0.33 * kick)
    } else if (k === 7 && !far && t < 1.9) {
      const freeze = smooth(0, 0.14, t) * (1 - smooth(1.81, 1.9, t))
      temp.position.copy(p)
      temp.position.y += 0.94
      temp.scale.set(1.08, 1.21, 1.29).multiplyScalar(freeze)
      temp.rotation.copy(g.rotation)
      shells(0x57dfff)
    }
    if (!fx) return
    response(g, k, t, color)
    if (k === 7 && t >= 1.9) burst(p, t - 1.9, cyan, k)
    if (t < 0.45 && k !== dodge) burst(p, t, color, k)
    if ((k === crush || k === crownHit || k === 1 || k === deflect || k === dodge) && t < 0.32)
      ring(contact.position, 0.64 + 1.71 * (1 - (1 - t / 0.32) ** 2), 0.082, color, contact.rotation)
  }
  return {
    begin() {
      for (const b of batches) {
        b.count = 0
        b.visible = false
      }
    },
    apply,
    end() {
      for (const b of batches)
        if (b.count) {
          b.visible = true
          b.instanceMatrix.needsUpdate = true
          b.instanceColor.needsUpdate = true
        }
    },
  }
}
