import * as T from 'three'
import { courseId, wetness } from './courses.js'

// Local weather cells are wrapped around the viewer in world space. The particles
// remain attached to the landscape when the player pans the camera or changes lanes.
const climates = [
  // sky, ground, ambient, sunlight, sun power, fog, density, indirect, tarmac, shoulder, rock
  [0xc6d8ff, 0xa99181, 0.61, 0xffdfad, 3.6, 0x7196bf, 0.0048, 0.82, 0xc6cadd, 0xa39a7a, 0xb9b6b4],
  [0x6dafff, 0x9d37aa, 0.94, 0x79a4ff, 1.16, 0x22254d, 0.009, 0.45, 0x7285a5, 0x24314d, 0x556281],
  [0x8acbff, 0xffc6a7, 0.67, 0xffebc8, 4.72, 0x5999d4, 0.0071, 0.80, 0xc0c4cb, 0xffd896, 0xc9987a],
  [0xa4c8a9, 0x61733f, 0.86, 0xffdf8a, 3.7, 0x5d827c, 0.011, 0.69, 0xa6a091, 0x85b847, 0x9fa57b],
  [0x87afff, 0x5453a6, 1.03, 0xcadfff, 2.26, 0x171644, 0.0031, 0.48, 0x68739c, 0x41428b, 0x7790c5],
  [0xc6789a, 0xff5824, 0.85, 0xff9561, 3.25, 0x53272c, 0.0037, 0.61, 0xad8e89, 0x452d37, 0x604d54],
  [0xbaa3ff, 0xba6375, 1.05, 0xffae73, 2.46, 0x8b516d, 0.008, 0.62, 0xac93a5, 0x583a54, 0x847496],
  [0xffc490, 0xd0724c, 0.89, 0xffae49, 2.85, 0xa26644, 0.009, 0.54, 0x907f70, 0x664b37, 0x786452],
  [0x56e9ff, 0x466bd8, 1.34, 0x6efff9, 2.65, 0x035574, 0.013, 0.62, 0x7abfcb, 0x337484, 0x466686],
  [0xffe4d3, 0xff967a, 1.23, 0xffe6bf, 3.23, 0xbe97a2, 0.0063, 0.76, 0xc5b8ac, 0xffbc77, 0xef8850],
  [0x7ddcff, 0x6567ff, 1.22, 0xbddfff, 2.63, 0x154961, 0.0058, 0.65, 0xa0c4f5, 0xd6faff, 0xa6e7ff],
  [0xa9eaff, 0xffdabc, 0.92, 0xffefd6, 3.63, 0x62aff0, 0.0046, 1, 0xdddbe4, 0x94d67c, 0xbda199],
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
 // A thin cloud of dust traces the orbital plane on the open hairpins.
 float lane=v.y-.17+.27*v.z+.15*v.x;
 float dust=noise2(v.xz*6.+v.y*3.);
 float gas=exp(-17.*abs(lane+.13*dust))*dust;
 c+=mix(vec3(.023,.068,.25),vec3(.32,.025,.18),f)*gas;
 c+=vec3(.63,.81,1.)*(stars(q*142.)+.57*stars(q*362.));
 // The moon rises opposite the gas giant. Only shade inside its small disc.
 vec3 moon=normalize(vec3(.96,.21,.4));
 float mu=dot(v,moon);
 if(mu>.95){
  vec3 across=normalize(cross(moon,vec3(0,1,0)));
  vec2 uv=vec2(dot(v,across),dot(v,cross(across,moon)))/.134;
  float dist=dot(uv,uv);
  c+=vec3(.028,.29,.7)*exp(-4.*abs(1.-dist));
  if(dist<1.04){
   vec3 n=vec3(uv,sqrt(max(0.,1.-dist)));
   float ice=noise2(uv*14.+noise2(uv*3.));
   float light=max(0.,dot(n,normalize(vec3(-.78,.65,.03))));
   vec3 surface=vec3(.012,.025,.092)+light*vec3(.37,.85,.99)*(.57+.6*ice);
   surface+=vec3(.11,.52,.85)*pow(clamp(dist,0.,1.),7.);
   c=mix(c,surface,1.-smoothstep(.97,1.02,dist));
  }
 }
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
vec3 cloudBank(vec3 dir,vec3 sky,float sun){
  vec2 q=dir.xz/(.12+max(dir.y,0.))*.92+vec2(clock*.008,0.);
  float shape=.59*noise2(q)+.26*noise2(2.17*q)+.1*noise2(5.7*q)+.05*noise2(12.9*q);
  float mask=smoothstep(.52,.63,shape+cover*.046)*smoothstep(.012,.095,dir.y);
  float sunlit=.58*noise2(q+vec2(.05,-.08))+.29*noise2(2.17*q+vec2(.1,-.2))+.13*noise2(5.7*q);
  vec3 clouds=mix(vec3(.42,.7,.98),vec3(1.8,1.87,1.94),smoothstep(-.08,.04,shape-sunlit));
  return mix(sky,clouds+vec3(1.,.81,.56)*pow(sun,8.)*.58,mask);
}
void main(){
 vec3 v=normalize(d);
 float u=atan(v.x,-v.z)/3.14159265+.38;
 float h=asin(v.y);float t=h*1.42+.452;
 float sun=max(0.,dot(v,normalize(vec3(46.,36.,-38.))));
 vec3 c=texture2D(ridge,vec2(u,t)).rgb;
 c=mix(c,vec3(.026,.21,.52),smoothstep(.87,1.03,t))*1.24;
 if(theme==4.){
   c=cosmos(v);
 }else if(theme>=6.){
   float y=max(v.y,0.);
   float haze=exp(-5.*y);
   vec2 sky=v.xz/(.16+y);
   if(theme==6.){
     c=mix(vec3(.085,.021,.25),vec3(1.46,.38,.19),haze);
     c+=vec3(.63,.046,.136)*smoothstep(.33,.8,noise2(sky*vec2(.8,2.5)+clock*.012))*haze;
     c+=vec3(1.,.51,.36)*(2.8*pow(sun,70.)+6.*smoothstep(.993,.994,sun));
     c+=stars(sky*67.)*.33*y;
   }else if(theme==7.){
     float smoke=noise2(sky*1.8+clock*.05)*.65+noise2(sky*5.-clock*.021)*.35;
     c=mix(vec3(.025,.038,.07),vec3(.86,.30,.035),haze)*(.4+smoke);
     c+=vec3(1.,.38,.081)*pow(sun,28.)*(1.-smoke);
   }else if(theme==8.){
     float rays=noise2(vec2(u*125.+clock*.08,y*1.6))+noise2(vec2(u*39.-clock*.04,y));
     float ripples=noise2(sky*8.+clock*.13)+noise2(sky*16.-clock*.15);
     c=mix(vec3(.001,.019,.066),vec3(.01,.62,.74),smoothstep(.03,.95,y)*(.32+.5*ripples));
     c+=vec3(.02,.26,.3)*rays*rays*(.19+sun*sun)*smoothstep(.0,.25,y);
   }else if(theme==9.){
     c=mix(vec3(.009,.175,.59),vec3(.1,.67,1.24),exp(-5.*y));
     c=mix(c,vec3(1.82,.93,.46),exp(-10.*y));
     vec2 q=sky*vec2(.7,1.8)+vec2(.009*clock,0.);
     float cloud=.66*noise2(q)+.24*noise2(q*2.25)+.1*noise2(q*5.7);
     c=mix(c,vec3(1.6,1.34,.97),smoothstep(.56,.66,cloud)*smoothstep(.05,.16,y)*.76);
     c+=vec3(1.,.67,.33)*(1.18*pow(sun,36.)+16.*pow(sun,2700.));
   }else if(theme==10.){
     c=vec3(.002,.009,.057)+vec3(.037,.13,.21)*haze+stars(sky*68.)*.73;
     float a=atan(v.x,v.z);
     for(int j=0;j<2;j++){
       float p=a*3.+float(j)*2.+clock*.048;
       float wave=.22+.09*sin(p)+.048*sin(p*3.+clock*.14)+.22*float(j);
       float band=y-wave;
       float striae=.58+.28*sin(p*21.)+.12*sin(p*67.);
       vec3 aurora=mix(vec3(.02,1.57,.64),vec3(.46,.08,1.06),smoothstep(.0,.29,band));
       c+=aurora*striae*exp(-7.*max(0.,band))*smoothstep(-.054,.012,band);
     }
   }else{
     c=mix(vec3(.009,.168,.56),vec3(.19,.74,1.27),exp(-6.2*y));
     c=cloudBank(v,c,sun);
     c+=vec3(1.,.86,.64)*(1.4*pow(sun,35.)+11.*pow(sun,3200.));
   }
 }else{
   if(theme==1.){
    c=vec3(.006,.013,.073)+vec3(.23,.027,.22)*pow(1.-abs(v.y),12.)+c*.049;
    c+=stars(v.xy/(.27+abs(v.z))*90.)*.4;
   }else if(theme==2.){
    c=mix(vec3(.006,.13,.53),vec3(.46,1.04,1.56),pow(1.-abs(v.y),4.3));
    c=cloudBank(v,c,sun);
   }else if(theme==3.)c=c*vec3(1.,.87,.55)+vec3(.42,.42,.22)*pow(1.-abs(v.y),7.);
   else if(theme==5.){
    c=vec3(.073,.024,.075)+vec3(1.45,.19,.025)*pow(1.-abs(v.y),8.)*(c.r+.34);
    c+=vec3(.11,.04,.03)*noise2(vec2(u*12.+clock*.014,v.y*7.));
   }else c=mix(c,cloudBank(v,c,sun),smoothstep(.13,.28,v.y))*(1.-.12*cover);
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
  [645, 0xff97bd, 1.6, 0.12, 0.9],
  [430, 0xff9924, -2.12, 0.069, 0.83],
  [710, 0x73faff, -1.41, 0.083, 0.68],
  [290, 0xffd470, 0.42, 0.055, 0.5],
  [970, 0xb9feff, 1.6, 0.078, 0.78],
  [285, 0xfff7da, 1.11, 0.061, 0.56],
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
  if ([3, 5, 6, 7, 8, 10].includes(id)) material.color.multiplyScalar(2.45)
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
