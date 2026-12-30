import * as T from 'three'

const { sin, cos, PI } = Math
const tau = 2 * PI

// A ring of vertices swept along a spine. Sharing vertices rounds the edges
// in the lighting; tightly spaced rings keep a crisp overhang on the skyline.
export function sculpture() {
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
    geo.userData.relief = true
    return geo
  }
  return { sweep, mesh }
}

// Height, radius and albedo along the outside of each formation. Close pairs
// of rows carry a continuous ledge, snow line or bright lip around the rock.
const contours = {
  glacier: [
    [-0.32, 0.44, 0x153159],
    [0.04, 0.46, 0x236584],
    [0.18, 0.41, 0x2b6592],
    [0.34, 0.34, 0x264e7a],
    [0.53, 0.275, 0x527faf],
    [0.56, 0.27, 0xabebff],
    [0.72, 0.195, 0xc5edff],
    [0.89, 0.104, 0xf4fcff],
    [1, 0.005, 0xe1fcff],
  ],
  floe: [
    [-0.46, 0.39, 0x137ca2],
    [0.04, 0.47, 0x1f9eaf],
    [0.21, 0.425, 0x52bece],
    [0.69, 0.36, 0x7adaef],
    [0.78, 0.35, 0xd9ffff],
    [0.94, 0.27, 0xf1fdff],
    [1, 0.002, 0xeaffff],
  ],
  karst: [
    [-0.32, 0.47, 0x186458],
    [0.035, 0.46, 0x6d8976],
    [0.11, 0.42, 0xe6b681],
    [0.24, 0.38, 0xb27450],
    [0.36, 0.37, 0x417748],
    [0.43, 0.3, 0x779739],
    [0.46, 0.29, 0x704336],
    [0.72, 0.28, 0xc48158],
    [0.81, 0.255, 0xffce90],
    [0.835, 0.28, 0x11584b],
    [0.91, 0.26, 0x409738],
    [0.97, 0.15, 0x9bca46],
    [1, 0.004, 0xbad948],
  ],
  basalt: [
    [-0.31, 0.46, 0x321926],
    [0.06, 0.465, 0xd24116],
    [0.22, 0.42, 0x593040],
    [0.54, 0.356, 0x2a2539],
    [0.63, 0.32, 0x65404a],
    [0.9, 0.305, 0x64333a],
    [0.96, 0.233, 0x885047],
    [1, 0.003, 0x352432],
  ],
  sponge: [
    [-0.42, 0.32, 0x122752],
    [0.09, 0.46, 0x173765],
    [0.42, 0.335, 0x125689],
    [0.64, 0.41, 0x196b92],
    [0.83, 0.355, 0x146a83],
    [0.92, 0.306, 0x12adac],
    [1, 0.003, 0x63dfb2],
  ],
  island: [
    [-1, 0.003, 0x412947],
    [-0.79, 0.22, 0x844146],
    [-0.44, 0.36, 0xb47453],
    [-0.23, 0.415, 0xe9a365],
    [-0.146, 0.425, 0x78485b],
    [-0.128, 0.489, 0x35764a],
    [-0.035, 0.46, 0x84c135],
    [0.012, 0.34, 0xb9df57],
    [0.023, 0.003, 0x9ace42],
  ],
}

export function formation(kind, compact) {
  const shape = sculpture()
  const rows = contours[kind].map(([h, r, color]) => [h, r, new T.Color(color)])
  const peak = kind === 'glacier'
  const island = kind === 'island'
  const n = peak || kind === 'karst' ? (compact ? 14 : 21) : compact ? 7 : 10
  shape.sweep(rows.length, n, (j, a) => {
    const [h, r, color] = rows[j]
    // Run erosion down the slope. The snow follows the gullies, while
    // the broken rock beneath it projects forward to catch the side light.
    const ridge = 0.47 * sin(5 * a + h) + 0.35 * cos(9 * a - h) + 0.18 * sin(3 * a)
    const flutes = 1 + 0.27 * ridge - 0.15 * sin(a * 2 + 0.54) + 0.047 * sin(j * 4 + a * 3)
    const wave = sin(a * 3 - 0.28) + 0.57 * cos(a * 7 + 0.6)
    const warp = peak ? 0.17 * ridge + 0.036 * wave : 0.08 * wave + 0.06 * ridge
    const y =
      h +
      warp * (island ? Math.min(-h, 1 + h) : Math.min(1, 3 * (1 - h), 3 * Math.abs(h))) +
      (peak || island ? 0 : r * h * (kind === 'basalt' ? 0.49 : 0.23) * cos(a))
    const lean = peak ? 0.15 : island ? -0.06 : 0.082
    return [
      cos(a) * r * flutes + lean * h,
      y,
      sin(a) * r * flutes * 0.85,
      color,
      0.9 + 0.24 * ridge + 0.09 * sin(a * 7 + 3 * h),
    ]
  })
  const mesh = shape.mesh(peak || kind === 'karst' ? 280 : 165)
  mesh.name = kind
  return mesh
}

// Light the silhouette with baked gradients. All instances share one draw per
// shape and a low-cost diffuse material, including the smaller mobile meshes.
export function relief(shadow = false) {
  const mat = new T.MeshLambertMaterial({ vertexColors: true })
  mat.userData.noShadow = !shadow
  mat.userData.range = 165
  return mat
}

// A low skirt in shadow and scalloped, sunlit petals above. Reuse a
// compact version for the small, outlying tufts on the cherry trees.
export function canopy(compact, tuft = false) {
  const g = sculpture()
  const n = tuft ? 5 : compact ? 8 : 11
  const rings = tuft ? 3 : compact ? 5 : 6
  const shade = new T.Color(0xc56a9b)
  const cream = new T.Color(0xfffaf0)
  g.sweep(rings + 1, n, (j, a) => {
    const t = j / rings
    const b = PI * t
    const r =
      0.51 *
      Math.max(0.005, sin(b)) *
      (1 + 0.095 * cos(a * 4 + b) + 0.06 * sin(a * 3 - b * 3) + 0.072 * sin(a * 5 + 0.7))
    const y = -0.5 * cos(b) + r * (0.13 * cos(a * 3 + b) - 0.076 * sin(5 * a + b))
    const glow = 1.48 + 0.93 * t + 0.18 * sin(4 * a + t * 9)
    return [cos(a) * r, y, sin(a) * r, shade.clone().lerp(cream, t), glow]
  })
  return g.mesh(tuft ? 79 : 146)
}

export function coralFan(compact) {
  const g = sculpture()
  const colors = [0x94649d, 0xe39fcd, 0xffdfdd, 0xfffdef, 0xfffdef].map((c) => new T.Color(c))
  function limb(x0, y0, length, angle, width, depth) {
    const x = (t) => x0 + length * (sin(angle) * t + 0.08 * sin(PI * t + angle) * t)
    const y = (t) => y0 + length * cos(angle) * t
    const z = (t) => depth + length * sin(angle * 3.5) * 0.08 * t
    g.sweep(5, compact ? 4 : 5, (j, a) => {
      const t = [0, 0.42, 0.72, 0.959, 1][j]
      const r = width * [1, 0.74, 0.49, 0.36, 0.017][j]
      return [
        x(t) + cos(a) * r * cos(angle),
        y(t) - cos(a) * r * sin(angle),
        z(t) + sin(a) * r,
        colors[j],
        1.02 + 0.32 * sin(a) + 0.19 * j,
      ]
    })
    if (length > 0.41) {
      for (const s of [-1, 1]) {
        const t = s < 0 ? 0.42 : 0.72
        limb(x(t), y(t), length * (s < 0 ? 0.47 : 0.31), angle + s * 0.61, width * 0.53, z(t))
      }
    }
  }
  for (let i = -1; i <= 1; i++) limb(0.07 * i, 0, 0.85 - i * i * 0.18 + 0.05 * i, 0.68 * i, 0.074, 0)
  return g.mesh(125)
}
