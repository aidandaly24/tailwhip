import * as T from 'three'
import { box, sphere, rod, canvas, place, surface, combine, torus } from './parts.js'
import { coastDetails, sectionLength } from './coastal-bay.js'
import { sportsCar } from './supercars.js'
import { district, barricades, gate, traffic, bestGhost, finishLine, rivalPose, streetPose } from './street.js'
const pi=Math.PI
const unlit=(color,opts)=>new T.MeshBasicMaterial({color,...opts})
const seed=i=> {const v=Math.sin(i*947.74+12.32)*7341.749;return v-Math.floor(v)}
function skyDome(scene,type){
 const night=['pursuit','sprint','duel','showroom'].includes(type),warm=type==='drag'
 const colors=night?['#040827','#231b58','#964498','#f68887']:warm?['#121c4f','#69548b','#ef8290','#ffe4a6']:['#0c4192','#197ccc','#44b7e6','#ffefce']
 const tex=canvas(2048,1024,(c,w,h)=>{
   const g=c.createLinearGradient(0,0,0,h*.525)
   colors.forEach((col,i)=>g.addColorStop([0,.56,.85,1][i],col))
   c.fillStyle=g;c.fillRect(0,0,w,h)
   for(let i=0;i<(night?730:62);i++){
    const x=w*seed(i),y=120+seed(i+19)*360
    c.fillStyle=night?'#fff8':'#ffffff22'
    c.beginPath();c.ellipse(x,y,night?seed(i+3)*1.8:45+seed(i+3)*80,night?1:seed(i+10)*7,0,0,pi*2);c.fill()
   }
   for(const x of [w*.205,w*.795]){
    const y=h*(night?.41:.428),r=night?15:27
    const halo=c.createRadialGradient(x,y,r,x,y,night?80:160)
    halo.addColorStop(0,night?'#ffeeff66':'#ffcb73de');halo.addColorStop(1,'#ffb87600')
    c.fillStyle=halo;c.fillRect(x-160,y-160,320,320)
    c.fillStyle='#fffacf';c.beginPath();c.arc(x,y,r,0,pi*2);c.fill()
   }
   for(let layer=0;layer<3;layer++){
    c.fillStyle=(night?['#683784','#452164','#291954']:warm?['#d47087','#9e557a','#633c66']:['#70abc9','#4694b6','#32769d'])[layer]
    c.beginPath();c.moveTo(0,h)
    for(let i=0;i<=256;i++){
     const y=492+layer*11+Math.sin(i*.138+layer)*9-Math.max(0,Math.sin(i*.273+2*layer))*16-seed(i*2+layer)*5+Math.sin(i*.682+layer)*3
     c.lineTo(i*8,y)
    }
    c.lineTo(w,h);c.fill()
   }
 })
 const dome=place(scene,new T.SphereGeometry(690,48,32),unlit(0xffffff,{side:T.BackSide,map:tex,fog:false,depthWrite:false}))
 dome.renderOrder=-10
 return dome
}
function billboard(text,ink='#fff3c5',base='#151536'){
 return unlit(0xffffff,{map:canvas(512,128,(c,w,h)=>{
   c.fillStyle=base;c.fillRect(0,0,w,h);c.fillStyle=ink
   c.beginPath();c.moveTo(12,113);c.lineTo(34,15);c.lineTo(62,15);c.lineTo(40,113);c.fill()
   c.font='96px Display';c.textAlign='center';c.textBaseline='middle';c.fillText(text.toUpperCase(),282,65,415)
 })})
}
function lightPool(){
 return canvas(96,96,(c,w)=>{
  const g=c.createRadialGradient(48,48,0,48,48,48)
  g.addColorStop(0,'#fff');g.addColorStop(.17,'#ffffff9e');g.addColorStop(.48,'#ffffff35');g.addColorStop(1,'#ffffff00')
  c.fillStyle=g;c.fillRect(0,0,w,w)
 })
}
function asphalt(){
 const tex=canvas(512,512,(c,w,h)=>{
   c.fillStyle='#76787d';c.fillRect(0,0,w,h)
   const img=c.getImageData(0,0,w,h)
   for(let i=0;i<img.data.length;i+=4){
    const a=(Math.random()-.5)*56
    for(let j=0;j<3;j++)img.data[i+j]+=a
   }
   c.putImageData(img,0,0)
   for(let j=0;j<270;j++){
    c.fillStyle=j%3?'#070d2618':'#afc8e218'
    c.fillRect(seed(j)*512,seed(j+17)*512,seed(j+7)*36,seed(j+9)*1.3)
   }
 })
 tex.wrapS=tex.wrapT=T.RepeatWrapping
 return tex
}
// Mirror only what is above the road. Attenuate and break up the projected
// reflections with the asphalt grain. No history buffer or second WebGL context.
function surfaceRoad(scene,type,renderer,fast){
 const garage=type==='showroom',coast=type==='highway',air=type==='drag',size=garage?60:coast||air?1800:660
 const tex=asphalt(),mirror=new T.PerspectiveCamera()
 const target=new T.WebGLRenderTarget(1,1,{depthBuffer:true})
 const shader=new T.ShaderMaterial({
  uniforms:{rough:{value:tex},sky:{value:target.texture},tile:{value:size/(garage?5:7)},alpha:{value:garage?.38:coast?.089:air?.112:.247},
   roadTint:{value:new T.Color(garage?'#3c456b':coast?'#525f75':air?'#4a465e':'#262943')},fogTint:{value:scene.fog.color}},
  vertexShader:`varying vec4 screen;varying vec2 vUv; varying float dist;varying vec2 metres;
  void main(){metres=(modelMatrix*vec4(position,1.)).xz;vUv=uv;vec4 v=modelViewMatrix*vec4(position,1.);screen=projectionMatrix*v;gl_Position=screen;dist=-v.z;}`,
  fragmentShader:`varying vec4 screen;varying vec2 vUv;varying float dist;varying vec2 metres;
   uniform sampler2D rough,sky;uniform float tile,alpha;uniform vec3 roadTint,fogTint;
   // Draw paint on the asphalt in metres. Distant subpixel lines fade
   // smoothly and stay fixed as the road recentres.
   float stripe(float d,float radius,float px){
     return 1.-smoothstep(radius-px,radius+px,abs(d));
   }
   void main(){
     vec2 uv=screen.xy/screen.w*.5+.5;
     float n=texture2D(rough,vUv*tile).r;
     float ripple=texture2D(rough,vUv*tile*vec2(.09,1.9)).r;
     vec2 p=uv+vec2(n-.18,ripple-.18)*vec2(.012,.036);
     vec3 refl=texture2D(sky,p).rgb;
     float fade=smoothstep(55.,255.,dist);
     vec3 ground=roadTint*(.37+3.4*n);
     // The mirror sees the road from below. Fade its reflection into dry patches.
     float wet=.52+.47*smoothstep(.09,.24,texture2D(rough,vUv*tile*.13).r);
     ground+=refl*alpha*wet*(.39+2.2*ripple);
     ${coast||air?`
       vec2 px=max(vec2(.0005),fwidth(metres)*.63);
       float x=abs(metres.x),z=metres.y;
       float dash=mod(z,12.)-6.;
       float white=0.,gold=0.;
       ${coast?`
         white=max(stripe(x-8.6,.105,px.x),
            stripe(x-4.3,.098,px.x)*stripe(dash,2.85,px.y));
         gold=stripe(x-.183,.078,px.x);
       `:`
         gold=stripe(x,.098,px.x)*stripe(dash,4.,px.y);
       `}
       float mark=max(white,gold)*(1.-smoothstep(.16,.64,px.x))*(.76+.21*wet);
       ground=mix(ground,white>gold?vec3(.82,.9,.94):vec3(1.,.58,.062),mark);
     `:''}
     gl_FragColor=vec4(mix(ground,fogTint,fade),1.);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
   }`
 })
 const geometry=new T.PlaneGeometry(coast?27:size,size)
 if(coast){
   const uv=geometry.attributes.uv
   for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)*27/size)
 }
 const mesh=place(scene,geometry,shader,0,0,0,-pi/2)
 let frame=0
 return {
  reflect(camera,focus){
   if(air||coast)mesh.position.z=Math.round(focus.z/70)*70
   if(fast&&!garage&&(frame++%2))return
   const w=Math.round(Math.min(940,renderer.domElement.width*(fast?.25:.42))),ht=Math.round(Math.min(760,renderer.domElement.height*(fast?.25:.42)))
   if(target.width!==w||target.height!==ht)target.setSize(w,ht)
   mirror.copy(camera,false)
   mirror.position.y*=-1
   const look=camera.getWorldDirection(new T.Vector3());look.y*=-1
   mirror.lookAt(mirror.position.clone().add(look))
   mesh.visible=false
   const original=renderer.getRenderTarget()
   renderer.setRenderTarget(target);renderer.render(scene,mirror);renderer.setRenderTarget(original)
   mesh.visible=true
  },
  dispose(){tex.dispose();target.dispose()}
 }
}
// Group repeated meshes by material and reject whole blocks behind the camera.
function instances(scene,shapes,material){
 const m=new T.InstancedMesh(new T.BoxGeometry(1,1,1),material||surface(0xffffff,.62,.12),shapes.length)
 const matrix=new T.Object3D(),color=new T.Color()
 shapes.forEach(([x,y,z,w,h,d,hex,ry=0,rx=0,rz=0],i)=>{
   matrix.position.set(x,y,z);matrix.scale.set(w,h,d);matrix.rotation.set(rx,ry,rz,'YXZ')
   matrix.updateMatrix();m.setMatrixAt(i,matrix.matrix);m.setColorAt(i,color.set(hex))
 })
 scene.add(m)
 return m
}
function facade(i){
 const map=canvas(256,512,(ctx,w,h)=>{
   ctx.fillStyle=['#151942','#211b43','#171d39'][i%3];ctx.fillRect(0,0,w,h)
   for(let y=4;y<h;y+=16)for(let x=4;x<w;x+=16){
    const a=seed(i+x*3.719+y*49)
    ctx.fillStyle=a<.53?'#242b53':a<.65?'#60678b':a<.8?'#ffdc97':a<.91?'#f695b2':'#9ec1f7'
    ctx.fillRect(x,y,10,6)
   }
   ctx.fillStyle=['#0fe8e4','#f94f97','#8964ef'][i%3];ctx.fillRect(2,2,w-4,3);ctx.fillRect(2,2,3,h)
 })
 return unlit(0xffffff,{map})
}
function skyline(scene,show){
 const towers=[[],[],[]]
 for(let j=0;j<108;j++){
  const a=j*2.3999,r=(show?62:350)+seed(j)*101,h=(show?12:28)+seed(j+291)*100
  towers[j%3].push([r*Math.cos(a),h/2-6,r*Math.sin(a),12+seed(j+3)*12,h,15+seed(j+3)*12,0xffffff,a])
 }
 towers.forEach((blocks,i)=>instances(scene,blocks,facade(i)))
}
function showroomScene(scene){
 skyline(scene,true)
 const base=[],lines=[]
 for(let i=0;i<24;i++){
  const a=i*pi/12,x=Math.sin(a),z=Math.cos(a)
  base.push([x*14,3,z*14,.26,6,.26,0x263354,-a])
  lines.push([x*13.85,2.91,z*13.85,.056,5.6,.05,i%3?0x75edff:0xff4666,-a])
  base.push([x*14,.25,z*14,3.75,.46,.22,0x262644,a])
  lines.push([x*13.8,.49,z*13.8,3.67,.06,.08,0xa8bdff,a])
  if(i%4===0){
    base.push([x*5.8,6,z*5.8,.8,.08,11.7,0x161e39,a])
    lines.push([x*6,5.91,z*6,.38,.02,10.83,0xc3fbff,a])
  }
 }
 for(let i=0;i<80;i++){
   const a=pi*2*i/80
   lines.push([Math.sin(a)*3.6,.022,Math.cos(a)*3.6,.105,.018,.042,i%5?0x9da9dd:0xffc646,a])
 }
 for(const r of [3.3,3.38,5.5])torus(scene,unlit(r===3.3?0x91faff:0x6e8bbb),0,.01,0,r,.013,0,pi/2,128)
 instances(scene,lines,unlit(0xffffff));instances(scene,base)
}
// The road-level shopfronts have their own material so the upper windows
// can stay small and the turn landmarks remain legible from a low camera.
function frontage(i){
 const map=canvas(1024,256,(c,w,h)=>{
   const accent=['#3deeff','#f33b86','#ffd079'][i]
   const vertical=c.createLinearGradient(0,0,0,h)
   vertical.addColorStop(0,'#182247');vertical.addColorStop(.31,'#2c2d47');vertical.addColorStop(1,'#0c0d26')
   c.fillStyle=vertical;c.fillRect(0,0,w,h)
   c.fillStyle='#090d24';c.fillRect(0,77,w,14)
   c.fillStyle=accent;c.fillRect(0,80,w,4)
   for(let x=15;x<w;x+=128){
     c.fillStyle='#10142b';c.fillRect(x,94,113,151)
     const glass=c.createLinearGradient(0,96,0,222)
     glass.addColorStop(0,i===1?'#dd6c60':'#739aca');glass.addColorStop(.52,'#344679');glass.addColorStop(1,'#15234c')
     c.fillStyle=glass;c.fillRect(x+6,101,99,123)
     for(let j=0;j<8;j++){
      const y=112+j*12;c.fillStyle=i===1?'#1010295a':'#13142733'
      c.fillRect(x+6,y,99,3)
     }
     for(let j=0;j<16;j++){
       const height=10+seed(x+j)*44
       c.fillStyle=j%2?'#151634':'#25234c'
       c.fillRect(x+6+j*6,222-height,8,height)
     }
     c.fillStyle='#111323';c.fillRect(x+52,98,6,129);c.fillRect(x+6,137,99,4)
     c.fillStyle='#424879';c.fillRect(x-8,91,5,149)
     c.fillStyle=accent;c.fillRect(x+13,103,82,3)
     if(x%256===15){c.fillStyle='#020820';c.fillRect(x+8,165,43,26);c.fillStyle=accent;c.font='19px Display';c.fillText('OPEN',x+11,185)}
     c.fillStyle='#090d24';c.fillRect(x,15,110,48)
     c.fillStyle='#37466d';for(let j=0;j<11;j++)c.fillRect(x+6+9*j,21,6,33)
   }
   c.fillStyle=accent;c.fillRect(0,3,w,4)
 })
 return unlit(0xffffff,{map})
}
function port(scene,opaque,glow){
 // Cargo cranes and shipping stacks sit across the water at the edge of the grid.
 for(let i=-2;i<=2;i++){
   const x=i*district
   for(const sign of [-1,1]){
     const z=sign*264, tint=i%2===0?0xfe7537:0x087b9e
     opaque.push([x,0,z,105,3,32,0x141a36])
     for(let j=-3;j<=3;j++)for(let tier=0;tier<1+Math.floor(seed(i+j*.23+1)*3);tier++){
      const X=x+12.3*j
      opaque.push([X,2.91+2.72*tier,z,11.98,2.63,5.54,[0x92353d,0x3c4575,0x2f9a96,0xb17328][Math.abs(j+tier*5)%4]])
      glow.push([X-3,3.2+2.72*tier,z-sign*2.82,2.27,.34,.07,0xbfb393])
     }
     if(i%2)continue
     for(const k of [-1,1]){
      opaque.push([x+k*5.25,12,z,1.27,24,1.36,tint,0,0,.26*k])
      glow.push([x+k*5.25,12,z-sign*.72,.21,23,.07,0xff8e35,0,0,.26*k])
     }
     opaque.push([x,25,z,2.2,23,2,tint],[x+6,24,z,42,2,2,tint],[x-11,26,z,8,3,4,0x262647])
     for(const k of [-1,1]){
       opaque.push([x+12*k,29.78,z,.26,26,.33,tint,0,0,k*1.11])
       glow.push([x+20+k,19,z,.107,11,.107,0xd49176])
     }
     glow.push([x,37,z,.55,.55,.55,0xff293d],[x+27,25,z,.61,.57,.5,0xffea9e],[x+20,14,z,3.05,.67,.41,0xffb324])
   }
 }
 for(const side of [-1,1]){
  const water=surface(0x242e69,.23,.32)
  place(scene,new T.PlaneGeometry(680,103),water,0,.03,side*274,-pi/2)
  place(scene,new T.PlaneGeometry(103,440),water,side*274,.03,0,-pi/2)
  for(let j=-10;j<=10;j++)for(let edge=0;edge<2;edge++){
    const x=edge?222*side:20*j, z=edge?20*j:222*side
    opaque.push([x,1.03,z,edge?.9:2.59,.55,edge?2.59:.9,0x151435])
    glow.push([x,1.41,z,edge?.46:1.84,.31,edge?1.84:.46,0xffbd62])
  }
 }
}
function cityscape(scene){
 skyline(scene,false)
 const opaque=[],glow=[],buildings=[[],[],[]],shops=[[],[],[]],plaques=Array.from({length:6},()=>[])
 port(scene,opaque,glow)
 const signs=['QUAY 07','AFTER HOURS','DIESEL','NIGHT SHIFT','TAILWHIP','PORT 9'].map((v,i)=>billboard(v,i%2?'#cbffff':'#fff3ba',i%2?'#123263':'#a32053'))
 for(let i=-2;i<=1;i++)for(let j=-2;j<=1;j++){
  const x=(i+.5)*district,z=(j+.5)*district
  opaque.push([x,.21,z,77,.42,77,0x40507a])
  glow.push([x,.235,z,77.3,.17,77.3,(i+j)%2?0x54dded:0xfd6194])
  for(let k=0;k<4;k++){
   const X=x+(k%2?1:-1)*18,Z=z+(k>1?1:-1)*18,h=14+seed(411+i*5+j+k*.3)*47
   buildings[k%3].push([X,h/2,Z,31,h,31,0xffffff])
   shops[(k+6+i+j)%3].push([X,3.9,Z,32,7.8,32,0xffffff])
   opaque.push([X,8,Z,33,.47,33,0x4c4f70])
   if(h>34) {
    opaque.push([X,h+1,Z,24,2.5,24,0x181335],[X+3,h+4,Z-3,2.1,8,2,0x182646])
    glow.push([X+3,h+8.2,Z-3,.27,1,.27,0xff3466])
   }
   glow.push([X,7.8,Z,33.2,.22,33.2,k%3===0?0xff438c:0x66feff])
  }
  for(let k=0;k<4;k++){
   const a=k*pi/2,s=Math.sin(a),c=Math.cos(a),sx=x+s*34.26,sz=z+c*34.26
   plaques[Math.abs(i*4+j*7+k+9)%signs.length].push([sx,5.9,sz,16,3.3,.16,0xffffff,a])
   for(let l=-2;l<=2;l++){
    const X=x+s*37+c*l*15,Z=z+c*37-s*l*15
    opaque.push([X,2.75,Z,.135,5.5,.135,0x121637])
    opaque.push([X,5.52,Z,1.62,.184,.416,0x181f35,a])
     glow.push([X,5.43,Z,1.33,.141,.418,0xffd6a9,a])
     if(Math.abs(l)===2)glow.push([X,3.35,Z,.211,2.74,.211,l>0?0xfbb839:0x36dad8])
   }
  }
 }
 for(let i=-2;i<=2;i++){
  const v=i*district
  for(let j=-26;j<=26;j++){
   const u=8*j
   if(Math.abs(u-Math.round(u/104)*104)<15)continue
   for(let d of [-9,0,9]){
    glow.push([v+d,.014,u,.13,.012,3.6,d?0x7595c6:0xffc05f],[u,.014,v+d,3.6,.012,.13,d?0x7595c6:0xffc05f])
   }
  }
 }
 for(const s of [-1,1]){
  opaque.push([s*222,.5,0,1,1,444,0x34395e],[0,.5,s*222,444,1,1,0x34395e])
  glow.push([s*222,1,0,1,.14,445,0xff4b55],[0,1,s*222,445,.14,1,0xff4b55])
 }
 for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)for(const side of [-1,1]){
   const x=i*district,z=j*district
   for(let k=-4;k<=4;k++){
    if(Math.abs(z+15*side)<220)glow.push([x+k*2.4,.021,z+15*side,1.26,.012,2.37,0x7885a0])
    if(Math.abs(x+15*side)<220)glow.push([x+15*side,.021,z+k*2.4,2.37,.012,1.26,0x7885a0])
   }
 }
 const blockades=barricades.map(b=>{
   const g=new T.Group()
   const red=unlit(0xff4b36),white=unlit(0xffedc4),dark=surface(0x132242)
   const y=b.spike?.18:1
   box(g,dark,0,y*.5,0,11.9,y,.53)
   for(let i=-5;i<=5;i++){
    box(g,i%2?red:white,i,.54*y,0,.81,.86*y,.58,0,0,0,-.39)
    if(b.spike)rod(g,red,.15,[i,.14,0],[i,.47,0],5,.01)
   }
   if(!b.spike)for(const x of [-5,5])sphere(g,red,x,1.27,0,.22,.22,.22,7)
   g.position.set(b.x,0,-b.z);g.rotation.y=b.axis*pi/2;scene.add(combine(g));return g
 })
 instances(scene,opaque)
 instances(scene,glow,unlit(0xffffff))
 buildings.forEach((list,i)=>instances(scene,list,facade(i)))
 shops.forEach((list,i)=>instances(scene,list,frontage(i)))
 plaques.forEach((list,i)=>instances(scene,list,signs[i]))
 return blockades
}
function gateArch(scene){
 const root=new T.Group()
 const orange=unlit(0xffbd34),white=unlit(0xfffbd7),dark=surface(0x141b39)
 for(const s of [-1,1]){
  box(root,dark,11*s,4.4,0,.52,8.8,.77)
  box(root,orange,10.88*s,4.4,.415,.3,8.8,.12)
  for(let i=0;i<3;i++)box(root,white,11*s,.6+i*.8,0,.6,.25,.89)
 }
 box(root,dark,0,8,0,22.7,2,.9);box(root,orange,0,7,0,22.6,.21,.93)
 combine(root)
 const labels=['LEFT','FINISH','RIGHT'].map(t=>billboard(t,'#122348','#ffce30'))
 const plaque=place(root,new T.PlaneGeometry(7.4,1.77),labels[1],0,8,.474)
 scene.add(root)
 return {show(g){
  root.visible=!!g
  if(!g)return
  root.position.set(g.x,0,-g.z)
  root.rotation.y=-g.yaw;plaque.material=labels[g.turn+1]
 },labels}
}

function coastal(scene,drag,width){
 const scenery=new T.Group(),solid=[],lit=[]
 const display=drag?null:billboard('COAST EXPRESS','#d1faf3','#00776f')
 for(let i=drag?-4:0;i<(drag?70:sectionLength/12);i++){
  const z=-12*i-6
  if(drag){
    for(let side of [-1,1]){
    lit.push([side*(width-.66),.012,z,.14,.012,12,0xffefe1])
    if(i%2===0)lit.push([side*(width-.9),.018,z,1.2,.015,2.95,0xfff8c1])
   }
  }
  for(let s of [-1,1]){
   const edge=width*s
   solid.push([edge,.51,z,.22,.14,12,drag?0x82485e:0xbcc7ca],[edge,.28,z,.19,.56,.15,0x394249])
   lit.push([edge,.7,z,.24,.24,.24,drag?0xffbf26:0xf8fcff])
   if(!(i%2)){
     solid.push([edge+s*.8,4.4,z,.135,8.8,.136,0x1c344b],[edge-.43*s,8.65,z,2.6,.12,.18,0x314364,0,0,.21*s])
     lit.push([edge-1.41*s,8.38,z,.78,.12,.28,0xffedb4])
   }
   if(drag){
    if(i%4===0){
     const t=width+30+seed(i+3*s)*19
     solid.push([t*s,3,z,33,6,29,0x715b79],[(t-16.6)*s,3.16,z,.41,5.8,24,0x302e49])
     for(const dir of [-1,1]) {
      solid.push([t*s,7.41,z+dir*7.5,34,.35,15.91,0x483a61,0,dir*.194])
      lit.push([(t-16.94)*s,7.35,z+dir*7.5,.28,.15,15.4,0xff8c59,0,dir*.194])
     }
     for(let panel=-5;panel<=5;panel++){
      solid.push([(t-16.85)*s,2.94,z+panel*2.18,.34,5.84,.105,0x211a4d])
      lit.push([(t-16.99)*s,4.79,z+panel*2.18,.19,.77,1.89,panel%2?0xffb474:0xfdd194])
     }
     for(let k=0;k<4;k++){
       const pos=edge+s*2.62
       solid.push([pos,2.28,z+k*5.52,.065,4.54,.066,0x28233d])
       lit.push([pos,3.35,z+k*5.52,.93,2.43,.08,k<2?0xe23362:0xffbf38,-.63*s,0,-.05*s])
     }
    }
   }else if(s<0){
    solid.push([edge-1.63,.034,z,3.72,.18,12.02,0xdcc5a6])
   }
  }
  if(i%18===7&&!drag){
   for(let s of [-1,1])solid.push([s*width,4,z,.22,8,.27,0x496480])
   solid.push([0,8,z,2*width,.27,.27,0x637891])
   place(scenery,new T.PlaneGeometry(11,2.75),display,0,8,z+.26)
  }
 }
 if(!drag){
   coastDetails(scenery,width)
 }else{
   const gantry=new T.Group(), ivory=unlit(0xffffff),ink=unlit(0x181423)
   for(const s of [-1,1]){
    const board=billboard('T 09   /   DEPARTURES','#fff8cd','#241846')
    place(scene,new T.PlaneGeometry(11,2.75),board,s*(width+8),4.62,-23,0,-s*.77)
    for(let j=1;j<=4;j++){
     const mark=billboard(String(j*100)+' M','#ffdf8e','#14204a')
     place(scene,new T.PlaneGeometry(4.8,1.4),mark,s*(width+2),2.33,-100*j,0,-s*.46)
     solid.push([s*(width+2),1.31,-100*j-.1,.154,2.6,.15,0x17193c])
    }
    for(let j=0;j<22;j++) {
     const x=s*(width+15+(j%3)*.8)
     lit.push([x,.24,-23*j,.48,.45,.48,0x4cffff])
    }
   }
   for(const side of [-1,1]){
    box(gantry,surface(0x2c3452),side*width,4,0,.55,8,.55)
    box(gantry,unlit(0xf8bd4d),side*width,4,.3,.21,8,.085)
   }
   box(gantry,surface(0x34244d),0,8,0,2*width+1,2.9,.8)
   place(gantry,new T.PlaneGeometry(10,2.5),billboard('FINISH'),0,8,.45)
   for(let j=-width;j<width;j++)for(let i=0;i<3;i++)box(gantry,(j+i)%2?ivory:ink,j+.5,.018,i,1,.02,1)
   gantry.position.z=-finishLine;scene.add(gantry);combine(gantry)
   for(const x of [width+20]){
    const tower=surface(0x68667d)
    rod(scene,tower,3.8,[x,0,-222],[x,25,-222],12,3.4)
    for(let k=0;k<12;k++){const a=k*pi/6;solid.push([x+7.35*Math.sin(a),27,-222+7.35*Math.cos(a),.38,4.33,.58,0x2c254b,a])}
    rod(scene,unlit(0xffca7a),7,[x,25,-222],[x,29,-222],12,7.7)
    rod(scene,tower,8,[x,29,-222],[x,30,-222],12,8)
    rod(scene,tower,.26,[x,30,-222],[x,39,-222])
    sphere(scene,unlit(0xff4455),x,39,-222,.52,.52,.52)
   }
 }
 instances(scenery,solid)
 instances(scenery,lit,unlit(0xffffff))
 scene.add(scenery)
 if(drag)return ()=>{}
 const next=scenery.clone()
 scene.add(next)
 return z=>{
   const tile=Math.floor((z-22)/sectionLength)
   scenery.position.z=-tile*sectionLength
   next.position.z=scenery.position.z-sectionLength
 }
}
function trafficModels(scene){
 const kits=[]
 for(let i=0;i<10;i++){
  const g=new T.Group(),truck=i>=5,body=surface([0xf9aa32,0xcf3b45,0xc5dfd9,0x143c6d,0x8251b9][i%5],.33,.32)
  const slate=surface(0x142337,.14,.4),dark=surface(0x181723),light=unlit(0xfff5c1),tail=unlit(0xff3214)
  if(truck){
   box(g,body,0,1.24,-3.25,2.26,2.38,2.25,.135)
   box(g,slate,0,1.869,-3.27,2.32,.74,2.28,.085)
   box(g,surface(0xf3e8de),0,1.874,1.24,2.36,2.964,6.53,.098)
   box(g,body,0,1.89,1.24,2.403,1.015,6.57)
   box(g,slate,0,1.85,4.555,.035,2.63,.072)
   box(g,dark,0,.316,3.21,2.32,.335,2.63)
  }else{
   box(g,body,0,.599,0,1.901,.857,4.05,.23)
   box(g,slate,0,1.023,.17,1.644,.762,2.4,.258)
   box(g,body,0,1.389,.17,1.46,.113,1.828,.05)
   box(g,dark,0,.28,0,1.916,.17,3.963,.08)
  }
  for(const s of [-1,1]){
   const x=truck?1.019:.856
   for(const z of truck?[-3,2.01,3.13]:[-1.28,1.28])rod(g,dark,truck?.45:.334,[s*(x-.16),truck?.45:.334,z],[s*(x+.16),truck?.45:.334,z],12)
   box(g,tail,s*x*.742,.689,truck?4.565:2.009,.491,.179,.08)
   box(g,light,s*x*.727,.713,truck?-4.369:-2.004,.46,.156,.097)
  }
  const kit=[]
  combine(g)
  for(const obj of g.children){
   const mesh=new T.InstancedMesh(obj.geometry,obj.material,28)
   mesh.frustumCulled=false
   mesh.count=0
   scene.add(mesh);kit.push(mesh)
  }
  kits.push(kit)
 }
 const at=new T.Object3D()
 return (h,z)=>{
  for(const kit of kits)for(const mesh of kit)mesh.count=0
  traffic(h,z,(_,x,dist,v,truck,skin)=>{
   at.position.set(x,0,-dist);at.rotation.y=v<0?pi:v===0?.13:0;at.updateMatrix()
   for(const mesh of kits[skin+5*Number(truck)])mesh.setMatrixAt(mesh.count++,at.matrix)
  })
  for(const kit of kits)for(const mesh of kit)if(mesh.count)mesh.instanceMatrix.needsUpdate=true
 }
}
function dispose(graph){
 const unique=new Set()
 const free=x=>{if(x&&!unique.has(x)){unique.add(x);x.dispose?.()}}
 graph.traverse(o=>{if(o.isInstancedMesh)free(o);free(o.geometry);free(o.material?.map);free(o.material)})
}
export function streetView(view,type,settings){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(52,1,.12,850)
 const showroom=type==='showroom',drag=type==='drag',coast=type==='highway',town=!showroom&&!drag&&!coast
 const renderer=view.renderer
 const fast=settings.quality==='fast'||settings.quality==='auto'&&matchMedia('(pointer:coarse)').matches
 const sky=skyDome(scene,type)
 scene.environment=view.environment
 scene.environmentIntensity=showroom?1.18:.81
 scene.fog=new T.Fog(coast?0x8ac7dc:drag?0xe6979a:0x583479,showroom?12:town?62:88,showroom?187:town?266:292)
 scene.add(new T.HemisphereLight(coast?0xfffdff:0xe6edff,drag?0xa9765c:0x74598c,showroom?1.39:1.91))
 const sun=new T.DirectionalLight(coast?0xffe7ba:0xffe3db,showroom?2.79:town?1.36:2.16)
 sun.position.set(6.3,8.2,-4.25)
 const rim=new T.DirectionalLight(0x73d4ff,showroom?2.65:1.1)
 rim.position.set(-6,2,7);scene.add(sun,rim)
 const road=surfaceRoad(scene,type,renderer,fast)
 let driver,ghost,rival,scenery,cops=[],opponents=[],sparks=[],labels=[]
 const setVehicle=(model,id,low,patrol=false)=>{
  const machine=sportsCar(model,id,low,patrol)
  scene.add(machine.root);machine.model=model
  return machine
 }
 const points=lightPool()
 const pool=(color,x,z,w,l)=>{
   const mat=unlit(color,{map:points,blending:T.AdditiveBlending,transparent:true,depthWrite:false})
   const mesh=place(scene,new T.PlaneGeometry(w,l),mat,x,.038,z,-pi/2)
   sparks.push(mesh);return mesh
 }
 const red=pool(0xfd1b2a,0,0,3.4,2.3)
 let route,blocks,trafficDraw
 if(showroom)showroomSet()
 else if(town){blocks=cityscape(scene);if(type!=='pursuit'){route=gateArch(scene);labels=route.labels}}
 else if(coast)trafficDraw=trafficModels(scene)
 function showroomSet(){showroomScene(scene)}
 const move=(obj,m,t,offset=0)=>{
   obj.root.position.set(m.x,0,-m.z)
   obj.root.rotation.y=-(m.yaw||0)+offset
   obj.update(m,t)
 }
 const chase=new T.Vector3(),aim=new T.Vector3(),forward=new T.Vector3()
 let lastZ=null,lastEvent,lastPacket,age=0
 function draw(p,choice,t,dt,motion){
  const h=p?.street,c=p?.target,driverId=c?.character??10
   if(lastEvent!==h){lastEvent=h;lastZ=null;lastPacket=null}
   const advancing=p?.room&&!p.primary&&!h.count&&!h.reset&&!p.ended&&!c.motor.ended
   age=advancing&&p.time===lastPacket?Math.min(.095,age+dt):0
   lastPacket=p?.time
   const m=age?streetPose(c.motor,age,type):c?.motor
  const model=showroom?choice:m.model
  if(driver?.model!==model){
    if(driver){scene.remove(driver.root);dispose(driver.root)}
    driver=setVehicle(model,driverId,false)
  }
  camera.clearViewOffset()
  const aspect=camera.aspect=innerWidth/innerHeight
  const portrait=aspect<=1
  if(showroom){
   const a=.758+Math.sin(t*.365)*.32
   const d=portrait?Math.max(6.6,Math.min(12.85,6.35/aspect)):Math.max(6.65,15.6/aspect)
   camera.fov=portrait?Math.max(44,2*Math.atan(3.02/(aspect*d))*180/pi):38
   camera.position.set(-Math.sin(a)*d,(portrait?Math.max(2.11,d*.22):2.37)+.28*Math.sin(t*.57),-Math.cos(a)*d)
   camera.lookAt(0,.585,0)
   camera.setViewOffset(innerWidth,innerHeight,portrait?0:innerWidth*.21,portrait?innerHeight*.215:0,innerWidth,innerHeight)
   red.position.set(0,.037,2.44);red.material.opacity=.39
  }else{
   t=h.clock+age
   if(!town&&!scenery)scenery=coastal(scene,drag,drag?Math.max(9.4,h.line.length*2.35+1.5):10.6)
   scenery?.(m.z)
   move(driver,m,t)
   red.position.copy(driver.root.position).addScaledVector(forward.set(Math.sin(m.yaw),0,-Math.cos(m.yaw)),-2.32)
   red.position.y=.04;red.rotation.z=-m.yaw
   red.material.opacity=m.brake?.52:.16
   if(coast){
    trafficDraw(age?{seed:h.seed,clock:t}:h,m.z)
    const past=bestGhost(h.ghost,t)
    if(past&&!ghost){
     ghost=setVehicle(h.ghostModel??0,0,true)
     ghost.root.traverse(mesh=>{if(mesh.material){mesh.material.transparent=true;mesh.material.opacity=.21;mesh.material.depthWrite=false;mesh.material.color.set(0x7becff)}})
     ghost.shadow.visible=false
    }
    if(ghost){ghost.root.visible=!!past&&Math.abs(m.z-past.z)>3.5;if(past)move(ghost,past,t)}
   }
   if(town){
    blocks.forEach((g,i)=>g.visible=type==='pursuit'&&m.heat>=barricades[i].heat&&!(m.spent&(1<<i)))
    route?.show(gate(h,m.checkpoint))
    if(type==='duel'){
     rival??=setVehicle(1,13,true,true)
     move(rival,rivalPose(h,t),t)
    }
    if(type==='pursuit'){
     for(let i=m.patrol.length;i<cops.length;i++)cops[i].root.visible=cops[i].glow.visible=false
     for(const [i,pat] of m.patrol.entries()){
       if(!cops[i]){
        cops[i]=setVehicle(1,13,true,true)
        cops[i].glow=pool(0x428bff,0,0,6,6)
       }
       const cop=cops[i]
       cop.glow.visible=true
       move(cop,pat,t)
       cop.glow.position.set(pat.x,.041,-pat.z)
       cop.glow.material.color.set(Math.sin(t*19)>0?0xee1737:0x166cff)
       cop.glow.material.opacity=.44
       cop.root.rotation.z=pat.stun>4.82?Math.sin((pat.stun-4.82)*4.6)*.19:0
     }
    }
   }
   if(drag||p?.room){
    const others=h.line.filter(a=>a!==c)
    for(const [i,a] of others.entries()){
     const o=opponents[i]??=setVehicle(a.motor.model,a.character,true)
     const dist=Math.hypot(m.x-a.motor.x,m.z-a.motor.z)
     o.root.visible=a.motor.reason!==9&&(drag||!a.motor.ended&&dist>3.6)&&dist<180
     if(o.root.visible)move(o,streetPose(a.motor,age,type),t)
    }
   }
   const speed=Math.min(1,Math.abs(m.v)/85),yaw=town?m.yaw:0
   camera.fov=(portrait?66:drag?53:56)+(motion?speed*8+Math.min(1,m.boost)*3:0)
   forward.set(Math.sin(yaw),0,-Math.cos(yaw))
   const anchor=driver.root.position
   chase.copy(anchor).addScaledVector(forward,portrait?-8.45:drag?-7.55:-6.78)
   chase.y=portrait?3.84:drag?2.46:coast?3.4:3.08
   aim.copy(anchor).addScaledVector(forward,portrait?6.6:drag?5:7.6)
   aim.y=portrait?.65:drag?.85:.51
   if(motion&&m.hit>0){chase.x+=Math.sin(t*92)*m.hit*.19;chase.y+=Math.cos(t*75)*m.hit*.13}
   if(!motion||lastZ==null||Math.abs(m.z-lastZ)>32)camera.position.copy(chase)
   else camera.position.lerp(chase,1-Math.exp(-dt*(town?15:26)))
   // Follow longitudinal speed exactly. Lag is only useful across steering.
   if(!town)camera.position.z=chase.z
   if(town){
     for(const cop of cops){
       if(!cop.glow.visible)continue
       const v=cop.root.position.clone().sub(anchor)
       const behind=v.dot(forward)
       // A pursuer between the lens and the bumper must not cover the player.
       cop.root.visible=behind>-.6 || Math.abs(v.x*forward.z-v.z*forward.x)>2.8
     }
   }
   if(town&&camera.position.distanceTo(anchor)>8.3)camera.position.lerp(chase,.64)
   lastZ=m.z
   camera.lookAt(aim)
  }
  sky.position.copy(camera.position)
  camera.updateProjectionMatrix()
  road.reflect(camera,driver.root.position)
  renderer.render(scene,camera)
 }
 return {type,draw,dispose(){
  road.dispose();dispose(scene);for(const m of labels){m.map?.dispose();m.dispose()}
  points.dispose()
 }}
}
