import { faceWeights } from './expressions.js'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { sphere, rod, box, torus, place, surface, pi } from './parts.js'

// All shapes are in head space, facing -Z. Bake tints into one indexed mesh per driver.
// Shared materials let the garage switch drivers without compiling new shader variants.
export const finish = surface(0xffffff, 0.39, 0.035, { vertexColors: true })
finish.userData.plush = true
export function sculpture(id, low = false) {
  const g = new T.Group()
  const ink = 0x1b1426,
    cream = 0xfff0cb,
    white = 0xfffff7,
    pink = 0xff7768,
    gold = 0xffad0c
  function oval(c, x, y, z, w, h, d, rz = 0, rx = 0, ry = 0) {
    const m = sphere(g, finish, x, y, z, w, h, d, low ? 12 : w > 0.29 ? 36 : 20)
    m.userData.tint = c
    m.rotation.set(rx, ry, rz, 'YXZ')
    return m
  }
  const line = (color, r, a, b, end = r, n = 12) => (rod(g, finish, r, a, b, n, end).userData.tint = color)
  const block = (color, x, y, z, w, h, d, r) => (box(g, finish, x, y, z, w, h, d, r).userData.tint = color)
  function eyes(x = 0.159, y = 0.029, z = -0.295, scale = 1, brow = false) {
    for (let s of [-1, 1]) {
      const start = g.children.length
      oval(ink, s * x, y, z, 0.055 * scale, 0.082 * scale, 0.046 * scale, s * brow * 0.19, 0, -s * 0.33)
      oval(
        white,
        s * x - 0.009 * scale,
        y + 0.032 * scale,
        z - 0.042 * scale,
        0.016 * scale,
        0.021 * scale,
        0.012 * scale,
      )
      if (brow)
        oval(
          ink,
          s * (x + 0.01),
          y + 0.098 * scale,
          z + 0.022 * scale,
          0.077 * scale,
          0.019,
          0.021,
          s * 0.32,
          0,
          -s * 0.43,
        )
      for (let j = start; j < g.children.length; j++) {
        const m = g.children[j]
        m.userData.lid = { x: s * x, y, s, brow: j === start + 2 }
      }
    }
  }
  const sides = [-1, 1]
  const smile = (x, y, z, w = 0.058) => {
    const m = place(g, new T.TorusGeometry(w, 0.009, 6, 14, pi), finish, x, y, z, 0, 0, pi)
    m.userData.tint = ink
    m.userData.smile = y
  }
  if (id === 0) {
    const fur = 0xff5c0e
    oval(fur, 0, 0, 0, 0.391, 0.35, 0.36)
    for (let s of sides) {
      // Dark ear tips, salmon inserts and tufts sweeping back from the jaw.
      line(ink, 0.181, [s * 0.223, 0.209, 0], [s * 0.348, 0.569, 0.028], 0.02, 20)
      line(fur, 0.193, [s * 0.225, 0.177, -0.004], [s * 0.316, 0.465, 0.018], 0.073, 20)
      oval(0x792434, s * 0.264, 0.335, -0.106, 0.079, 0.139, 0.032, -s * 0.32, 0.35)
      oval(0xff9368, s * 0.264, 0.326, -0.128, 0.048, 0.099, 0.015, -s * 0.32, 0.35)
      oval(cream, s * 0.187, -0.13, -0.148, 0.22, 0.114, 0.21, s * 0.28)
      line(cream, 0.116, [s * 0.272, -0.145, -0.12], [s * 0.456, -0.066, 0.023], 0.009, 16)
      line(fur, 0.112, [s * 0.27, -0.02, -0.064], [s * 0.442, 0.043, 0.038], 0.012, 16)
      oval(cream, s * 0.066, -0.116, -0.331, 0.111, 0.081, 0.094)
      oval(0xbe3410, s * 0.144, 0.04, 0.316, 0.032, 0.062, 0.018, s * 0.4, 0, s * 0.38)
    }
    oval(cream, 0, -0.212, -0.17, 0.206, 0.113, 0.174)
    oval(ink, 0, -0.068, -0.414, 0.068, 0.046, 0.047)
    eyes(0.169, 0.043, -0.3, 1, true)
    for (let j = 0; j < 3; j++)
      oval(fur, (j - 1) * 0.063, 0.322, -0.035, 0.046, 0.123 - j * 0.02, 0.075, -0.69, -0.4)
  } else if (id === 1) {
    const sea = 0x039df6
    oval(sea, 0, 0, 0, 0.419, 0.36, 0.39)
    oval(0xcaf4ff, 0, -0.131, -0.096, 0.401, 0.22, 0.365)
    oval(sea, 0, 0.007, -0.201, 0.398, 0.196, 0.327)
    oval(0x311c38, 0, -0.122, -0.388, 0.246, 0.103, 0.1)
    oval(0xfa4a53, 0, -0.187, -0.406, 0.14, 0.034, 0.061)
    for (let i = -2; i <= 2; i++)
      line(
        white,
        0.039,
        [i * 0.069, -0.059, -0.487 + i * i * 0.007],
        [i * 0.069, -0.153, -0.493 + i * i * 0.007],
        0.003,
      )
    for (let s of sides) {
      oval(sea, s * 0.382, -0.05, 0.105, 0.075, 0.085, 0.223, s * 0.36, -0.42, s * 0.82)
      oval(0x053f76, s * 0.087, 0.064, -0.507, 0.015, 0.024, 0.01, s * 0.2)
      for (let j = 0; j < 3; j++)
        oval(
          0x005689,
          s * (0.414 - j * 0.015),
          0.02,
          0.085 * j,
          0.009,
          0.073 - j * 0.008,
          0.016,
          s * 0.09,
          0.3,
        )
    }
    line(sea, 0.15, [0, 0.249, 0.042], [0, 0.583, 0.262], 0.015, 4)
    oval(sea, 0, 0.327, 0.132, 0.075, 0.151, 0.178, 0, 0.63)
    eyes(0.283, 0.091, -0.386, 0.92, true)
  } else if (id === 2) {
    oval(gold, 0, 0, 0, 0.399, 0.369, 0.388)
    oval(ink, 0, 0, 0.032, 0.402, 0.37, 0.26)
    oval(gold, 0, 0, -0.138, 0.392, 0.351, 0.287)
    oval(ink, 0, 0, 0.24, 0.302, 0.264, 0.129)
    oval(gold, 0, 0, 0.297, 0.21, 0.185, 0.099)
    for (let s of sides) {
      line(ink, 0.023, [s * 0.126, 0.288, -0.032], [s * 0.248, 0.512, -0.013])
      oval(ink, s * 0.249, 0.526, -0.013, 0.073, 0.073, 0.073)
      oval(cream, s * 0.231, 0.552, -0.074, 0.018, 0.019, 0.011)
      oval(0xff662a, s * 0.235, -0.052, -0.354, 0.061, 0.037, 0.031, 0, 0, -s * 0.4)
      oval(0xb7edff, s * 0.329, 0.022, 0.186, 0.12, 0.258, 0.065, -s * 0.71, 0.16, s * 0.25)
      oval(0x83cdff, s * 0.324, -0.118, 0.167, 0.158, 0.074, 0.064, s * -0.42)
    }
    eyes(0.151, 0.059, -0.389, 1.06)
    smile(0, -0.037, -0.419, 0.05)
  } else if (id === 3) {
    const plum = 0x8736e2
    oval(plum, 0, 0, 0, 0.39, 0.36, 0.363)
    oval(0xc584ff, 0, -0.12, -0.29, 0.28, 0.171, 0.202)
    for (let s of sides) {
      line(cream, 0.097, [s * 0.215, 0.224, 0], [s * 0.301, 0.442, 0.081], 0.059, 16)
      line(gold, 0.06, [s * 0.301, 0.442, 0.081], [s * 0.283, 0.552, 0.201], 0.003, 16)
      for (let j = 0; j < 3; j++) {
        line(
          plum,
          0.119,
          [s * 0.287, 0.123 - 0.1 * j, 0],
          [s * (0.531 - 0.018 * j), 0.191 - 0.14 * j, 0.148],
          0.005,
          12,
        )
      }
      oval(ink, s * 0.098, -0.065, -0.479, 0.023, 0.028, 0.013)
      line(cream, 0.034, [s * 0.187, -0.176, -0.419], [s * 0.215, -0.092, -0.428], 0.004)
    }
    eyes(0.162, 0.078, -0.307, 1.02, true)
    for (let j = 0; j < 5; j++) {
      const a = 0.43 * j + 0.012
      line(
        0xff7420,
        0.099,
        [0, 0.3 * Math.cos(a), 0.304 * Math.sin(a)],
        [0, 0.507 * Math.cos(a + 0.27), 0.502 * Math.sin(a + 0.27)],
        0.005,
        6,
      )
    }
  } else if (id === 4) {
    const leaf = 0x53df55
    oval(leaf, 0, -0.012, 0, 0.442, 0.313, 0.356)
    oval(0xd9ff94, 0, -0.135, -0.101, 0.404, 0.198, 0.31)
    for (let s of sides) {
      oval(leaf, s * 0.212, 0.2, -0.085, 0.192, 0.198, 0.203)
      oval(cream, s * 0.213, 0.223, -0.212, 0.153, 0.16, 0.128)
      oval(0xff8d61, s * 0.299, -0.01, -0.263, 0.069, 0.041, 0.033, 0, 0, -s * 0.46)
      oval(0x199a4c, s * 0.212, 0.205, 0.091, 0.078, 0.065, 0.033)
      oval(0x199a4c, s * 0.22, 0.081, 0.274, 0.033, 0.045, 0.044)
      oval(0x199a4c, s * 0.112, 0.109, 0.313, 0.05, 0.052, 0.041)
    }
    eyes(0.202, 0.22, -0.307, 1.18)
    smile(0, -0.064, -0.409, 0.077)
    line(0x0e953a, 0.022, [0, 0.266, 0], [0, 0.433, 0.024])
    for (let s of sides)
      oval(s === 1 ? 0x99f135 : 0x39ba32, s * 0.089, 0.456, 0.016, 0.139, 0.047, 0.062, s * 0.46)
  } else if (id === 5) {
    oval(white, 0, 0, 0, 0.365, 0.34, 0.35)
    for (let s of sides) {
      const flop = s > 0
      oval(white, s * 0.195, 0.404, 0.045, 0.114, 0.306, 0.102, -s * 0.32, flop ? 0.77 : 0.24)
      oval(0xff8caf, s * 0.196, 0.418, -0.022, 0.06, 0.24, 0.056, -s * 0.32, flop ? 0.77 : 0.24)
      oval(0xffb7ae, s * 0.226, -0.084, -0.269, 0.068, 0.044, 0.026, 0, 0, -s * 0.54)
      oval(cream, s * 0.064, -0.1, -0.316, 0.091, 0.076, 0.068)
      oval(0x31cddd, s * 0.329, 0.074, 0.004, 0.071, 0.125, 0.128)
      oval(0x145274, s * 0.385, 0.074, 0.004, 0.027, 0.087, 0.087)
    }
    oval(pink, 0, -0.05, -0.38, 0.048, 0.03, 0.031)
    eyes(0.137, 0.031, -0.317, 0.93)
    block(white, 0, -0.172, -0.351, 0.063, 0.066, 0.027, 0.009)
    torus(g, finish, 0, 0.01, 0, 0.342, 0.028, 0, 0.5).userData.tint = 0x31cddd
  } else if (id === 6) {
    oval(0xff88aa, 0, 0, 0, 0.421, 0.333, 0.361)
    oval(0xffb8cc, 0, -0.051, -0.051, 0.423, 0.289, 0.35)
    for (let s of sides) {
      for (let i = -1; i < 2; i++) {
        oval(
          0xeb1557,
          s * (0.454 - 0.033 * i * i),
          i * 0.191,
          0.078,
          0.081,
          0.22,
          0.075,
          -s * (pi / 2 - i * 0.65),
          0.27,
        )
        oval(
          0xff5676,
          s * (0.522 - 0.063 * i * i),
          i * 0.235,
          0.029,
          0.052,
          0.128,
          0.047,
          -s * (pi / 2 - i * 0.65),
          0.27,
        )
      }
      oval(0xfe5385, s * 0.243, -0.082, -0.323, 0.075, 0.041, 0.031, 0, 0, -s * 0.45)
      oval(0xffd6d1, s * 0.115, 0.19, 0.279, 0.044, 0.056, 0.035, 0, 0, s * 0.3)
      oval(0xffd6d1, s * 0.224, 0.103, 0.276, 0.027, 0.029, 0.026)
    }
    eyes(0.19, 0.025, -0.349, 0.91)
    smile(0, -0.031, -0.401, 0.058)
  } else if (id === 7) {
    const teal = 0x2dfffd
    block(0x333b54, 0, 0, 0, 0.786, 0.598, 0.664, 0.215)
    block(0x05bacc, 0, 0.004, -0.211, 0.73, 0.455, 0.287, 0.132)
    block(0x081123, 0, 0.004, -0.245, 0.719, 0.441, 0.284, 0.124)
    for (let s of sides) {
      block(teal, s * 0.145, 0.028, -0.389, 0.07, 0.16, 0.022, 0.011)
      g.children.at(-1).userData.lid = { x: s * 0.145, y: 0.028, s }
      line(0x16182a, 0.164, [s * 0.352, 0.021, 0.013], [s * 0.441, 0.021, 0.013], 0.164, 22)
      line(gold, 0.118, [s * 0.425, 0.021, 0.013], [s * 0.464, 0.021, 0.013], 0.118, 22)
      line(ink, 0.024, [s * 0.198, 0.241, 0.098], [s * 0.287, 0.456, 0.157])
      oval(teal, s * 0.287, 0.456, 0.157, 0.065, 0.065, 0.065)
    }
    block(teal, 0, -0.085, -0.388, 0.089, 0.018, 0.022, 0.006)
    for (let i = -2; i <= 2; i++)
      block(i === 2 ? 0x102036 : teal, i * 0.071, 0, 0.328, 0.048, 0.114, 0.016, 0.006)
  } else if (id === 8) {
    // Rook has swept primary feathers and iridescent indigo cheek barbs.
    const cap = 0x2b275f,
      indigo = 0x5147b9
    oval(cap, 0, 0, 0, 0.403, 0.367, 0.356)
    for (const s of sides) {
      oval(indigo, s * 0.206, -0.012, -0.19, 0.184, 0.208, 0.132, -s * 0.44, 0, -s * 0.41)
      oval(0xb5dbfd, s * 0.168, 0.021, -0.3, 0.119, 0.149, 0.06, -s * 0.39, 0, -s * 0.32)
      for (let j = 0; j < 3; j++)
        oval(
          [0x233866, 0x3554c8, 0x5bb4fb][j],
          s * (0.374 - 0.027 * j),
          0.035 - 0.071 * j,
          0.087,
          0.07,
          0.076,
          0.227,
          s * 0.25,
          -0.29,
          s * (0.5 - 0.065 * j),
        )
      oval(0x382991, s * 0.085, 0.32, 0.045, 0.088, 0.187, 0.112, -s * 0.43, 0.6)
    }
    oval(0x72d8ff, 0, 0.343, 0.14, 0.089, 0.215, 0.085, 0.24, 0.78)
    eyes(0.164, 0.027, -0.34, 1.04, true)
    oval(0xf6701c, 0, -0.123, -0.333, 0.118, 0.054, 0.126)
    oval(0xffc223, 0, -0.062, -0.352, 0.13, 0.069, 0.171, 0, 0.11)
    for (let s of sides) oval(0x963c2d, s * 0.04, -0.019, -0.459, 0.01, 0.01, 0.018)
  } else {
    // Sol's swept amber ruff catches the sun from both sides of the kart.
    const fur = 0xffaa27
    oval(0xcb3814, 0, 0.035, 0.081, 0.499, 0.476, 0.339)
    for (let j = 0; j < 15; j++) {
      const a = (2 * pi * j) / 15
      oval(
        [0xef4c14, 0xff6517, 0xf13a13][j % 3],
        0.375 * Math.sin(a),
        0.375 * Math.cos(a) + 0.034,
        0.033,
        0.126,
        0.174,
        0.197,
        -a + 0.49,
        0.15,
      )
    }
    oval(fur, 0, 0.016, -0.067, 0.379, 0.376, 0.357)
    for (const s of sides) {
      oval(fur, s * 0.307, 0.306, -0.078, 0.126, 0.14, 0.091, -s * 0.37)
      oval(0x983314, s * 0.307, 0.306, -0.146, 0.074, 0.084, 0.038, -s * 0.37)
      oval(cream, s * 0.079, -0.132, -0.382, 0.125, 0.099, 0.082)
      for (let j = 0; j < 3; j++)
        oval(
          0x8b4a23,
          s * (0.096 + 0.033 * j),
          -0.123 - 0.018 * (j % 2),
          -0.463 + j * 0.005,
          0.009,
          0.009,
          0.008,
        )
      oval(0xf44c14, s * 0.062, 0.315, -0.214, 0.065, 0.113, 0.082, -s * 0.56, 0.33)
    }
    oval(cream, 0, -0.201, -0.297, 0.136, 0.095, 0.11)
    oval(ink, 0, -0.065, -0.456, 0.068, 0.043, 0.038)
    eyes(0.163, 0.046, -0.38, 1.05, true)
  }
  const parts = g.children.map((o) => {
    o.updateMatrix()
    let geo = o.geometry
    geo.applyMatrix4(o.matrix)
    if (!geo.index) geo.setIndex(Array.from({ length: geo.attributes.position.count }, (_, i) => i))
    const p = geo.attributes.position,
      colors = new Float32Array(p.count * 3),
      blink = new Float32Array(p.count * 3),
      joy = new Float32Array(p.count * 3),
      bend = new Float32Array(p.count * 3),
      tint = new T.Color(o.userData.tint)
    for (let j = 0; j < p.count; j++) {
      const i = 3 * j,
        x = p.getX(j),
        y = p.getY(j),
        z = p.getZ(j),
        lid = o.userData.lid
      if (lid) {
        // Blink follows a curved eyelid. Lift eyebrows and widen the eyes on a win.
        const dx = x - lid.x,
          dy = y - lid.y
        if (lid.brow) {
          blink[i + 1] = -0.022
          joy[i + 1] = 0.041 - lid.s * dx * 0.56
        } else {
          blink[i + 1] = -dy * 0.88 - 0.013 + dx * dx * 4
          blink[i + 2] = -0.003
          joy[i + 1] = dy * 0.17 + 0.009
          joy[i] = dx * 0.09
        }
      } else if (o.userData.smile !== undefined) {
        joy[i] = x * 0.45
        joy[i + 1] = (y - o.userData.smile) * 0.12 + 0.012
        joy[i + 2] = -0.003
      }
      // Weighted cantilever deformation, anchored at the root of each ear, fin or crest.
      const h = Math.max(0, y - 0.307)
      const flex = [0.84, 0.38, 0.71, 0.42, 0.79, 1.32, 0.58, 0.65, 0.83, 0.22][id] * h * h
      bend[i] = flex * 0.31
      bend[i + 1] = -flex * 0.62
      bend[i + 2] = flex * 1.31
      if (id === 6 || id === 2 || id === 8) {
        const wing = Math.max(0, Math.abs(x) - 0.34)
        bend[i + 1] += 0.22 * wing
        bend[i + 2] += wing * 0.62
      }
      const value = 1 - Math.min(0.43, Math.max(0, -p.getY(j) * 1.25))
      colors[j * 3] = tint.r * value
      colors[j * 3 + 1] = tint.g * value
      colors[j * 3 + 2] = tint.b * value
    }
    faceWeights(geo, o.userData, blink, id)
    geo.setAttribute('color', new T.BufferAttribute(colors, 3))
    geo.setAttribute('blinkPose', new T.BufferAttribute(blink, 3))
    geo.setAttribute('joyPose', new T.BufferAttribute(joy, 3))
    geo.setAttribute('flexPose', new T.BufferAttribute(bend, 3))
    return geo
  })
  const out = mergeGeometries(parts)
  out.morphTargetsRelative = true
  out.morphAttributes.position = ['blinkPose', 'joyPose', 'flexPose'].map((name) => {
    const a = out.getAttribute(name)
    out.deleteAttribute(name)
    return a
  })
  parts.forEach((p) => p.dispose())
  return out
}
