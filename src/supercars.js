import * as T from 'three'
import { surface, box, rod, sphere, place, combine, torus, canvas } from './parts.js'
import { fleet } from './street.js'
import { sculpture } from './characters.js'
const pi=Math.PI
const luminous=(color,intensity=1.25)=>new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(intensity)})
// Transverse profiles are [longitudinal position, half width, belt line,
// centre height, undertray, crown width]. A flared shoulder catches the sky.
function coachwork(parent,paint,sections,glass=false){
 const pos=[],index=[],uv=[]
 for(const [i,[z,x,y,t,b,f=.67]] of sections.entries()){
   const edge=glass?.91:.988
   const ring=[[0,b],[.84*x,b],[.98*x,b+.05],[x,b+(y-b)*.59],[edge*x,y],[x*(f+.13),t-.026],[x*f,t],[0,t+.012]]
   const points=ring.concat(ring.slice(1,-1).reverse().map(([a,b])=>[-a,b]))
   const N=points.length
   for(const [j,[a,h]] of points.entries()){
    pos.push(a,h,z);uv.push(j/N,i/sections.length)
    if(i){
     const u=(i-1)*N+j, v=(i-1)*N+(j+1)%N
     index.push(u,v,u+N,v,v+N,u+N)
    }
    if(j>0&&j<N-1){
     if(!i)index.push(0,j+1,j)
     if(i===sections.length-1)index.push(i*N,i*N+j,i*N+j+1)
    }
   }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geo.setIndex(index);geo.computeVertexNormals()
 return place(parent,geo,paint)
}
const panels=[
 [[-2.34,.65,.33,.45,.17],[-2.17,.96,.50,.59,.14],[-1.55,1.045,.70,.792,.18],[-1.2,1.035,.72,.79,.18],[-.66,.97,.64,.742,.16],[.25,1,.655,.77,.15],[.98,1.066,.76,.876,.15],[1.45,1.09,.79,.903,.17],[2.12,1,.75,.803,.16],[2.26,.86,.66,.734,.26]],
 [[-2.23,.87,.47,.61,.14],[-2.11,1,.58,.71,.14],[-1.65,1.036,.698,.78,.14],[-.94,1,.722,.803,.15],[-.51,.96,.715,.83,.16],[.43,.964,.701,.798,.15],[1.4,1.054,.741,.83,.15],[2.04,1,.77,.851,.18],[2.18,.93,.73,.812,.22]],
 [[-2.03,.67,.43,.52,.16],[-1.89,.93,.54,.66,.16],[-1.28,1.032,.655,.82,.16],[-.7,.965,.631,.738,.15],[.2,.92,.58,.69,.16],[.78,.975,.66,.775,.15],[1.32,1.061,.755,.856,.15],[1.86,1,.71,.793,.19],[2.02,.849,.592,.74,.21]],
]
const canopies=[
 [[-1.03,.77,.705,.735,.67],[-.28,.779,.832,1.176,.657],[.12,.814,.852,1.237,.651],[.49,.8,.839,1.22,.65],[1.22,.79,.823,.978,.69],[1.56,.65,.765,.874,.7]],
 [[-.87,.811,.756,.81,.69],[-.25,.8,.905,1.305,.699],[.11,.815,.919,1.336,.693],[.61,.818,.915,1.296,.692],[1.43,.72,.801,.914,.72],[1.54,.637,.75,.84,.72]],
 [[-.905,.802,.71,.731,.642],[-.4,.777,.82,1.12,.641],[-.359,.775,.819,1.09,.644]],
]
const rims = (rim,rubber,accent,low)=>{
 const g=new T.Group()
 rod(g,rubber,.369,[-.145,0,0],[.145,0,0],low?16:32)
 rod(g,rim,.284,[.144,0,0],[.16,0,0],24)
 rod(g,rubber,.245,[.16,0,0],[.165,0,0],24)
 for(let j=0;j<5;j++){
  const a=j*pi*.4
  box(g,rim,.176,.133*Math.cos(a),.133*Math.sin(a),.035,.199,.042,0,a+.24)
 }
 if(!low)torus(g,accent,.172,0,0,.266,.009,pi/2,0,28)
 rod(g,accent,.063,[.17,0,0],[.19,0,0],12)
 return combine(g)
}
function decalShadow(g){
 const m=new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:canvas(128,256,(c,w,h)=>{
  const grad=c.createRadialGradient(0,0,.5,0,0,1)
  grad.addColorStop(0,'#010314ed');grad.addColorStop(.5,'#0304159e');grad.addColorStop(1,'#09102100')
  c.translate(w/2,h/2);c.scale(w/2,h/2);c.fillStyle=grad;c.fillRect(-1,-1,2,2)
 })})
 const shade=place(g,new T.PlaneGeometry(4,7.4),m,0,.026,0,-pi/2)
 shade.castShadow=shade.receiveShadow=false
 return shade
}
export function sportsCar(id,character=10,low=false,patrol=false){
 const root=new T.Group(),g=new T.Group()
 const tint=patrol?'#f1f0ec':fleet[id].color
 const paint=low?surface(tint,.29,.32):new T.MeshPhysicalMaterial({color:tint,roughness:.19,metalness:.38,clearcoat:1,clearcoatRoughness:.115})
 const carbon=surface(0x121829,.37,.34),tire=surface(0x0a0a11,.64,.12),rim=surface(0xc0d5f0,.22,.83)
 const glass=surface(0x152640,.1,.58,{envMapIntensity:1.45})
 const lamp=luminous(0xc8faff,4.5),tail=luminous(0xff2220,1.65),amber=luminous(0xff960c,2.8)
 const badge=luminous(0xffd164)
 const span=panels[id],nose=span[0][0],back=span.at(-1)[0]
 const tireSpan=id===2?1.23:1.39
 const wheels=[],jets=[]
 root.add(g)
 coachwork(g,paint,span)
 coachwork(g,glass,canopies[id],true)
 box(g,carbon,0,.151,.015,1.89,.098,back-nose-.04,.04)
 box(g,carbon,0,.236,nose+.06,1.836,.21,.198,.067)
 box(g,carbon,0,.143,nose,1.97,.061,.18,.022)
 // Bonnet vents, centre crest and front splitter
 for(const s of [-1,1]){
  const X=x=>s*x
  box(g,paint,X(.33),.32,nose-.022,.083,.235,.077,.03,0,0,-s*.37)
  box(g,carbon,X(.65),id===1?.51:.46,nose+.055,.544,.163,.224,.056,-.15,s*.226)
  box(g,lamp,X(.66),id===1?.543:.494,nose-.055,.456,.056,.062,.02,-.1,s*.238,s*.128)
  box(g,lamp,X(.854),id===1?.507:.46,nose-.012,.057,.114,.041,.014,0,s*.23,s*.19)
  if(!low)box(g,amber,X(.902),.393,nose+.11,.027,.041,.166,.012,0,-s*.23)
  box(g,carbon,X(.982),.213,.015,.149,.156,1.95,.04)
  box(g,paint,X(1.038),.234,.035,.059,.059,1.93,.018)
  if(!low){
   for(let j=0;j<3;j++)box(g,carbon,X(.59),.794-j*.013,-1.4-j*.085,.349,.024,.046,.009,0,s*.23)
   rod(g,carbon,.035,[X(.768),.799,-.484],[X(1.042),.925,-.589])
   sphere(g,paint,X(1.07),.921,-.598,.157,.078,.104)
   sphere(g,glass,X(1.093),.921,-.535,.12,.057,.05)
   box(g,carbon,X(.986),.545,.393,.072,.294,.451,.032,-.46)
   box(g,carbon,X(.855),.835,.178,.023,.033,.177,.01)
  }
  const peak=id===1?1.314:id===2?1.118:1.194
  rod(g,paint,.038,[X(.772),.738,id===0?-1.02:-.872],[X(.603),peak,id===2?-.386:-.215])
  if(id!==2){
    rod(g,paint,.046,[X(.603),peak,-.215],[X(.61),peak,.51])
    rod(g,paint,.059,[X(.61),peak,.51],[X(.709),.846,1.38])
  }else{
    box(g,carbon,X(.426),.793,.314,.614,.486,.636,.13)
    rod(g,rim,.05,[X(.624),.73,.49],[X(.624),1.091,.49])
    rod(g,rim,.05,[X(.223),.77,.49],[X(.223),1.091,.49])
    rod(g,rim,.05,[X(.624),1.091,.49],[X(.223),1.091,.49])
  }
  for(const end of [-1,1]){
    const z=tireSpan*end
    torus(g,carbon,X(1.015),.382,z,.4,.039,pi/2,0,24)
    const axle=new T.Group(),wheel=rims(rim,tire,paint,low)
    axle.position.set(X(.933),.377,z)
    axle.rotation.y=s<0?pi:0
    axle.add(wheel);root.add(axle)
    wheels.push({axle,wheel,s,front:end<0})
  }
 }
 box(g,badge,0,id===1?.647:.52,nose+.09,.12,.025,.102,.012,.29,0,.04)
 if(id!==2){
  box(g,patrol?carbon:paint,0,id===1?1.324:1.227,.157,1.252,.053,.822,.024)
  if(!low)for(let i=0;i<3;i++)box(g,carbon,0,(id===1?1.16:1.117)-i*.065,.9+i*.151,1.22,.044,.062,.012)
 }else{
  const mat=surface(0xffffff,.54,.01,{vertexColors:true})
  const actor=place(g,sculpture(character,low),mat,-.366,1.1,.033)
  actor.scale.setScalar(.83);actor.userData.keep=true
  sphere(g,paint,-.366,.82,.076,.329,.296,.22)
  torus(g,tire,-.366,.888,-.233,.198,.028,0,.26)
 }
 box(g,carbon,0,.479,back-.033,1.897,.37,.163,.073)
 box(g,carbon,0,.23,back-.045,1.613,.163,.14,.05)
 box(g,paint,0,.69,back-.023,1.886,.085,.098,.035)
 if(id===0)box(g,tail,0,.584,back+.059,1.733,.043,.047,.015)
 for(const s of [-1,1]){
  if(id===1){
   for(const j of [.54,.785]){
    rod(g,tail,.102,[s*j,.56,back+.018],[s*j,.56,back+.083],20)
    rod(g,carbon,.056,[s*j,.56,back+.081],[s*j,.56,back+.089],20)
   }
  }else{
   box(g,tail,s*.633,.542,back+.063,.432,.049,.05,.016,0,0,s*(id===2?.21:.065))
   box(g,tail,s*.812,.511,back+.063,.08,.103,.05,.019)
  }
  const r=id===2?.412:.656
  rod(g,rim,.118,[s*r,.266,back-.14],[s*r,.266,back+.079],16)
  rod(g,tire,.084,[s*r,.266,back+.074],[s*r,.266,back+.086],16)
  const jet=place(root,new T.ConeGeometry(.093,.82,10),luminous(0x28b9ff,4),s*r,.266,back+.448,pi/2)
  jet.visible=false;jets.push(jet)
  if(id!==2&&!patrol)box(g,carbon,s*.59,.904,back-.29,.052,id?.383:.222,.172,.018,-.34)
 }
 if(id!==2&&!patrol){
  box(g,carbon,0,id?1.106:.997,back-.219,2.173,.073,.276,.034,-.18)
  for(const s of [-1,1])box(g,paint,s*1.069,id?1.106:.997,back-.219,.05,.183,.353,.02)
 }
 for(let i=-2;i<=2;i++)box(g,carbon,i*.156,.178,back,.041,.154,.281,.01)
 const sign=new T.MeshBasicMaterial({map:canvas(256,80,(ctx,w,h)=>{
  ctx.fillStyle='#fff5d3';ctx.fillRect(0,0,w,h);ctx.fillStyle='#162240';ctx.font='62px Display';ctx.textAlign='center'
  ctx.fillText(patrol?'PATROL':'TW  0'+(id+1),128,63)
 })})
 place(g,new T.PlaneGeometry(.465,.146),sign,0,.418,back+.059)
 let blues,reds
 if(patrol){
  reds=luminous(0xff183c);blues=luminous(0x157bff)
  box(g,carbon,0,1.372,.153,1.131,.082,.274,.016)
  for(const s of [-1,1]){
   box(g,s===-1?reds:blues,s*.309,1.465,.153,.482,.112,.237,.022)
   box(g,carbon,s*.998,.458,-.05,.056,.39,1.65,.025)
  }
 }
 const shadow=decalShadow(root)
 combine(g)
 return {root,shadow,body:g,update(m,t){
   const speed=Math.abs(m.v||0)
   for(const {wheel,axle,s,front}of wheels){
    wheel.rotation.x=-s*(m.travel||0)/.369
    if(front)axle.rotation.y=(s<0?pi:0)-(m.steer||0)*.31
   }
   g.rotation.z=-(m.steer||0)*Math.min(.05,speed*.0016)
   g.position.y=Math.sin(t*43)*Math.min(.012,speed*.00025)
   g.rotation.x=m.brake?-.028:m.boost>0?.031:0
   for(const jet of jets){jet.visible=m.boost>0;jet.scale.y=.79+.19*Math.sin(t*68)}
   tail.color.set(0xff2027).multiplyScalar(m.brake?6.8:1.65)
   if(patrol){
    const phase=Math.sin(t*19)>0
    reds.color.set(0xff0438).multiplyScalar(phase?8:.4)
    blues.color.set(0x097aff).multiplyScalar(phase?.4:8)
   }
 }}
}
