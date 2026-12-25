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
    const base = process.env.URL || 'http://localhost:' + (process.env.QA_PORT || 4173)
    const page = await browser.newPage({
      ignoreHTTPSErrors: !!process.env.URL,
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: Number(process.env.DPR || 2),
      viewport: { width: 393, height: 690 },
    })
    page.on('pageerror', (err) => {
      throw err
    })
    page.on('console', (msg) => {
      if (msg.type() === 'error') console.log(msg.text())
    })
    page.setDefaultTimeout(90000)
    await page.goto(base + '/test-drive?qa')
    await page.waitForSelector('body[data-ready]', { state: 'attached' })
    const snap = async (name) => {
      await page.screenshot({ path: 'qa/power-' + name + '.png', animations: 'disabled', timeout: 60000 })
      console.log('captured', name)
    }
    const tap = async (name) => {
      console.log('tap', name)
      return page.locator('[data-action="' + name + '"]').tap()
    }
    const step = (s = 0, n = 1) => page.evaluate(([s, n]) => qa.step(s, n), [s, n])

    await tap('page-0')
    await tap('track-0')
    await tap('launchsolo')
    await page.evaluate(() => {
      qa.settings.sound = false
      qa.step(7, 1)
    })
    await tap('pause')
    await tap('practice-pick')
    await snap('picker')
    assert.equal(await page.locator('.item-practice button').count(), 16)
    await tap('practice-crown')
    await step(0)
    assert.equal(await page.evaluate(() => qa.cars[0].item), 'crown')
    await snap('equipped')
    await tap('pause')
    await tap('practice-pick')
    await tap('practice-dodge')
    await step(0.42)
    assert(await page.locator('#crown-alert').isVisible())
    await snap('warning')
    await step(0.93)
    await snap('dodge')
    await step(0.38)
    assert.equal(await page.evaluate(() => qa.cars[0].reaction), 10)
    await snap('impact')
    await step(1.3, 0)
    const pose = async (name, k, remaining, extra = {}) => {
      const scale = await page.evaluate(
        ([k, remaining, extra]) => {
          const [c, b] = qa.cars
          Object.assign(c, {
            d: 36,
            v: 17,
            x: 0.4,
            stun: 0,
            hit: 0,
            mark: 0,
            roll: 0,
            drift: 0,
            reaction: k,
            reactionTime: remaining,
            iced: 0,
            item: null,
            ...extra,
          })
          Object.assign(b, { d: 41, x: -1.15, giant: k === 9 ? 4 : 0 })
          qa.cars.slice(2).forEach((o, i) => (o.d = 70 + 8 * i))
          qa.step(0, 1)
          return qa.view.karts[0].scale.y
        },
        [k, remaining, extra],
      )
      await snap(name)
      return scale
    }
    await pose('normal', 0, 0)
    assert((await pose('flat', 9, 0.94, { stun: 0.13 })) < 0.36)
    assert((await pose('spring', 9, 0.38)) > 1.1)
    assert.equal(await pose('reset', 0, 0), 1)
    await pose('oil', 4, 0.92, { iced: 0.92 })
    assert.match(await page.locator('#driftName').innerText(), /oil/i)
    await pose('frost', 7, 1.6, { iced: 1.34 })
    assert.match(await page.locator('#driftName').innerText(), /frozen/i)
    await pose('mine', 5, 0.51)
    await pose('zap', 2, 1.4)
    await page.setViewportSize({ width: 667, height: 375 })
    await page.waitForFunction(() => qa.view.camera.aspect === innerWidth / innerHeight)
    await pose('wide', 0, 0, { mark: 1.3, immune: 0 })
    await pose('wide2', 0, 0, { mark: 0.23 })
    await page.setViewportSize({ width: 320, height: 568 })
    await page.waitForFunction(() => qa.view.camera.aspect === innerWidth / innerHeight)
    await pose('small', 0, 0, { mark: 1.2 })
    const map = await page.locator('#map').boundingBox()
    const alert = await page.locator('#crown-alert').boundingBox()
    assert(alert.x >= map.x + map.width - 4)
    await page.evaluate(() =>
      Object.assign(qa.cars[0], { mark: 0.14, v: 26, slideCool: 0, heldDrift: false }),
    )
    await page.locator('[data-key=Space]').tap()
    await step(0.17)
    assert.equal(await page.evaluate(() => qa.cars[0].reaction), 12)
    console.log('Power-up picker, warning, hits and recovery passed')
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
