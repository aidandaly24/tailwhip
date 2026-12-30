import * as T from 'three'
import { canyon } from './redrock.js'
import { formation, relief, canopy, coralFan } from './landforms.js'
import { pi, box, rod, torus, place, sphere, surface, combine, canvas as texture } from './parts.js'
import { L, road, hazards, branchWidth } from './courses.js'

const both = [-1, 1]
function light(color, strength = 1.5) {
  const m = surface(color, 0.38, 0.1, { emissive: color, emissiveIntensity: strength })
  m.userData.noShadow = true
  return m
}

// Local coordinates let the same instancer batch every part of each landmark.
// Each material/shape pair accepts either all tinted or all untinted instances.
export function districts(c) {
  const { scene, paint, instance, random, clear, updates, id } = c
  const cylinder = new T.CylinderGeometry(0.5, 0.5, 1, 12)
  const globe = new T.SphereGeometry(0.5, 12, 8)
  const masonry = new T.CylinderGeometry(0.43, 0.53, 1, 12)
  const point = new T.CylinderGeometry(0.04, 0.5, 1, 7)
  const distant = surface(0xffffff, 0.74, 0.04)
  distant.userData.range = 265
  function anchor({ p, yaw }, scale = 1) {
    const co = Math.cos(yaw),
      si = Math.sin(yaw)
    return (ink, x, y, z, w, h, l, shape = null, roll = 0, pitch = 0, turn = 0, material = paint) => {
      const tint = !ink.isMaterial
      instance(
        tint ? material : ink,
        p.x + scale * (x * co + z * si),
        p.y + scale * y,
        p.z + scale * (z * co - x * si),
        pitch,
        yaw + turn,
        w * scale,
        h * scale,
        l * scale,
        shape,
        roll,
        tint ? ink : null,
      )
    }
  }
  function along(interval, offset, footprint, fn, start = 17) {
    for (let d = start; d < L - 26; d += interval) {
      for (const s of both) {
        const r = road(d, s * (offset + branchWidth(d, s)))
        if (clear(r.p, footprint)) fn(anchor(r), d, s, r)
      }
    }
  }
  function animate(model, pose, range, update) {
    const group = model.clone()
    scene.add(group)
    group.position.copy(pose.p)
    group.rotation.order = 'YXZ'
    group.rotation.y = pose.yaw
    updates.push((t, camera) => {
      group.visible = camera.position.distanceToSquared(pose.p) < range * range
      if (group.visible) update(group, t, pose.p)
    })
  }
  const kit = { ...c, anchor, along, animate, cylinder, globe, masonry, point, distant }
  ;[festival, foundry, reef, canyon, fjord, regatta][id - 6](kit)
}

function festival({ anchor, along, random, globe, cylinder, prop, compact }) {
  const coral = 0xf54528,
    wood = 0x461831,
    roof = 0x261d42,
    gold = 0xffaf46
  const paper = light(0xff4d14, 2.3),
    lamp = light(0xffb539, 1.6)
  paper.map = paper.emissiveMap = texture(64, 128, (ctx, w, h) => {
    const wash = ctx.createLinearGradient(0, 0, 0, h)
    wash.addColorStop(0, '#41152b')
    wash.addColorStop(0.43, '#ffecad')
    wash.addColorStop(0.6, '#fff7b8')
    wash.addColorStop(1, '#63112d')
    ctx.fillStyle = wash
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#4c19394a'
    for (let j = 0; j < h; j += 9) ctx.fillRect(0, j, w, 1.5)
  })
  // The processional gate sequence crests the hill just before the first descent.
  for (const f of [0.039, 0.103, 0.116, 0.129, 0.142, 0.318, 0.479, 0.56, 0.83, 0.938]) {
    const d = f * L
    const put = anchor(road(d))
    const w = 9 + Math.max(branchWidth(d, 1), branchWidth(d, -1))
    for (const s of both) {
      put(coral, s * w, 4.8, 0, 1.04, 12, 1.04, cylinder, s * 0.049)
      put(wood, s * (w + 0.19), 0.73, 0, 1.3, 2.9, 1.3, cylinder)
      put(gold, s * (w + 0.12), 2.2, 0, 1.32, 0.23, 1.32, cylinder)
      put(roof, s * (w + 2.3), 11.48, 0, 3.6, 0.72, 1.95, null, s * 0.21)
      put(paper, s * (w - 2), 7.72, 0, 1.37, 1.92, 1.37, globe)
      for (let y of [6.83, 8.56]) put(wood, s * (w - 2), y, 0, 0.78, 0.25, 0.78, cylinder)
    }
    put(coral, 0, 8.97, 0, 2 * w + 3, 0.61, 0.61)
    put(coral, 0, 10.59, 0, 2 * w + 5, 0.8, 1.21)
    put(roof, 0, 11.1, 0, 2 * w + 2, 0.53, 1.89)
    put(wood, 0, 9.72, 0.44, 1.55, 2.13, 0.32)
    put(lamp, 0, 9.72, 0.63, 0.56, 0.56, 0.12, null, pi / 4)
  }
  const spire = new T.CylinderGeometry(0.08, 0.71, 1, 4).rotateY(pi / 4)
  along(83, 29, 10, (put, d, s) => {
    if (Math.sin(d * 0.017 + s) < -0.37) return
    const count = 2 + (Math.floor(d / 80) % 4)
    put(wood, 0, -1.5, 0, 11, 9, 11)
    for (let j = 0; j < count; j++) {
      let y = j * 4.64 + 3,
        w = 10 - j * 1.12
      put(coral, 0, y, 0, w, 3.4, w)
      for (const k of both) {
        put(lamp, 0, y, k * w * 0.505, w * 0.81, 1.73, 0.12)
        put(lamp, k * w * 0.505, y, 0, 0.12, 1.73, w * 0.81)
        for (const a of [-0.31, 0, 0.31]) {
          put(wood, w * a, y, k * w * 0.52, 0.25, 2.24, 0.25)
          put(wood, k * w * 0.52, y, w * a, 0.25, 2.24, 0.25)
        }
      }
      put(gold, 0, y + 1.6, 0, w + 4, 0.22, w + 4)
      put(roof, 0, y + 3.19, 0, w + 4, 3.1, w + 4, spire)
    }
    put(gold, 0, count * 4.64 + 4, 0, 0.34, 6, 0.34, cylinder)
    put(gold, 0, count * 4.64 + 6, 0, 0.95, 0.95, 0.95, globe)
  })
  // Gradually lighten the blossom clumps from the branch to the sunlit tips.
  const bloom = relief(true), blossom = canopy(compact), cluster = canopy(compact, true)
  bloom.emissive.set(0x580f31)
  bloom.map = texture(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#f4e6f0'
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 640; i++) {
      ctx.fillStyle = i % 4 ? '#ffeedaac' : '#a2468070'
      ctx.beginPath()
      ctx.arc((i * 23.7) % w, (i * 0.847 * i) % h, 0.65 + (i % 4) * 0.47, 0, 2 * pi)
      ctx.fill()
    }
  })
  bloom.emissiveMap = bloom.map
  bloom.map.wrapS = bloom.map.wrapT = T.RepeatWrapping
  bloom.map.repeat.set(4, 2)
  along(8, 16, 4, (put, d, s) => {
    const h = 4 + random() * 4
    const z = random() * 5
    put(wood, 0, h / 2 - 1, z, 0.82, h + 3, 0.88, cylinder, s * 0.12)
    for (const k of both) {
      put(wood, 1.4 * k, h - 1, z, 0.48, 5, 0.48, cylinder, -k * 0.79)
      for (let j = 0; j < 3; j++) {
        const tone = [0xf792c0, 0xffcbda, 0xffe4ee][j]
        const x = k * (j === 2 ? 0.62 : 2.7) + random(),
          l = z + random() * 4 - 2
        const y = h + j * 1.16 + 0.45 * Math.sin(d + k * j)
        const w = 5.1 + random() * 3.6
        put(tone, x, y, l, w, 4.1, 5.91, blossom, k * 0.26, 0, d * k, bloom)
        for (let i = 0; i < 2; i++) {
          const a = i * 2.4 + d + s
          put(i === 1 ? 0xffdadd : tone, x + 2.37 * Math.cos(a), y + random() * 2 - 0.57,
            l + 2.64 * Math.sin(a), 2.62, 1.87, 2.39, cluster, k * 0.23, 0, a, bloom)
        }
      }
    }
  })
  const post = surface(wood),
    trim = surface(gold)
  for (let d = 16; d < L - 35; d += 10)
    for (const s of both) {
      prop(post, d, s * 9, 2.28, 0.16, 5.6, 0.16)
      prop(trim, d, s * 9, 4.95, 1.4, 0.14, 0.18)
      prop(paper, d, s * 8.55, 4.19, 0.82, 1.3, 0.82, 0, 0, globe)
      prop(lamp, d, s * 8.55, 3.63, 0.47, 0.19, 0.47)
    }
}

function foundry({ along, anchor, cylinder, animate, prop, dark, steel, random, instance, globe, masonry }) {
  const iron = 0x29323e,
    oxide = 0xc25424,
    brass = surface(0xeb9329, 0.27, 0.62),
    hot = light(0xff700b, 2.2)
  // Brick bond and recessed windows break up the end walls. These details
  // are baked once on entering the course and cost one draw for the district.
  const brick = surface(0xffffff, 0.83, 0, {
    map: texture(256, 192, (ctx, w, h) => {
      ctx.fillStyle = '#593733'
      ctx.fillRect(0, 0, w, h)
      for (let y = 0; y < h; y += 6)
        for (let x = (y % 12 ? -9 : 0); x < w; x += 18) {
          ctx.fillStyle = Math.sin(x * 17 + y * 3) < 0 ? '#935441' : '#aa6045'
          ctx.fillRect(x, y, 17, 5)
        }
      for (let i = 0; i < 5; i++) {
        const x = 10 + i * 50
        ctx.fillStyle = '#2a2730'
        ctx.fillRect(x, 6, 36, 180)
        for (let j = 0; j < 15; j++)
          for (let k = 0; k < 3; k++) {
            ctx.fillStyle = Math.cos(j + 4 * i) > 0.48 ? '#feb666' : '#664846'
            ctx.fillRect(x + 3 + k * 11, 9 + j * 12, 8, 9)
          }
      }
    }),
  })
  const plume = new T.MeshBasicMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide, forceSinglePass: true,
    map: texture(128, 128, (ctx) => {
      for (let i = 0; i < 20; i++) {
        const x = 62 + Math.sin(5 * i) * 18, y = 62 + Math.cos(3 * i) * 18
        const fade = ctx.createRadialGradient(x, y, 0, x, y, 24 + 9 * Math.cos(i))
        fade.addColorStop(0, i % 3 ? '#57434247' : '#eed3a353')
        fade.addColorStop(1, '#704a3900')
        ctx.fillStyle = fade
        ctx.fillRect(0, 0, 128, 128)
      }
    })
  })
  plume.userData.noShadow = true
  plume.userData.range = 183
  const billow = new T.PlaneGeometry()
  const cog = new T.Group()
  torus(cog, brass, 0, 0, 0, 4.5, 0.68, 0, 0, 32)
  rod(cog, brass, 1.28, [0, 0, -1.25], [0, 0, 1.25])
  for (let i = 0; i < 16; i++) {
    const a = (i * pi) / 8
    box(cog, brass, 5.39 * Math.cos(a), 5.39 * Math.sin(a), 0, 1.15, 1.04, 1.12, 0, 0, 0, a)
    if (i % 2 === 0) box(cog, brass, 2.57 * Math.cos(a), 2.57 * Math.sin(a), 0, 3.99, 0.71, 0.71, 0, 0, 0, a)
  }
  combine(cog)
  along(41, 25, 10, (put, d, s) => {
    const h = 7 + Math.floor(random() * 3) * 4
    put(brick, 0, h * 0.5 - 4, 0, 14, h + 8, 31)
    put(iron, 0, h, 0, 15, 1.6, 32)
    for (let i = 0; i < 3; i++)
      for (let j = -3; j <= 3; j++) {
        if (i * 4 + 4 > h) continue
        put(random() > 0.24 ? hot : iron, -s * 7.1, i * 4 + 2.9, j * 4, 0.29, 1.72, 3.38)
      }
    for (const k of both) {
      put(iron, 0, h * 0.45, k * 15, 14.81, h * 1.33, 1.02)
      put(oxide, -s * 7.42, h * 0.45, k * 12, 0.88, h * 1.33, 0.88, cylinder)
    }
    for (let j = -3; j < 4; j++) put(iron, -s * 7.25, h * 0.45, j * 4, 0.35, h * 1.21, 0.23)
    const stacks = h === 11 ? [-7, 7] : [3]
    for (const z of stacks) {
      const tall = 0.81 + 0.32 * Math.cos(d * 1.47 + z)
      const top = h + 10 + 12 * tall
      put(oxide, 0, h + 5, z, 6.74, 11, 6.74, masonry)
      put(iron, 0, h + 10 + 6 * tall, z, 4.7, 12 * tall, 4.7, masonry)
      for (let i = 0; i < 3; i++)
        put(i === 2 ? hot : 0xe8d2a0, 0, top + (i - 2) * 2.56, z, 4.74, 0.85, 4.74, cylinder)
      if (Math.sin(d + z) > -0.5) {
        for (let j = 0; j < 5; j++) {
          const x = s * j * 2.8
          put(plume, x, top + 1.5 + 2 * j, z, 8 + j * 2.85, 7 + j * 1.9, 1, billow, 0, 0, 0.84 * j)
        }
      }
    }
    if (stacks.length === 1) {
      put(oxide, 0, h + 2, -8, 8.3, 5, 8.3, cylinder)
      put(0x883f28, 0, h + 4, -8, 8.4, 6.8, 8.4, globe)
      put(iron, 0, h + 4, -8, 8.68, 0.55, 8.68, cylinder)
    }
    if (Math.sin(d * s) > 0.06) {
      const r = road(d, s * (14 + branchWidth(d, s)), 6.84)
      r.yaw -= s * 0.92
      animate(cog, r, 137, (g, t) => (g.rotation.z = t * s * 0.61))
    }
  })
  for (const f of [
    0.036,
    0.105,
    0.32,
    0.337,
    0.354,
    0.437,
    0.56,
    0.678,
    0.885,
    0.955,
    ...hazards.map((h) => h.d / L),
  ]) {
    const d = L * f,
      put = anchor(road(d))
    const span = 9.35 + Math.max(branchWidth(d, -1), branchWidth(d, 1))
    for (const s of both) {
      put(iron, s * span, 5, 0, 1.17, 13, 3.8)
      for (let i = 0; i < 6; i++) put(0xf7b120, s * (span - 0.62), 1.25 + i * 1.32, 0, 0.09, 0.6, 3.75)
    }
    put(iron, 0, 9.65, 0, 2 * span, 1.78, 4)
    for (let i = -3; i <= 3; i++) put(hot, 2.45 * i, 9.56, 2.04, 1.41, 0.35, 0.11)
    for (let y of [11.45, 13.3]) put(oxide, 0, y, 0, 1.76, span * 2 + 5, 1.76, cylinder, pi / 2)
  }
  // Join pipe sections at the actual shoulder coordinates, including tapers.
  for (const s of both) {
    const n = Math.ceil(L / 5)
    const point = (d) => road(d, s * (9.7 + branchWidth(d, s)), 1.79).p
    for (let i = 0; i < n; i++) {
      const d = (L * i) / n
      const a = point(d),
        b = point((L * (i + 1)) / n)
      const mid = a.clone().lerp(b, 0.5),
        v = b.sub(a)
      const yaw = Math.atan2(-v.x, -v.z),
        pitch = Math.asin(v.y / v.length()) - pi / 2
      instance(steel, ...mid.toArray(), pitch, yaw, 0.98, v.length() + 0.14, 0.98, cylinder)
      instance(dark, ...a.toArray(), pitch, yaw, 1.32, 0.57, 1.32, cylinder)
      prop(dark, d, s * 9.7, 0.23, 0.52, 3.1, 0.56)
      prop(hot, d, s * 9.7, 2.42, 0.27, 0.17, 0.22)
    }
  }
}

function reef({ along, anchor, random, animate, compact }) {
  const aqua = light(0x29efff, 1.22),
    pink = light(0xfe5bd6, 1.07),
    white = light(0x65ddff, 0.62)
  const hoop = new T.TorusGeometry(0.5, 0.022, 6, 32, pi)
  const led = new T.TorusGeometry(0.5, 0.005, 5, 32, pi)
  const blue = 0x225a7c
  for (let d = 23; d < L - 34; d += 14) {
    const put = anchor(road(d))
    if ((d / L > 0.28 && d / L < 0.48) || (d / L > 0.76 && d / L < 0.92)) continue
    const w = 9.55 + Math.max(branchWidth(d, -1), branchWidth(d, 1))
    put(blue, 0, 1.36, 0, 2 * w, 19, 19, hoop)
    put(aqua, 0, 1.36, 0.45, 2 * w, 19, 19, led)
    for (const s of both) {
      put(blue, w * s, 0, 0, 1.35, 4.92, 2.26)
      put(white, w * s, 1.44, 1.16, 0.86, 1.51, 0.21)
    }
  }
  // Schools swim above the bridge and are animated as a single mesh each.
  const school = new T.Group(),
    fin = surface(0xff9c1e, 0.29, 0.11, { emissive: 0xff4c04, emissiveIntensity: 0.23 })
  for (let j = 0; j < (compact ? 7 : 11); j++) {
    const x = random() * 13 - 6.5,
      y = random() * 5,
      z = random() * 4
    sphere(school, fin, x, y, z, 1.11, 0.48, 0.27, 7)
    rod(school, fin, 0.52, [x - 1.69, y, z], [x - 0.74, y, z], 3, 0.038)
    sphere(school, white, x + 0.45, y + 0.12, z, 0.175, 0.362, 0.25, 5)
  }
  combine(school)
  for (let d = 39; d < L; d += 96) {
    const r = road(d, 0, 10.34)
    animate(school, r, 115, (g, t, p) => {
      let a = t * 0.19 + d
      g.position.set(
        p.x + Math.cos(r.yaw) * Math.sin(a) * 21,
        p.y + 1.12 * Math.cos(a * 3),
        p.z - Math.sin(r.yaw) * Math.sin(a) * 21,
      )
      g.rotation.y = r.yaw + (Math.cos(a) > 0 ? 0 : pi)
    })
  }
  const bell = new T.SphereGeometry(0.5, 16, 9, 0, 2 * pi, 0, pi * 0.56)
  const giant = new T.Group()
  place(giant, bell, pink).scale.set(6.5, 6.2, 6.5)
  torus(giant, white, 0, -0.47, 0, 3.1, 0.18, 0, pi / 2, 22)
  for (let i = 0; i < 8; i++) {
    let a = (i * pi) / 4,
      x = 2 * Math.sin(a),
      z = 2 * Math.cos(a)
    rod(giant, pink, 0.16, [x, 0, z], [x + 0.54, -3.6, z], 6, 0.094)
    rod(giant, pink, 0.094, [x + 0.54, -3.6, z], [x - 0.63, -6 - random() * 2, z], 6, 0.04)
  }
  combine(giant)
  along(63, 22, 6, (_put, d, s) => {
    const q = road(d, (20 + branchWidth(d, s)) * s, 11 + random() * 6)
    animate(giant, q, 134, (g, t, p) => {
      g.position.y = p.y + 2 * Math.sin(t * 0.58 + d)
      g.rotation.z = Math.sin(t * 0.79 + d) * 0.16
      const k = 0.94 + 0.11 * Math.sin(2 * t + d)
      g.scale.set(k, 1.8 - k, k)
    })
  })
  const rock = relief(), mound = formation('sponge', compact)
  const branch = coralFan(compact)
  const coral = new T.MeshBasicMaterial({ vertexColors: true })
  coral.userData.noShadow = true
  const bud = new T.IcosahedronGeometry(0.5, 0)
  // Leave gaps for the jellyfish, with a second ridge in the blue haze.
  along(28, 36, 12, (put, d, s) => {
    const h = 8 + 6 * Math.sin(0.051 * d + s) + 2.4 * Math.cos(0.24 * d)
    if (h < 5) return
    put(rock, 0, -2, 0, 18, h, 18, mound, 0, 0, d)
    put(0x75ffdf, 0, 0.89 * h - 2, 0, 8, 7, 7, branch, 0, 0, d, coral)
  })
  along(11, 16, 5, (put, d, s) => {
    const h = 1.42 + random() * 2.8
    put(rock, 0, -2.1, 0, 8.3, 2 + h, 8.6, mound, 0, 0, d)
    const tone = [0xff5d75, 0xffa272, 0x70ffeb, 0xff67cc][Math.floor(random() * 4)]
    const height = 3.8 + random() * 3.6
    put(tone, 0, h - 0.62, 0, height, height, height, branch, 0.12 * s, 0, d * 1.2, coral)
    if (Math.cos(d) > 0.1)
      put(0x4dffcf, -s * 2.7, h * 0.3 - 0.5, 0, 3, 3, 3, branch, s * 0.28, 0, d + 1.2, coral)
    for (let j = 0; j < 3; j++) put(white, -s * 4, 2 + j * 1.24, random() * 2, 0.24, 0.24, 0.24, bud)
  })
}

function fjord({ along, cylinder, point, random, compact, prop, steel, tree, plane, instance }) {
  const ice = relief()
  const peak = formation('glacier', compact), floe = formation('floe', compact)
  const glow = light(0x24ffd1, 1.45)
  // Gaps in the ridgeline frame the aurora on the long straights.
  along(23, 55, 27, (put, d, s, r) => {
    const h = 21 + 12 * Math.sin(d * 0.028 + s) + random() * 19
    const y = -r.p.y - 2
    put(ice, 0, y, 0, 44, h, 43, peak, 0, 0, d * 1.73)
    if (h > 31) put(ice, -s * 6, y, 10, 24, 0.73 * h, 25, peak, 0, 0, d)
    put(ice, -s * 14, y, -4, 16, 4 + 0.13 * h, 15, floe, 0, 0, d)
  })
  along(12, 22, 7, (put, d, s, r) => {
    put(ice, 0, -3.4 - r.p.y, 0, 11.6, 5, 12, floe, 0, 0, d)
    if (Math.sin(d * 0.014 + s) > 0.1) {
      for (let j = 0; j < 4; j++) {
        const h = random() * 12 + 8
        const base = road(d + random() * 6 - 3, s * (19 + j * 1.55)).p
        for (let k of [0, 1])
          instance(tree, base.x, h * 0.47 - 1, base.z, 0, (k * pi) / 2 + d, 0.48 * h, h, 1, plane)
      }
    } else {
      const h = 1 + 7 * Math.max(0, Math.sin(0.065 * d + s))
      for (let j = -1; j <= 1; j++) {
        const crown = 3 + (0.65 + 0.36 * random()) * h
        put(ice, j * s, -2.4 - r.p.y, 3 * j, 6.2, crown - Math.abs(j), 6, floe, j * 0.12, 0, d * j)
      }
    }
  })
  // Beacons and coastal lights break up the silhouette of the ice.
  along(131, 29, 8, (put, d, s, r) => {
    const y = -r.p.y
    put(ice, 0, y - 4, 0, 15, 5.3, 14, floe, 0, 0, d)
    for (let i = 0; i < 5; i++)
      put(i % 2 ? 0xf92818 : 0xfdf5df, 0, y + 1 + i * 3, 0, 7 - 0.65 * i, 3.1, 7 - 0.65 * i, cylinder)
    put(0x1b2d4e, 0, y + 15, 0, 6, 0.71, 6, cylinder)
    put(glow, 0, y + 16.46, 0, 3.48, 2.38, 3.48, cylinder)
    put(0xeb412e, 0, y + 19, 0, 6.31, 3.4, 6.31, point)
  })
  for (let d = 26; d < L - 26; d += 8)
    for (const s of both) {
      prop(steel, d, s * 8, 1, 0.19, 2.74, 0.19)
      prop(glow, d, s * 8, 2.56, 0.29, 1.58, 0.29)
    }
}

function regatta({
  along,
  anchor,
  animate,
  globe,
  random,
  point,
  cylinder,
  prop,
  distant,
  compact,
  clear,
}) {
  const cotton = surface(0xcbdafa, 0.86, 0, { emissive: 0x82b0ce, emissiveIntensity: 0.19 })
  cotton.userData.range = 285
  cotton.userData.noShadow = true
  const canvas = surface(0xfffaf0, 0.71, 0),
    fire = surface(0xfa3415, 0.55)
  const newTower = new T.CylinderGeometry(0.31, 0.56, 1, 12)
  const meadow = relief(), island = formation('island', compact)
  const blades = new T.Group()
  for (let i = 0; i < 4; i++) {
    const a = (i * pi) / 2
    box(blades, canvas, 3.2 * Math.cos(a), 3.2 * Math.sin(a), 0, 6, 0.88, 0.29, 0, 0, 0, a)
    box(blades, fire, 5.45 * Math.cos(a), 5.45 * Math.sin(a), 0, 1.48, 0.89, 0.31, 0, 0, 0, a)
  }
  rod(blades, fire, 0.84, [0, 0, -0.36], [0, 0, 0.71])
  combine(blades)
  along(75, 30, 10, (put, d, s, r) => {
    if (Math.sin(d * 0.06 + s) < -0.18) return
    put(meadow, 0, 0, 0, 18, 19, 18, island, 0, 0, d)
    put(0xfff1da, 0, 6, 0, 6, 13, 6, newTower)
    put(0xeb461f, 0, 14.41, 0, 8.2, 6, 8.2, point)
    put(0x7d3643, 0, 11.6, 0, 8.5, 0.63, 8.5, cylinder)
    put(0x7d3643, 0, 4, 0, 6.18, 0.55, 6.18, cylinder)
    for (let j = 0; j < 8; j++) {
      const a = j * pi * 0.25
      put(0x276585, 2.56 * Math.sin(a), 7.35, 2.56 * Math.cos(a), 1.15, 1.69, 0.32, null, 0, 0, a)
      put(0x482737, 2.72 * Math.sin(a), 6.55, 2.72 * Math.cos(a), 1.36, 0.26, 0.34, null, 0, 0, a)
    }
    const rotor = road(d, s * (30 + branchWidth(d, s)), 11.6)
    rotor.p.z += Math.cos(r.yaw) * 3.5
    rotor.p.x += Math.sin(r.yaw) * 3.5
    animate(blades, rotor, 198, (g, t) => (g.rotation.z = 0.66 * t + d))
  })
  const puff = compact ? new T.SphereGeometry(0.5, 8, 5) : globe
  for (let d = 0; d < L; d += 17)
    for (let s of both) {
      const r = road(d, s * (12 + random() * 95))
      r.p.y = -37 - random() * 7 + Math.max(0, (d % 50) - 35) * 0.35
      const put = anchor(r)
      for (let i = 0; i < 4; i++)
        put(
          cotton,
          random() * 21,
          random() * 9,
          random() * 18,
          28 + random() * 13,
          19 + random() * 13,
          35,
          puff,
        )
    }
  const colors = [0xef3150, 0x177bfb, 0xffa516, 0x07b8a7, 0xc947f5]
  // Pinch the seam between fabric gores and draw the neck down to the basket.
  const panels = compact ? 3 : 5
  const silk = new T.SphereGeometry(0.5, panels, compact ? 8 : 12, 0, pi / 4)
  const profile = silk.attributes.position
  for (let i = 0; i < profile.count; i++) {
    const y = profile.getY(i)
    const gather = 1 + 0.053 * Math.sin((i % (panels + 1)) * pi / panels)
    const taper = gather * (1 - 0.48 * Math.max(0, -2 * y) ** 1.7)
    profile.setXYZ(i, profile.getX(i) * taper, y < 0 ? y * 1.36 : y, profile.getZ(i) * taper)
  }
  silk.computeVertexNormals()
  for (let d = 24; d < L; d += 24) {
    const s = d % 48 ? 1 : -1
    const scale = 0.59 + random() * 1.1
    const r = road(d, s * (25 + random() * 28), 1 + random() * 10)
    if (!clear(r.p, scale * 5 + 1)) continue
    const put = anchor(r, scale)
    const ink = colors[Math.floor(random() * colors.length)]
    for (let i = 0; i < 8; i++)
      put(i % 2 ? 0xfff2cb : ink, 0, 8.8, 0, 10, 10, 10, silk, 0, 0, (i * pi) / 4, distant)
    put(ink, 0, 2.48, 0, 1.58, 0.52, 1.58, cylinder)
    for (const k of both)
      for (const side of both)
        put(0x503331, k * 0.78, 1.52, side * 0.47, 0.085, 1.88, 0.085, null, k * 0.12)
    put(0x944723, 0, 0, 0, 2.17, 1.52, 2.17, cylinder)
    put(ink, 0, 0.63, 0, 2.23, 0.4, 2.23, cylinder)
  }
  const pennant = new T.CylinderGeometry(0.56, 0.01, 1, 3)
  for (const f of [0.041, 0.21, 0.398, 0.56, 0.57, 0.681, 0.92]) {
    const d = L * f,
      put = anchor(road(d)),
      w = 9.43 + Math.max(branchWidth(d, -1), branchWidth(d, 1))
    for (let s of both) put(0xc33b2c, s * w, 5.41, 0, 0.25, 12, 0.25, cylinder)
    for (let j = -8; j <= 8; j++) {
      const x = (w * j) / 8,
        y = 8.37 + 0.037 * j * j
      put(0x293357, x, y, 0, w / 8 + 0.21, 0.064, 0.072, null, (0.074 * j * 8) / w)
      put(colors[(j + 8) % colors.length], x, y - 0.69, 0, 1.15, 1.44, 0.2, pennant, 0.11 * Math.cos(j * 3.6))
    }
  }
  for (let d = 20; d < L - 30; d += 31) {
    for (let s of both) {
      prop(canvas, d, s * 8.1, 2.1, 0.15, 5, 0.15)
      prop(fire, d, s * 8.1, 4.33, 0.68, 1.93, 0.68, 0, pi / 2, point)
    }
  }
}

export function buildObstacle(id, g, w, { dark, white, orange, hazard, heart, crust, field }) {
  const r = w * 0.5
  if (id === 6) {
    rod(g, hazard, r, [0, 0, -1], [0, 0, 1], 24)
    rod(g, white, r * 0.94, [0, 0, -1.04], [0, 0, 1.04], 24)
    torus(g, dark, 0, 0, 1.05, r * 0.91, 0.113)
    for (let i = 0; i < 12; i++)
      sphere(
        g,
        heart,
        Math.cos((i * pi) / 6) * r * 0.91,
        Math.sin((i * pi) / 6) * r * 0.91,
        1.15,
        0.084,
        0.084,
        0.085,
        7,
      )
    torus(g, hazard, 0, 0, 1.064, r * 0.48, 0.086)
    rod(g, hazard, 0.42, [0, 0, 1.04], [0, 0, 1.1])
  } else if (id === 7) {
    box(g, dark, 0, 0.88, 0, w, 1.76, 3.7, 0.16)
    box(g, hazard, 0, 0.14, 0, w + 0.03, 0.22, 3.79)
    for (let i = -2; i <= 2; i++) box(g, orange, i * 0.73, 0.99, 1.86, 0.38, 1.14, 0.06, 0, 0, 0, -0.48)
    rod(g, dark, 1.32, [0, 1.64, 0], [0, 6.81, 0], 14)
    rod(g, orange, 0.92, [0, 6.6, 0], [0, 10, 0], 14)
  } else if (id === 8) {
    sphere(g, field, 0, 0.3, 0, r, 1.12, r, 16)
    torus(g, white, 0, 0, 0, r * 0.92, 0.088, 0, pi / 2)
    for (let i = -2; i <= 2; i++) rod(g, field, 0.102, [i * 0.59, 0, 0], [i * 0.71, -1.35, 0.33], 8, 0.04)
    for (let s of both) sphere(g, dark, s * 0.53, 0.4, r * 0.95, 0.15, 0.29, 0.14, 9)
  } else if (id === 9) {
    for (let i = 0; i < 12; i++) {
      torus(g, i % 2 ? heart : crust, 0, 0, 0, r * (0.68 + 0.084 * (i % 5)), 0.078, i * 0.92, i * 2.38, 13)
      rod(g, crust, 0.066, [0, 0, 0], [r * Math.cos(i * 2.4), r * Math.sin(i * 2.4), 0.34], 6)
    }
  } else if (id === 10) {
    for (let i = -1; i <= 1; i++) {
      rod(g, i ? white : orange, r * 0.55, [i * 0.76, -0.64, 0], [1.7 * i, i ? 2.31 : 3.62, 0.3], 5, 0.034)
    }
  } else {
    sphere(g, hazard, 0, 0.3, 0, r, 1.55, r, 18)
    torus(g, white, 0, 0.31, 0, r - 0.03, 0.15, 0, pi / 2)
    for (let s of both) rod(g, dark, 0.054, [s * 0.69, -0.72, 0], [s * 0.5, -1.73, 0])
    box(g, crust, 0, -1.73, 0, 1.26, 0.73, 1.17, 0.09)
  }
}
export function animateObstacle(id, g, t, phase, level, x) {
  if (id === 6 || id === 9) {
    g.position.y = id === 6 ? 1.6 : 1.62 + 0.68 * Math.abs(Math.sin(phase * 2))
    g.rotation.z = -x / 1.54
    if (id === 9) g.rotation.x = phase * 0.74
  } else if (id === 7) {
    g.position.y = 4.55 * Math.pow(1 - level, 3)
  } else if (id === 8) {
    g.position.y = 1.67 + 0.28 * Math.sin(2 * phase)
    g.scale.y = 1 + 0.17 * Math.sin(4 * t)
    g.rotation.z = 0.15 * Math.cos(phase)
  } else if (id === 10) {
    g.scale.y = 0.01 + level
    g.visible = level > 0.04
  } else {
    g.position.y = 2.18 + 0.21 * Math.cos(2 * phase)
    g.rotation.z = 0.24 * Math.sin(phase)
  }
}
