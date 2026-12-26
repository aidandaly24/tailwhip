// Static facial weights. Four bytes per vertex, no new morph textures or draws.
// w encodes the side and feature; xyz give mouth displacement or lid controls.
import { Int8BufferAttribute } from 'three'
const clamp = (x) => Math.min(1, Math.max(0, x))
const ramp = (x) => {
  const t = clamp(x)
  return t * t * (3 - 2 * t)
}
const { sin, cos, PI } = Math
export function faceWeights(geo, part, blink, id) {
  const { lid, smile, curve, beak } = part
  const p = geo.attributes.position
  const w = new Int8BufferAttribute(new Int8Array(p.count * 4), 4, true)
  geo.setAttribute('feature', w)
  if (!lid && smile === undefined && !beak) return
  for (let j = 0; j < p.count; j++) {
    const x = p.getX(j),
      y = p.getY(j),
      z = p.getZ(j)
    if (lid) {
      const brow = lid.brow
      const tilt = brow ? 0.035 - lid.s * (x - lid.x) * 0.39 : (y - lid.y) * 0.22 + 0.006
      const slope = id === 7 ? 0 : id === 1 ? 0.64 : id === 4 ? 0.15 : 0.36
      w.setXYZW(j, slope, blink[j * 3 + 1] / 0.15, tilt / 0.15, lid.s * (brow ? 0.5 : 1))
    } else if (beak) {
      w.setXYZW(j, 0, -0.21 * clamp((-z - 0.31) * 7), 0, 0)
    } else if (curve) {
      // Preserve the muzzle curvature as the smile rounds into an 'oh!'.
      const { width, gap, depth, center, tilt, lift } = curve
      const u = (x - center) / width
      const dx = -(x - center) * (id === 1 ? 0.04 : 0.51)
      const upper = smile + lift * u * u + tilt * u
      const dy =
        id === 1 ? -0.008 * (1 - u * u) : smile + 0.009 - 0.028 * u * u + (y - upper) * (0.069 / gap) - y
      const dz = depth(x + dx, y + dy) - depth(x, y) - 0.003
      w.setXYZW(j, dx / 0.15, dy / 0.15, dz / 0.15, 0)
    } else w.setXYZW(j, -x * 1.5, (y - smile) * 0.65, -0.02, 0)
  }
}

export const expressionShader = `
#include <morphtarget_vertex>
if(abs(feature.w)>.1){
  float side=sign(feature.w);
  float lid=step(.75,abs(feature.w));
  float look=faceMotion.x*(.008+.012*lid);
  transformed.x+=look;
  transformed.z+=feature.x*side*look-.004*faceMotion.y;
  transformed.y+=.15*(feature.z*faceMotion.y+feature.y*max(0.,faceMotion.z*side));
} else {
  transformed+=feature.xyz*(.15*faceMotion.y);
}
`

// Each winner performs a two-beat phrase after landing. A shared envelope
// returns every joint to the ordinary podium pose before the loop repeats.
export function routine(out, id, time, enabled) {
  out.wink = out.bank = out.turn = out.tilt = out.step = out.duck = out.weight = 0
  if (!enabled) return
  const t = (((time - 1.48) % 5.9) + 5.9) % 5.9
  const w = (out.weight = ramp(t / 0.31) * ramp((2.46 - t) / 0.39))
  if (!w) return
  const a = (PI * 2 * (t - 0.27)) / 1.84
  const s = sin(a),
    c = cos(a),
    q = sin(2 * a),
    pulse = 0.5 - 0.5 * cos(2 * a)
  const snap = ramp((t - 0.44) / 0.38)
  const left = out.left,
    right = out.right
  switch (id) {
    case 0: // Ember winds up, taps the temple and points out to the crowd.
      left.set(-0.46 - 0.32 * snap, 1.32 - 0.29 * snap, -0.33 + 0.14 * snap)
      right.set(0.38 + 0.18 * snap, 0.54 + 0.65 * snap, -0.21)
      out.turn = 0.44 * (2 * snap - 1)
      out.bank = -0.13 * snap
      out.wink = -ramp((t - 0.94) / 0.12) * ramp((1.4 - t) / 0.14)
      break
    case 1: // Reef swims two alternating front-crawl strokes.
      left.set(-0.63, 0.91 + 0.36 * q, -0.09 - 0.31 * cos(2 * a))
      right.set(0.63, 0.91 - 0.36 * q, -0.09 + 0.31 * cos(2 * a))
      out.bank = 0.17 * q
      out.turn = -0.34 * cos(2 * a)
      break
    case 2: // Zippy hovers over the step, buzzing both wings in a figure eight.
      left.set(-0.71, 0.94 + 0.21 * sin(4 * a), -0.12 + 0.16 * sin(8 * a))
      right.set(0.71, 0.94 + 0.21 * sin(4 * a), -0.12 + 0.16 * sin(8 * a))
      out.step = 0.14 + 0.04 * q
      out.bank = 0.19 * s
      out.turn = 0.4 * c
      break
    case 3: // Cinder gathers heat, then throws both claws open.
      left.set(-0.13 - 0.54 * snap, 0.78 + 0.53 * snap, -0.44 + 0.29 * snap)
      right.set(0.13 + 0.54 * snap, 0.78 + 0.53 * snap, -0.44 + 0.29 * snap)
      out.duck = 0.085 * (1 - snap)
      out.tilt = 0.28 * (2 * snap - 1)
      out.turn = 0.32 * q * snap
      break
    case 4: // Pip crouches into two springing frog hops.
      left.set(-0.43 - 0.32 * pulse, 0.47 + 0.57 * pulse, -0.26)
      right.set(0.43 + 0.32 * pulse, 0.47 + 0.57 * pulse, -0.26)
      out.step = 0.24 * Math.max(0, pulse * 1.33 - 0.33)
      out.duck = 0.08 * (1 - pulse)
      out.turn = 0.38 * s
      break
    case 5: // Flurry makes a pair of long ears, then flicks one paw down.
      left.set(-0.47 - 0.09 * pulse, 1.39 - 0.51 * pulse, -0.17)
      right.set(0.47 + 0.09 * (1 - pulse), 0.88 + 0.51 * pulse, -0.17)
      out.bank = 0.15 * cos(2 * a)
      out.step = 0.066 * pulse
      out.wink = ramp((t - 1.32) / 0.15) * ramp((1.82 - t) / 0.17)
      break
    case 6: // Bubbles rocks, claps and opens a heart toward the crowd.
      left.set(-0.094 - 0.48 * pulse, 0.76 + 0.36 * pulse, -0.49 + 0.23 * pulse)
      right.set(0.094 + 0.48 * pulse, 0.76 + 0.36 * pulse, -0.49 + 0.23 * pulse)
      out.turn = 0.43 * s
      out.bank = 0.13 * c
      out.tilt = 0.11 * pulse
      break
    case 7: {
      // Orbit locks each elbow on the offbeat.
      const k = ramp((q + 0.56) / 1.12)
      left.set(-0.61, 0.52 + 0.76 * k, -0.06 - 0.29 * (1 - k))
      right.set(0.61, 1.28 - 0.76 * k, -0.06 - 0.29 * k)
      out.turn = 0.48 * (ramp((s + 0.28) / 0.56) - 0.5)
      out.tilt = 0.21 * (k - 0.5)
      out.bank = 0.08 * (2 * k - 1)
      break
    }
    case 8: // Rook folds the wings into a bow, then glides in a bank.
      left.set(-0.24 - 0.53 * snap, 0.77 + 0.22 * snap + 0.19 * snap * s, -0.4 + 0.47 * snap)
      right.set(0.24 + 0.53 * snap, 0.77 + 0.22 * snap - 0.19 * snap * s, -0.4 + 0.47 * snap)
      out.tilt = -0.29 * (1 - snap)
      out.turn = -0.34 * s
      out.bank = 0.2 * s * snap
      break
    case 9: // Sol taps the medal, roars and raises one paw.
      left.set(-0.56 - 0.12 * s, 0.9 + 0.16 * c, -0.24)
      right.set(0.07 + 0.22 * pulse + 0.32 * snap, 0.66 + 0.63 * snap, -0.41 + 0.22 * snap)
      out.tilt = 0.19 * snap
      out.turn = 0.43 * c
      out.bank = -0.09 * snap
      break
  }
  out.wink *= w
  out.bank *= w
  out.turn *= w
  out.tilt *= w
  out.step *= w
  out.duck *= w
}
