import {L,gates,ramps,pads,hazards} from './courses.js'
import {strike} from './items.js'
const layouts=[
 'b','bbb','aaa','ddd','badba',
 'bb','ada','bbab','dad','abdba',
]
export function setPieces(index){
 if(index<15||index>24)return []
 const avoided=[...gates,...ramps,...pads,...hazards].map(g=>g.d)
 const sequence=layouts[index-15]
 return [...sequence].map((type,i)=>{
  let d=L*(.16+.71*(i+.3)/sequence.length)
  for(let j=0;j<20&&avoided.some(x=>Math.abs(x-d)<23);j++)d+=3.2
  return {type,d,phase:i*2.17+index*.59,speed:1+(index-15)*.029,final:index===24}
 })
}
export function royalPose(h,t){
 const a=t*h.speed+h.phase
 if(h.type==='a'){
  const angle=.83*Math.sin(a*1.55)
  return {x:6.45*Math.sin(angle),y:7.31-6.45*Math.cos(angle),angle}
 }
 if(h.type==='b')return {x:5.47*Math.sin(a*1.6),y:1.16,angle:-4.48*Math.sin(a*1.6)}
 const lift=Math.min(1,Math.max(0,.38+Math.sin(a*1.41)))
 return {x:0,y:.12+lift*.99,angle:lift*.19}
}
export function royalContact(objects,c,d0,t,notice){
 if(c.done||!objects||c.d<=d0||c.d-d0>2||c.air>.95)return
 for(const event of objects){
   if(((event.d-d0)%L+L)%L>=c.d-d0)continue
   const {x,y}=royalPose(event,t)
   if(event.type==='d'&&Math.abs(c.x)<2.95){
     c.air=y;c.rise=5.9+1.65*y;c.boost=Math.max(c.boost,.68)
     c.hopPush=c.hopDir=c.hop=c.hopTime=c.trick=c.flight=0
     notice?.('Drawbridge jump!')
   }else if(event.type!=='d'&&y<2.36&&Math.abs(c.x-x)<(event.type==='a'?1.74:1.96)&&!c.shield&&!c.giant&&!c.comet){
     if(strike(c,8))notice?.(event.type==='a'?'Watch the axe!':'Rolling stone!')
   }
 }
}
