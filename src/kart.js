import { pilot } from './animation.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import * as T from 'three'
import { bodywork } from './bodywork.js'
import { pi, canvas, surface, place, box, sphere, rod, torus, combine, lettering } from './parts.js'
import { palette } from './sim.js'
let tireLabel, brand, shade
const black = surface(0x14171e, 0.44, 0.29),
  carbon = surface(0x23262d, 0.49, 0.34),
  rubber = surface(0x191a1d, 0.81, 0.01),
  suit = surface(0x262832, 0.84, 0)
function decal(g, m, x, y, z, w, h, ry = 0, rx = 0) {
  return place(g, new T.PlaneGeometry(w, h), m, x, y, z, rx, ry)
}
function livery() {
  if (brand) return
  brand = lettering('TW')
  tireLabel = surface(0xffffff, 0.79, 0, {
    map: canvas(512, 512, (c, w, h) => {
      c.translate(256, 256)
      c.fillStyle = '#ffda72'
      c.font = 'italic 800 48px Condensed'
      c.textAlign = 'center'
      for (let word of ['TAILWHIP', 'SLICK']) {
        let step = 0.173
        c.save()
        c.rotate((-step * (word.length - 1)) / 2)
        for (let letter of word) {
          c.fillText(letter, 0, -181)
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
  const race = lod === 'race'
  place(wheel, new T.LatheGeometry(profile, race ? 26 : lod ? 20 : 44), rubber, 0, 0, 0, 0, 0, -pi / 2)
  rod(wheel, black, r * 0.605, [-b, 0, 0], [b * 0.782, 0, 0], lod ? 18 : 32)
  const ring = (m, x, radius, width) =>
    place(
      wheel,
      new T.TorusGeometry(r * radius, width, race ? 4 : 5, race ? 22 : lod ? 18 : 36),
      m,
      x,
      0,
      0,
      0,
      pi / 2,
    )
  ring(hub, b * 0.975, 0.581, 0.012)
  if (!lod || race) {
    if (!race) ring(black, b, 0.869, 0.0024)
    ring(paint, b + 0.004, 0.646, 0.005)
    if (!race) ring(hub, b + 0.002, 0.523, 0.004)
    decal(wheel, tireLabel, b * 1.011, 0, 0, r * 2, r * 2, pi / 2)
    // Dished six-spoke alloys with a cutout at each fork.
    for (let i = 0; i < 6; i++) {
      const a = (i * pi) / 3
      for (const side of [-1, 1]) {
        const t = a + side * 0.088
        box(
          wheel,
          hub,
          b * 0.923,
          Math.cos(t) * r * 0.342,
          Math.sin(t) * r * 0.342,
          0.024,
          r * 0.481,
          0.019,
          0,
          a + side * 0.21,
          0,
          -0.113,
        )
      }
      if (!race)
        rod(
          wheel,
          hub,
          0.007,
          [b * 0.94, 0.048 * Math.cos(a), 0.048 * Math.sin(a)],
          [b + 0.014, 0.048 * Math.cos(a), 0.048 * Math.sin(a)],
          6,
        )
    }
  }
  rod(wheel, black, 0.061, [b * 0.76, 0, 0], [b + 0.01, 0, 0], 16)
  rod(wheel, paint, 0.037, [b + 0.009, 0, 0], [b + 0.021, 0, 0], 10)
  rod(wheel, hub, 0.025, [b + 0.02, 0, 0], [b + 0.028, 0, 0], 6)
  return combine(wheel)
}

// A wheel in a moving phone shot is tens of pixels across. Draw one
// rounded, fork-spoke wheel per finish, instanced at the four real axle
// transforms. Keep full-size detailing in the garage and in high quality.
function racingWheels(group, refs, paint, hub) {
  const front = new T.Vector3(0.151 / 0.19, 0.243 / 0.282, 0.243 / 0.282)
  const pose = new T.Matrix4()
  let parts
  return (active) => {
    if (!active && !parts) return
    if (!parts) {
      parts = tire(false, paint, 'race', hub).children.map((part) => {
        const mesh = new T.InstancedMesh(part.geometry, part.material, refs.length)
        mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
        mesh.receiveShadow = true
        mesh.frustumCulled = false
        group.add(mesh)
        return mesh
      })
    }
    for (let i = 0; i < refs.length; i++) {
      const ref = refs[i]
      ref.g.visible = !active
      if (!active) continue
      ref.axis.updateMatrix()
      ref.g.updateMatrix()
      pose.multiplyMatrices(ref.axis.matrix, ref.g.matrix)
      if (ref.front) pose.scale(front)
      for (const mesh of parts) mesh.setMatrixAt(i, pose)
    }
    for (const mesh of parts) {
      mesh.visible = active
      if (active) mesh.instanceMatrix.needsUpdate = true
    }
  }
}
export function kart(id = 0, color = 0, lod = false) {
  livery()
  const group = new T.Group(),
    body = new T.Group(),
    avatar = pilot(),
    hub = surface(0x9ca4a8, 0.28, 0.83)
  const paint = new T.MeshPhysicalMaterial({
    color: palette[color],
    metalness: 0.29,
    roughness: 0.21,
    clearcoat: 1,
    clearcoatRoughness: 0.105,
  })
  const number = lettering(String([27, 5, 88, 14, 62, 33, 19, 42][id]), '#121419', '#fff', 1.72)
  group.add(body)
  body.add(avatar)
  const wheelRefs = []
  const wheels = [tire(false, paint, lod, hub), tire(true, paint, lod, hub)]
  const shadow = decal(group, shade, 0, 0.022, 0, 2.95, 3.65, 0, -pi / 2)
  shadow.castShadow = false
  for (let side of [-1, 1])
    for (let front of [true, false]) {
      const g = side < 0 ? wheels[+front] : wheels[+front].clone(),
        axis = new T.Group(),
        x = side * (front ? 0.715 : 0.754),
        z = front ? -0.68 : 0.68
      axis.position.set(x, front ? 0.243 : 0.282, z)
      g.rotation.set(0, side === -1 ? pi : 0, 0, 'YXZ')
      axis.add(g)
      group.add(axis)
      wheelRefs.push({ axis, g, side, front })
      const patch = decal(group, shade, x, 0.025, z, 0.78, 0.78, 0, -pi / 2)
      patch.castShadow = false
    }
  // Chassis, seat, sculpted front fairing and splitter
  box(body, carbon, 0, 0.197, 0.0, 1.22, 0.12, 2.04, 0.045)
  box(body, black, 0, 0.405, 0.31, 0.71, 0.49, 0.58, 0.13, -0.13)
  for (let s of [-1, 1]) {
    // Boots and legs stay tucked inside the new tub.
    sphere(body, suit, s * 0.23, 0.424, -0.276, 0.153, 0.153, 0.33).rotation.x = 0.24
    rod(body, suit, 0.124, [s * 0.218, 0.397, -0.274], [s * 0.245, 0.27, -0.63])
    sphere(body, black, s * 0.239, 0.318, -0.652, 0.101, 0.136, 0.182)
  }
  rod(body, black, 0.036, [0, 0.328, -0.63], [0, 0.744, -0.372])
  const column=new T.Group(),controls=new T.Group()
  column.position.set(0,.756,-.358)
  column.rotation.x=.403
  column.add(controls)
  body.add(column)
  torus(controls,black,0,0,0,.193,.026)
  rod(controls,black,.066,[0,0,-.041],[0,0,.042],18)
  rod(controls,hub,.049,[0,0,-.044],[0,0,.045],18)
  rod(controls,paint,.035,[0,0,-.047],[0,0,.048],16)
  for(const a of [-.22,Math.PI+.22,-Math.PI/2]){
    const x=Math.cos(a), y=Math.sin(a)
    box(controls,black,x*.118,y*.118,0,.154,.052,.038,.013,0,0,a)
    box(controls,hub,x*.12,y*.12,-.02,.132,.023,.01,.004,0,0,a)
  }
  box(controls,paint,0,.193,0,.043,.055,.055,.009)
  combine(controls)
  box(body, black, 0, 0.714, 0.306, 0.466, 0.455, 0.144, 0.067, -0.14)
  decal(body, brand, 0, 0.788, 0.373, 0.32, 0.106, 0, -0.14)
  rod(body, black, 0.188, [0, 0.869, 0.08], [0, 1.042, 0.08])
  const trim = bodywork(body, paint, number, false)
  combine(body)
  const details = exhaust(body, false)
  group.userData = {
    paint,
    avatar,
    hub,
    wheelRefs,
    controls,
    raceWheels: racingWheels(group, wheelRefs, paint, hub),
    body,
    ...trim,
    ...details,
    number,
    plate: number.map,
    shadow,
  }

  return group
}

// Competitors share simplified geometry. Keep separate PBR finishes for the shell,
// tires and machinery while reducing the submission cost of the full grid.
export function rival(id, template) {
  const group = new T.Group(),
    body = new T.Group(),
    avatar = pilot(true),
    hub = surface(0x9ca4a8, 0.28, 0.83)
  const paint = surface(palette[id], 0.25, 0.29)
  const num = lettering('' + [27, 5, 88, 14, 62, 33, 19, 42][id], '#15161b', '#fff', 1.68)
  const shadow = decal(group, shade, 0, 0.025, 0, 3.11, 3.68, 0, -pi / 2)
  shadow.castShadow = false
  // Only paint, wheel finish and race number vary across the field.
  // All other shell geometry is built once, including the four wing sets.
  let variants
  if (template) {
    const original = template.userData
    const materials = new Map([
      [original.hub, hub],
      [original.paint, paint],
      [original.number, num],
    ])
    const copy = (mesh) => {
      const clone = mesh.clone()
      clone.material = materials.get(mesh.material) ?? mesh.material
      return clone
    }
    for (const mesh of original.body.children) if (mesh.isMesh) body.add(copy(mesh))
    variants = original.variants.map((part, index) => {
      const group = new T.Group()
      group.visible = index === 0
      for (const mesh of part.children) group.add(copy(mesh))
      body.add(group)
      return group
    })
  } else {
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
        const edge = 0.741 + b
        rod(body, black, r * 0.61, [s * 0.85, r, f * 0.67], [s * edge, r, f * 0.67], 14)
        for (let i = 0; i < 3; i++)
          box(body, hub, s * (edge + 0.009), r, f * 0.67, 0.021, r * 1.1, 0.04, 0, (i * pi) / 3)
        rod(body, paint, 0.049, [s * edge, r, f * 0.67], [s * (edge + 0.027), r, f * 0.67], 8)
      }
    }
    bevel(black, 0, 0.173, 0, 1.18, 0.105, 2.02)
    bevel(black, 0, 0.464, 0.421, 0.721, 0.388, 0.592)
    bevel(black, 0, 0.612, 0.26, 0.537, 0.507, 0.227, 0.102)
    variants = bodywork(body, paint, num, true).variants
    combine(body)
  }
  body.add(avatar)
  group.add(body)
  const details = exhaust(body, true)
  group.userData = {
    paint,
    avatar,
    hub,
    wheelRefs: [],
    body,
    variants,
    ...details,
    number: num,
    plate: num.map,
    shadow,
  }
  return group
}

// Submit shared, rigid parts once per material. Animated pilots, flames,
// paint, kit choices and number decals still belong to the individual karts.
export function batchRivals(scene, rivals) {
  const bodies = rivals.map((g) => g.userData.body)
  const meshes = []
  for (const part of [...bodies[0].children]) {
    if (!part.isMesh) continue
    const siblings = bodies.map((body) =>
      body.children.find((m) => m.isMesh && m.geometry === part.geometry && m.material === part.material),
    )
    if (!siblings.every(Boolean)) continue
    const mesh = new T.InstancedMesh(part.geometry, part.material, rivals.length)
    mesh.receiveShadow = mesh.castShadow = true
    mesh.frustumCulled = false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    meshes.push(mesh)
    scene.add(mesh)
    siblings.forEach((m) => m.removeFromParent())
  }
  const matrix = new T.Matrix4(),
    shell = new T.Sphere(),
    at = new T.Sphere()
  for (const mesh of meshes) {
    mesh.geometry.computeBoundingSphere()
    shell.union(mesh.geometry.boundingSphere)
  }
  return {
    meshes,
    update(bounds) {
      let count = 0
      for (const g of rivals) {
        if (!g.visible) continue
        g.updateMatrix()
        const body = g.userData.body
        body.updateMatrix()
        matrix.multiplyMatrices(g.matrix, body.matrix)
        if (bounds && !bounds.intersectsSphere(at.copy(shell).applyMatrix4(matrix))) continue
        for (const mesh of meshes) mesh.setMatrixAt(count, matrix)
        count++
      }
      for (const mesh of meshes) {
        mesh.count = count
        mesh.visible = count > 0
        if (count) mesh.instanceMatrix.needsUpdate = true
      }
    },
  }
}

// Feather both plumes in view space so the jets stay soft in the chase
// camera. Length is in model coordinates and independent of boost scale.
function exhaust(body, low) {
  const flameMat = new T.ShaderMaterial({
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    uniforms: { tint: { value: new T.Color() }, phase: { value: 0 }, power: { value: 1 } },
    vertexShader: `
      varying vec3 eye, n;
      varying float lengthwise;
      void main(){
        vec4 v=modelViewMatrix*vec4(position,1.);
        eye=-v.xyz;
        n=normalMatrix*normal;
        lengthwise=position.z;
        gl_Position=projectionMatrix*v;
      }
    `,
    fragmentShader: `
      varying vec3 eye,n;
      varying float lengthwise;
      uniform vec3 tint;
      uniform float phase,power;
      void main(){
        float t=lengthwise;
        float edge=max(0.,dot(normalize(eye),normalize(n)));
        float falloff=1.-smoothstep(.04,1.12,t);
        float pulse=.84+.16*sin(t*34.-phase);
        vec3 hot=mix(tint,vec3(4.),.77*exp(-5.*t));
        gl_FragColor=vec4(hot,edge*pulse*power*falloff);
      }
    `,
  })
  const flames = new T.Group()
  for (const s of [-1, 1]) {
    const x = s * 0.465
    rod(flames, flameMat, 0.103, [x, 0, 0], [x, 0, 1.08], 12, 0.008)
    if (!low) {
      rod(flames, flameMat, 0.066, [x, 0, 0], [x, 0, 0.606], 12, 0.019)
      rod(flames, flameMat, 0.132, [x, 0, 0.016], [x, 0, 0.326], 12, 0.01)
    }
  }
  combine(flames).children.forEach((c) => (c.castShadow = false))
  flames.position.set(0, 0.581, 1.128)
  flames.visible = false
  body.add(flames)
  return { flames, flameMat }
}
const hues = [0x37aaff, 0xff5021, 0xae2aff, 0x21ff98].map((c) => new T.Color(c).multiplyScalar(4.6))
const rims = [0xbbcad7, 0xffffff, 0x191723, 0xffb10c]
export function customize(group, car, appearance, paintColor, time, menu) {
  const { paint, hub, flames, flameMat, variants, brake, core, stripe } = group.userData
  if (core) {
    stripe.color.set(paintColor === palette[5] ? 0x1c263d : 0xfff4d8)
    brake.emissiveIntensity = car.braking ? 7 : 1.65
    core.color
      .copy(hues[appearance.exhaust || 0])
      .multiplyScalar(car.boost ? 1.5 : menu ? 0.36 : 0.3 + 0.31 * Math.min(1, car.v / 42))
  }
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
    flameMat.uniforms.tint.value.copy(hues[appearance.exhaust || 0])
    flameMat.uniforms.phase.value = time * 41
    flameMat.uniforms.power.value = menu ? 0.52 : 1.07
  }
}
