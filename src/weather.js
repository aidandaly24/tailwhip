import * as T from 'three'
import { courseId, wetness } from './courses.js'

// Local weather cells are wrapped around the viewer in world space. The particles
// remain attached to the landscape when the player pans the camera or changes lanes.
const climates = [
  // sky, ground, ambient, sunlight, sun power, fog, density, indirect, tarmac, shoulder, rock
  [0xc6d8ff, 0xa99181, 0.61, 0xffdfad, 3.6, 0x55798b, 0.0052, 0.82, 0xc6cadd, 0xa39a7a, 0xb9b6b4],
  [0x6dafff, 0x9d37aa, 0.94, 0x79a4ff, 1.16, 0x22254d, 0.009, 0.45, 0x7285a5, 0x24314d, 0x556281],
  [0x8ae7ff, 0xffd0ad, 0.96, 0xffe4ce, 3.87, 0x80d0ec, 0.0061, 0.95, 0xe1dacf, 0xffd896, 0xc9987a],
  [0xa4c8a9, 0x61733f, 0.86, 0xffdf8a, 3.7, 0x64795d, 0.012, 0.69, 0xa6a091, 0x85b847, 0x9fa57b],
  [0x87afff, 0x5453a6, 1.03, 0xcadfff, 2.26, 0x171644, 0.0031, 0.48, 0x68739c, 0x41428b, 0x7790c5],
  [0xc6789a, 0xff5824, 0.85, 0xff9561, 3.25, 0x53272c, 0.0037, 0.61, 0xad8e89, 0x452d37, 0x604d54],
]
export function tune({ scene, sky, sun, track }, dome, clock) {
  const [hem, earth, intensity, light, power, haze, density, environment, road, grass, rock] =
    climates[courseId]
  sky.color.set(hem)
  sky.groundColor.set(earth)
  sky.intensity = intensity
  sun.color.set(light)
  sun.intensity = power
  scene.environmentIntensity = environment
  scene.fog.color.set(haze)
  scene.fog.density = density
  track.asphalt.color.set(road)
  track.grass.color.set(grass)
  track.rock.color.set(rock)
  dome.material.uniforms.theme.value = courseId
  track.clock = clock
}
export function vary({ scene, sun, track }, dome) {
  const id = courseId
  const t = track.clock.value
  const front = 0.5 + 0.5 * Math.sin(t * 0.082 + id)
  const climate = climates[id]
  sun.intensity = climate[4] * (1 - (id === 4 ? 0 : 0.12) * front)
  scene.fog.density = climate[6] * (1 + (id === 3 ? 0.39 : 0.12) * front)
  track.asphalt.roughness = 0.97 - 0.22 * wetness(t)
  dome.material.uniforms.cover.value = front
}
export const skySource = `varying vec3 d;
uniform sampler2D ridge;
uniform float theme, cover, clock;
float hash(vec2 p){
 vec3 q=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
 q+=dot(q,q.yzx+19.19);
 return fract((q.x+q.y)*q.z);
}
float noise2(vec2 p){
 vec2 i=floor(p),f=fract(p);
 f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float stars(vec2 p){
 vec2 id=floor(p);
 float r=hash(id);
 return step(.976,r)*(1.-smoothstep(.0,.16,length(fract(p)-.5)))*(r-.976)*90.;
}
vec3 cosmos(vec3 v){
 vec2 q=v.xy/(.35+abs(v.z));
 float f=noise2(v.xy*5.+v.z*2.);
 vec3 c=mix(vec3(.002,.001,.016),vec3(.085,.013,.18),f*f);
 c+=vec3(.018,.032,.15)*pow(1.-abs(v.y),6.);
 c+=vec3(.63,.81,1.)*(stars(q*142.)+.57*stars(q*362.));
 vec3 axis=normalize(vec3(-.46,.34,-.96));
 vec3 ex=normalize(cross(axis,vec3(0,1,0)));
 vec2 p=vec2(dot(v,ex),dot(v,cross(ex,axis)))/.32;
 p=mat2(.94,.342,-.342,.94)*p;
 float r=length(p);
 if(dot(v,axis)>.2){
  float lat=p.y-.125*p.x*p.x;
  float bands=.28*sin(lat*36.+noise2(p*9.)*3.)+.42*sin(lat*12.+abs(lat)*3.)+.13*sin(lat*116.);
  float lit=clamp(.34+.66*dot(vec3(p,sqrt(max(0.,1.-r*r))),normalize(vec3(1.,.62,.39))),.03,1.);
  vec3 planet=(vec3(.49,.27,.11)+.21*bands)*lit;
  planet+=vec3(.32,.56,1.)*pow(clamp(r,0.,1.),8.)*.42;
  c=mix(c,planet,1.-smoothstep(.994,1.,r));
  float ring=length(p*vec2(1.,4.8));
  float opacity=smoothstep(1.28,1.33,ring)*(1.-smoothstep(1.88,1.91,ring));
  if(p.y<0.||r>1.) c=mix(c,vec3(1.,.70,.45)*(.49+.16*sin(ring*97.)+.21*sin(ring*26.)),opacity*.93);
  c+=vec3(.14,.24,.45)*exp(-20.*abs(r-1.15))*.27;
 }
 return c;
}
void main(){
 vec3 v=normalize(d);
 float u=atan(v.x,-v.z)/3.14159265+.38;
 float h=asin(v.y);float t=h*1.42+.452;
 float sun=max(0.,dot(v,normalize(vec3(.77,.41,-.53))));
 vec3 c=texture2D(ridge,vec2(u,t)).rgb;
 c=mix(c,vec3(.026,.21,.52),smoothstep(.87,1.03,t))*1.24;
 if(theme==4.){
   c=cosmos(v);
 }else{
   if(theme==1.){
    c=vec3(.006,.013,.073)+vec3(.23,.027,.22)*pow(1.-abs(v.y),12.)+c*.049;
    c+=stars(v.xy/(.27+abs(v.z))*90.)*.4;
   }else if(theme==2.){
    vec3 clouds=texture2D(ridge,vec2(u,.79+v.y*.34+clock*.0005)).rgb;
    float wisps=smoothstep(.18,.87,clouds.r)*smoothstep(.01,.16,v.y);
    c=mix(vec3(.008,.23,.71),vec3(.65,1.09,1.3),pow(1.-abs(v.y),5.));
    c=mix(c,vec3(1.18),wisps*.83);
   }else if(theme==3.)c=c*vec3(1.,.87,.55)+vec3(.42,.42,.22)*pow(1.-abs(v.y),7.);
   else if(theme==5.){
    c=vec3(.073,.024,.075)+vec3(1.45,.19,.025)*pow(1.-abs(v.y),8.)*(c.r+.34);
    c+=vec3(.11,.04,.03)*noise2(vec2(u*12.+clock*.014,v.y*7.));
   }else c*=1.-.12*cover;
   c+=(theme==1.?vec3(.04,.09,.39):vec3(1.,.69,.38))*(.8*pow(sun,16.)+1.3*pow(sun,170.)+12.*pow(sun,4600.));
 }
 gl_FragColor=vec4(c,1.);
}`
const systems = [
  [940, 0xe7f7ff, 2.1, 0.071, 0.76],
  [1320, 0x9bd7ff, 20, 0.023, 0.61],
  [290, 0xfff7ce, -0.37, 0.03, 0.42],
  [455, 0xeaff83, 0.26, 0.047, 0.81],
  [260, 0x9deaff, 3.1, 0.064, 0.75],
  [670, 0xff7626, -2.38, 0.064, 0.8],
]
export function atmosphere(scene, compact = false) {
  const id = courseId,
    [total, color, fall, size, opacity] = systems[id]
  const n = compact ? Math.ceil(total * 0.68) : total
  const trails = id === 1 || id === 4
  const span = (id === 4 ? 116 : 42) * (compact ? 0.9 : 1)
  const points = new Float32Array(n * (trails ? 6 : 3))
  const offsets = Float32Array.from({ length: n * 3 }, (_, i) => Math.sin(i * 1311.071) * 6301)
  const sprite = document.createElement('canvas')
  sprite.width = sprite.height = 32
  const c = sprite.getContext('2d')
  const halo = c.createRadialGradient(16, 16, 0, 16, 16, 16)
  halo.addColorStop(0, '#fff')
  halo.addColorStop(0.41, '#ffffffdb')
  halo.addColorStop(1, '#ffffff00')
  c.fillStyle = halo
  c.fillRect(0, 0, 32, 32)
  const geo = new T.BufferGeometry()
  const positions = new T.BufferAttribute(points, 3)
  positions.setUsage(T.DynamicDrawUsage)
  geo.setAttribute('position', positions)
  const options = {
    color,
    transparent: true,
    depthWrite: false,
    opacity,
    blending: id === 0 ? T.NormalBlending : T.AdditiveBlending,
  }
  const material = trails
    ? new T.LineBasicMaterial(options)
    : new T.PointsMaterial({
        ...options,
        map: new T.CanvasTexture(sprite),
        size: size * 1.37,
        sizeAttenuation: true,
      })
  if (id === 5 || id === 3) material.color.multiplyScalar(2.45)
  const weather = trails ? new T.LineSegments(geo, material) : new T.Points(geo, material)
  weather.frustumCulled = false
  scene.add(weather)
  const wrap = (v, mid, width) =>
    v - mid + width * 0.5 - Math.floor((v - mid + width * 0.5) / width) * width + mid - width * 0.5
  return (t, { position: eye }) => {
    const amount = 0.5 + 0.5 * Math.sin(t * 0.109 + id * 0.81 - 0.62)
    const visible = Math.floor(n * (id === 0 ? 0.055 + 0.945 * amount * amount : 0.28 + 0.72 * amount))
    material.opacity = opacity * (0.27 + 0.67 * amount)
    for (let i = 0; i < visible; i++) {
      const gust = id === 1 ? 0.07 : Math.sin(i * 1.2 + t * 0.78) * 0.76
      const x = wrap(offsets[i * 3] + t * (id === 4 ? 13 : 0.65) + gust, eye.x, span),
        y = wrap(offsets[i * 3 + 1] - t * fall, eye.y, span * 0.51),
        z = wrap(offsets[i * 3 + 2] + t * 0.325 + gust, eye.z, span)
      if (trails) {
        const j = i * 2
        positions.setXYZ(j, x, y, z)
        positions.setXYZ(j + 1, x + (id === 1 ? -0.04 : -1.52), y + (id === 1 ? 0.49 : 0.28), z)
      } else positions.setXYZ(i, x, y, z)
    }
    geo.setDrawRange(0, visible * (trails ? 2 : 1))
    positions.clearUpdateRanges()
    positions.addUpdateRange(0, visible * (trails ? 6 : 3))
    positions.needsUpdate = true
  }
}
