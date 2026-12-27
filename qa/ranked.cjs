const { chromium } = require('playwright')
const assert = require('node:assert/strict')
;(async () => {
  const fixture = await require('./account-fixture.cjs')()
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || chromium.executablePath(),
    args: [
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
    ],
  })
  const errors = []
  try {
    const press = (p, k) => p.locator('[data-action="' + k + '"]').click()
    async function open() {
      const p = await browser.newPage({ viewport: { width: 820, height: 490 } })
      p.setDefaultTimeout(95000)
      p.on('pageerror', (e) => {
        errors.push(e.message)
        console.error(e.message)
      })
      await p.goto(fixture.base + '/?qa')
      await p.waitForSelector('body[data-ready]', { state: 'attached' })
      return p
    }
    const [a, b] = await Promise.all([open(), open()])
    for (const [i, p] of [a, b].entries()) {
      await press(p, 'sync')
      await press(p, 'cloud-tosignup')
      await p.fill('[name=email]', 'league' + i + '@example.com')
      await p.fill('[name=password]', 'local-fixture-password')
      await p.locator('#account-form button').click()
      await p.locator('[name=otp]').waitFor()
      await p.fill('[name=otp]', fixture.code())
      await p.locator('#account-form button').click()
      await p.waitForFunction(() => !!localStorage.tailwhipAccountV2)
      await press(p, 'home')
      await press(p, 'pit')
      await press(p, 'pit-ranked')
      await p.waitForSelector('.pit-stat')
    }
    for (const p of [a, b]) await press(p, 'queue-ranked')
    await a.waitForFunction(() => qa.net?.members.length === 2)
    console.log('Two authenticated drivers matched')
    for (const p of [a, b]) {
      await p.waitForFunction(() => qa.mode === 'race')
      assert.equal(await p.evaluate(() => qa.cars.length), 2)
      await p.evaluate(() => {
        qa.auto()
        qa.render()
      })
    }
    await a.waitForTimeout(6100)
    // Feed full control traces through the browser's usual batch and retry loop.
    // Wall-clock gating on the server still requires the actual race duration.
    for (const p of [a, b])
      await p.evaluate(() => {
        qa.step(210, 0)
      })
    for (const p of [a, b]) {
      console.log(await p.evaluate(() => [qa.net.inputs.length, qa.cars[0].done]))
      await p.waitForFunction(() => qa.net?.closed, null, { timeout: 220000 })
      assert.equal(await p.evaluate(() => qa.net.result.races), 1)
      assert.ok(await p.evaluate(() => qa.net.verified))
      assert.equal(await p.evaluate(() => qa.mode), 'results')
    }
    await a.waitForSelector('.finish article')
    await a.evaluate(() => qa.ceremony(2))
    await a.waitForTimeout(600)
    await a.screenshot({ path: 'qa/arena-ranked.png' })
    await press(a, 'pit')
    await press(a, 'pit-profile')
    await a.waitForSelector('.pit-stat')
    assert.match(await a.locator('.pit-stat').innerText(), /1\s*\/\s*5/)
    assert.deepEqual(errors, [])
    console.log('Two separate accounts verified, race settled and saved to both profiles.')
  } finally {
    await browser.close()
    fixture.stop()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
