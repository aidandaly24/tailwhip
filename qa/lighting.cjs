// Run against the production bundle with QA_PORT=4198 CHROME=/usr/bin/chromium node qa/lighting.cjs
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const base = 'http://127.0.0.1:' + (process.env.QA_PORT || 4173)
const folder = '.work/lighting'
;(async () => {
  await fs.mkdir(folder, { recursive: true })
  const b = await chromium.launch({
    executablePath: process.env.CHROME || chromium.executablePath(),
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  })
  try {
    const errors = []
    for (const quality of ['fast', 'high']) {
      const mobile = quality === 'fast'
      const page = await b.newPage({
        viewport: mobile ? { width: 390, height: 720 } : { width: 960, height: 540 },
        hasTouch: mobile,
        isMobile: mobile,
        reducedMotion: mobile ? 'reduce' : 'no-preference',
      })
      page.setDefaultTimeout(130000)
      page.on('pageerror', (e) => errors.push(e.message))
      page.on('console', (m) => {
        if (/shader error|INVALID_OPERATION|failed to compile|context lost|incomplete framebuffer/i.test(m.text())) {
          errors.push(m.text().slice(0, 1200))
        }
      })
      await page.addInitScript(() => {
        let seed = 12590
        Math.random = () => ((seed = Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
      })
      await page.goto(base + '/?qa')
      await page.waitForSelector('body[data-ready]', { state: 'attached' })
      const snap = (shot) => page.screenshot({ path: folder + '/' + quality + '-' + shot + '.jpg', quality: 92 })
      await snap('menu')
      await page.locator('[data-action=pit]').click()
      await page.waitForSelector('.pit-tiles')
      await page.evaluate(() => document.fonts.ready)
      assert.ok(!/repeating-linear/.test(await page.locator('.arena-screen').evaluate((s) => getComputedStyle(s).backgroundImage)))
      await snap('lobby')
      await page.locator('.arena-screen header button').click()
      for (const id of [2, 1, 0, 11, 3, 6, 7, 8, 9, 4, 5, 10]) {
        const result = await page.evaluate(([id, quality]) => {
          qa.career.testDrive = true
          qa.settings.track = id
          qa.settings.quality = quality
          qa.start('trial')
          qa.step(4.5, 0)
          Object.assign(qa.cars[0], { d: 54, x: 0, v: 35, yaw: 0 })
          qa.view.resize()
          qa.step(0, 2)
          document.getElementById('layer').style.visibility = 'hidden'
          const renderer = qa.view.renderer
          const { calls, triangles } = renderer.userDataStats
          return [qa.track, calls, triangles, renderer.getContext().isContextLost()]
        }, [id, quality])
        const [track, calls, triangles, lost] = result
        assert.equal(track, id)
        assert.ok(!lost && calls > 0 && triangles > 1000)
        assert.deepEqual(errors, [])
        await snap(id)
        console.log(quality, id, calls, triangles)
      }
      await page.close()
    }
    assert.deepEqual(errors, [])
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
