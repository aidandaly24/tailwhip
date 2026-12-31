import { driverGear } from './regalia.js'
import * as T from 'three'
import { racingJacket, sleeves, racingLegs, poseLegs } from './suit.js'
import { teamPatch, shoulderPatches, fitPatches } from './patches.js'
import { sculpture, facialMaterial } from './characters.js'
import { passPose, ramp, routine } from './expressions.js'
import { canReact } from './passes.js'
import { deck, canBlock, gestureDuration } from './items.js'
import { V, pi, sphere, rod, torus, box, place, combine, surface, lettering, canvas } from './parts.js'
import { clamp, ease, road, mod } from './sim.js'

// Single indexed heads with three matching morph channels, shared across all grid slots.
const heads = [new Map(), new Map()]
const avatarHeights = [1, 1.02, 0.94, 1.035, 0.97, 1, 0.97, 0.985, 0.985, 1.055, 0.98, 1.007, 1.023, 1.03, 1.002, 1.034, 1.01]
const shoulders = [0.278, 0.31, 0.236, 0.291, 0.254, 0.261, 0.254, 0.283, 0.254, 0.3, 0.252, 0.282, .31, .295, .263, .327, .278]
const helmets = [1, 1, 0.945, 0.988, 0.991, 0.986, 0.935, 0.92, 0.96, 0.896, 0.986, 0.972, .883, .92, .955, .922, .976]
const accents = [
  0xff6819, 0x21b3ff, 0xffc223, 0x9744ef, 0x71eb55, 0xfffefb, 0xff72a1, 0x34f3ff, 0x695cfb, 0xff9b14, 0xff7057, 0x2870e2, 0x13a99c, 0x174bb9, 0x9962e3, 0xbf442e, 0x151929,
]
const up = V(0, 1, 0)
const gloves = surface(0x131825, 0.51, 0.15),
  piping = surface(0xf0f5fa, 0.4, 0.24)
const ink = 0x191c29
const skins = new Map()
const rigLibrary = new Map()
const winkDrivers = [0, 2, 5, 6, 10]
const glideDrivers = [2, 3, 6, 8, 11]
const waveKeys = [0, 1, 2, 3, 4, 6, 7, 5, 8, 9, 10, 11, 12, 13, 14, 15, 16]
function headGeometry(id, low, look = 0) {
  const key = look * 32 + id
  const map = heads[+low]
  if (!map.has(key)) map.set(key, sculpture(id, low, look))
  return map.get(key)
}
function template(name, build) {
  if (!rigLibrary.has(name)) {
    const root = new T.Group()
    build(root)
    rigLibrary.set(name, combine(root))
  }
  return rigLibrary.get(name).clone()
}
function skin(id) {
  if (!skins.has(id)) skins.set(id, surface(accents[id], 0.46, 0.08))
  return skins.get(id)
}
function dress(g, id, outfit, look = 0) {
  const m = g.userData
  if (m.style === outfit && m.species === id && m.look === look) return
  m.look = look
  m.species = id
  m.style = outfit
  if (m.patch) {
    m.patch.material = teamPatch(id)
    m.patch.visible = look !== 1
  }
  m.knuckles.color.set(
    look === 1
      ? 0x131825
      : look === 3
        ? 0xffc131
        : [
            0xe94615, 0x0e89ec, 0xffb11f, 0x8c38db, 0x74c92d, 0xf1f6ff, 0xff79a7, 0x158992, 0x26205b,
            0xf19b19, 0xff9c47, 0x1597cc, 0x44c8c6, 0x222b56, 0xc4abff, 0x553142, 0xf7be26,
          ][id],
  )
  m.fabric.color.set([accents[id], 0xe7f5ff, 0x20253b, 0xf5af1c, 0x703cd6][outfit])
  const accent = [
    0x211a23, 0x10365e, 0x201529, 0xff6315, 0xf98721, 0x06b9da, 0x07898f, 0x181e25, 0x14bce6, 0xd88216, 0x412839, 0x21ffeb, 0xffbf32, 0xf9b524, 0x56e5ff, 0xfde2b8, 0xffb810,
  ]
  m.trim.color.set(
    [look === 3 ? 0xffcf49 : look === 1 ? ink : accent[id], 0x20a3d7, 0x54eadb, 0x63354a, 0x67faff][outfit],
  )
  m.trim.emissive.set(outfit === 2 ? 0x0c675e : outfit === 4 ? 0x076178 : 0)
  const theme = m.shapes
  if (m.attachments) m.attachments.visible = false
  m.attachments = theme[id]
  m.attachments.visible = true
  m.head.geometry = headGeometry(id, m.low, look)
  m.head.scale.setScalar(helmets[id])
  m.jacket.scale.x = shoulders[id] / 0.278
  m.jacket.scale.y = avatarHeights[id]
  m.band.scale.y = [0.8, 1.65, 0.96, 1.3, 1.8][outfit]
  for (const limb of m.arms) {
    limb.upper.scale.x = limb.upper.scale.z = shoulders[id] / 0.28
  }
}
function appendages(root, id) {
  const m = skin(id)
  const silver = piping
  const tail = id === 13 || id === 14 || id === 10 || id === 0 || id === 9
  if (tail) {
    const orange = id === 13 ? skin(16) : id === 14 ? silver : id === 10 ? gloves : id === 0 ? m : skin(9)
    sphere(root, orange, 0, 0.055, 0.165, 0.086, 0.094, 0.174, 12).rotation.x = -0.54
    sphere(root, orange, 0, 0.157, 0.257, 0.097, 0.195, 0.103, 12).rotation.x = 0.43
    sphere(root, id === 0 ? silver : id === 14 ? gloves : skin(0), 0, 0.294, 0.309, 0.073, 0.101, 0.079, 12).rotation.x = 0.32
  } else if (id === 11) {
    for (const s of [-1, 1]) sphere(root, gloves, .09*s, .066, .114, .094,.091,.209,12).rotation.y = .28*s
  } else if (id === 1) {
    rod(root, m, 0.075, [0, 0, -0.017], [0, 0, 0.201], 10, 0.083)
    for (const s of [-1, 1]) rod(root, m, 0.092, [0, 0, 0.157], [0, s * 0.196, 0.331], 6, 0.009)
  } else if (id === 4) {
    sphere(root, m, 0, 0.085, 0.047, 0.125, 0.098, 0.074, 12)
    for (const s of [-1, 1]) sphere(root, m, s * 0.13, 0.1, 0.073, 0.073, 0.064, 0.04, 10)
  } else if (id === 5) {
    sphere(root, silver, 0, 0.013, 0.141, 0.137, 0.137, 0.142, 16)
    for (const s of [-1, 1]) sphere(root, silver, s * 0.077, 0.024, 0.145, 0.068, 0.084, 0.085, 10)
  } else if (id === 7) {
    box(root, gloves, 0, 0.13, 0.077, 0.245, 0.14, 0.075, 0.018)
    for (let k = -1; k <= 1; k++) box(root, m, k * 0.06, 0.13, 0.123, 0.028, 0.076, 0.012)
  } else
    for (let s of [-1, 1]) {
      if (id === 2) {
        sphere(root, silver, s * 0.154, 0.172, 0.12, 0.066, 0.189, 0.046, 14).rotation.z = -s * 0.84
        sphere(root, skin(1), s * 0.147, 0.06, 0.104, 0.109, 0.066, 0.047, 10)
      } else if (id === 3) {
        for (let j = 0; j < 3; j++)
          rod(
            root,
            j ? m : skin(0),
            0.075,
            [s * 0.095, 0.094, 0.071],
            [s * (0.382 - 0.048 * j), 0.31 - 0.122 * j, 0.142],
            6,
            0.01,
          )
      } else {
        for (let j = 0; j < 3; j++) {
          const plume = sphere(
            root,
            j === 1 ? skin(id === 8 ? 1 : 6) : m,
            s * (0.13 + j * 0.056),
            0.15 - j * 0.046,
            0.051,
            0.059,
            0.154,
            0.055,
            10,
          )
          plume.rotation.z = -s * (0.47 + 0.32 * j)
        }
      }
    }
}
function arm(side, fabric, knuckles, low) {
  // Joints bind along +Y. The glove, cuff and thumb share a forearm pivot.
  return {
    side,
    ...sleeves(side, fabric, gloves, knuckles, low),
    target: V(),
    elbow: V(),
    axis: V(),
    pole: V(),
  }
}
function reach(limb, dx, dy, dz, raise) {
  const { side, upper, lower, target, elbow, axis, pole } = limb
  target.set(dx, dy, dz)
  axis.subVectors(target, upper.position)
  const d = Math.max(0.01, axis.length())
  axis.multiplyScalar(1 / d)
  // Analytic two-bone IK. The elbow pole moves outward as a fist comes up.
  pole.set(side * 0.73, -0.93 + 0.69 * raise, 0.11 + 0.27 * raise)
  pole.addScaledVector(axis, -pole.dot(axis)).normalize()
  const elbowHeight = Math.sqrt(Math.max(0.00012, 0.267 * 0.267 - d * d * 0.25))
  elbow
    .copy(upper.position)
    .addScaledVector(axis, d * 0.5)
    .addScaledVector(pole, elbowHeight)
  lower.position.copy(elbow)
  axis.subVectors(elbow, upper.position)
  upper.scale.y = axis.length() / 0.267
  upper.quaternion.setFromUnitVectors(up, axis.normalize())
  axis.subVectors(target, elbow)
  lower.scale.y = axis.length() / 0.267
  lower.quaternion.setFromUnitVectors(up, axis.normalize())
}
export function pilot(low = false, standing = false) {
  const g = new T.Group()
  const fabric = surface(0xffffff, 0.58, 0.03),
    trim = surface(ink, 0.36, 0.18)
  const faceMotion = V()
  const head = place(g, headGeometry(0, low), facialMaterial(faceMotion))
  const jacket = racingJacket(fabric, trim, piping, low)
  const band = torus(g, trim, 0, 0.924, 0.052, 0.207, 0.05, 0, pi / 2, low ? 15 : 29)
  const knuckles = surface(0xffffff, 0.54, 0.036)
  const arms = [arm(-1, fabric, knuckles, low), arm(1, fabric, knuckles, low)]
  g.add(jacket)
  for (const { lower, upper } of arms) g.add(upper, lower)
  const shapes = Array.from({ length: accents.length }, (_, id) => {
    const part = template('tail' + id, (group) => appendages(group, id))
    part.visible = false
    g.add(part)
    return part
  })
  const stance = standing ? racingLegs(fabric, trim, gloves, piping) : { boots: [] }
  if (standing) {
    g.add(stance.pants, ...stance.boots)
  }
  // Only the near driver and ceremony need open gloves. Fold the fingers
  // into the existing fist between waves without any additional race draws.
  const fingers = low
    ? null
    : template('wave', (group) => {
        for (let j = -1; j <= 1; j++) {
          const digit = sphere(
            group,
            gloves,
            j * 0.064,
            0.12 - Math.abs(j) * 0.019,
            0,
            0.036,
            0.092,
            0.042,
            10,
          )
          digit.rotation.z = -j * 0.295
        }
        sphere(group, gloves, -0.104, 0.024, 0.015, 0.043, 0.075, 0.045, 10).rotation.z = 1.03
      })
  if (fingers) {
    fingers.children[0].material = knuckles
    fingers.visible = false
    g.add(fingers)
  }
  g.userData = {
    faceMotion,
    dance: { left: V(), right: V() },
    exchange: { hand: V() },
    fingers,
    knuckles,
    patch: low ? null : shoulderPatches(g),
    ...stance,
    head,
    arms,
    jacket,
    shapes,
    fabric,
    trim,
    band,
    low,
    standing,
    lean: 0,
    joy: 0,
    nod: 0,
    deflect: 0,
    blink: 0,
  }
  return g
}
// Both mystery slots use the same anonymous helmet. Construct it only if
// someone previews a locked secret, and follow the regular driver's pose.
function mysteryHelmet() {
  const root = new T.Group()
  const shell = surface(0x273251, 0.26, 0.46)
  const gold = surface(0xffb626, 0.28, 0.33)
  sphere(root, shell, 0, 0.035, 0, 0.407, 0.408, 0.444, 44)
  box(root, shell, 0, -0.163, -0.065, 0.746, 0.394, 0.807, 0.164)
  for (const side of [-1, 1]) {
    torus(root, gold, side * 0.093, 0.036, 0, 0.395, 0.018, pi / 2, 0)
    rod(root, gloves, 0.09, [side * 0.394, 0.055, -0.045], [side * 0.423, 0.055, -0.045], 24)
    rod(root, gold, 0.059, [side * 0.42, 0.055, -0.045], [side * 0.431, 0.055, -0.045], 24)
    for (let i = 0; i < 3; i++)
      box(
        root,
        gloves,
        side * (0.065 + i * 0.044),
        -0.241,
        -0.47,
        0.022,
        0.091,
        0.012,
        0.005,
        0,
        0,
        side * 0.27,
      )
  }
  const map = canvas(1024, 256, (ctx, w, h) => {
    const gradient = ctx.createLinearGradient(0, 0, 0, h)
    gradient.addColorStop(0, '#7994bb')
    gradient.addColorStop(0.45, '#24305b')
    gradient.addColorStop(0.51, '#11162c')
    gradient.addColorStop(1, '#1b2137')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#ffe396'
    ctx.textAlign = 'center'
    ctx.font = 'italic 800 255px Condensed'
    ctx.fillText('?', w * 0.5, 218)
  })
  const lens = surface(0xffffff, 0.17, 0.24, {
    map,
    emissive: 0xffffff,
    emissiveMap: map,
    emissiveIntensity: 0.48,
  })
  for (const [m, a, b] of [
    [gold, 1.36, 0.425],
    [lens, 1.32, 0.377],
  ]) {
    const visor = new T.SphereGeometry(1, 52, 18, 1.5 * pi - a, 2 * a, pi / 2 - b, 2 * b)
    visor.scale(0.431, 0.44, m === lens ? 0.49 : 0.484)
    place(root, visor, m, 0, 0.052, -0.04)
  }
  return combine(root)
}
function openGlove(f, s, x, y, z, amount, yaw, roll) {
  if (!f || amount <= 0.38) return
  f.visible = true
  f.position.set(x, y, z)
  f.rotation.set(-0.13, yaw, roll, 'YXZ')
  const scale = ramp((amount - 0.38) / 0.62)
  f.scale.set(-s * scale, scale, scale)
}
export function animatePilot(
  g,
  car,
  id,
  outfit,
  time,
  dt,
  menu,
  stand = -1,
  _place = 0,
  far = false,
  look = car.look || 0,
  concealed = false,
  cut = false,
  reduced = false,
  seat = null,
) {
  const m = g.userData
  if (
    cut ||
    m.species !== id ||
    m.menu !== menu ||
    time < m.poseTime ||
    time - m.poseTime > 0.45 ||
    m.stand !== stand
  ) {
    m.nod = m.deflect = m.lean = m.joy = 0
    m.menu = menu
    m.stand = stand
    m.recoil = m.gaze = 0
    m.faceMotion.set(0, 0, 0)
  }
  // Snap the dampers to the sampled pose on a camera cut or paused seek.
  if (cut) dt = 1
  m.poseTime = time
  dress(g, id, outfit, look)
  const { arms, head, jacket, band, attachments } = m
  const podium = stand >= 0
  const { dance, faceMotion, exchange } = m
  routine(dance, id, time, !reduced && stand === 0 && car.gear >= 4, m.standing && !reduced ? stand : -1)
  const racing = !menu && !podium
  const wave = waveKeys[id],
    side = wave % 2 ? 1 : -1
  // The jacket takes the load first. Let the head, forearms and tail
  // follow through around the seated rig without changing any hitboxes.
  const active = racing && !far && !reduced && seat
  const sway = active ? seat.side : 0
  const surge = active ? seat.pitch : 0
  const drop = active ? seat.drop : 0
  const speed = clamp((car.v || 0) / 40, 0, 1)
  const steering = podium || menu ? 0 : car.steer || 0
  const trick = !racing || !car.trick ? 0 : Math.sin(pi * car.trick) ** 2
  const impact = !racing ? 0 : car.stun > 0 ? 1 : car.landed ? 0 : clamp((car.hit || 0) * 3, 0, 0.71)
  const kick = (m.recoil = ease(m.recoil, impact, impact > m.recoil ? 32 : 11, dt))
  const flight = racing ? clamp((car.air || 0) * 1.16, 0, 1) * (1 - kick) : 0
  const glance = racing && !reduced ? car.glance || 0 : 0
  const phase = time * (2.78 + 0.061 * id) + id * 1.831
  const pulse = Math.sin(phase)
  const tick = Math.sin(phase * 2.62)
  const bob = podium ? 0.038 * pulse : 0.011 * pulse + 0.009 * tick * speed
  const blinkCycle = mod(time + 0.301 * id, 3.31 + 0.142 * id)
  const blink = blinkCycle > 2.23 && blinkCycle < 2.41 ? Math.sin(((blinkCycle - 2.23) * pi) / 0.18) ** 2 : 0
  const boost = podium ? 0 : car.boost > 0 ? 0.92 : 0
  const h = avatarHeights[id]
  // Use simulation clocks so a scrubbed throw has the same wind-up, release
  // and follow-through as the original, even if its target is long gone.
  const free = racing && !reduced && !impact && !car.air
  const wind = free && car.gestureTime ? 1 - car.gestureTime / gestureDuration : 0
  const block = free && car.parry ? Math.sin((pi * car.parry) / 0.72) ** 2 : 0
  const link = free && car.exitPerfect && car.chain > 1 ? Math.sin((pi * car.exitPerfect) / 0.55) ** 2 : 0
  const gesture = wind && !car.parry ? Math.sin(pi * wind) ** 2 : 0
  const rear = car.gesture < 0 ? gesture : 0
  const item = deck[car.gesture - 1]
  const guard = canBlock(item) ? gesture : 0
  const shoot =
    item === 'missile' || item === 'bolt' || item === 'hook' || item === 'freeze' || item === 'bounce'
  const celebrate = Math.max(block, link)
  const otherSide = car.passSide || 0
  const stamp = car.passStart ?? Math.abs(car.passAt || 0)
  const age = time - stamp
  const won = car.passAt > 0
  // Prioritize controlling the kart, throws and counters. Ease both hands
  // back to the rim as a corner tightens, without waiting for a drift.
  const showPass = free && otherSide && !far && stamp > 0 && age < 1.18 && canReact(car)
  passPose(exchange, id, age, won, showPass ? 1 - ramp((Math.abs(steering) - 0.22) / 0.52) : 0)
  const pass = (m.cheer = won ? exchange.weight : 0)
  const acting = free && car.emoteTime ? Math.sin(pi * clamp(car.emoteTime / 1.46, 0, 1)) : 0
  const laugh = car.emote === 2 ? acting : 0
  const recoil = car.emote === 4 ? acting : 0
  const surprise = Math.max(car.emote === 3 ? acting : 0, dance.shock || (won ? 0 : exchange.weight))
  m.lean = ease(m.lean, steering * (car.drift ? 0.168 : 0.104), 10, dt)
  // Two sweeps on selection. On the rostrum, give the winner time to
  // land and recover first. Stagger the other drivers' greetings.
  const hello = menu
    ? time - (car.greetAt ?? -10)
    : podium
      ? mod(time + 5.9 - 1.48 - stand * 1.45, 5.9)
      : free && car.waveAt != null
        ? time - car.waveAt
        : -1
  const greet =
    !dance.weight && hello > 0 && hello < 1.46 ? ramp(hello / 0.3) * ramp((1.46 - hello) / 0.36) : 0
  const sweep = Math.sin((hello - 0.22) * (12.2 + (id % 3) * 0.86))
  if (m.fingers) m.fingers.visible = false
  m.joy = ease(
    m.joy,
    podium
      ? 0.96 * (1 - dance.shock)
      : surprise > 0.1
        ? 0
        : Math.max(greet, gesture, pass, trick, flight * 0.6, boost, celebrate, laugh) * (1 - kick),
    9,
    dt,
  )
  m.deflect = ease(m.deflect, Math.min(1, boost * 0.48 + speed * 0.32 + kick * 0.9 + trick * 0.42), 12, dt)
  m.nod = ease(
    m.nod,
    -kick * 0.24 - 0.088 * boost + flight * 0.11 + pass * 0.075 - guard * 0.18 + block * 0.18,
    16,
    dt,
  )
  const lean = podium
    ? 0.035 * tick
    : m.lean +
      sway * 0.058 +
      side * (trick * 0.068 + kick * 0.037 + rear * 0.084 - celebrate * 0.056) +
      otherSide * (pass * 0.049 - surprise * 0.07)
  const nod =
    bob +
    laugh * 0.045 * Math.sin(time * 22) +
    (h - 1) * 0.61 +
    flight * 0.046 +
    surprise * 0.041 +
    pass * 0.03 -
    kick * 0.062 -
    drop * 0.043
  head.position.set(lean, 1.209 + nod, 0.042 + 0.057 * boost - kick * 0.054 + surge * 0.055)
  const aim = podium
    ? 0.19 * Math.sin(phase * 0.63) + (stand === 1 ? -0.18 : stand === 2 ? 0.18 : 0)
    : menu
      ? 0.423 + 0.094 * Math.sin(phase * 0.55) + greet * 0.18
      : clamp(
          -steering * 0.45 +
            side * (gesture * 0.36 - rear * 1.69 + trick * 0.47 - celebrate * 1.1) +
            glance * 0.96 * (1 - rear),
          -1.21,
          1.21,
        )
  const gaze = aim + (-otherSide * exchange.turn - aim) * exchange.weight
  const watch = (car.speaking ? 0.34 : car.emote === 3 ? 0.78 : 0) * acting * (car.lookSide || 1)
  const tracking = (m.gaze = ease(m.gaze, gaze + watch, 14, dt))
  head.rotation.set(
    (car.speaking ? 0.068 * Math.sin(time * 13) : 0) +
      laugh * (0.135 + 0.11 * Math.sin(time * 22)) -
      recoil * 0.14 +
      (menu ? -0.041 : 0) +
      m.nod +
      0.023 * pulse +
      0.051 * trick +
      (podium ? 0.043 * tick : 0),
    (racing ? tracking : gaze) + dance.turn * 0.52,
    recoil * 0.21 +
      (car.speaking ? 0.065 * Math.cos(time * 7) : 0) -
      lean * 0.75 +
      greet * (0.095 + 0.035 * sweep) +
      (menu ? -0.056 : 0.013) * pulse +
      (podium ? 0.053 * tick : 0),
    'YXZ',
  )
  const eyes = Math.max(blink * (1 - surprise), kick)
  head.morphTargetInfluences[0] = eyes
  // The eyes lead a head turn. Blinks and winks share a lid budget.
  const wink =
    menu && winkDrivers.includes(id)
      ? side * ramp((hello - 0.42) / 0.09) * ramp((0.72 - hello) / 0.12)
      : celebrate && winkDrivers.includes(id)
        ? -side * ramp((celebrate - 0.64) / 0.3)
        : dance.wink || otherSide * exchange.wink
  const focus = racing ? -gaze : menu ? 0.42 * Math.sin(phase * 0.74) + 0.38 * greet : -gaze - dance.turn
  faceMotion.x = ease(faceMotion.x, clamp(focus, -1, 1), 20, dt)
  faceMotion.y = clamp(surprise + 0.43 * kick + 0.2 * flight, 0, 1) * (1 - eyes * 0.8)
  faceMotion.z = wink * (1 - eyes) || 0
  head.morphTargetInfluences[1] = car.speaking ? 0.55 + 0.37 * Math.sin(time * 19) : m.joy
  head.morphTargetInfluences[2] =
    m.deflect +
    (id === 2 ? 0.14 * Math.sin(phase * 3.4) : 0) +
    0.091 * tick +
    0.051 * Math.sin(phase * 4.12) +
    (podium ? 0.26 * pulse : 0)
  head.rotation.x += exchange.weight * exchange.tilt + dance.tilt + surge * 0.22 - drop * 0.147
  head.rotation.z +=
    side * (0.13 * trick + 0.13 * kick) + otherSide * exchange.weight * exchange.roll - sway * 0.14
  jacket.rotation.x = surge * 0.074
  jacket.rotation.z = -lean * 1.35
  jacket.rotation.y = racing ? tracking * (0.19 + rear * 0.24 + celebrate * 0.14) : 0
  jacket.position.y = 0.4 + (nod - (h - 1) * 0.61) * 0.6
  band.position.set(lean * 0.7, 0.917 + nod, 0.049 + surge * 0.037)
  band.rotation.x = pi / 2 - 0.071 * boost
  if (m.patch) {
    m.patch.visible = !far && look !== 1 && (menu || podium)
  }
  attachments.visible = !far
  head.visible = !concealed
  if (concealed) {
    if (!m.helmet) {
      m.helmet = mysteryHelmet()
      g.add(m.helmet)
    }
    m.helmet.position.copy(head.position)
    m.helmet.quaternion.copy(head.quaternion)
    attachments.visible = false
  }
  if (m.helmet) m.helmet.visible = concealed
  const tail = id === 13 || id === 14 || id === 10 || id === 0 || id === 9
  if (m.standing) {
    attachments.position.set(
      tail ? 0.095 : 0,
      (id === 1 ? 0.568 : tail || id === 5 ? 0.421 : 0.582) + nod * 0.37,
      0.105,
    )
    if (!m.onStage) poseLegs(g, id, 0, 0, time)
  } else {
    attachments.position.set((tail ? 0.153 : 0) - lean * 0.31, 0.757 + nod * 0.48, 0.272)
  }
  attachments.rotation.set(
    0.087 * pulse - 0.12 * speed - 0.22 * boost + kick * 0.31 - trick * 0.32 + drop * 0.36 - surge * 0.22,
    0.16 * tick -
      lean * 2 +
      0.32 * pass * tick +
      (id === 2 || id === 3 ? 0.18 * Math.sin(phase * 4) : 0) +
      sway * 0.4,
    tail ? -0.99 + 0.27 * pulse : 0.147 * tick,
  )
  for (const limb of arms) {
    const { upper, lower, side: s } = limb
    lower.visible = upper.visible = !far
    if (far) continue
    upper.position.set(s * shoulders[id] + lean * 0.69, 0.805 + nod - s * sway * 0.026, 0.013 + surge * 0.028)
    const turn = steering * s
    let x = s * 0.191 * Math.cos(.515*turn),
      y = 0.756 - 0.176 * Math.sin(.515*turn),
      z = -0.358 - 0.075 * Math.sin(.515*turn),
      raise = trick * 0.87
    if (podium) {
      // Species-specific celebration beats share the elbow solver used behind the wheel.
      const pace = phase * (wave === 2 ? 2.25 : 1.41) + s * (wave === 3 ? 1.57 : 0.27)
      const beat = 0.5 + 0.5 * Math.cos(pace)
      const both = wave === 1 || wave === 2 || wave === 3 || wave === 4
      raise = (stand === 0 ? 1 : 0.77) * (both || s === side ? 0.68 + beat * 0.32 : 0.069)
      x = s * (0.48 + 0.24 * raise + 0.05 * Math.sin(pace))
      y = 0.422 + 0.83 * raise
      z = -0.159 - 0.14 * beat
      if (wave === 2) {
        y = 0.98 + 0.145 * Math.sin(pace)
        x = s * 0.741
      }
      if (wave === 5 && s === side) {
        x = s * 0.38
        y = 1.272
        z = -0.334
      }
      if (wave === 4) {
        x = s * 0.713
        y = 0.917 + 0.16 * tick
      }
      if (wave === 6) {
        x = s * (0.448 + 0.186 * beat)
        y = 1.196 + 0.11 * tick
        z = -0.23
      }
      if (wave === 7) {
        x = s * (0.541 + 0.157 * beat)
        y = 0.97 + s * 0.285 * tick
        z = -0.291 + 0.19 * s * pulse
      }
      if (wave === 8) {
        x = s * (0.717 + 0.04 * tick)
        y = 0.94 + 0.182 * pulse
        z = 0.081
      }
      if (wave === 9) {
        x = s * (0.606 + 0.097 * beat)
        y = 1.118 + 0.087 * tick
        z = -0.141
      }
      if (car.celebrateRival && !reduced && s === side) {
        // Tap the chest and point across the podium to the other driver.
        const salute = Math.min(1, Math.max(0, 1.8 * Math.sin(phase * 0.75)))
        x = s * (0.22 + 0.46 * salute)
        y = 0.81 + 0.16 * salute + 0.032 * tick
        z = -0.31 - 0.09 * salute
      }
    } else if (m.standing && menu) {
      // Hands clear of the trouser stripes, one elbow bent toward the hip.
      const hip = s === side
      x = s * (shoulders[id] + (hip ? 0.066 : 0.122) + 0.011 * pulse)
      y = (hip ? 0.538 : 0.377) + 0.011 * pulse
      z = hip ? -0.206 : -0.093 - 0.019 * tick
      raise = hip ? 0.137 : 0
    } else {
      if (s === side) raise = Math.max(raise, gesture, celebrate)
      const spread = glideDrivers.includes(id)
      const flair = trick * (spread ? 0.25 + 0.12 * tick : side === s ? 0.08 : -0.19)
      x += (s * (0.646 + (spread ? 0.116 * trick : 0)) - x) * raise
      y += (1.216 - flair - y) * raise
      z += (-0.179 + 0.13 * trick - z) * raise
      if (s === side) {
        // The outside arm releases behind the shoulder or reaches past the
        // steering wheel. The other glove remains planted on the rim.
        if (rear) {
          x += (s * 0.65 - x) * rear
          y += (0.99 + 0.14 * Math.sin(wind * pi * 2) - y) * rear
          z += (0.29 - z) * rear
        } else if (shoot) {
          x += (s * 0.47 - x) * gesture
          y += (0.99 - y) * gesture
          z += (-0.46 - z) * gesture
        } else if (guard) {
          x += (s * 0.46 - x) * guard
          y += (0.93 - y) * guard
          z += (-0.31 - z) * guard
        }
        if (celebrate) {
          const beat = Math.sin((car.parry || car.exitPerfect) * 19 + wave * 0.61)
          const wide = spread || wave === 4
          x += (s * (wide ? 0.72 : 0.49 + 0.064 * beat) - x) * celebrate
          y += ((wide ? 1.003 : 1.234) + 0.073 * beat - y) * celebrate
          z += (0.018 + 0.11 * beat - z) * celebrate
        }
      }
      if (s === otherSide && exchange.lift) {
        const { hand, lift } = exchange
        // Swing out around the muzzle on the way up and back down.
        x += (s * (hand.x + 0.39 * (1 - lift)) - x) * lift
        y += (hand.y - y) * lift
        z += (hand.z - z) * lift
        raise = lift
        openGlove(m.fingers, s, x, y, z, exchange.open * lift, -s * 2, -s * (0.2 + 0.39 * Math.sin(age * 14)))
      }
      // A hard hit flings both gloves out before they return to the wheel.
      const brace = kick * (car.reaction === 9 ? 0.18 : 0.65)
      x += (s * 0.513 + sway * 0.13 - x) * brace
      y += (1.017 - surge * 0.15 - s * sway * 0.09 - y) * brace
      z += (-0.261 + surge * 0.13 - z) * brace
    }
    if (dance.weight) {
      const target = s < 0 ? dance.left : dance.right
      x += (target.x - x) * dance.weight
      y += (target.y - y) * dance.weight
      z += (target.z - z) * dance.weight
      raise += (clamp((target.y - 0.48) / 0.71, 0, 1) - raise) * dance.weight
    }
    if (greet > 0 && s === (menu ? 1 : side)) {
      raise += (1 - raise) * greet
      x += (s * (0.619 + 0.099 * sweep) - x) * greet
      y += (1.203 + 0.055 * Math.cos((hello - 0.22) * 12) - y) * greet
      z += (-0.247 - z) * greet
      openGlove(m.fingers, s, x, y, z, greet, menu ? 0.41 : 0, -s * (0.15 + 0.54 * sweep))
    }
    reach(limb, x, y, z, raise)
  }
  if (m.patch?.visible) fitPatches(m.patch, arms)
}
export function podiumScene(scene) {
  const root = new T.Group(),
    stage = new T.Group()
  const tones = [0xffac14, 0xa6cbd4, 0xc96a34]
  const champions = []
  const deck = surface(0x111a29, 0.41, 0.59)
  for (let i = 0; i < 3; i++) {
    const podium = new T.Group()
    const x = [0, 1.73, -1.73][i]
    const y = [1.18, 0.812, 0.57][i]
    const lip = surface(tones[i], 0.22, 0.73, { emissive: tones[i], emissiveIntensity: 0.29 })
    box(podium, deck, x, y * 0.5, 0, 1.715, y, 1.47, 0.084)
    box(podium, lip, x, y - 0.046, 0, 1.723, 0.071, 1.485, 0.022)
    for (const side of [-1, 1])
      for (let j = 0; j < 3; j++)
        box(
          podium,
          lip,
          x + side * (0.526 + j * 0.097),
          y * 0.47,
          -0.741,
          0.051,
          0.26 * y,
          0.012,
          0,
          0,
          0,
          -0.31,
        )
    place(
      podium,
      new T.PlaneGeometry(0.76, 0.36),
      lettering(String(i + 1), '#ffffff', '', 1.1),
      x,
      (y - 0.072) * 0.5,
      -0.742,
      0,
      pi,
    )
    const figure = pilot(false, true)
    figure.userData.onStage = true
    const medal = new T.Group()
    for (const sign of [-1, 1])
      rod(medal, gloves, 0.021, [0.147 * sign, 0.912, -0.164], [0, 0.636, -0.237], 7)
    rod(medal, lip, 0.093, [0, 0.64, -0.221], [0, 0.64, -0.274], 18)
    torus(medal, lip, 0, 0.64, -0.274, 0.075, 0.009, 0, 0, 18)
    figure.add(combine(medal))
    figure.position.set(x, y, 0.06)
    const contact = new T.Mesh(
      new T.CircleGeometry(0.41, 24),
      new T.MeshBasicMaterial({ color: 0x01030c, transparent: true, opacity: 0.42, depthWrite: false }),
    )
    contact.rotation.x = -pi / 2
    contact.position.set(x, y + 0.007, 0.016)
    const step = combine(podium)
    champions.push({ figure, x, y, contact, step })
    stage.add(step, contact, figure)
  }
  root.add(stage)
  const papers = new T.InstancedMesh(
    new T.PlaneGeometry(0.066, 0.103),
    new T.MeshStandardMaterial({ roughness: 0.41, metalness: 0.26, side: T.DoubleSide }),
    175,
  )
  const temp = new T.Object3D()
  for (let i = 0; i < papers.count; i++)
    papers.setColorAt(i, new T.Color([0xffc52a, 0xff6a19, 0x45f5e1, 0xfeebaa, 0xbc66ff][i % 5]))
  papers.frustumCulled = false
  root.add(papers)
  scene.add(root)
  root.visible = false
  return (ranking, seconds, dt) => {
    root.visible = !!ranking?.length
    if (!root.visible) return
    const start = road(10)
    root.position.copy(start.p)
    root.rotation.y = start.yaw
    // Center a head-to-head finish on the two occupied steps.
    stage.position.x = ranking.length === 2 ? -1.73 / 2 : 0
    for (let i = 0; i < champions.length; i++) {
      const { figure, x, y, contact, step } = champions[i],
        car = ranking[i]
      step.visible = figure.visible = contact.visible = !!car
      if (!car) continue
      const id = car.character ?? 0
      animatePilot(figure, car, id, car.outfit || 0, seconds, dt, false, i)
      const dance = figure.userData.dance
      const launch = i === 0 ? Math.max(0, seconds - 0.3) : 1.4
      const up = clamp((launch - 0.18) / (0.63 + i * 0.043), 0, 1)
      const compress = launch < 0.18 ? Math.sin((pi * launch) / 0.18) : 0
      const h = dance.step + 4 * up * (1 - up) * (i === 0 ? 0.32 : 0) * (id === 4 ? 1.39 : 1)
      contact.scale.set(1 + h * 0.5, 0.64 + h * 0.4, 1)
      contact.material.opacity = 0.48 - h * 0.96
      const landing = clamp((launch - 0.81 - i * 0.043) / 0.215, 0, 1)
      const squash = dance.duck * 10 + compress + 0.81 * Math.sin(pi * landing) ** 2
      figure.scale.set(1 + 0.024 * squash, 1 - 0.063 * squash, 1 + 0.024 * squash)
      figure.position.set(x + 0.041 * Math.sin(seconds * 3 + i), y + h, 0.06)
      figure.rotation.set(
        0.021 * Math.sin(seconds * 4 + i),
        i === 0 ? dance.turn + 0.19 * Math.sin(seconds * 2) : Math.sign(x) * 0.14,
        dance.bank + h * 0.22 * Math.sin(5 * seconds + i),
        'YXZ',
      )
      poseLegs(figure, id, h, squash, seconds)
      driverGear(figure, id, car.gear || 1, seconds, car.prestige)
    }
    for (let i = 0; i < papers.count; i++) {
      const seed = i * 137.5354,
        t = seconds + i * 0.087
      temp.position.set(
        Math.sin(seed) * 3.62 + 0.311 * Math.sin(t * 4),
        4.92 - mod(t * (1.5 + 0.41 * Math.cos(seed)), 5.5),
        0.59 + 1.32 * Math.cos(seed * 0.37) + 0.28 * Math.sin(t * 2),
      )
      temp.rotation.set(seed + t * 5, seed + t * 2, seed + t * 3)
      temp.updateMatrix()
      papers.setMatrixAt(i, temp.matrix)
    }
    papers.instanceMatrix.needsUpdate = true
  }
}

// The seven near rivals share the same sleeve and glove shapes. Keep every
// shoulder, elbow and wrist pose independent while submitting their colors
// and transforms together. The two thumbs require opposite geometry.
export function batchArms(scene, rivals) {
  const parts = new Map()
  const actors = rivals.map((kart) => {
    const avatar = kart.userData.avatar
    const limbs = []
    for (const { side, upper, lower } of avatar.userData.arms) {
      for (const joint of [upper, lower]) {
        const bindings = []
        for (const piece of joint.children) {
          const name = piece.material === gloves ? 'cuff' : joint === upper ? 'sleeve' : 'glove' + side
          if (!parts.has(name)) {
            const material = piece.material.clone()
            material.color.set(0xffffff)
            const mesh = new T.InstancedMesh(piece.geometry, material, rivals.length * 2)
            mesh.name = name
            mesh.visible = mesh.frustumCulled = false
            mesh.receiveShadow = true
            mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
            mesh.setColorAt(0, material.color)
            mesh.instanceColor.setUsage(T.DynamicDrawUsage)
            scene.add(mesh)
            parts.set(name, mesh)
          }
          bindings.push({ piece, batch: parts.get(name) })
        }
        limbs.push({ joint, bindings })
      }
    }
    return { kart, avatar, limbs }
  })
  let enabled = false
  const box = new T.Sphere()
  return (bounds) => {
    if (!bounds && !enabled) return
    if (enabled !== !!bounds) {
      enabled = !!bounds
      for (const actor of actors)
        for (const limb of actor.limbs) for (const { piece } of limb.bindings) piece.visible = !enabled
    }
    for (const mesh of parts.values()) mesh.count = 0
    if (enabled)
      for (const { kart, avatar, limbs } of actors) {
        if (!kart.visible || !avatar.visible || !limbs[0].joint.visible) continue
        avatar.updateWorldMatrix(true, false)
        box.center.set(0, 0.9, 0).applyMatrix4(avatar.matrixWorld)
        box.radius = 1.18 * avatar.matrixWorld.getMaxScaleOnAxis()
        if (!bounds.intersectsSphere(box)) continue
        for (const { joint, bindings } of limbs) {
          if (!joint.visible) continue
          joint.updateWorldMatrix(false, false)
          for (const { piece, batch } of bindings) {
            batch.setMatrixAt(batch.count, joint.matrixWorld)
            batch.setColorAt(batch.count++, piece.material.color)
          }
        }
      }
    for (const mesh of parts.values()) {
      mesh.visible = !!mesh.count
      if (mesh.visible) mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true
    }
  }
}
