import * as T from 'three'
import { box, rod, place, combine, surface, canvas, sphere, torus } from './parts.js'
import { road,L } from './courses.js'
import { royalPose } from './royal-run.js'
const pi=Math.PI
const lit=color=>new T.MeshBasicMaterial({color})
function at(g,d){
 const {p,yaw,pitch}=road(d)
 g.position.copy(p);g.rotation.set(pitch,yaw,0,'YXZ')
 g.userData.anchor=d
 return g
}
// This set is installed only while a late story race or its scene is visible.
// All sharing stays inside the set, so it can be freed on return to the menu.
export function fortress(scene,index,objects){
 const root=new T.Group(),royal=index<20,cup=index===24
 const stone=surface(royal?0xc4ac92:0x2b325e,.74,.03)
 const slate=surface(royal?0x535076:0x101435,.66)
 const roof=surface(0x24779b,.44,.32)
 const gold=surface(0xffb632,.26,.72)
 const ochre=lit(0xffc043),aqua=lit(0x5bf5f5)
 const flag=surface(royal?0x9a1a45:0x5038af,.61)
 const bone=surface(0xffe0bc,.76),black=surface(0x17162d,.46,.32),hot=lit(0xff5324)
 const text=new T.MeshBasicMaterial({map:canvas(768,192,(c,w,h)=>{
    c.fillStyle=royal?'#75204b':'#142659';c.fillRect(0,0,w,h)
    c.fillStyle='#ffcc47';c.fillRect(0,0,w,7);c.fillRect(0,h-7,w,7)
    c.fillStyle='#fff4d6';c.textAlign='center';c.font='132px Display';c.fillText(royal?'CROWN KEEP':cup?'TROPHY ISLAND':'LEGENDS GP',w/2,147,700)
 })})
 const gates=[],hazards=[]
 function tower(g,x,z){
   const a=3.08,y=10.42
   rod(g,stone,a,[x,-2,z],[x,y,z],12,2.88)
   for(let i=0;i<6;i++){
    const h=i*1.93
    rod(g,bone,3.06-i*.026,[x,h,z],[x,h+.1,z],12)
   }
   for(let i=0;i<12;i++){
    const a=i*pi/6
    const offset=(r,h)=>[x+Math.sin(a)*r,h,z+Math.cos(a)*r]
    box(g,stone,...offset(2.79,10.97),.837,1.21,1,0,0,a)
    if(i%2===0){
     box(g,slate,...offset(2.962,6.28),.608,1.86,.23,0,0,a)
     box(g,ochre,...offset(3.083,6.28),.361,1.42,.093,0,0,a)
    }
   }
   rod(g,slate,3.23,[x,9.89,z],[x,10.24,z],12)
   rod(g,roof,3.14,[x,10.46,z],[x,16,z],12,.054)
   rod(g,gold,.095,[x,15.33,z],[x,18.18,z],8)
   sphere(g,gold,x,18.21,z,.224,.224,.224,8)
   box(g,flag,x+1.05,17.32,z,2.06,1.034,.082,0,0,0,.066)
   box(g,ochre,x+.87,17.32,z,.46,.46,.091,0,0,0,pi/4)
 }
 const arch=new T.Group()
 if(royal){
   for(const s of [-1,1]){
    tower(arch,s*10.32,0)
    box(arch,stone,s*7.94,4,0,1.41,9,5.48)
    box(arch,flag,s*6.08,7.52,2.83,1.41,5.42,.096)
    box(arch,ochre,s*6.08,6.36,2.92,.69,.69,.112,0,0,0,pi/4)
    box(arch,stone,s*5.82,6.962,0,4.64,2.17,5.2,0,0,0,s*-.76)
    for(let i=0;i<3;i++)box(arch,bone,s*(i*1.91+1.46),10.67,0,.937,1.14,1.23)
   }
   box(arch,stone,0,9,0,16,2.56,5.28)
   box(arch,slate,0,10.26,0,16.1,.381,5.43)
   box(arch,text,0,8.96,2.721,9.2,2.31,.062)
 }else{
   for(const s of [-1,1]){
    box(arch,slate,s*8.43,3.64,0,.963,9.71,1.4)
    box(arch,aqua,s*8.096,3.67,.76,.161,8.31,.093)
    box(arch,gold,s*7.15,6.93,0,.901,4.14,1.1,0,0,0,s*.72)
    for(let i=0;i<8;i++)box(arch,ochre,s*(2.63+i*.692),8.61,.756,.362,1.14,.21,0,0,0,-.28)
   }
   box(arch,slate,0,8.71,0,17.8,1.621,1.4)
   box(arch,text,0,8.67,.91,8.28,2.06,.121)
   if(cup){
    rod(arch,gold,.53,[0,9.64,0],[0,11.26,0],20)
    rod(arch,gold,.852,[0,10.94,0],[0,13.38,0],24,2.31)
    for(const s of [-1,1])torus(arch,gold,1.99*s,12.09,0,.936,.212)
    torus(arch,ochre,0,13.38,0,2.31,.105,0,pi/2)
   }
 }
 combine(arch)
 const anchors=royal?[.052,.24,.535,.774]:cup?[.035,.192,.32,.496,.665,.86,.962]:[.11,.62]
 for(const f of anchors){
   const g=at(arch.clone(),L*f)
   gates.push(g);root.add(g)
 }
 if(royal||cup){
 const hall=new T.Group(), flood=lit(0xfff7dd)
 for(let s of [-1,1]){
   if(royal){
    box(hall,stone,8.52*s,2.75,0,1.3,8.35,5.84)
    box(hall,bone,8.12*s,6.81,0,.832,.317,6)
    for(const z of [-2,0,2])box(hall,stone,8.44*s,7.44,z,1.441,1.076,.941)
    box(hall,slate,7.786*s,3.73,0,.21,2.67,1.02)
    box(hall,ochre,7.67*s,3.73,0,.108,2.28,.712)
    box(hall,flag,7.634*s,3.27,1.94,.093,3.73,1.17)
   }else{
    box(hall,slate,s*9.829,1.68,0,3.51,3.39,6.06)
    box(hall,aqua,s*8.04,2.8,0,.12,.22,6)
    for(let j=0;j<5;j++)box(hall,j%2?ochre:flag,s*8.01,1.51,j*1.16-2.32,.21,1.74,.546,.355)
    rod(hall,slate,.132,[s*9,1,0],[s*9,10,0],6)
    box(hall,slate,s*9,10.3,0,.3,1.376,4.59)
    for(let i=-2;i<3;i++)box(hall,flood,s*8.78,10.382,i*.866,.23,.85,.702)
   }
 }
 combine(hall)
 for(const loc of anchors.slice(0,royal?3:5)){
  for(let i=-4;i<=4;i++){
   if(!i)continue
   const g=at(hall.clone(),loc*L+i*5.65)
   gates.push(g);root.add(g)
  }
 }
 }
 for(const h of objects){
   const g=at(new T.Group(),h.d),obj=new T.Group()
   if(h.type==='a'){
    for(const s of [-1,1]){
     box(g,slate,7.63*s,3.47,0,.588,8.28,.725)
     box(g,hot,7.63*s,4.81,.415,.43,3.068,.11)
    }
    box(g,black,0,7.562,0,16.27,.579,.73)
    rod(g,gold,.531,[0,7.31,-.616],[0,7.31,.616],16)
    obj.position.y=7.31
    box(obj,black,0,-3.29,0,.312,6.58,.281)
    const blade=new T.Shape()
    blade.moveTo(-1.68,-5.61);blade.quadraticCurveTo(0,-6.48,1.68,-5.61)
    blade.lineTo(1.41,-6.93);blade.quadraticCurveTo(0,-7.83,-1.41,-6.93);blade.closePath()
    const geometry=new T.ExtrudeGeometry(blade,{depth:.3,bevelThickness:.08,bevelSize:.06,bevelSegments:1,curveSegments:6})
    place(obj,geometry,surface(0xcedaff,.23,.65),0,0,-.175)
    box(obj,hot,0,-6.72,.293,2.74,.25,.141)
    rod(obj,gold,.436,[0,-6.42,-.292],[0,-6.42,.311],12)
   }else if(h.type==='b'){
    place(obj,new T.DodecahedronGeometry(1.23,1),slate)
    for(const z of [-.54,.54])torus(obj,gold,0,0,z,1.068,.105)
    for(let i=0;i<6;i++){
     const a=i*pi/3
     box(obj,hot,Math.cos(a)*.47,Math.sin(a)*.47,1.108,.441,.193,.119,0,0,0,a)
    }
   }else{
    obj.position.z=5.72
    box(obj,slate,0,-.073,-2.88,5.9,.181,5.76)
    for(let i=0;i<11;i++)box(obj,i%2?stone:bone,0,.027,-i*.51-.27,5.622,.074,.481)
    for(const s of [-1,1]){
     box(obj,ochre,s*2.832,.063,-2.89,.151,.123,5.78)
     for(const z of [2.3,4.21])box(obj,aqua,s*.831,.09,-z,1.95,.066,.291,0,-s*.49)
    }
   }
   if(h.type!=='d')for(const s of [-1,1]){
    for(let j=0;j<3;j++)box(g,ochre,s*4.664,.058,5.34+j*2.41,2.76,.053,.41,0,s*.43)
   }
   combine(g);g.add(obj);hazards.push({g,obj,h});root.add(g)
 }
 scene.add(root)
 return {
  update(d,t){
   const near=x=>Math.abs(((x-d+1.5*L)%L+L)%L-.5*L)<181
   for(const g of gates)g.visible=near(g.userData.anchor)
   for(const {g,obj,h}of hazards){
    g.visible=near(h.d)
    if(!g.visible)continue
    const p=royalPose(h,t)
    if(h.type==='a')obj.rotation.z=p.angle
    else if(h.type==='d')obj.rotation.x=p.angle
    else{obj.position.set(p.x,p.y,0);obj.rotation.z=p.angle}
   }
  },
  dispose(){
    scene.remove(root)
    const used=new Set()
    function free(o){if(o&&!used.has(o)){used.add(o);o.dispose()}}
    root.traverse(o=>{free(o.geometry);free(o.material?.map);free(o.material)})
  }
 }
}
