import * as T from 'three'
import { launchPulse } from './street-camera.js'

const { smoothstep, clamp } = T.MathUtils
const tail = [2.338,2.265,2.105]

// A single dynamic batch for light trails, crosswind and contact sparks.
// The vertices are in world space so they respect depth, the road mirror,
// and the actual direction of a slide. There is no second blur pass.
export function streetEffects(scene, fast) {
  const capacity=fast?50:82
  const meshData=new T.BufferGeometry()
  const xyz=new T.BufferAttribute(new Float32Array(capacity*12),3).setUsage(T.DynamicDrawUsage)
  const rgba=new T.BufferAttribute(new Float32Array(capacity*16),4).setUsage(T.DynamicDrawUsage)
  const indices=[]
  for(let i=0;i<capacity;i++){
    const n=4*i
    indices.push(n,n+1,n+2,n+1,n+3,n+2)
  }
  meshData.setIndex(indices)
  meshData.setAttribute('position',xyz)
  meshData.setAttribute('color',rgba)
  const mesh=new T.Mesh(meshData,new T.MeshBasicMaterial({
    vertexColors:true,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    side:T.DoubleSide,fog:false,forceSinglePass:true
  }))
  mesh.frustumCulled=false
  mesh.visible=false
  mesh.renderOrder=3
  scene.add(mesh)

  let cursor=0, lastHits=0, lastSpent=0, lastHit=0, burst=-1, major=false
  const a=new T.Vector3(), b=new T.Vector3(), side=new T.Vector3(), origin=new T.Vector3()
  const forward=new T.Vector3(), right=new T.Vector3(), up=new T.Vector3(), impulse=new T.Vector3()
  const hot = new T.Color(2.95,.69,.088), ember = new T.Color(2.8,.041,.012)
  const ice = new T.Color(.14,1.43,3.5), wind = new T.Color(.81,.91,1.12)
  const sparks=Array.from({length:fast?20:34},(_,i)=>{
    const u=i*2.39996, power=5+(i*13)%11
    return new T.Vector3(Math.cos(u)*power,3+((i*7)%22)*.41,Math.sin(u)*power)
  })

  function ribbon(start,end,lateral,thickness,taper,tint,alpha){
    if(alpha<=.001||cursor>=capacity)return
    const n=4*cursor++
    for(let j=0;j<4;j++){
      const point=j<2?start:end
      const w=(j<2?thickness:thickness*taper)*(j%2?1:-1)
      xyz.setXYZ(n+j,point.x+w*lateral.x,point.y+w*lateral.y,point.z+w*lateral.z)
      rgba.setXYZW(n+j,tint.r,tint.g,tint.b,j<2?alpha:0)
    }
  }

  // The effect clock follows the race, including rewinds between heats.
  return function update(m,t,camera,cut,motion,blur,drag,town) {
    const speed=Math.max(0,m.v)
    const hit=m.hit>lastHit+.072 || m.hits>lastHits || m.spent!==lastSpent
    const angle=town?(m.slip||0):0
    const sin=Math.sin(m.yaw+angle),cos=Math.cos(m.yaw+angle)
    forward.set(sin,0,-cos)
    right.set(cos,0,sin)
    up.set(0,1,0)
    origin.set(m.x,0,-m.z)
    if(cut||!motion||t<burst)burst=-1
    else if(hit){
      burst=t
      major=m.hits>lastHits||m.spent!==lastSpent
      impulse.copy(origin).addScaledVector(forward,major?1.94:1.22)
      impulse.y=.49
    }
    lastHit=m.hit;lastHits=m.hits;lastSpent=m.spent
    cursor=0
    if(motion&&!m.ended&&!m.finish){
      const surge=drag?launchPulse(m,t):0
      const slip=smoothstep(Math.abs(angle),.04,.46)*smoothstep(speed,9,22)
      // Short wheel plumes follow the velocity vector rather than the
      // direction the bonnet points. Share the existing particle budget.
      if(slip>0){
        const rear=m.model===2?1.23:1.39
        const steps=fast?3:6
        for(let s=-1;s<=1;s+=2)for(let i=0;i<steps;i++){
          const u=(t*2.97+i/steps+(s+1)*.15)%1
          const length=.54+u*2.85
          a.copy(origin).addScaledVector(right,.94*s+angle*length).addScaledVector(forward,-rear-length)
          a.y=.07+u*u*.44
          b.copy(a).addScaledVector(forward,-.65-u).addScaledVector(right,angle*.85)
          b.y+=.1+.19*u
          ribbon(a,b,up,.065+.27*u,1.54,wind,slip*(1-u)*.17)
          ribbon(a,b,right,.1+.28*u,1.75,wind,slip*(1-u)*.095)
        }
      }
      const pace=smoothstep(speed,town?28:39,town?58:91)
      const boost=smoothstep(m.boost,0,.31)
      const glow=clamp(.42*pace+.53*boost+.57*surge+.3*slip,0,1)
      if(blur&&glow>0){
        for(let s=-1;s<=1;s+=2) {
          a.copy(origin).addScaledVector(right,.723*s).addScaledVector(forward,-tail[m.model])
          a.y=.542
          b.copy(a).addScaledVector(forward,-(.52+2.37*glow))
          b.addScaledVector(right,angle*(.52+2.37*glow))
          b.y+=.043
          ribbon(a,b,up,.042,1.81,ember,.63*glow)
          ribbon(a,b,up,.11,1.57,ember,.148*glow)
          if(boost||surge){
            a.copy(origin).addScaledVector(right,(m.model===2?.412:.656)*s).addScaledVector(forward,-tail[m.model])
            a.y=.26
            b.copy(a).addScaledVector(forward,-(.81+2.6*boost+1.91*surge))
            ribbon(a,b,up,.096,1.52,ice,.71*Math.max(boost,surge))
          }
        }

        // Perspective streaks pass the lens at the margins. Keep the middle
        // half of the frame clear for traffic, the next gate and shift cues.
        const f=Math.tan(camera.fov*Math.PI/360)
        const intensity=.52*pace+.42*boost+.39*surge
        const count=fast?10:20
        up.set(0,1,0).applyQuaternion(camera.quaternion)
        right.set(1,0,0).applyQuaternion(camera.quaternion)
        forward.set(0,0,-1).applyQuaternion(camera.quaternion)
        for(let j=0;j<count;j++){
          const u=(j*.61803399+m.travel*.036)%1
          const x=(j%2?-1:1)*f*camera.aspect*(3.31+(j*11%17)*.103)
          const y=(((j*7)%19)/19-.55)*f*6.2
          a.copy(camera.position).addScaledVector(right,x).addScaledVector(up,y).addScaledVector(forward,2.94+u*3.43)
          b.copy(a).addScaledVector(forward,.96+intensity)
          const alpha=.19*intensity*Math.sin(u*Math.PI)
          ribbon(a,b,up,.0058,.24,wind,alpha)
        }
      }
    }
    if(burst>=0 && t-burst<.56){
      const elapsed=t-burst
      side.set(0,1,0).applyQuaternion(camera.quaternion)
      for(let i=0;i<sparks.length;i++){
        const dt=elapsed-.007*(i%7)
        if(dt<0)continue
        const v=sparks[i]
        const age=dt/(.28+.053*(i%5))
        if(age>=1)continue
        a.copy(impulse).addScaledVector(v,dt)
        a.y=Math.max(.05,a.y-14*dt*dt)
        b.copy(a).addScaledVector(v,-.046)
        b.y=Math.max(.04,b.y+1.21*dt)
        ribbon(a,b,side,major?.054:.036,.04,i%3?hot:wind,.98*(1-age))
      }
    }
    mesh.visible=cursor>0
    if(mesh.visible){
      meshData.setDrawRange(0,cursor*6)
      xyz.needsUpdate=rgba.needsUpdate=true
    }
  }
}
