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
      let x = 773
      Math.random = () => ((x = Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296
    })
    await page.goto(
      base + '/?qa' + (process.env.LIVE ? '&live' : '') + (process.env.PORTABLE ? '&portable' : ''),
    )
    await page.waitForSelector('body[data-ready]', { state: 'attached' })
    const prefix = process.env.PREFIX || 'tuned',
      before = prefix === 'stock'
    const tap = async (k) => {
      console.log('tap', k, await page.evaluate(() => qa.mode))
      await page.locator('[data-action="' + k + '"]').tap()
    }
    const snap = async (k) => {
      await page.evaluate(() => qa.render(1 / 60))
      await page.screenshot({ path: 'qa/' + prefix + '-' + k + '.png', animations: 'disabled' })
    }
    if (process.env.LIVE) {
      await page.evaluate(() => {
        qa.settings.sound = false
        qa.start()
        qa.auto()
        qa.step(250, 0)
        qa.auto(false)
      })
      while (await page.locator('.reveal').count()) await tap('collect')
      if (!(await page.locator('.film').count())) await tap('film-play')
      await page.waitForFunction(() => qa.replay?.progress > 0)
      await page.waitForFunction(() => !qa.replay && qa.mode === 'results')
      assert(await page.locator('.mastery-ticket').count())
      await page.screenshot({ path: 'qa/rt-finish.png' })
      await tap('film-play')
      await page.waitForFunction(() => qa.replay?.progress > 0)
      await tap('film-stop')
      await tap('solo')
      const start = await page.evaluate(() => qa.view.frames)
      await page.waitForFunction((f) => qa.view.frames > f + 3 && qa.mode === 'race', start)
      console.log('Real-time replay, return to podium, skip and new race passed')
      return
    }
    await page.evaluate(() => {
      qa.settings.sound = false
      qa.career.mastery[0] = 2400
      qa.career.xp = 90000
      qa.career.aerial = true
      qa.career.cups[1] = 3
      qa.settings.character = 0
      qa.settings.color = 0
      qa.refresh?.()
    })
    if (process.env.COMPARE) {
      await page.evaluate(() => {
        qa.start()
        qa.step(7, 0)
        const [c, b] = qa.cars
        Object.assign(c, {
          d: 36,
          v: 17,
          x: 0.4,
          hit: 0,
          stun: 0,
          iced: 0,
          air: 0,
          boost: 0,
          roll: 0,
          drift: 0,
          yaw: 0,
          mark: 0,
        })
        Object.assign(b, { d: 41, x: -1.15 })
        qa.cars.slice(2).forEach((o, i) => (o.d = 70 + i * 8))
      })
      for (const [label, pose] of [
        ['clean', {}],
        ['clash', { clash: 0.339, clashD: 40.35, clashX: 1.07 }],
        ['fire', { clash: 0, signatureTime: 0.91, signatureID: 1, castTime: 1.35 }],
        ['zap', { signatureTime: 0, effect: 1, castTime: 1.37 }],
        ['bounce', { effect: 0, castTime: 0, reaction: 9, reactionTime: 0.38 }],
        ['oil', { reaction: 4, reactionTime: 0.93, iced: 0.87 }],
      ]) {
        await page.evaluate((p) => Object.assign(qa.cars[0], p), pose)
        await snap(label)
      }
      await page.keyboard.down('r')
      await snap('mirror')
      await page.keyboard.up('r')
      await snap('forward')
      return
    }
    await snap('front')
    await tap('garage')
    await tap('mastery-0')
    await snap('garage')
    if (!before) {
      for (let n of [1, 2, 3, 4, 5, 6]) {
        await tap('inspect-' + n)
        await snap('gear-' + n)
      }
      await tap('dress-0')
      assert.equal(await page.evaluate(() => qa.career.hiddenGear & 1), 1)
      await tap('dress-0')
    }
    if (!before) {
      await page.evaluate(() => {
        qa.career.mastery[0] = 0
        qa.refresh()
      })
      await tap('inspect-6')
      assert.match(await page.locator('.fitting small').innerText(), /1650/)
      await snap('locked')
      for (const [width, height] of [
        [320, 568],
        [844, 390],
        [1280, 768],
      ]) {
        await page.setViewportSize({ width, height })
        await page.evaluate(() => qa.view.resize())
        await snap('locked-' + width)
        const dims = await page
          .locator('.pit-sheet')
          .evaluate((e) => [e.scrollWidth - e.clientWidth, e.scrollHeight - e.clientHeight])
        assert(dims[0] <= 2, 'Mastery overflow ' + width + ' ' + dims)
      }
      await page.setViewportSize({ width: 393, height: 690 })
      await page.evaluate(() => qa.view.resize())
    }
    await tap('garage')
    await tap('home')
    if (!before) {
      await page.evaluate(() => qa.render(0.016))
      assert.equal(
        await page.evaluate(() => !!qa.view.karts[0].userData.avatar.userData.coronet?.visible),
        false,
      )
      await page.evaluate(() => {
        qa.career.mastery[0] = 2400
        qa.refresh()
      })
    }
    if (process.env.CREW)
      for (let id = 1; id < 10; id++) {
        await page.evaluate((id) => {
          qa.career.mastery[id] = 2700
          qa.settings.color = id
          qa.settings.character = id
          qa.refresh?.()
        }, id)
        await snap('crew-' + id)
      }
    await page.evaluate(() => {
      qa.settings.character = 0
      qa.settings.color = 0
      qa.refresh?.()
      qa.auto()
      qa.start()
    })
    for (const [name, seconds] of [
      ['grid', 4.6],
      ['pack', 1.35],
      ['exit', 3.4],
      ['cruise', 12.3],
    ]) {
      const stat = await page.evaluate((s) => {
        qa.step(s, 0)
        const r = qa.view.renderer
        r.info.autoReset = false
        qa.render(0.016)
        r.info.reset()
        qa.render(0.016)
        const { calls, triangles } = r.info.render
        r.info.autoReset = true
        return {
          calls,
          triangles,
          d: qa.cars[0].d.toFixed(1),
          width: r.domElement.width,
          height: r.domElement.height,
        }
      }, seconds)
      console.log(name, stat)
      await snap(name)
    }
    if (!before) {
      await page.evaluate(() => {
        qa.step(290, 0)
        qa.auto(false)
      })
      while (await page.locator('.reveal').count()) await tap('collect')
      if (await page.locator('.film').count()) await tap('film-stop')
      await page.evaluate(() => qa.ceremony(1.96))
      await snap('celebration')
    }
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
