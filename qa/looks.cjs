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
      ignoreHTTPSErrors: Boolean(process.env.CODEX_PROXY_CERT),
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

    await page.addInitScript(() => {
      if (!localStorage.apexCareerV1)
        localStorage.apexCareerV1 = JSON.stringify({
          career: { xp: 2500, races: 8, stars: [3, 0, 2, 1], aerial: true, cups: [3, 0, 0] },
          settings: { character: 0, color: 0 },
          fresh: [],
        })
      window.notes = []
      const make = AudioContext.prototype.createBufferSource
      AudioContext.prototype.createBufferSource = function () {
        const node = make.call(this)
        const start = node.start.bind(node)
        node.start = (when, offset, ...rest) => {
          window.notes.push([node.buffer.duration, offset || 0])
          return start(when, offset, ...rest)
        }
        return node
      }
    })
    await page.goto(base + '/?qa')
    const ready = () => page.waitForSelector('body[data-ready]', { state: 'attached' })
    await ready()
    const tap = (name) => page.locator('[data-action="' + name + '"]').tap()
    const snap = async (name) => {
      await page.evaluate(async () => {
        await new Promise(requestAnimationFrame)
        qa.view.resize()
        qa.render(0.05)
      })
      const button = await page.locator('[data-action="home"]').boundingBox()
      assert(button.y >= 0 && button.y + button.height <= page.viewportSize().height)
      await page.screenshot({ path: 'qa/looks-' + name + '.png', animations: 'disabled' })
    }
    const looks = () => page.evaluate(() => qa.settings.looks.slice(0, 3))
    await tap('garage')
    for (const i of [1, 2, 3]) {
      await tap('look-' + i)
      assert.deepEqual(await looks(), [i, 0, 0])
    }
    await snap('gold')
    await tap('driver-2')
    await tap('look-3')
    assert.deepEqual(await looks(), [3, 0, 0])
    await snap('preview')
    await tap('look-2')
    assert.deepEqual(await looks(), [3, 0, 2])
    await page.setViewportSize({ width: 320, height: 568 })
    await snap('small')
    await page.setViewportSize({ width: 844, height: 390 })
    await snap('wide')
    await page.setViewportSize({ width: 393, height: 690 })
    await tap('home')
    await tap('settings')
    await page.screenshot({ path: 'qa/looks-options.png' })
    await tap('set-music-false')
    await tap('set-voices-false')
    await page.reload()
    await ready()
    assert.deepEqual(await looks(), [3, 0, 2])
    assert.deepEqual(await page.evaluate(() => [qa.settings.music, qa.settings.voices]), [false, false])
    await tap('driver-2')
    await page.evaluate(() => {
      qa.start()
      qa.step(5.3, 1)
    })
    assert.equal(await page.evaluate(() => qa.cars[0].look), 2)
    await page.waitForFunction(() => notes.length >= 7)
    await page.evaluate(() => {
      qa.cars[0].stats.perfect++
      qa.render()
    })
    assert.equal(await page.evaluate(() => notes.filter(([length]) => length > 35).length), 0)
    console.log(
      'Looks, star gates, preview, three phone sizes, save/reload, solo gear, music and voice opt-outs passed',
    )
  } finally {
    await browser.close()
  }
})()
