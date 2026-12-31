import * as T from 'three'
import { surface, box, rod, place, canvas } from './parts.js'
import { traffic } from './street.js'
import { coachwork } from './supercars.js'
import { bake } from './street-mesh.js'

// Widths and wheelbases follow the two collision envelopes used by highway().
// Paint is instance colour, so five liveries never mean five sets of draws.
const palette=[0xffb51f,0xe0373e,0xddeff5,0x1269c9,0x9255dc]
const paint=()=>surface(0xffffff,.28,.37)
const shade=color=>new T.MeshBasicMaterial({color})
function kit(truck,far) {
 const color=new T.Group(),trim=new T.Group(),lit=new T.Group()
 const ink=shade(0x101825),glass=shade(0x19344d),chrome=shade(0xb1c4d1)
 const ivory=shade(0xf5fbff),white=shade(0xeffdff),red=shade(0xff1006),amber=shade(0xff890f)
 const rubber=shade(0x080d19)
 // These are vertex colours. Only lenses use radiance above paper white.
 white.color.multiplyScalar(3)
 red.color.multiplyScalar(2.4)
 if(truck){
   coachwork(color,ivory,[[-4.43,.92,1.21,1.38,.28],[-4.19,1.105,1.48,1.52,.24],[-2.39,1.11,1.43,1.49,.27],[-2.16,.95,1.12,1.27,.33]])
   coachwork(trim,glass,[[-4.31,1.06,1.51,1.54,1.29],[-3.95,1.055,2.09,2.32,1.32],[-2.28,1.07,2.13,2.32,1.31]],true)
   coachwork(color,ivory,[[-4.03,1.03,2.31,2.42,2.22],[-3.58,1.08,2.52,2.69,2.22],[-2.26,1.09,2.67,2.78,2.21]])
   box(trim,ivory,0,1.96,1.22,2.31,2.72,6.42)
   box(trim,ink,0,.42,.51,2.18,.37,7.63)
   box(color,ivory,0,1.91,1.22,2.33,.69,6.448)
   box(trim,ink,0,1.93,4.459,.048,2.7,.05)
   box(trim,chrome,0,.54,4.458,2.25,.21,.099)
   box(trim,ink,0,.99,-4.456,1.25,.69,.05)
   if(!far){
     for(let j=0;j<4;j++)box(trim,chrome,0,.75+j*.15,-4.494,1.15,.043,.042)
     for(let j=-1;j<2;j++)box(lit,amber,j*.57,2.47,-3.99,.12,.065,.058)
     for(const s of [-1,1]){
       const x=s*1.17
       box(trim,chrome,x*.97,1.94,4.46,.089,2.74,.055)
       box(trim,chrome,x*.53,1.94,4.479,.053,2.55,.054)
       box(trim,ink,x*.47,1.33,4.508,.226,.07,.06)
       for(let k=0;k<3;k++)box(trim,chrome,x*.88,1+k*.9,4.487,.16,.09,.043)
       for(let k=0;k<6;k++)box(trim,chrome,x,2,-1.77+k*1.17,.027,2.54,.041)
       for(let k=0;k<3;k++)box(trim,ivory,x*1.009,1.91,1.01+k*.42,.02,.45,.23,0,-.32)
       box(trim,ink,x,1.77,-3.91,.18,.38,.18)
       box(trim,chrome,x*.86,.42,-3.06,.32,.14,1.51)
       rod(trim,ivory,.053,[x*.88,1.37,-4.31],[x*.85,2.29,-3.93],6)
       box(lit,red,.9*s,3.21,4.46,.225,.067,.038)
     }
   }
 }else{
   coachwork(color,ivory,[[-2.054,.79,.52,.62,.22],[-1.93,.921,.64,.75,.186],[-1.28,.956,.787,.849,.19],[-.75,.918,.783,.834,.19],[.82,.917,.833,.897,.19],[1.42,.953,.855,.927,.195],[1.93,.946,.827,.903,.2],[2.064,.854,.682,.825,.246]])
   coachwork(trim,glass,[[-1.01,.805,.776,.822,.739],[-.39,.798,1.114,1.335,.736],[.514,.822,1.188,1.364,.783],[1.54,.798,.828,.97,.786]],true)
   coachwork(color,ivory,[[-.474,.641,1.289,1.328,1.25],[-.17,.717,1.348,1.401,1.28],[.54,.736,1.354,1.398,1.29],[.789,.668,1.242,1.267,1.175]])
   box(trim,ink,0,.298,2,.16+1.46,.186,.16)
   box(trim,ink,0,.35,-2.03,1.46,.212,.096)
   box(trim,ink,0,.676,2.066,1.63,.155,.036)
   if(!far){
     box(trim,ink,0,.491,2.074,.64,.191,.044)
     box(trim,chrome,0,.512,-2.082,.39,.099,.031)
     box(trim,ivory,0,.489,2.099,.465,.126,.015)
     for(const s of [-1,1]){
       rod(trim,ink,.04,[s*.796,.84,.06],[s*.692,1.34,.073],6)
       rod(color,ivory,.034,[s*.79,.804,-1],[s*.633,1.305,-.402],6)
       rod(color,ivory,.082,[s*.8,.87,1.44],[s*.631,1.32,.591],6)
       box(color,ivory,s*.988,.934,-.621,.194,.105,.163)
       box(trim,glass,s*.99,.934,-.524,.157,.081,.041)
       box(trim,ink,s*.93,.257,.019,.076,.099,1.81)
       box(trim,chrome,s*.929,.692,.264,.024,.033,.184)
       box(lit,red,s*.82,.691,2.046,.11,.139,.117)
       box(lit,amber,s*.827,.606,-2.01,.08,.092,.117)
       rod(trim,chrome,.062,[s*.624,.255,1.94],[s*.624,.255,2.107],8)
     }
   }
 }
 for(const s of [-1,1]){
   const x=truck?1.051:.867
   for(const z of truck?[-3.18,2.19,3.42]:[-1.295,1.292]){
     const r=truck?.429:.333
     rod(trim,rubber,r,[s*(x-.175),r,z],[s*(x+.129),r,z],far?7:12)
     if(!far){
       rod(trim,chrome,r*.686,[s*(x+.13),r,z],[s*(x+.14),r,z],10)
       rod(trim,ink,r*.51,[s*(x+.14),r,z],[s*(x+.146),r,z],9)
       rod(trim,chrome,r*.211,[s*(x+.146),r,z],[s*(x+.15),r,z],8)
     }
   }
   box(lit,red,s*(truck?.78:.57),truck?.53:.686,truck?4.522:2.091,truck?.49:.512,.113,.038)
   box(lit,white,s*(truck?.852:.61),truck?.793:.61,truck?-4.425:-2.039,truck?.355:.509,.114,.117,0,s*.206)
 }
 return [bake(color,paint(),false),bake(trim,surface(0xffffff,.39,.28,{vertexColors:true})),bake(lit,new T.MeshBasicMaterial({vertexColors:true}))]
}
export function trafficModels(scene){
 const batch=(obj,cast=false)=>{
   const mesh=new T.InstancedMesh(obj.geometry,obj.material,28)
   mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
   mesh.count=0
   mesh.frustumCulled=false
   mesh.castShadow=cast
   mesh.receiveShadow=!!obj.material.isMeshStandardMaterial
   scene.add(mesh)
   return mesh
 }
 const sets=Array.from({length:4},(_,i)=>kit(!!(i%2),i>=2).map((m,n)=>batch(m,i<2&&n===0)))
 const decals=batch(new T.Mesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),new T.MeshBasicMaterial({
    transparent:true,depthWrite:false,map:canvas(64,128,(ctx,w,h)=>{
      const grad=ctx.createRadialGradient(0,0,.15,0,0,1)
      grad.addColorStop(0,'#040518f0');grad.addColorStop(.65,'#08052095');grad.addColorStop(1,'#05061700')
      ctx.translate(w/2,h/2);ctx.scale(w/2,h/2);ctx.fillStyle=grad;ctx.fillRect(-1,-1,2,2)
    })
 })))
 const at=new T.Object3D(),colors=palette.map(c=>new T.Color(c))
 return (h,z)=>{
   decals.count=0
   for(const kit of sets)for(const mesh of kit)mesh.count=0
   traffic(h,z,(_,x,dist,v,truck,skin)=>{
     if(dist<z-9)return
     at.position.set(x,0,-dist)
     at.rotation.y=v<0?Math.PI:v===0?.13:0
     at.scale.setScalar(1)
     at.updateMatrix()
     const kit=sets[Number(truck)+(dist-z>42?2:0)]
     kit[0].setColorAt(kit[0].count,colors[skin])
     for(const mesh of kit)mesh.setMatrixAt(mesh.count++,at.matrix)
     at.position.y=.026
     at.scale.set(truck?4.04:3.33,1,truck?12.4:6.35)
     at.updateMatrix()
     decals.setMatrixAt(decals.count++,at.matrix)
   })
   decals.instanceMatrix.needsUpdate=true
   for(const kit of sets){
     kit[0].instanceColor && (kit[0].instanceColor.needsUpdate=true)
     for(const mesh of kit)if(mesh.count)mesh.instanceMatrix.needsUpdate=true
   }
 }
}
