import * as T from 'three'
import { place } from './parts.js'

// In the same linear colour space as the circuits. The distant relief and
// all three materials already live on the GPU by the time the garage opens.
const climates = {
  coast:  { exposure:.98, bloom:.091, mist:.105, shafts:.104, tint:0xffefcf,
    sky:0x93d5ff, ground:0xffbf9b, fill:.68, key:0xffedc7, power:4.45, vector:[-32,38,-45],
    rim:0xb2f4ff, edge:.43, fog:0x70b5df, near:46, far:254, env:.8 },
  strip:  { exposure:1.03, bloom:.124, mist:.13, shafts:.088, tint:0xffbc81,
    sky:0xd9b9ff, ground:0xba756b, fill:.92, key:0xffb172, power:3.84, vector:[-14,13,-51],
    rim:0x61c9ff, edge:.85, fog:0xd7868c, near:37, far:302, env:.65 },
  city:   { exposure:1.08, bloom:.158, mist:.104, shafts:.043, tint:0x8cbaff,
    sky:0x839dff, ground:0xa644a8, fill:1.1, key:0x91baff, power:2.01, vector:[19,49,-17],
    rim:0xff497f, edge:1.37, fog:0x36296f, near:43, far:263, env:.62 },
  garage: { exposure:1.01, bloom:.106, mist:.04, shafts:0, tint:0x9cbaff,
    sky:0xe6edff, ground:0x74598c, fill:.99, key:0xffe3db, power:2.79, vector:[34,44,-23],
    rim:0x73d4ff, edge:2.51, fog:0x2d2662, near:15, far:156, env:1.06 }
}
const skyVertex=`
  varying vec3 direction;
  void main() {
    direction=position;
    gl_Position=(projectionMatrix*modelViewMatrix*vec4(position,1.)).xyww;
  }`

// Draw last at the far plane. Most pixels reject this before shading begins.
const skyFragment=`
  varying vec3 direction;
  uniform sampler2D ridge;
  uniform vec3 key;
  uniform float climate,clock;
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
  void main(){
    vec3 v=normalize(direction);
    float y=max(0.,v.y);
    float sun=max(dot(v,key),0.);
    vec2 uv=vec2(atan(v.x,-v.z)*.31831+.38,clamp(.447+v.y*1.32,.05,.95));
    vec3 ridgeSample=texture2D(ridge,uv).rgb;
    vec3 c;
    if(climate<.5){
      vec2 q=v.xz/(.085+y)*vec2(1.24,1.65)+vec2(clock*.012,0.);
      float n=.61*noise2(q)+.26*noise2(q*2.14)+.13*noise2(q*5.15);
      c=mix(vec3(.014,.185,.69),vec3(.7,1.24,1.71),exp(-5.4*y));
      c=mix(c,vec3(1.84,1.88,1.94)*(.69+.52*n),smoothstep(.51,.68,n)*smoothstep(.015,.135,y));
      c+=vec3(1.,.87,.59)*(1.4*pow(sun,29.)+12.*pow(sun,2800.));
      c=mix(c,vec3(.13,.42,.58)+ridgeSample*.86,(1.-smoothstep(.065,.226,y))*.56);
    }else if(climate<1.5){
      float band=exp(-4.85*y);
      vec2 q=v.xz/(.095+y)*vec2(1.,3.6)+vec2(clock*.02,0.);
      float n=.61*noise2(q)+.27*noise2(q*2.22)+.12*noise2(q*4.3);
      c=mix(vec3(.044,.058,.26),vec3(1.65,.31,.29),band);
      c+=vec3(1.52,.53,.18)*exp(-9.*y);
      c=mix(c,mix(vec3(.27,.13,.31),vec3(2.59,.72,.37),band+.44*sun),smoothstep(.5,.69,n)*smoothstep(.045,.17,y)*.72);
      c+=vec3(1.,.52,.17)*(1.4*pow(sun,24.)+2.7*pow(sun,136.)+12.*smoothstep(.9983,.9987,sun));
      c=mix(c,vec3(.42,.12,.21)+ridgeSample*.57,(1.-smoothstep(.033,.14,y))*.85);
    }else{
      vec2 star=v.xy/(.27+abs(v.z))*91.;
      c=vec3(.007,.011,.071)+vec3(.22,.022,.26)*exp(-9.*y)+ridgeSample*.044;
      c+=step(.979,hash(floor(star)))*(1.-smoothstep(.0,.18,length(fract(star)-.5)))*.9;
      c+=vec3(.18,.56,1.13)*pow(sun,31.);
    }
    gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`
export function streetLight(scene,type,view){
 const profile = type==='showroom'?'garage':type==='drag'?'strip':type==='highway'?'coast':'city'
 const look=climates[profile]
 scene.environment=view.environment
 scene.environmentRotation.y=.45
 scene.environmentIntensity=look.env
 scene.fog=new T.Fog(look.fog,look.near,look.far)
 const ambient=new T.HemisphereLight(look.sky,look.ground,look.fill)
 const sun=new T.DirectionalLight(look.key,look.power)
 const rim=new T.DirectionalLight(look.rim,look.edge)
 const vector=new T.Vector3(...look.vector)
 const right=new T.Vector3().crossVectors(new T.Vector3(0,1,0),vector).normalize()
 const up=new T.Vector3().crossVectors(vector,right).normalize()
 rim.position.set(4,3.8,6)
 scene.add(ambient,sun,sun.target,rim)
 sun.castShadow=!!view.street
 const r=profile==='garage'?7:24
 Object.assign(sun.shadow.camera,{left:-r,right:r,bottom:-r,top:r,near:.2,far:129})
 sun.shadow.camera.updateProjectionMatrix()
 sun.shadow.bias=-.00018
 sun.shadow.normalBias=.035
 const clock={value:0}
 const sky=place(scene,new T.BoxGeometry(2,2,2),new T.ShaderMaterial({
   side:T.BackSide,depthWrite:false,
   uniforms:{ridge:{value:view.surfaces.ridge||null},clock,key:{value:vector.clone().normalize()},
     climate:{value:profile==='coast'?0:profile==='strip'?1:2}},
   vertexShader:skyVertex,fragmentShader:skyFragment
 }))
 sky.castShadow=sky.receiveShadow=sky.frustumCulled=false
 sky.renderOrder=1000
 function illuminate(focus,t,cover=0){
   // White overhead strips replace the long, sunset-style key with
   // cool fill in the tunnel. No additional per-light passes on phones.
   clock.value=t
   sun.intensity=look.power*(1-cover*.87)
   ambient.intensity=look.fill+cover*1.22
   rim.intensity=look.edge+cover*.35
   scene.environmentIntensity=look.env*(1-cover*.59)
   const step=2*r/sun.shadow.mapSize.x
   const target=sun.target.position.copy(focus)
   for(const axis of [right,up]){
     const d=focus.dot(axis)
     target.addScaledVector(axis,Math.round(d/step)*step-d)
   }
   sun.position.copy(target).add(vector)
   sun.target.updateMatrixWorld()
 }
 return {sun,sky,look,illuminate}
}
