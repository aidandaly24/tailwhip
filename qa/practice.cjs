const { chromium } = require('playwright')
const assert = require('node:assert/strict')
;(async () => {
  const base = process.env.URL || 'http://localhost:' + (process.env.QA_PORT || 4173)
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || chromium.executablePath(),
    proxy: process.env.URL && process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY } : undefined,
    args: [
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
    ],
  })
  try {
    const p = await browser.newPage({
      viewport: { width: 393, height: 690 },
      ignoreHTTPSErrors: true,
      isMobile: true,
      hasTouch: true,
    })
    p.setDefaultTimeout(90000)
    p.on('pageerror', (err) => {
      throw err
    })
    const button = (id) => p.locator('[data-action="' + id + '"]')
    const tap = (id) => button(id).tap()

    const calls = []
    p.on('request', (req) => {
      if (new URL(req.url()).pathname.startsWith('/api/')) calls.push(req.url())
    })
    await p.addInitScript(() => {
      if (location.pathname !== '/test-drive') return
      localStorage.apexCareerV1 = JSON.stringify({
        career: { xp: 340, races: 1, records: [[107]] },
        settings: { character: 2, color: 2 },
      })
      localStorage['trial.v2.11'] = 'original'
      window.access = []
      for (const fn of ['getItem', 'setItem', 'removeItem', 'clear']) {
        const original = Storage.prototype[fn]
        Storage.prototype[fn] = function (...args) {
          window.access.push([fn, args[0]])
          return original.apply(this, args)
        }
      }
    })
    const ready = () => p.locator('body[data-ready]').waitFor({ state: 'attached' })
    await p.goto(base + '/test-drive?qa')
    await ready()
    const check = async (id) => {
      console.log(id)
      await p.screenshot({ path: 'qa/test-' + id + '.png', animations: 'disabled' })
    }
    await check('picker')
    assert.equal(await p.locator('.route:enabled').count(), 12)
    assert.equal(await p.locator('.route:visible').count(), 4)
    assert.equal(await p.evaluate(() => qa.settings.track), 6)
    await tap('type-cup')
    assert.equal(await p.locator('.cup-row:enabled').count(), 3)
    await tap('type-quick')
    await tap('page-2')
    await tap('track-11')
    await tap('launchsolo')
    await p.evaluate(() => qa.step(5.2))
    assert.equal(await p.evaluate(() => qa.track), 11)
    await tap('pause')
    await check('pause')
    await tap('chooser')
    assert.equal(await p.locator('.route:enabled').count(), 12)
    await tap('home')
    assert.equal(await p.locator('.driver:not(.locked)').count(), 10)
    await p.evaluate(() => qa.render())
    await check('menu')
    await tap('driver-9')
    await tap('garage')
    for (const category of ['outfit', 'wheels', 'exhaust', 'body', 'look']) {
      await tap('category-' + category)
      await tap(category === 'look' ? 'look-3' : 'kit-3')
    }
    await p.evaluate(() => qa.render())
    assert.deepEqual(
      await p.evaluate(() => {
        const s = qa.settings
        return [s.character, s.outfit, s.wheels, s.exhaust, s.body, s.looks[9]]
      }),
      [9, 3, 3, 3, 3, 3],
    )
    await check('garage')
    await tap('home')
    await tap('races')
    await tap('type-trial')
    await tap('launchsolo')
    assert.equal(await p.evaluate(() => qa.track), 11)
    await p.evaluate(() => {
      qa.auto()
      qa.step(300, 0)
    })
    assert.equal(await p.evaluate(() => qa.mode), 'results')
    assert(await p.evaluate(() => qa.reward.ghostSaved))
    assert(await p.evaluate(() => qa.career.testDrive))
    await tap('solo')
    assert(
      await p.evaluate(() => {
        qa.step(5.7)
        return !!qa.ghost
      }),
    )
    await tap('pause')
    await tap('home')
    assert.deepEqual(await p.evaluate(() => access), [])
    assert.deepEqual(calls, [])
    assert.equal(await p.evaluate(() => localStorage['trial.v2.11']), 'original')
    await Promise.all([p.waitForURL(base + '/'), tap('exitdrive')])
    await ready()
    assert.match(await p.locator('.career').innerText(), /340 XP/i)
    assert.equal(await p.locator('.driver.locked').count(), 7)
    await tap('races')
    assert.equal(await p.locator('.route:disabled').count(), 10)
    console.log('Test drive isolated and original career preserved')
  } finally {
    await browser.close()
  }
})().catch((err) => {
  console.error(err)
  process.exitCode = 1
})
