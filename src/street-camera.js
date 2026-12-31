import * as T from 'three'
import { cross, district } from './street.js'

const { clamp, smoothstep } = T.MathUtils

// Both ends of a diagonal sight line can be out on separate streets while
// the middle hits the corner shop. Keep the lens inside the same corridor
// until it clears that block. The outside of the grid is open water.
export function clearCorner(anchor, eye) {
  const x0 = cross(anchor.x), z0 = cross(anchor.z)
  const r = 15.1, edge = district * 2 + r
  if (Math.abs(anchor.x)>edge || Math.abs(anchor.z)>edge) return 0
  const x = Math.abs(anchor.x - x0), z = Math.abs(anchor.z - z0)
  const u = Math.abs(eye.x - x0), v = Math.abs(eye.z - z0)
  if (Math.max(x,u)<=r || Math.max(z,v)<=r) return 0
  // Stop the sight line at the tangent to the inner corner. Sampling a
  // midpoint misses cameras that have already swung into the next street.
  let push = 0
  if (x<=r && (z>r || u<=v)) {
    const t = v<r ? (z-r)/(z-v) : 1
    const sign = Math.sign(eye.x-x0)
    const allowed = (r - (anchor.x-x0)*sign*(1-t)) / t
    push = Math.max(0,u-allowed)
    eye.x -= sign*push
  } else {
    const t = u<r ? (x-r)/(x-u) : 1
    const sign = Math.sign(eye.z-z0)
    const allowed = (r - (anchor.z-z0)*sign*(1-t)) / t
    push = Math.max(0,v-allowed)
    eye.z -= sign*push
  }
  return push
}

export function launchPulse(m,clock){
  const age = m.msg === 4 ? .54 - m.hold : m.launch === 1 ? clock : 1
  if (age < 0 || age >= .29) return 0
  return Math.sin(age * Math.PI / .29) * (1 - age / .29)
}

export function chaseCamera(camera, drag, town) {
  const offset = new T.Vector3(), desired = new T.Vector3(), aim = new T.Vector3()
  const forward = new T.Vector3()
  let bank = 0, lift = 0
  return function follow(anchor, m, h, t, dt, cut, motion) {
    const portrait = camera.aspect <= 1
    const slide = town ? (m.slip||0) : 0
    // When screen width is scarce, keep the nose and rear tyre in view
    // together, even at full lock. Blend through square tablet windows.
    const narrow = town ? 1 - smoothstep(camera.aspect,.44,.88) : 0
    const yaw = town ? m.yaw + slide*(.18+narrow*.27) : 0
    const speed = clamp(Math.abs(m.v) / (town ? 56 : 89), 0, 1)
    const surge = motion && drag ? launchPulse(m,t) : 0
    const nitro = motion ? smoothstep(m.boost,0,.34) * (1-smoothstep(m.boost,1.59,1.75)) : 0
    const pace = motion ? speed : 0
    // Keep both lanes in view through staging. On the tiny portrait layout
    // the centre of a two-car grid needs 3.46 metres on either side.
    const line = drag && h.line.length === 2 ? (motion ? 1 - smoothstep(m.z,0,20) : 0) : 0
    const middle = line * (portrait ? 1 : .85)
    const base = portrait ? 66 : drag ? 53 : 56
    camera.fov = base + pace*(drag?12:8) + surge*3.7 + nitro*4 + (motion ? Math.abs(slide)*4 : 0)
    const halfWidth = Math.max(.14, camera.aspect * Math.tan(camera.fov * Math.PI / 360))
    const normal = portrait ? 8.45 : drag ? 7.61 : 6.78
    const back = normal + narrow*Math.abs(slide)*1.42 + middle * Math.max(.24, 2.16 + 3.79/halfWidth - normal) - pace*(drag?.84:.36)
    forward.set(Math.sin(yaw),0,-Math.cos(yaw))
    desired.copy(forward).multiplyScalar(-back - nitro*.27 - surge*.39)
    desired.y = (portrait ? 3.84 : drag ? 2.59 : town ? 3.08 : 3.4) + middle*.71 - pace*(drag?.52:.25)
    desired.y += Math.abs(slide)*.70
    desired.x -= anchor.x*middle
    const snap = cut || !motion
    if (snap) offset.copy(desired)
    else {
      offset.lerp(desired,1-Math.exp(-dt*(town?13+8*narrow:22)))
      if (town) {
        // A dropped frame mid-turn must not shorten the camera arm.
        const arm = Math.hypot(offset.x,offset.z)
        if (arm<back*.55) offset.copy(desired)
        else if (arm<back*.99) {
          offset.x *= back/arm
          offset.z *= back/arm
        }
      }
    }
    // A lagging angle gives steering weight. A lagging camera position
    // would shrink the car at speed or drive through it in reverse.
    camera.position.copy(anchor).add(offset)
    const push = town ? clearCorner(anchor,camera.position) : 0
    const release = Math.exp(-dt*7)
    lift = Math.min(3.38,Math.max(push*.52,snap?0:lift*release))
    camera.position.y += lift
    const aimDist = (portrait ? 6.6 : drag ? 5 : 7.6) + pace*1.3
    aim.copy(anchor).addScaledVector(forward,aimDist)
    // Aim along the smoothed camera direction as well as the road.
    // Looking straight down the next street too early cuts off the car.
    if (narrow) {
      const blend = narrow*.75
      aim.x -= (offset.x/back+forward.x)*aimDist*blend
      aim.z -= (offset.z/back+forward.z)*aimDist*blend
    }
    aim.x -= anchor.x * middle
    aim.y = (portrait ? .65 : drag ? .85 : .51) + (drag ? surge*.36 : 0)
    if (lift>0) aim.lerp(anchor,Math.min(.92,lift*.28))
    if (motion && m.hit>0) {
      camera.position.x += Math.sin(t*92)*m.hit*.17
      camera.position.y += Math.cos(t*75)*m.hit*.11
    }
    camera.lookAt(aim)
    const lean = pace * (m.steer * (town?.031:.02) + slide*.047)
    bank = snap ? 0 : bank + (lean-bank)*(1-release)
    camera.rotateZ(bank)
    return forward
  }
}
