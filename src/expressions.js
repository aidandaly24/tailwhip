// Static facial weights. Four bytes per vertex, no new morph textures or draws.
// w encodes the side and feature; xyz give mouth displacement or lid controls.
import { Int8BufferAttribute } from 'three'
const clamp = (x) => Math.min(1, Math.max(0, x))
export const ramp = (x) => {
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

// The driver looks first, then releases only the glove facing the other
// kart. All targets are local to that shoulder's side and mirrored by the
// rig. Work from elapsed race time so even a backwards seek has one pose.
export function passPose(out, id, t, won, strength) {
  out.weight = out.lift = out.wink = out.roll = out.tilt = out.open = out.turn = 0
  if (!strength || t <= 0 || t >= 1.18) return
  const w = (out.weight = strength * ramp(t / 0.21) * ramp((1.18 - t) / 0.36))
  out.lift = strength * ramp((t - (won ? 0.03 : 0.14)) / 0.24) * ramp((1.08 - t) / 0.27)
  const hand = out.hand
  if (!won) {
    // Follow the passing kart, then do a double take. The smaller drivers
    // clutch their cheeks, the flyers shake a fist, Orbit glitches in steps.
    const snap = ramp((t - 0.31) / 0.25)
    const shake = sin((t - 0.3) * (15 + id * 0.5)) * snap
    out.turn = 1.22 - 0.62 * snap + 0.34 * shake
    out.roll = -0.16 + 0.13 * shake
    out.tilt = 0.25 - 0.37 * snap
    if (id === 7) {
      const k = ramp((shake + 0.5) / 1.15)
      hand.set(0.59, 0.89 + 0.36 * k, -0.18)
      out.turn = 1.25 - 0.98 * k
      out.tilt = 0.15 - 0.34 * k
    } else if (id === 1 || id === 3 || id === 8 || id === 9) {
      hand.set(0.615 - 0.068 * shake, 1.04 + 0.18 * shake, -0.17 - 0.09 * shake)
    } else {
      hand.set(0.61 - 0.21 * snap, 1.11 + 0.13 * snap + 0.051 * shake, -0.19 - 0.16 * snap)
      out.open = 1
    }
    return
  }
  const a = (t - 0.24) * 4 * PI
  const s = sin(a),
    c = cos(a),
    flick = ramp((t - 0.36) / 0.22)
  out.turn = 2.15
  out.roll = -0.09
  out.open = 1
  switch (id) {
    case 0: // Ember taps an ear and flicks a paw out behind the kart.
      hand.set(0.47 + 0.28 * flick, 1.31 - 0.23 * flick, -0.24 + 0.37 * flick)
      out.roll = -0.22 + 0.34 * flick
      break
    case 1: // Reef cuts a fin back and forth.
      hand.set(0.59 + 0.093 * s, 1.16 + 0.13 * c, -0.05 + 0.25 * s)
      out.tilt = 0.13 * s
      break
    case 2: // Zippy traces a tiny, frantic figure eight.
      hand.set(0.614 - 0.062 * sin(2 * a), 1.14 + 0.146 * sin(2 * a), 0.14 * sin(4 * a))
      out.roll = -0.15 * c
      break
    case 3: // Cinder throws a claw high, then rakes it back.
      hand.set(0.52 + 0.19 * flick, 1.34 - 0.42 * flick, -0.12 + 0.38 * flick)
      out.tilt = 0.16 - 0.29 * flick
      out.open = 1 - flick
      break
    case 4: // Pip springs into two bouncy waves.
      hand.set(0.644 - 0.079 * c, 1.13 + 0.17 * c, -0.09 + 0.07 * s)
      out.tilt = 0.14 * c
      break
    case 5: // Flurry's glove sticks up like a third ear.
      hand.set(0.565 + 0.074 * s, 1.292 + 0.051 * c, -0.23)
      out.roll = -0.19 - 0.076 * s
      break
    case 6: // Bubbles blows a kiss.
      hand.set(0.52 + 0.24 * flick, 1.09 + 0.105 * s, 0.024 + 0.13 * flick)
      out.tilt = -0.18 + 0.36 * flick
      out.open = flick
      break
    case 7: {
      // Orbit salutes on a pair of sharp servo beats.
      const k = ramp((t - 0.43) / 0.09)
      hand.set(0.48 + 0.23 * k, 1.26 - 0.17 * k, -0.24 + 0.23 * k)
      out.turn = 1.81 + 0.39 * ramp((t - 0.25) / 0.11)
      out.tilt = 0.11 - 0.19 * k
      break
    }
    case 8: // Rook banks one wing into the slipstream.
      hand.set(0.721, 1.09 + 0.11 * sin(a / 2), -0.11 + 0.37 * flick)
      out.roll = 0.23 * cos(a / 2)
      break
    case 10: // Lucky cat paw.
      hand.set(.37+.04*s,1.25+.16*c,-.36+.11*s)
      out.roll = -.19 + .15*c
      out.open = .4+.38*c
      break
    case 11: // Cup one headphone and bob.
      hand.set(.47,.98+.078*c,-.062)
      out.tilt = .24*s
      out.roll = -.15
      break
    case 12: hand.set(.49+.09*s,1.05+.17*c,-.22);out.tilt=.2*c;out.open=.7;break
    case 13: hand.set(.4,.99+.33*w,-.26);out.tilt=-.18;break
    case 14: hand.set(.56+.1*c,1.29+.08*s,-.17);out.open=.95;out.roll=.24*c;break
    case 15: hand.set(.31+.14*c,1.16+.08*s,-.41);out.tilt=.17*c;break
    case 16: hand.set(.41,1.16+.085*s,-.42);out.tilt=.17*s;break
    case 9: // Sol flexes a fist twice above the shoulder.
      hand.set(0.595 + 0.05 * c, 1.17 + 0.12 * c, 0.088 - 0.09 * s)
      out.tilt = 0.12 + 0.09 * c
      out.open = 0
      break
  }
  if (id === 0 || id === 2 || id === 5 || id === 6)
    out.wink = w * ramp((t - 0.34) / 0.084) * ramp((0.66 - t) / 0.13)
}

// Match the initial 0.48–1.11 s podium jump. Everyone gets an entrance,
// then the podium returns to waves or the earned mastery choreography.
const crouchL = { x: -0.36, y: 0.54, z: -0.29 },
  crouchR = { ...crouchL, x: 0.36 }
function entrance(out, id, t, stand) {
  const w = (out.weight = ramp(t / 0.29) * ramp((1.46 - t) / 0.32))
  const left = out.left,
    right = out.right
  const spring = ramp((t - 0.33) / 0.29)
  const a = 2 * PI * (t - 0.46),
    s = sin(a),
    c = cos(a)
  if (stand > 0) {
    const recover = ramp((t - 0.71) / 0.38)
    const side = stand === 1 ? 1 : -1
    out.shock = w * (1 - recover)
    out.turn = side * (0.94 - 0.83 * recover)
    out.tilt = 0.17 - 0.28 * recover
    if (stand === 1) {
      // Silver can't believe it, then gives the winner a friendly salute.
      left.set(-0.45 - 0.17 * recover, 0.97 + 0.29 * recover, -0.27)
      right.set(0.45, 1.11 - 0.59 * recover, -0.27)
      out.bank = 0.11 * c
    } else {
      // Bronze throws both hands out, then claps for the winner.
      const close = recover * (0.5 + 0.5 * cos((t - 1.09) * 21))
      const x = 0.66 - 0.31 * recover - 0.261 * close
      left.set(-x, 0.92 - 0.16 * recover, -0.18 - 0.29 * recover)
      right.set(x, 0.92 - 0.16 * recover, -0.18 - 0.29 * recover)
      out.tilt += 0.1 * close
    }
  } else {
    switch (id) {
      case 0: // Ember twists into a one-paw sky punch.
        left.set(-0.49, 1.38, -0.12)
        right.set(0.61, 0.54 + 0.08 * c, -0.13)
        out.turn = 0.47 * c
        out.bank = -0.18 * s
        break
      case 1: // Reef carves a big crest with both fins.
        left.set(-0.64, 1.05 - 0.25 * s, -0.17 - 0.18 * c)
        right.set(0.64, 1.05 + 0.25 * s, -0.17 + 0.18 * c)
        out.bank = 0.21 * s
        break
      case 2: // Zippy keeps buzzing after the peak.
        left.set(-0.66, 1.08 + 0.16 * sin(4 * a), 0.12 * c)
        right.set(0.66, 1.08 + 0.16 * sin(4 * a), 0.12 * c)
        out.turn = 0.43 * s
        out.step = 0.059 * (1 - c)
        break
      case 3: // Cinder spreads both claws and throws the head back.
        left.set(-0.73, 1.04 + 0.18 * s, 0.066)
        right.set(0.73, 1.04 + 0.18 * s, 0.066)
        out.tilt = 0.23 * s
        out.turn = -0.25 * c
        break
      case 4: // Pip does a mid-air star jump.
        left.set(-0.76, 0.92 - 0.22 * c, -0.025)
        right.set(0.76, 0.92 - 0.22 * c, -0.025)
        out.tilt = -0.15 * c
        out.bank = 0.19 * c
        break
      case 5: // Flurry makes a high V and tilts to one side.
        left.set(-0.54, 1.31 + 0.063 * s, -0.11)
        right.set(0.54, 1.31 - 0.063 * s, -0.11)
        out.bank = -0.25 * s
        out.wink = ramp((t - 0.66) / 0.12) * ramp((1.08 - t) / 0.14)
        break
      case 6: {
        // Bubbles applauds twice in the air.
        const beat = 0.5 + 0.5 * cos(2 * a)
        left.set(-0.091 - 0.48 * beat, 0.78 + 0.22 * beat, -0.48 + 0.21 * beat)
        right.set(0.091 + 0.48 * beat, 0.78 + 0.22 * beat, -0.48 + 0.21 * beat)
        out.turn = -0.34 * s
        out.tilt = 0.19 * beat
        break
      }
      case 7: {
        // Orbit snaps from one right angle to its mirror image.
        const k = ramp((t - 0.71) / 0.14)
        left.set(-0.59, 0.62 + 0.65 * k, -0.22)
        right.set(0.59, 1.27 - 0.65 * k, -0.22)
        out.turn = 0.36 - 0.72 * k
        break
      }
      case 8: // Rook glides into a landing bow.
        left.set(-0.76, 0.99 + 0.067 * s, 0.13)
        right.set(0.76, 0.99 - 0.067 * s, 0.13)
        out.bank = 0.22 * s
        out.tilt = -0.25 * ramp((t - 0.96) / 0.23)
        break
      case 10:
        left.set(-.37,1.22+.15*s,-.34)
        right.set(.37,1.22-.15*s,-.34)
        out.bank = .19*s
        out.turn = .26*c
        break
      case 11:
        left.set(-.47,1.06,-.025)
        right.set(.72,1.16+.18*s,.1)
        out.bank = -.18*c
        out.tilt = .22*s
        break
      case 12: case 13: case 14: case 15: case 16:
        left.set(-.52-.12*c,.93+.38*s,-.29+.061*(id-14))
        right.set(.49+.14*s,1.1+.23*c,-.24)
        out.bank=.17*c
        out.turn=(id%2?-.42:.42)*s
        break
      case 9: // Sol poses with a double biceps flex.
        left.set(-0.61, 1.17 - 0.12 * c, -0.15)
        right.set(0.61, 1.17 - 0.12 * c, -0.15)
        out.tilt = 0.21 * s
        out.turn = 0.35 * c
        break
    }
    // Pull the fists in before launching. The boot and body squash are
    // applied by the stage so a camera cut samples the same anticipation.
    left.lerp(crouchL, 1 - spring)
    right.lerp(crouchR, 1 - spring)
  }
  out.wink *= w
  out.bank *= w
  out.turn *= w
  out.tilt *= w
  out.step *= w
}

// Each winner performs a two-beat phrase after landing. A shared envelope
// returns every joint to the ordinary podium pose before the loop repeats.
export function routine(out, id, time, enabled, stand = -1) {
  out.shock = out.wink = out.bank = out.turn = out.tilt = out.step = out.duck = out.weight = 0
  if (stand >= 0 && time > 0 && time < 1.46) return entrance(out, id, time, stand)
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
    case 10:
      left.set(-.39,.89+.16*s,-.39)
      right.set(.39,1.15+.17*c,-.38)
      out.turn=.38*s
      out.bank=.18*c
      out.step=.055*(1+s)
      break
    case 11:
      left.set(-.54,.95+.21*c,-.18)
      right.set(.54,.95-.21*c,-.18)
      out.bank=.23*s
      out.tilt=.16*c
      out.duck=.22*pulse
      break
    case 12:
      left.set(-.67,1.19+.22*s,-.13);right.set(.67,1.19-.22*s,-.13)
      out.turn=.42*s;out.duck=.24*pulse
      break
    case 13:
      left.set(-.49,.62,-.21);right.set(.42,1.33-.36*snap,-.19)
      out.tilt=.22*s;out.step=.05*pulse
      break
    case 14:
      left.set(-.71,1.04+.24*s,.14);right.set(.66,1.04-.22*s,.14)
      out.turn=.62*c;out.bank=.15*s;out.wink=snap
      break
    case 15:
      left.set(-.36+.21*c,.89,-.41);right.set(.36+.21*c,.87,-.41)
      out.tilt=.16*s;out.duck=.14*pulse
      break
    case 16:
      left.set(-.24,.73,-.39);right.set(.21,.76,-.47)
      out.tilt=.18*s;out.turn=.26*c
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
