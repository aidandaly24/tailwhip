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
    // Register ahead of the game so the native touch fallback is truly tested.
    await page.addInitScript(() => {
      for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
        window.addEventListener(type, (e) => {
          if (window.missingRelease && e.target.closest?.('.steering')) e.stopImmediatePropagation()
        }, true)
    })
    await page.goto(base + '/?qa')
    await page.waitForSelector('body[data-ready]', { state: 'attached' })
    const snap = async (name) => {
      await page.screenshot({ path: 'qa/phone-' + name + '.png', animations: 'disabled', timeout: 60000 })
      console.log('captured', name)
    }
    const tap = async (name) => page.locator('[data-action="' + name + '"]').tap()
    const step = (s = 0, n = 1) => page.evaluate(([s, n]) => qa.step(s, n), [s, n])
    const session = await page.context().newCDPSession(page)
    async function pos(selector) {
      const b = await page.locator(selector).boundingBox()
      return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
    }
    const touch = (type, ...points) =>
      session
        .send('Input.dispatchTouchEvent', {
          type: 'touch' + type,
          touchPoints: points.map((p, i) => ({ ...p, id: i + 1 })),
        })
        .then(() => page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => resolve()))))
    await page.evaluate(() => {
      qa.start()
      qa.step(6.9, 0)
      qa.cars[0].item = 'missile'
      qa.cars[0].roll = 0
    })
    await step()
    await snap('aim')
    const fire = await pos('.fire'),
      left = await pos('[data-key=ArrowLeft]'),
      right = await pos('[data-key=ArrowRight]')
    await touch('Start', left)
    assert.equal(await page.evaluate(() => qa.input), -1)
    await touch('Move', { ...left, x: (left.x + right.x) / 2 })
    assert(Math.abs(await page.evaluate(() => qa.input)) < 0.03)
    await touch('Move', right)
    assert.equal(await page.evaluate(() => qa.input), 1)
    await touch('Start', right, fire)
    await touch('Move', right, { ...fire, y: fire.y + 42 })
    await step(0.025, 0)
    assert.equal(await page.evaluate(() => qa.cars[0].item), 'missile')
    await touch('End')
    await step(0.025, 0)
    assert.deepEqual(await page.evaluate(() => [qa.input, qa.cars[0].shot]), [0, 6])
    console.log('multi-touch steering, neutral and rear shot passed')
    // Reproduce a missing pointerup on either side with a live second thumb.
    // Native touchend must still release the steering finger, never the brake.
    const brake = await pos('[data-key=ArrowDown]')
    const driftBtn = await pos('[data-key=Space]')
    await page.evaluate(() => { window.missingRelease = true })
    const held = () => page.evaluate(() => [
      qa.input, !!document.querySelector('.steering.active'),
      !!document.querySelector('[data-key=Space].held'),
      !!document.querySelector('[data-key=ArrowDown].held')
    ])
    for (const dir of [left, right]) {
      await touch('Start', dir)
      await touch('Start', dir, driftBtn)
      assert.deepEqual(await held(), [dir === left ? -1 : 1, true, true, false])
      await touch('End', dir)
      assert.deepEqual(await held(), [0, false, true, false])
      await touch('End')
      assert.deepEqual(await held(), [0, false, false, false])
      await touch('Start', dir)
      await touch('Start', dir, brake)
      await touch('End', dir)
      assert.deepEqual(await held(), [0, false, false, true])
      await touch('End')
      await touch('Start', dir)
      await touch('Cancel')
      assert.deepEqual(await held(), [0, false, false, false])
    }
    await page.evaluate(() => { window.missingRelease = false })
    await touch('Start', left)
    await touch('Start', left, right)
    assert.equal(await page.evaluate(() => qa.input), 1)
    await touch('End', left)
    assert.equal(await page.evaluate(() => qa.input), 1)
    await touch('End')
    assert.equal(await page.evaluate(() => qa.input), 0)
    console.log('touch recovery, independent hold, cancellation and direction handoff passed')
    await page.evaluate(() => {
      qa.cars[0].item = 'bounce'
      qa.cars[0].heldUse = false
      qa.cars[0].shot = 0
    })
    await touch('Start', fire)
    await touch('Cancel')
    await step(0.03, 0)
    assert.equal(await page.evaluate(() => qa.cars[0].item), 'bounce')
    await page.keyboard.press('q')
    await step(0.03, 0)
    assert.equal(await page.evaluate(() => qa.cars[0].shot), 7)
    await page.evaluate(() => {
      qa.start('trial')
      qa.step(6.4, 0)
      Object.assign(qa.cars[0], { d: qa.ramps[0].d - 33, x: 5.4, v: 29 })
      qa.step(0, 1)
    })
    await snap('detour')
    await page.evaluate(() => {
      qa.start()
      qa.auto(true)
      qa.step(240, 0)
      qa.auto(false)
    })
    assert.equal(await page.evaluate(() => qa.mode), 'results')
    assert((await page.innerText('.reveal')).toUpperCase().includes('ZIPPY'))
    await snap('unlock')
    while (await page.locator('.reveal').count()) await tap('collect')
    if (await page.locator('.film').count()) await tap('film-stop')
    assert(await page.locator('.payout .unlock').count())
    for (let [key, dt] of [
      ['podium', 0],
      ['windup', 0.39],
      ['up', 0.79],
      ['down', 1.13],
      ['settle', 1.4],
    ]) {
      const buffer = await page.evaluate((dt) => {
        qa.ceremony(dt)
        const g = qa.view.renderer
        return [g.domElement.width, g.domElement.height]
      }, dt)
      console.log(buffer)
      await snap(key)
    }
    const overlaps = await page.evaluate(
      () =>
        document.querySelector('.finish article').getBoundingClientRect().bottom >
        document.querySelector('.finish footer').getBoundingClientRect().top + 0.1,
    )
    assert(!overlaps)
    for (const [width, height] of [
      [844, 390],
      [1280, 800],
      [320, 568],
      [393, 690],
    ]) {
      await page.setViewportSize({ width, height })
      await page.evaluate(
        () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
      )
      await page.evaluate(() => qa.ceremony(1.55))
      await snap('finish-' + width)
      const ok = await page.evaluate(() => {
        let a = document.querySelector('.finish article').getBoundingClientRect(),
          f = document.querySelector('.finish footer').getBoundingClientRect()
        return (
          a.bottom <= f.top + 0.5 &&
          f.bottom <= innerHeight + 0.5 &&
          f.right <= innerWidth + 0.5 &&
          a.height > 70
        )
      })
      assert(ok, 'footer layout at ' + width + 'x' + height)
    }
    const styles = await page.evaluate(() => qa.reward.styles)
    if (styles.length) {
      const look = styles.at(-1)
      await tap('prize-' + look)
      assert.deepEqual(await page.evaluate(() => [qa.cars[0].look, qa.settings.looks[qa.reward.driver]]), [
        look,
        look,
      ])
    }
    await tap('home')
    await step()
    await snap('fresh')
    assert(await page.locator('[data-action=driver-2] em').count())
    await tap('driver-2')
    assert.equal(await page.locator('[data-action=driver-2] em').count(), 0)
    await tap('controls')
    await page.locator('summary').click()
    assert.equal(await page.locator('.handbook .decal').count(), 16)
    await page.locator('details').evaluate((el) => el.scrollIntoView())
    await snap('powers')
    await tap('home')
    await tap('settings')
    await snap('settings')
    await tap('benchmark')
    await page.evaluate(() => qa.step(6, 0))
    await page.evaluate(() => {
      qa.render(0.02)
      qa.render(20.08)
    })
    assert.equal(await page.evaluate(() => qa.mode), 'report')
    assert.equal(await page.evaluate(() => qa.career.races), 1)
    console.log('benchmark no XP, all checks passed')
  } finally {
    await browser.close()
  }
})()
