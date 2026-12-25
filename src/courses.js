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
  gates = [0.038, 0.184, 0.301, 0.425, 0.62, 0.794, 0.89].flatMap((f) =>
    [-4.65, -1.55, 1.55, 4.65].map((x) => ({ d: L * f, x })),
  )
  pads = [0.14, 0.34, 0.55, 0.741, 0.935].map((f, i) => ({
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
  ][courseId]
  ramps = [{ d: L * position, x: side * 9.58, w: 4.72, side }]
  if (courseId === 2) ramps.push({ d: L * 0.373, x: -3.27, w: 4.9 })
  if (courseId === 4) ramps.push({ d: L * 0.579, x: 0, w: 11.6 })
  hazards = [0.234, 0.502, 0.699].map((f, i) => ({
    d: L * f,
    x: i % 2 ? -2 : 2,
    w: [3.1, 4.9, 4.6, 3.35, 3.25, 3.35][courseId],
    kind: ['avalanche', 'bridge', 'wave', 'log', 'plasma', 'lava'][courseId],
    phase: i * 2.1,
  }))
  shortcuts = [0.193, 0.637].map((f, i) => {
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
  return [0.4 + 0.54 * cycle, 0.76 + 0.24 * cycle, 0.2 + 0.31 * cycle, 0.08 + 0.6 * cycle, 0, 0][courseId]
}
export function hazardAt(h, elapsed) {
  const t = h.phase + elapsed * [1.06, 0.72, 0.96, 0.85, 1.19, 1.02][courseId]
  const wave = 0.5 + 0.5 * Math.sin(t)
  const x = [5.25 * Math.sin(t), h.x * 1.48, h.x * 1.52, 4.37 * Math.sin(t), 4.95 * Math.cos(t), h.x * 1.33][
    courseId
  ]
  const alpha = Math.min(1, Math.max(0, (wave - 0.11) * 1.8))
  const level = courseId === 0 || courseId === 3 || courseId === 4 ? 1 : alpha * alpha * (3 - 2 * alpha)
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
  for (let b of shortcuts)
    if (side === b.side && s > b.start && s < b.end) {
      const u = Math.min(1, (s - b.start) / 31, (b.end - s) / 31)
      return 7 * u * u * (3 - 2 * u)
    }
  return jumpWidth(s, side)
}
export function limits(d) {
  return [-6.14 - branchWidth(d, -1), 6.14 + branchWidth(d, 1)]
}
export function rampHeight(d, x) {
  const dist = mod(d, L)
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
