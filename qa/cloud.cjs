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
  const fixture = await require('./account-fixture.cjs')()
  try {
    const base = fixture.base
    async function open() {
      const p = await browser.newPage({ ignoreHTTPSErrors: true, viewport: { width: 393, height: 690 } })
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
    for (const op of ['create', 'connect', 'reveal', 'unlink', 'read']) {
      const result = await a.request.post(base + '/api/save', {
        headers: { Origin: base, 'X-Race-Sync': '1' },
        data: { op },
      })
      assert.equal(result.status(), op === 'read' ? 401 : 400)
    }
    const wait = (p, k) => p.locator('[data-action="' + k + '"]').waitFor()
    const stored = (p, num) =>
      p.waitForFunction((n) => JSON.parse(localStorage.tailwhipAccountV2 || '{}').revision === n, num)
    // A pre-expansion medal unlocks Afterdark. Its new races must survive
    // a full sync and resume across two independent devices.
    await a.evaluate(() => {
      const save = JSON.parse(localStorage.apexCareerV1)
      save.career.cups[0] = 1
      save.career.records.length = 6
      localStorage.apexCareerV1 = JSON.stringify(save)
    })
    await a.reload()
    await a.waitForSelector('body[data-ready]', { state: 'attached' })
    await click(a, 'garage')
    await click(a, 'look-1')
    await click(a, 'home')
    await click(a, 'races-cup')
    await click(a, 'cup-1')
    await click(a, 'launchsolo')
    assert.equal(await a.evaluate(() => qa.track), 6)
    await a.evaluate(() => {
      qa.auto()
      qa.step(290, 0)
    })
    assert.equal(await a.evaluate(() => qa.career.races), 1)
    while (await a.locator('.reveal').count()) await click(a, 'collect')
    if (await a.locator('.film').count()) await click(a, 'film-stop')
    await click(a, 'home')
    await sync(a)
    const email = 'racer@example.test',
      password = 'sample-password',
      changed = 'new-password'
    const submit = async (p, fields) => {
      for (const [key, value] of Object.entries(fields))
        await p.locator('#account-form [name="' + key + '"]').fill(value)
      await p.locator('#account-form button').click()
    }
    await a.screenshot({ path: 'qa/sign-in.png' })
    await click(a, 'cloud-tosignup')
    await submit(a, { email, password })
    await a.locator('[name=otp]').waitFor()
    await a.screenshot({ path: 'qa/verify-email.png' })
    await submit(a, { otp: '000000' })
    await a.locator('.sync-error').waitFor()
    await submit(a, { otp: fixture.code() })
    await stored(a, 1)
    assert(
      (await a.context().cookies()).some(
        (c) => c.name === 'tailwhip' && c.httpOnly && c.sameSite === 'Strict',
      ),
    )
    await sync(b)
    await submit(b, { email, password })
    await wait(b, 'cloud-remote')
    assert.equal(await b.evaluate(() => qa.career.races), 0)
    await click(b, 'cloud-remote')
    assert.equal(await b.evaluate(() => qa.career.races), 1)
    assert.equal(await b.evaluate(() => qa.settings.looks[0]), 1)
    const member = (page) => page.evaluate(() => JSON.parse(localStorage.tailwhipAccountV2).clubMember)
    assert.match(await member(a), /^[0-9a-f]{32}$/)
    assert.equal(await member(a), await member(b))
    console.log('Same club identity on two signed-in devices')
    await click(b, 'home')
    await click(b, 'races-cup')
    await click(b, 'continue')
    assert.equal(await b.evaluate(() => qa.series.round), 1)
    assert.equal(await b.evaluate(() => qa.track), 7)
    assert(await b.evaluate(() => qa.career.records[6].some(Boolean)))
    await b.evaluate(() => {
      qa.auto()
      qa.step(280, 0)
    })
    while (await b.locator('.reveal').count()) await click(b, 'collect')
    if (await b.locator('.film').count()) await click(b, 'film-stop')
    await stored(b, 2)
    await click(a, 'cloud-refresh')
    await stored(a, 2)
    assert.equal(await a.evaluate(() => qa.career.races), 2)
    assert(await a.evaluate(() => qa.career.records[7].some(Boolean)))
    console.log('Created profile, synced a cup across two browser stores and back')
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
    await click(a, 'cloud-logout')
    await wait(a, 'cloud-toforgot')
    assert.equal(await a.evaluate(() => localStorage.getItem('tailwhipAccountV2')), null)
    assert.equal(await a.evaluate(() => qa.career.races), 2)
    await click(a, 'cloud-toforgot')
    await submit(a, { email })
    await a.locator('[name=otp]').waitFor()
    await submit(a, { otp: '000000', password: changed })
    await a.locator('.sync-error').waitFor()
    await submit(a, { otp: fixture.code(), password: changed })
    await wait(a, 'cloud-toforgot')
    await submit(a, { email, password })
    await a.locator('.sync-error').waitFor()
    await submit(a, { email, password: changed })
    await stored(a, 4)
    await click(b, 'cloud-refresh')
    await wait(b, 'cloud-toforgot')
    assert.equal(await b.evaluate(() => localStorage.getItem('tailwhipAccountV2')), null)
    assert.equal(await b.evaluate(() => qa.career.races), 2)
    console.log(
      'Conflict choice, logout, wrong OTP, password reset, stale session revocation and guest saves passed',
    )
  } finally {
    fixture.stop()
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
