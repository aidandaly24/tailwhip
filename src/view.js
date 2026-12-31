import { battleScene } from './battle-view.js'
import { runawayTrophy } from './trophy.js'
import { racingFlair, whipPose } from './flair.js'
import { driverGear, kartGear } from './regalia.js'
import { impactEffects } from './impacts.js'
import { crush, crownHit } from './items.js'
import { animatePilot, pilot, podiumScene, batchArms } from './animation.js'
import { fracture, rampHeight, courseId } from './courses.js'
import { weapons } from './weapons.js'
import { V, pi, lettering } from './parts.js'
import { effects, airflow, trailSystem } from './effects.js'
import { tireLights } from './traction.js'
import { blocksChase } from './visibility.js'
import * as T from 'three'
import { seatMotion, chaseLens } from './seat-motion.js'
import { bend, clamp, road, driver, palette, L, mod, ease, gates } from './sim.js'
import { kart, rival, customize, batchRivals } from './kart.js'
import { fortress } from './fortress.js'
import { setPieces } from './royal-run.js'
import { circuit } from './track.js'
import { sceneryFiles, upgrade } from './pipeline.js'
const up = V(0, 1, 0)
function sideHop(car) {
  const dir = car.local === false ? Math.sign(car.steer) : car.hopDir
  return (dir || 0) * (car.hop || 0)
}
function shotCenter(car, at, scale) {
  const aim = at.p.clone()
  aim.y += 0.91 * scale + (car.air || rampHeight(car.d, car.x, car.openTime)) + (car.hop || 0)
  return aim
}
const orbitRadius = (aspect) => (aspect < 0.95 ? Math.max(4.22, 3.5 / aspect) : 4.8)
export async function createView(root, settings, progress, stage) {
  const base = new URLSearchParams(location.search).has('baseline')
  const scenery = sceneryFiles(base)
  const fonts = ['italic 800 48px Condensed', '80px Display', '24px Barlow']
  const portraits = new Image()
  portraits.src = '/crew.webp?v=13'
  const files = [...scenery, ...fonts.map((f) => document.fonts.load(f).catch(() => [])), portraits.decode()]
  let loaded = 0
  // Count completed files, reserving the last quarter for scene construction and GPU work.
  const assets = await Promise.all(
    files.map(async (file) => {
      const asset = await file
      progress(5 + Math.floor((70 * ++loaded) / files.length))
      return asset
    }),
  )
  const [sprite, ...textures] = assets.slice(0, scenery.length)
  await stage(76, 'Building circuit')
  const renderer = new T.WebGLRenderer({
    powerPreference: 'high-performance',
    antialias: false,
    alpha: false,
  })
  root.prepend(renderer.domElement)
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(57, 1, 0.09, 520)
  scene.background = new T.Color(0x89bce5)
  const sky = new T.HemisphereLight(0xffffff, 0x979ca7, 1.92),
    sun = new T.DirectionalLight(0xfff6ed, 2.05)
  sun.position.set(32, 38, -12)
  scene.add(sky, sun, sun.target)
  const track = circuit(scene)
  const flair = racingFlair(scene)
  const prize = runawayTrophy(scene)
  await stage(83, 'Preparing karts')
  // The arena borrows this complete rig, including instanced arms and
  // wheels. No duplicate character meshes or extra WebGL context.
  const fleet = new T.Group()
  scene.add(fleet)
  const karts = [kart(), rival(1)]
  for (let i = 2; i < 8; i++) karts.push(rival(i, karts[1]))
  const ghostKart = rival(1, karts[1])
  const batches = batchRivals(fleet, karts.slice(1))
  const sleeves = batchArms(fleet, karts.slice(1))
  const fx = karts.map((g) => {
    const contact = new T.Group()
    // Keep projected tire contact on the road when the chassis is in flight.
    for (const mesh of [...g.children])
      if (mesh.isMesh && mesh.material === g.userData.shadow.material) contact.add(mesh)
    g.userData.contact = contact
    fleet.add(g, contact)
    return effects(g, scene)
  })
  const podiumUpdate = podiumScene(scene)
  const weaponUpdate = weapons(scene)
  const impacts = impactEffects(scene, camera)
  const bounds = new T.Frustum(),
    projection = new T.Matrix4(),
    region = new T.Sphere()
  const trails = trailSystem(scene)
  const lights = tireLights(scene)
  const sight = V()
  const pressure = { car: null, offset: 0, gap: 0 }
  const wind = airflow(scene, camera)
  const ghostMat = new T.ShaderMaterial({
    uniforms: { strength: { value: 0 } },
    transparent: true,
    depthWrite: false,
    vertexShader: `#include <morphtarget_pars_vertex>
    varying float fresnel;varying vec3 objectPoint;
    void main(){
     #include <begin_vertex>
     #include <morphtarget_vertex>
     vec4 v=modelViewMatrix*vec4(transformed,1.);
     fresnel=1.-abs(dot(normalize(normalMatrix*normal),normalize(-v.xyz)));
     objectPoint=(modelMatrix*vec4(transformed,1.)).xyz;gl_Position=projectionMatrix*v;
    }`,
    fragmentShader: `varying float fresnel;varying vec3 objectPoint;
      uniform float strength;
      void main(){
        float bands=.75+.25*sin(objectPoint.y*137.);
        gl_FragColor=vec4(.067,1.72,2.84,strength*bands*(.152+.64*fresnel*fresnel));
      }`,
  })
  ghostKart.traverse((o) => {
    if (o.isMesh) {
      o.material = ghostMat
      o.castShadow = false
      o.receiveShadow = false
    }
  })
  ghostKart.userData.shadow.visible = false
  scene.add(ghostKart)
  sprite.colorSpace = T.SRGBColorSpace
  track.tree.map = sprite
  track.tree.alphaTest = 0.43
  track.tree.color.set(0xffffff)
  if (!base) await stage(90, 'Setting up lighting')
  const pipeline = base
    ? null
    : upgrade({ renderer, camera, scene, sky, sun, track, karts, batches, fleet, settings }, textures)
  let width,
    height,
    fov = 56,
    lastMode = '',
    lastCharacter = -1,
    frames = 0
  const menuCar = driver(0)
  menuCar.d = 23
  menuCar.x = 0
  let zeroPlate, fittingRoom, fittingDriver, arena, palace, palaceKey=''
  function resize() {
    width = innerWidth
    height = innerHeight
    camera.aspect = width / height
    // Reframe immediately across portrait/landscape changes.
    lastMode = ''
    renderer.setSize(width, height, false)
    pipeline?.resize()
  }
  resize()
  addEventListener('resize', resize)
  const motionPreference = matchMedia('(prefers-reduced-motion: reduce)')
  const seats = karts.map(() => seatMotion())
  const mobile = matchMedia('(pointer:coarse)').matches
  let currentCourse = courseId,
    lastFocus = -1,
    lastCar = null,
    lastDistance = 0,
    lastStyle = -1
  let cameraSide = 1,
    lastLens = 0
  const markerPoint = new T.Vector3()
  let corner = 0,
    power = 0,
    bank = 0,
    altitude = 0,
    giant = 0,
    viewYaw = 0
  function setCourse(id) {
    if (currentCourse === id) return
    track.rebuild()
    currentCourse = courseId
    lastMode = ''
    lastCar = null
  }
  function draw({
    mode,
    cars = [],
    time = 0,
    dt = 0.016,
    angle = 0,
    count = 0,
    preview = null,
    concealed = false,
    tryLook = null,
    showSuit = false,
    menuWrap = settings.wrap || 0,
    intro = 1,
    podium = 0,
    focusIndex = 0,
    ghost = null,
    gear = 1,
    prestige = 1,
    rear = false,
    lens = 0,
    film = null,
    filmSide = 0,
    capture = false,
    orbit = null,
    conversation = null,
    chapter=null,
    storyObjects=null,
    chaseCup = null,
    battle = null,
    cut = false,
    ranking = [],
  }) {
    const reduced = motionPreference.matches
    const stageIndex=chapter??conversation?.index
    const newKey=stageIndex>=15&&stageIndex<=24?stageIndex+'-'+courseId:''
    if(palaceKey!==newKey){
      palace?.dispose()
      palaceKey=newKey
      palace=palaceKey?fortress(scene,stageIndex,storyObjects||setPieces(stageIndex)):null
    }
    if (battle) {
      arena ??= battleScene({
        scene, camera, track, karts, fleet, batches, sleeves, seats, sun, fx, settings, renderer, pipeline,
      })
      arena.draw(battle, { dt, time, count, rear, intro, reduced, width, height })
      lastMode = 'battle'
      frames++
      return
    }
    if (fleet.parent !== scene) arena.release()
    if (currentCourse !== courseId) setCourse(courseId)
    const race = ['race', 'paused', 'spectate'].includes(mode) && cars.length > 0,
      results = mode === 'results' && cars.length > 0,
      menu = !race && !results
    const c = menu || results ? menuCar : cars[focusIndex] || cars[0]
    palace?.update(c.d,time)
    const r = results ? road(10) : road(c.d, c.x)
    const masked = menu && concealed
    const fitting = menu && showSuit && !masked
    const chosen = menu ? (masked ? 0 : (preview ?? settings.character ?? 0)) : c.character
    const aspect = width / height,
      portrait = aspect < 0.95,
      near = settings.cam === 1
    const look = masked ? 1 : menu ? (tryLook ?? settings.looks?.[chosen] ?? 0) : 0
    const style = menu
      ? (masked ? 1 << 20 : 0) +
        (fitting ? 1 << 18 : 0) +
        menuWrap * 33554432 +
        gear * 2097152 +
        65536 * look +
        4096 * settings.color +
        64 * (settings.body || 0) +
        16 * (settings.outfit || 0) +
        4 * (settings.wheels || 0) +
        (settings.exhaust || 0)
      : 0
    const changed =
      cut ||
      style !== lastStyle ||
      c !== lastCar ||
      mode !== lastMode ||
      chosen !== lastCharacter ||
      focusIndex !== lastFocus ||
      Math.abs(c.d - lastDistance) > 21
    const delta = clamp(dt, 0, 0.095)
    // Use the same contact envelope for the camera, pilot and suspension.
    for (let i = 0; i < karts.length; i++) {
      const car = race ? cars[i] : null
      const rig = karts[i].userData
      // Compress before lift, settle once at contact, then unload. This envelope
      // is sampled from simulation time and is independent of display rate.
      const load = car?.hopTime ? (car.hopDir ? 0.36 : 0.24) - car.hopTime : 1
      const t = car?.settle ? 1 - car.settle / 0.18 : 1
      const squeeze = load < 0.078 ? 0.47 * Math.sin((pi * load) / 0.078) ** 2 : 0
      const impact =
        t < 1
          ? 0.79 * Math.sin(pi * t * 1.64) * Math.exp(-t * 2.3) * (1 - t * t)
          : car?.landed
            ? Math.sin((pi * car.landed) / 0.24)
            : 0
      rig.seat = seats[i](car, time, changed || reduced || count > 0)
      rig.compression = squeeze + impact
      rig.roll = changed ? 0 : ease(rig.roll || 0, car ? -sideHop(car) * 0.38 : 0, 26, delta)
    }
    const flyby = race && intro < 1 && !reduced
    const blend = flyby ? intro * intro * (3 - 2 * intro) : 1
    const motion = (v, next, k) => (changed ? next : ease(v, next, k, delta))
    const seat = (karts[focusIndex] || karts[0]).userData.seat
    power = reduced ? 0 : motion(power, c.boost ? 1 : 0, c.boost ? 10 : 4.7)
    // Preview the line with lateral acceleration rather than digital steering.
    const load = race && !c.air ? clamp((bend(c.d + 8, 21) * c.v * c.v) / 31, -1, 1) : 0
    corner = reduced ? 0 : motion(corner, load, 6.5)
    giant = motion(giant, c.giant ? 1 : 0, 8)
    altitude = motion(altitude, (c.air || 0) * 0.74 + rampHeight(c.d, c.x) * 0.61, 14)
    viewYaw = motion(viewYaw, c.yaw || 0, c.hopTime ? 5.5 : 8)
    const burst = reduced || !c.exitPerfect ? 0 : Math.min(1, c.exitPerfect * 3.6)
    bank = reduced ? 0 : motion(bank, -viewYaw * (c.drift ? 0.09 : 0.067) - corner * 0.026, 7)
    const chaseFov = chaseLens(near, reduced, c.v, power, giant, burst * (c.chain > 1 ? 4.4 : 3.4))
    const goal = menu ? (portrait ? 45 : 32) : results ? 38 : chaseFov
    if (changed || !seat.hold) fov = motion(fov, goal, burst && fov < goal ? 10 : 5.8)
    camera.clearViewOffset()
    camera.fov = flyby ? T.MathUtils.lerp(portrait ? 43 : 34, fov, blend) : fov
    camera.aspect = aspect
    if (fitting) {
      // Leave room for the garage controls above the ears and below the shoes.
      const a = -0.39 + angle
      const top = Math.max(62, height * (portrait ? 0.074 : 0.098))
      const base = portrait ? 0.46 * height - 32 : 0.87 * height - 37
      const space = Math.max(0.3, (base - top) / height)
      const span = (gear >= 6 ? 2.17 : 2.045) / space
      const dist = Math.max((portrait ? 3.24 : 5.34) / aspect, span / (2 * Math.tan((camera.fov * pi) / 360)))
      const aim = gear >= 6 ? 1.052 : 0.99
      camera.position
        .copy(r.p)
        .add(V(Math.sin(a) * dist, aim + dist * 0.08, -Math.cos(a) * dist).applyAxisAngle(up, r.yaw))
      camera.lookAt(r.p.clone().add(V(0, aim, 0)))
      camera.setViewOffset(
        width,
        height,
        portrait ? 0 : -width * 0.154,
        (height - top - base) / 2,
        width,
        height,
      )
    } else if(mode==='reveal'){
      const t=reduced?1:Math.min(1,time/4.5),rise=t*t*(3-2*t)
      const a=-1.48+rise*1.126
      const dist=portrait?Math.max(3.9/aspect,5.7)+1.4*(1-rise):6.18-1.37*rise
      camera.position.copy(r.p).add(V(Math.sin(a)*dist,1.29+.35*rise,-Math.cos(a)*dist).applyAxisAngle(up,r.yaw))
      camera.lookAt(r.p.clone().add(V(0,.81,0)))
      if(!portrait)camera.setViewOffset(width,height,-width*.1,0,width,height)
    } else if (menu) {
      const a = -0.68 + angle
      const dist = portrait
        ? mode === 'garage'
          ? Math.max(4.35 / aspect, 8.5)
          : mode === 'mastery'
            ? Math.max(4.14 / aspect, 6.35)
            : Math.max(3.86 / aspect, 6)
        : mode === 'mastery'
          ? Math.max(5.65, 11.9 / aspect)
          : Math.max(4.63, 8.5 / aspect)
      camera.position
        .copy(r.p)
        .add(V(Math.sin(a) * dist, 0.69 + dist * 0.075, -Math.cos(a) * dist).applyAxisAngle(up, r.yaw))
      camera.lookAt(r.p.clone().add(V(0, 0.663, 0)))
      camera.setViewOffset(
        width,
        height,
        // Center the projecting front splitter as the kart turns.
        portrait
          ? width * Math.sin(a) * (mode === 'mastery' ? 0.061 * Math.cos(a) : 0.055)
          : -width * (mode === 'mastery' ? 0.224 : 0.154),
        portrait
          ? height * (mode === 'garage' ? 0.26 : mode === 'mastery' ? 0.175 : mode === 'home' ? 0.114 : 0.073)
          : -height * 0.04,
        width,
        height,
      )
    } else if (results) {
      const a = reduced ? -0.09 : -0.265 * Math.exp(-podium * 0.73) + 0.036 * Math.sin(podium * 0.58)
      const dist =
        (portrait ? Math.max(9.94, 8.15 / aspect) : Math.max(7.2, 16.8 / aspect)) +
        (reduced ? 0 : 0.66 * Math.exp(-podium * 2.45))
      camera.position
        .copy(r.p)
        .add(V(Math.sin(a) * dist, 1.35 + dist * 0.105, -Math.cos(a) * dist).applyAxisAngle(up, r.yaw))
      camera.lookAt(r.p.clone().add(V(0, 1.66, 0)))
      camera.setViewOffset(
        width,
        height,
        portrait ? 0 : width * 0.235,
        portrait ? height * 0.269 : 0,
        width,
        height,
      )
    } else {
      const back =
        (near ? (portrait ? 5.3 : 3.81) : portrait ? 6.9 : 5.35) +
        giant * 1.36 +
        power * 0.26 +
        seat.pitch * 0.25
      const dip = seat.drop * 0.124 - seat.pitch * 0.083
      const x = c.x - viewYaw * 0.91 + seat.side * 0.098
      const eye = road(c.d - back, x, (near ? 1.84 : portrait ? 2.58 : 2.24) + giant * 0.62 + altitude - dip)
      const target = road(
        c.d + 6,
        c.x * 0.874 + viewYaw * 1.37 + corner * (portrait ? 0.35 : 0.59),
        1.04 + altitude * 0.66 + giant * 0.374,
      )
      camera.position.copy(eye.p)
      if (flyby) {
        const side = c.x >= 0 ? 1 : -1
        // A single polar arc keeps the kart centered through the fly-by. Match
        // chase bearing, distance and elevation exactly at the end of the sweep.
        const end = eye.p.clone().sub(r.p).applyAxisAngle(up, -r.yaw)
        const azimuth = side * pi - Math.atan2(end.x, end.z)
        const a = T.MathUtils.lerp(side * 0.459, azimuth, blend)
        const radius =
          T.MathUtils.lerp(portrait ? Math.min(7.48, 3.53 / aspect) : 4.83, Math.hypot(end.x, end.z), blend) +
          0.62 * Math.sin(pi * blend)
        const height = T.MathUtils.lerp(1.18, end.y, blend) + 2.39 * Math.sin(pi * blend)
        camera.position
          .set(Math.sin(a) * radius, height, -Math.cos(a) * radius)
          .applyAxisAngle(up, r.yaw)
          .add(r.p)
        target.p.lerp(r.p.clone().add(V(0, 0.837, 0)), 1 - T.MathUtils.smoothstep(blend, 0.84, 1))
      }
      camera.lookAt(target.p)
      camera.rotateZ(bank - seat.side * 0.022)
      // Stay on one side for the entire shot, even across the centre line.
      if (changed || lens !== lastLens) cameraSide = c.x > 0 ? -1 : 1
      lastLens = lens
      if (conversation) {
        const { wide, side, pan } = conversation
        const aim = road(4.4, wide ? 0 : 1.18 * side, portrait ? 0.71 : 0.86)
        const back = wide ? (portrait ? Math.max(6.9, 4.65 / aspect) : 6.82) : portrait ? 5.27 : 4.58
        const eye = road(
          4.4 + back + 0.28 * pan,
          (wide ? -0.28 : 1.53) * side + pan * 0.58,
          wide ? 2.13 : 1.73,
        )
        camera.position.copy(eye.p)
        camera.lookAt(aim.p)
        camera.fov = portrait ? 62 : wide ? 42 : 39
      } else if (orbit) {
        const scale = c.giant ? 1.46 : 1
        const radius = (orbitRadius(aspect) * scale) / orbit.zoom
        const side = radius * Math.cos(orbit.pitch)
        const aim = shotCenter(c, r, scale)
        camera.position
          .set(side * Math.sin(orbit.yaw), radius * Math.sin(orbit.pitch), -side * Math.cos(orbit.yaw))
          .applyAxisAngle(up, r.yaw)
          .add(aim)
        camera.lookAt(aim)
        camera.fov = orbit.fov || (portrait ? 54 : 38)
      } else if (film !== null || (filmSide && lens === 1)) {
        // Offset the eye from the actual kart in its local road frame.
        // Looking down a different part of a tight bend can miss a jump.
        const shot = film !== null
        const side = filmSide || cameraSide
        const scale = 1 + 0.46 * giant
        const aim = shotCenter(c, r, scale)
        const lateral = side * (shot ? (portrait ? Math.max(6.4, 3.18 / aspect) : 5.4) : 4.2)
        const along = shot ? 6.3 - 6.1 * film : 4.6
        const rise = shot ? 0.54 + 2.25 * (1 - film) ** 2 : 0.73
        camera.position.set(lateral, rise, -along).multiplyScalar(scale).applyAxisAngle(up, r.yaw).add(aim)
        camera.lookAt(aim)
        camera.fov = portrait ? 61 : 43
      } else if (!flyby && (rear || lens)) {
        const high = lens === 2,
          side = cameraSide
        const lateral = rear ? 0 : high ? 2.6 : side * 4.2
        const along = rear ? 5.3 : high ? -4 : 4.6
        const altitude = high ? 10.4 : rear ? 2.18 : 1.64
        const point = road(c.d + along, c.x + lateral, altitude + (c.air || 0) * 0.66)
        const aim = road(c.d + (rear ? -5 : high ? 3 : 0), c.x * 0.93, 0.92 + (c.air || 0) * 0.66)
        camera.position.copy(point.p)
        camera.lookAt(aim.p)
        camera.fov = rear ? 68 : high ? 63 : portrait ? 61 : 43
      }
    }
    prize(conversation || chaseCup, reduced)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    const crop = race && (mobile || settings.quality === 'fast') && settings.quality !== 'high'
    if (crop)
      bounds.setFromProjectionMatrix(
        projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
      )
    // Directly following karts must not hide the steering target or fill
    // the chase camera. Keep racing, weapons and the rear camera independent.
    const chase = race && !conversation && !flyby && !rear && !orbit && !lens && film === null && count <= 0
    pressure.car = null
    pressure.gap = Infinity
    if (chase) {
      sight.copy(r.p)
      sight.y += (c.air || 0) + (c.hop || 0) + (c.giant ? 1.37 : 0.92)
    }
    impacts.begin()
    karts.forEach((g, i) => {
      const car = menu ? (i ? null : menuCar) : race ? cars[i] : null
      const { contact, body, avatar, wheelRefs } = g.userData
      const behind = rear ? 166 : film !== null || lens || orbit ? 85 : 12
      const z = car ? mod(car.d - c.d + behind, L) - behind : 0
      let visible = !fitting && !!car && z < 170 && (!race || !car.offline)
      if (
        visible &&
        chase &&
        c.competitive &&
        car !== c &&
        Math.abs(car.d - c.d) < 2.4 &&
        Math.abs(car.x - c.x) < 1.35
      )
        visible = false
      const pos = visible ? road(car.d, car.x) : null
      const blocked =
        visible &&
        chase &&
        car !== c &&
        z < -1.17 &&
        z > -9 &&
        blocksChase(
          camera.position,
          sight,
          pos.p,
          pos.p.y + (car.air || 0) + (car.hop || 0),
          car.giant,
          !changed && g.userData.obscured,
        )
      g.userData.obscured = blocked
      if (blocked) {
        visible = false
        if (-z < pressure.gap) {
          pressure.car = car
          pressure.gap = -z
          pressure.offset = car.x - c.x
        }
      }
      // Check the airborne body, keeping a margin for contact shadows and attached effects.
      // Projectiles and track hazards continue simulating and rendering independently.
      if (crop && visible && car !== c) {
        region.center.copy(pos.p)
        region.center.y += 1 + (car.air || 0)
        region.radius = car.giant || car.signatureTime || car.hit ? 6 : 3.65
        visible = bounds.intersectsSphere(region)
      }
      g.visible = contact.visible = visible
      fx[i](visible && race ? car : null, cars, time, reduced)
      if (!visible) return
      const id = menu ? chosen : car.character
      const appearance = menu ? settings : car
      const paint = masked ? '#344776' : palette[menu ? (preview ?? settings.color) : car.color]
      if(id===16&&!zeroPlate)zeroPlate=lettering('00','#ffcb46','#131821',1.77).map
      g.userData.number.map = id===16?zeroPlate:(karts[car.slot ?? i] || g).userData.plate
      customize(g, car, appearance, paint, time, menu)
      const far = race && z > (mobile && settings.quality !== 'high' ? 19 : 30) && car !== c
      const place = menu ? 0 : ranking.indexOf(car) + 1
      let gaze = 0
      if (race && !far && !reduced && !car.stun && !car.air && !car.done) {
        let urgency = 0
        for (const other of cars) {
          const gap = car.d - other.d
          const rival = other.character === car.rival
          if (
            other !== car &&
            !other.offline &&
            !other.done &&
            gap > 0.4 &&
            gap < (rival ? 11 : 8) &&
            other.v > car.v + (rival ? 0.5 : 1.5) &&
            Math.abs(other.x - car.x) < (rival ? 5 : 4)
          ) {
            const threat = (other.v - car.v) / gap + (rival ? 1.5 : 0)
            if (threat > urgency) {
              urgency = threat
              gaze = (other.x >= car.x ? -1 : 1) * (rival ? 1.28 : 1)
            }
          }
        }
      }
      car.glance = cut ? gaze : ease(car.glance || 0, gaze, 7, delta)
      const salute = mode === 'mastery' && gear === 4 && !reduced
      if (menu) menuCar.gear = gear
      animatePilot(
        avatar,
        car,
        id,
        masked ? 2 : appearance.outfit || 0,
        time,
        delta,
        menu && !salute,
        salute ? 0 : -1,
        place,
        far,
        menu ? look : car.look,
        masked,
        cut,
        reduced,
        g.userData.seat,
      )
      const kit = masked || far ? 1 : menu ? gear : car.gear || 1
      const rank = menu ? prestige : car.prestige || 1
      kartGear(g, id, kit, reduced ? 0 : time, rank, masked ? 0 : menu ? menuWrap : car.wrap)
      driverGear(avatar, id, kit, reduced ? 0 : time, rank)
      const giantSize = 1 + 0.48 * (g.userData.size = motion(g.userData.size || 0, car.giant ? 1 : 0, 10))
      const ramp = rampHeight(car.d, car.x, car.openTime)
      const air = (car.air || ramp) + (car.hop || 0)
      const launch = (g.userData.launch = motion(
        g.userData.launch || 0,
        car.air ? clamp((car.rise || 0) * 0.019, -0.14, 0.178) : ramp ? 0.097 : 0,
        27,
      ))
      const trick = car.trick ? car.trick * car.trick * (3 - 2 * car.trick) : 0
      const tumble = 2 * pi * trick * (id % 2 ? -1 : 1) + g.userData.roll
      const special =
        car.reaction === crush || car.reaction === crownHit || car.reaction === 2 || car.reaction === 5
      // Hold the contact pose for 40 ms before the spin. No input, position
      // or simulation clock is paused. Finish at the original stun deadline.
      const slip = car.stun && !special && !reduced ? Math.min(1, car.stun / 0.6) : 0
      const heading = pos.yaw - car.yaw + (slip ? 2 * pi * slip * (2 - slip) : 0)
      g.position.copy(pos.p)
      // Rotate around the centre of the vehicle, never around a tire contact patch.
      const pivot = 0.742 * giantSize
      const drop = car.air ? 0 : fracture(car.d, car.x, time)
      g.position.y += air + pivot + drop
      const flick = whipPose(car, reduced)
      g.rotation.set(pos.pitch + launch, heading + 0.38 * flick, tumble + 0.11 * flick, 'YXZ')
      g.scale.setScalar(giantSize)
      g.position.sub(V(0, pivot, 0).applyQuaternion(g.quaternion))
      contact.position.copy(pos.p)
      contact.position.y += ramp + drop
      contact.rotation.set(pos.pitch + (ramp ? 0.097 : 0), heading, 0, 'YXZ')
      contact.scale.setScalar(giantSize * (1 - 0.07 * Math.min(air, 3)))
      contact.children.forEach((shadow) => (shadow.visible = shadow === g.userData.shadow || air < 0.15))
      const hit = g.userData.compression
      const rev = !reduced && car.rev && count > 0 ? car.rev : 0
      body.position.y = -0.05 * hit + (rev ? 0.006 * rev * Math.sin(count * 84) : 0)
      const weightShift = menu || reduced ? 0 : clamp(-car.steer * car.v * 0.013, -0.6, 0.6)
      const roll = car.drift ? 0.06 * car.driftDir + 0.023 * car.steer : car.steer * 0.035
      // Fold load into the target, never add it once per display frame.
      body.rotation.z = motion(body.rotation.z, roll - weightShift * 0.033 - g.userData.seat.side * 0.025, 14)
      body.rotation.x =
        0.048 * sideHop(car) * Math.sign(car.hopDir || 0) +
        0.019 * hit -
        0.017 * (car.boost ? 1 : 0) +
        g.userData.seat.pitch * 0.046
      const load = menu || reduced ? 0 : clamp(hit + (car.braking ? 0.22 : 0), -0.35, 1)
      body.position.y -= 0.017 * load
      if(g.userData.controls)g.userData.controls.rotation.z=menu?0:-car.steer*.515
      for (const ref of wheelRefs) {
        const { axis, g: wheel, front, side } = ref
        const compression = clamp(
          0.013 + load * 0.076 + weightShift * side * 0.049 + (front && car.braking ? 0.03 : 0),
          0,
          0.14,
        )
        axis.scale.set(1 + compression * 0.39, 1 - compression, 1)
        axis.position.y = (front ? 0.243 : 0.282) * (1 - compression)
        axis.rotation.y = front
          ? menu
            ? -0.22
            : (car.drift ? 0.24 * car.driftDir * Math.min(1, car.drift / 0.23) : 0) - car.steer * 0.4
          : 0
        wheel.rotation.x = (-side * car.d) / (front ? 0.243 : 0.282)
      }
      g.userData.raceWheels?.(crop)
      if (race) impacts.apply(g, car, far, reduced, crop)
    })
    impacts.end()
    batches.update(crop ? bounds : null)
    sleeves(crop ? bounds : null)
    ghostKart.visible = false
    if (ghost && race) {
      const gap = mod(ghost.d - c.d + 7, L) - 7
      const proximity = Math.hypot(gap, c.x - ghost.x)
      if (gap < 121 && proximity > 0.38) {
        const position = road(
          ghost.d,
          ghost.x,
          (ghost.air || rampHeight(ghost.d, ghost.x)) +
            (ghost.hop || 0) +
            (ghost.air ? 0 : fracture(ghost.d, ghost.x, time)),
        )
        const trick = ghost.air && ghost.trick ? ghost.trick : 0
        const roll =
          2 * pi * trick * trick * (3 - 2 * trick) * (ghost.character % 2 ? -1 : 1) -
          Math.sign(ghost.steer) * Math.max(0, (ghost.hop || 0) - 0.08) * 0.46
        ghostKart.rotation.set(position.pitch, position.yaw - (ghost.yaw || 0), roll, 'YXZ')
        ghostKart.position.copy(position.p)
        ghostKart.position.y += 0.742
        ghostKart.position.sub(V(0, 0.742, 0).applyQuaternion(ghostKart.quaternion))
        ghostMat.uniforms.strength.value = 0.61 * T.MathUtils.smoothstep(proximity, 0.38, 1.97)
        animatePilot(ghostKart.userData.avatar, ghost, ghost.character ?? c.character, 0, time, delta, false)
        ghostKart.visible = true
      }
    }
    trails(
      race ? cars : [],
      karts,
      time,
      delta,
      cut || (lastCar !== c && lastMode !== 'spectate' && mode !== 'spectate'),
      mobile || settings.quality === 'fast',
      reduced,
    )
    lights(race && !flyby && !reduced ? c : null, karts[focusIndex], time, changed)
    wind(
      time,
      race && !flyby ? power : 0,
      race && !reduced ? c.draft || 0 : 0,
      race && !flyby && !reduced ? c.v : 0,
    )
    weaponUpdate(race ? cars : [], time)
    if (fittingRoom) fittingRoom.visible = fitting
    if (fitting) {
      if (!fittingRoom) {
        // Reuse the ceremony rig and existing contact texture. Build only on first visit.
        fittingRoom = new T.Group()
        fittingDriver = pilot(false, true)
        const shade = new T.Mesh(new T.PlaneGeometry(1.34, 1.12), karts[0].userData.shadow.material)
        shade.rotation.x = -pi / 2
        shade.position.y = 0.013
        fittingRoom.add(fittingDriver, shade)
        scene.add(fittingRoom)
      }
      fittingRoom.position.copy(r.p)
      fittingRoom.rotation.set(r.pitch, r.yaw, 0, 'YXZ')
      const t = reduced ? 0 : time
      menuCar.gear = gear
      animatePilot(
        fittingDriver,
        menuCar,
        chosen,
        settings.outfit || 0,
        t,
        delta,
        true,
        -1,
        0,
        false,
        look,
        false,
        changed,
        reduced,
      )
      driverGear(fittingDriver, chosen, gear, t, prestige)
    }
    podiumUpdate(results ? (ranking.length ? ranking : cars) : null, reduced ? 0 : podium, delta)
    track.items.forEach((g, i) => {
      const z = mod(gates[i].d - c.d + (rear ? 145 : 30), L) - (rear ? 145 : 30)
      g.visible =
        race &&
        !c.trial &&
        !(c.pickupsAt?.[i]>time) &&
        (rear ? z > -140 && z < 5 : z < 140 && z > -5) &&
        !(z <= 0 && c.roll && Math.abs(gates[i].x - c.x) < 1.61)
      if (crop && g.visible) {
        region.center.copy(g.position)
        region.radius = g.userData.double ? 2.9 : 1.6
        g.visible = bounds.intersectsSphere(region)
      }
      if (g.visible) {
        g.rotation.y = g.userData.yaw + (reduced ? 0 : time * 2.85 + 0.25 * i)
        g.rotation.z = 0.17 * Math.cos(time * 2 + i)
        g.position.y = g.userData.height + 0.147 * Math.sin(time * 3.4 + i)
      }
    })
    track.lamps.forEach((g, i) => {
      g.material.emissive.set(count > 0 ? 0xff0900 : 0x1aff6e)
      g.material.emissiveIntensity = count > 0 ? (Math.abs(i - 2) <= 3 - Math.ceil(count) ? 3 : 0) : 2.5
    })
    flair(race ? cars : null, karts, c, time, reduced)
    track.update(time, camera, !race, c.d, reduced, c)
    if (!pipeline) track.cull(camera)
    if (pipeline) pipeline.render({ focus: r.p, dt, menu, results, cut: changed, car: c, capture, reduced })
    else renderer.render(scene, camera)
    lastStyle = style
    lastMode = mode
    lastFocus = focusIndex
    lastCharacter = chosen
    lastDistance = c.d
    lastCar = c
    frames++
  }
  return {
    draw,
    pressure,
    orbitFromCamera(car) {
      const at = road(car.d, car.x)
      const scale = car.giant ? 1.46 : 1
      const offset = camera.position
        .clone()
        .sub(shotCenter(car, at, scale))
        .applyAxisAngle(up, -at.yaw)
      return {
        yaw: Math.atan2(offset.x, -offset.z),
        pitch: Math.atan2(offset.y, Math.hypot(offset.x, offset.z)),
        zoom: (orbitRadius(camera.aspect) * scale) / Math.max(0.01, offset.length()),
        fov: camera.fov,
      }
    },
    projectRacer(car) {
      const model = karts[car.i]
      if (!model?.visible) return null
      markerPoint.copy(model.position)
      markerPoint.y += car.giant ? 3.55 : 2.54
      markerPoint.project(camera)
      const x = Math.round(width * (0.5 + markerPoint.x * 0.5))
      const y = Math.round(height * (0.5 - markerPoint.y * 0.5))
      if (
        markerPoint.z < -1 ||
        markerPoint.z > 1 ||
        x < 42 ||
        x > width - 42 ||
        y < Math.min(height * 0.34, 129) ||
        y > height * 0.71
      )
        return null
      return { x, y }
    },
    greet(time) {
      menuCar.greetAt = time
    },
    resize,
    environment:scene.environment,
    // The street scenes borrow the resident maps and render targets. The
    // circuit still owns them when a street scene is unloaded.
    street: pipeline?.street,
    surfaces: { asphalt: track.asphalt, rock: track.rock, grass: track.grass, ridge: textures[1] },
    setCourse,
    karts,
    camera,
    renderer,
    get frames() {
      return frames
    },
  }
}
