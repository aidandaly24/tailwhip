import { createHash } from 'node:crypto'

const local = new Map()

// Active browsers, including guests and solo players. The count is advisory,
// isolated from profiles, diagnostics, matchmaking and all competitive logic.
export async function population(db, key, now = Date.now()) {
  const digest = createHash('sha256')
    .update('presence:' + key)
    .digest('hex')
  if (!db) {
    if (process.env.VERCEL) throw Error('Presence unavailable')
    for (const [hash, at] of local) if (now - at >= 50000) local.delete(hash)
    local.set(digest, now)
    return { count: local.size }
  }
  // All CTEs share one snapshot. Count the caller exactly once even on
  // first insert. Stale rows stop counting immediately, cleanup is bounded.
  const [row] = await db`
    WITH self AS (SELECT decode(${digest},'hex') AS key),
    seen AS (
      INSERT INTO public.tailwhip_presence (token_hash)
      SELECT key FROM self
      ON CONFLICT (token_hash) DO UPDATE SET seen_at = now()
        WHERE tailwhip_presence.seen_at < now() - interval '8 seconds'
    ), stale AS (
      DELETE FROM public.tailwhip_presence WHERE token_hash IN (
        SELECT token_hash FROM public.tailwhip_presence
        WHERE seen_at <= now() - interval '50 seconds' AND token_hash <> (SELECT key FROM self)
        ORDER BY seen_at LIMIT 128 FOR UPDATE SKIP LOCKED
      )
    )
    SELECT (1 + count(*))::int AS active FROM public.tailwhip_presence
      WHERE seen_at > now() - interval '50 seconds' AND token_hash <> (SELECT key FROM self)`
  return { count: Number(row.active) }
}
