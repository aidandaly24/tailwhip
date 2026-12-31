import * as T from 'three'
import { V, box, canvas, combine, place, rod, sphere, surface, torus } from './parts.js'
import { ground, circle, radius, pads, polar, towers } from './battle-map.js'

// The large shapes are painted in world metres. A separate tiled normal
// texture from the circuits preserves fine tarmac detail close to the kart.
function court(ctx, w, h) {
  const step = w / 116
  ctx.translate(w / 2, h / 2)
  ctx.scale(step, step)
  function arc(r, line, color, dash = [], x = 0, y = 0) {
    ctx.beginPath()
    ctx.arc(x, y, r, 0, circle)
    ctx.lineWidth = line
    ctx.strokeStyle = color
    ctx.setLineDash(dash)
    ctx.stroke()
    ctx.setLineDash([])
  }
  function sector(r, width, start, end, c) {
    ctx.beginPath()
    ctx.arc(0, 0, r, start, end)
    ctx.strokeStyle = c
    ctx.lineWidth = width
    ctx.stroke()
  }
  const white = '#f4f6e4',
    gold = '#ffb531',
    orange = '#f85526',
    ink = '#233452',
    ice = '#5de7e6'
  ctx.fillStyle = '#334868'
  ctx.fillRect(-58, -58, 116, 116)
  // Outer bank, painted rumble strips and eight launch bays.
  arc(46, 19, '#202d49')
  arc(55, 3, '#ef6333')
  arc(54.4, 1.6, white, [1.78, 1.78])
  arc(52.9, 0.2, white)
  arc(47, 0.17, '#b4d8e2', [3.3, 2.2])
  arc(37, 1.5, ice)
  arc(36.2, 0.24, ink)
  arc(38.1, 0.16, white)
  for (let i = 0; i < 8; i++) {
    ctx.save()
    ctx.rotate((i * circle) / 8)
    ctx.fillStyle = '#354461'
    ctx.fillRect(-4, -46.5, 8, 10.5)
    ctx.fillStyle = i % 2 ? '#ff7f45' : gold
    ctx.fillRect(-3.6, -46.1, 7.2, 0.39)
    for (const dir of [-1, 1]) {
      ctx.fillRect(dir * 3.43 - 0.15, -46, 0.3, 3.8)
      ctx.fillRect(dir * 3.43 - 0.15, -40, 0.3, 2.5)
    }
    ctx.font = 'italic 800 2.8px Condensed'
    ctx.textAlign = 'center'
    ctx.fillText('0' + (i + 1), 0, -43.8)
    ctx.restore()
  }
  // Two interlocking lanes loop through the cover islands.
  for (let j = 0; j < 2; j++) {
    for (const t of towers) {
      arc(10.2, j ? 8.9 : 9.7, j ? '#33435d' : '#93e7e1', [], t.x, t.z)
    }
  }
  for (const [i, t] of towers.entries()) {
    const stripe = i % 2 ? '#66f0ee' : '#ff9867'
    arc(10.2, 0.16, '#8eafca', [1.5, 2.2], t.x, t.z)
    arc(4.55, 2.2, ink, [], t.x, t.z)
    arc(5.4, 0.5, stripe, [], t.x, t.z)
    arc(4.45, 1.21, stripe, [0.5, 0.77], t.x, t.z)
  }
  for (let j = 0; j < 4; j++) {
    ctx.save()
    ctx.rotate((j * circle) / 4)
    ctx.fillStyle = '#243550'
    ctx.fillRect(-5, -36, 10, 31.5)
    for (const s of [-1, 1]) {
      ctx.fillStyle = white
      ctx.fillRect(s * 5 - 0.135, -34, 0.27, 21)
      ctx.fillStyle = '#1abec5'
      ctx.fillRect(s * 5.56 - 0.23, -34, 0.46, 21)
    }
    for (let k = 0; k < 2; k++)
      for (let i = 0; i < 16; i++) {
        ctx.fillStyle = (k + i) % 2 ? '#14253e' : '#a6d2dd'
        ctx.fillRect(i * 0.6 - 4.8, -29.5 + k * 0.6, 0.62, 0.62)
      }
    ctx.translate(0, -26.55)
    ctx.font = 'italic 800 2.25px Condensed'
    ctx.fillStyle = '#8ca8ba'
    ctx.fillText('TAILWHIP', 0, 1, 8.6)
    ctx.restore()
  }
  arc(8.45, 15, '#115670')
  arc(10.5, 6.6, '#128e9b')
  arc(16.25, 0.6, ice)
  arc(11, 0.22, white, [1.6, 0.67])
  arc(7, 1.8, orange)
  arc(6, 0.3, white)
  arc(3.15, 5.75, ink)
  arc(3.7, 0.7, gold, [1.35, 0.6])
  ctx.fillStyle = gold
  ctx.beginPath()
  for (let i = 0; i < 10; i++) {
    const v = polar((i * circle) / 10, i % 2 ? 1.45 : 3.25)
    ctx.lineTo(v.x, v.z)
  }
  ctx.fill()
  for (let i = 0; i < 4; i++) {
    const a = (i * circle) / 4
    sector(8.4, 1.06, a + 0.2, a + 1.37, gold)
    ctx.save()
    ctx.rotate(a)
    ctx.fillStyle = ink
    ctx.fillRect(-3.5, -20, 7, 9)
    ctx.fillStyle = orange
    ctx.fillRect(-3.25, -19.72, 6.5, 8.3)
    for (let j = 0; j < 3; j++) {
      ctx.fillStyle = [gold, '#ffe05c', white][j]
      ctx.beginPath()
      const y = -19.47 + 2.45 * j
      for (const [dx, dy] of [
        [-3, 0],
        [0, 1.3],
        [3, 0],
        [3, 1.46],
        [0, 2.76],
        [-3, 1.46],
      ])
        ctx.lineTo(dx, dy + y)
      ctx.fill()
    }
    ctx.restore()
  }
  // Faint seams, rubber trails, and sun-bleached speckle in the paint.
  ctx.globalAlpha = 0.14
  ctx.fillStyle = ink
  for (let k = -56; k < 57; k += 7) {
    ctx.fillRect(k, -57, 0.05, 114)
    ctx.fillRect(-57, k, 114, 0.05)
  }
  for (let j = 0; j < 33; j++) {
    const a = j * 5.02,
      d = 40 + ((j * 1.77) % 11)
    for (const s of [-0.72, 0.72]) sector(d + s, 0.29, a, a + 0.47, '#070f24')
  }
  ctx.globalAlpha = 0.1
  for (let i = 0; i < 16000; i++) {
    const v = polar(i * 2.556, Math.sqrt((i * 13.39) % 3220))
    ctx.fillStyle = i % 2 ? '#f4ece6' : '#11111a'
    ctx.fillRect(v.x, v.z, 0.088, 0.045)
  }
  ctx.globalAlpha = 1
}

function terrain(arena, track, light) {
  const map = canvas(light ? 1536 : 2048, light ? 1536 : 2048, court)
  map.anisotropy = light ? 4 : 8
  const material = surface(0xffffff, 0.61, 0.09, { map })
  if (track.asphalt.normalMap) {
    material.normalMap = track.asphalt.normalMap.clone()
    material.normalMap.repeat.set(19, 19)
    material.normalScale.setScalar(0.27)
    material.roughness = 0.54
  }
  const n = light ? 106 : 156
  const geo = new T.PlaneGeometry(116, 116, n, n).rotateX(-Math.PI / 2)
  const v = geo.attributes.position
  for (let i = 0; i < v.count; i++) v.setY(i, ground(v.getX(i), v.getZ(i)))
  // Trim the square corners beyond the outside barrier.
  const tris = geo.index.array,
    clipped = []
  for (let i = 0; i < tris.length; i += 3) {
    const k = tris[i]
    if (v.getX(k) ** 2 + v.getZ(k) ** 2 < 57.85 ** 2) clipped.push(tris[i], tris[i + 1], tris[i + 2])
  }
  geo.setIndex(clipped)
  geo.computeVertexNormals()
  const floor = place(arena, geo, material)
  floor.castShadow = false
  return floor
}

function backdrop(arena) {
  // Painted clear sky with a warm directional horizon and a distant sun.
  const dome = new T.Mesh(
    new T.SphereGeometry(265, 48, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      vertexShader:
        'varying vec3 ray;void main(){ray=position;gl_Position=(projectionMatrix*modelViewMatrix*vec4(position,1.)).xyww;}',
      fragmentShader: `
      varying vec3 ray;
      void main(){
        vec3 d=normalize(ray);
        float v=max(0.,d.y);
        float l=max(dot(d,normalize(vec3(.66,.245,-.71))),0.);
        vec3 sky=mix(vec3(1.19,.575,.37),vec3(.29,.48,.95),smoothstep(.02,.34,v));
        sky=mix(sky,vec3(.025,.155,.64),smoothstep(.2,.94,v));
        sky+=vec3(.72,.42,.14)*pow(l,11.)+vec3(1.,.42,.15)*pow(l,60.);
        sky+=vec3(3.3,2.6,1.)*smoothstep(.995,.996,l);
        gl_FragColor=vec4(sky,1.);
        #include <colorspace_fragment>
      }`,
    }),
  )
  dome.frustumCulled = false
  dome.renderOrder = 500
  arena.add(dome)
  return dome
}

const paint = (color) => surface(color, 0.42, 0.1)
const bright = (color, intensity = 0.36) =>
  surface(color, 0.38, 0.14, { emissive: color, emissiveIntensity: intensity })

function panelTexture(label, base, ink, small) {
  return canvas(768, 160, (c, w, h) => {
    c.fillStyle = base
    c.fillRect(0, 0, w, h)
    c.fillStyle = ink
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = 'italic 800 ' + (small ? 108 : 144) + 'px Condensed'
    c.fillText(label, w / 2, 75, 565)
    c.save()
    c.transform(1, 0, -0.3, 1, 22, 0)
    for (const x of [8, w - 65]) for (let j = 0; j < 3; j++) c.fillRect(x + j * 24, 0, 13, h)
    c.restore()
  })
}

function border(arena) {
  const geo = new T.BufferGeometry(),
    pos = [],
    uv = [],
    indices = []
  const n = 256
  for (let i = 0; i <= n; i++) {
    const { x, z } = polar((i * circle) / n, radius)
    const h = ground(x, z)
    pos.push(x, h - 0.25, z, x, h + 1.18, z)
    uv.push((i * 32) / n, 0, (i * 32) / n, 1)
    const j = i * 2
    if (i < n) indices.push(j, j + 2, j + 1, j + 2, j + 3, j + 1)
  }
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const map = panelTexture('TAILWHIP', '#132340', '#fff3cf')
  map.wrapS = T.RepeatWrapping
  place(arena, geo, surface(0xffffff, 0.48, 0.1, { map, side: T.DoubleSide })).castShadow = false
  const pts = Array.from({ length: 128 }, (_, i) => {
    const { x, z } = polar((i * circle) / 128, radius)
    return V(x, ground(x, z) + 1.22, z)
  })
  place(arena, new T.TubeGeometry(new T.CatmullRomCurve3(pts, true), 256, 0.117, 6, true), bright(0xff5925))
}

function buildLandmarks(arena) {
  const main = new T.Group()
  const white = paint(0xfff9e0),
    dark = paint(0x142346),
    yellow = bright(0xffac0c),
    red = paint(0xf12f1b)
  const accents = [paint(0xff5535), paint(0x09abab), paint(0x8043db), paint(0x174edb)]
  const lights = [bright(0xffbe40), bright(0x65e2f6), bright(0xff659e), bright(0x38c9ff)]
  const rolls = [],
    islands = []
  // Four colour-coded capstans with luminous numbers and racing stripes.
  for (const [i, t] of towers.entries()) {
    const tower = new T.Group()
    const { x, z, r } = t,
      floor = ground(x, z),
      stripe = accents[i]
    const tube = (h, a, b, m) => rod(main, m, a, [x, floor + h, z], [x, floor + h + b, z], 40)
    tube(-1.5, r, 2.25, dark)
    tube(0.72, r - 0.04, 2.96, stripe)
    tube(3.6, r, 0.44, white)
    tube(4.03, r - 0.5, 0.48, dark)
    tube(4.51, r - 0.78, 0.18, lights[i])
    for (const y of [0.54, 1, 3.5])
      torus(main, y === 1 ? dark : lights[i], x, floor + y, z, r, 0.11, 0, Math.PI / 2)
    const banner = panelTexture('0' + (i + 1) + '   /   0' + (i + 1), '#101c38', '#fffae6')
    banner.wrapS = T.RepeatWrapping
    banner.repeat.x = 2
    const label = surface(0xffffff, 0.5, 0, { map: banner })
    place(main, new T.CylinderGeometry(r + 0.016, r + 0.016, 1.61, 56, 1, true), label, x, floor + 2.21, z)
    // Geometric wind vanes above the numbered bollards make cover legible from below.
    rod(main, white, 0.13, [x, floor + 4, z], [x, floor + 10.1, z], 9)
    sphere(main, yellow, x, floor + 10.24, z, 0.24, 0.24, 0.24, 9)
    const sail = new T.Group()
    for (const [j, color] of [stripe, white, stripe].entries()) {
      const d = j === 1 ? 0.42 : 1
      box(sail, color, 1.8, -j * 0.71, 0, 3.7, d, 0.096)
    }
    combine(sail)
    sail.position.set(x, floor + 9.15, z)
    rolls.push(sail)
    for (const m of [...main.children]) tower.add(m)
    combine(tower)
    tower.add(sail)
    arena.add(tower)
    islands.push(tower)
  }
  for (const p of pads) {
    // Low luminous runway studs sit alongside the jump arrows.
    for (let i = -2; i <= 2; i++)
      for (const dir of [-1, 1]) {
        const x = p.x - Math.sin(p.a) * i * 1.71 + Math.cos(p.a) * dir * 3.5
        const z = p.z + Math.cos(p.a) * i * 1.71 + Math.sin(p.a) * dir * 3.5
        sphere(main, i % 2 ? white : yellow, x, ground(x, z) + 0.05, z, 0.25, 0.09, 0.25, 8)
      }
  }
  // Directional boards frame the outer loop.
  const signMap = panelTexture('SUNSET KEY', '#f44326', '#fff8dd', true)
  const sign = surface(0xffffff, 0.36, 0.07, { map: signMap })
  for (let j = 0; j < 4; j++) {
    const a = (circle * j) / 4 + 0.29
    const p = polar(a, 60),
      h = ground(p.x, p.z)
    for (const dir of [-1, 1]) {
      const x = p.x + dir * Math.cos(a) * 9.3,
        z = p.z + dir * Math.sin(a) * 9.3
      rod(main, dark, 0.41, [x, -4, z], [x, h + 10.3, z], 9)
      rod(main, red, 0.45, [x, h + 1, z], [x, h + 11, z], 9)
    }
    box(main, white, p.x, h + 8, p.z, 20, 4.7, 0.52, 0.18, 0, -a, 0)
    const board = place(main, new T.PlaneGeometry(19.3, 4.16), sign, p.x, h + 8, p.z, 0, -a, 0)
    board.translateZ(0.29)
    for (const dy of [-2.34, 2.34]) {
      const rail = box(main, lights[j], p.x, h + 8 + dy, p.z, 20, 0.2, 0.26, 0, 0, -a, 0)
      rail.translateZ(0.27)
    }
  }
  // Merge the fixed set dressing once per material.
  combine(main)
  arena.add(main)
  return (time, camera, f) =>
    rolls.forEach((flag, i) => {
      const dx = camera.position.x - f.x,
        dz = camera.position.z - f.z
      const x = towers[i].x - f.x,
        z = towers[i].z - f.z
      const k = Math.min(1, (dx * x + dz * z) / (dx * dx + dz * dz || 1))
      islands[i].visible = k <= 0 || (x - dx * k) ** 2 + (z - dz * k) ** 2 > 4.5 ** 2
      flag.rotation.y = 0.36 + 0.18 * Math.sin(time * 1.8 + i)
      flag.rotation.z = 0.036 * Math.sin(time * 4.4 + i)
    })
}

function palm(group, x, y, z, size, phase, trunk, green, leaf) {
  const h = size,
    sx = x + Math.sin(phase) * 1.65,
    sz = z + Math.cos(phase) * 1.65
  rod(group, trunk, h * 0.04, [x, y, z], [sx, y + h, sz], 8, h * 0.024)
  for (let k = 0; k < 9; k++) {
    const a = (k * circle) / 9 + phase,
      len = (0.32 + 0.07 * Math.cos(k * 4.2)) * h
    const pos = [],
      uv = [],
      idx = []
    for (let f = 0; f <= 6; f++) {
      const t = f / 6,
        w = Math.sin(t * Math.PI) ** 0.62 * h * 0.071
      const rise = Math.sin(t * 3.2) * h * 0.12 + (k % 2 ? 0.025 : -0.116) * t * h
      for (let s = -1; s <= 1; s++) {
        pos.push(
          sx + Math.sin(a) * t * len + Math.cos(a) * w * s,
          y + h + rise - 0.39 * w * Math.abs(s),
          sz - Math.cos(a) * t * len + Math.sin(a) * w * s,
        )
        uv.push(t, (s + 1) * 0.5)
      }
      const i = f * 3
      if (f < 6) for (let v = i; v < i + 2; v++) idx.push(v, v + 3, v + 1, v + 3, v + 4, v + 1)
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    geo.setIndex(idx)
    geo.computeVertexNormals()
    place(group, geo, k % 3 ? green : leaf)
  }
}

function harbor(arena, light) {
  const group = new T.Group()
  const green = paint(0x027563),
    leaf = paint(0x38b446),
    trunk = paint(0x693b36)
  green.side = leaf.side = T.DoubleSide
  const cliff = paint(0x94648a),
    blue = paint(0x455e93),
    stone = paint(0xab8a9f)
  const white = paint(0xfff3d2),
    coral = paint(0xf24829),
    aqua = paint(0x17b5bc)
  const sand = paint(0xffcf8d),
    wave = paint(0x2ac0cb)
  const water = place(arena, new T.CircleGeometry(210, 80), wave, 0, -3, 0, -Math.PI / 2)
  water.castShadow = false
  const clouds = bright(0xffefde, 0.5)
  const glow = bright(0xffeb90, 1.7)
  const n = light ? 22 : 32
  for (let i = 0; i < n; i++) {
    const a = (circle * i) / n + 0.04 * Math.cos(6 * i)
    const p = polar(a, 63 + (i % 3) * 3.5)
    sphere(group, sand, p.x, -2, p.z, 13, 4, 13, 14)
    for (let h = 0; h < 4; h++) {
      const x = p.x + Math.cos(a) * (h * 3 - 4.5),
        z = p.z + Math.sin(a) * (h * 3 - 4.5)
      sphere(group, h % 2 ? leaf : green, x, 1.6, z, 3.5, 2 + 0.55 * (h % 3), 3.1, 8)
    }
    palm(group, p.x, 0.8, p.z, 11.5 + ((i * 1.729) % 9), i, trunk, green, leaf)
    const back = polar(a, 125 + ((i * 19.51) % 35))
    const ht = 11 + ((i * 13.48) % 26)
    if (i % 4 !== 1) {
      sphere(group, i % 2 ? cliff : blue, back.x, -6, back.z, 23, ht, 21, 17)
      sphere(group, stone, back.x + 6, -6, back.z - 8, 20, ht * 1.17, 19, 16)
    }
    if (i % 3 === 0) {
      const q = polar(a, 170)
      for (let k = -2; k < 3; k++) {
        const y = 32 + Math.cos(1.33 * k) * 4 + 12 * (i % 2)
        sphere(group, clouds, q.x + 10 * k * Math.cos(a), y, q.z + 10 * k * Math.sin(a), 14, 6, 14, 9)
      }
    }
    // Terraced waterfront beyond the bank.
    if (i % 7 === 0 || i % 7 === 3) {
      const t = polar(a, 93)
      for (let k = -2; k <= 2; k++) {
        const h = 11 + Math.abs(9.6 * Math.sin(1.5 * k + 3.32 * i))
        const x = t.x + Math.cos(a) * 7.7 * k,
          z = t.z + Math.sin(a) * 7.7 * k
        box(group, k % 2 ? white : aqua, x, h / 2 - 3, z, 7.6, h, 8, 0, 0, -a)
        for (let y = 5; y < h - 3; y += 3.4) {
          box(group, blue, x, y, z, 7.7, 1.57, 8.07, 0, 0, -a)
          box(group, white, x, y - 0.96, z, 7.95, 0.55, 8.9, 0, 0, -a)
          for (let m = -3; m < 4; m += 2) {
            const x1 = x + Math.cos(a) * m - Math.sin(a) * 4.12,
              z1 = z + Math.sin(a) * m + Math.cos(a) * 4.12
            box(group, white, x1, y, z1, 0.24, 1.71, 0.28, 0, 0, -a)
            if ((Math.round(y) + k + m) % 4 === 0)
              box(
                group,
                glow,
                x1 + 0.87 * Math.cos(a),
                y,
                z1 + 0.87 * Math.sin(a),
                1.43,
                1.34,
                0.08,
                0,
                0,
                -a,
              )
          }
        }
      }
    }
  }
  // A striped harbour light is the north landmark.
  const beacon = polar(0, 82)
  for (let j = 0; j < 6; j++)
    rod(
      group,
      j % 2 ? white : coral,
      7 - j * 0.6,
      [0, j * 5 - 4, beacon.z],
      [0, j * 5 + 1, beacon.z],
      24,
      6.4 - j * 0.6,
    )
  rod(group, blue, 5.1, [0, 26, beacon.z], [0, 27, beacon.z], 24)
  rod(group, glow, 3.59, [0, 27, beacon.z], [0, 30.75, beacon.z], 20)
  rod(group, coral, 4.7, [0, 30.75, beacon.z], [0, 34, beacon.z], 24, 0.2)
  for (let j = 0; j < 10; j++) {
    const p = polar((j * circle) / 10, 3.57)
    rod(group, blue, 0.16, [p.x, 26, p.z + beacon.z], [p.x, 31, p.z + beacon.z], 6)
  }
  combine(group)
  for (const m of group.children) m.castShadow = m.receiveShadow = false
  arena.add(group)
}

export function sunsetKey(arena, track, light) {
  const sky = backdrop(arena)
  terrain(arena, track, light)
  border(arena)
  harbor(arena, light)
  const flags = buildLandmarks(arena)
  return (camera, time, f) => {
    sky.position.copy(camera.position)
    flags(time, camera, f)
  }
}
