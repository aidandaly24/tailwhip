import * as T from 'three'
import {canvas,place,surface,box,rod} from './parts.js'

// Recycle two full sections beyond the fog. No roadside object ever jumps
// while the camera can see it, even during a long personal-best run.
export const sectionLength=432
const pi=Math.PI
const seed=i=>{const n=Math.sin(i*73.179+716)*7327.88;return n-Math.floor(n)}
function geometry(points,triangles,tints){
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(points,3))
 g.setIndex(triangles)
 if(tints)g.setAttribute('color',new T.Float32BufferAttribute(tints,3))
 g.computeVertexNormals()
 return g
}
function scatter(parent,geo,mat,list){
 const batch=new T.InstancedMesh(geo,mat,list.length),p=new T.Object3D()
 for(const [i,[x,y,z,w,h,d,a=0,tint=0xffffff]] of list.entries()){
   p.position.set(x,y,z)
   p.rotation.set(0,a,0);p.scale.set(w,h,d)
   p.updateMatrix();batch.setMatrixAt(i,p.matrix)
   batch.setColorAt(i,new T.Color(tint))
 }
 parent.add(batch)
}
function palms(root,grove){
 const vertices=[],colors=[],ids=[]
 // Fold each frond over a raised spine, then sweep the tip downward.
 for(let i=0;i<11;i++){
  const a=i*2.4,s=Math.sin(a),c=Math.cos(a),len=i<7?3.7:2.6
  const ink=new T.Color(i%3===0?0x1a9760:i%3===1?0x3baf59:0x10785b)
  for(let j=0;j<=7;j++){
    const t=j/7,r=t*len,y=8+(i<7?2.2:4.15)*t-3.45*t*t
    const w=Math.sin(pi*t)**.72*(i<7?.61:.46)
    const at=vertices.length/3
    for(const k of [-1,0,1]){
     vertices.push(1.19+s*r+c*k*w,y-(k?w*.41:0),c*r-s*k*w)
     const f=(.68+t*.52)*(k===1?.78:1)
     colors.push(ink.r*f,ink.g*f,ink.b*f)
    }
    if(j)for(let k=0;k<2;k++)ids.push(at+k-3,at+k,at+k+1,at+k-3,at+k+1,at+k-2)
  }
 }
 scatter(root,geometry(vertices,ids,colors),surface(0xffffff,.77,0,{side:T.DoubleSide,vertexColors:true}),grove)
 const trunk=new T.CylinderGeometry(.137,.262,8,7,10)
 const p=trunk.attributes.position
 for(let i=0;i<p.count;i++){
  const y=p.getY(i)+4
  p.setXYZ(i,p.getX(i)+1.19*Math.sin(y*pi/16),y,p.getZ(i))
 }
 trunk.computeVertexNormals()
 scatter(root,trunk,surface(0x825239,.9,0),grove)
}
function coastBluff(parent,edge){
 // One continuous height field with a sandstone cut, a ledge and a turf cap.
 const v=[],colors=[],ids=[]
 const cut=[[0,-.04,0xdca675],[1.5,.31,0xe4bf80],[3.8,1.1,0x91a852],[5.3,1.6,0x386f54],[6.5,2.5,0x9c6253],[9,7,0xc28970],[11,8.4,0xdda378],[14,9,0x688b43],[19,9.7,0x51a258],[34,13.2,0x1c6353],[67,8.9,0x167261],[123,2,0x106a64]]
 const n=cut.length
 for(let i=0;i<=144;i++){
   const t=i*pi/72, j=i%144
   const h=1+.36*Math.sin(5*t)+.28*Math.sin(2*t+.6)+.087*Math.sin(11*t+.71)+.085*seed(j)
   for(const [k,[x,y,color]]of cut.entries()){
    const a=i*n+k,noise=seed(j*.53+k)
    const xx=x>5?x+noise*.75+Math.sin(t*4)*2.15:x
    v.push(edge+xx,y<=0?y:y*h*(.93+.14*noise),-3*i)
    const ink=new T.Color(color).multiplyScalar(.78+noise*.32)
    colors.push(ink.r,ink.g,ink.b)
    if(i&&k)ids.push(a-n-1,a-n,a,a-n-1,a,a-1)
   }
 }
 place(parent,geometry(v,ids,colors),surface(0xffffff,.87,0,{vertexColors:true,side:T.DoubleSide}))
}
function bay(parent,edge,grove){
 const map=canvas(512,512,(c,w,h)=>{
   const g=c.createLinearGradient(0,0,w,0)
   g.addColorStop(0,'#146699');g.addColorStop(.68,'#078fae');g.addColorStop(1,'#39d7bf')
   c.fillStyle=g;c.fillRect(0,0,w,h)
   for(let i=0;i<2200;i++){
     c.fillStyle=i%5?'#fcffff2a':'#063a6341'
     c.fillRect(seed(i)*w,seed(i+61)*h,1.1+seed(i+2)*16,.4+seed(i+4)*1.4)
   }
 })
 map.wrapT=T.RepeatWrapping;map.repeat.y=5
 const sea=new T.MeshBasicMaterial({map})
 place(parent,new T.PlaneGeometry(370,sectionLength),sea,-edge-185,-.73,-sectionLength/2,-pi/2)
 const rock=new T.DodecahedronGeometry(1,1),p=rock.attributes.position
 for(let i=0;i<p.count;i++){
   const x=p.getX(i), y=p.getY(i),z=p.getZ(i),f=1+.12*Math.sin(6*x+4*z)+.08*Math.sin(y*8-2.3*z)
   p.setXYZ(i,x*f,y*f,z*f)
 }
 rock.computeVertexNormals()
 const islands=[]
 for(let i=0;i<7;i++){
   const x=-edge-47-87*seed(i),z=-32-i*61,w=15+7*seed(41+i),h=5+seed(i+92)*10
   islands.push([x,-1.31,z,w*1.31,3.1,17,0,0xf0c983],[x,-.28,z,w*1.02,h*.64,12,0,0x167d6c],
   [x-3,.11,z-2,w*.62,h,8.7,0,0x267258],[x-3,h*.6,z-2,w*.52,h*.48,7,0,0x36945b])
   for(let j=0;j<3;j++)grove.push([x+w*.75,1.5,z-3+j*2.8,.77,.63+seed(i+18*j)*.43,.8,j*2])
 }
 scatter(parent,rock,surface(0xffffff,.82,.02),islands)
 const sail=new T.Group(),linen=surface(0xfff2d0,.76,0,{side:T.DoubleSide})
 const colors=[surface(0xf36738),surface(0x0573bc),surface(0xffc32a)]
 for(let i=0;i<5;i++){
  const x=-edge-24-seed(8+i)*15,z=-42-i*83
  const mat=colors[i%3],dir=i%2?-1:1
  rod(sail,linen,.057,[x,-.36,z],[x,7,z])
  place(sail,geometry([.15,.55,0,.13,6.84,0,3.08,1.06,.78],[0,1,2]),linen,x,0,z,0,.61*dir)
  place(sail,geometry([-.14,.51,0,-.19,5.78,0,-2.51,.78,.216],[0,2,1]),mat,x,0,z,0,.61*dir).material.side=T.DoubleSide
  box(sail,mat,x,-.24,z,6.91,.9,1.8,.43,0,.61*dir)
 }
 parent.add(sail)
}
export function coastDetails(parent,edge){
 const grove=[]
 for(let i=0;i<36;i++){
  const h=.74+.46*seed(i+9),z=-i*12-4
  if(i%3!==2)grove.push([edge+3+seed(i+19)*1.4,.24,z,1,h,1,2.2+seed(i)*2])
  if(i%3===0)grove.push([-edge-2.79,.12,z-3,.89,h*.94,.88,seed(23+i)*1.5])
 }
 bay(parent,edge,grove)
 coastBluff(parent,edge)
 palms(parent,grove)
 const hedge=[],rock=[]
 for(let i=0;i<230;i++){
   const z=-i/230*sectionLength,x=edge+2.8+seed(i+7)*4.1
   const y=.61+seed(i)*.57
   hedge.push([x,y,z,1.55,y*1.1,1.92,seed(i)*4,i%2?0x34975b:0x257051])
   if(i%3===0)rock.push([edge+1.67,.26,z,.76,.56,1,seed(i)*pi,0xcc976b])
 }
 scatter(parent,new T.IcosahedronGeometry(1,1),surface(0xffffff,.7,0),hedge.concat(rock))
}
