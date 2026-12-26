import * as T from 'three'
import { colors } from './mastery.js'

// The paths sit just above the black tire marks. Store both contact patches as
// a single world-space axle so a slide can leave a curved, widening wake.
const capacity = 22
const signature = colors.map((color) => new T.Color(color))
const inks = [0xff6926, 0x19baff, 0xff7013, 0xcb37ff, 0xffbc14, 0x23ffaf, 0x28efff].map((v) => new T.Color(v))
export function tireLights(scene) {
  const geometry = new T.BufferGeometry()
  const positions = new T.BufferAttribute(new Float32Array(12 * capacity), 3).setUsage(T.DynamicDrawUsage)
  const uvs = new T.BufferAttribute(new Float32Array(8 * capacity), 2).setUsage(T.DynamicDrawUsage)
  const indices = []
  for (let n = 1; n < capacity; n++) {
    for (let i = 0; i < 4; i += 2) {
      const a = (n - 1) * 4 + i
      indices.push(a, a + 1, a + 5, a, a + 5, a + 4)
    }
  }
  geometry.setIndex(indices)
  geometry.setAttribute('position', positions)
  geometry.setAttribute('uv', uvs)
  const uniforms = {
    ink: { value: new T.Color() },
    heat: { value: 0 },
    champion: { value: 0 },
  }
  const material = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    vertexShader: `
      varying vec2 v;
      void main() {
        v = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 v;
      uniform vec3 ink;
      uniform float heat;
      uniform float champion;
      void main() {
        float age = clamp(v.y, 0., 1.);
        float d = abs(v.x);
        float body = 1. - smoothstep(.22,.41,d);
        float spine = (1. - smoothstep(.025,.16,d)) * (1. - age);
        float edge = 1. - smoothstep(.02,.10,abs(d-.57));
        float haze = pow(max(0.,1.-d), 1.7);
        vec3 color = ink * (1.3 + body + edge) + spine * vec3(2.,1.75,1.4);
        color = mix(color, vec3(3.6,1.65,.11), champion * edge);
        float alpha = (1.-age*.55-age*age*.45) * min(1., body*.62 + haze*.95 + edge*.65);
        gl_FragColor = vec4(color, alpha*heat);
        #include <colorspace_fragment>
      }`,
  })
  const trail = new T.Mesh(geometry, material)
  trail.name = 'Drift tracks'
  trail.visible = trail.frustumCulled = false
  scene.add(trail)
  const samples = Array.from({ length: capacity }, () => ({
    center: new T.Vector3(),
    axle: new T.Vector3(),
  }))
  const point = new T.Vector3(),
    behind = new T.Vector3()
  let head = 0,
    size = 0,
    last = -1
  return (c, g, time, cut) => {
    trail.visible = false
    const livery =
      c?.gear === 6 && c.prestige >= 2 && c.boost && !c.drift && !c.driftExit && !c.exitPerfect && !c.parry
    if (
      !c ||
      !g?.visible ||
      c.air ||
      c.hop ||
      c.stun ||
      c.hit ||
      c.v < 7 ||
      (!c.tier && !c.driftExit && !c.exitPerfect && !c.parry && !livery)
    ) {
      size = 0
      return
    }
    point.set(0, 0.058, 0.71).multiplyScalar(g.scale.x).applyQuaternion(g.quaternion).add(g.position)
    const gap = point.distanceToSquared(samples[head].center)
    if (cut || time < last || time - last > 0.14 || gap > 9) size = 0
    last = time
    // Between actual samples (or immediately after seeking a replay), use
    // the velocity vector rather than the nose of the countersteering kart.
    if (!size) {
      const angle = c.yaw - Math.atan2(c.slide, c.v)
      behind.set(Math.sin(angle), 0, Math.cos(angle)).applyQuaternion(g.quaternion)
      const seed = samples[head]
      seed.center.copy(point).addScaledVector(behind, Math.min(2.9, c.v * 0.091))
      seed.axle.set(g.scale.x, 0, 0).applyQuaternion(g.quaternion)
      size = 1
    }
    if (size < 3 || point.distanceToSquared(samples[(head + capacity - 1) % capacity].center) > 0.12) {
      head = (head + 1) % capacity
      size = Math.min(size + 1, capacity)
    }
    const sample = samples[head]
    sample.center.copy(point)
    sample.axle.set(g.scale.x, 0, 0).applyQuaternion(g.quaternion)
    const active = c.exitPerfect || c.parry
    const tier = c.tier || c.exitTier || 1
    const hue = c.parry ? 6 : c.exitPerfect && c.chain > 1 ? 5 : c.exitWindow || c.exitPerfect ? 4 : tier
    const heat = active
      ? Math.min(1, active * 4)
      : c.tier
        ? 0.53 + tier * 0.12
        : Math.min(0.88, c.driftExit * 5)
    uniforms.ink.value.copy(livery ? signature[c.character] || inks[4] : inks[hue])
    uniforms.heat.value = livery ? Math.min(0.82, c.boost * 4) : heat
    uniforms.champion.value = livery ? 1 : 0
    const length = Math.min(5.3, (active ? 0.14 : livery ? 0.108 : 0.076 + 0.011 * tier) * c.v)
    let distance = 0,
      offset = 0,
      previous = sample
    for (let n = 0; n < size; n++) {
      const row = samples[(head - n + capacity) % capacity]
      distance += previous.center.distanceTo(row.center)
      const t = Math.min(1, distance / length)
      const width = (active ? 0.395 : 0.19 + 0.04 * tier) * (1 - 0.8 * t)
      for (let side = -1; side <= 1; side += 2) {
        for (let edge = -1; edge <= 1; edge += 2) {
          point.copy(row.center).addScaledVector(row.axle, 0.754 * side + width * edge)
          positions.setXYZ(offset, point.x, point.y, point.z)
          uvs.setXY(offset++, edge, t)
        }
      }
      if (t >= 1) break
      previous = row
    }
    positions.needsUpdate = uvs.needsUpdate = true
    geometry.setDrawRange(0, (offset / 4 - 1) * 12)
    trail.visible = offset > 4
  }
}
