import {
  sites,
  cutStart,
  cutEnd,
  lapOf,
  bridgeLength,
  bridgeWidth,
  bridgeX,
  lipHeight,
} from './sector-plan.js'
import { Vector3, CatmullRomCurve3 } from 'three'

const mod = (n, d) => ((n % d) + d) % d
const N = 2400
const paths = [
  [
    [0, 0, 0],
    [0, 0, -86],
    [25, 2, -139],
    [99, 6, -153],
    [149, 8, -215],
    [208, 6, -216],
    [237, 3, -152],
    [200, -1, -80],
    [218, -4, -15],
    [294, -4, 31],
    [305, -3, 95],
    [258, 1, 145],
    [178, 7, 145],
    [129, 9, 92],
    [84, 7, 85],
    [51, 4, 120],
    [3, 2, 104],
    [0, 0, 58],
  ],
  [
    [0, 0, 0],
    [0, 0, -75],
    [35, 2, -119],
    [117, 3, -123],
    [166, 0, -98],
    [167, 0, -36],
    [222, 0, -14],
    [273, 7, -41],
    [320, 8, -3],
    [320, 1, 108],
    [284, 0, 135],
    [230, 0, 121],
    [201, 0, 53],
    [141, 1, 38],
    [98, 1, 89],
    [68, 2, 159],
    [10, 0, 150],
    [0, 0, 76],
  ],
  [
    [0, 0, 0],
    [0, 0, -54],
    [-42, 1, -132],
    [-37, 3, -205],
    [21, 6, -241],
    [114, 3, -219],
    [140, 2, -151],
    [115, 4, -87],
    [150, 3, -36],
    [240, 1, -31],
    [274, 0, 34],
    [230, 0, 99],
    [152, 0, 91],
    [104, 1, 54],
    [69, 1, 75],
    [41, 0, 134],
    [-7, 0, 118],
    [0, 0, 51],
  ],
  [
    [0, 0, 0],
    [0, 0, -80],
    [-43, 6, -151],
    [-16, 9, -213],
    [52, 9, -207],
    [95, 5, -111],
    [142, 2, -102],
    [172, -3, -180],
    [231, -4, -183],
    [266, -7, -110],
    [205, -6, -36],
    [169, -3, 12],
    [197, 0, 70],
    [271, 7, 98],
    [261, 10, 168],
    [179, 10, 186],
    [115, 9, 135],
    [72, 5, 54],
    [34, 4, 93],
    [-7, 2, 85],
  ],
  [
    [0, 0, 0],
    [0, 0, -80],
    [41, 8, -149],
    [125, 15, -194],
    [214, 14, -172],
    [216, 7, -111],
    [126, -3, -71],
    [112, -10, -22],
    [190, -10, 12],
    [281, 1, 27],
    [314, 12, 96],
    [285, 13, 156],
    [198, 8, 170],
    [103, -3, 121],
    [43, 0, 151],
    [1, 0, 115],
    [0, 0, 54],
  ],
  [
    [0, 0, 0],
    [0, 0, -92],
    [58, 12, -176],
    [146, 15, -168],
    [179, 10, -104],
    [249, 6, -113],
    [302, 3, -61],
    [250, 2, 18],
    [267, 6, 97],
    [205, 17, 143],
    [124, 18, 126],
    [98, 10, 58],
    [120, 2, -4],
    [84, -2, -43],
    [56, -4, -2],
    [76, -3, 104],
    [16, 0, 126],
    [0, 0, 66],
  ],
  [
    [0, 0, 0],
    [0, 0, -80],
    [-30, 5, -137],
    [-106, 16, -154],
    [-137, 23, -104],
    [-105, 20, -40],
    [-151, 13, 3],
    [-213, 10, -27],
    [-237, 12, -123],
    [-312, 15, -136],
    [-357, 10, -72],
    [-328, 2, 13],
    [-251, -4, 74],
    [-221, 0, 156],
    [-154, 3, 157],
    [-106, 3, 106],
    [-46, 0, 126],
    [-2, 0, 103],
    [0, 0, 55],
  ],
  [
    [0, 0, 0],
    [0, 0, -77],
    [45, 0, -120],
    [200, 1, -120],
    [245, 7, -174],
    [314, 9, -165],
    [325, 5, -99],
    [292, 0, -41],
    [182, -3, -32],
    [152, -4, 11],
    [188, 0, 53],
    [308, 6, 60],
    [349, 10, 106],
    [319, 8, 163],
    [122, 1, 161],
    [67, 2, 112],
    [10, 0, 104],
    [0, 0, 65],
  ],
  [
    [0, 0, 0],
    [0, 0, -76],
    [29, -7, -130],
    [17, -14, -200],
    [-41, -17, -214],
    [-120, -12, -153],
    [-109, -7, -69],
    [-53, 3, -12],
    [-67, 7, 48],
    [-150, 8, 76],
    [-219, 0, 45],
    [-232, -8, -49],
    [-282, -11, -74],
    [-331, -7, -22],
    [-306, 3, 69],
    [-190, 12, 143],
    [-96, 3, 134],
    [-28, 0, 157],
    [10, 0, 118],
    [0, 0, 59],
  ],
  [
    [0, 0, 0],
    [0, 0, -81],
    [64, 6, -150],
    [180, 16, -186],
    [232, 20, -144],
    [196, 13, -84],
    [115, 1, -71],
    [90, -4, -8],
    [141, -7, 17],
    [237, -1, -17],
    [306, 8, 15],
    [326, 15, 104],
    [271, 8, 157],
    [218, 1, 120],
    [160, 0, 86],
    [116, 8, 128],
    [100, 11, 196],
    [37, 5, 212],
    [-9, 0, 149],
    [0, 0, 63],
  ],
  [
    [0, 0, 0],
    [0, 0, -68],
    [-45, 4, -129],
    [-19, 12, -188],
    [85, 10, -209],
    [128, 3, -144],
    [78, 1, -77],
    [114, 0, -17],
    [181, 2, -25],
    [223, 8, -108],
    [295, 6, -90],
    [337, 3, -23],
    [301, 0, 60],
    [340, 1, 138],
    [282, 6, 189],
    [207, 11, 147],
    [158, 14, 65],
    [93, 8, 79],
    [41, 3, 176],
    [-22, 1, 134],
    [0, 0, 59],
  ],
  [
    [0, 0, 0],
    [0, 0, -80],
    [-82, 11, -150],
    [-139, 20, -127],
    [-158, 25, -41],
    [-115, 14, 35],
    [-154, 2, 89],
    [-231, -7, 75],
    [-277, -12, -31],
    [-241, -7, -120],
    [-258, 5, -187],
    [-338, 13, -197],
    [-388, 21, -112],
    [-376, 25, -11],
    [-319, 15, 41],
    [-294, 8, 132],
    [-211, 2, 184],
    [-126, 6, 154],
    [-67, 11, 108],
    [-20, 8, 129],
    [24, 4, 99],
    [0, 0, 43],
  ],
]
const routes = paths.map((points) => {
  const curve = new CatmullRomCurve3(
    points.map((p) => new Vector3(...p)),
    true,
  )
  curve.arcLengthDivisions = 2500
  const pointsAlongRoad = curve.getSpacedPoints(N)
  // The simulation queries curvature at 120 Hz for every driver. The tangent is
  // constant within a sample, so compute it once and share it with the renderer.
  for (let i = 0; i < N; i++) {
    const r = pointsAlongRoad[(i + N - 2) % N],
      s = pointsAlongRoad[(i + 3) % N]
    const a = pointsAlongRoad[i]
    a.yaw = Math.atan2(r.x - s.x, r.z - s.z)
    a.pitch = Math.atan2(s.y - r.y, Math.hypot(r.x - s.x, r.z - s.z))
    a.rightX = Math.cos(a.yaw)
    a.rightZ = -Math.sin(a.yaw)
  }
  return { samples: pointsAlongRoad, length: curve.getLength() }
})
export const courses = [
  ['Alpine GP', '#fe5d17', 'Avalanche pass', 'Snowfall'],
  ['Neon Harbor', '#ed57fc', 'Drawbridge district', 'Midnight rain'],
  ['Coconut Coast', '#14e0c8', 'Surf and boardwalks', 'Ocean spray'],
  ['Wildwood', '#95da36', 'The hollow redwoods', 'Forest mist'],
  ['Orbital Speedway', '#46bbff', 'Low gravity', 'Meteor shower'],
  ['Volcano Run', '#ff4b1d', 'The caldera', 'Ashfall'],
  ['Lantern Pass', '#ff758b', 'Festival switchbacks', 'Cherry blossoms'],
  ['Gearworks', '#ffb736', 'The piston line', 'Furnace sparks'],
  ['Midnight Reef', '#18efee', 'The glass trench', 'Bioluminescence'],
  ['Redrock Rally', '#ff8647', 'Sandstone arches', 'Desert wind'],
  ['Aurora Fjord', '#43ffb9', 'The icebreaker', 'Northern lights'],
  ['Sky Regatta', '#ffce51', 'Balloon slalom', 'Cloudburst'],
].map(([name, accent, tagline, weather], id) => ({
  id,
  name,
  accent,
  tagline,
  weather,
  length: routes[id].length,
}))
let samples
export let courseId, L, gates, pads, ramps, hazards, shortcuts
export function selectCourse(id = 0) {
  const entry = courses[id] || courses[0]
  courseId = entry.id
  samples = routes[courseId].samples
  L = entry.length
  // Item lines sit before decisions. Boosts lead out of corners onto straights.
  const [boxes, strips, danger, cuts] =
    [
      [
        [0.036, 0.149, 0.315, 0.453, 0.59, 0.759, 0.914],
        [0.121, 0.355, 0.534, 0.716, 0.959],
        [0.199, 0.492, 0.843],
        [0.16, 0.59],
      ],
      [
        [0.04, 0.155, 0.293, 0.441, 0.549, 0.722, 0.902],
        [0.115, 0.26, 0.39, 0.621, 0.944],
        [0.212, 0.495, 0.783],
        [0.192, 0.628],
      ],
      [
        [0.033, 0.171, 0.299, 0.418, 0.584, 0.777, 0.903],
        [0.129, 0.367, 0.469, 0.714, 0.965],
        [0.211, 0.533, 0.831],
        [0.188, 0.59],
      ],
      [
        [0.036, 0.169, 0.291, 0.404, 0.584, 0.705, 0.892],
        [0.132, 0.346, 0.555, 0.753, 0.951],
        [0.23, 0.457, 0.851],
        [0.187, 0.609],
      ],
      [
        [0.041, 0.154, 0.272, 0.419, 0.568, 0.738, 0.919],
        [0.13, 0.326, 0.484, 0.699, 0.964],
        [0.223, 0.513, 0.799],
        [0.177, 0.609],
      ],
      [
        [0.034, 0.151, 0.299, 0.403, 0.62, 0.738, 0.917],
        [0.116, 0.337, 0.511, 0.717, 0.947],
        [0.21, 0.457, 0.849],
        [0.164, 0.613],
      ],
    ][courseId - 6] || []
  gates = (boxes || [0.038, 0.184, 0.301, 0.425, 0.62, 0.794, 0.89]).flatMap((f) =>
    [-4.65, -1.55, 1.55, 4.65].map((x) => ({ d: L * f, x })),
  )
  pads = (strips || [0.14, 0.34, 0.55, 0.741, 0.935]).map((f, i) => ({
    d: L * f,
    x: [2.9, -2.7, 2.5, -2.6, 2.8][(i + courseId) % 5],
  }))
  // One optional diversion per lap. The takeoff and fences are on the same
  // Frenet coordinates as the kart, well beyond the 6.65 m paved edge.
  const [position, side] = [
    [0.078, 1],
    [0.446, -1],
    [0.102, 1],
    [0.817, -1],
    [0.096, 1],
    [0.8, -1],
    [0.369, -1],
    [0.858, 1],
    [0.371, 1],
    [0.786, -1],
    [0.367, 1],
    [0.785, -1],
  ][courseId]
  ramps = [{ d: L * position, x: side * 9.58, w: 4.72, side }]
  if (courseId === 2) ramps.push({ d: L * 0.373, x: -3.27, w: 4.9 })
  if (courseId === 4) ramps.push({ d: L * 0.579, x: 0, w: 11.6 })
  if (courseId === 11) ramps.push({ d: L * 0.555, x: 2.93, w: 5.3 })
  hazards = (danger || [0.234, 0.502, 0.699]).map((f, i) => ({
    d: L * f,
    x: i % 2 ? -2 : 2,
    w: [3.1, 4.9, 4.6, 3.35, 3.25, 3.35, 3.2, 4.1, 3.45, 3.05, 3.7, 3.65][courseId],
    kind: [
      'avalanche',
      'bridge',
      'wave',
      'log',
      'plasma',
      'lava',
      'drum',
      'press',
      'jelly',
      'tumbleweed',
      'ice',
      'balloon',
    ][courseId],
    phase: i * 2.1,
  }))
  shortcuts = (cuts || [0.193, 0.637]).map((f, i) => {
    const start = f * L,
      end = start + Math.min(132, 0.1 * L)
    let angle = 0
    for (let a = start; a < end; a += 6) angle += bend(a)
    return { start, end, side: angle > 0 ? -1 : 1 }
  })
  return entry
}
export function wetness(time = 0) {
  const cycle = 0.5 + 0.5 * Math.sin(time * 0.086 + courseId)
  return [
    0.4 + 0.54 * cycle,
    0.76 + 0.24 * cycle,
    0.2 + 0.31 * cycle,
    0.08 + 0.6 * cycle,
    0,
    0,
    0.25 + 0.5 * cycle,
    0.09,
    0.68 + 0.24 * cycle,
    0,
    0.55 + 0.33 * cycle,
    0.16,
  ][courseId]
}
export function hazardAt(h, elapsed) {
  const t =
    h.phase + elapsed * [1.06, 0.72, 0.96, 0.85, 1.19, 1.02, 0.95, 1.37, 0.77, 1.41, 1.08, 0.87][courseId]
  const wave = 0.5 + 0.5 * Math.sin(t)
  let x
  switch (h.kind) {
    case 'avalanche':
      x = 5.25 * Math.sin(t)
      break
    case 'bridge':
      x = h.x * 1.48
      break
    case 'wave':
      x = h.x * 1.52
      break
    case 'log':
      x = 4.37 * Math.sin(t)
      break
    case 'plasma':
      x = 4.95 * Math.cos(t)
      break
    case 'lava':
      x = h.x * 1.33
      break
    case 'drum':
      x = 4.8 * Math.sin(t)
      break
    case 'press':
      x = h.x * 1.42
      break
    case 'jelly':
      x = 4.5 * Math.sin(t)
      break
    case 'tumbleweed':
      x = 5.25 * Math.cos(t)
      break
    case 'ice':
      x = h.x * 1.56
      break
    case 'balloon':
      x = 4.76 * Math.cos(t)
      break
  }
  const alpha = Math.min(1, Math.max(0, (wave - 0.11) * 1.8))
  const level = [0, 3, 4, 6, 8, 9, 11].includes(courseId) ? 1 : alpha * alpha * (3 - 2 * alpha)
  return { x, w: h.w, active: level > 0.27, level, phase: t }
}
export function jumpWidth(d, side) {
  const r = ramps[0]
  if (r.side !== side) return 0
  const offset = mod(d, L) - r.d
  if (offset <= -54 || offset >= 84) return 0
  const u = Math.min(1, (offset + 54) / 32, (84 - offset) / 43)
  return 6.55 * u * u * (3 - 2 * u)
}
export function branchWidth(d, side) {
  const s = mod(d, L)
  // The mountain bypass is built into the geometry even while packed
  // snow closes the lane. Its physical limit opens for laps two and three.
  if (courseId === 0 && side === -1 && s > cutStart && s < cutEnd) {
    const u = Math.min(1, (s - cutStart) / 26, (cutEnd - s) / 26)
    return 6.2 * u * u * (3 - 2 * u)
  }
  for (let b of shortcuts)
    if (side === b.side && s > b.start && s < b.end) {
      const u = Math.min(1, (s - b.start) / 31, (b.end - s) / 31)
      return 7 * u * u * (3 - 2 * u)
    }
  return jumpWidth(s, side)
}
export function limits(d, open = false) {
  if (!open && courseId === 0 && d > cutStart && d < cutEnd) return [-6.14, 6.14]
  return [-6.14 - branchWidth(d, -1), 6.14 + branchWidth(d, 1)]
}
export function rampHeight(d, x, open = false) {
  const dist = mod(d, L)
  if (courseId === 1 && (d >= L || open) && Math.abs(x - bridgeX) <= bridgeWidth / 2) {
    const relative = dist - sites[1].d
    if (relative >= -bridgeLength - 1e-6 && relative <= 1e-6)
      return lipHeight(open ? 2 : lapOf(d, L)) * Math.max(0, Math.min(1, 1 + relative / bridgeLength))
  }
  for (let r of ramps)
    if (dist >= r.d - 6 && dist <= r.d && Math.abs(x - r.x) < r.w * 0.5) return (dist - r.d + 6) * 0.1
  return 0
}
export function road(d, x = 0, h = 0) {
  const fi = (mod(d, L) * N) / L,
    i = Math.floor(fi),
    a = samples[i],
    b = samples[i + 1],
    v = fi - i
  const { yaw, pitch } = a
  return {
    p: new Vector3(
      a.x + v * (b.x - a.x) + x * a.rightX,
      a.y + v * (b.y - a.y) + h,
      a.z + v * (b.z - a.z) + x * a.rightZ,
    ),
    yaw,
    pitch,
  }
}
export function bend(d, span = 16) {
  const a = samples[Math.floor((mod(d - span / 2, L) * N) / L)],
    b = samples[Math.floor((mod(d + span / 2, L) * N) / L)]
  return Math.sin(a.yaw - b.yaw) / span
}

selectCourse(0)

// The road bed and the kart follow the same moving sections on Volcano Run.
export function fracture(d, x, t) {
  if (courseId !== 5) return 0
  const distance = mod(d, L)
  for (const h of hazards) {
    const u = Math.abs(distance - h.d)
    if (u > 7.5) continue
    const z = hazardAt(h, t),
      side = Math.abs(x - z.x)
    if (side > z.w * 0.5 + 0.64) continue
    return (
      -z.level *
      Math.min(1, (7.5 - u) * 0.46) *
      Math.min(1, (z.w * 0.5 + 0.64 - side) * 1.55) *
      (0.52 + 0.085 * Math.cos((distance - h.d) * 2.6))
    )
  }
  return 0
}
