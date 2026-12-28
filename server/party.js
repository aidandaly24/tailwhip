import { clean } from './packets.js'
import { validPad } from '../src/party-rules.js'
const uint = (v, limit) => Number.isInteger(v) && v >= 0 && v <= limit
// A guest can only send its own controls and a vote. The authenticated
// party captain may publish the shared world, never a new grid or identity.
export function partyEnvelope(msg, slot) {
  const pad = validPad(msg.pad)
  if (slot !== 0 || !msg.world) return { pad }
  const { rows, meta } = msg.world
  if (
    !Array.isArray(rows) ||
    !rows.length ||
    rows.length > 8 ||
    !Array.isArray(meta) ||
    meta.length !== 9 ||
    !meta.every((n) => uint(n, 1e6)) ||
    meta[1] > 8 ||
    meta[3] > 3 ||
    meta[4] > 1
  )
    return { pad }
  const used = new Set()
  for (const row of rows) {
    if (!Array.isArray(row) || row.length !== 3) return { pad }
    const [key, state, data] = row
    if (
      !uint(key, 7) ||
      used.has(key) ||
      !clean(state) ||
      state.length < 52 ||
      !Array.isArray(data) ||
      data.length !== 12 ||
      !data.every((n) => uint(n, 1e7)) ||
      data[0] > 7 ||
      data[1] > 11 ||
      data[4] > 8 ||
      data[5] > 8 ||
      data[7] > 9 ||
      data[10] > 8
    )
      return { pad }
    used.add(key)
  }
  return { pad, world: { meta, rows } }
}
