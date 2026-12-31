import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { runInNewContext } from 'node:vm'
import {
  visits,
  samples,
  raceMetrics,
  deviceType,
  bin,
  waiting,
  clientErrors,
  devices,
  browsers,
  exceptions,
} from '../src/diagnostics.js'
import { reportData, renderReport, newFailures } from '../src/pitwall-report.js'
import {
  parseReport,
  recordBatch,
  notifyError,
  dashboardOwner,
  dashboardData,
  sentryTarget,
} from '../server/diagnostics.js'
import { matchCounters } from '../server/arena-store.js'
import { crew } from '../src/career.js'
import { courses } from '../src/courses.js'
import { games } from '../src/party-rules.js'

const release = 'b255fcca11'
const fault = {
  kind: 'game_error',
  name: 'TypeError',
  browser: 'safari',
  device: 'ios',
  frames: [
    ['game', 10, 25],
    ['boot', 12, 7],
  ],
  build: release,
}
const parse = (b) => parseReport(JSON.stringify(b), release + 'b'.repeat(30))

test('browser dates stay local, repeat visits deduplicate and return on exact UTC days', () => {
  const storage = new Map()
  const store = { getItem: (k) => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, v) }
  assert.deepEqual(visits(store, 21000), ['daily_browser', 'new_browser'])
  assert.deepEqual(visits(store, 21000), [])
  assert.deepEqual(visits(store, 21001), ['daily_browser', 'day_1'])
  assert.deepEqual(visits(store, 21002), ['daily_browser'])
  assert.deepEqual(visits(store, 21007), ['daily_browser', 'day_7'])
  assert.deepEqual([...storage.values()], ['[21000,21007]'])
  assert.deepEqual(
    visits(
      {
        getItem() {
          throw Error()
        },
      },
      21008,
    ),
    [],
  )
})
test('reporting accepts only bounded categories and cannot publish server results', () => {
  for (const key of samples) {
    assert.ok(key.length <= 32)
    assert.deepEqual(parse({ keys: [key] }).keys, [key])
  }
  for (const keys of [
    [],
    ['ready', 'ready'],
    ['new_browser', null],
    ['matched_ranked'],
    ['save_failed'],
    ['classified_public'],
    ['driver_17'], ['track_12'],
    ['track_-1'],
    ['payload'],
    ['constructor'],
    ['__proto__'],
    Array.from(samples).slice(0, 10),
  ])
    assert.equal(parse({ keys }), null)
  assert.equal(parse({ keys: ['ready'], body: 'private' }), null)
  assert.equal(parseReport('ready').keys[0], 'ready')
  assert.equal(parseReport('save_failed'), null)
  for (const kind of clientErrors)
    for (const name of exceptions)
      for (const browser of browsers)
        for (const device of devices)
          assert.ok(parse({ ...fault, kind, name, browser, device }).keys.every((k) => k.length <= 32))
  for (const input of [
    { name: 'secret@example.com' },
    { kind: 'auth' },
    { build: 'x' },
    { browser: 'secret' },
    { frames: [['game', 0, 0]] },
    { frames: [['game', 33, 4, 'leak']] },
    { frames: [['game', 2.5, 5]] },
    { frames: Array(7).fill(['game', 1, 1]) },
    { frames: [['/api/save', 1, 1]] },
    { message: 'private' },
  ])
    assert.equal(parse({ ...fault, ...input }), null)
  assert.equal(parse({ ...fault, build: '0000000000' }).error.release, 'unknown')
})
test('reports strip raw stacks, messages, queries, user agents, personal fields and credentials before POST', async () => {
  const calls = [],
    handlers = {}
  const context = {
    window: { addEventListener() {} },
    location: { search: '?room=private', origin: 'https://example.test', protocol: 'https:', pathname: '/' },
    navigator: { userAgent: 'iPad Safari/20 private' },
    URLSearchParams,
    addEventListener: (key, fn) => (handlers[key] = fn),
    document: {
      currentScript: { hasAttribute: () => true, getAttribute: () => release },
      addEventListener() {},
      getElementById: () => ({ addEventListener() {} }),
    },
    localStorage: { getItem: () => null, removeItem() {} },
    fetch: async (url, args) => calls.push({ url, ...args }),
  }
  runInNewContext(await readFile('public/boot.js', 'utf8'), context)
  const details = {
    error: {
      name: 'TypeError',
      message: 'private@example.com',
      stack: [
        'TypeError: private@example.com',
        'at x (https://example.test/game.js:10:25)',
        'f@https://example.test/boot.js:12:7',
        'at x (https://example.test/game.js?private:22:68)',
        'at https://other.test/game.js:454:8',
        'at https://example.test/secret.js:5:7',
      ].join('\n'),
    },
  }
  handlers.error(details)
  handlers.error(details)
  assert.equal(calls.length, 1)
  assert.equal(calls[0].credentials, 'omit')
  assert.equal(calls[0].referrerPolicy, 'no-referrer')
  assert.deepEqual(JSON.parse(calls[0].body), fault)
  context.window.raceHealth.preference(false)
  handlers.unhandledrejection({ reason: details.error })
  context.window.raceHealth.batch(['daily_browser'])
  assert.equal(calls.length, 1)
  context.window.raceHealth.preference(true)
  context.navigator.globalPrivacyControl = true
  context.window.raceHealth.batch(['ready'])
  assert.equal(calls.length, 1)
})
test('network interruptions, recovered retries, queue departures and rematches use different counters', () => {
  const keys = []
  let now = 0
  const m = raceMetrics(
    (batch) => keys.push(...batch),
    () => now,
  )
  m.queue('ranked')
  now = 21000
  m.start('ranked', 2, 3)
  m.network('retry')
  m.network('retry')
  m.network('back')
  m.network('back')
  m.finish()
  m.finish()
  m.start('ranked', 2, 3)
  m.finish()
  m.leave()
  m.queue('public')
  m.leave()
  m.queue('daily')
  m.network('failed')
  m.leave()
  assert.deepEqual(keys, [
    'queue_ranked',
    'start_ranked',
    'track_2',
    'driver_3',
    'wait_ranked_3',
    'retry_ranked',
    'back_ranked',
    'finish_ranked',
    'start_ranked',
    'track_2',
    'driver_3',
    'repeat_race',
    'finish_ranked',
    'queue_public',
    'cancel_public',
    'queue_daily',
    'join_fail_daily',
  ])
  assert.equal(bin(60000, waiting), 5)
  assert.deepEqual(matchCounters('ranked', 2), ['matched_ranked', 'classified_ranked', 'classified_ranked'])
  assert.deepEqual(matchCounters('daily', 0), ['abandoned_daily'])
  assert.deepEqual(matchCounters('casual', 1), ['matched_public', 'classified_public'])
  assert.deepEqual(matchCounters('ranked', 50), [])
})
test('performance ignores pauses, hidden time and pre-race frames, then emits one sample', () => {
  const keys = []
  const m = raceMetrics(
    (b) => keys.push(...b),
    () => 0,
    'ios',
  )
  m.frame(0, true, 'high')
  m.start('quick', 0, 0)
  for (let i = 0; i < 1000; i++) m.frame(i * 16, false, 'high')
  for (let i = 0; i < 300; i++) m.frame(16000 + i * 16, true, 'high')
  m.pause()
  for (let i = 0; i < 2200; i++) m.frame(120000 + i * 16, true, 'high')
  m.finish()
  m.start('cup', 0, 1)
  for (let i = 0; i < 110; i++) m.frame(i * 50, true, 'auto')
  m.finish()
  m.start('story', 1, 1)
  m.frame(10, true, 'high')
  m.frame(2010, true, 'high')
  m.finish()
  assert.deepEqual(
    keys.filter((k) => k.startsWith('fps_') || k.startsWith('slow_')),
    ['fps_ios_high_4', 'fps_ios_auto_1', 'slow_ios_auto'],
  )
  assert.equal(deviceType('Macintosh', 5), 'ios')
  assert.equal(deviceType('Android'), 'android')
  assert.equal(deviceType('Macintosh', 0), 'other')
})
test('only the configured verified owner can read aggregate data', async () => {
  const email = 'admin@example.invalid',
    owner = { email, emailVerified: true }
  assert.ok(dashboardOwner(owner, email.toUpperCase()))
  for (const user of [
    null,
    {},
    { email },
    { ...owner, emailVerified: false },
    { ...owner, email: 'visitor@example.invalid' },
    { ...owner, emailVerified: 'true' },
  ])
    assert.equal(dashboardOwner(user, email), false)
  assert.equal(dashboardOwner(owner, undefined), false)
  assert.equal(dashboardOwner(owner, ''), false)
  const result = await dashboardData(async ([sql]) => {
    assert.match(sql, /FROM tailwhip_totals/)
    assert.doesNotMatch(sql, /driver_saves|_ratings|neon_auth/)
    return [{ day: '2026-12-30', event: 'ready', hits: '3', email }]
  })
  assert.deepEqual(result.rows, [['2026-12-30', 'ready', 3]])
  assert.equal(JSON.stringify(result).includes(email), false)
})
test('optional Sentry envelope uses approved hosts only, strips request context and caps volume', async () => {
  const targets = []
  const dsn = 'https://' + 'b'.repeat(32) + '@o11.ingest.us.sentry.io/456'
  const transport = async (url, options) => {
    targets.push({ url, ...options })
    return { ok: true }
  }
  const { error } = parse(fault)
  for (const value of [
    '',
    dsn.replace('https', 'http'),
    dsn.replace('sentry.io', 'sentry.io.example.invalid'),
    dsn + '?q=1',
    dsn.replace('o11', 'other'),
  ])
    assert.equal(sentryTarget(value), null)
  await notifyError(error, 26, dsn, transport)
  assert.equal(targets.length, 0)
  await notifyError(error, 1, dsn, transport)
  assert.equal(targets.length, 1)
  const [header, item, event] = targets[0].body
    .trim()
    .split('\n')
    .map((x) => JSON.parse(x))
  assert.equal(item.type, 'event')
  assert.equal(event.event_id, header.event_id)
  assert.equal(event.exception.values[0].stacktrace.frames.at(-1).lineno, 10)
  assert.equal(event.exception.values[0].stacktrace.frames.at(-1).filename, '/game.js')
  assert.equal(event.user, undefined)
  assert.equal(event.request, undefined)
  assert.equal(event.release, 'tailwhip@' + release)
})
test('database batch is parameterized and cannot hold a race hostage on failure', async () => {
  const events = ['matched_ranked', 'classified_ranked', 'classified_ranked']
  let n = 0
  const db = async ([sql], body) => {
    n++
    assert.match(sql, /jsonb_array_elements_text/)
    assert.deepEqual(JSON.parse(body), events)
    return [{ event: 'matched_ranked', hits: 1 }]
  }
  assert.equal((await recordBatch(db, events))[0].hits, 1)
  assert.equal(n, 1)
  assert.deepEqual(
    await recordBatch(async () => {
      throw Error('private')
    }, events),
    [],
  )
})
test('live monitoring reports only additional failures, including across UTC midnight', () => {
  const a = { at: '2026-12-29T23:59:33Z', rows: [['2026-12-29', 'game_error', 12]] }
  const b = {
    at: '2026-12-30T00:00:33Z',
    rows: [
      ['2026-12-28', 'arena_failed', 4],
      ['2026-12-29', 'game_error', 13],
      ['2026-12-30', 'game_error', 2],
      ['2026-12-30', 'arena_failed', 1],
      ['2026-12-30', 'save_failed', 2],
      ['2026-12-30', 'ready', 40],
      ['2026-12-30', 'fault_TypeError', 3],
    ],
  }
  assert.equal(newFailures(null, a), 0)
  assert.equal(newFailures(a, a), 0)
  assert.equal(newFailures(a, b), 6)
  assert.equal(newFailures(b, b), 0)
})
test('charts sum per attempt, exclude today for retention and render only trusted labels', () => {
  const data = {
    at: '2026-12-30T04:45:00.000Z',
    rows: [
      ['2026-12-30', 'start_quick', 2],
      ['2026-12-30', 'finish_quick', 1],
      ['2026-12-28', 'new_browser', 4],
      ['2026-12-29', 'day_1', 2],
      ['2026-12-29', 'new_browser', 10],
      ['2026-12-30', 'day_1', 1],
      ['2026-12-22', 'new_browser', 3],
      ['2026-12-29', 'day_7', 3],
      ['2026-12-30', 'fault_build_<script>', 3],
      ['2026-12-30', 'race', 300],
      ['2026-12-30', 'finish', 301],
    ],
  }
  const stats = reportData(data, 1)
  assert.equal(stats.starts, 2)
  assert.equal(stats.finishes, 1)
  assert.equal(stats.retention(1)[0], '50%')
  assert.equal(stats.retention(7)[0], '100%')
  assert.equal(reportData({ ...data, rows: [] }, 7).retention(1)[0], '—')
  for (const tab of ['home', 'online', 'speed', 'health'])
    assert.ok(!renderReport(data, 7, tab).html.includes('<script>'))
  for (const [prefix, items] of [
    ['driver', crew],
    ['track', courses],
    ['party', games.slice(1)],
  ]) {
    const all = items.map((_, i) => ['2026-12-30', prefix + '_' + (prefix === 'party' ? i + 1 : i), 1])
    const { html } = renderReport({ ...data, rows: all }, 7, 'home')
    for (const item of items) assert.ok(html.includes(item.name || item[0]))
  }
})
