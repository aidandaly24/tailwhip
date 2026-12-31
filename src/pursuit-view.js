import * as T from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'
import { cityClear } from './street.js'

// One moving pool of light for the closest cruiser, irrespective of heat.
// The lit shop textures use the same phase as the light on the car and road.
export function patrolLight(scene){
 const light=new T.PointLight(0x268fff,0,27,1.45)
 scene.add(light)
 const tint={value:new T.Color(0)}
 const blue=new T.Color(0x1782ff),red=new T.Color(0xff1645)
 const wash=mat=>{
   mat.onBeforeCompile=shader=>{
     shader.uniforms.beacon={value:light.position}
     shader.uniforms.pulse=tint
     shader.vertexShader='varying vec3 windowPos;\n'+shader.vertexShader.replace(
       '#include <project_vertex>',
       '#include <project_vertex>\nwindowPos=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;')
     shader.fragmentShader='uniform vec3 beacon,pulse;varying vec3 windowPos;\n'+shader.fragmentShader.replace(
       '#include <opaque_fragment>',
       `vec3 offset=windowPos-beacon;
       float falloff=max(0.,1.-dot(offset,offset)*.00144);
       outgoingLight+=pulse*falloff*falloff;
       #include <opaque_fragment>`)
   }
 }
 return {wash,update(cars,focus,t,reduced){
   let nearest,dist=68**2
   for(const c of cars){
     if(c.glow&&!c.glow.visible)continue
     const d=focus.distanceToSquared(c.root.position)
     if(d<dist){dist=d;nearest=c}
   }
   if(!nearest){light.intensity=0;tint.value.setScalar(0);return}
   const wave=reduced?.5:.5+.5*Math.sin(11*t)
   light.position.copy(nearest.root.position)
   light.position.y=1.97
   light.color.copy(blue).lerp(red,wave)
   const level=(1-T.MathUtils.smoothstep(dist,38**2,68**2))*(reduced?.63:.7+.3*Math.abs(wave*2-1))
   light.intensity=level*38
   tint.value.copy(light.color).multiplyScalar(level*1.33)
 }}
}

// Suppress the rear image while turning away from a cruiser or after
// breaking line of sight. A wall must never become a window onto the rival.
export function rearThreat(m,framing){
 const s=Math.sin(m.yaw),c=Math.cos(m.yaw)
 let depth=Infinity,zoom=2.8
 for(const r of m.patrol){
   if(r.stun>0)continue
   const x=r.x-m.x,z=r.z-m.z
   const behind=-x*s-z*c,side=Math.abs(x*c-z*s)
   if(behind<=2.67||behind>51||side>(behind-.9)*.86)continue
   let clear=true
   for(let j=1;j<10;j++)if(!cityClear(m.x+x*j*.1,m.z+z*j*.1)){clear=false;break}
   if(!clear)continue
   if(!framing)return true
   // A single visible cruiser can fill the mirror. Pull back when a
   // second car flanks it. A patrol behind a building must not affect zoom.
   depth=Math.min(depth,behind)
   zoom=Math.min(zoom,Math.max(1,.83*behind/(side+1.6)),Math.max(1,behind/6))
 }
 if(!Number.isFinite(depth))return false
 framing.depth=depth
 framing.zoom=zoom
 return true
}

// A narrow live mirror at most 18 times per second on touch and 30 on
// desktop. Only the road, towers and patrol silhouettes are on layer 1.
// No GPU readback, second WebGL context or full-resolution scene copy.
export function rearMirror(renderer,fast,scene,cops){
 const camera=new T.PerspectiveCamera(25,4.1,.13,100)
 camera.layers.set(1)
 const target=new T.WebGLRenderTarget(fast?280:420,fast?68:102,{depthBuffer:true,stencilBuffer:false})
 const rect=new T.Vector4()
 const panel=new FullScreenQuad(new T.ShaderMaterial({
   uniforms:{rear:{value:target.texture},rect:{value:rect}},depthTest:false,depthWrite:false,transparent:true,
   vertexShader:`varying vec2 p;uniform vec4 rect;
    void main(){p=uv;gl_Position=vec4((rect.xy+uv*rect.zw)*2.-1.,0.,1.);}`,
   fragmentShader:`varying vec2 p;uniform sampler2D rear;
    void main(){
      if(any(lessThan(p,vec2(0.)))||any(greaterThan(p,vec2(1.))))discard;
      vec2 d=abs(p-.5)*vec2(4.1,1.);
      float sdf=length(max(d-vec2(1.88,.33),0.))-.168;
      float mask=1.-smoothstep(-.021,.0,sdf);
      vec3 c=texture2D(rear,vec2(1.-p.x,p.y)).rgb;
      c=mix(vec3(.018,.025,.05),c*1.51+.018,1.-smoothstep(-.066,-.048,sdf));
      c+=vec3(.17,.22,.3)*smoothstep(-.037,-.025,sdf);
      gl_FragColor=vec4(c,mask);
      #include <colorspace_fragment>
    }`
 }))
 const look=new T.Vector3(),visible=[],framing={}
 let active=false,last=-1,slot,box,width=0,height=0
 const watch=typeof ResizeObserver!=='undefined'?new ResizeObserver(()=>{active=false}):null
 function draw(m,t,cut){
   if(!slot?.isConnected){
     watch?.disconnect()
     slot=document.getElementById('st-rear')
     if(slot)watch?.observe(slot.parentElement)
     active=false
   }
   if(!slot)return
   if(m.ended||!rearThreat(m,framing)){
     active=false
     return
   }
   if(!active||cut||width!==innerWidth||height!==innerHeight){
     box=slot.getBoundingClientRect()
     width=innerWidth;height=innerHeight
     rect.set(box.left/width,1-box.bottom/height,box.width/width,box.height/height)
     last=-1
   }
   active=true
   if(!box.width||!box.height)return
   if(t-last>=1/(fast?18:30)-.00001 || t<last){
     const elapsed=t-last
     last=t
     // Widen immediately for a close pass. Ease into telephoto after a split.
     const ease=elapsed<0||elapsed>.25?1:1-Math.exp(-elapsed*7)
     camera.zoom=Math.min(framing.zoom,camera.zoom+(framing.zoom-camera.zoom)*ease)
     camera.updateProjectionMatrix()
     const x=Math.sin(m.yaw),z=-Math.cos(m.yaw)
     camera.position.set(m.x,1.24,-m.z)
     camera.lookAt(look.set(m.x-x*framing.depth,.8,-m.z-z*framing.depth))
     for(const [i,cop]of cops.entries()){
       visible[i]=cop.root.visible
       cop.root.visible=cop.glow.visible
     }
     const initial=renderer.getRenderTarget()
     renderer.setRenderTarget(target)
     renderer.render(scene,camera)
     renderer.setRenderTarget(initial)
     for(let i=0;i<cops.length;i++)cops[i].root.visible=visible[i]
   }
   const auto=renderer.autoClear
   renderer.autoClear=false
   panel.render(renderer)
   renderer.autoClear=auto
 }
 return {draw,dispose(){watch?.disconnect();panel.material.dispose();target.dispose()}}
}
