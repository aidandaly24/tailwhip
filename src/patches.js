import * as T from 'three'
import { canvas, surface, place } from './parts.js'

// The same team patch wraps over both shoulders in one draw. Race LODs
// omit patchwork that falls below a pixel on the chase camera.
const thread = [
  '#fc4e13',
  '#123e86',
  '#ffc719',
  '#6f2aae',
  '#72bc20',
  '#0d9cb7',
  '#10a494',
  '#192034',
  '#1c2259',
  '#fef0c9',
]
const symbols = [
  'M62 6Q58 31 82 44Q86 33 80 27Q122 52 99 93Q83 121 52 115Q75 105 66 79Q58 92 46 93Q43 71 53 64Q24 80 43 112Q7 94 23 54Q24 65 34 70Q33 41 62 6',
  'M9 83Q40 12 84 27Q107 33 115 59Q87 44 79 60Q71 74 106 83Q84 104 59 85Q40 68 9 83M16 95Q32 85 54 94Q81 108 100 96Q86 114 56 104Q33 96 16 95',
  'M39 23L59 34V58L39 69L19 58V34ZM89 23L109 34V58L89 69L69 58V34ZM64 64L84 75V99L64 110L44 99V75Z',
  'M26 83L75 16L65 53L102 43L57 115L64 73Z',
  'M19 101Q29 22 112 21Q107 102 41 101L86 50Z',
  'M64 13V115M20 39L108 89M20 89L108 39M50 24L64 38L78 24M50 104L64 90L78 104',
  'M60 81a20 20 0 1 1-40 0a20 20 0 1 1 40 0M104 48a24 24 0 1 1-48 0a24 24 0 1 1 48 0M99 94a9 9 0 1 1-18 0a9 9 0 1 1 18 0',
  'M94 63a30 30 0 1 1-60 0a30 30 0 1 1 60 0M17 99Q4 90 48 55Q101 17 112 28Q122 39 77 74Q25 110 17 99',
  'M23 33H110L95 52H10ZM23 58H93L76 77H10ZM23 83H75L60 102H10Z',
  'M20 46L44 65L64 21L84 65L108 46L97 92H31ZM32 99H96V108H32Z',
]
const cloth = []
export function teamPatch(id) {
  if (!cloth[id]) {
    const map = canvas(128, 128, (ctx) => {
      ctx.fillStyle = thread[id]
      ctx.fillRect(0, 0, 128, 128)
      ctx.lineWidth = 5
      ctx.lineJoin = ctx.lineCap = 'round'
      ctx.strokeStyle = ctx.fillStyle =
        id === 2 ? '#20172a' : id === 9 ? '#bd6500' : id === 3 ? '#ff9824' : id === 8 ? '#55eeff' : '#fff7e1'
      ctx.beginPath()
      ctx.arc(64, 64, 59, 0, Math.PI * 2)
      ctx.stroke()
      const emblem = new Path2D(symbols[id])
      if (id >= 5 && id <= 7) {
        ctx.lineWidth = 8
        ctx.stroke(emblem)
      } else ctx.fill(emblem)
    })
    cloth[id] = surface(0xffffff, 0.67, 0.013, { map, emissiveMap: map, emissive: 0x454545 })
  }
  return cloth[id]
}
let badge
export function shoulderPatches(rig) {
  if (typeof document === 'undefined') return null
  if (!badge) {
    const xyz = [],
      uv = [],
      idx = []
    for (const side of [-1, 1]) {
      const first = xyz.length / 3
      for (let ring = 0; ring <= 4; ring++) {
        const a = ring * 0.175
        for (let i = 0; i <= 20; i++) {
          const t = (i * Math.PI) / 10,
            x = Math.cos(t),
            y = Math.sin(t)
          const across = Math.sin(a) * x,
            depth = 0.955 * Math.cos(a) - 0.296 * Math.sin(a) * y,
            vertical = 0.296 * Math.cos(a) + 0.955 * Math.sin(a) * y
          xyz.push(
            side * (0.278 + 0.133 * (0.855 * depth + 0.519 * across)),
            0.144 * vertical,
            0.135 * (-0.519 * depth + 0.855 * across),
          )
          uv.push(0.5 + (side * x * ring) / 8, 0.5 + (y * ring) / 8)
          if (ring === 0 || i === 0) continue
          const n = first + ring * 21 + i
          if (side < 0) idx.push(n - 22, n - 1, n, n, n - 21, n - 22)
          else idx.push(n - 22, n, n - 1, n, n - 22, n - 21)
        }
      }
    }
    badge = new T.BufferGeometry()
    badge.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
    badge.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    badge.setIndex(idx)
    badge.computeVertexNormals()
  }
  const patch = place(rig, badge, teamPatch(0))
  patch.castShadow = false
  return patch
}
