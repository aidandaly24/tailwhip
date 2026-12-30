import { randomUUID } from 'node:crypto'
import { browsers, devices, clientErrors, exceptions, samples } from '../src/diagnostics.js'
import { launchTables } from '../src/launch-config.js'

// Historic page-once signals still arrive from cached clients.
const legacy = new Set([
  'ready',
  'race',
  'finish',
  'friends',
  'public',
  'ranked',
  'daily',
  'disconnect',
  'game_error',
  'graphics_lost',
  'boot_error',
])
const exactKeys = (obj, names) =>
  !!obj &&
  typeof obj === 'object' &&
  Object.keys(obj).length === names.length &&
  names.every((name) => Object.hasOwn(obj, name))
const bundles = ['game', 'boot', 'clip-encoder']
function validFrame(v) {
  return (
    Array.isArray(v) &&
    v.length === 3 &&
    bundles.includes(v[0]) &&
    Number.isSafeInteger(v[1]) &&
    v[1] > 0 &&
    v[1] <= 100000 &&
    Number.isSafeInteger(v[2]) &&
    v[2] > 0 &&
    v[2] <= 10000000
  )
}
export function parseReport(raw, sha) {
  if (legacy.has(raw)) return { keys: [raw] }
  let body
  try {
    body = JSON.parse(raw)
  } catch {
    return null
  }
  if (exactKeys(body, ['keys'])) {
    const keys = body.keys
    if (
      !Array.isArray(keys) ||
      !keys.length ||
      keys.length > 9 ||
      new Set(keys).size !== keys.length ||
      !keys.every((key) => samples.has(key) || legacy.has(key))
    )
      return null
    return { keys }
  }
  if (!exactKeys(body, ['kind', 'name', 'browser', 'device', 'frames', 'build'])) return null
  const { kind, name, browser, device, frames, build } = body
  if (
    !clientErrors.includes(kind) ||
    !exceptions.includes(name) ||
    !browsers.includes(browser) ||
    !devices.includes(device) ||
    !Array.isArray(frames) ||
    frames.length > 6 ||
    !frames.every(validFrame) ||
    typeof build !== 'string' ||
    (build !== '' && !/^[a-f0-9]{10}$/.test(build))
  )
    return null
  const release = build && sha?.startsWith(build) ? build : 'unknown'
  const error = { kind, name, browser, device, frames, release }
  return { keys: [kind, 'fault_' + browser + '_' + device, 'fault_' + name, 'fault_build_' + release], error }
}

// One statement per batch. A stable order prevents lock inversions on shared keys.
// Only call with parsed, allowlisted keys or server-generated room counters.
export async function recordBatch(db, keys) {
  if (!db || !keys.length || !launchTables) return []
  try {
    return await db`INSERT INTO tailwhip_totals(day,event,hits)
      SELECT (now() AT TIME ZONE 'UTC')::date, tag, count(*) FROM jsonb_array_elements_text(${JSON.stringify(keys)}::jsonb) AS t(tag)
      GROUP BY tag ORDER BY tag
      ON CONFLICT (day,event) DO UPDATE SET hits=tailwhip_totals.hits+excluded.hits
      RETURNING event,hits`
  } catch {
    console.warn('Game counters unavailable')
    return []
  }
}

export function dashboardOwner(user, expected) {
  return (
    typeof expected === 'string' &&
    !!expected.trim() &&
    user?.emailVerified === true &&
    typeof user.email === 'string' &&
    user.email.toLowerCase() === expected.trim().toLowerCase()
  )
}
export async function dashboardData(db) {
  // A month of history plus a week of denominators. No player tables.
  const rows = await db`SELECT day::text AS day, event, hits FROM tailwhip_totals
    WHERE day BETWEEN (now() AT TIME ZONE 'UTC')::date-37 AND (now() AT TIME ZONE 'UTC')::date
    ORDER BY day,event`
  return {
    at: new Date().toISOString(),
    rows: rows.map((r) => [r.day, r.event, Number(r.hits)]),
    sentry: !!sentryTarget(process.env.SENTRY_DSN),
  }
}
export function sentryTarget(dsn) {
  if (!dsn) return null
  try {
    const url = new URL(dsn)
    if (
      url.protocol !== 'https:' ||
      !/^o[0-9]+\.ingest(?:\.(?:us|de))?\.sentry\.io$/.test(url.hostname) ||
      !/^\/[0-9]+$/.test(url.pathname) ||
      url.port ||
      url.password ||
      url.search ||
      url.hash ||
      !/^[a-f0-9]{32}$/i.test(url.username)
    )
      return null
    return url.origin + '/api' + url.pathname + '/envelope/?sentry_version=7&sentry_key=' + url.username
  } catch {
    return null
  }
}

// Errors go through this server so browser IPs, raw text, links and cookies are
// never forwarded. No client SDK, session replay or third-party scripts.
export async function notifyError(error, number, dsn = process.env.SENTRY_DSN, transport = fetch) {
  // 5 categories × 25 samples/day × 31 days fits the 5,000 event free plan.
  if (!(number >= 1 && number <= 25)) return
  const { kind, name, browser, device, release, frames } = error
  console.warn('Tailwhip diagnostic', JSON.stringify(error))
  const target = sentryTarget(dsn)
  if (!target) return
  const event_id = randomUUID().replaceAll('-', '')
  const trace = frames
    .slice()
    .reverse()
    .map(([file, line, col]) => ({
      filename: '/' + file + '.js',
      lineno: line,
      colno: col,
      in_app: true,
    }))
  const event = {
    event_id,
    timestamp: Date.now() / 1000,
    platform: 'javascript',
    level: 'error',
    environment: 'production',
    release: 'tailwhip@' + release,
    tags: { browser, device, kind },
    fingerprint: [kind, name, release, frames[0]?.join(':') || 'no-frame'],
    exception: {
      values: [
        { type: name, value: 'Tailwhip ' + kind, ...(trace.length ? { stacktrace: { frames: trace } } : {}) },
      ],
    },
  }
  try {
    const response = await transport(target, {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(2500),
      headers: { 'content-type': 'application/x-sentry-envelope' },
      body: [{ event_id }, { type: 'event' }, event].map((v) => JSON.stringify(v)).join('\n') + '\n',
    })
    if (!response.ok) console.warn('Crash delivery failed', response.status)
  } catch {
    console.warn('Crash delivery unavailable')
  }
}
