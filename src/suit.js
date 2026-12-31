import * as T from 'three'
import { V, pi, place, sphere, combine, rod } from './parts.js'

// Cross sections run from the hem up. Each row gives height, half width,
// front and back in millimetres. The optional material starts a new band.
// Share the normal across colour changes so piping follows the tailoring.
function sew(group, material, n, rows, panel, shape) {
  const positions = [],
    faces = [],
    panels = new Map()
  const point = V(),
    bottom = rows[0][4] || material
  function face(m, a, b, c) {
    if (!panels.has(m)) panels.set(m, [])
    panels.get(m).push(a, b, c)
    faces.push(a, b, c)
  }
  for (let i = 0; i < rows.length; i++) {
    const [y, width, front, back = -front, band] = rows[i]
    if (band) material = band
    for (let j = 0; j < n; j++) {
      const t = (2 * pi * j) / n
      const x = Math.sin(t),
        f = Math.cos(t)
      point.set(width * x, y, (back + front - f * (back - front)) / 2)
      if (shape) shape(point, x, f, i, width, front, back)
      positions.push(point.x / 1000, point.y / 1000, point.z / 1000)
      if (i === rows.length - 1) continue
      const a = i * n + j,
        b = i * n + ((j + 1) % n)
      const m = (panel && panel(Math.min(j, n - 1 - j), i)) || material
      face(m, a, a + n, b)
      face(m, b, a + n, b + n)
    }
  }
  const last = (rows.length - 1) * n
  for (let i = 2; i < n; i++) {
    face(bottom, 0, i - 1, i)
    face(material, last, last + i, last + i - 1)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setIndex(faces)
  geo.computeVertexNormals()
  geo.setAttribute('uv', new T.BufferAttribute(new Float32Array((2 * positions.length) / 3), 2))
  for (const [m, indices] of panels) {
    const piece = new T.BufferGeometry()
    for (const [name, data] of Object.entries(geo.attributes)) piece.setAttribute(name, data)
    place(group, piece.setIndex(indices), m)
  }
}

// One pattern per detail level. Assign each driver's own dyed cloth to
// the shared geometry, including when a garage preview changes outfit.
const patterns = new Map()
function cut(name, colors, make) {
  if (!patterns.has(name)) {
    const g = new T.Group()
    make(g)
    patterns.set(
      name,
      combine(g).children.map((p) => [p.geometry, colors.indexOf(p.material)]),
    )
  }
  const g = new T.Group()
  for (const [geo, index] of patterns.get(name)) place(g, geo, colors[index])
  return g
}

export function racingJacket(fabric, trim, piping, low) {
  const jacket = cut('jacket' + low, [fabric, trim, piping], (g) => {
    const n = low ? 16 : 32
    sew(
      g,
      fabric,
      n,
      [
        [7, 158, -126, 131],
        [43, 224, -154, 169],
        [58, 242, -169, 191, trim],
        [68, 253, -175, 197],
        [105, 255, -183, 204],
        [113, 251, -182, 202, fabric],
        [149, 261, -191, 219],
        [205, 275, -204, 235],
        [293, 290, -213, 248],
        [364, 299, -209, 244],
        [415, 295, -194, 228],
        [464, 276, -165, 212],
        [507, 219, -135, 182],
        [537, 132, -84, 120],
        [542, 5, 11, 21],
      ],
      (j, i) => {
        if (i < 5) return null
        if (low) return j === 3 ? trim : null
        if (j === 4) return piping
        return j === 5 || j === 6 ? trim : null
      },
      (p, x, f, i, width, front, back) => {
        // Sweep the side panels inwards from the shoulder to the waist.
        const bend = Math.max(0, 1 - Math.abs(p.y - 117) / 328) * 0.32
        const t = Math.atan2(x, f) - x * (1 + f) * bend
        p.x = Math.sin(t) * width
        p.z = (back + front - Math.cos(t) * (back - front)) / 2
      },
    )
    if (!low) {
      const zip = [
        [111, -183],
        [149, -192],
        [205, -205],
        [293, -214],
        [364, -210],
        [415, -195],
        [464, -166],
        [497, -145],
      ]
      for (let i = 1; i < zip.length; i++) {
        const [y, z] = zip[i - 1],
          [b, c] = zip[i]
        rod(g, trim, 0.0085, [0, y / 1000, z / 1000], [0, b / 1000, c / 1000], 6)
      }
      sphere(g, piping, 0, 0.396, -0.208, 0.016, 0.032, 0.011, 8)
      sphere(g, piping, 0, 0.083, -0.181, 0.049, 0.023, 0.009, 10)
    }
  })
  jacket.position.set(0, 0.4, 0.02)
  return jacket
}

export function sleeves(side, fabric, gloves, knuckles, low) {
  const upper = cut('sleeve' + low, [fabric], (g) => {
    sew(g, fabric, low ? 8 : 14, [
      [-128, 4, -4],
      [-116, 51, -49],
      [-82, 92, -96],
      [-35, 118, -119],
      [8, 124, -128],
      [69, 121, -121],
      [167, 108, -111],
      [222, 104, -105],
      [267, 97, -96],
      [310, 69, -68],
      [334, 3, -3],
    ])
  })
  const lower = cut('glove' + low + side, [gloves, knuckles], (g) => {
    sew(g, gloves, low ? 8 : 14, [
      [-56, 3, -3],
      [-30, 74, -75],
      [7, 101, -102],
      [37, 104, -105, 105, knuckles],
      [56, 104, -105, 105, gloves],
      [115, 96, -97],
      [132, 87, -87, 87, knuckles],
      [167, 78, -78],
      [205, 84, -90],
      [249, 99, -101],
      [283, 98, -100],
      [316, 86, -87],
      [344, 53, -55],
      [353, 2, -2],
    ])
    sphere(g, knuckles, -side * 0.069, 0.255, 0.054, 0.046, 0.07, 0.044, low ? 6 : 10).rotation.z =
      side * 0.26
  })
  return { upper, lower }
}

// A pair of half-waist panels meets in one shared saddle. Move the
// cloth directly on the three podium figures. No skinned meshes or
// changing vertex buffers are needed on the racing grid.
const rings = [
  // ankle to hip, width and depth
  [0, 0.07, 0.067],
  [0.16, 0.077, 0.078],
  [0.31, 0.084, 0.086],
  [0.43, 0.09, 0.092],
  [0.55, 0.097, 0.101],
  [0.66, 0.104, 0.11],
  [0.77, 0.113, 0.121],
  [0.87, 0.12, 0.127],
]
const waist = [
  // Blend from the hips to the inside of the moving jacket hem.
  [0, 0.246, 0.149],
  [0.35, 0.247, 0.156],
  [0.68, 0.245, 0.165],
  [0.87, 0.234, 0.164],
  [1, 0.204, 0.139],
]
const n = 24
const arc = Array.from({ length: n }, (_, j) => [Math.sin((2 * pi * j) / n), -Math.cos((2 * pi * j) / n)])
const legSize = n * rings.length
const stride = legSize + (n / 2 + 1) * waist.length
const inseam = 2 * stride

function trousers(fabric, trim) {
  const geometry = new T.BufferGeometry()
  const field = new T.BufferAttribute(new Float32Array(3 * (inseam + n / 2 - 1)), 3)
  geometry.setAttribute('position', field.setUsage(T.DynamicDrawUsage))
  geometry.setAttribute(
    'normal',
    new T.BufferAttribute(new Float32Array(field.array.length), 3).setUsage(T.DynamicDrawUsage),
  )
  const cloth = [],
    seams = []
  for (let side = 0; side < 2; side++) {
    const base = side * stride
    function point(i, j) {
      if (i < rings.length) return base + i * n + (j % n)
      // Both legs share the inside curve and the central front and back.
      if (j > n / 2 && j < n) return inseam + j - n / 2 - 1
      const k = j % n
      return (k === 0 || k === n / 2 ? 0 : base) + legSize + (i - rings.length) * (n / 2 + 1) + k
    }
    for (let i = 0; i < rings.length + waist.length - 1; i++) {
      for (let j = 0; j < (i < rings.length ? n : n / 2); j++) {
        const a = point(i, j),
          b = point(i, j + 1),
          c = point(i + 1, j),
          d = point(i + 1, j + 1)
        const tris = j === 5 || j === 6 ? seams : cloth
        if (side) tris.push(a, c, b, b, c, d)
        else tris.push(a, b, c, b, d, c)
      }
    }
  }
  geometry.setIndex(cloth.concat(seams))
  geometry.addGroup(0, cloth.length, 0)
  geometry.addGroup(cloth.length, seams.length, 1)
  // A constant conservative bound covers all knee and boot positions.
  geometry.boundingSphere = new T.Sphere(V(0, 0.32, 0), 0.69)
  const pants = new T.Mesh(geometry, [fabric, trim])
  pants.castShadow = pants.receiveShadow = true
  return pants
}

function fitLeg(field, leg, width, shift, i, jacket) {
  const { side, hip, knee, boot } = leg
  const a = boot.position
  const base = i * stride
  for (let k = 0; k < rings.length; k++) {
    const [u, w, d] = rings[k]
    // Quadratic curve through the ankle, knee and hip. Directly sampling
    // it keeps the outside stripe continuous as the driver crouches.
    const bend = 4 * u * (1 - u)
    const x = a.x * (1 - u) + hip.x * u + (knee.x - (a.x + hip.x) * 0.5) * bend
    const y = a.y * (1 - u) + hip.y * u
    const z = a.z * (1 - u) + hip.z * u + (knee.z - (a.z + hip.z) * 0.5) * bend
    const blend = k === rings.length - 1 ? 0.63 : k === rings.length - 2 ? 0.24 : 0
    for (let j = 0; j < n; j++) {
      const [r, q] = arc[j]
      const outside = j <= n / 2
      const spread = outside ? 0.246 * r : 0
      const px = x + side * r * w * width,
        py = y,
        pz = z + q * d
      const cx = shift + side * width * spread,
        cy = hip.y + (outside ? 0 : 0.064 * r),
        cz = hip.z + q * 0.149
      field.setXYZ(base + k * n + j, px + (cx - px) * blend, py + (cy - py) * blend, pz + (cz - pz) * blend)
    }
  }
  for (let k = 0; k < waist.length; k++) {
    const [u, w, d] = waist[k]
    const mid = shift * (1 - u)
    const fit = width + (jacket.scale.x - width) * u
    const depth = hip.z + (0.031 - hip.z) * u
    for (let j = 0; j <= n / 2; j++) {
      const [r, q] = arc[j]
      const x = mid + side * r * w * fit
      const hem = jacket.position.y + 0.087 * jacket.scale.y + x * jacket.rotation.z
      field.setXYZ(base + legSize + k * (n / 2 + 1) + j, x, hip.y + (hem - hip.y) * u, depth + q * d)
    }
  }
  if (!i)
    for (let j = n / 2 + 1; j < n; j++) {
      const [r, q] = arc[j]
      field.setXYZ(inseam + j - n / 2 - 1, shift, hip.y + 0.064 * r, hip.z + q * 0.149)
    }
}

export function racingLegs(fabric, trim, rubber, piping) {
  const pants = trousers(fabric, trim)
  const legs = [-1, 1].map((side) => {
    const boot = cut('boot', [fabric, trim, rubber, piping], (g) => {
      // A rolled toe, narrower heel and scooped instep. Keep the entire
      // shoe on one last so the outsole can never slide out from the upper.
      sew(
        g,
        rubber,
        24,
        [
          [-128, 94, -175, 86],
          [-126, 112, -217, 104],
          [-119, 121, -233, 111],
          [-108, 126, -239, 113, piping],
          [-90, 127, -241, 113],
          [-82, 124, -236, 110, fabric],
          [-59, 124, -232, 109],
          [-32, 120, -222, 107],
          [-8, 113, -201, 105],
          [9, 104, -163, 102],
          [25, 100, -130, 100],
          [47, 103, -110, 104, rubber],
          [59, 106, -109, 105],
          [71, 100, -100, 100],
          [75, 81, -83, 83],
        ],
        (j, i) => {
          if (i < 5 || i >= 11) return null
          if (j > 8 || (j < 3 && i > 7)) return trim
          if (j >= 3 && j <= 8 && i === 7) return piping
          return null
        },
        (p, x, f, i) => {
          p.x *= 1 + 0.09 * f
          if (i <= 5) p.y += Math.max(0, f) ** 6 * [0, 4, 8, 10, 9, 7][i]
          if (i >= 6 && i <= 9) p.y -= (i === 6 || i === 9 ? 9 : 19) * f
          if (i >= 10) p.y -= (p.y - 25) * 0.23
        },
      )
      for (const [y, z] of [
        [-0.001, -0.159],
        [0.022, -0.131],
      ]) {
        sphere(g, piping, 0, y, z, 0.068, 0.011, 0.013, 12)
      }
    })
    return { side, boot, knee: V(), hip: V() }
  })
  return { pants, legs, boots: legs.map((leg) => leg.boot) }
}

const up = V(0, 1, 0),
  floor = V(),
  level = new T.Quaternion(),
  tilt = new T.Euler()
// Half stance, toe-out and signed leading foot offset for each driver.
const stances = [
  [0.177, 0.31, 0.045],
  [0.21, 0.25, -0.024],
  [0.172, 0.39, 0.034],
  [0.19, 0.22, 0.065],
  [0.212, 0.4, -0.017],
  [0.168, 0.27, -0.043],
  [0.163, 0.34, 0.04],
  [0.194, 0.13, 0],
  [0.184, 0.25, -0.064],
  [0.207, 0.33, 0.047],
  [0.17,0.36,0.051],
  [0.212,0.23,-0.033], [.219,.25,.051], [.191,.21,.03], [.169,.34,-.026], [.225,.2,-.032], [.19,.17,.059],
]
export function poseLegs(figure, id, lift, squat, time) {
  const { legs, pants, jacket } = figure.userData
  const { rotation, scale } = figure
  // Undo the body's pitch and bank. Use the local floor normal to keep
  // the soles flat even during a non-uniform squash on landing.
  tilt.set(-rotation.x, 0, -rotation.z, 'ZXY')
  floor.copy(up).applyEuler(tilt).multiply(scale)
  const bootHeight = 1 / floor.length()
  level.setFromUnitVectors(up, floor.normalize())
  const width = 0.43 + 0.57 * jacket.scale.x
  const [spread, splay, step] = stances[id]
  const weight = 0.012 * Math.sin(time * 3.19 + id * 2) - step * 0.19
  const jump = Math.min(1, lift / (id === 4 ? 0.418 : 0.31))
  const sink = (jacket.position.y - 0.4) * 0.5 - 0.021 * squat
  const geo = pants.geometry
  const field = geo.attributes.position
  for (let i = 0; i < legs.length; i++) {
    const leg = legs[i],
      { side, boot, knee, hip } = leg
    const lead = step < 0 ? -side : side
    const kick = jump * (lead > 0 ? 1 : 0.4)
    const wide = (id === 4 ? 0.115 : 0.048) * jump
    const x = side * (spread * width + wide)
    const ankle = boot.position
    // Apply the inverse without changing the heading of the stage.
    ankle
      .set(x, 0.128 + 0.066 * kick, -0.004 - side * step - 0.09 * lead * jump)
      .applyEuler(tilt)
      .divide(scale)
    boot.rotation.set(
      (lead > 0 ? 0.33 : -0.56) * jump,
      -side * (splay + lead * 0.062 + 0.16 * jump),
      side * jump * 0.25,
      'YXZ',
    )
    boot.quaternion.premultiply(level)
    boot.scale.set(width / scale.x, bootHeight, 1 / scale.z)
    hip.set(side * 0.124 * width + weight, 0.407 + sink, 0.026 - 0.01 * jump)
    knee.lerpVectors(ankle, hip, 0.5)
    knee.x += side * (0.009 + 0.018 * squat + 0.031 * jump)
    knee.z -= 0.03 + 0.014 * lead + 0.045 * squat + 0.061 * kick
    fitLeg(field, leg, width, weight, i, jacket)
  }
  field.needsUpdate = true
  geo.computeVertexNormals()
}
