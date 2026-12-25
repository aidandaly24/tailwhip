import * as T from 'three'
import { pi, surface, canvas, box, rod, place, combine } from './parts.js'

// Transverse sections run from the nose (-Z) to the tail (+Z). Use a
// rounded shoulder and a flat crown to catch the sky along each crease.
const profile = [
  [1, 0],
  [0.98, 0.46],
  [0.89, 0.8],
  [0.73, 0.967],
  [0.46, 1],
  [-0.46, 1],
  [-0.73, 0.967],
  [-0.89, 0.8],
  [-0.98, 0.46],
  [-1, 0],
  [-0.97, -0.54],
  [-0.79, -0.91],
  [-0.5, -1],
  [0.5, -1],
  [0.79, -0.91],
  [0.97, -0.54],
]
const simple = [
  [1, 0.56],
  [0.74, 1],
  [-0.74, 1],
  [-1, 0.56],
  [-1, -0.6],
  [-0.78, -1],
  [0.78, -1],
  [1, -0.6],
]
function shell(parent, material, rows, low = false) {
  const loop = low ? simple : profile
  const pos = [],
    uv = [],
    index = [],
    n = loop.length
  function ring(section, t, cap) {
    const [z, x, y, w, h] = section
    loop.forEach(([u, v], i) => {
      pos.push(x + w * u, y + h * v, z)
      uv.push(...(cap ? [0.5 + 0.5 * u, 0.5 + 0.5 * v] : [i / n, t]))
    })
  }
  rows.forEach((row, j) => {
    ring(row, j / (rows.length - 1), false)
    if (!j) return
    const b = n * (j - 1)
    for (let k = 0; k < n; k++) {
      const a = b + k,
        c = b + ((k + 1) % n)
      index.push(a, c, c + n, a, c + n, a + n)
    }
  })
  // Independent cap vertices keep the cut edges crisp.
  for (const end of [0, 1]) {
    const b = pos.length / 3
    ring(end ? rows.at(-1) : rows[0], 0, true)
    for (let i = 1; i < n - 1; i++) index.push(b, b + i + 1 - end, b + i + end)
  }
  const geom = new T.BufferGeometry()
  geom.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geom.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geom.setIndex(index)
  geom.computeVertexNormals()
  return place(parent, geom, material)
}
function decal(g, m, x, y, z, w, h, ry = 0, rx = 0) {
  return place(g, new T.PlaneGeometry(w, h), m, x, y, z, rx, ry)
}
function hoop(g, m, x, y, z, r, b, ry = 0, n = 24) {
  return place(g, new T.TorusGeometry(r, b, 5, n), m, x, y, z, 0, ry)
}

let graphic, carbon
const ivory = surface(0xfff4d8, 0.26, 0.18),
  black = surface(0x0c101b, 0.38, 0.25),
  steel = surface(0xd2d6e0, 0.23, 0.77),
  alloy = surface(0x505568, 0.32, 0.7),
  light = surface(0xf9ffff, 0.17, 0.15, { emissive: 0xd4eeff, emissiveIntensity: 3.6 }),
  amber = surface(0xff7b0a, 0.26, 0.15, { emissive: 0xff5802, emissiveIntensity: 2.3 }),
  red = surface(0xee1004, 0.25, 0.35, { emissive: 0xff1504, emissiveIntensity: 2.3 })

function finish() {
  if (graphic) return
  // A single cut vinyl, shared by both side pods and the rear wing.
  graphic = surface(0xffffff, 0.32, 0.08, {
    alphaTest: 0.42,
    map: canvas(768, 144, (c) => {
      c.transform(1, 0, -0.24, 1, 40, 0)
      c.fillStyle = '#fff4d5'
      c.fillRect(88, 0, 554, 144)
      for (let i = 0; i < 3; i++) {
        c.fillRect(59 - i * 29, 0, 17, 144)
        c.fillRect(654 + i * 29, 0, 17, 144)
      }
      c.fillStyle = '#111426'
      c.font = 'italic 800 148px Condensed, sans-serif'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillText('TAILWHIP', 364, 68, 519)
    }),
  })
  const weave = canvas(128, 128, (c) => {
    for (let i = 0; i < 16; i++)
      for (let j = 0; j < 16; j++) {
        const top = (i + j) % 4 < 2
        const x = i * 8,
          y = j * 8
        const g = c.createLinearGradient(x, y, x + (top ? 0 : 8), y + (top ? 8 : 0))
        g.addColorStop(0, '#161821')
        g.addColorStop(0.5, top ? '#323643' : '#212432')
        g.addColorStop(1, '#11141c')
        c.fillStyle = g
        c.fillRect(x, y, 8, 8)
      }
  })
  weave.wrapS = weave.wrapT = T.RepeatWrapping
  weave.repeat.set(7, 4)
  carbon = surface(0xffffff, 0.35, 0.36, { map: weave })
}

function bow(g, paint, num, low) {
  const base = low ? black : carbon
  // A projecting beak over a separate, upswept ground-effect splitter.
  shell(
    g,
    base,
    [
      [-1.334, 0, 0.126, 0.292, 0.031],
      [-1.305, 0, 0.124, 0.544, 0.045],
      [-1.227, 0, 0.131, 0.861, 0.056],
      [-1.135, 0, 0.14, 0.882, 0.057],
      [-0.958, 0, 0.151, 0.767, 0.05],
    ],
    low,
  )
  const hood = [
    [-1.306, 0, 0.229, 0.192, 0.066],
    [-1.271, 0, 0.247, 0.22, 0.079],
    [-1.233, 0, 0.25, 0.239, 0.093],
    [-0.994, 0, 0.329, 0.277, 0.119],
    [-0.682, 0, 0.445, 0.343, 0.14],
    [-0.534, 0, 0.516, 0.342, 0.135],
    [-0.445, 0, 0.555, 0.31, 0.119],
    [-0.382, 0, 0.558, 0.254, 0.089],
  ]
  shell(g, paint, hood, low)
  // Racing stripes follow the crown. The painted gap splits the stripe
  // into two at the very front, where it curls down over the chin.
  for (const s of [-1, 1]) {
    const tape = hood.map(([z, x, y, w, h]) => [z - 0.002, s * w * 0.192, y + h + 0.002, w * 0.155, 0.003])
    shell(g, ivory, tape, true)
    if (!low) {
      shell(
        g,
        ivory,
        hood.map(([z, x, y, w, h]) => [z - 0.001, s * w * 0.446, y + h + 0.002, w * 0.028, 0.002]),
        true,
      )
      box(g, ivory, s * 0.041, 0.235, -1.307, 0.064, 0.117, 0.006)
    }
  }
  decal(g, num, 0, 0.539, -0.816, 0.376, 0.228, pi, -1.157)
  for (const s of [-1, 1]) {
    // Painted brows separate the lights from the dark lower intake.
    shell(
      g,
      base,
      [
        [-1.294, s * 0.395, 0.23, 0.164, 0.055],
        [-1.252, s * 0.505, 0.24, 0.291, 0.074],
        [-1.136, s * 0.531, 0.24, 0.313, 0.096],
        [-0.961, s * 0.496, 0.244, 0.274, 0.091],
      ],
      low,
    )
    shell(
      g,
      paint,
      [
        [-1.284, s * 0.396, 0.29, 0.16, 0.018],
        [-1.248, s * 0.516, 0.302, 0.275, 0.034],
        [-1.168, s * 0.556, 0.334, 0.279, 0.055],
        [-1.059, s * 0.612, 0.386, 0.205, 0.076],
        [-0.966, s * 0.598, 0.384, 0.145, 0.061],
        [-0.911, s * 0.527, 0.35, 0.075, 0.04],
      ],
      low,
    )
    // White running lights sweep back with the face. The folded outer
    // tips stay visible when the steering moves to full lock.
    box(g, black, s * 0.487, 0.232, -1.279, 0.504, 0.093, 0.029, 0, 0, -s * 0.136, s * 0.046)
    box(g, light, s * 0.491, 0.245, -1.299, 0.398, 0.03, 0.014, 0, 0, -s * 0.136, s * 0.046)
    box(g, light, s * 0.718, 0.279, -1.266, 0.104, 0.031, 0.014, 0, 0, -s * 0.136, s * 0.529)
    if (low) continue
    box(g, amber, s * 0.763, 0.225, -1.246, 0.038, 0.021, 0.014, 0, 0, -s * 0.21)
    box(g, paint, s * 0.425, 0.134, -1.321, 0.386, 0.018, 0.024, 0, 0, -s * 0.091, s * 0.016)
    box(g, paint, s * 0.728, 0.146, -1.276, 0.254, 0.018, 0.038, 0, 0, -s * 0.25, s * 0.06)
    for (let i = 0; i < 3; i++)
      box(g, alloy, s * (0.485 + i * 0.073), 0.205, -1.299 + 0.01 * i, 0.045, 0.012, 0.022, 0, 0, -s * 0.136)
    // Short inboard vanes on the forewings.
    shell(
      g,
      base,
      [
        [-1.157, s * 0.509, 0.365, 0.065, 0.009],
        [-1.059, s * 0.539, 0.453, 0.081, 0.016],
        [-0.989, s * 0.542, 0.45, 0.071, 0.018],
      ],
      true,
    )
    for (const dx of [-0.023, 0.023]) {
      box(g, ivory, s * (0.695 + dx), 0.423, -1.108, 0.025, 0.009, 0.15, 0, -0.452, 0, -s * 0.083)
    }
    rod(g, steel, 0.029, [s * 0.268, 0.286, -0.56], [s * 0.715, 0.251, -0.68])
    rod(g, alloy, 0.034, [0, 0.208, -0.694], [s * 0.712, 0.203, -0.694])
    rod(g, steel, 0.021, [s * 0.297, 0.388, -0.68], [s * 0.673, 0.296, -0.71])
  }
}

function pontoons(g, paint, low) {
  for (const s of [-1, 1]) {
    const base = low ? black : carbon
    shell(
      g,
      base,
      [
        [-0.465, s * 0.513, 0.185, 0.118, 0.043],
        [-0.317, s * 0.601, 0.161, 0.264, 0.067],
        [0.282, s * 0.619, 0.158, 0.268, 0.062],
        [0.442, s * 0.536, 0.169, 0.153, 0.045],
      ],
      low,
    )
    shell(
      g,
      paint,
      [
        [-0.437, s * 0.496, 0.297, 0.112, 0.064],
        [-0.354, s * 0.563, 0.312, 0.219, 0.108],
        [-0.271, s * 0.609, 0.328, 0.236, 0.132],
        [0.246, s * 0.609, 0.351, 0.236, 0.149],
        [0.331, s * 0.594, 0.363, 0.215, 0.151],
        [0.441, s * 0.484, 0.35, 0.102, 0.118],
      ],
      low,
    )
    decal(g, graphic, s * 0.847, 0.34, -0.012, 0.509, 0.112, (s * pi) / 2)
    if (low) continue
    // Duct, vanes, and the narrow kick-up in the rocker stripe.
    shell(
      g,
      black,
      [
        [-0.246, s * 0.607, 0.465, 0.137, 0.008],
        [0.173, s * 0.607, 0.499, 0.159, 0.018],
        [0.296, s * 0.602, 0.503, 0.135, 0.011],
      ],
      true,
    )
    for (let i = 0; i < 4; i++)
      box(g, alloy, s * 0.61, 0.494 + i * 0.012, -0.152 + 0.104 * i, 0.254, 0.014, 0.057, 0, -0.34)
    box(g, ivory, s * 0.882, 0.172, -0.001, 0.011, 0.021, 0.574, 0, -0.029, s * 0.026)
    for (let i = 0; i < 3; i++)
      box(g, black, s * 0.794, 0.298, 0.3 + i * 0.027, 0.033, 0.143, 0.013, 0, 0.43, s * 0.27)
    rod(g, steel, 0.037, [0, 0.276, 0.681], [s * 0.748, 0.276, 0.681])
  }
}

function rear(g, paint, num, low) {
  const base = low ? black : carbon
  // Recessed intercooler and the stepped diffuser below the number plate.
  shell(
    g,
    base,
    [
      [0.51, 0, 0.43, 0.426, 0.241],
      [0.825, 0, 0.437, 0.437, 0.241],
      [0.994, 0, 0.437, 0.348, 0.2],
    ],
    low,
  )
  shell(
    g,
    base,
    [
      [0.913, 0, 0.213, 0.724, 0.088],
      [1.064, 0, 0.212, 0.839, 0.119],
      [1.195, 0, 0.217, 0.75, 0.096],
    ],
    low,
  )
  shell(
    g,
    paint,
    [
      [0.921, 0, 0.336, 0.543, 0.094],
      [1.047, 0, 0.327, 0.829, 0.104],
      [1.14, 0, 0.318, 0.798, 0.074],
      [1.186, 0, 0.31, 0.695, 0.044],
    ],
    low,
  )
  box(g, black, 0, 0.316, 1.18, 0.404, 0.24, 0.054)
  decal(g, num, 0, 0.32, 1.209, 0.333, 0.185)
  const brake = low ? red : red.clone()
  for (let i = 0; i < (low ? 3 : 7); i++)
    box(g, alloy, 0, 0.447 + i * (low ? 0.067 : 0.029), 1.002, 0.494, 0.011, 0.026)
  for (const s of [-1, 1]) {
    const x = s * 0.465
    // Twin bell-mouth exhausts. The tips end at the flame origin.
    rod(g, low ? alloy : steel, 0.117, [s * 0.395, 0.53, 0.723], [x, 0.581, 1.088], low ? 10 : 22, 0.13)
    rod(g, black, 0.102, [x, 0.581, 1.073], [x, 0.581, 1.113], low ? 10 : 24, 0.101)
    rod(g, base, 0.035, [s * 0.319, 0.317, 0.89], [s * 0.284, 0.772, 0.956], 8)
    box(g, black, s * 0.483, 0.311, 1.181, 0.554, 0.104, 0.019, 0, 0, 0, 0.056 * s)
    box(g, brake, s * 0.455, 0.328, 1.196, 0.451, 0.034, 0.016, 0, 0, 0, 0.055 * s)
    box(g, brake, s * 0.698, 0.294, 1.196, 0.036, 0.134, 0.014, 0, 0, 0, -0.645 * s)
    if (low) continue
    box(g, brake, s * 0.508, 0.276, 1.196, 0.291, 0.014, 0.016, 0, 0, 0, 0.06 * s)
    for (let i = 0; i < 3; i++)
      hoop(g, i === 1 ? alloy : steel, x - s * 0.016, 0.568, 0.933 + i * 0.03, 0.126, 0.009)
    for (let j = 0; j < 3; j++)
      box(g, base, s * (0.162 + j * 0.194), 0.141, 1.116, 0.034, 0.124, 0.226, 0, 0.13, s * 0.08, -s * 0.14)
    rod(g, paint, 0.05, [s * 0.313, 0.305, 0.88], [s * 0.327, 0.57, 0.924], 10)
    rod(g, steel, 0.027, [s * 0.254, 0.361, 1.044], [s * 0.312, 0.603, 0.973], 8)
    hoop(g, alloy, x, 0.581, 1.068, 0.131, 0.012)
    hoop(g, steel, x, 0.581, 1.105, 0.118, 0.015)
    hoop(g, alloy, x, 0.581, 1.112, 0.085, 0.008)
    for (let i = 0; i < 3; i++)
      box(g, steel, s * 0.36, 0.456 + i * 0.052, 0.863, 0.35, 0.022, 0.246, 0, 0, 0, s * 0.24)
  }
  return brake
}

function aeroParts(g, paint, kind, low) {
  const base = low ? black : carbon
  const w = [0.731, 0.85, 0.668, 0.726][kind],
    y = [0.818, 0.889, 0.775, 0.999][kind]
  // An aerofoil with a thin leading edge, raked tips, and a vertical
  // trailing face that carries the team colors even from the chase cam.
  shell(
    g,
    paint,
    [
      [0.738, 0, y - 0.054, w * 0.88, 0.012],
      [0.809, 0, y - 0.031, w * 0.962, 0.045],
      [1.026, 0, y, w, 0.068],
      [1.112, 0, y + 0.014, w, 0.066],
    ],
    low,
  )
  decal(g, graphic, 0, y + 0.014, 1.114, 0.726, 0.106)
  for (const s of [-1, 1]) {
    shell(
      g,
      base,
      [
        [0.648, s * (w - 0.041), y - 0.065, 0.012, 0.033],
        [0.765, s * w, y - 0.033, 0.028, 0.092],
        [1.088, s * (w + 0.022), y, 0.027, 0.132],
        [1.169, s * (w + 0.023), y + 0.056, 0.018, 0.071],
      ],
      true,
    )
    shell(
      g,
      paint,
      [
        [0.723, s * (w - 0.017), y - 0.031, 0.033, 0.039],
        [0.856, s * (w + 0.01), y + 0.018, 0.033, 0.069],
        [1.115, s * (w + 0.037), y + 0.057, 0.024, 0.075],
        [1.161, s * (w + 0.039), y + 0.094, 0.017, 0.043],
      ],
      true,
    )
    if (!low) {
      for (let i = 0; i < 3; i++)
        box(
          g,
          ivory,
          s * (w + 0.062 - 0.005 * i),
          y + 0.048 - i * 0.009,
          1.058 - i * 0.054,
          0.012,
          0.117,
          0.026,
          0,
          0.43,
          s * 0.085,
        )
      box(g, ivory, s * 0.527, y + 0.014, 1.115, 0.19, 0.021, 0.009)
      box(g, base, s * 0.54, y + 0.069, 0.987, 0.321, 0.014, 0.09, 0, -0.115)
    }
    if (kind === 1) {
      // Aero: flared, vertical side blades and a second, short foil.
      shell(
        g,
        paint,
        [
          [-0.299, s * 0.85, 0.177, 0.022, 0.044],
          [-0.065, s * 0.888, 0.186, 0.034, 0.046],
          [0.219, s * 0.887, 0.217, 0.027, 0.065],
          [0.355, s * 0.885, 0.3, 0.019, 0.141],
        ],
        true,
      )
      shell(
        g,
        base,
        [
          [-0.285, s * 0.883, 0.139, 0.019, 0.013],
          [0.088, s * 0.921, 0.153, 0.025, 0.024],
          [0.361, s * 0.916, 0.184, 0.027, 0.043],
        ],
        true,
      )
      shell(
        g,
        base,
        [
          [-1.299, s * 0.846, 0.172, 0.014, 0.053],
          [-1.178, s * 0.845, 0.222, 0.033, 0.142],
          [-0.958, s * 0.782, 0.271, 0.024, 0.183],
        ],
        true,
      )
      box(g, ivory, s * 0.813, 0.323, -1.166, 0.104, 0.018, 0.26, 0, -0.28, s * 0.15)
      box(g, base, s * 0.636, y - 0.151, 0.903, 0.512, 0.041, 0.241, 0, 0.12, 0, s * 0.096)
    } else if (kind === 2) {
      // Rally: wraparound arches and an auxiliary light rack.
      for (const [r, z, x, b] of [
        [0.599, 0.684, 0.756, 0.219],
        [0.529, -0.66, 0.715, 0.201],
      ]) {
        shell(
          g,
          paint,
          [
            [z - 0.282, s * x, r - 0.074, b * 0.817, 0.01],
            [z - 0.18, s * x, r - 0.012, b, 0.033],
            [z + 0.059, s * x, r + 0.018, b, 0.036],
            [z + 0.177, s * x, r - 0.009, b, 0.035],
            [z + 0.303, s * x, r - 0.12, b * 0.967, 0.029],
          ],
          low,
        )
        if (!low) box(g, base, s * x, r - 0.026, z, 0.377, 0.028, 0.387)
      }
      box(g, base, s * 0.756, 0.294, 0.995, 0.339, 0.415, 0.05, 0, -0.16)
      box(g, paint, s * 0.756, 0.111, 1.056, 0.338, 0.037, 0.022)
      for (const x of [0.264, 0.482]) {
        rod(g, base, 0.106, [s * x, 0.443, -1.12], [s * x, 0.443, -1.231], 16)
        rod(g, light, 0.079, [s * x, 0.443, -1.227], [s * x, 0.443, -1.25], 16)
        if (!low) hoop(g, steel, s * x, 0.443, -1.243, 0.094, 0.011)
      }
    } else if (kind === 3) {
      // Formula: two cascaded wing elements, tall rear pylons.
      shell(
        g,
        paint,
        [
          [-1.399, s * 0.584, 0.158, 0.282, 0.014],
          [-1.312, s * 0.577, 0.183, 0.336, 0.033],
          [-1.112, s * 0.592, 0.214, 0.317, 0.023],
        ],
        true,
      )
      box(g, ivory, s * 0.693, 0.298, -1.164, 0.411, 0.018, 0.134, 0, -0.215)
      box(g, base, s * 0.901, 0.248, -1.228, 0.032, 0.277, 0.432, 0, -0.166)
      box(g, paint, s * 0.913, 0.302, -1.233, 0.021, 0.102, 0.394, 0, -0.16)
      box(g, base, s * 0.319, 0.806, 0.942, 0.04, 0.394, 0.19, 0, 0.19)
      box(g, paint, s * 0.717, 0.841, 0.95, 0.042, 0.311, 0.308, 0, 0.226)
      box(g, base, s * 0.353, 0.757, 0.919, 0.719, 0.047, 0.306, 0, 0.18)
    }
  }
  if (kind === 2) box(g, alloy, 0, 0.354, -1.207, 1.19, 0.039, 0.058)
}

export function bodywork(body, paint, number, low) {
  finish()
  bow(body, paint, number, low)
  pontoons(body, paint, low)
  const brake = rear(body, paint, number, low)
  const core = low ? null : new T.MeshBasicMaterial()
  if (core) for (const s of [-1, 1]) hoop(body, core, s * 0.465, 0.581, 1.114, 0.061, 0.01)
  const stripe = low ? null : ivory.clone()
  const variants = Array.from({ length: 4 }, (_, kind) => {
    const group = new T.Group()
    aeroParts(group, paint, kind, low)
    group.visible = kind === 0
    body.add(combine(group))
    return group
  })
  if (stripe) {
    for (const mesh of body.children) if (mesh.material === ivory) mesh.material = stripe
    for (const group of variants)
      for (const mesh of group.children) if (mesh.material === ivory) mesh.material = stripe
  }
  return { variants, brake, core, stripe }
}
