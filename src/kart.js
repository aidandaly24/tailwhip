import { pilot } from './animation.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import * as T from 'three'
import { V, pi, canvas, surface, place, box, sphere, rod, torus, combine, lettering } from './parts.js'
import { palette } from './sim.js'
let tireLabel, brand, race, shade
const steel = surface(0x9ca4a8, 0.28, 0.91),
  rim = surface(0x353842, 0.25, 0.8),
  black = surface(0x14171e, 0.44, 0.29),
  carbon = surface(0x23262d, 0.49, 0.34),
  white = surface(0xf0f2ef, 0.33, 0.23),
  rubber = surface(0x191a1d, 0.81, 0.01),
  suit = surface(0x262832, 0.84, 0),
  lamp = surface(0xfb1f0a, 0.26, 0.45, { emissive: 0xff1101, emissiveIntensity: 3 }),
  light = surface(0xffffff, 0.26, 0.4, { emissive: 0xeefaff, emissiveIntensity: 2 })
function decal(g, m, x, y, z, w, h, ry = 0, rx = 0) {
  return place(g, new T.PlaneGeometry(w, h), m, x, y, z, rx, ry)
}
function livery() {
  if (brand) return
  brand = lettering('TAIL')
  race = lettering('WHIP', '#13171b')
  tireLabel = surface(0xffffff, 0.79, 0, {
    map: canvas(512, 512, (c, w, h) => {
      c.translate(256, 256)
      c.fillStyle = '#ffce5b'
      c.font = 'italic 800 42px Condensed'
      c.textAlign = 'center'
      for (let word of ['VELOCITY', 'SPORT']) {
        let step = 0.166
        c.save()
        c.rotate((-step * (word.length - 1)) / 2)
        for (let letter of word) {
          c.fillText(letter, 0, -190)
          c.rotate(step)
        }
        c.restore()
        c.rotate(pi)
      }
      c.strokeStyle = '#e6a832'
      c.lineWidth = 4
      for (let j = 0; j < 2; j++) {
        c.beginPath()
        c.arc(0, 0, 206, 0.99, 2.14)
        c.stroke()
        c.rotate(pi)
      }
    }),
    alphaTest: 0.4,
  })
  shade = new T.MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    map: canvas(128, 128, (c) => {
      let a = c.createRadialGradient(64, 64, 5, 64, 64, 63)
      a.addColorStop(0, 'rgba(0,0,0,.97)')
      a.addColorStop(0.48, 'rgba(0,0,0,.78)')
      a.addColorStop(1, 'rgba(0,0,0,0)')
      c.fillStyle = a
      c.fillRect(0, 0, 128, 128)
    }),
  })
}
function tire(front, paint, lod, hub) {
  const wheel = new T.Group(),
    r = front ? 0.243 : 0.282,
    b = front ? 0.151 : 0.19
  // Revolved slick profile, a broad contact patch with rounded shoulders
  const profile = [
    [0.58, -1],
    [0.84, -1],
    [0.93, -0.97],
    [0.99, -0.83],
    [1, -0.69],
    [1, -0.37],
    [0.986, -0.34],
    [1, -0.32],
    [1, 0.32],
    [0.986, 0.34],
    [1, 0.37],
    [1, 0.69],
    [0.99, 0.83],
    [0.93, 0.97],
    [0.84, 1],
    [0.58, 1],
  ].map(([x, y]) => new T.Vector2(x * r, y * b))
  place(wheel, new T.LatheGeometry(profile, lod ? 20 : 56), rubber, 0, 0, 0, 0, 0, -pi / 2)
  rod(wheel, rim, r * 0.6, [-b, 0, 0], [b * 0.86, 0, 0], lod ? 18 : 40)
  torus(wheel, hub, b * 0.95, 0, 0, r * 0.56, 0.011, pi / 2, 0, lod ? 16 : 40)
  if (!lod) {
    torus(wheel, black, b, 0, 0, r * 0.88, 0.002, pi / 2)
    torus(wheel, paint, b, 0, 0, r * 0.505, 0.005, pi / 2)
    decal(wheel, tireLabel, b * 1.011, 0, 0, r * 2, r * 2, pi / 2)
    for (let i = 0; i < 7; i++) {
      let a = (i * 2 * pi) / 7
      box(
        wheel,
        hub,
        b * 0.924,
        Math.cos(a) * r * 0.322,
        Math.sin(a) * r * 0.322,
        0.022,
        r * 0.5,
        0.026,
        0,
        a + 0.18,
      )
      rod(
        wheel,
        black,
        0.009,
        [b, 0.052 * Math.cos(a), 0.052 * Math.sin(a)],
        [b + 0.02, 0.052 * Math.cos(a), 0.052 * Math.sin(a)],
        6,
      )
    }
  }
  rod(wheel, black, 0.062, [b * 0.79, 0, 0], [b + 0.014, 0, 0])
  rod(wheel, hub, 0.032, [b, 0, 0], [b + 0.023, 0, 0], 6)
  return combine(wheel)
}
export function kart(id = 0, color = 0, lod = false) {
  livery()
  const group = new T.Group(),
    body = new T.Group(),
    avatar = pilot(),
    hub = surface(0x9ca4a8, 0.28, 0.83)
  const paint = surface(palette[color], 0.225, 0.3)
  const number = lettering(String([27, 5, 88, 14, 62, 33, 19, 42][id]), '#121419', '#fff', 1.72)
  group.add(body)
  body.add(avatar)
  const wheelRefs = []
  const shadow = decal(group, shade, 0, 0.022, 0, 2.95, 3.65, 0, -pi / 2)
  shadow.castShadow = false
  for (let side of [-1, 1])
    for (let front of [true, false]) {
      const g = tire(front, paint, lod, hub),
        axis = new T.Group(),
        x = side * (front ? 0.715 : 0.754),
        z = front ? -0.68 : 0.68
      axis.position.set(x, front ? 0.243 : 0.282, z)
      if (side === -1) ((g.rotation.order = 'YXZ'), (g.rotation.y = pi))
      axis.add(g)
      group.add(axis)
      wheelRefs.push({ axis, g, side, front })
      const patch = decal(group, shade, x, 0.025, z, 0.78, 0.78, 0, -pi / 2)
      patch.castShadow = false
    }
  // Chassis, seat, sculpted front fairing and splitter
  box(body, carbon, 0, 0.197, 0.0, 1.22, 0.12, 2.04, 0.045)
  box(body, black, 0, 0.405, 0.31, 0.71, 0.49, 0.58, 0.13, -0.13)
  box(body, black, 0, 0.128, -1.01, 1.57, 0.105, 0.44, 0.046)
  box(body, paint, 0, 0.225, -1.05, 1.51, 0.177, 0.338, 0.083)
  box(body, paint, 0, 0.375, -0.815, 0.56, 0.205, 0.84, 0.09, -0.34)
  box(body, white, 0, 0.472, -0.842, 0.127, 0.021, 0.76, 0.009, -0.34)
  box(body, black, 0, 0.294, -1.05, 0.68, 0.092, 0.321, 0.043)
  decal(body, brand, 0, 0.232, -1.221, 0.435, 0.134, pi)
  decal(body, number, 0, 0.512, -0.795, 0.336, 0.256, pi, -1.23)
  for (let s of [-1, 1]) {
    rod(body, steel, 0.041, [0, 0.251, -0.68], [s * 0.715, 0.251, -0.68])
    rod(body, steel, 0.029, [0, 0.331, -0.53], [s * 0.706, 0.267, -0.66])
    box(body, black, s * 0.522, 0.227, -1.207, 0.365, 0.115, 0.043, 0.02)
    box(body, light, s * 0.522, 0.246, -1.232, 0.294, 0.018, 0.021, 0.009)
    box(body, paint, s * 0.651, 0.335, -0.986, 0.208, 0.15, 0.374, 0.06, -0.17, s * 0.13)
    box(body, carbon, s * 0.623, 0.163, 0.024, 0.49, 0.086, 0.85, 0.038)
    box(body, paint, s * 0.616, 0.299, 0.016, 0.43, 0.257, 0.816, 0.094)
    box(body, white, s * 0.83, 0.287, 0.058, 0.009, 0.111, 0.59, 0.003)
    decal(body, race, s * 0.838, 0.285, -0.014, 0.36, 0.108, (s * pi) / 2)
    box(body, black, s * 0.618, 0.428, 0.083, 0.285, 0.026, 0.42, 0.012)
    for (let j = 0; j < 4; j++)
      box(body, rim, s * 0.618, 0.453, -0.071 + j * 0.093, 0.244, 0.025, 0.043, 0, -0.18)
    rod(body, steel, 0.035, [0, 0.288, 0.681], [s * 0.7, 0.285, 0.681])
    rod(body, paint, 0.042, [s * 0.4, 0.2, 0.822], [s * 0.4, 0.45, 1.01])
    // boots, legs, shoulders, forearms and gauntlets
    sphere(body, suit, s * 0.23, 0.424, -0.276, 0.153, 0.153, 0.33).rotation.x = 0.24
    rod(body, suit, 0.124, [s * 0.218, 0.397, -0.274], [s * 0.245, 0.27, -0.63])
    sphere(body, black, s * 0.239, 0.318, -0.652, 0.101, 0.136, 0.182)
  }
  // rear axle, power unit, finned head, header, twin exhausts, light bar
  box(body, rim, 0, 0.437, 0.703, 0.78, 0.39, 0.44, 0.034)
  box(body, steel, 0.079, 0.641, 0.713, 0.34, 0.078, 0.358, 0.023)
  for (let i = 0; i < 7; i++) box(body, steel, 0.08, 0.378 + i * 0.042, 0.922, 0.461, 0.014, 0.045)
  for (let s of [-1, 1]) {
    box(body, black, s * 0.368, 0.448, 0.734, 0.145, 0.324, 0.364, 0.038)
    rod(body, steel, 0.079, [s * 0.285, 0.52, 0.644], [s * 0.445, 0.569, 0.994], 16)
    rod(body, rim, 0.092, [s * 0.436, 0.569, 0.918], [s * 0.47, 0.58, 1.103], 20)
    rod(body, steel, 0.095, [s * 0.47, 0.58, 1.079], [s * 0.474, 0.58, 1.113], 20)
    rod(body, black, 0.074, [s * 0.474, 0.58, 1.11], [s * 0.475, 0.58, 1.12], 20)
    box(body, black, s * 0.29, 0.475, 0.949, 0.081, 0.443, 0.066, 0.014, -0.13)
  }
  box(body, carbon, 0, 0.195, 1.033, 1.63, 0.151, 0.17, 0.048)
  box(body, paint, 0, 0.287, 1.031, 1.57, 0.087, 0.191, 0.039)
  box(body, black, 0, 0.706, 0.931, 1.226, 0.061, 0.245, 0.024, 0.064)
  box(body, paint, 0, 0.744, 0.945, 1.227, 0.033, 0.237, 0.016, 0.064)
  for (let s of [-1, 1]) {
    box(body, paint, s * 0.611, 0.726, 0.948, 0.028, 0.149, 0.325, 0.013, 0.14)
    box(body, lamp, s * 0.465, 0.267, 1.133, 0.46, 0.033, 0.013)
  }
  decal(body, number, 0, 0.309, 1.136, 0.348, 0.219)
  decal(body, brand, 0, 0.719, 1.06, 0.391, 0.061)
  rod(body, black, 0.026, [0, 0.328, -0.63], [0, 0.716, -0.343])
  torus(body, black, 0, 0.725, -0.368, 0.194, 0.027, 0, 0.47)
  box(body, black, 0, 0.714, 0.306, 0.466, 0.455, 0.144, 0.067, -0.14)
  decal(body, brand, 0, 0.788, 0.373, 0.32, 0.106, 0, -0.14)
  rod(body, black, 0.188, [0, 0.869, 0.08], [0, 1.042, 0.08])
  combine(body)
  const details = accessories(body, paint, false)
  group.userData = { paint, avatar, hub, wheelRefs, body, ...details, number, plate: number.map, shadow }

  return group
}

// Competitors share simplified geometry. Keep separate PBR finishes for the shell,
// tires and machinery while reducing the submission cost of the full grid.
export function rival(id) {
  const group = new T.Group(),
    body = new T.Group(),
    avatar = pilot(true),
    hub = surface(0x9ca4a8, 0.28, 0.83)
  const paint = surface(palette[id], 0.25, 0.29)
  const num = lettering('' + [27, 5, 88, 14, 62, 33, 19, 42][id], '#15161b', '#fff', 1.68)
  const shadow = decal(group, shade, 0, 0.025, 0, 3.11, 3.68, 0, -pi / 2)
  shadow.castShadow = false
  function bevel(m, x, y, z, w, h, l, r = 0.045, rot = 0) {
    place(body, new RoundedBoxGeometry(w, h, l, 1, r), m, x, y, z, rot)
  }
  for (let s of [-1, 1]) {
    for (let f of [-1, 1]) {
      const r = f === 1 ? 0.277 : 0.242,
        b = f === 1 ? 0.19 : 0.15
      const profile = [
        [0.01, -1],
        [0.86, -1],
        [1, -0.79],
        [1, 0.79],
        [0.86, 1],
        [0.01, 1],
      ].map(([x, y]) => new T.Vector2(x * r, y * b))
      place(body, new T.LatheGeometry(profile, 17), rubber, s * 0.74, r, 0.67 * f, 0, 0, pi / 2)
      rod(body, hub, 0.118, [s * 0.85, r, 0.67 * f], [s * (0.75 + b), r, 0.67 * f], 12)
    }
    bevel(paint, s * 0.61, 0.281, 0.018, 0.437, 0.241, 0.77)
    bevel(lamp, s * 0.482, 0.259, 1.113, 0.449, 0.032, 0.026, 0.011)
    rod(body, steel, 0.094, [s * 0.298, 0.486, 0.659], [s * 0.446, 0.572, 1.08])
    rod(body, black, 0.068, [s * 0.446, 0.572, 1.06], [s * 0.453, 0.578, 1.096])
    rod(body, black, 0.05, [s * 0.32, 0.394, 0.821], [s * 0.32, 0.729, 0.937])
  }
  bevel(black, 0, 0.179, 0, 1.52, 0.144, 2.18)
  bevel(black, 0, 0.464, 0.591, 0.736, 0.388, 0.592)
  bevel(paint, 0, 0.261, 1.025, 1.584, 0.085, 0.154)
  bevel(paint, 0, 0.727, 0.953, 1.221, 0.071, 0.254)
  bevel(paint, 0, 0.228, -1.044, 1.53, 0.161, 0.3)
  bevel(paint, 0, 0.383, -0.807, 0.55, 0.212, 0.867, 0.065, -0.344)
  bevel(black, 0, 0.612, 0.26, 0.537, 0.507, 0.227, 0.102)
  decal(body, num, 0, 0.327, 1.126, 0.334, 0.192)
  for (let i = 0; i < 4; i++) box(body, steel, 0, 0.39 + i * 0.064, 0.896, 0.435, 0.02, 0.042)
  body.add(avatar)
  combine(body)
  group.add(body)
  const details = accessories(body, paint, true)
  group.userData = {
    paint,
    avatar,
    hub,
    wheelRefs: [],
    body,
    ...details,
    number: num,
    plate: num.map,
    shadow,
  }
  return group
}

function accessories(body, paint, low) {
  const variants = []
  for (let kind = 0; kind < 4; kind++) {
    const variant = new T.Group()
    if (kind === 1) {
      // Aero kit: blade splitter, canards, flared side intakes and a split wing.
      box(variant, carbon, 0, 0.095, -1.149, 1.738, 0.053, 0.292, 0.019)
      for (const s of [-1, 1]) {
        box(variant, paint, s * 0.818, 0.24, -1.092, 0.059, 0.291, 0.317, 0.02, -0.21)
        box(variant, paint, s * 0.498, 0.94, 0.939, 0.812, 0.061, 0.322, 0.022, 0.19)
        box(variant, carbon, s * 0.735, 0.871, 0.905, 0.038, 0.339, 0.375, 0.015, 0.17, s * 0.041, s * 0.12)
        box(variant, carbon, s * 0.891, 0.331, 0.013, 0.061, 0.241, 0.649, 0.022, 0, -s * 0.096, -s * 0.31)
      }
    } else if (kind === 2) {
      // Rally kit: brush guard, running lights, wheel arches and rear mud flaps.
      box(variant, steel, 0, 0.41, -1.174, 1.16, 0.049, 0.061, 0.014)
      for (const s of [-1, 1]) {
        for (let i = 0; i < 2; i++) {
          rod(
            variant,
            black,
            0.095,
            [s * (0.265 + i * 0.199), 0.452, -1.112],
            [s * (0.265 + i * 0.199), 0.452, -1.235],
            14,
          )
          rod(
            variant,
            light,
            0.069,
            [s * (0.265 + i * 0.199), 0.452, -1.232],
            [s * (0.265 + i * 0.199), 0.452, -1.246],
            14,
          )
        }
        box(variant, carbon, s * 0.78, 0.261, 0.999, 0.372, 0.367, 0.055, 0.02, -0.16)
        box(variant, paint, s * 0.78, 0.113, 1.049, 0.336, 0.041, 0.019)
        box(variant, paint, s * 0.76, 0.609, 0.674, 0.437, 0.069, 0.49, 0.033)
        box(variant, paint, s * 0.76, 0.53, 0.91, 0.434, 0.06, 0.196, 0.028, 0.72)
        box(variant, paint, s * 0.718, 0.542, -0.681, 0.38, 0.048, 0.485, 0.02)
        rod(variant, carbon, 0.017, [s * 0.526, 0.252, -0.697], [s * 0.587, 0.529, -0.689])
        rod(variant, carbon, 0.019, [s * 0.444, 0.429, 0.709], [s * 0.64, 0.623, 0.706])
      }
    } else if (kind === 3) {
      for (const s of [-1, 1]) {
        box(variant, paint, s * 0.603, 0.172, -1.247, 0.624, 0.054, 0.368, 0.016, -0.09)
        box(variant, carbon, s * 0.88, 0.275, -1.225, 0.048, 0.256, 0.479, 0.022, -0.11)
        box(variant, white, s * 0.692, 0.318, -1.222, 0.357, 0.032, 0.211, 0.009, -0.2)
        box(variant, paint, s * 0.683, 0.917, 0.888, 0.067, 0.47, 0.407, 0.021, 0.09)
        box(variant, white, s * 0.694, 1.018, 0.925, 0.069, 0.046, 0.342, 0.019)
        rod(variant, carbon, 0.043, [s * 0.269, 0.522, 0.8], [s * 0.238, 1.067, 0.993])
      }
      box(variant, paint, 0, 1.088, 0.934, 1.377, 0.084, 0.366, 0.03, 0.18)
      box(variant, carbon, 0, 0.937, 0.892, 1.333, 0.061, 0.244, 0.021, 0.27)
    }
    variant.visible = false
    body.add(combine(variant))
    variants.push(variant)
  }
  const flameMat = new T.MeshBasicMaterial({
    transparent: true,
    opacity: 0.8,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
  const flames = new T.Group()
  for (let s of [-1, 1]) {
    const jet = rod(flames, flameMat, 0.078, [s * 0.465, 0, 0], [s * 0.465, 0, 1.02], 12, 0.011)
    jet.castShadow = false
    if (!low) rod(flames, light, 0.045, [s * 0.465, 0, 0], [s * 0.465, 0, 0.374], 12, 0.003)
  }
  combine(flames).children.forEach((c) => (c.castShadow = false))
  flames.position.set(0, 0.581, 1.128)
  flames.visible = false
  body.add(flames)
  return { variants, flames, flameMat }
}
const hues = [0x37aaff, 0xff5021, 0xae2aff, 0x21ff98].map((c) => new T.Color(c).multiplyScalar(4.6))
const rims = [0xbbcad7, 0xffffff, 0x191723, 0xffb10c]
export function customize(group, car, appearance, paintColor, time, menu) {
  const { paint, hub, flames, flameMat, variants } = group.userData
  paint.color.set(paintColor)
  const type = appearance.wheels || 0
  hub.color.set(rims[type])
  hub.emissive.set(type === 1 ? 0x505c77 : type === 3 ? 0x542700 : 0)
  hub.roughness = type === 2 ? 0.6 : 0.24
  for (let i = 0; i < 4; i++) variants[i].visible = i === (appearance.body || 0)
  flames.visible = car.boost > 0 || (menu && !!appearance.exhaust)
  if (flames.visible) {
    const breath = 1 + Math.sin(time * 64) * 0.12 + 0.11 * Math.cos(time * 31)
    flames.scale.z = (menu ? 0.29 : 0.991) * breath
    flames.scale.y = breath
    flameMat.color.copy(hues[appearance.exhaust || 0])
    flameMat.opacity = menu ? 0.61 : 0.87
  }
}
