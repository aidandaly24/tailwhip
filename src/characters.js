import { faceWeights, expressionShader } from './expressions.js'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { sphere, rod, box, torus, place, surface, pi, V } from './parts.js'
import { sculpture as classic } from './classic.js'

// One draw per head. The eyes use a painted highlight that follows the blink
// so the sun and HDR reflections never turn the dark ovals into mirrors.
export const finish = surface(0xffffff, 0.53, 0.012, { vertexColors: true })
finish.userData.plush = true
finish.customProgramCacheKey = () => 'tailwhip-satin-2'
// One uniform per independent rig. Materials share a shader and immutable
// meshes, so one driver's wink cannot leak onto a second driver of that type.
export function facialMaterial(motion) {
  const material = finish.clone()
  material.onBeforeCompile = (s) => {
    finish.onBeforeCompile(s)
    s.uniforms.faceMotion.value = motion
  }
  material.customProgramCacheKey = finish.customProgramCacheKey
  return material
}
finish.onBeforeCompile = (s) => {
  s.uniforms.faceMotion = { value: new T.Vector3() }
  s.vertexShader = s.vertexShader
    .replace('#include <morphtarget_vertex>', expressionShader)
    .replace(
      '#include <common>',
      '#include <common>\nattribute vec4 feature; uniform vec3 faceMotion; attribute float detail; varying float vDetail; varying vec2 vFace;',
    )
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDetail=detail; vFace=uv;')
  s.fragmentShader = s.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying float vDetail; varying vec2 vFace;')
    .replace(
      '#include <opaque_fragment>',
      `
    float rim=1.-saturate(dot(normal,normalize(vViewPosition)));
    float key=saturate(dot(normal,vec3(-.67,.64,.35)));
    vec3 warm=mix(vec3(.65,.79,1.),vec3(1.,.83,.65),key);
    outgoingLight+=.135*diffuseColor.rgb+warm*(.08+.55*key)*rim*rim;
    if(vDetail>.5&&vDetail<1.5){
      vec2 p=vFace;
      float dotLight=1.-smoothstep(.156,.225,length((p-vec2(-.28,.46))*vec2(.9,1.)));
      outgoingLight=vec3(.016,.009,.016)+vec3(.024,.013,.012)*max(0.,p.y)+vec3(2.7,2.6,2.5)*dotLight+totalSpecular*.058;
    }else if(vDetail>1.5&&vDetail<2.5){
      outgoingLight=mix(diffuseColor.rgb*.83,outgoingLight,.22);
    }else if(vDetail>2.5&&vDetail<3.5){
      outgoingLight+=diffuseColor.rgb*1.73;
    }else if(vDetail>4.5){
      vec3 n=normalize(normal);
      float pearl=pow(1.-max(0.,n.z),1.45);
      float glint=smoothstep(.94,.982,dot(n,normalize(vec3(-.4,.54,.7))));
      outgoingLight=mix(vec3(.17,.68,1.),vec3(1.,.29,.73),.4-.6*n.y)+pearl*.96+glint*2.9;
    }else if(vDetail>3.5){
      vec2 lens=vFace;
      float gleam=1.-smoothstep(.105,.135,abs(lens.x-lens.y*.78+.36));
      outgoingLight=diffuseColor.rgb*(.75+.6*lens.y)+vec3(.24,.56,.83)*gleam+.4*totalSpecular;
    }
    #include <opaque_fragment>`,
    )
}

// Facing -Z, screen right is -X. Style 0 is the main design, 1 is Classic,
// 2 the two-star alternate, 3 the gilded variant of that alternate.
export function sculpture(id, low = false, style = 0) {
  if (style === 1 && id !== 0 && id < 10) {
    const old = classic(id, low)
    old.setAttribute('detail', new T.Uint8BufferAttribute(new Uint8Array(old.attributes.position.count), 1))
    return old
  }
  const g = new T.Group(),
    sides = [-1, 1],
    ace = style >= 2,
    champ = style === 3
  const ink = 0x1d1421,
    dark = 0x16192a,
    cream = 0xfff4d9,
    white = 0xfffdfa,
    gold = 0xffb426,
    cherry = 0xf52828,
    pink = 0xff7082
  const trim = champ ? 0xffcc39 : cream
  const color = (m, c, detail = 0) => {
    m.userData.tint = c
    m.userData.detail = detail
    return m
  }
  function oval(c, x, y, z, w, h, d, rz = 0, rx = 0, ry = 0, detail = 0) {
    const n = w > 0.29 ? (low ? 16 : 36) : w > 0.057 ? (low ? 10 : 19) : low ? 7 : 12
    const m = color(sphere(g, finish, x, y, z, w, h, d, n), c, detail)
    m.rotation.set(rx, ry, rz, 'YXZ')
    if (detail === 1 || detail === 4) {
      const { position: p, uv } = m.geometry.attributes
      for (let i = 0; i < p.count; i++) uv.setXY(i, -p.getX(i) / w, p.getY(i) / h)
    }
    return m
  }
  function line(c, r, a, b, end = r, n = 12, detail = 0) {
    return color(rod(g, finish, r, a, b, low ? 8 : n, end), c, detail)
  }
  const block = (c, x, y, z, w, h, d, r, kind = 0) => color(box(g, finish, x, y, z, w, h, d, r), c, kind)
  // Curved surfaces with continuous normals, including across the back seam.
  function patch(c, cols, rows, fn, wrap = false, detail = 0) {
    const xyz = [],
      uv = [],
      idx = [],
      colors = [],
      cache = new Map()
    const stride = wrap ? cols : cols + 1
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i < stride; i++) {
        const u = i / cols,
          v = j / rows
        let [x, y, z, hue = c] = fn(u, v)
        xyz.push(x, y, z)
        uv.push(u, v)
        if (!cache.has(hue)) cache.set(hue, new T.Color(hue))
        const col = cache.get(hue)
        colors.push(col.r, col.g, col.b)
        if (j < rows && i < cols) {
          const a = j * stride + i,
            b = j * stride + ((i + 1) % stride)
          idx.push(a, b, a + stride, b, b + stride, a + stride)
        }
      }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    geo.setIndex(idx)
    geo.computeVertexNormals()
    const m = color(place(g, geo, finish), c, detail)
    m.userData.tones = colors
    return m
  }
  // Sweep a tapered oval along a quadratic. Axis determines the lock's broad face.
  function sweep(c, a, b, d, w, h, axis = [0, 0, 1], power = 0.74, tip = 0) {
    const p = V(...a),
      q = V(...b),
      r = V(...d),
      up = V(...axis)
    const curve = new T.QuadraticBezierCurve3(p, q, r)
    const rings = low ? 7 : 14
    const values = Array.from({ length: rings + 1 }, (_, i) => {
      const t = i / rings,
        dir = curve.getTangent(t)
      const u = up.clone().cross(dir).normalize(),
        v = dir.clone().cross(u)
      return [curve.getPoint(t), u, v]
    })
    return patch(
      c,
      low ? 8 : 14,
      rings,
      (u, v) => {
        const [pt, U, W] = values[Math.round(v * rings)]
        const s = 0.001 + Math.sin(pi * v) ** power * (1.28 - 0.63 * v),
          a = u * 2 * pi
        const here = pt
          .clone()
          .addScaledVector(U, Math.cos(a) * w * s)
          .addScaledVector(W, Math.sin(a) * h * s)
        return [...here.toArray(), tip && v > 0.68 ? tip : c]
      },
      true,
    )
  }
  function eyes(x, y, z, k = 1, brow = 0, angle = 0.31) {
    for (const s of sides) {
      const eye = oval(ink, s * x, y, z, 0.056 * k, 0.093 * k, 0.039 * k, s * brow * 0.055, 0, -s * angle, 1)
      eye.userData.lid = { x: s * x, y, s }
      if (brow) {
        const tilt = brow * (s < 0 ? 0.04 : 0.018),
          a = y + (0.114 + (s > 0 ? 0.007 : 0)) * k
        const m = sweep(
          ink,
          [s * (x - 0.073 * k), a - tilt, z - 0.012],
          [s * (x + 0.013), a + (s > 0 ? 0.042 : 0.025), z - 0.019],
          [s * (x + 0.084 * k), a + tilt - (s > 0 ? 0.014 : 0), z + 0.046],
          0.018,
          0.014,
          [0, 0, 1],
          0.55,
        )
        m.userData.lid = { x: s * x, y, s, brow: true }
        m.userData.detail = 2
      }
    }
  }
  // Mouth painted on a curved patch conforming to the muzzle. Keep a small offset
  // between the inner smile and tongue so it reads at both detail levels.
  function mouth(x, y, width, lift, gap, depth, tilt = 0) {
    const piece = (tongue) => {
      const m = patch(
        tongue ? 0xff5963 : gap > 0.02 ? 0x44111f : ink,
        low ? 14 : 26,
        low ? 4 : 8,
        (u, v) => {
          const t = (u * 2 - 1) * (tongue ? 0.7 : 1)
          const xx = x + t * width
          const upper = y + lift * t * t + tilt * t
          const lower = upper - gap * Math.pow(1 - t * t, 0.82)
          const yy = tongue
            ? lower + 0.45 * gap * (1 - (t / 0.7) ** 2) * (1 - v)
            : upper + (lower - upper) * v
          return [xx, yy, depth(xx, yy) - (tongue ? 0.012 : 0.008)]
        },
        false,
        2,
      )
      m.userData.smile = y
      m.userData.curve = { center: x, width, gap, depth, tilt, lift }
    }
    piece(false)
    if (gap > 0.049 && id !== 1) piece(true)
  }
  const face =
    (w, h, d, y = 0, z = 0) =>
    (X, Y) =>
      z - d * Math.sqrt(Math.max(0, 1 - (X / w) ** 2 - ((Y - y) / h) ** 2))
  function nose(y, z, w = 0.06, c = ink) {
    const m = oval(c, 0, y, z, w, w * 0.663, w * 0.7)
    const p = m.geometry.attributes.position
    for (let j = 0; j < p.count; j++) p.setX(j, p.getX(j) * (1 + (0.42 * p.getY(j)) / w))
    m.geometry.computeVertexNormals()
  }
  function band(c, y, w, d, h = 0.05, tilt = 0) {
    return patch(
      c,
      low ? 22 : 44,
      2,
      (u, v) => {
        const a = 2 * pi * u,
          yy = y + (v - 0.5) * h - tilt * Math.cos(a)
        const r = Math.sqrt(1 - (yy / 0.379) ** 2)
        return [Math.sin(a) * w * r, yy, Math.cos(a) * d * r]
      },
      true,
    )
  }
  function goggles(y, lens = 0x2099ed, frame = gold) {
    band(champ ? gold : dark, y - 0.077, 0.412, 0.415, 0.094, 0.078)
    if (champ) band(dark, y - 0.077, 0.415, 0.418, 0.035, 0.078)
    line(ink, 0.025, [-0.11, y, -0.333], [0.11, y, -0.333])
    for (const s of sides) {
      const x = 0.128 * s,
        z = -0.294
      oval(dark, x, y, z, 0.128, 0.108, 0.067, 0, 0.47, -s * 0.31)
      oval(frame, x + s * 0.009, y + 0.018, z - 0.035, 0.121, 0.1, 0.05, 0, 0.47, -s * 0.31)
      oval(lens, x + s * 0.016, y + 0.03, z - 0.061, 0.101, 0.081, 0.037, 0, 0.47, -s * 0.31, 4)
    }
  }
  // Short swept ear with a colored tip and a continuous salmon insert.
  function ear(s) {
    const stripe = s < 0 && style === 0
    patch(
      0xff5814,
      low ? 16 : 30,
      low ? 13 : 32,
      (u, t) => {
        const a = -u * 2 * pi,
          front = -Math.sin(a),
          r = 0.181 * (1 - t) ** 0.63 + 0.001
        const inside = front > 0.702 && t > 0.125 && t < 0.672
        let tone = t > 0.69 ? ink : inside ? (front > 0.9 ? 0xffab70 : 0xd74826) : 0xff5a12
        if (stripe && ((t > 0.39 && t < 0.485) || (t > 0.51 && t < 0.594))) tone = cream
        return [
          s * (0.202 + 0.158 * t ** 1.34) + r * Math.cos(a),
          0.12 + 0.459 * t,
          0.016 + t * 0.105 - front * r * 0.89 + (inside ? 0.013 : 0),
          tone,
        ]
      },
      true,
    )
  }
  function laurel(s, x, y, z) {
    for (let i = 0; i < 4; i++) {
      const a = i * 0.24
      const X = x + s * 0.31 * (Math.sin(a + 0.25) - 0.25),
        Y = y + 0.33 * (1 - Math.cos(a + 0.25))
      oval(0xffc828, X, Y, z + 0.018 * i, 0.03, 0.071, 0.022, -s * (0.2 + a * 0.73))
      if (i < 3) oval(gold, X + s * 0.037, Y - 0.048, z + 0.024 * i, 0.052, 0.024, 0.02, s * (a - 0.11))
    }
  }
  if (id === 0) {
    const red = 0xff5410
    oval(red, 0, 0.008, 0, 0.392, 0.363, 0.355)
    for (const s of sides) {
      ear(s)
      if (style === 0)
        sweep(
          cream,
          [s * 0.167, -0.18, -0.125],
          [s * 0.338, -0.189, -0.08],
          [s * 0.449, -0.09, 0.048],
          0.07,
          0.089,
        )
    }
    // A single contoured white marking flows up into the cheeks.
    const depth = face(0.405, 0.16, 0.32, -0.167, -0.082)
    const chin = oval(cream, 0, -0.167, -0.082, 0.405, 0.16, 0.32)
    const p = chin.geometry.attributes.position
    for (let j = 0; j < p.count; j++) {
      const x = Math.abs(p.getX(j)),
        y = p.getY(j),
        u = Math.max(0, y / 0.16)
      const corner = Math.pow(x / 0.405, 6)
      p.setX(j, p.getX(j) * (1 + 0.117 * corner))
      p.setY(
        j,
        y +
          0.137 * corner +
          u *
            u *
            (-0.065 - 0.035 * Math.exp(-((x - 0.127) ** 2) / 0.003) + 0.074 * Math.min(1, (x / 0.305) ** 2)),
      )
    }
    chin.geometry.computeVertexNormals()
    nose(-0.086, -0.395, 0.064)
    eyes(0.153, 0.033, -0.314, 1.08, style === 0 ? 0.91 : 0, 0.35)
    if (ace) {
      goggles(0.237, champ ? 0x274889 : 0x309eef, champ ? 0xffdd58 : gold)
      mouth(0, -0.151, 0.115, 0.012, 0.091, depth, -0.003)
    } else {
      mouth(-0.009, -0.185, 0.111, 0.036, 0.018, depth, style === 0 ? -0.014 : 0)
      if (style === 1) {
        for (const s of sides) oval(red, s * 0.046, 0.349, -0.06, 0.068, 0.081, 0.097, s * 0.16)
        for (const s of sides)
          sweep(
            ink,
            [s * 0.093, 0.142, -0.312],
            [s * 0.15, 0.207, -0.288],
            [s * 0.214, 0.143, -0.262],
            0.014,
            0.014,
          )
      } else {
        sweep(
          0xff6913,
          [0.083, 0.164, -0.322],
          [0.031, 0.354, -0.352],
          [-0.208, 0.467, -0.122],
          0.082,
          0.075,
          [0, 0, 1],
          0.76,
        )
        sweep(0xff9b19, [0.08, 0.179, -0.338], [-0.041, 0.291, -0.393], [-0.289, 0.322, -0.16], 0.053, 0.063)
        sweep(
          red,
          [0.05, 0.324, -0.138],
          [-0.075, 0.417, 0.077],
          [-0.139, 0.338, 0.199],
          0.076,
          0.06,
          [1, 0, 0],
        )
      }
    }
  } else if (id === 1) {
    const sea = 0x009fea
    oval(sea, 0, 0.014, 0.014, 0.416, 0.35, 0.386)
    oval(0xedfcff, 0, -0.128, -0.085, 0.409, 0.216, 0.385)
    oval(sea, 0, 0.058, -0.151, 0.415, 0.213, 0.366)
    const depth = face(0.409, 0.216, 0.385, -0.128, -0.085)
    mouth(0, -0.123, 0.283, 0.061, 0.118, depth, -0.009)
    for (let i = -2; i <= 2; i++) {
      const x = i * 0.081,
        y = -0.113 + 0.051 * (x / 0.27) ** 2
      const z = depth(x, y) - 0.016
      line(white, 0.04, [x, y, z], [x * 0.93, y - 0.071 + 0.005 * Math.abs(i), z + 0.009], 0.006, 10)
    }
    for (const s of sides) {
      oval(sea, s * 0.396, -0.043, 0.092, 0.065, 0.078, 0.208, s * 0.26, -0.47, s * 0.87)
      oval(0x103058, s * 0.102, 0.012, -0.497, 0.011, 0.023, 0.009, s * 0.22)
      for (let i = 0; i < 3; i++)
        oval(
          0x075079,
          s * (0.412 - i * 0.006),
          -0.02,
          0.058 * i,
          0.01,
          0.054 - i * 0.006,
          0.012,
          0.12 * s,
          0.35,
        )
    }
    // Broad swept fin, with two white racing bands visible from behind.
    patch(
      sea,
      low ? 12 : 22,
      24,
      (u, t) => {
        const a = 2 * pi * u,
          w = 0.148 * (1 - t) ** 0.71 + 0.003,
          d = 0.194 * (1 - t) ** 0.73 + 0.002
        const y = 0.25 + 0.342 * t
        const stripe = (t > 0.39 && t < 0.52) || (t > 0.57 && t < 0.69)
        return [w * Math.sin(a), y, 0.046 + 0.254 * t + d * Math.cos(a), stripe ? trim : sea]
      },
      true,
    )
    eyes(0.257, 0.073, -0.413, 0.94, 0.94, 0.57)
    if (ace) goggles(0.224, champ ? 0xf99213 : 0x233075, champ ? gold : 0x2af4ff)
  } else if (id === 2) {
    const honey = 0xffba0c
    oval(honey, 0, 0, 0, 0.396, 0.373, 0.392)
    for (const s of sides) {
      line(ink, 0.019, [s * 0.145, 0.253, 0], [s * 0.231, 0.523, -0.062])
      oval(ink, s * 0.231, 0.523, -0.062, 0.062, 0.067, 0.064)
      oval(cream, s * 0.212, 0.546, -0.116, 0.015, 0.016, 0.009)
      oval(0xff6821, s * 0.228, -0.059, -0.316, 0.052, 0.033, 0.021, 0, 0, -s * 0.66)
      oval(0xc6f1ff, s * 0.378, -0.019, 0.183, 0.099, 0.216, 0.052, -s * 0.71, 0.16, s * 0.25)
      oval(0x8bdaff, s * 0.349, -0.141, 0.177, 0.142, 0.068, 0.063, s * -0.42)
    }
    eyes(0.139, 0.014, -0.359, 1)
    mouth(0, -0.087, 0.087, 0.009, 0.11, face(0.396, 0.373, 0.392))
    goggles(0.224, ace ? 0x7448ed : 0x1484d8, champ ? 0xffdb48 : ace ? 0xffffff : gold)
    // Scarf tails bend with acceleration and steering.
    const silk = champ ? gold : ace ? 0x6546ed : cherry
    const collar = torus(g, finish, 0, -0.317, 0.012, 0.201, 0.061, 0, pi / 2, 24)
    color(collar, silk)
    for (const s of [1, -1]) {
      const t = sweep(
        silk,
        [-0.138, -0.324, 0.063],
        [-0.446, -0.273, 0.173],
        [-0.614, -0.235 + s * 0.122, 0.341],
        0.058,
        0.026,
        [0, 0, 1],
        0.38,
      )
      t.userData.silk = true
    }
    if (ace)
      for (const s of sides)
        sweep(
          trim,
          [s * 0.303, 0.152, 0.222],
          [s * 0.422, 0.24, 0.252],
          [s * 0.524, 0.266, 0.144],
          0.055,
          0.036,
        )
  } else if (id === 3) {
    const plum = 0x8830dd
    oval(plum, 0, 0.009, 0, 0.393, 0.37, 0.361)
    oval(0xc289ff, 0, -0.129, -0.283, 0.291, 0.164, 0.211)
    for (const s of sides) {
      sweep(
        cream,
        [s * 0.167, 0.127, -0.016],
        [s * 0.325, 0.33, 0.042],
        [s * 0.308, 0.544, 0.173],
        0.09,
        0.087,
        [0, 0, 1],
        0.6,
        champ ? gold : 0xff952d,
      )
      for (let i = 0; i < 3; i++)
        sweep(
          plum,
          [s * 0.213, 0.133 - i * 0.121, -0.061],
          [s * 0.352, 0.082 - i * 0.11, 0.12],
          [s * (0.493 - i * 0.019), 0.213 - i * 0.16, 0.239],
          0.117,
          0.098,
          [0, 0, 1],
          0.83,
        )
      oval(0x482366, s * 0.087, -0.079, -0.478, 0.017, 0.022, 0.012)
    }
    mouth(0, -0.191, 0.165, 0.043, 0.014, face(0.291, 0.164, 0.211, -0.129, -0.283), -0.017)
    line(cream, 0.028, [-0.11, -0.176, -0.485], [-0.091, -0.235, -0.481], 0.003)
    eyes(0.171, 0.071, -0.299, 1, 0.86)
    for (let j = 0; j < 4; j++) {
      const a = 0.46 * j
      sweep(
        ace ? (champ ? gold : 0x26d8ff) : j % 2 ? 0xff9b19 : 0xff5114,
        [0.054, 0.221 * Math.cos(a), 0.275 * Math.sin(a) - 0.23],
        [-0.01, 0.511 * Math.cos(a), 0.394 * Math.sin(a) - 0.148],
        [-0.121, 0.571 * Math.cos(a + 0.42), 0.503 * Math.sin(a + 0.42)],
        0.095,
        0.077,
        [1, 0, 0],
      )
    }
  } else if (id === 4) {
    const leaf = 0x74df35
    oval(leaf, 0, -0.012, 0, 0.437, 0.323, 0.369)
    oval(0xeaff9d, 0, -0.155, -0.074, 0.391, 0.194, 0.331)
    for (const s of sides) {
      oval(leaf, s * 0.211, 0.187, -0.085, 0.189, 0.207, 0.204)
      oval(0xfffae1, s * 0.212, 0.191, -0.214, 0.15, 0.178, 0.141)
      oval(0xff8751, s * 0.269, -0.008, -0.288, 0.068, 0.03, 0.025, 0, 0, -s * 0.54)
      for (let j = 0; j < 3; j++)
        oval(
          0x2da84e,
          s * (0.232 - j * 0.054),
          0.085 - j * 0.067,
          0.289 + j * 0.026,
          0.046 - j * 0.005,
          0.047 - j * 0.008,
          0.017,
        )
    }
    eyes(0.2, 0.201, -0.339, 1.17, 0, 0.14)
    mouth(0, -0.052, 0.148, 0.029, 0.125, (x, y) =>
      Math.min(face(0.437, 0.323, 0.369, -0.012)(x, y), face(0.391, 0.194, 0.331, -0.155, -0.074)(x, y)),
    )
    line(0x0e953a, 0.023, [0, 0.263, 0], [0, 0.447, 0.024])
    for (const s of sides)
      oval(s === 1 ? 0xa1eb14 : 0x47c31c, s * 0.095, 0.465, 0.014, 0.135, 0.053, 0.072, s * 0.54)
    for (const s of ace ? [-1, 1] : [-1]) {
      for (let j = 0; j < 5; j++) {
        const a = (j * 2 * pi) / 5
        oval(
          champ ? gold : ace ? 0xfd5173 : 0xff8b11,
          s * 0.344 + 0.076 * Math.sin(a),
          0.304 + 0.078 * Math.cos(a),
          -0.292,
          0.052,
          0.077,
          0.044,
          -a,
        )
      }
      oval(0xffde1d, s * 0.344, 0.304, -0.325, 0.042, 0.042, 0.028)
    }
  } else if (id === 5) {
    const ice = champ ? gold : ace ? 0xf35281 : 0x0fd4e6
    oval(white, 0, 0, 0, 0.364, 0.337, 0.35)
    for (const s of sides) {
      const lean = s < 0 ? 0.65 : 0.22
      oval(white, s * 0.207, 0.399, 0.049, 0.107, 0.315, 0.099, -s * lean, 0.34)
      oval(0xffacbc, s * 0.209, 0.414, -0.006, 0.064, 0.246, 0.058, -s * lean, 0.34)
      oval(0xffacab, s * 0.213, -0.074, -0.266, 0.052, 0.032, 0.027, 0, 0, -s * 0.63)
      oval(cream, s * 0.054, -0.092, -0.324, 0.067, 0.066, 0.064)
      oval(0x13304a, s * 0.337, 0.04, 0.035, 0.083, 0.162, 0.154)
      oval(ice, s * 0.377, 0.04, 0.035, 0.083, 0.155, 0.15)
      oval(0x147eab, s * 0.412, 0.04, 0.035, 0.052, 0.111, 0.11)
      for (let j = 0; j < 3; j++) {
        const m = oval(white, s * 0.464, 0.04, 0.035, 0.007, 0.087, 0.01, 0, (j * pi) / 3)
        m.userData.detail = 3
      }
      if (ace) oval(white, s * 0.362, 0.141, 0.052, 0.081, 0.083, 0.09)
    }
    const arc = torus(g, finish, 0, 0.034, 0.053, 0.343, 0.028, 0, 0.08, 32)
    color(arc, ice)
    arc.scale.y = 0.957
    nose(-0.052, -0.385, 0.042, pink)
    eyes(0.143, 0.026, -0.318, 1, 0.62)
    block(white, 0, -0.16, -0.354, 0.061, 0.057, 0.03, 0.009)
    mouth(-0.119, -0.126, 0.06, 0.029, 0.012, face(0.364, 0.337, 0.35), -0.026)
  } else if (id === 6) {
    const rose = 0xffacbf
    oval(rose, 0, 0, 0, 0.427, 0.338, 0.374)
    for (const s of sides) {
      for (let i = -1; i <= 1; i++) {
        const a = pi / 2 - i * 0.72
        oval(0xe9285c, s * (0.442 - i * i * 0.041), i * 0.185, 0.066, 0.078, 0.218, 0.073, -s * a, 0.15)
        oval(
          ace ? 0x54ddf6 : 0xff6684,
          s * (0.493 - i * i * 0.052),
          i * 0.216,
          0.028,
          0.063,
          0.154,
          0.055,
          -s * a,
          0.15,
        )
        oval(
          champ ? gold : ace ? white : 0xffbfaa,
          s * (0.55 - i * i * 0.072),
          i * 0.254,
          0.03,
          0.046,
          0.084,
          0.047,
          -s * a,
          0.15,
        )
      }
      oval(0xff457c, s * 0.245, -0.074, -0.302, 0.071, 0.041, 0.025, 0, 0, -s * 0.58)
      oval(0xffd6d1, s * 0.113, 0.19, 0.285, 0.054, 0.06, 0.024)
      oval(0xffd6d1, s * 0.221, 0.086, 0.302, 0.036, 0.035, 0.018)
    }
    eyes(0.166, 0.017, -0.339, 0.947)
    mouth(0, -0.119, 0.091, 0.049, 0.018, face(0.427, 0.338, 0.374))
    if (ace) goggles(0.213, 0x49cce8, trim)
    // The little bubbles move together in the same flex channel as the gills.
    for (const [x, y, r] of [
      [-0.26, 0.35, 0.031],
      [-0.36, 0.372, 0.053],
      [-0.262, 0.472, 0.067],
    ]) {
      const bubble = oval(0x69cde8, x, y, 0.07, r, r, r, 0, 0, 0, 5)
      bubble.userData.bubble = true
    }
  } else if (id === 7) {
    const teal = champ ? 0xffd636 : ace ? 0xff5cae : 0x31fff2
    block(0x283146, 0, 0, 0, 0.772, 0.594, 0.627, 0.18)
    block(0x087d91, 0, 0.005, -0.199, 0.749, 0.478, 0.289, 0.131)
    block(0x081223, 0, 0.005, -0.229, 0.734, 0.469, 0.29, 0.129, 2)
    for (const s of sides) {
      const x = s * 0.146
      for (const side of sides) {
        const eye = line(teal, 0.018, [x, 0.102, -0.386], [x + side * 0.065, 0.036, -0.387], 0.017, 10, 3)
        eye.userData.lid = { x, y: 0.059, s }
        oval(teal, x + side * 0.065, 0.036, -0.387, 0.017, 0.017, 0.018, 0, 0, 0, 3).userData.lid =
          eye.userData.lid
      }
      oval(teal, x, 0.102, -0.386, 0.018, 0.017, 0.018, 0, 0, 0, 3).userData.lid = { x, y: 0.059, s }
      line(0x151a2d, 0.164, [s * 0.34, 0.014, 0.012], [s * 0.441, 0.014, 0.012], 0.164, 22)
      line(ace ? trim : gold, 0.131, [s * 0.425, 0.014, 0.012], [s * 0.466, 0.014, 0.012], 0.131, 22)
      line(ink, 0.024, [s * 0.192, 0.243, 0.098], [s * 0.275, 0.438, 0.157])
      oval(teal, s * 0.275, 0.438, 0.157, 0.059, 0.059, 0.059, 0, 0, 0, 3)
    }
    for (let j = 0; j < 2; j++) oval(cream, -0.234, 0.155, -0.38, 0.008, 0.041, 0.009, (j * pi) / 2, 0, 0, 3)
    patch(
      teal,
      16,
      4,
      (u, v) => [(u - 0.5) * 0.127, -0.047 - 0.061 * v * Math.sin(u * pi) ** 0.58, -0.382],
      false,
      3,
    ).userData.smile = -0.047
    for (let j = -2; j <= 2; j++)
      block(j === 2 && !ace ? ink : teal, j * 0.075, 0, 0.316, 0.048, 0.128, 0.018, 0.006, 3)
    if (ace)
      torus(g, finish, 0, 0.513, 0.061, 0.19, 0.02, 0, pi / 2 - 0.27, 18).userData = { tint: teal, detail: 3 }
  } else if (id === 8) {
    const cap = 0x28225d,
      blue = champ ? gold : ace ? 0xff3353 : 0x1bdcec
    oval(cap, 0, 0, 0, 0.398, 0.359, 0.352)
    for (const s of sides) {
      oval(0x4d44a8, s * 0.202, -0.021, -0.184, 0.175, 0.212, 0.131, -s * 0.44, 0, -s * 0.43)
      oval(0xe2f6ff, s * 0.163, 0.016, -0.29, 0.122, 0.152, 0.066, -s * 0.5, 0, -s * 0.34)
      for (let j = 0; j < 3; j++) {
        sweep(
          [cap, 0x37328a, blue][j],
          [s * 0.271, 0.118 - j * 0.089, -0.114],
          [s * 0.391, 0.091 - j * 0.105, 0.165],
          [s * 0.475, 0.285 - j * 0.153, 0.298],
          0.089,
          0.1,
          [0, 0, 1],
        )
      }
    }
    sweep(cap, [0.046, 0.222, -0.243], [-0.07, 0.475, -0.12], [-0.165, 0.559, 0.298], 0.107, 0.116, [1, 0, 0])
    sweep(blue, [0.084, 0.236, -0.277], [0.002, 0.47, -0.216], [-0.123, 0.57, 0.272], 0.073, 0.069, [1, 0, 0])
    eyes(0.155, 0.021, -0.344, 1.04, 1.36)
    oval(0xef6312, 0, -0.137, -0.329, 0.114, 0.047, 0.128).userData.beak = true
    sweep(
      0xffb717,
      [0, -0.083, -0.29],
      [0, -0.022, -0.528],
      [0, -0.144, -0.56],
      0.064,
      0.141,
      [1, 0, 0],
      0.61,
    )
  } else if (id === 10) {
    // Miso's asymmetric markings wrap around the back, visible from the kart.
    const marmalade = champ ? gold : ace ? 0x88c959 : 0xff8126
    const soot = style === 1 ? 0xe5772e : ace ? 0x115f57 : 0x3d3036
    oval(cream, 0, -0.014, 0, 0.413, 0.338, 0.356)
    for (const s of sides) {
      const fur = s > 0 ? marmalade : soot
      oval(fur, s * 0.176, 0.13, 0.061, 0.224, 0.216, 0.301, -s * 0.47)
      sweep(fur, [s*.218,.141,0], [s*.282,.342,-.018], [s*.345,.507,.001],.183,.142,[0,0,1],.82)
      sweep(pink,[s*.238,.203,-.11],[s*.292,.323,-.134],[s*.329,.441,-.055],.093,.039)
      oval(fur,s*.194,.147,-.18,.161,.182,.124,-s*.49,0,-s*.41)
      oval(cream,s*.185,-.079,-.189,.209,.185,.152,-s*.16,0,-s*.46)
      oval(0xffac99,s*.246,-.092,-.314,.05,.024,.012,0,0,-s*.44)
      for (let j=0;j<2;j++) {
        const y=-.088-j*.052
        sweep(soot,[s*.284,y,-.287],[s*.387,y+.019,-.276],[s*.478,y+.055-j*.062,-.238],.011,.009)
      }
    }
    eyes(.156,.002,-.341,1.03)
    oval(0xc64d59,0,-.083,-.369,.039,.025,.02)
    const muzzle=face(.413,.338,.356,-.014,0)
    for(const s of sides) mouth(s*.054,-.105,.055,.04,.011,muzzle,-.014)
    if(style!==1) {
      oval(champ?gold:0xf33d3d,0,-.312,0,.257,.055,.219)
      oval(gold,0,-.333,-.223,.055,.055,.055)
    }
  } else if (id === 11) {
    // Riff sports padded headphones with an illuminated concentric earcup.
    const plumage = ace ? 0x692657 : 0x122954
    const rim = champ ? gold : ace ? 0xff895b : 0x22e7e9
    oval(plumage,0,0,0,.379,.407,.365)
    oval(white,0,-.132,-.127,.343,.258,.257)
    for(const s of sides) {
      oval(white,s*.126,.014,-.225,.181,.229,.15,-s*.14,0,-s*.35)
      oval(0xff9674,s*.223,-.091,-.328,.044,.025,.02,0,0,-s*.5)
      if(style!==1) {
        oval(dark,s*.372,.008,.012,.093,.166,.156)
        oval(rim,s*.416,.008,.012,.065,.146,.137)
        oval(plumage,s*.448,.008,.012,.045,.107,.099)
        oval(rim,s*.478,.008,.012,.02,.057,.055)
      }
    }
    if(style!==1) {
      sweep(rim,[-.398,.089,.016],[-.406,.494,.016],[0,.436,.016],.048,.066,[0,0,1],.36,.036)
      sweep(rim,[.398,.089,.016],[.406,.494,.016],[0,.436,.016],.048,.066,[0,0,1],.36,.036)
    }
    eyes(.144,.01,-.367,1.1,.42)
    oval(0xea5a1f,0,-.142,-.389,.082,.048,.074).userData.beak=true
    sweep(0xffb623,[0,-.105,-.34],[0,-.048,-.469],[0,-.133,-.49],.059,.115,[1,0,0],.57)
    for(const s of sides) sweep(plumage,[0,.325,-.13],[s*.05,.421,-.174],[s*.132,.45,-.097],.057,.065)
  } else if (id === 12) {
    // Diesel has an upturned trunk, indigo ink on one ear and a tied headscarf.
    const skin = ace ? 0x5474ad : 0x8499bf
    const liner = ace ? 0x95c0de : 0xffadac
    const scarf = champ ? gold : ace ? 0xe76a31 : 0x08766f
    oval(skin,0,-.01,0,.39,.368,.371)
    for(const s of sides) {
      oval(skin,s*.38,.008,.104,.245,.348,.133,-s*.39,0,s*.35)
      oval(liner,s*.413,.018,.038,.166,.249,.099,-s*.38,0,s*.32)
      oval(skin,s*.206,-.114,-.162,.171,.17,.16)
      sweep(cream,[s*.11,-.164,-.262],[s*.21,-.305,-.494],[s*.261,-.103,-.454],.052,.053,[1,0,0],.7)
    }
    if(style!==1) {
      for(const [x,y,z,k] of [[-.46,.039,-.066,1],[-.409,.017,.245,-1]]){
        for(let j=0;j<3;j++){
          const d=y-j*.046
          sweep(0x1b3154,[x-.07,d+.036,z-.006*k],[x+.012,d-.04,z-.007*k],[x+.079,d+.022,z-.01*k],.014,.011)
        }
      }
      oval(scarf,0,.248,.022,.357,.133,.335)
      band(scarf,.205,.364,.323,.083)
      band(trim,.186,.369,.327,.014)
      for(const s of sides)sweep(scarf,[.229,.305,.085],[.371,.347,.138],[.414,.343+s*.126,.189],.069,.044)
      oval(gold,.485,-.147,-.007,.027,.029,.02)
    }
    eyes(.162,.029,-.344,1.04,.4)
    oval(skin,0,-.102,-.329,.11,.13,.102)
    const curve=new T.CubicBezierCurve3(V(0,-.056,-.336),V(-.011,-.408,-.39),V(.023,-.358,-.597),V(.096,-.232,-.58))
    patch(skin, low?12:24,low?11:26,(u,t)=>{
      const axis=curve.getTangent(t),a=u*2*pi
      const side=V(1,0,0).cross(axis).normalize()
      const r=.106-.047*t+.011*t**10-.003*Math.cos(t*12*pi)
      return curve.getPoint(t).addScaledVector(side,r*Math.sin(a)).addScaledVector(axis.clone().cross(side),r*Math.cos(a)).toArray()
    },true)
    oval(skin,.096,-.232,-.58,.074,.036,.071,-.5)
    for(const s of sides)oval(ink,.096+.025*s,-.203-.012*s,-.579,.013,.008,.018,-.5)
  } else if(id===13) {
    const tan=ace?0xd7d4ce:0xffa650, coat=ace?0x16233e:0x3d2e34
    const navy=champ?0x533d26:ace?0x502952:0x142751
    oval(coat,0,.016,0,.414,.349,.363)
    for(const s of sides){
      sweep(coat,[s*.182,.121,.044],[s*.364,.33,.057],[s*.327,.571,.035],.173,.126)
      sweep(tan,[s*.203,.18,-.067],[s*.341,.289,-.077],[s*.321,.481,-.033],.105,.046)
      oval(tan,s*.192,-.041,-.17,.218,.229,.156,-s*.36,0,-s*.3)
      oval(tan,s*.185,.141,-.26,.079,.048,.04,s*.17,0,-s*.31)
      sweep(tan,[s*.234,-.024,-.051],[s*.407,-.111,-.103],[s*.47,-.056,-.141],.108,.129)
    }
    oval(cream,0,-.15,-.281,.261,.162,.195)
    nose(-.093,-.465,.091)
    mouth(0,-.207,.119,.034,.026,face(.261,.162,.195,-.15,-.281),-.025)
    if(style===1) eyes(.16,.018,-.343,1.04,1.2)
    else {
      for(const s of sides){
        oval(gold,s*.168,.033,-.346,.149,.115,.039,-s*.2,0,-s*.38)
        oval(0x142957,s*.168,.035,-.36,.136,.1,.039,-s*.2,0,-s*.38,4).userData.lid={x:s*.168,y:.035,s}
        line(gold,.011,[s*.283,.067,-.31],[s*.39,.049,-.026])
      }
      line(gold,.014,[-.083,.073,-.37],[.083,.073,-.37])
      oval(navy,0,.292,.014,.309,.11,.315)
      oval(navy,0,.354,.047,.354,.116,.353)
      oval(ink,0,.199,-.251,.288,.041,.209,0,-.06)
      band(gold,.246,.302,.305,.018)
      oval(gold,0,.328,-.293,.062,.075,.023)
      oval(navy,0,.332,-.31,.037,.049,.013)
      oval(trim,0,.338,-.321,.019,.022,.008)
    }
  } else if(id===14) {
    const fur=ace?0xb9e8ff:0xd8e1ed, spots=ace?0x135686:0x55526c
    const gem=champ?0xff5931:ace?0xe04695:0x8043dd
    oval(fur,0,-.021,.008,.421,.352,.369)
    for(const s of sides){
      oval(spots,s*.292,.243,.016,.139,.143,.097,s*.15)
      oval(fur,s*.285,.247,-.01,.126,.127,.097)
      oval(pink,s*.282,.249,-.082,.084,.083,.035)
      oval(white,s*.177,-.094,-.19,.224,.193,.164,-s*.35,0,-s*.34)
      sweep(white,[s*.196,-.073,-.13],[s*.379,-.178,-.197],[s*.464,-.08,-.092],.102,.079)
      for (let j=0;j<3;j++) {
        const a=.8+.21*j
        oval(spots,s*.416*Math.sin(a),.032-j*.053,-.36*Math.cos(a),.031,.025,.01,s*.46,0,-s*a)
      }
      for (let j=0;j<4;j++){
        const t=.3+j*.34
        for(const h of [-.12,.026,.162]){
          const k=Math.sqrt(1-((h+.021)/.352)**2)
          oval(spots,s*.42*Math.sin(t)*k,h,.008+.37*Math.cos(t)*k,.048,.037,.014,s*.37,0,s*t)
        }
      }
      for(const j of [0,1])sweep(spots,[s*.284,-.126-j*.045,-.289],[s*.36,-.095-j*.056,-.268],[s*.454,-.092-j*.079,-.241],.008,.008)
    }
    oval(white,0,-.131,-.26,.208,.121,.132)
    eyes(.157,.012,-.357,.99,.52)
    nose(-.091,-.396,.047,0x67354e)
    mouth(0,-.157,.079,.036,.024,face(.208,.121,.132,-.131,-.26),.014)
    if(style!==1){
      band(gold,.231,.324,.278,.021)
      for(let i=-2;i<=2;i++){
        const x=i*.083,y=.281-Math.abs(i)*.024,z=-.234+.021*i*i
        oval(gold,x,y,z,.049,i?.078:.117,.023,-.23*i)
        oval(gem,x,y,z-.016,.034,i?.054:.085,.021,-.23*i)
      }
    }
  } else if(id===15) {
    const fur=ace?0x53473c:0x30293c, skin=ace?0xf6c184:0xbe9588
    const silver=ace?0xffe7b1:0x8f90aa
    oval(fur,0,-.012,.02,.454,.388,.39)
    oval(silver,0,.012,.19,.396,.336,.233)
    for(const s of sides){
      oval(fur,s*.394,.022,0,.124,.131,.088)
      oval(skin,s*.408,.021,-.049,.081,.094,.054)
      oval(skin,s*.145,.041,-.303,.172,.139,.081,-s*.4,0,-s*.42)
      sweep(silver,[s*.254,.267,-.161],[s*.426,.154,-.222],[s*.386,-.144,-.215],.082,.085)
      sweep(fur,[0,.106,-.361],[s*.163,.164,-.401],[s*.298,.199,-.258],.041,.044)
    }
    eyes(.147,.046,-.386,.88)
    oval(skin,0,-.162,-.245,.311,.201,.204)
    oval(fur,0,-.066,-.424,.105,.058,.042)
    for(const s of sides)oval(ink,s*.042,-.069,-.461,.023,.014,.009)
    mouth(0,-.19,.158,.036,.037,face(.311,.201,.204,-.162,-.245),.036)
    for(const s of [-1,0,1])sweep(fur,[s*.082,.269,-.142],[s*.131,.432,-.021],[s*.151+.043,.415,.133],.09,.077,[1,0,0])
    if(style!==1) {
      band(champ?gold:0xb53920,.212,.411,.344,.044,-.057)
      band(cream,.203,.413,.346,.01,-.057)
    }
  } else if(id===16) {
    const shell=style===1?0x34415b:champ?0xb56f14:0x171927
    const edging=ace?0x63f0ff:gold
    oval(shell,0,.012,0,.419,.423,.437)
    block(shell,0,-.156,-.068,.758,.385,.799,.16)
    for(const s of sides){
      oval(ink,s*.405,.04,-.042,.046,.103,.103)
      oval(edging,s*.437,.04,-.042,.022,.071,.071)
      for(let j=0;j<3;j++)block(ink,s*(.08+j*.043),-.238,-.47,.021,.103,.013,.004).rotation.z=s*.23
      patch(edging,low?18:40,1,(u,v)=>{
        const x=s*.091+v*.039-.0195,r=Math.sqrt(1-(x/.419)**2),a=u*pi*1.47-1.25
        return [x,.012+Math.cos(a)*r*.43,Math.sin(a)*r*.443]
      })
    }
    for(const [tint,w,h,d] of [[edging,1.37,.365,.485],[0x0b1431,1.327,.33,.493]]){
      patch(tint,low?24:46,low?6:14,(u,v)=>{
        const a=w*(u*2-1),b=(v*2-1)*h
        return [.436*Math.sin(a)*Math.cos(b),.055-.479*Math.sin(b),-.038-d*Math.cos(a)*Math.cos(b)]
      })
    }
    for (const s of sides) {
      oval(edging,s*.067,.049,-.522,.057,.096,.015,-.18,0,-s*.16,3)
      oval(ink,s*.067,.049,-.529,.028,.062,.014,-.18,0,-s*.16).userData.lid={x:s*.067,y:.049,s}
    }
  } else {
    const sun = 0xffaa27
    oval(0xdc3911, 0, 0.032, 0.082, 0.429, 0.405, 0.273)
    for (let j = 0; j < 14; j++) {
      const a = (pi * 2 * j) / 14
      oval(
        (ace ? [0xff9a13, 0xffca23, 0xf5630b] : [0xef4411, 0xff6c12, 0xff5812])[j % 3],
        0.394 * Math.sin(a),
        0.374 * Math.cos(a) + 0.034,
        0.067,
        0.138,
        0.189,
        0.259,
        -a + 0.48,
        0.15,
      )
    }
    oval(sun, 0, 0.012, -0.085, 0.377, 0.369, 0.347)
    for (const s of sides) {
      oval(sun, s * 0.296, 0.313, -0.092, 0.12, 0.131, 0.092, -s * 0.37)
      oval(0x9a3317, s * 0.296, 0.313, -0.154, 0.074, 0.083, 0.039, -s * 0.37)
    }
    oval(cream, 0, -0.143, -0.328, 0.228, 0.145, 0.144)
    const depth = face(0.228, 0.145, 0.144, -0.143, -0.328)
    nose(-0.086, -0.469)
    for (const s of sides)
      for (let j = 0; j < 3; j++) {
        const x = s * (0.113 + j * 0.025),
          y = -0.11 - 0.018 * (j % 2)
        oval(0x983515, x, y, depth(x, y) - 0.003, 0.009, 0.009, 0.009)
      }
    mouth(0, -0.19, 0.108, 0.047, 0.018, depth, -0.019)
    for (const s of sides) oval(0xf75010, s * 0.052, 0.303, -0.23, 0.059, 0.111, 0.069, -s * 0.65, 0.26)
    eyes(0.157, 0.045, -0.392, 1.05, 0.84)
    laurel(-1, -0.294, 0.095, -0.232)
    if (ace) laurel(1, 0.294, 0.095, -0.232)
  }
  // The champion trim is a real 3D laureled band visible from the chase camera.
  if (champ) {
    for (const s of sides) {
      const r = id === 9 ? 0.366 : id === 7 ? 0.326 : id === 5 ? 0.343 : 0.382
      const y0 = id === 7 ? -0.174 : -0.118
      for (let j = 0; j < 4; j++) {
        const a = 0.158 + j * 0.221
        const x = s * (0.041 + 0.303 * Math.sin(a)),
          y = y0 + 0.23 * (1 - Math.cos(a))
        const z = id === 7 ? 0.328 : id === 9 ? 0.355 - 0.057 * a : r * Math.cos(a * 0.8)
        oval(0xffbd22, x, y, z, 0.021, 0.055, 0.017, s * (a - 0.745), 0, s * a * 0.87)
        oval(
          0xffa519,
          x + s * 0.027,
          y - 0.045,
          z - 0.009,
          0.048,
          0.02,
          0.022,
          s * (a - 0.42),
          0,
          s * a * 0.87,
        )
      }
    }
  }
  const parts = g.children.map((o) => {
    o.updateMatrix()
    const geo = o.geometry
    geo.applyMatrix4(o.matrix)
    const p = geo.attributes.position,
      n = p.count
    if (!geo.index) geo.setIndex(Array.from({ length: n }, (_, i) => i))
    const colors = new Float32Array(n * 3),
      blink = new Float32Array(n * 3),
      joy = new Float32Array(n * 3),
      bend = new Float32Array(n * 3)
    const { lid, smile, tones, tint, silk, detail = 0 } = o.userData,
      c = new T.Color(tint)
    for (let j = 0; j < n; j++) {
      const i = 3 * j,
        x = p.getX(j),
        y = p.getY(j),
        z = p.getZ(j)
      if (lid) {
        const dx = x - lid.x,
          dy = y - lid.y
        if (lid.brow) {
          blink[i + 1] = -0.017
          joy[i + 1] = 0.027 - lid.s * dx * 0.43
        } else {
          blink[i + 1] = -dy * 0.91 - 0.009 + dx * dx * 4
          blink[i + 2] = -0.009
          joy[i + 1] = dy * 0.067 + 0.007
          joy[i] = dx * 0.068
        }
      } else if (smile !== undefined) {
        joy[i] = (x - (o.userData.curve?.center || 0)) * 0.075
        joy[i + 1] =
          0.021 * Math.min(1, Math.abs(x - (o.userData.curve?.center || 0)) * 8) + 0.15 * (y - smile)
        joy[i + 2] = -0.003
      }
      const h = Math.max(0, y - 0.31)
      const flex = [0.57, 0.26, 0.54, 0.28, 0.94, 0.89, 0.61, 0.42, 0.5, 0.14, 0.62, 0.36,.21,.42,.31,.12,.036][id] * h * h
      bend[i] = flex * 0.27
      bend[i + 1] = -flex * 0.47
      bend[i + 2] = flex * 1.27
      if (o.userData.bubble) {
        bend[i + 1] = 0.125
        bend[i] = -0.046
        bend[i + 2] = 0.17
      } else if (silk) {
        const k = Math.max(0, -x - 0.17)
        bend[i + 1] = k * 0.238
        bend[i + 2] = k * 0.55
      } else if ([2, 6, 8].includes(id)) {
        const wing = Math.max(0, Math.abs(x) - 0.35)
        bend[i + 1] += 0.2 * wing
        bend[i + 2] += wing * 0.55
      }
      const value = detail ? 1 : 1 - Math.min(0.285, Math.max(0, -y * 0.86))
      colors[i] = (tones ? tones[i] : c.r) * value
      colors[i + 1] = (tones ? tones[i + 1] : c.g) * value
      colors[i + 2] = (tones ? tones[i + 2] : c.b) * value
    }
    faceWeights(geo, o.userData, blink, id)
    geo.setAttribute('color', new T.BufferAttribute(colors, 3))
    geo.setAttribute('detail', new T.BufferAttribute(new Uint8Array(n).fill(detail), 1))
    for (const [name, array] of [
      ['blinkPose', blink],
      ['joyPose', joy],
      ['flexPose', bend],
    ])
      geo.setAttribute(name, new T.BufferAttribute(array, 3))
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
