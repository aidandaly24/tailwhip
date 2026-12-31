import * as T from 'three'
import { V, box, combine, place, rod, sphere, surface, torus } from './parts.js'
import { tailPickup } from './track.js'
import { animatePilot } from './animation.js'
import { kartGear } from './regalia.js'
import { customize } from './kart.js'
import { palette } from './sim.js'
import { battleFocus } from './battle.js'
import { circle, clamp, drops, ground, maxShots, turn } from './battle-map.js'
import { sunsetKey } from './sunset-key.js'

function tailGeometry() {
  const positions = [],
    indices = [],
    colors = [],
    uv = []
  const sections = 22,
    sides = 13
  for (let i = 0; i <= sections; i++) {
    const t = i / sections,
      width = 0.17 * Math.sin(t * Math.PI) ** 0.69 * (0.58 + t) + 0.034 * (1 - t)
    for (let j = 0; j < sides; j++) {
      const a = (j * circle) / sides
      positions.push(
        width * Math.cos(a) + 0.095 * Math.sin(t * circle),
        t * 0.79,
        0.16 * t + width * Math.sin(a),
      )
      const tip = t > 0.72 + (j % 2) * 0.058
      colors.push(...(tip ? [1, 0.95, 0.69] : t < 0.18 ? [0.38, 0.038, 0.005] : [1, 0.126, 0.006]))
      uv.push(j / sides, t)
      const k = i * sides + j,
        next = i * sides + ((j + 1) % sides)
      if (i < sections) indices.push(k, k + sides, next, next, k + sides, next + sides)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

const bright = (color, power = 1) => surface(color, 0.28, 0.23, { emissive: color, emissiveIntensity: power })
function prop(type) {
  const g = new T.Group()
  const yellow = bright(0xffdc55, 1.36),
    red = bright(0xff3613, 1.22),
    dark = surface(0x161431, 0.32, 0.46)
  if (type === 1) {
    const edge = bright(0x37e6ff, 1.4)
    for (const s of [-1, 1]) {
      rod(g, edge, 0.19, [0, 0, -0.53], [s * 0.83, 0, 0.47], 10, 0.145)
      rod(g, yellow, 0.151, [s * 0.74, 0, 0.36], [s * 1.02, 0, 0.58], 10, 0.096)
    }
    sphere(g, yellow, 0, 0, -0.53, 0.24, 0.19, 0.24, 10)
  } else if (type === 2) {
    sphere(g, dark, 0, 0.32, 0, 0.7, 0.37, 0.7, 14)
    torus(g, red, 0, 0.36, 0, 0.66, 0.073, 0, Math.PI / 2, 22)
    sphere(g, red, 0, 0.61, 0, 0.29, 0.2, 0.29, 10)
    for (let j = 0; j < 6; j++) {
      const a = (j * circle) / 6
      box(g, yellow, 0.6 * Math.sin(a), 0.2, 0.6 * Math.cos(a), 0.26, 0.26, 0.6, 0, 0, a)
    }
  } else {
    torus(g, bright(0xd855ff, 2.2), 0, 0, 0, 1, 0.045, 0, Math.PI / 2, 40)
    torus(g, bright(0xfff2fa), 0, 0, 0, 0.93, 0.018, 0, Math.PI / 2, 40)
  }
  return combine(g)
}

function pool(arena, group, size) {
  const parts = group.children.map((m) => {
    const mesh = new T.InstancedMesh(m.geometry, m.material, size)
    mesh.frustumCulled = false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.count = 0
    arena.add(mesh)
    return mesh
  })
  return {
    add(o) {
      o.updateMatrix()
      for (const m of parts) if (m.count < size) m.setMatrixAt(m.count++, o.matrix)
    },
    reset() {
      for (const m of parts) m.count = 0
    },
    finish() {
      for (const m of parts) {
        m.visible = m.count > 0
        if (m.visible) m.instanceMatrix.needsUpdate = true
      }
    },
  }
}

function battleProps(arena) {
  const token = pool(arena, tailPickup().token, drops.length)
  const effects = [null, ...[1, 2, 3].map((k) => pool(arena, prop(k), maxShots))]
  const tails = new T.Group()
  place(tails, tailGeometry(), surface(0xffffff, 0.51, 0.025, { vertexColors: true }))
  const tail = pool(arena, tails, 40)
  const star = new T.Group()
  place(star, new T.OctahedronGeometry(1), bright(0xffb325, 1.66))
  const bursts = pool(arena, star, 96)
  const ring = new T.Group()
  torus(ring, bright(0xffa619), 0, 0, 0, 1, 0.042, 0, Math.PI / 2, 32)
  combine(ring)
  const halos = pool(arena, ring, 40)
  const pools = [token, tail, bursts, halos, ...effects.slice(1)]
  const o = new T.Object3D()
  const lost = []
  return (p, poses, karts, time, reduced, camera, start) => {
    if (start) lost.length = 0
    for (const pool of pools) pool.reset()
    const focus = poses[battleFocus(p).i]
    p.drops.forEach((d, i) => {
      if (d.ready > p.time) return
      // Fade the size down under the chase camera, especially during a
      // jump or while the player already holds a weapon.
      const clear = clamp((Math.hypot(focus.x - d.x, focus.z - d.z) - 1.65) / 1.5, 0, 1)
      const size = clear * (d.ready ? Math.min(1, (p.time - d.ready) * 5) : 1)
      if (!size) return
      o.position.set(d.x, d.y + 1.3 + (reduced ? 0 : 0.15 * Math.sin(i + time * 3.85)), d.z)
      o.scale.setScalar(size * 1.36)
      const yaw = Math.atan2(camera.position.x - d.x, camera.position.z - d.z)
      o.rotation.set(
        0,
        yaw + (reduced ? 0 : Math.sin(time * 2.3 + i) * 0.72),
        0.12 * Math.cos(time * 4 + i),
        'YXZ',
      )
      token.add(o)
    })
    for (const s of p.shots) {
      const { x, z, type, age } = s
      o.position.set(x, ground(x, z) + (type === 1 ? 1.28 : type === 2 ? 0.065 : 0.66), z)
      o.rotation.set(0, type === 1 ? age * 24 : s.a, type === 1 ? 0.26 : 0, 'YXZ')
      o.scale.setScalar(type === 3 ? 1.6 + age * 26 : type === 2 && age < 0.32 ? 0.5 : 1)
      effects[type].add(o)
      if (type === 2 && age >= 0.32) {
        o.position.y += 0.13
        o.scale.setScalar(1.36 + 0.12 * Math.sin(time * 7))
        halos.add(o)
      }
    }
    for (const [i, c] of p.cars.entries()) {
      const b = c.battle,
        v = poses[i],
        g = karts[i]
      if (v.tails > b.tails && !reduced)
        lost.push({ x: v.x, y: v.y + 1.14, z: v.z, t: time, side: b.tails % 2 ? -1 : 1 })
      v.tails = b.tails
      if (!g.visible) continue
      const fan = b.tails
      for (let j = 0; j < fan; j++) {
        const s = j - (fan - 1) * 0.5
        const w = reduced ? 0 : Math.sin(6.4 * time + 1.16 * j + 0.31 * i)
        o.position.set(s * 0.51, 1.02, 1.06).applyMatrix4(g.matrix)
        o.rotation.set(0.32 + (0.28 * c.v) / 32 + w * 0.052, 0, -0.75 * s + 0.09 * w + 0.16 * c.steer, 'YXZ')
        o.quaternion.premultiply(g.quaternion)
        o.scale.setScalar(b.immune && !reduced ? 0.91 + 0.095 * Math.cos(time * 14) : 1)
        tail.add(o)
      }
      if (b.ram) {
        o.position.set(v.x, v.y + 0.45, v.z)
        o.scale.setScalar(1.7 + 0.08 * Math.cos(time * 21))
        o.rotation.set(0.02, 0, 0)
        halos.add(o)
      }
    }
    for (let j = lost.length - 1; j >= 0; j--) {
      const d = lost[j],
        a = time - d.t
      if (a > 0.85 || a < 0) {
        lost.splice(j, 1)
        continue
      }
      o.position.set(d.x + a * 2 * d.side, d.y + 7.4 * a - 8 * a * a, d.z + a * 1.6)
      o.rotation.set(a * 10, 0, a * 9 * d.side)
      o.scale.setScalar(1.22 * (1 - a / 0.85))
      tail.add(o)
      for (let i = 0; i < 11; i++) {
        const r = 5.3 * a,
          angle = i * 2.4
        o.position.set(
          d.x + Math.sin(angle) * r,
          d.y + a * 2.5 - 3.6 * a * a + Math.sin(angle * 3.4) * r * 0.67,
          d.z + Math.cos(angle) * r,
        )
        o.scale.set(0.14, 0.31, 0.14).multiplyScalar(1 - a / 0.85)
        o.rotation.set(i + a * 6, angle + a * 3, i)
        bursts.add(o)
      }
    }
    for (const pool of pools) pool.finish()
  }
}

// Smooth the camera and remote render poses only. All hit tests stay
// fixed-step on the host, including a boomerang on its return trip.
function sample(p, c, dt, reset) {
  const b = c.battle
  const v = (b.pose ??= { x: b.x, y: b.y, z: b.z, a: b.a, tails: b.tails })
  const snap = reset || p.primary || Math.abs(v.x - b.x) + Math.abs(v.z - b.z) > 9
  const k = snap ? 1 : 1 - Math.exp(-23 * dt)
  const lead = snap ? 0 : Math.min(0.13, p.elapsed + 0.032) * b.speed
  v.x += (b.x + Math.sin(b.a) * lead - v.x) * k
  v.z += (b.z - Math.cos(b.a) * lead - v.z) * k
  v.y += (b.y - v.y) * k
  v.a = turn(v.a + turn(b.a - v.a) * k)
  return v
}

function direction(x, z, a) {
  const sx = Math.sin(a) * 0.42,
    cz = Math.cos(a) * 0.42
  return Math.atan((ground(x + sx, z - cz) - ground(x - sx, z + cz)) / 0.84)
}

function chase(camera, focus, pose, rig, ctx, cut, dt, near) {
  const { width, height, rear, reduced, intro } = ctx
  const aspect = width / height,
    portrait = aspect < 0.93
  const fromGrid = reduced ? 0 : 1 - intro * intro * (3 - 2 * intro)
  const k = cut ? 1 : 1 - Math.exp(-dt * 15)
  rig.a = turn(rig.a + turn(pose.a - rig.a) * k)
  rig.power += ((focus.boost && !reduced ? 1 : 0) - rig.power) * k
  const a = rig.a + (rear ? Math.PI : 0) + fromGrid * 1.4
  const back = (portrait ? 8.7 : near ? 5.62 : 7.38) + fromGrid * 6 + rig.power * 0.29
  const rise = (portrait ? 4.3 : near ? 2.72 : 3.58) + fromGrid * 12
  const sx = Math.sin(a),
    cz = Math.cos(a)
  const floor = ground(pose.x, pose.z)
  const y = Math.max(floor, pose.y)
  const ex = pose.x - sx * back,
    ez = pose.z + cz * back
  const ahead = ground(pose.x + sx * 6, pose.z - cz * 6)
  const target = y + 1.06 + clamp((ahead - floor) * 0.48, -0.84, 1.1) + fromGrid * 1.35
  const lift = y + rise + clamp((floor - ahead) * 0.53, -0.56, 0.83)
  rig.y += (lift - rig.y) * (cut ? 1 : 1 - Math.exp(-11 * dt))
  camera.position.set(ex, Math.max(rig.y, ground(ex, ez) + 1.75), ez)
  camera.clearViewOffset()
  camera.aspect = aspect
  camera.fov = (portrait ? 63 : 51) + rig.power * 5 + focus.v * 0.092 + fromGrid * 6
  camera.lookAt(
    pose.x + sx * 5 - pose.x * fromGrid * 0.28,
    target,
    pose.z - cz * 5 - pose.z * fromGrid * 0.28,
  )
  if (!reduced) camera.rotateZ(-focus.steer * 0.023 + focus.hit * 0.06 * Math.sin(focus.hit * 51))
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
}

export function battleScene({
  scene,
  camera,
  track,
  karts,
  fleet,
  batches,
  sleeves,
  seats,
  sun,
  fx,
  settings,
  renderer,
  pipeline,
}) {
  const arena = new T.Scene()
  arena.background = new T.Color(0xffc5ab)
  arena.environment = scene.environment
  arena.environmentIntensity = 0.72
  arena.environmentRotation.y = 0.48
  arena.fog = new T.FogExp2(0xf7b7ba, 0.0066)
  const ambient = new T.HemisphereLight(0xffefed, 0x9699de, pipeline ? 0.95 : 1.9)
  arena.add(ambient)
  const light = settings.quality === 'fast' || matchMedia('(pointer:coarse)').matches
  const stage = sunsetKey(arena, track, light)
  const props = battleProps(arena)
  const rig = { a: 0, y: 0, power: 0 }
  const bounds = new T.Frustum(),
    vp = new T.Matrix4(),
    box = new T.Sphere()
  const point = V(),
    line = V(),
    delta = V(),
    target = V()
  let previous,
    lastFocus,
    lastRear,
    lastTime = 0,
    startLight
  function draw(p, ctx) {
    const { rear, reduced, time } = ctx
    const focus = battleFocus(p)
    const reset =
      previous !== p ||
      time < lastTime ||
      time - lastTime > 0.32 ||
      Math.abs((p.countdown ?? ctx.count) - ctx.count) > 0.32
    p.countdown = ctx.count
    const cut = reset || focus !== lastFocus || rear !== lastRear
    const dt = clamp(ctx.dt, 0, 0.085)
    if (fleet.parent !== arena) {
      startLight = { color: sun.color.clone(), intensity: sun.intensity }
      sun.color.set(0xffdfba)
      sun.intensity = pipeline ? 3.0 : 2.2
      arena.add(sun, sun.target, fleet)
    }
    if (!p.primary) p.elapsed = (p.elapsed || 0) + dt
    const poses = p.cars.map((c) => sample(p, c, dt, reset))
    const f = poses[focus.i]
    chase(camera, focus, f, rig, ctx, cut, dt, !!settings.cam)
    stage(camera, reduced ? 0 : time, f)
    target.set(f.x, f.y + 1, f.z)
    line.subVectors(target, camera.position)
    bounds.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    for (const [i, g] of karts.entries()) {
      const c = p.cars[i],
        v = poses[i]
      const { body, avatar, contact, wheelRefs } = g.userData
      let visible = !!c?.battle.tails
      if (visible && c !== focus) {
        box.center.set(v.x, v.y + 1, v.z)
        box.radius = 3.4
        visible = bounds.intersectsSphere(box)
        // A pursuer between lens and driver mustn't cover the whole screen.
        const t = clamp(delta.subVectors(box.center, camera.position).dot(line) / line.lengthSq(), 0, 1)
        if (
          t < 0.91 &&
          point.copy(camera.position).addScaledVector(line, t).distanceToSquared(box.center) < 2.55
        )
          visible = false
      }
      g.visible = contact.visible = visible
      if (c) c.shield = c.battle.immune
      fx[i](visible ? c : null, p.cars, time, reduced)
      if (!visible) continue
      const far = c !== focus && Math.hypot(v.x - f.x, v.z - f.z) > (light ? 22 : 36)
      const seat = (g.userData.seat = seats[i](c, time, cut || reduced))
      g.userData.number.map = (karts[c.slot ?? i] || g).userData.plate
      customize(g, c, c, palette[c.color], time, false)
      animatePilot(
        avatar,
        c,
        c.character,
        c.outfit || 0,
        time,
        dt,
        false,
        -1,
        1,
        far,
        c.look,
        false,
        cut,
        reduced,
        seat,
      )
      kartGear(g, c.character, far ? 1 : c.gear || 1, reduced ? 0 : time, c.prestige || 1, c.wrap)
      const b = c.battle,
        heading = v.a + c.yaw
      const pitch = direction(v.x, v.z, heading),
        roll = direction(v.x, v.z, heading + Math.PI / 2)
      const floor = ground(v.x, v.z)
      const spin = reduced ? 0 : circle * clamp(c.stun / 0.42, 0, 1) ** 1.6
      g.position.set(v.x, c.air ? Math.max(floor, v.y) : floor + 0.018, v.z)
      g.rotation.set(
        c.air ? clamp(c.rise * 0.018, -0.21, 0.28) : pitch,
        -heading + spin,
        c.air ? 0 : roll,
        'YXZ',
      )
      g.scale.setScalar(1)
      contact.position.set(v.x, floor + 0.025, v.z)
      contact.rotation.set(pitch, -heading, roll, 'YXZ')
      contact.scale.setScalar(1 - 0.06 * Math.min(4, c.air))
      contact.children.forEach((s) => (s.visible = s === g.userData.shadow || c.air < 0.15))
      body.position.y = -0.037 * (c.landed / 0.22) + 0.02 * seat.drop
      body.rotation.z = reduced ? 0 : (c.drift ? 0.095 : 0.037) * c.steer - seat.side * 0.026
      body.rotation.x = seat.pitch * 0.047 - (b.ram ? 0.034 : 0)
      for (const { axis, g: wheel, front, side } of wheelRefs) {
        axis.scale.setScalar(1)
        axis.position.y = front ? 0.243 : 0.282
        axis.rotation.y = front ? -c.steer * 0.34 : 0
        wheel.rotation.x = (-side * c.d) / (front ? 0.243 : 0.282)
      }
      g.userData.raceWheels?.(light)
      g.updateMatrix()
    }
    batches.update(bounds)
    sleeves(bounds)
    props(p, poses, karts, time, reduced, camera, previous !== p)
    if (pipeline)
      pipeline.render({ focus: target, dt, menu: false, results: false, cut, car: focus, reduced, arena })
    else renderer.render(arena, camera)
    previous = p
    lastFocus = focus
    lastRear = rear
    lastTime = time
  }
  function release() {
    scene.add(sun, sun.target, fleet)
    sun.color.copy(startLight.color)
    sun.intensity = startLight.intensity
    lastFocus = previous = null
  }
  return { draw, release }
}
