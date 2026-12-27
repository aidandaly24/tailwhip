import * as T from 'three'
import { road, clamp, mod } from './sim.js'
import { L, wetness } from './courses.js'
import { V } from './parts.js'
const sparkHues = [0xff722e, 0x138aff, 0xff7c1a, 0xd527ff].map((col) => new T.Color(col).multiplyScalar(4.6))
const cyan = new T.Color(0.08, 2.3, 3.5),
  lime = new T.Color(0.4, 3.2, 0.14)
const sparkMaterial = new T.LineBasicMaterial({
  color: new T.Color(0.05, 1.88, 4),
  transparent: true,
  opacity: 0.89,
  depthWrite: false,
})
const bubble = new T.SphereGeometry(1, 24, 16)
const ring = new T.TorusGeometry(1, 0.016, 6, 56)
const pulse = new T.MeshBasicMaterial({
  color: new T.Color(2.6, 0.13, 4),
  transparent: true,
  opacity: 0.85,
  depthWrite: false,
})
const neon = new T.LineBasicMaterial({
  color: new T.Color(4, 0.5, 1),
  transparent: true,
  opacity: 0.93,
  depthWrite: false,
})
export function effects(group, scene) {
  const sparks = new T.BufferGeometry()
  const tails = new T.BufferAttribute(new Float32Array(28 * 6), 3)
  sparks.setAttribute('position', tails)
  const spray = new T.LineSegments(sparks, sparkMaterial.clone())
  spray.frustumCulled = false
  group.add(spray)
  const guard = new T.ShaderMaterial({
    uniforms: { glow: { value: cyan.clone() } },
    transparent: true,
    depthWrite: false,
    vertexShader: `varying float rim;
 void main(){
  vec4 v=modelViewMatrix*vec4(position,1.);
  rim=1.-abs(dot(normalize(normalMatrix*normal),normalize(-v.xyz)));
  gl_Position=projectionMatrix*v;
 }`,
    fragmentShader: `uniform vec3 glow;
 varying float rim;
 void main(){gl_FragColor=vec4(glow,.012+.63*rim*rim*rim);}`,
  })
  const shield = new T.Mesh(bubble, guard)
  shield.position.y = 0.87
  shield.scale.set(1.29, 1.35, 1.55)
  group.add(shield)
  const wave = new T.Mesh(ring, pulse)
  wave.rotation.x = Math.PI / 2
  scene.add(wave)
  const path = new T.BufferGeometry()
  const segments = 20
  const points = new T.BufferAttribute(new Float32Array((segments + 1) * 3), 3)
  path.setAttribute('position', points)
  const ray = new T.Line(path, neon)
  ray.frustumCulled = false
  scene.add(ray)
  let lastTier = 0,
    flareAt = -1
  return (car, cars, time, reduced = false) => {
    const tier = car?.tier || 0
    if (tier > lastTier) flareAt = time
    if (!car || time < flareAt || reduced) flareAt = -1
    lastTier = tier
    const flash = Math.max(0, ((car?.exitPerfect || 0) - 0.32) / 0.23)
    spray.visible = (car?.drift > 0.2 || flash > 0) && !car.air && !car.hop
    if (spray.visible) {
      // Flare the existing wheel spray at each charge, with no extra draws.
      const age = time - flareAt
      const pulse = age >= 0 && age < 0.26 ? (1 - age / 0.26) ** 2 : 0
      spray.material.color.copy(sparkHues[tier]).multiplyScalar(1 + pulse * 1.3)
      const linked = car.chain > 1 && flash > 0
      const speed = clamp(car.v / 49, 0, 1)
      const count = reduced ? 6 : flash ? 28 : 10 + tier * 6
      if (linked) spray.material.color.setRGB(0.28, 5, 2.85)
      else if (flash || car.exitWindow) spray.material.color.setRGB(5, 2.8, 0.54)
      sparks.setDrawRange(0, count * 2)
      spray.material.opacity = flash ? 0.89 * flash : 0.58 + tier * 0.1
      for (let i = 0; i < count; i++) {
        const t = reduced ? (i + 0.5) / count : (time * (2.5 + (i % 4) * 0.27) + i * 0.371) % 1
        const s = i % 2 ? 1 : -1
        // Keep the color cue at the axle when motion is reduced.
        if (reduced) {
          tails.setXYZ(i * 2, s * 0.75, 0.065, 0.8 + t * 0.44)
          tails.setXYZ(i * 2 + 1, s * 0.76, 0.094, 0.97 + t * 0.44)
          continue
        }
        // The wake trails the rear axle’s actual sideways travel.
        const x = s * (0.74 + (0.43 + pulse * 0.38) * t * Math.sin(i * 33)) - car.slide * 0.048 * t,
          y = 0.046 + (i % 7) * (0.17 + 0.056 * tier + pulse * 0.34) * t * (1 - t),
          z = 0.85 + t * (0.34 + speed * 0.58 + 0.43 * Math.min(car.drift, 2) + pulse * 0.5 + flash * 0.92)
        tails.setXYZ(i * 2, x, y, z)
        tails.setXYZ(i * 2 + 1, x + 0.031 * s, y + 0.013, z + (0.147 + pulse * 0.18) * (1 - t))
      }
      tails.needsUpdate = true
    }
    shield.visible = !!car?.shield
    guard.uniforms.glow.value.copy(car?.comet ? lime : cyan)
    wave.visible = !!car?.wave
    if (wave.visible) {
      const radius = 1 + 33 * (1 - car.wave / 0.58)
      wave.position.copy(road(car.d - (0.58 - car.wave) * car.v, car.x, 0.58).p)
      wave.scale.set(radius, radius, 1)
    }
    const target = car?.flash && cars.find((o) => car.mask & (1 << (o.slot ?? o.i)))
    ray.visible = !!target
    if (target) {
      for (let i = 0; i <= segments; i++) {
        const t = i / segments,
          arc = Math.sin(Math.PI * t)
        const p = road(
          car.d + (mod(target.d - car.d + L * 0.5, L) - L * 0.5) * t,
          car.x + (target.x - car.x) * t,
          1.15 + arc * 2,
        ).p
        points.setXYZ(
          i,
          p.x + 0.43 * arc * Math.cos(i * 8 + time * 41),
          p.y + arc * 0.53 * Math.sin(i * 13 + time * 67),
          p.z,
        )
      }
      points.needsUpdate = true
    }
  }
}

// Chunks of tread marks live in world space across laps, with a fixed GPU and memory budget.
export function trailSystem(scene) {
  const size = 2100
  const raw = new Float32Array(size * 18),
    pos = new T.BufferAttribute(raw, 3).setUsage(T.DynamicDrawUsage)
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', pos)
  geometry.setDrawRange(0, 0)
  const tread = new T.Mesh(
    geometry,
    new T.MeshBasicMaterial({
      color: 0x0b1013,
      transparent: true,
      depthWrite: false,
      opacity: 0.48,
      side: T.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  )
  tread.castShadow = false
  tread.frustumCulled = false
  scene.add(tread)
  const feet = Array.from({ length: 16 }, () => ({ a: V(), b: V(), c: V(), live: false }))
  let head = 0,
    count = 0
  const axle = V(),
    a = V(),
    b = V(),
    c = V()
  function paint(i, car, group) {
    if (!car || car.air || car.hop || car.v < 7 || (!car.stun && !car.hit && car.drift < 0.13)) {
      feet[i * 2].live = feet[i * 2 + 1].live = false
      return
    }
    axle
      .set(1, 0, 0)
      .applyQuaternion(group.quaternion)
      .multiplyScalar(0.122 * group.scale.x)
    for (let k = 0; k < 2; k++) {
      c.set(k ? 0.738 : -0.738, 0.029, 0.704)
        .multiplyScalar(group.scale.x)
        .applyQuaternion(group.quaternion)
        .add(group.position)
      const previous = feet[i * 2 + k]
      const distance = previous.live ? previous.c.distanceToSquared(c) : 100
      if (distance < 0.07) continue
      a.copy(c).sub(axle)
      b.copy(c).add(axle)
      if (distance < 13) {
        const offset = head * 18
        previous.a.toArray(raw, offset)
        previous.b.toArray(raw, offset + 3)
        b.toArray(raw, offset + 6)
        b.toArray(raw, offset + 9)
        a.toArray(raw, offset + 12)
        previous.a.toArray(raw, offset + 15)
        pos.addUpdateRange(head * 18, 18)
        pos.needsUpdate = true
        count = Math.min(count + 1, size)
        geometry.setDrawRange(0, count * 6)
        head = (head + 1) % size
      }
      previous.live = true
      previous.a.copy(a)
      previous.b.copy(b)
      previous.c.copy(c)
    }
  }
  // Fine droplets originate at each rear contact patch. Their motion follows the
  // launch vector and gravity in world space, so they peel away from a turning kart.
  const max = 820
  const geo = new T.BufferGeometry()
  const dots = new T.BufferAttribute(new Float32Array(max * 3), 3).setUsage(T.DynamicDrawUsage)
  const opacity = new T.BufferAttribute(new Float32Array(max), 1).setUsage(T.DynamicDrawUsage)
  geo.setAttribute('position', dots)
  geo.setAttribute('strength', opacity)
  const radius = new T.BufferAttribute(new Float32Array(max), 1).setUsage(T.DynamicDrawUsage)
  geo.setAttribute('puff', radius)
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { res: { value: innerHeight } },
    vertexShader: `attribute float strength,puff;
    varying float smoke;
    uniform float res;
    varying float power;
    void main(){vec4 p=modelViewMatrix*vec4(position,1.);power=strength;smoke=step(.001,puff);
      gl_Position=projectionMatrix*p;gl_PointSize=clamp(res*mix(.069*(.34+power),puff,smoke)/max(.1,-p.z),1.,mix(14.,96.,smoke));}`,
    fragmentShader: `varying float power,smoke;
    void main(){vec2 p=gl_PointCoord-.5; float alpha=max(0.,1.-4.*dot(p,p));
      gl_FragColor=vec4(mix(vec3(.88,.956,1.),vec3(.71,.75,.82),smoke),alpha*alpha*power*.61);}`,
  })
  const mist = new T.Points(geo, material)
  mist.frustumCulled = false
  scene.add(mist)
  const pool = Array.from({ length: max }, () => ({ x: V(), v: V(), age: 2, life: 0, alpha: 0, puff: 0 }))
  let index = 0,
    rand = 7603
  const random = () => (rand = (Math.imul(rand, 1664525) + 1013904223) >>> 0) / 4294967296
  const owed = new Float32Array(8)
  const smokeOwed = new Float32Array(8),
    sideAt = new Uint8Array(8)
  function spray(i, c, g, time, dt) {
    if (!c || c.v < 11 || c.hop || c.air) return
    const speed = clamp((c.v - 10) / 39, 0, 1)
    const wet = wetness(time)
    const weight = speed * wet
    owed[i] += Math.min(dt, 0.067) * weight * (i ? 177 : 383)
    while (owed[i] >= 1) {
      owed[i]--
      const drop = pool[index],
        side = index % 2 ? 1 : -1
      index = (index + 1) % max
      drop.x
        .set(side * (0.691 + 0.177 * random()), 0.113, 0.855 + random() * 0.263)
        .multiplyScalar(g.scale.x)
        .applyQuaternion(g.quaternion)
        .add(g.position)
      drop.v
        .set(
          side * (random() * 1.56 + 0.12),
          1.32 + random() * (1.3 + speed * 1.55),
          -c.v * (0.42 + random() * 0.45),
        )
        .applyQuaternion(g.quaternion)
      drop.puff = 0
      drop.age = 0
      drop.alpha = 0.23 + 0.59 * weight
      drop.life = 0.152 + random() * 0.24
    }
    // Reuse the spray pool and its one draw, even on low quality. Dry tire
    // haze rises and widens as it lingers, unlike rain drops under gravity.
    if (c.drift < 0.14 && !(c.exitPerfect > 0.37)) return
    const heat =
      (c.exitPerfect > 0.37 ? 1 : Math.min(1, 0.18 + c.tier * 0.21 + Math.abs(c.yaw) * 0.49)) *
      (1 - 0.58 * wet)
    smokeOwed[i] += Math.min(dt, 0.067) * heat * (i ? 34 : 92)
    while (smokeOwed[i] >= 1) {
      smokeOwed[i]--
      const d = pool[index]
      const side = sideAt[i]++ % 2 ? 1 : -1
      index = (index + 1) % max
      d.x
        .set(side * (0.69 + 0.16 * random()), 0.09, 0.86)
        .multiplyScalar(g.scale.x)
        .applyQuaternion(g.quaternion)
        .add(g.position)
      d.v
        .set(side * (0.74 + random() * 1.09), 0.57 + random() * 0.75, -c.v * (0.34 + 0.25 * random()))
        .applyQuaternion(g.quaternion)
      d.age = 0
      d.life = 0.25 + random() * 0.19
      d.alpha = 0.22 + 0.22 * heat
      d.puff = 0.17 + 0.12 * random()
    }
  }
  function run(cars, karts, time, dt, clear, low, reduced = false) {
    if (clear) {
      head = count = 0
      for (const foot of feet) foot.live = false
      geometry.setDrawRange(0, 0)
      pool.forEach((d) => (d.age = 2))
      owed.fill(0)
      smokeOwed.fill(0)
      sideAt.fill(0)
      index = 0
      rand = 7603
    }
    tread.visible = false
    mist.visible = !!cars.length
    if (!cars.length) return
    for (let i = 0; i < karts.length; i++) {
      const c = karts[i].visible ? cars[i] : null
      paint(i, c, karts[i])
      if (!reduced && (!low || i === 0)) spray(i, c, karts[i], time, dt)
    }
    tread.visible = count > 0
    if (reduced) {
      mist.visible = false
      return
    }
    let n = 0
    for (const d of pool) {
      if (d.age >= d.life) continue
      const t = d.age
      const y = d.x.y + d.v.y * t - (d.puff ? 0 : 4.9 * t * t)
      dots.setXYZ(n, d.x.x + d.v.x * t, y, d.x.z + d.v.z * t)
      radius.setX(n, d.puff * (1 + 5.25 * t))
      opacity.setX(n, d.alpha * (1 - t / d.life))
      d.age += Math.min(0.1, dt)
      n++
    }
    material.uniforms.res.value = innerHeight
    mist.visible = n > 0
    if (n) {
      for (const attr of [dots, opacity, radius]) {
        attr.clearUpdateRanges()
        attr.addUpdateRange(0, n * attr.itemSize)
        attr.needsUpdate = true
      }
      geo.setDrawRange(0, n)
    }
  }
  return run
}

// Burst airflow streaks appear only near the edge of the chase camera.
export function airflow(scene, camera) {
  const count = 60
  const pos = new T.BufferAttribute(new Float32Array(count * 6), 3)
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', pos)
  const mat = new T.LineBasicMaterial({
    color: 0xc1efff,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: T.AdditiveBlending,
  })
  const group = new T.LineSegments(geo, mat)
  group.frustumCulled = false
  scene.add(group)
  return (time, strength, draft, velocity = 0) => {
    const speed = T.MathUtils.smoothstep(velocity, 35, 49)
    group.visible = strength > 0.05 || draft > 0.38 || speed > 0.14
    if (!group.visible) return
    mat.opacity = strength * 0.29 + draft * 0.12 + speed * 0.069
    const n = Math.min(count, 16 + Math.round(strength * 33 + draft * 19 + speed * 11))
    geo.setDrawRange(0, n * 2)
    group.position.copy(camera.position)
    group.quaternion.copy(camera.quaternion)
    const sy = Math.tan((camera.fov * Math.PI) / 360),
      sx = sy * camera.aspect
    for (let j = 0; j < n; j++) {
      const t = mod(time * (1.59 + Math.sin(j * 3) * 0.44) + j * 0.153, 1)
      const theta = j * 2.39996322
      const x = Math.cos(theta) * sx,
        y = Math.sin(theta) * sy
      const s = (0.76 + 0.097 * Math.sin(j * 132) + t * 0.6) * 3
      const e = s + (0.47 * strength + 0.25 * draft + 0.18 * speed) * Math.sin(t * Math.PI)
      pos.setXYZ(j * 2, x * s, y * s, -3)
      pos.setXYZ(j * 2 + 1, x * e, y * e, -3)
    }
    pos.needsUpdate = true
  }
}
