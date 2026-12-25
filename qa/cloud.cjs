const { chromium } = require('playwright')
const assert = require('node:assert/strict')
;(async () => {
  const browser = await chromium.launch({
    proxy:
      process.env.URL && (process.env.HTTPS_PROXY || process.env.https_proxy)
        ? { server: process.env.HTTPS_PROXY || process.env.https_proxy }
        : undefined,
    executablePath: process.env.CHROME || chromium.executablePath(),
    args: [
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
    ],
  })
  try {
    const base = process.env.URL || 'http://localhost:4173'
    async function open() {
      const p = await browser.newPage({ ignoreHTTPSErrors: true, viewport: { width: 660, height: 500 } })
      p.setDefaultTimeout(70000)
      p.on('pageerror', (e) => {
        throw e
      })
      p.on('response', (r) => {
        if (r.url().includes('/api/save')) console.log('save', r.status())
      })
      await p.goto(base + '/?qa')
      await p.waitForSelector('body[data-ready]', { state: 'attached' })
      return p
    }
    const click = (p, k) => p.locator('[data-action="' + k + '"]').click()
    const sync = async (p) => {
      await click(p, 'sync')
    }
    const [a, b] = await Promise.all([open(), open()])
    const wait = (p, k) => p.locator('[data-action="' + k + '"]').waitFor()
    const stored = (p, num) =>
      p.waitForFunction((n) => JSON.parse(localStorage.motorCloudV1 || '{}').revision === n, num)
    await click(a, 'garage')
    await click(a, 'look-1')
    await click(a, 'home')
    await click(a, 'races-cup')
    await click(a, 'launchsolo')
    await a.evaluate(() => {
      qa.auto()
      qa.step(290, 0)
    })
    assert.equal(await a.evaluate(() => qa.career.races), 1)
    while (await a.locator('.reveal').count()) await click(a, 'collect')
    await click(a, 'home')
    await sync(a)
    await click(a, 'cloud-create')
    await a.locator('#cloudKey').waitFor({ timeout: 18000 })
    const code = await a.locator('#cloudKey').inputValue()
    assert.equal(code.length, 32)
    const cookies = await a.context().cookies()
    assert(cookies.some((c) => c.name.endsWith('tracksave') && c.httpOnly && c.sameSite === 'Strict'))
    const row = require('node:crypto').createHash('sha256').update(code).digest('hex')
    require('node:fs').writeFileSync('/tmp/test-row-id', row, { mode: 0o600 })
    await sync(b)
    await b.locator('#cloudInput').fill(code)
    await click(b, 'cloud-connect')
    await wait(b, 'cloud-remote')
    assert.equal(await b.evaluate(() => qa.career.races), 0)
    await click(b, 'cloud-remote')
    assert.equal(await b.evaluate(() => qa.career.races), 1)
    assert.equal(await b.evaluate(() => qa.settings.looks[0]), 1)
    await click(b, 'stats')
    await click(b, 'home')
    await click(b, 'races-cup')
    await click(b, 'continue')
    assert.equal(await b.evaluate(() => qa.series.round), 1)
    await b.evaluate(() => {
      qa.auto()
      qa.step(280, 0)
    })
    while (await b.locator('.reveal').count()) await click(b, 'collect')
    await stored(b, 2)
    await click(a, 'cloud-refresh')
    await stored(a, 2)
    assert.equal(await a.evaluate(() => qa.career.races), 2)
    console.log('Created profile, synced a cup across two browser stores and back')
    await click(a, 'stats')
    await click(a, 'home')
    await click(a, 'driver-1')
    await stored(a, 3)
    await click(b, 'home')
    await click(b, 'driver-2')
    await b.waitForTimeout(2500)
    await sync(b)
    await wait(b, 'cloud-remote')
    assert.equal(await b.evaluate(() => qa.settings.character), 2)
    await click(b, 'cloud-local')
    await stored(b, 4)
    await sync(a)
    await stored(a, 4)
    assert.equal(await a.evaluate(() => qa.settings.character), 2)
    await click(a, 'cloud-unlink')
    await wait(a, 'cloud-create')
    assert.equal(await a.evaluate(() => localStorage.getItem('motorCloudV1')), null)
    assert.equal(await a.evaluate(() => qa.career.races), 2)
    console.log('Stale write detected, choice preserved, disconnected, guest progress retained')
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
