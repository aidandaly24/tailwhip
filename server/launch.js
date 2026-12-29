import { launchTables } from '../src/launch-config.js'
// No player, address, request body or free-form string goes into these counters.
export const counts = new Set([
  'ready',
  'race',
  'finish',
  'public',
  'ranked',
  'daily',
  'friends',
  'disconnect',
  'game_error',
  'graphics_lost',
  'boot_error',
  'save_failed',
  'arena_failed',
  'code_sent',
  'delivery_failed',
  'daily_limit',
  'monthly_limit',
])
export async function count(db, event) {
  if (!db || !counts.has(event) || (process.env.VERCEL && !launchTables)) return
  try {
    await db`INSERT INTO tailwhip_totals(day,event) VALUES ((now() AT TIME ZONE 'UTC')::date,${event})
      ON CONFLICT(day,event) DO UPDATE SET hits=tailwhip_totals.hits+1`
  } catch {
    // Metrics are never a prerequisite for saving or racing.
    console.warn('Game counters unavailable')
  }
}
export async function codeLimit(db) {
  if (!db || !launchTables || !process.env.RESEND_API_KEY) return false
  try {
    const [row] = await db`SELECT 1 FROM tailwhip_totals
      WHERE (day=(now() AT TIME ZONE 'UTC')::date AND event='daily_limit')
      OR (day>=date_trunc('month',now() AT TIME ZONE 'UTC') AND event='monthly_limit')
      LIMIT 1`
    return !!row
  } catch {
    return false
  }
}
const localRequests = new Set()
export async function erasure(db, id, op) {
  if (!db) {
    if (process.env.VERCEL || process.env.LOCAL_RACING_TEST !== '1') throw Error('No database')
    if (op === 'request') localRequests.add(id)
    if (op === 'cancel') localRequests.delete(id)
    return { requested: localRequests.has(id) }
  }
  if (op === 'request') {
    await db`INSERT INTO tailwhip_erasure_requests(id) VALUES (${id})
      ON CONFLICT(id) DO UPDATE SET requested_at=now(),cancelled=false
      WHERE tailwhip_erasure_requests.cancelled`
  } else if (op === 'cancel') {
    await db`UPDATE tailwhip_erasure_requests SET cancelled=true WHERE id=${id}`
  }
  const [row] = await db`SELECT 1 FROM tailwhip_erasure_requests WHERE id=${id} AND NOT cancelled`
  return { requested: !!row }
}
