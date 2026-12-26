import * as T from 'three'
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
  const stars = pool(star(), 32, gold()),
    sparks = pool(new T.OctahedronGeometry(), 160)
  const rings = pool(new T.TorusGeometry(1, 0.019, 5, 48), 72)
  const crowns = pool(crown(), 8, gold())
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
  // Compute signature poses in local kart coordinates. The whole grid shares
  // the two batches and needs no new draw calls when no power is active.
  const streak = pool(new T.OctahedronGeometry(1), 8 * 24)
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
  function apply(g, c, far, reduced) {
    if (c.signatureTime > 0 && c.signatureID > 0 && !far) flourish(g, c, reduced)
    const k = c.reaction
    if (!k && !c.mark) return
    const { contact, avatar } = g.userData
    const head = avatar.userData.head
    const t = reactionDuration[k] - c.reactionTime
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
      const recover = crushed ? 0.107 * smooth(0.33, 0.56, t) * (1 - smooth(0.73, 0.91, t)) : 0
      const sy = 1 - (crushed ? 0.823 : 0.48) * a + 0.242 * bounce + recover
      g.scale.x *= 1 + 0.156 * a - 0.092 * bounce
      g.scale.y *= sy
      g.scale.z *= 1 + 0.071 * a - 0.065 * bounce
      contact.scale.x *= 1 + 0.214 * a
      contact.scale.z *= 1 + 0.123 * a
      if (fx) {
        const leap = saturate(s / 0.29)
        p.y += 0.484 * leap * (1 - leap)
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
