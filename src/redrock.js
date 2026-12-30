import * as T from 'three'
import { L, road, branchWidth } from './courses.js'
import { canvas, surface } from './parts.js'

const { sin, cos, PI } = Math
const sides = [-1, 1]
const tau = 2 * PI
const white = new T.Color(0xffffff)
const clay = new T.Color(0xd95230)
const sandstone = new T.Color(0xff9850)
const cap = new T.Color(0xffc379)

// One tile of eroded seams in the sandstone. Both sides of each arch
// share the same bedding planes. Generated only when entering Redrock.
function strata(random) {
  const tex = canvas(512, 256, (ctx, w, h) => {
    const data = ctx.createImageData(w, h)
    for (let i = 0; i < w; i++) {
      const u = (tau * i) / w
      const wave = 3.5 * sin(u) + 1.3 * sin(3 * u + 1) + 0.64 * sin(6 * u - 0.8)
      const streak = 3 * cos(u * 13) + 1.8 * sin(u * 35) + 1.2 * cos(u * 58)
      for (let j = 0; j < h; j++) {
        const idx = (j * w + i) * 4
        const t = (tau * (j + wave + 1.25 * sin(u * 2 + (tau * j) / h))) / h
        const strata = 8 * sin(2 * t) + 6 * cos(5 * t + 0.44) + 3 * sin(16 * t) + 2 * cos(31 * t + sin(u))
        const line = Math.max(0, cos(7 * t + sin(3 * t))) ** 13
        const n = strata - line * 19 + (random() - 0.5) * 17 + streak
        data.data[idx] = 236 + n * 0.58
        data.data[idx + 1] = 226 + n
        data.data[idx + 2] = 220 + n * 1.23
        data.data[idx + 3] = 255
      }
    }
    ctx.putImageData(data, 0, 0)
  })
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  return tex
}

// A ring of vertices swept along a spine. Sharing vertices rounds the edges
// in the lighting; tightly spaced rings keep a crisp overhang on the skyline.
function sculpture() {
  const xyz = [],
    rgb = [],
    uv = [],
    faces = []
  function sweep(rows, n, sample) {
    const start = xyz.length / 3
    for (let j = 0; j < rows; j++)
      for (let k = 0; k < n; k++) {
        const a = start + j * n + k,
          b = start + j * n + ((k + 1) % n)
        const [x, y, z, ink, shade = 1] = sample(j, (k * tau) / n)
        xyz.push(x, y, z)
        rgb.push(ink.r * shade, ink.g * shade, ink.b * shade)
        uv.push(0.38 * x + 0.23 * z, y * 0.93 + 0.065 * z)
        if (j) faces.push(a - n, a, b - n, b - n, a, b)
      }
  }
  function mesh(range) {
    const geo = new T.BufferGeometry()
    for (const [key, list, size] of [
      ['position', xyz, 3],
      ['color', rgb, 3],
      ['uv', uv, 2],
    ])
      geo.setAttribute(key, new T.Float32BufferAttribute(list, size))
    geo.setIndex(faces)
    geo.computeVertexNormals()
    geo.userData.range = range
    return geo
  }
  return { sweep, mesh }
}

function outcrop(seed, compact, distant = false) {
  const g = sculpture()
  // Base, talus, inset shelf, fluted face, rounded crown.
  const rings = [
    [-0.48, 0.65, 0.58],
    [-0.01, 0.57, 0.7],
    [0.12, 0.535, 1],
    [0.23, 0.442, 1.05],
    [0.256, 0.43, 1.12],
    [0.287, 0.376, 0.7],
    [0.33, 0.36, 0.74],
    [0.366, 0.38, 1.05],
    [0.395, 0.375, 1.1],
    [0.51, 0.332, 0.97],
    [0.66, 0.301, 0.83],
    [0.712, 0.282, 0.77],
    [0.758, 0.294, 1],
    [0.86, 0.269, 0.96],
    [0.892, 0.252, 0.71],
    [0.911, 0.259, 0.69],
    [0.947, 0.29, 0.97],
    [0.981, 0.275, 1.1],
    [1, 0.228, 1.1],
    [1.007, 0.122, 1.06],
    [1.014, 0, 1.1],
  ]
  const levels = distant
    ? [0, 1, 3, 6, 9, 11, 14, 16, 18, 20]
    : compact
      ? [0, 1, 3, 5, 7, 9, 11, 12, 14, 16, 18, 20]
      : [0, 1, 2, 3, 5, 6, 7, 9, 11, 12, 14, 16, 17, 18, 20]
  const rows = levels.map((i) => rings[i])
  g.sweep(rows.length, distant ? 10 : compact ? 12 : 15, (i, a) => {
    const [h, r, shade] = rows[i]
    const tilt = 0.024 * sin(2 * a + seed) + 0.042 * cos(a + seed) + 0.01 * cos(a * 5 + h * 4)
    const flutes = sin(3 * a + seed * 1.4) + 0.62 * sin(5 * a + seed) + 0.31 * cos(7 * a + seed * 0.4)
    const radius = r * (1 + 0.125 * flutes + 0.064 * sin(4 * a + 5 * h + seed))
    const y = h + r * tilt * 2
    const x = cos(a) * radius + 0.065 * sin(h * 4 + seed)
    const z = sin(a) * radius + 0.04 * cos(h * 6 + seed)
    const color = clay.clone().lerp(sandstone, 0.18 + 0.53 * h + 0.1 * sin(19 * y + seed))
    if (h > 0.93) color.lerp(cap, (h - 0.93) * 9)
    return [x, y, z, color, shade * (0.95 + 0.11 * flutes)]
  })
  return g.mesh(distant ? 292 : 232)
}

function bridge(compact) {
  const g = sculpture()
  const n = compact ? 20 : 26
  g.sweep(n + 7, compact ? 10 : 14, (j, a) => {
    const t = (j - 3) / n,
      angle = PI * T.MathUtils.clamp(t, 0, 1)
    const foot = Math.max(-t, t - 1, 0) * n
    const dx = cos(angle),
      dy = sin(angle)
    const shoulder = 0.76 + 0.18 * cos(3 * angle + 0.2) + 0.08 * sin(9 * angle)
    const width = 5.3 + foot * 0.69 + shoulder - dy * 2.82
    const ridge =
      0.96 + 0.066 * sin(3 * a + 3 * angle) + 0.08 * cos(5 * a + 2 * angle) + 0.048 * cos(7 * a - angle)
    const radius = width * ridge * cos(a)
    const x = dx * (16.8 + radius) + 0.7 * sin(2 * angle)
    const y =
      3.4 + dy * (11.5 + radius) - foot * 3.6 + 0.75 * sin(3 * angle + 0.2) + 0.37 * cos(5 * a + 2 * angle)
    const z = sin(a) * ridge * (6.6 + shoulder * 2.4 + foot - 0.8 * dy) + 1.6 * cos(3 * angle)
    const sun = 0.5 + 0.5 * cos(a)
    const ink = clay
      .clone()
      .lerp(sandstone, 0.3 + 0.2 * sin(y * 0.84) + 0.25 * dy)
      .lerp(cap, sun * dy * 0.54)
    return [x, y, z, ink, (0.68 + 0.35 * sun) * (0.85 + 0.15 * sin(3 * a + 0.3))]
  })
  return g.mesh(300)
}

function boulder() {
  const g = sculpture()
  g.sweep(5, 7, (i, a) => {
    const h = [-0.36, -0.1, 0.14, 0.36, 0.42][i]
    const r = [0.33, 0.54, 0.49, 0.35, 0][i] * (1 + 0.13 * sin(3 * a) + 0.07 * cos(5 * a + i * 0.8))
    return [r * cos(a), h + r * 0.2 * sin(a), r * sin(a), clay.clone().lerp(cap, h + 0.5), 0.82 + 0.42 * h]
  })
  return g.mesh(91)
}

// A cactus is a single instance. The elbows are curved sweeps, with ribs,
// rounded growing tips and a small cluster of scarlet blossoms.
function cactus(compact) {
  const g = sculpture()
  const dark = new T.Color(0x137660),
    mint = new T.Color(0xb2df67)
  function stem(spine) {
    g.sweep(spine.length, compact ? 8 : 10, (i, a) => {
      const [x, y, r, slope = 0] = spine[i]
      const ridge = 0.5 + 0.5 * cos((compact ? 4 : 5) * a)
      const q = r * (0.95 + ridge * 0.095)
      return [
        x + cos(a) * cos(slope) * q,
        y - cos(a) * sin(slope) * q,
        sin(a) * q,
        dark.clone().lerp(mint, 0.12 + 0.29 * ridge + (0.2 * y) / 4),
        0.74 + 0.27 * ridge,
      ]
    })
  }
  stem([
    [0, -0.85, 0.33],
    [0, 0.9, 0.38],
    [0.03, 2.5, 0.375],
    [0.1, 4, 0.33],
    [0.1, 4.18, 0.28],
    [0.1, 4.29, 0.16],
    [0.1, 4.33, 0],
  ])
  for (const s of sides) {
    const h = s < 0 ? 1.22 : 2.07,
      top = h + (s < 0 ? 1.96 : 1.48)
    stem([
      [0, h, 0.22, s * 1.5],
      [s * 0.48, h, 0.225, s * 1.44],
      [s * 0.79, h + 0.08, 0.23, s * 1.06],
      [s * 0.96, h + 0.28, 0.235, s * 0.45],
      [s * 1.02, h + 0.55, 0.226],
      [s * 1.03, top - 0.18, 0.21],
      [s * 1.03, top - 0.05, 0.157],
      [s * 1.03, top, 0],
    ])
    for (let i = -1; i <= 1; i += 2)
      g.sweep(3, 4, (j, a) => {
        const r = j === 1 ? 0.097 : 0
        return [
          s * 1.03 + i * (0.052 + 0.042 * j) + r * cos(a),
          top - 0.06 + j * 0.13 - 0.02 * i * i,
          r * sin(a) + 0.041 * i * i,
          new T.Color(j === 2 ? 0xffc73f : 0xff3650),
        ]
      })
  }
  return g.mesh(121)
}

function desertPlants(compact) {
  const g = sculpture()
  const shade = new T.Color(0x124956),
    sage = new T.Color(0x5aa979),
    sun = new T.Color(0xe6db5e)
  const n = compact ? 7 : 9
  for (let i = 0; i < n; i++) {
    const theta = i * 2.4,
      h = 0.55 + 0.86 * (i / n) + 0.16 * sin(i * 3.6)
    const s = sin(theta),
      c = cos(theta),
      reach = 1.44 - i / n
    g.sweep(4, 3, (j, a) => {
      const r = [0.05, 0.19, 0.12, 0][j],
        f = j / 3
      const out = 0.095 + f * reach
      return [
        c * (out + r * cos(a) * 0.3) - r * s * sin(a),
        -0.19 + f * h + sin(f * PI) * 0.24,
        s * (out + r * cos(a) * 0.3) + r * c * sin(a),
        [shade, shade, sage, sun][j],
        0.8 + 0.22 * cos(a),
      ]
    })
  }
  return g.mesh(80)
}

export function desertFloor() {
  const floor = surface(0xe7a25e, 0.98, 0, { side: T.DoubleSide, envMapIntensity: 0.43 })
  floor.userData.sandstone = true
  floor.map = canvas(256, 256, (ctx, w, h) => {
    const image = ctx.createImageData(w, h)
    for (let x = 0; x < w; x++)
      for (let y = 0; y < h; y++) {
        const i = 4 * (y * w + x),
          u = (tau * x) / w,
          v = (tau * y) / h
        const grain = sin((x + 71) * 126.892 + y * 33.986) * 22
        const color = 230 + grain + 9 * sin(4 * u + sin(3 * v)) + 5 * sin(v * 16 + sin(2 * u) * 2)
        image.data[i] = image.data[i + 1] = image.data[i + 2] = color
        image.data[i + 3] = 255
      }
    ctx.putImageData(image, 0, 0)
  })
  floor.map.wrapS = floor.map.wrapT = T.RepeatWrapping
  return floor
}

export function canyon({ instance, along, anchor, compact, random, clear }) {
  const sand = surface(0xffffff, 0.98, 0, { map: strata(random), vertexColors: true, envMapIntensity: 0.36 })
  sand.userData.sandstone = true
  sand.userData.range = 305
  const plants = surface(0xffffff, 0.89, 0, { vertexColors: true, envMapIntensity: 0.55 })
  plants.userData.sandstone = true
  plants.userData.range = 156
  const formations = [outcrop(0.84, compact), outcrop(3.5, compact)]
  const skyline = outcrop(4.18, compact, true)
  const arch = bridge(compact),
    stone = boulder(),
    saguaro = cactus(compact),
    agave = desertPlants(compact)
  const tint = () => (random() > 0.48 ? 0xfff3e4 : 0xffdbbe)

  // A broken skyline above the western flats, a narrower middle passage,
  // then a high open lookout on the long climb around the outer edge.
  along(36, 77, 34, (put, d, s) => {
    if (s === -1 && d > 800 && d < 1060 && random() > 0.12) return
    const h = 25 + random() * 35,
      w = 38 + random() * 30
    put(tint(), 0, -4, 0, w, h, w * (0.64 + 0.36 * random()), skyline, 0, 0, random() * tau, sand)
  })
  along(21, 38, 19, (put, d, s) => {
    const fold = sin(d * 0.017 + s * 1.8) + 0.66 * sin(0.042 * d + s)
    if (fold < -0.34 || (s === -1 && d > 780 && d < 1050)) return
    const h = 10 + random() * 14 + Math.max(0, fold) * 15
    const w = 17 + random() * 15
    put(tint(), 0, -1, 0, w, h, w * 0.94, skyline, 0, 0, random() * tau, sand)
  })
  const arches = [
    [78, 1, 1.03, 1.1],
    [494, 1.07, 0.94, 1.15],
    [697, 0.97, 1.23, 0.85],
    [747, 1.11, 0.89, 1.38],
    [1390, 1.08, 1.13, 0.89],
  ]
  for (const [d, w, h, depth] of arches) {
    const put = anchor(road(d))
    put(white, 0, 0, 0, w, h, depth, arch, 0, 0, 0, sand)
    for (const s of sides) {
      put(tint(), s * 23, 0, -4, 16, h * (16 + random() * 12), 17, formations[+(s > 0)], 0, 0, d, sand)
      put(tint(), s * 16, 0, 6, 12, h * 6, 12, stone, 0, 0, 0.2 * d, sand)
    }
  }
  along(13, 20, 8, (put, d, s) => {
    const gully = cos(0.024 * d + s * 2) + sin(0.04 * d)
    if (gully > 0.4) {
      const w = 8 + random() * 6,
        h = 3 + gully * 4 + random() * 3
      put(tint(), 0, 0, 0, w, h, w * 0.87, formations[0], 0, 0, d, sand)
    } else if (gully > -0.8) put(tint(), 0, 0, 0, 9, 3.7, 6, stone, 0.14, 0, d, sand)
  })
  along(10, 13.6, 3.6, (put, d, s) => {
    const bush = sin(0.046 * d + 2 * s) > 0.27
    if (random() < (bush ? 0.65 : 0.23)) {
      const scale = 0.56 + random() * 0.67
      put(white, 0, -0.08, 0, scale, scale, scale, saguaro, s * 0.053, 0.01, random() * 1.85, plants)
      if (bush) put(0xeaffae, s * 1.77, -0.09, 1.22, 0.57, 0.62, 0.57, saguaro, 0.18, 0, d, plants)
    }
    for (let j = 0; j < (bush ? 2 : 1); j++) {
      const r = 0.7 + random() * 2.9
      put(
        tint(),
        random() * 2 - 0.5,
        -0.09,
        random() * 6 - 3,
        r,
        r * 0.82,
        r * 0.84,
        stone,
        0.13 * s,
        0,
        d + j,
        sand,
      )
    }
  })
  for (const s of sides)
    for (let d = 9; d < L - 8; d += 3.7) {
      const wave = sin(d * 0.081 + s) + 0.6 * cos(d * 0.16)
      if (wave < -0.33 || branchWidth(d, s) || branchWidth(d - 5, s) || branchWidth(d + 5, s)) continue
      const r = road(d, s * (10.2 + random() * 0.94))
      if (!clear(r.p, 1.75)) continue
      const k = 0.62 + random() * 0.72
      instance(plants, r.p.x, r.p.y - 0.05, r.p.z, 0, d, k, k, k, agave, 0.04 * s, 0xe8ffcb)
      const put = anchor(r)
      put(tint(), s * 0.32, 0, 1.51, 1.86, 0.86, 1.01, stone, 0, 0.11, 1.43 * d, sand)
    }
}
