import * as T from 'three'
import { box, canvas, place, rod, sphere, surface } from './parts.js'
import { beam, bake, instances } from './street-mesh.js'
import { finishLine } from './street.js'

const pi = Math.PI
const navy = 0x262443, steel = 0x565271, ivory = 0xe9e5d9
const tangerine = 0xff521e, gold = 0xffb735, mint = 0x60e8fa
const luminous = (color, power = 1) => new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(power)})

// Swept wings and a tapered, upswept tail. One vertex-coloured mesh is
// shared by the departing flight and the two aircraft parked on the apron.
function aircraft() {
  const g = new T.Group()
  const shell = surface(ivory), paint = surface(tangerine), dark = surface(navy), alloy = surface(0x9cabbe)
  const sections = [[-16,-.21,.1],[-15.2,-.17,1],[-13.7,-.04,1.57],[-11,0,1.89],[7,0,1.89],[11,.28,1.53],[16,.88,.33]]
  for (let i=1;i<sections.length;i++) {
    const [z,y,r]=sections[i-1], [end,h,tip]=sections[i]
    rod(g,shell,r,[0,y,z],[0,h,end],16,tip)
  }
  sphere(g,dark,0,.63,-13.58,1.53,.44,1.32,12)
  for(const s of [-1,1]){
    for(let j=0;j<20;j++) box(g,dark,s*1.873,.336,-10.43+j*.89,.064,.469,.439)
    box(g,paint,s*1.856,-.284,-1.56,.093,.307,19.11)
    // Three sloping panels form the swept main wing, tip and tailplane.
    beamPanel(g,shell,[s*1,-.41,.17],[s*15.55,1.1,5.87],5.89,1.38,.42)
    beamPanel(g,paint,[s*15.55,1.1,5.87],[s*15.89,2.68,6.51],1.39,.54,.19)
    beamPanel(g,shell,[0,.86,12.7],[s*5.87,1.73,15.67],3.84,1.08,.27)
    rod(g,alloy,.17,[s*5.61,-.35,-.71],[s*5.61,-1.41,-.82],7)
    rod(g,paint,1.1,[s*5.61,-1.48,-3.2],[s*5.61,-1.48,1.47],14,.73)
    rod(g,alloy,1.13,[s*5.61,-1.48,-3.3],[s*5.61,-1.48,-2.93],14,1.08)
    rod(g,dark,.93,[s*5.61,-1.48,-3.32],[s*5.61,-1.48,-3.19],14)
    rod(g,dark,.65,[s*5.61,-1.48,1.45],[s*5.61,-1.48,1.99],12,.51)
  }
  beamPanel(g,paint,[0,1.18,11.19],[0,7.7,15.1],7.98,2.19,.41)
  beamPanel(g,shell,[0,4.41,13.21],[0,5.17,13.69],4.71,4.14,.49)
  return bake(g,surface(0xffffff,.47,.24,{vertexColors:true,side:T.DoubleSide}))
}

function beamPanel(group,mat,a,b,from,to,depth){
  const pos=[]
  const dx=b[0]-a[0], dy=b[1]-a[1], n=.5*depth/Math.hypot(dx,dy)
  for(const [point,len] of [[a,from],[b,to]]){
    for(const [side,tip] of [[-1,-1],[1,-1],[1,1],[-1,1]]) {
      pos.push(point[0]-side*dy*n,point[1]+side*dx*n,point[2]+tip*len*.5)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setIndex([0,1,2,0,2,3, 4,6,5,4,7,6, 0,4,5,0,5,1, 1,5,6,1,6,2, 2,6,7,2,7,3, 3,7,4,3,4,0])
  geo.computeVertexNormals()
  place(group,geo,mat)
}

function concourse(scene,width,solid,lit,board) {
  const glass=canvas(1024,128,(ctx,w,h)=>{
    const dusk=ctx.createLinearGradient(0,0,0,h)
    dusk.addColorStop(0,'#211e4b')
    dusk.addColorStop(.55,'#855377')
    dusk.addColorStop(.63,'#ee9775')
    dusk.addColorStop(.68,'#402f54')
    dusk.addColorStop(1,'#131b39')
    ctx.fillStyle=dusk;ctx.fillRect(0,0,w,h)
    for(let i=0;i<32;i++){
      const x=i*32
      ctx.fillStyle=i%5===0?'#170e3577':'#251a421c'
      ctx.fillRect(x,0,32,h)
      ctx.fillStyle='#181932'
      ctx.fillRect(x,0,4,h)
      ctx.fillRect(x+6,88,8,20+i%3*8)
      ctx.fillStyle='#ffdeb3'
      ctx.fillRect(x+6,19,21,3)
    }
    ctx.fillStyle='#261c3f'
    for(const y of [0,34,102,124])ctx.fillRect(0,y,w,4)
  })
  const panes=new T.MeshBasicMaterial({map:glass})
  for(const s of [-1,1]){
    const edge=(width+7)*s
    solid.push([edge+9*s,5.3,-18,18,10.6,105,navy],
      [edge+5*s,11,-18,26,.69,106,ivory],
      [edge,4.07,-18,4,.5,105,navy])
    lit.push([edge-8.1*s,10.7,-18,.28,.18,106,gold],[edge-2*s,3.95,-18,.21,.12,105,mint])
    place(scene,new T.PlaneGeometry(105,6.44),panes,edge-.04*s,7.43,-18,0,-s*pi/2)
    for(let i=-2;i<8;i++){
      const z=-i*10+3
      beam(solid,[edge-2*s,0,z],[edge-7.55*s,10.98,z],.38,steel,.46)
      beam(solid,[edge-2*s,0,z],[edge-.12*s,7,z],.39,ivory)
      lit.push([edge-2.17*s,1.54,z,.24,3.08,.26,0xff603e])
    }
    solid.push([edge+2*s,2.46,-112,2.6,4.92,2.9,navy])
    place(scene,new T.PlaneGeometry(9,2.27),board('APRON   09','#ffd68e','#232145'),edge+1*s,5.41,-111,0,-s*.42)
  }
  // The passenger bridge crosses the launch lanes. Its open underside
  // keeps the start lights and horizon separate even in a narrow viewport.
  const span=width*2+16
  solid.push([0,9.8,-32,span,4.68,5.8,navy],[0,12.21,-32,span+1,.44,6.74,ivory])
  place(scene,new T.PlaneGeometry(span,4.13),panes,0,9.93,-29.03)
  for(let i=0;i<4;i++)lit.push([0,7.42,-30-i*1.43,span,.096,.35,i%2?0xff9160:0xffdca9])
  lit.push([0,12.05,-28.54,span,.21,.22,gold])
  const gate=board('TERMINAL  09','#fff2c6','#181432')
  for(const s of [-1,1]) {
    const sign=place(scene,new T.PlaneGeometry(9.46,2.55),gate,s*(width-.45),9.91,-28.86)
    sign.castShadow=false
  }
}

function apron(scene,jet,width,solid,lit){
  for(const [s,d] of [[1,136],[-1,231]]){
    const parked=jet.clone()
    parked.rotation.y=s*1.19
    parked.position.set(s*(width+27),3.7,-d)
    scene.add(parked)
    for(const z of [-9,4]) {
      const x=s*(width+27)+Math.sin(s*1.19)*z
      solid.push([x,1.11,-d+Math.cos(1.19)*z,.59,2.22,.78,navy])
    }
  }
  // Control room, slanted sun screens, antenna and beacon.
  const x=width+19, z=-210, tower=new T.Group()
  const paint=surface(0xad92a1),metal=surface(steel)
  rod(tower,paint,5.7,[0,0,0],[0,24,0],16,3.24)
  rod(tower,metal,3.63,[0,23,0],[0,26,0],16,7.61)
  rod(tower,surface(0x41305d,.17,.65),6.46,[0,26,0],[0,30.8,0],16,7.73)
  rod(tower,metal,8.32,[0,30.8,0],[0,31.64,0],16,8.19)
  rod(tower,paint,4.81,[0,31.64,0],[0,33,0],16,4.46)
  rod(tower,metal,.24,[0,33,0],[0,40,0],6)
  sphere(tower,paint,-1.6,34,0,1.74,1.74,1.74,10)
  for(let i=0;i<16;i++){
    const p=(r,h,a=i*pi/8)=>[x+r*Math.sin(a),h,z+r*Math.cos(a)]
    beam(solid,p(6.48,26),p(7.79,30.8),.24,navy)
    for(const y of [26,31.39]){
      const r=y===26?7.61:8.32
      beam(lit,p(r+.06,y),p(r+.06,y,(i+1)*pi/8),.17,y===26?mint:gold,.21)
    }
  }
  lit.push([x,40, z,.59,.63,.59,tangerine])
  const towerMesh=bake(tower,surface(0xffffff,.48,.21,{vertexColors:true}))
  towerMesh.position.set(x,0,z)
  scene.add(towerMesh)
  for(const s of [-1,1]) for(let i=0;i<6;i++){
    const a=(width+18+30*(i%2))*s,d=88+41*i
    solid.push([a,7.41,-d,.24,14.82,.24,steel],[a,14.81,-d,4,.72,.74,steel])
    for(const k of [-1,0,1])lit.push([a+k*1.23,14.82,-d+.37,.94,.53,.2,0xffdab0])
  }
}

function homeStraight(width,solid,lit) {
  for(const s of [-1,1]){
    // Curved-roof hangars open onto the apron. Red doors face the course.
    for(let j=0;j<3;j++){
      const x=s*(width+25), z=-276-41*j+(s===1?-16:0)
      solid.push([x,4,z,34,8,35.7,steel],[x-17.08*s,4,z,.34,7.98,29,navy])
      for(let k=-3;k<4;k++){
        const a=k*.235
        solid.push([x,12+17.41*(Math.cos(a)-1),z+23.7*Math.sin(a),35,.69,5.76,navy,0,a*.775],
          [x-s*17.04,6.16,z+k*4,.32,1.27,3.87,steel])
        lit.push([x-s*17.61,11.94+17.41*(Math.cos(a)-1),z+23.7*Math.sin(a),.21,.19,5.86,gold,0,a*.775])
      }
      for(const k of [-1,1]){
        solid.push([x-17.36*s,4,z+k*12,.19,8,4.8,tangerine])
        lit.push([x-17.33*s,6.34,z+k*5,.22,.86,9.4,0xffbe74])
      }
    }
    const edge=s*(width+5)
    for(let i=0;i<4;i++){
      const z=-411-i*27
      solid.push([edge+s*4,2.78,z,11,5.41,25,steel],[edge+s*3,9,z,15,.39,26,ivory,0,0,.146*s])
      for(const f of [-1,1])beam(solid,[edge+s*3,0,z+f*11],[edge+s*7,9.59,z+f*11],.48,navy)
      for(let j=0;j<5;j++)lit.push([edge-s*1.56,j+.39,z,.34,.72,24.71,j%2?0xff6d2d:navy])
      lit.push([edge-s*4.45,7.93,z,.19,.25,26,mint])
    }
    // Intervals shorten as the driver approaches the timing beam.
    for(const d of [391,417,440,460,477,491,502,510,516]){
      const x=s*(width+.41)
      beam(solid,[x,0,-d],[x+s*1.2,7.6,-d],.49,navy)
      beam(lit,[x-s*.14,.51,-d+.24],[x+s*1.04,7.54,-d+.24],.29,d<490?gold:mint,.34)
      lit.push([x,7.53,-d,2.46,.19,.2,d<490?gold:mint])
    }
  }
}

export function terminal(scene,width,board){
  const jet=aircraft(), solid=[], lit=[]
  scene.add(jet)
  concourse(scene,width,solid,lit,board)
  apron(scene,jet,width,solid,lit)
  homeStraight(width,solid,lit)
  const beams = new T.Group(), white = luminous(0xfff3da), black = luminous(0x151327)
  for(const s of [-1,1]){
    const x=width*s
    solid.push([x,.41,-327,.32,.32,734,steel],[x,.16,-327,.12,.32,734,navy])
    lit.push([x-s*.54,.016,-327,.148,.022,734,ivory])
    for(let i=-3;i<60;i++){
      const z=-12*i
      solid.push([x,.58,z,.51,.15,.5,navy])
      lit.push([x,.72,z,.28,.18,.27,i<34?gold:mint])
      if(i%2===0&&i<43)lit.push([x-1.31*s,.017,z,1.02,.013,3.54,ivory])
      if(i>=6&&i<=33)lit.push([x+3.11*s,.08,z,.63,.134,.71,mint])
      if(i>=44)lit.push([x-1.6*s,.015,z,1.51,.015,4.01,tangerine])
    }
    for(let i=1;i<=4;i++){
      const d=100*i
      const mark=board(d+' M','#ffec9f','#191533')
      const sign=place(scene,new T.PlaneGeometry(4.74,1.39),mark,s*(width+1.94),2.83,-d,0,-s*.51)
      sign.castShadow=false
      solid.push([s*(width+1.94),1.22,-d-.03,.25,2.46,.24,navy])
    }
    const finish= -finishLine
    solid.push([x,4.5,finish,.92,9,.93,navy])
    lit.push([x,4.5,finish+.49,.49,9,.16,gold])
    // A corridor of beacons and runway arrows after the traps.
    for(let i=0;i<6;i++){
      const z=finish-14-i*21
      solid.push([x+1.5*s,5.6,z,.25,11.2,.25,steel])
      lit.push([x+1.5*s,11.1,z,2.53,.41,.57,gold])
    }
  }
  solid.push([0,8.1,-finishLine,2*width+1,3,.98,navy])
  lit.push([0,6.63,-finishLine+.49,2*width+1,.22,.12,gold])
  place(scene,new T.PlaneGeometry(10.94,2.63),board('FINISH'),0,8.17,-finishLine+.51)
  const tiles=2*Math.round(width), cell=width*2/tiles
  for(let j=0;j<tiles;j++)for(let i=0;i<3;i++){
    box(beams,(i+j)%2?white:black,(j+.5)*cell-width,.016,-finishLine+(i-1)*cell,cell,.02,cell)
  }
  // Keep the painted chequerboard out of the shadow pass.
  scene.add(bake(beams,new T.MeshBasicMaterial({vertexColors:true})))
  instances(scene,solid)
  // The passenger bridge crosses the road. Use an inexpensive caster
  // instead of putting the whole runway in the shadow map on every frame.
  const bridge=box(scene,new T.MeshBasicMaterial({colorWrite:false,depthWrite:false}),0,9.8,-32,2*width+16,4.68,5.8)
  bridge.receiveShadow=false
  instances(scene,lit,luminous(0xffffff,2.13))
  return (z,t,still)=>{
    jet.visible=!still && t<18 && z<251
    if(jet.visible){
      const u=t
      jet.position.set(-42+u*20,10.4+u*3.4,-98-u*10.6)
      jet.rotation.set(.164,-1.08,-.11-.038*u,'YXZ')
    }
    return 0
  }
}
