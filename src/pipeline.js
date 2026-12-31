import { wetness } from './courses.js'
import { profile, shutter, stabilizeSun } from './photography.js'
import { airSource } from './airlight.js'
import { framePacer, lightTier, raceRatio } from './pacing.js'
import * as T from 'three'
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js'
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js'
import { V, pi, canvas, box, sphere, combine } from './parts.js'
import { road, clamp } from './sim.js'
import { skySource, tune, vary } from './weather.js'

// Start every required texture together so the loading screen knows the total up front.
export function sceneryFiles(baseline) {
  const load = new T.TextureLoader()
  const spruce = load.loadAsync('/spruce.webp')
  if (baseline) return [spruce]
  return [
    spruce,
    new HDRLoader().loadAsync('/sun.hdr'),
    ...[
      'ridge',
      'Color',
      'NormalGL',
      'Roughness',
      ...['Grass004', 'Rock030'].flatMap((name) => ['Color', 'NormalGL', 'Roughness'].map((t) => name + t)),
    ].map((s) => load.loadAsync('/' + s + '.webp')),
  ]
}

// Radiance stays linear until the final display pass. Keep the sky at optical infinity.
function lighting(ctx, textures) {
  const { renderer, scene, sky, sun, track } = ctx
  const clock = { value: 0 }
  const [hdr, back, map, normal, rough, ...terrain] = textures
  const pmrem = new T.PMREMGenerator(renderer)
  scene.environment = pmrem.fromEquirectangular(hdr).texture
  scene.environmentIntensity = 0.82
  pmrem.dispose()
  hdr.dispose()
  scene.environmentRotation.y = 0.45
  scene.fog = new T.FogExp2(0x55798b, 0.0052)
  sky.color.set(0xc6d8ff)
  sky.groundColor.set(0xa99181)
  sky.intensity = 0.61
  sun.color.set(0xffdfad)
  sun.intensity = 3.6
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -23, right: 23, bottom: -23, top: 23, near: 0.2, far: 145 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.bias = -0.00016
  sun.shadow.normalBias = 0.02
  sun.shadow.radius = 2
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate = false
  back.colorSpace = T.SRGBColorSpace
  back.wrapS = T.MirroredRepeatWrapping
  // The shader samples a normalized direction. A camera-centered cube has
  // the same projected rays, and rendering it last lets opaque surfaces reject sky pixels.
  const skyGeo = new T.BoxGeometry(2, 2, 2)
  const dome = new T.Mesh(
    skyGeo,
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { ridge: { value: back }, theme: { value: 0 }, cover: { value: 0 }, clock },
      vertexShader:
        'varying vec3 d;void main(){d=position;gl_Position=(projectionMatrix*modelViewMatrix*vec4(position,1.)).xyww;}',
      fragmentShader: skySource,
    }),
  )
  dome.frustumCulled = false
  dome.renderOrder = 1000
  scene.add(dome)
  function repeat(t) {
    t.wrapS = t.wrapT = T.RepeatWrapping
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
  }
  for (let t of [map, normal, rough]) repeat(t)
  map.colorSpace = T.SRGBColorSpace
  Object.assign(track.asphalt, {
    map,
    normalMap: normal,
    roughnessMap: rough,
    roughness: 1,
    metalness: 0.035,
  })
  track.asphalt.color.set(0xc6cadd)
  track.asphalt.normalScale.set(0.51, 0.51)
  track.tree.color.set(0xc3ceb5)
  // Mipmaps average the transparent gaps between needles. At distance,
  // ease the cutoff and let the last silhouettes recede into haze.
  track.tree.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <alphatest_fragment>',
      `float pineD=length(vViewPosition);
       float cutoff=mix(alphaTest,.215,smoothstep(34.,136.,pineD));
       if(diffuseColor.a < cutoff + smoothstep(240.,314.,pineD))discard;`,
    )
  }
  track.tree.emissiveMap = track.tree.map
  track.tree.emissive.set(0x65605f)
  for (const [i, m] of [track.grass, track.rock].entries()) {
    const [map, normalMap, roughnessMap] = terrain.slice(3 * i, 3 * i + 3)
    for (let t of [map, normalMap, roughnessMap]) {
      repeat(t)
      if (i) t.repeat.set(3, 2)
    }
    map.colorSpace = T.SRGBColorSpace
    Object.assign(m, { map, normalMap, roughnessMap })
    m.normalScale.setScalar(i ? 0.86 : 0.48)
    m.color.set(i ? 0xb9b6b4 : 0xa39a7a)
  }
  // Microscopic roughness variation for metals, painted plastic, fabrics and rubber
  const [rm, nm] = grain()
  for (const t of [rm, nm]) repeat(t)
  const grainify = (obj) => {
    let mat = obj.material
    if (!mat?.isMeshStandardMaterial || mat === track.asphalt || mat.normalMap || mat.userData.sandstone) return
    if (mat.userData.infield !== undefined) {
      const { map, normalMap, roughnessMap } = mat.userData.infield >= 4 ? track.rock : track.grass
      Object.assign(mat, { map, normalMap, roughnessMap })
      mat.normalScale.setScalar(0.62)
      return
    }
    if (mat.userData.volcanic) {
      const { map, normalMap, roughnessMap } = track.rock
      Object.assign(mat, { map, normalMap, roughnessMap })
      mat.normalScale.setScalar(1.65)
      return
    }
    const isHard = mat.roughness < 0.42
    mat.roughnessMap = rm
    mat.normalMap = nm
    mat.normalScale.setScalar(isHard ? 0.035 : 0.16)
    mat.roughness = Math.min(1, mat.roughness * 1.12)
    if (mat.vertexColors && !mat.userData.plush) {
      mat.normalMap = normal
      mat.roughnessMap = rough
      mat.normalScale.setScalar(0.44)
    }
  }
  scene.traverse(grainify)
  track.refresh = () => {
    track.root.traverse(grainify)
    tune(ctx, dome, clock)
  }
  track.refresh()
  return dome
}
function grain() {
  let seed = 912,
    count = 256 * 256,
    a = new Uint8Array(count * 4),
    b = new Uint8Array(count * 4)
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  for (let i = 0; i < count; i++) {
    let g = (200 + 55 * random()) | 0
    a.set([g, g, g, 255], i * 4)
    b.set([random() * 120 + 68, random() * 120 + 68, 244, 255], i * 4)
  }
  return [a, b].map((data) => {
    let t = new T.DataTexture(data, 256, 256)
    t.generateMipmaps = true
    t.minFilter = T.LinearMipmapLinearFilter
    t.magFilter = T.LinearFilter
    t.needsUpdate = true
    return t
  })
}
function target(depth = false, float = true) {
  return new T.WebGLRenderTarget(1, 1, {
    type: float ? T.HalfFloatType : T.UnsignedByteType,
    depthBuffer: depth,
    stencilBuffer: false,
  })
}
function reflection({ camera, scene, renderer, track }, rt, dome) {
  const mat = track.asphalt,
    mirror = new T.PerspectiveCamera(),
    matrix = new T.Matrix4(),
    finish = { value: 0 },
    weight = { value: 1 }
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      reflectionTex: { value: rt.texture },
      mirrorVP: { value: matrix },
      reflectWeight: weight,
      roadFinish: finish,
      skyline: dome.material.uniforms.ridge,
      venue: dome.material.uniforms.theme,
    })
    shader.vertexShader =
      'varying vec4 mirrorProj; uniform mat4 mirrorVP;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        '#include <project_vertex>\n mirrorProj=mirrorVP*modelMatrix*vec4(transformed,1.);',
      )
    shader.fragmentShader =
      'varying vec4 mirrorProj;uniform sampler2D reflectionTex; uniform float reflectWeight,roadFinish,venue;uniform sampler2D skyline;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
 outgoingLight=outgoingLight/(1.+outgoingLight*.53);
 float facing=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
 float fresnel=pow(1.-facing,3.);
 // Rubber builds up along the two tire paths. Vary the gloss along the
 // course without an additional texture or a camera-relative noise pattern.
 float trackX=abs(vMapUv.x);
 float rubber=1.-smoothstep(.085,.21,abs(trackX-.28));
 float fleck=texture2D(roughnessMap,vRoughnessMapUv*vec2(.83,.44)).g;
 float polished=roadFinish*(1.-smoothstep(30.,66.,length(vViewPosition)));
 polished*=clamp(1.07-.15*rubber-.43*fleck,.43,1.);
 float sheen=0.;
 if(reflectWeight>.01){
   vec2 uvR=mirrorProj.xy/mirrorProj.w*.5+.5;
   vec2 distortion=(texture2D(normalMap,vNormalMapUv).rg-.5)*vec2(.055,.094);
   vec3 refl=texture2D(reflectionTex,uvR+distortion).rgb;
   float edge=min(min(uvR.x,uvR.y),min(1.-uvR.x,1.-uvR.y));
   float mask=reflectWeight*smoothstep(.0,.072,edge)*step(.01,mirrorProj.w);
   outgoingLight=mix(outgoingLight,min(refl,vec3(3.8)),mask*(.088+.65*fresnel)*polished);
 }else if(reflectWeight<-.5){
   // A negative coverage tag in floating-point alpha distinguishes the road
   // from ordinary materials and additive lights in the single-pass resolve.
   sheen=(.078+.62*fresnel)*polished;
 }else if(venue==0.||venue==2.||venue==11.){
   vec3 ray=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
   vec2 coord=vec2(atan(ray.x,-ray.z)*.31831+.38,.69+.48*ray.y);
   vec3 sky=texture2D(skyline,coord).rgb;
   vec3 cloud=mix(vec3(.08,.21,.42),vec3(.72,.84,.96),smoothstep(.09,.8,sky.r));
   outgoingLight=mix(outgoingLight,cloud,(.054+.31*fresnel)*polished);
 }
 #include <opaque_fragment>\n if(sheen>0.)gl_FragColor.a=-sheen;`,
      )
  }
  const bounds = new T.Frustum()
  const up = new T.Vector3(), eye = new T.Vector3(), dir = new T.Vector3()
  const plane = new T.Plane(), clip = new T.Vector4(), q = new T.Vector4()
  const slope = new T.Euler()
  function prepare(focus, car, enabled, skip, screen) {
    finish.value = profile(dome.material.uniforms.theme.value).polish * (0.42 + 0.58 * wetness(track.clock.value))
    // Redrock's bone-dry finish contributes less than 1% even at grazing
    // angles. Keep the HDR reflections and skip the second full scene pass.
    if (dome.material.uniforms.theme.value === 9) {
      weight.value = 0
      return null
    }
    weight.value = enabled ? 1 : screen ? -1 : 0
    if (!enabled) return null
    if (skip) return bounds
    const a = road(car.d)
    up.set(0, 1, 0).applyEuler(slope.set(a.pitch, a.yaw, 0, 'YXZ'))
    eye.copy(camera.position).sub(focus).reflect(up).add(focus)
    camera.getWorldDirection(dir).reflect(up)
    mirror.position.copy(eye)
    mirror.up.set(0, 1, 0).applyQuaternion(camera.quaternion).reflect(up)
    mirror.lookAt(dir.add(eye))
    mirror.updateMatrixWorld()
    mirror.projectionMatrix.copy(camera.projectionMatrix)
    // Oblique near plane culls the underside of the track.
    plane.setFromNormalAndCoplanarPoint(up, focus).applyMatrix4(mirror.matrixWorldInverse)
    clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant)
    const proj = mirror.projectionMatrix.elements
    q.set(
      (Math.sign(clip.x) + proj[8]) / proj[0],
      (Math.sign(clip.y) + proj[9]) / proj[5],
      -1,
      (1 + proj[10]) / proj[14],
    )
    clip.multiplyScalar(2 / clip.dot(q))
    proj[2] = clip.x
    proj[6] = clip.y
    proj[10] = clip.z + 1
    proj[14] = clip.w
    mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert()
    matrix.multiplyMatrices(mirror.projectionMatrix, mirror.matrixWorldInverse)
    return bounds.setFromProjectionMatrix(matrix)
  }
  function draw() {
    mat.visible = false
    renderer.setRenderTarget(rt)
    renderer.render(scene, mirror)
    mat.visible = true
  }
  return { prepare, draw }
}
const vs = 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }'
function pass(fragmentShader, values) {
  const uniforms = Object.fromEntries(Object.entries(values).map(([key, value]) => [key, { value }]))
  const quad = new FullScreenQuad(
    new T.ShaderMaterial({
      uniforms,
      vertexShader: vs,
      fragmentShader: 'varying vec2 v;\n' + fragmentShader,
      depthTest: false,
      depthWrite: false,
    }),
  )
  return {
    u: uniforms,
    run(renderer, to) {
      renderer.setRenderTarget(to)
      quad.render(renderer)
    },
  }
}
const resolveSrc = `
uniform sampler2D curr,prior,depth;
uniform mat4 invVP,prevVP;
uniform vec2 pixel;
uniform vec3 cars[8],delta[8];
uniform float mixHistory,blur,vehicleRadius;
float viewD(vec2 uv){return .09/(1.0001731-texture2D(depth,uv).x);}
void main(){
 float z=texture2D(depth,v).x;
 vec4 w=invVP*vec4(v*2.-1.,z*2.-1.,1.);
 w/=w.w;
 float D=viewD(v);
 vec4 old=w;
 bool racer=false;
 if(D<89.){
 for(int j=0;j<8;j++){
 vec3 r=abs(w.xyz-cars[j]);
 if(max(r.x,r.z)<vehicleRadius&&abs(r.y-.79)<.794){old.xyz-=delta[j];racer=true;break;}
 }}
 vec4 past=prevVP*old;
 vec2 uv=past.xy/max(.00001,past.w)*.5+.5;
 vec2 vel=v-uv;
 vec3 color=texture2D(curr,v).rgb;
 vec3 lo=color,hi=color;
 float ao=0.;
 vec2 rad=pixel*clamp(94./D,1.5,12.);
 for(int i=0;i<4;i++){
 vec2 dir=i==0?vec2(1,0):i==1?vec2(-1,0):i==2?vec2(0,1):vec2(0,-1);
 vec3 neighbor=texture2D(curr,v+dir*pixel).rgb;
 lo=min(lo,neighbor);hi=max(hi,neighbor);
 float dz=D-viewD(v+rad*dir);
 ao+=smoothstep(.021,.14,dz)*(1.-smoothstep(.2,.68,dz));
 }
 vec4 hist=texture2D(prior,uv);
 float accept=1.-smoothstep(.022,.068,abs(hist.a-past.w)/max(1.,D));
 if(any(greaterThan(abs(uv-.5),vec2(.5)))||past.w<=0.)accept=0.;
 vec3 bounded=clamp(hist.rgb,lo-.009,hi+.009);
 color=mix(color,bounded,mixHistory*accept);
 float speed=length(vel/pixel);
 if(!racer&&blur>0.&&speed>1.5&&D<140.){
 vec2 span=vel*min(blur,13./speed);
 vec3 motion=color;float sum=1.;
 for(int i=1;i<=5;i++){
 vec2 s=v-span*(float(i)*.2-.46);
 float weight=1.-smoothstep(.05,.26,abs(viewD(s)-D)/D);
 motion+=texture2D(curr,s).rgb*weight;sum+=weight;
 }
 color=mix(color,motion/sum,smoothstep(1.5,7.,speed)*.72);
 }
 gl_FragColor=vec4(color*(1.-ao*.064),D);
}`
const glowSrc = `
uniform sampler2D src;
uniform vec2 axis;
uniform float extract;
void main(){
 vec3 c=vec3(0.);
 for(int i=-4;i<=4;i++){
 vec3 s=texture2D(src,v+float(i)*axis).rgb;
 if(extract>0.)s*=smoothstep(.76,1.78,max(s.r,max(s.g,s.b)));
 c+=min(vec3(5.),s)*exp(-float(i*i)*.114)*.197;
 }
 gl_FragColor=vec4(c,1.);
}`
const grade = `
vec3 finishGrade(vec3 c,vec2 uv) {
 float y=dot(c,vec3(.2126,.7152,.0722));
 c=mix(vec3(y),c,1.095);
 c*=mix(vec3(.94,1.,1.09),vec3(1.042,1.,.961),smoothstep(.015,.76,y));
 c*=1.-.34*dot(uv-.5,uv-.5);
 return ACESFilmicToneMapping(max(vec3(0.),c));
}`
const displaySrc = `
#include <tonemapping_pars_fragment>
${grade}
uniform sampler2D img,halo,air;
uniform float amount,shafts,mist;
uniform vec3 tint;
void main(){
 vec4 mainColor=texture2D(img,v);
 vec3 c=mainColor.rgb;
 float dist=mainColor.a;
 if(shafts>0.){
   vec2 s=texture2D(air,v).rg;
   float edge=1.-smoothstep(.02,.18,abs(min(1.,dist/48.)-s.y));
   float veil=mist*smoothstep(16.,112.,dist)*(1.-smoothstep(190.,360.,dist));
   c=mix(c,vec3(.27,.49,.78)*tint,veil);
   c+=tint*shafts*s.x*edge;
 }
 c+=texture2D(halo,v).rgb*amount;
 gl_FragColor=vec4(finishGrade(c,v),1.);
 #include <colorspace_fragment>
}`
// Single HDR resolve on constrained GPUs. The four bilinear taps provide local
// edge smoothing and a very small highlight halo without full-size histories.
const mobileSrc = `
#include <tonemapping_pars_fragment>
${grade}
uniform sampler2D img,sceneDepth;
uniform vec2 pixel,lens;
uniform vec3 roadUp;
void main(){
  vec4 surface=texture2D(img,v);
  vec3 c=surface.rgb;
  vec2 p=pixel*.66;
  vec3 a=texture2D(img,v+p).rgb;
  vec3 b=texture2D(img,v-p).rgb;
  vec3 d=texture2D(img,v+vec2(-p.x,p.y)).rgb;
  vec3 e=texture2D(img,v+vec2(p.x,-p.y)).rgb;
  vec3 avg=(a+b+d+e)*.25;
  float edge=dot(abs(avg-c),vec3(.2126,.7152,.0722));
  // Keep narrow strokes and the driver silhouette clear in the light pass.
  c=mix(c,avg,.27*smoothstep(.045,.32,edge))+.052*max(avg-1.,vec3(0.));
  // Project the reflected ray into this frame. A depth check rejects
  // foreground objects and the opposite side of the same road.
  if(surface.a<-.001){
    vec3 ray=vec3((v*2.-1.)/lens,-1.);
    vec3 reflected=reflect(ray,roadUp);
    vec2 uv=mix(v,.5+.5*lens*reflected.xy/max(.05,-reflected.z),.66);
    vec2 margin=.5-abs(uv-.5);
    float visible=smoothstep(.0,.09,min(margin.x,margin.y))*step(.05,-reflected.z);
    float nearD=1.0001731-texture2D(sceneDepth,v).r;
    float farD=1.0001731-texture2D(sceneDepth,uv).r;
    vec4 env=texture2D(img,uv);
    visible*=1.-smoothstep(.68,.98,farD/max(nearD,.00001));
    visible*=smoothstep(-.03,-.001,env.a);
    c=mix(c,min(env.rgb,vec3(3.8)),visible*min(1.,-surface.a));
  }
  gl_FragColor=vec4(finishGrade(c,v),1.);
  #include <colorspace_fragment>
}`

// One instanced caster replaces individual spokes, decals, fittings, fingers,
// etc. Only the depth pass writes pixels. Ground-contact decals stay independent.
function fleetCaster(scene, karts, batches) {
  const proxy = new T.Group(),
    mat = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false })
  box(proxy, mat, 0, 0.235, 0, 1.54, 0.25, 2.18)
  box(proxy, mat, 0, 0.51, 0.16, 0.57, 0.51, 0.69)
  box(proxy, mat, 0, 0.82, 0.95, 1.47, 0.128, 0.35)
  sphere(proxy, mat, 0, 1.19, 0.04, 0.42, 0.42, 0.4, 9)
  for (const side of [-1, 1])
    for (const z of [-0.68, 0.68]) box(proxy, mat, 0.74 * side, 0.25, z, 0.32, 0.43, 0.42)
  const mesh = new T.InstancedMesh(combine(proxy).children[0].geometry, mat, karts.length)
  mesh.castShadow = true
  mesh.frustumCulled = false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(mesh)
  const exact = [...batches.meshes]
  for (const g of karts)
    g.traverse((obj) => {
      if (obj.isMesh && obj.castShadow) exact.push(obj)
    })
  let last
  return (simple) => {
    if (last !== simple) {
      for (const m of exact) m.castShadow = !simple
      mesh.visible = last = simple
    }
    if (!simple) return
    let n = 0
    for (const g of karts)
      if (g.visible) {
        g.updateMatrix()
        mesh.setMatrixAt(n++, g.matrix)
      }
    mesh.count = n
    mesh.instanceMatrix.needsUpdate = true
  }
}
function halton(n, b) {
  let r = 0,
    f = 1
  while (n > 0) {
    f /= b
    r += f * (n % b)
    n = Math.floor(n / b)
  }
  return r
}
export function upgrade(ctx, textures) {
  const { renderer, camera, scene, sun, settings, karts } = ctx
  const dome = lighting(ctx, textures)
  const fp = renderer.extensions.has('EXT_color_buffer_float')
  const current = target(true, fp),
    rt = target(true, fp),
    ping = target(false, fp),
    pong = target(false, fp)
  current.depthTexture = new T.DepthTexture(1, 1, T.UnsignedIntType)
  const reflect = reflection(ctx, rt, dome)
  let read = target(false, fp),
    write = target(false, fp)
  const mat = new T.Matrix4(),
    prev = new T.Matrix4(),
    inv = new T.Matrix4(),
    pixel = new T.Vector2()
  let cars = karts.map((g) => g.position.clone()),
    delta = cars.map(() => V())
  const taa = pass(resolveSrc, {
    invVP: inv,
    prevVP: prev,
    pixel,
    cars,
    delta,
    curr: current.texture,
    depth: current.depthTexture,
    prior: null,
    vehicleRadius: 1.45,
    mixHistory: 0,
    blur: 0,
  })
  const rays = target(false, false)
  const air = pass(airSource, {
    depth: current.depthTexture,
    occluders: null,
    eye: camera.position,
    base: 0,
    invVP: inv,
    sunVP: sun.shadow.matrix,
  })
  const shadows = fleetCaster(ctx.fleet, karts, ctx.batches)
  const roadUp = V(0, 1, 0)
  const lens = new T.Vector2()
  const slope = new T.Euler()
  const mobileOutput = pass(mobileSrc, {
    img: current.texture, sceneDepth: current.depthTexture, pixel, lens, roadUp, toneMappingExposure: 0.87,
  })
  const glow = pass(glowSrc, { src: null, axis: new T.Vector2(), extract: 1 }),
    output = pass(displaySrc, {
      img: null,
      halo: pong.texture,
      amount: 0.105,
      air: rays.texture,
      shafts: 0,
      mist: 0,
      tint: new T.Color(),
      toneMappingExposure: 0.87,
    })
  let w,
    h,
    frame = 0,
    history = false,
    fixed = false,
    auto = 1,
    pacer = framePacer(),
    fast = false,
    low = false,
    ceremony = false,
    menu = true
  const mobile = matchMedia('(pointer:coarse)').matches
  function resize() {
    low = settings.quality === 'fast'
    const adaptive = settings.quality === 'auto' && !menu && !ceremony && !fixed
    fast = low || (!menu && settings.quality === 'auto' && (mobile || (!fixed && auto <= lightTier)))
    const cap = ceremony ? (low ? 1120000 : 2300000)
      : low ? 620000 : settings.quality === 'high' ? 3600000
      : menu ? 2150000 : mobile ? 800000 : 1750000
    const ratio = adaptive
      ? raceRatio(innerWidth, innerHeight, devicePixelRatio, mobile, auto)
      : Math.min(devicePixelRatio, Math.sqrt(cap / (innerWidth * innerHeight)),
          ceremony ? 2.4 : low ? 1.32 : mobile && fast ? 1.72 : 2)
    renderer.setDrawingBufferSize(innerWidth, innerHeight, ratio)
    // Three floors fractional device pixels. A one-texel mismatch here
    // resamples even a stationary picture in the final fullscreen pass.
    w = renderer.domElement.width
    h = renderer.domElement.height
    current.setSize(w, h)
    for (let buf of [read, write]) buf.setSize(fast || ceremony ? 1 : w, fast || ceremony ? 1 : h)
    if (fast || ceremony) {
      rt.setSize(1, 1)
      ping.setSize(1, 1)
      pong.setSize(1, 1)
      rays.setSize(1, 1)
    } else {
      rt.setSize(Math.ceil(w * 0.44), Math.ceil(h * 0.44))
      for (let t of [ping, pong, rays]) t.setSize(Math.ceil(w / 4), Math.ceil(h / 4))
    }
    pixel.set(1 / w, 1 / h)
    history = false
    const size = fast && !ceremony ? 1024 : 2048
    if (!streetCamera && sun.shadow.mapSize.width !== size) {
      sun.shadow.map?.dispose()
      sun.shadow.map = null
      sun.shadow.mapSize.set(size, size)
    }
  }
  let streetCamera = null, savedAuto = 1
  // Share the entire HDR path. A discontinuity between venues must never
  // blend old pixels, old velocities or a slow phone's previous GPU budget.
  function begin(dt, isMenu, results, capture, cut, external = null) {
    const switched = streetCamera !== external
    if (switched) {
      if (!streetCamera) {
        savedAuto = auto
        auto = 1
      } else if (!external) auto = savedAuto
      streetCamera = external
      cut = true
    }
    if (switched || menu !== isMenu || ceremony !== results || fixed !== capture) {
      ceremony = results
      menu = isMenu
      fixed = capture
      resize()
    }
    // The studio advances by encoded frame duration, independent of the
    // GPU clock. Hold the capture buffer steady without training Auto on it.
    if (cut || menu || ceremony || fixed || settings.quality !== 'auto') pacer.reset()
    else {
      const next = pacer.sample(dt, auto)
      if (next !== auto) {
        auto = next
        resize()
      }
    }
    if (cut) history = false
  }
  function render({ focus, dt, menu: isMenu, results, cut, car, capture = false, reduced, arena = null }) {
    begin(dt, isMenu, results, capture, cut)
    if (!arena) {
      vary(ctx, dome)
      dome.position.copy(camera.position)
    }
    const target = ceremony || arena ? focus : road(car.d + (menu ? 0 : 10), car.x).p
    const look = profile(arena ? 2 : dome.material.uniforms.theme.value)
    stabilizeSun(sun, target)
    sun.updateMatrixWorld()
    sun.shadow.updateMatrices(sun)
    const screen = fast && fp && !ceremony && !arena
    if (screen) {
      const a = road(car.d)
      roadUp.set(0, 1, 0).applyEuler(slope.set(a.pitch, a.yaw, 0, 'YXZ')).transformDirection(camera.matrixWorldInverse)
      lens.set(camera.projectionMatrix.elements[0], camera.projectionMatrix.elements[5])
    }
    const skipMirror = history && frame % 2 === 1
    const mirror = !arena && reflect.prepare(focus, car, !fast && !ceremony, skipMirror, screen)
    if (!arena) ctx.track.cull(camera, sun.shadow.getFrustum(), mirror)
    shadows(fast && !ceremony)
    if (mirror && !skipMirror) reflect.draw()
    renderer.shadowMap.needsUpdate =
      !history || ceremony || (!menu && (!fast || car.v > 0.1)) || frame % 3 === 0
    finish(camera, arena || scene, sun, karts, look, focus, car, dt, reduced, !!arena)
  }

  // Street cameras use the same clip planes as the kart camera. Both paths
  // encode depth in metres and share exactly one history and reflection target.
  function street({ camera, scene, sun, road, vehicles, focus, car, look, dt, cut, reduced, showroom, paused }) {
    begin(paused || showroom ? 0 : dt, false, false, false, cut, camera)
    const size = fast ? 768 : 1536
    if (sun.shadow.mapSize.x !== size) {
      sun.shadow.map?.dispose()
      sun.shadow.map = null
      sun.shadow.mapSize.set(size, size)
    }
    camera.updateMatrixWorld()
    sun.updateMatrixWorld()
    sun.shadow.updateMatrices(sun)
    roadUp.set(0, 1, 0).transformDirection(camera.matrixWorldInverse)
    lens.set(camera.projectionMatrix.elements[0], camera.projectionMatrix.elements[5])
    // Phones reuse the visible scene via the one-pass screen reflection.
    // Refresh the desktop mirror on alternating frames and reproject the last one.
    renderer.shadowMap.needsUpdate = false
    road.reflect(camera, focus, fast ? null : rt, fast && fp, history && frame % 2 === 1)
    renderer.shadowMap.needsUpdate = true
    finish(camera, scene, sun, vehicles, look, focus, car, dt, reduced || showroom, false)
  }

  function finish(camera, world, sun, models, look, focus, car, dt, reduced, arena) {
    mobileOutput.u.toneMappingExposure.value = output.u.toneMappingExposure.value = look.exposure
    output.u.tint.value.set(look.tint)
    const proj = camera.projectionMatrix.elements
    if (!fast && !ceremony && fp) {
      proj[8] += (halton(1 + (frame % 8), 2) * 2 - 1) / w
      proj[9] += (halton(1 + (frame % 8), 3) * 2 - 1) / h
    }
    mat.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    inv.copy(mat).invert()
    if (!history) prev.copy(mat)
    renderer.setRenderTarget(current)
    renderer.render(world, camera)
    renderer.userDataStats = { ...renderer.info.render }
    if (fast || ceremony) {
      mobileOutput.run(renderer, null)
      history = true
      frame++
      return
    }
    taa.u.vehicleRadius.value = streetCamera ? 2.49 : 1.45
    for (let i = 0; i < cars.length; i++) {
      const g = models[i]
      if (!g?.visible) {
        cars[i].setScalar(-5000)
        continue
      }
      if (history && cars[i].y > -1000) delta[i].subVectors(g.position, cars[i])
      else delta[i].setScalar(0)
      cars[i].copy(g.position)
    }
    taa.u.prior.value = read.texture
    taa.u.mixHistory.value = history && !low && fp ? (menu ? 0.82 : 0.72) : 0
    taa.u.blur.value = shutter(car.v, car.boost, dt, menu || reduced || !history || settings.blur === false)
    taa.run(renderer, write)
    prev.copy(mat)
    if (!low) {
      glow.u.src.value = write.texture
      glow.u.extract.value = 1
      glow.u.axis.value.set(4 / w, 0)
      glow.run(renderer, ping)
      glow.u.src.value = ping.texture
      glow.u.extract.value = 0
      glow.u.axis.value.set(0, 4 / h)
      glow.run(renderer, pong)
    }
    output.u.img.value = write.texture
    output.u.amount.value = low ? 0 : look.bloom
    output.u.shafts.value = !arena && sun.shadow.map && fp ? look.shafts : 0
    output.u.mist.value = look.mist
    if (output.u.shafts.value) {
      air.u.eye.value = camera.position
      air.u.sunVP.value = sun.shadow.matrix
      air.u.occluders.value = sun.shadow.map.texture
      air.u.base.value = focus.y
      air.run(renderer, rays)
    }
    output.run(renderer, null)
    ;[read, write] = [write, read]
    history = true
    frame++
  }
  return { render, resize, street }
}
