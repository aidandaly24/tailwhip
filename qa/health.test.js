import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { runInNewContext } from 'node:vm'
import { launchTables } from '../src/launch-config.js'
import { count, codeLimit } from '../server/launch.js'

const source = await readFile(new URL('../public/boot.js', import.meta.url), 'utf8')
function boot({
  enabled = true,
  diagnostics = true,
  navigator = {},
  pathname = '/',
  search = '',
  protocol = 'https:',
} = {}) {
  const calls = []
  const noop = () => {}
  const context = {
    URLSearchParams,
    location: { protocol, pathname, search },
    navigator,
    window: { addEventListener: noop },
    addEventListener: noop,
    document: {
      currentScript: { hasAttribute: (key) => enabled && key === 'data-health' },
      addEventListener: noop,
      getElementById: () => ({ addEventListener: noop }),
    },
    localStorage: { getItem: () => JSON.stringify({ settings: { diagnostics }, history: ['private'] }) },
    fetch: async (url, options) => {
      calls.push([url, options])
    },
  }
  runInNewContext(source, context)
  return {
    calls,
    signal: context.window.raceHealth,
    switchOff: () => {
      diagnostics = false
    },
  }
}
test('No diagnostics without a migrated build, with privacy preferences or on test routes', () => {
  for (const settings of [
    { enabled: false },
    { diagnostics: false },
    { navigator: { globalPrivacyControl: true } },
    { navigator: { doNotTrack: '1' } },
    { pathname: '/test-drive' },
    { search: '?qa' },
    { search: '?benchmark=1' },
    { protocol: 'http:' },
  ]) {
    const { calls, signal } = boot(settings)
    signal?.('ready')
    assert.equal(calls.length, 0)
  }
})
test('Diagnostics deduplicate each tab, omit credentials, and stop immediately on opt-out', () => {
  const { calls, signal, switchOff } = boot()
  signal('ready')
  signal('ready')
  signal('ranked')
  switchOff()
  signal('finish')
  assert.deepEqual(
    calls.map(([uri, r]) => [uri, r.body, r.credentials, r.referrerPolicy]),
    [
      ['/api/health', 'ready', 'omit', 'no-referrer'],
      ['/api/health', 'ranked', 'omit', 'no-referrer'],
    ],
  )
})
test('No database calls for unknown keys or for disabled production features', async () => {
  let calls = 0
  const db = async () => {
    calls++
    return []
  }
  await count(db, 'unknown')
  assert.equal(calls, 0)
  const before = process.env.VERCEL
  try {
    process.env.VERCEL = '1'
    await count(db, 'ready')
    assert.equal(calls, Number(launchTables))
    if (!launchTables) assert.equal(await codeLimit(db), false)
    assert.equal(calls, Number(launchTables))
  } finally {
    if (before == null) delete process.env.VERCEL
    else process.env.VERCEL = before
  }
})
