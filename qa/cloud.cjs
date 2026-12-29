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
    async function open(phone = false) {
      const p = await browser.newPage({
        ignoreHTTPSErrors: true,
        isMobile: phone,
        hasTouch: phone,
        viewport: phone ? { width: 393, height: 690 } : { width: 1024, height: 620 },
      })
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
    const [a, b] = await Promise.all([open(), open(true)])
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
    await click(a, 'cloud-status')
    await wait(a, 'cloud-request')
    await click(a, 'cloud-request')
    await a.locator('.sync-error').waitFor()
    await a.fill('#erase-confirm', 'DELETE')
    await click(a, 'cloud-request')
    await wait(a, 'cloud-cancel')
    await click(a, 'cloud-tologin')
    await sync(b)
    await submit(b, { email, password })
    await stored(b, 1)
    await click(b, 'cloud-status')
    await wait(b, 'cloud-cancel')
    await click(b, 'cloud-cancel')
    await wait(b, 'cloud-request')
    await click(b, 'cloud-tologin')
    console.log('Confirmed a deletion request, viewed and cancelled from a second device')
    assert.equal(await b.locator('[data-action=cloud-remote]').count(), 0)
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
    // Return to the other device without opening a menu or pressing Sync.
    await a.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    await stored(a, 2)
    assert.equal(await a.evaluate(() => qa.career.races), 2)
    assert(await a.evaluate(() => qa.career.records[7].some(Boolean)))
    console.log('Created profile, synced a cup across two browser stores and back')
    // Keep B on its last observed revision during A's retry. The next write
    // still goes to the real fixture and must handle a stale revision.
    const staleRead = async (page) => {
      const cached = await page.evaluate(() => JSON.parse(localStorage.tailwhipAccountV2))
      await page.route('**/api/save', (route) => {
        const { op, revision } = route.request().postDataJSON()
        return op === 'read' && revision === cached.revision
          ? route.fulfill({ json: cached })
          : route.continue()
      })
    }
    await staleRead(b)
    await click(a, 'home')
    // A temporary failure must recover without opening the account screen.
    let failed = false
    await a.route('**/api/save', async (route) => {
      if (!failed && route.request().postDataJSON().op === 'write') {
        failed = true
        return route.fulfill({ status: 503, json: {} })
      }
      return route.continue()
    })
    await click(a, 'driver-1')
    await stored(a, 3)
    assert.ok(failed)
    await a.unroute('**/api/save')
    await click(b, 'home')
    // A stale cosmetic preference shouldn't trigger a save picker.
    await click(b, 'driver-2')
    await stored(b, 3)
    assert.equal(await b.evaluate(() => qa.settings.character), 1)
    await b.unroute('**/api/save')
    await staleRead(b)
    // Different track records are genuinely divergent. Keep the choice here.
    await a.evaluate(() => {
      qa.career.records[0][0] = 71
    })
    await click(a, 'driver-0')
    await stored(a, 4)
    await b.evaluate(() => {
      qa.career.records[1][0] = 82
    })
    await click(b, 'driver-2')
    await b.waitForFunction(() => JSON.parse(localStorage.tailwhipAccountV2).conflict)
    await b.unroute('**/api/save')
    await sync(b)
    await wait(b, 'cloud-remote')
    assert.equal(await b.evaluate(() => qa.settings.character), 2)
    await click(b, 'cloud-local')
    await stored(b, 5)
    await sync(a)
    // An explicit choice on B propagates to a clean copy on A.
    await stored(a, 5)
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
    await stored(a, 5)
    await b.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    await wait(b, 'cloud-toforgot')
    assert.equal(await b.evaluate(() => localStorage.getItem('tailwhipAccountV2')), null)
    assert.equal(await b.evaluate(() => qa.career.races), 2)
    // Even a strictly more advanced save needs confirmation if it belonged to another profile.
    const advance = (page) =>
      page.evaluate(() => {
        qa.career.races++
        qa.career.xp += 200
      })
    await b.evaluate(() => {
      localStorage.tailwhipLastProfile = 'another-profile'
    })
    await advance(b)
    await submit(b, { email, password: changed })
    await wait(b, 'cloud-remote')
    assert.equal(await b.evaluate(() => qa.career.races), 3)
    await click(b, 'cloud-remote')
    await b.waitForFunction(() => qa.career.races === 2)
    await click(b, 'cloud-logout')
    await wait(b, 'cloud-toforgot')
    // The same account should automatically retain progress made while signed out.
    await advance(b)
    await submit(b, { email, password: changed })
    await stored(b, 6)
    await a.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    await stored(a, 6)
    assert.equal(await a.evaluate(() => qa.career.races), 3)
    // An old build could leave a returning player stuck on a redundant picker.
    await a.evaluate(() => {
      const link = JSON.parse(localStorage.tailwhipAccountV2)
      link.conflict = { ...link }
      localStorage.tailwhipAccountV2 = JSON.stringify(link)
      localStorage.removeItem('tailwhipLastProfile')
      const old = JSON.parse(localStorage.apexCareerV1)
      old.career.races--
      old.career.xp -= 200
      localStorage.apexCareerV1 = JSON.stringify(old)
    })
    await a.reload()
    await a.waitForSelector('body[data-ready]', { state: 'attached' })
    await a.waitForFunction(
      () => qa.career.races === 3 && !JSON.parse(localStorage.tailwhipAccountV2).conflict,
    )
    console.log('Automatic retry, account switch protection, device-ahead sign-in and old saves passed')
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
