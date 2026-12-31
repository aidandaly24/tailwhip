import { finishes } from './league.js'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { colors } from './mastery.js'
import { designs } from './weekly.js'
import { box, place, surface, torus, sphere } from './parts.js'

const kit = new Map()
const gold = surface(0xffbf27)
const ivory = surface(0xfff2cf)
const ink = surface(0x16203b)
const contrasts = [
  0xffd348, 0x1148a4, 0x302448, 0xfb4033, 0x00775a, 0x22bcff, 0x843ee4, 0x2960ff, 0x2e1644, 0xe44914, 0x473346, 0x24e8fa,0xe7942a,0x2543ba,0x7c3bb0,0x633147,0x1c2131,
]
const coat = surface(0xffffff, 0.31, 0.32, { vertexColors: true })
const cloth = surface(0xffffff, 0.62, 0.05, { vertexColors: true })
const alloy = surface(0xffffff, 0.23, 0.59, {
  vertexColors: true,
  emissive: 0x461e03,
  emissiveIntensity: 0.32,
})
// A single mesh per joint. All drivers and podium figures reuse the same buffers.
function bake(group, finish) {
  const parts = group.children.map((mesh) => {
    mesh.updateMatrix()
    const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry
    g.applyMatrix4(mesh.matrix)
    g.deleteAttribute('uv')
    const color = new T.Float32BufferAttribute(new Float32Array(3 * g.attributes.position.count), 3)
    const c = mesh.material.color
    for (let i = 0; i < color.count; i++) color.setXYZ(i, c.r, c.g, c.b)
    return g.setAttribute('color', color)
  })
  const obj = new T.Mesh(mergeGeometries(parts), finish)
  obj.castShadow = obj.receiveShadow = true
  return obj
}
// Profiles seen from the side, in centimeters relative to the foil.
const fins = [
  [
    [-22, -8],
    [-15, 6],
    [18, 22],
    [11, 8],
    [21, 10],
    [13, -6],
  ],
  [
    [-23, -7],
    [-15, 5],
    [4, 20],
    [16, 23],
    [11, 13],
    [10, 6],
    [16, -5],
  ],
  [
    [-18, 0],
    [-10, 12],
    [10, 12],
    [18, 0],
    [10, -10],
    [-10, -10],
  ],
  [
    [-21, -9],
    [-14, 10],
    [-6, 6],
    [3, 26],
    [8, 9],
    [21, 17],
    [15, -6],
  ],
  [
    [-20, -4],
    [-16, 7],
    [-7, 12],
    [2, 11],
    [5, 6],
    [10, 11],
    [17, 9],
    [20, 1],
    [15, -7],
  ],
  [
    [-20, -6],
    [-12, 6],
    [9, 20],
    [15, 18],
    [17, 14],
    [4, 4],
    [21, 6],
    [18, 0],
    [9, -5],
  ],
  [
    [-19, -7],
    [-17, 7],
    [-12, 17],
    [-7, 14],
    [-6, 5],
    [1, 8],
    [6, 23],
    [12, 18],
    [9, 6],
    [19, 11],
    [16, -7],
  ],
  [
    [-20, -7],
    [-20, 6],
    [-12, 14],
    [11, 14],
    [17, 7],
    [17, -7],
    [11, -11],
    [-16, -11],
  ],
  [
    [-22, -7],
    [-17, 4],
    [19, 23],
    [9, 9],
    [21, 13],
    [10, 2],
    [20, 4],
    [13, -6],
  ],
  [
    [-20, -7],
    [-16, 10],
    [-9, 7],
    [-6, 20],
    [1, 11],
    [12, 23],
    [12, 9],
    [21, 12],
    [18, -5],
  ],
  [[-21,-6],[-15,18],[-4,9],[6,9],[19,18],[15,-6]],
  [[-20,-7],[-12,4],[12,19],[20,15],[16,7],[10,-5]],
  [[-21,-6],[-18,16],[-12,20],[-13,6],[7,6],[19,21],[16,-7]],
  [[-20,-7],[-16,10],[-3,10],[5,18],[19,18],[12,3],[17,-7]],
  [[-21,-7],[-13,11],[-5,5],[3,20],[12,9],[21,16],[13,-7]],
  [[-20,-7],[-14,16],[-5,19],[15,17],[19,10],[17,-7]],
  [[-23,-7],[-15,5],[4,9],[23,23],[14,-7],[5,-2]],
]
function plate(root, mat, points, x, y, z, depth = 0.03) {
  const outline = new T.Shape(points.map(([u, v]) => new T.Vector2(-u / 100, v / 100)))
  const g = new T.ExtrudeGeometry(outline, { depth, bevelEnabled: false })
  place(root, g, mat, x - depth * 0.5, y, z, 0, Math.PI / 2)
}
function shape(id) {
  if (kit.has(id)) return kit.get(id)
  const color = surface(colors[id]),
    accent = surface(contrasts[id])
  const wing = new T.Group(),
    scarf = new T.Group(),
    crown = new T.Group(),
    tails = new T.Group()
  const spread = [0.88, 0.94, 0.83, 0.92, 0.84, 0.89, 0.85, 0.87, 0.94, 0.9, 0.87, 0.91,.96,.925,.886,.97,.907][id]
  const rake = [0.07, 0.04, 0, 0.11, 0.03, 0.08, 0.06, 0, 0.1, 0.06, 0.04, 0.083,.053,.064,.02,.08,.104][id]
  for (const s of [-1, 1]) {
    box(wing, ink, s * 0.41, 0.88, 1.007, 0.044, 0.28, 0.1, 0, 0.14)
    box(
      wing,
      accent,
      s * spread * 0.5,
      1.018,
      0.993,
      spread + 0.025,
      0.061,
      0.238,
      0,
      -0.11,
      -s * rake,
      s * 0.043,
    )
    box(
      wing,
      color,
      s * spread * 0.5,
      1.037,
      1.037,
      spread + 0.03,
      0.066,
      0.191,
      0,
      -0.11,
      -s * rake,
      s * 0.043,
    )
    for (let j = 0; j < 3; j++)
      box(
        wing,
        j === 0 ? gold : ivory,
        s * (spread - 0.11 - j * 0.077),
        1.063 - j * 0.003,
        1.045 + rake * 0.58,
        0.038,
        0.08,
        0.196,
        0,
        -0.11,
        -s * rake + 0.17 * s,
        s * 0.043,
      )
    const tip = spread * s
    plate(wing, ink, fins[id], tip, 1.061, 1 + rake, 0.048)
    plate(
      wing,
      color,
      fins[id].map(([u, v]) => [u * 0.89, v * 0.83]),
      tip + s * 0.025,
      1.065,
      1 + rake,
      0.024,
    )
    plate(
      wing,
      gold,
      [
        [-13, -2],
        [9, 5],
        [6, 0],
        [-13, -4],
      ],
      tip + s * 0.039,
      1.066,
      1 + rake,
      0.01,
    )
  }
  // Tucked scarf with a soft dip at the front and a knot behind the
  // shoulder. Form each ribbon continuously so it can flutter as a unit.
  for (const hem of [false, true]) {
    const loop = new T.TorusGeometry(hem ? 0.324 : 0.261, hem ? 0.008 : 0.068, hem ? 6 : 10, 32)
    loop.rotateX(Math.PI / 2)
    const p = loop.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        z = p.getZ(i)
      p.setXYZ(
        i,
        x,
        p.getY(i) * 0.91 + 0.085 * x + 0.06 * z - 0.042 * Math.max(0, -z / 0.32) ** 2 - (hem ? 0.015 : 0),
        z * 0.883,
      )
    }
    loop.computeVertexNormals()
    place(scarf, loop, hem ? ivory : accent)
  }
  sphere(scarf, accent, -0.247, -0.016, 0.137, 0.099, 0.083, 0.098, 14)
  for (let j = 0; j < 2; j++) {
    const yaw = j ? -0.55 : -0.91
    const length = j ? 0.46 : 0.66
    for (const [from, to, mat] of [
      [0, 0.73, accent],
      [0.73, 0.82, ivory],
      [0.82, 1, color],
    ]) {
      const ribbon = new T.BoxGeometry(0.141 - 0.024 * j, 0.023, 1, 2, 1, Math.ceil((to - from) * 15))
      const p = ribbon.attributes.position
      for (let i = 0; i < p.count; i++) {
        const u = from + (to - from) * (p.getZ(i) + 0.5)
        const x = p.getX(i) * (1 - 0.19 * u)
        const wave = Math.sin(u * 5 + j)
        p.setXYZ(i, x, p.getY(i) + wave * 0.047 + u * 0.092 + x * wave * 0.51, length * u)
      }
      ribbon.computeVertexNormals()
      place(tails, ribbon, mat, 0, 0, 0, 0, yaw)
    }
  }
  torus(crown, gold, 0, 0, 0, 0.161, 0.034, 0, Math.PI / 2, 16)
  torus(crown, ink, 0, 0.037, 0, 0.161, 0.018, 0, Math.PI / 2, 16)
  const points = [7, 5, 6, 7, 5, 6, 6, 4, 5, 8, 5, 6,7,5,8,6,5][id]
  for (let j = 0; j < points; j++) {
    const a = (j * 2 * Math.PI) / points
    const h = j === 0 ? 0.201 : 0.159
    const x = 0.156 * Math.sin(a),
      z = -0.156 * Math.cos(a)
    const spike = place(crown, new T.ConeGeometry(0.101, h, 5), gold, x, h * 0.5, z)
    spike.rotation.x = -0.19 * Math.cos(a)
    spike.rotation.z = -0.19 * Math.sin(a)
    sphere(crown, j === 0 ? ivory : color, x * 1.09, h - 0.004, z * 1.09, 0.029, 0.031, 0.029, 6)
  }
  sphere(crown, color, 0, 0.081, -0.212, 0.049, 0.053, 0.028, 8)
  const forms = [bake(wing, coat), bake(scarf, cloth), bake(crown, alloy), bake(tails, cloth)]
  kit.set(id, forms)
  return forms
}
function add(group, id, index) {
  const mesh = shape(id)[index].clone()
  group.add(mesh)
  return mesh
}
function prism(mat, phase) {
  mat.emissive.setHSL(phase % 1, 0.94, 0.24)
  mat.color.setHSL((phase + 0.045) % 1, 0.96, 0.49)
}
// The foil follows the actual bodywork coordinates on every chassis. Reuse
// the existing paint pass and a per-kart uniform so inspecting one reward
// never repaints the rest of the grid or changes the player's color choice.
const inks = [...designs.map((d) => d.colors), ...finishes].map((pair) => pair.map((hex) => new T.Color(hex)))
function foil(material) {
  const state = {
    value: new T.Vector2(),
    wrap: { value: 0 },
    low: { value: inks[0][0] },
    high: { value: inks[0][1] },
  }
  material.onBeforeCompile = (shader) => {
    shader.uniforms.foil = state
    shader.uniforms.wrapId = state.wrap
    shader.uniforms.inkA = state.low
    shader.uniforms.inkB = state.high
    shader.vertexShader =
      'varying vec3 vPanel;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvPanel = position;')
    shader.fragmentShader =
      'varying vec3 vPanel; uniform vec2 foil; uniform float wrapId; uniform vec3 inkA, inkB;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
        #include <color_fragment>
        if (wrapId > .5) {
          // Wide swept stripes and a fine double pinstripe. These are in
          // model space so each mark continues around the curved side pods.
          float u = abs(vPanel.x) - .7*vPanel.z + .6*vPanel.y;
          float a = clamp(fwidth(u), .002, .08);
          float w = abs(fract(u * 1.28) - .5);
          float band = 1. - smoothstep(.16-a, .16+a, w);
          float edge = 1. - smoothstep(.022-a,.022+a,abs(w-.24));
          vec3 base = mix(inkA, inkB, band);
          base = mix(base, mix(inkB,vec3(1.),.60), edge);
          if (wrapId > 10.5) {
            // A gold chequered sash, ivory piping and a travelling highlight.
            vec2 tile = vec2(u, vPanel.z + .62*vPanel.y) * 34.;
            float grid = sin(tile.x) * sin(tile.y);
            float aa = clamp(fwidth(grid), .05, 1.);
            vec3 champagne = mix(inkB, vec3(1.,.88,.54), smoothstep(-aa,aa,grid));
            float shine = pow(max(0.,cos(2.3 + 5.*vPanel.z - foil.y * 6.)),12.);
            base = mix(base, champagne + shine*vec3(.55,.4,.15), band);
          } else if (wrapId > 4.5) {
            // Foil keeps an iridescent finish even with reduced motion.
            float phase = .6*vPanel.z + .43*abs(vPanel.x) - foil.y;
            vec3 glint = .5 + .5*cos(6.28318*(phase+vec3(.0,.33,.66)));
            float flash = 1. - smoothstep(.018,.12,abs(fract(phase)-.5));
            base += glint * .38 + flash * vec3(1.2,1.,.73);
          }
          diffuseColor.rgb = base;
        }
        if (foil.x > .5) {
          float x = abs(vPanel.x), z = vPanel.z;
          // Gold pinstripes curve out over the nose. A second checker band
          // wraps the side pods, with antialiasing at grazing camera angles.
          float s = x - .21 + z * .049;
          float aa = clamp(fwidth(s), .001, .04);
          float line = 1. - smoothstep(.012-aa, .012+aa, abs(s-.119));
          float side = smoothstep(.5,.59,x);
          vec2 tile = mix(vec2(s,z + .41*s), vec2(z + .65*vPanel.y,vPanel.y), side) * 17.;
          float wave = sin(tile.x*3.14159) * sin(tile.y*3.14159);
          float edge = clamp(fwidth(wave),.08,1.);
          float checkers = smoothstep(-edge,edge,wave);
          float lane = mix(smoothstep(-.043,-.036,s) * (1.-smoothstep(.088,.095,s)),
            smoothstep(.24,.27,vPanel.y)*(1.-smoothstep(.42,.45,vPanel.y)),side);
          float sweep = 1. - smoothstep(.035,.19,abs(fract(z*.31 + .14*x - foil.y) - .5));
          vec3 gold = vec3(1.,.55,.063) + sweep*vec3(1.1,.85,.49);
          vec3 base = diffuseColor.rgb * (.82 + .24*sweep);
          diffuseColor.rgb = mix(base, gold, max(line, lane * mix(.22, 1., checkers)));
        }`,
      )
  }
  material.customProgramCacheKey = () => 'champion-foil-2'
  material.needsUpdate = true
  return state
}
export function kartGear(group, id, level, t, rank = 1, wrap = 0) {
  const data = group.userData
  const champion = level === 6 && rank >= 2
  if ((champion || wrap) && !data.foil && data.paint) data.foil = foil(data.paint)
  if (data.foil) {
    const f = data.foil
    f.value.set(+champion, (t * 0.26) % 1)
    if (wrap !== f.wrap.value) {
      f.wrap.value = wrap
      if (wrap) [f.low.value, f.high.value] = inks[wrap > 8 ? wrap - 5 : (wrap - 1) % 4]
    }
  }
  if (data.wing && data.wingId !== id) {
    data.wing.removeFromParent()
    data.wing = null
  }
  if (level >= 2 && !data.wing) {
    data.wing = add(data.body, id, 0)
    data.wingId = id
  }
  if (data.wing) data.wing.visible = level >= 2
  // Customize resets wheel and stripe paint every draw. Clear any old luminous finish too.
  if (data.stripe && data.prism && level < 5) data.stripe.emissive.set(0)
  data.prism = level >= 5
  if (data.prism) {
    const phase = id * 0.137 + t * 0.144 + (level === 6 ? (rank - 1) * 0.107 : 0)
    if (data.hub) prism(data.hub, phase)
    if (data.stripe) prism(data.stripe, phase + 0.18)
  }
}
export function driverGear(group, id, level, t, rank = 1) {
  const data = group.userData
  if (data.trimId !== id) {
    data.scarf?.removeFromParent()
    data.tails?.removeFromParent()
    data.coronet?.removeFromParent()
    data.trimId = id
    data.scarf = data.tails = data.coronet = null
  }
  if (level >= 3 && !data.scarf) {
    data.scarf = add(group, id, 1)
    data.tails = add(group, id, 3)
  }
  if (level >= 6 && !data.coronet) data.coronet = add(group, id, 2)
  if (data.scarf) {
    data.tails.visible = data.scarf.visible = level >= 3
    data.scarf.position.copy(data.band.position)
    data.scarf.position.y -= 0.023
    data.scarf.scale.set(1, 0.95, 1)
    data.scarf.rotation.x = 0.043 * Math.sin(8 * t)
    data.tails.position.copy(data.scarf.position)
    data.tails.position.x -= 0.251
    data.tails.position.z += 0.134
    data.tails.position.y -= 0.024
    data.tails.rotation.set(
      -0.17 + 0.16 * Math.sin(9 * t + id),
      0.108 * Math.sin(7 * t),
      -0.09 + 0.11 * Math.sin(11 * t + id),
    )
  }
  if (data.coronet) {
    data.coronet.visible = level >= 6
    const y = [0.476, 0.569, 0.436, 0.492, 0.535, 0.483, 0.453, 0.459, 0.432, 0.523, 0.43, 0.51,.461,.54,.484,.459,.539][id]
    data.coronet.position
      .set(0, y + 0.012 * Math.sin(t * 3), -0.075)
      .applyQuaternion(data.head.quaternion)
      .add(data.head.position)
    data.coronet.quaternion.copy(data.head.quaternion)
    data.coronet.rotateZ(-0.11)
    data.coronet.scale.setScalar(1 + 0.048 * Math.min(5, Math.max(0, rank - 1)))
  }
}
