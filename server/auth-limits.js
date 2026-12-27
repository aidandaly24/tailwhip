import { createHash } from 'node:crypto'

const emailOps = new Set(['signup', 'login', 'verify', 'resend', 'forgot', 'reset'])
const sends = new Set(['signup', 'forgot', 'resend'])

export function attemptBudget(op) {
  if (!emailOps.has(op)) return 0
  return sends.has(op) ? 4 : 12
}

const key = (scope, op, value) =>
  createHash('sha256').update(['tailwhip-auth', scope, op, value].join('\0')).digest('hex')

// Both counters advance in one statement, in a stable order across instances.
// Only the digests enter Postgres. Remove expired buckets in small batches.
export async function authLimited(sql, op, source, email) {
  const budget = attemptBudget(op)
  if (!budget) return false
  const account = key('account', op, email.trim().toLowerCase())
  const network = key('source', op, source)
  const [row] = await sql`
    WITH expired AS (
      SELECT bucket FROM public.tailwhip_auth_limits
      WHERE expires_at < now() - interval '5 minutes'
        AND bucket NOT IN (${account}, ${network})
      ORDER BY expires_at, bucket LIMIT 32 FOR UPDATE SKIP LOCKED
    ), cleanup AS (
      DELETE FROM public.tailwhip_auth_limits WHERE bucket IN (SELECT bucket FROM expired)
    ), counted AS (
      INSERT INTO public.tailwhip_auth_limits AS t (bucket, expires_at, attempts)
      SELECT k, now() + interval '1 minute', 1
      FROM (VALUES (${account}::text), (${network}::text)) AS keys(k) ORDER BY k
      ON CONFLICT (bucket) DO UPDATE SET
        attempts = CASE WHEN t.expires_at <= now() THEN 1 ELSE LEAST(1000, t.attempts + 1) END,
        expires_at = CASE WHEN t.expires_at <= now() THEN excluded.expires_at ELSE t.expires_at END
      RETURNING attempts
    )
    SELECT max(attempts) AS attempts FROM counted`
  return row.attempts > budget
}
