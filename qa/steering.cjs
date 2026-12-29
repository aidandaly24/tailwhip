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
    await page.goto(base + '/?qa')
    await page.waitForSelector('body[data-ready]', { state: 'attached' })
    const snap = async (name) => {
      await page.screenshot({ path: 'qa/control-' + name + '.png', animations: 'disabled', timeout: 60000 })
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

    const input = () => page.evaluate(() => qa.input)
    const select = async (mode) => {
      await tap('steering-' + mode)
      assert.equal(await page.evaluate(() => qa.settings.steering), mode)
    }
    await tap('settings')
    assert.equal(await page.evaluate(() => qa.settings.steering), 'buttons')
    await select('stick')
    await snap('settings')
    await tap('home')
    await page.reload()
    await page.waitForSelector('body[data-ready]', { state: 'attached' })
    assert.equal(await page.evaluate(() => qa.settings.steering), 'stick')
    await page.evaluate(() => {
      qa.start()
      qa.step(7, 0)
      qa.cars[0].item = 'nitro'
      qa.step(0)
    })
    const drift = await pos('[data-key=Space]'),
      fire = await pos('.fire')
    for (const [x, y] of [
      [120, 258],
      [54, 592],
      [182, 487],
    ]) {
      const origin = { x, y }
      await touch('Start', origin)
      assert.equal(await input(), 0)
      await touch('Move', { x: x + 21, y: y - 18 })
      assert((await input()) > 0.16 && (await input()) < 0.72)
      await touch('Move', { x: x + 110, y: y + 4 })
      assert.equal(await input(), 1)
      await touch('Move', { x: x + 18, y: y + 5 })
      assert.equal(await input(), -1)
      await touch('Cancel')
      assert.equal(await input(), 0)
    }
    await touch('Start', { x: 240, y: 324 })
    await touch('Move', { x: 180, y: 307 })
    assert.equal(await input(), 0)
    await touch('End')
    await touch('Start', { x: 67, y: 530 })
    await touch('Move', { x: 120, y: 530 })
    await snap('stick')
    await touch('Start', { x: 120, y: 530 }, drift, fire)
    await step(0.085, 0)
    assert(await page.evaluate(() => qa.input === 1 && qa.cars[0].hopTime > 0 && qa.cars[0].boost > 1))
    await touch('End')
    await tap('pause')
    assert.equal(await page.locator('[data-action="practice-pick"]').count(), 0)
    const sound = page.getByRole('switch', { name: 'Game sound' })
    const pausedAt = await page.evaluate(() => qa.sim)
    for (const on of [false, true]) {
      await sound.tap()
      assert.equal(await sound.getAttribute('aria-checked'), String(on))
      const state = await page.evaluate(() => [
        qa.mode, qa.sim, qa.settings.sound, JSON.parse(localStorage.apexCareerV1).settings.sound,
      ])
      assert.deepEqual(state, ['paused', pausedAt, on, on])
    }
    await select('drag')
    await snap('paused')
    await tap('pause')
    await step(0.02)
    await touch('Start', { x: 276, y: 260 })
    await touch('Move', { x: 253, y: 460 })
    assert((await input()) < -0.12 && (await input()) > -0.45)
    await snap('drag')
    await touch('Move', { x: 355, y: 470 })
    assert.equal(await input(), 1)
    await touch('End')
    assert.equal(await input(), 0)
    await tap('pause')
    await select('buttons')
    await tap('pause')
    for (const [width, height] of [
      [320, 568],
      [390, 844],
      [844, 390],
      [667, 375],
    ]) {
      await page.setViewportSize({ width, height })
      await page.waitForFunction(() => qa.view.camera.aspect === innerWidth / innerHeight)
      await page.evaluate(() => {
        qa.cars[0].item = 'missile'
        qa.step(0.01)
      })
      const boxes = await page.evaluate(() =>
        ['.steering', '.speed', '.brake', '[data-key=Space]', '.fire'].map((s) => {
          const r = document.querySelector(s).getBoundingClientRect()
          return [s, r.x, r.y, r.right, r.bottom].map((v) => (typeof v === 'number' ? Math.round(v) : v))
        }),
      )
      console.log(width, boxes)
      await snap('race' + width)
      for (const [s, x, y, r, b] of boxes) assert(x >= 0 && y >= 0 && r <= width && b <= height, s)
      assert(boxes[3][3] - boxes[3][1] >= 65)
      assert(boxes[0][3] < boxes[2][1] && boxes[2][3] < boxes[3][1] && boxes[4][4] < boxes[3][2])
    }
    await tap('pause')
    await select('stick')
    await tap('pause')
    await step()
    await touch('Start', { x: 96, y: 170 })
    await touch('Move', { x: 140, y: 187 })
    assert.equal(await input(), 1)
    await touch('End')
    await touch('Start', { x: 207, y: 76 })
    await touch('Move', { x: 248, y: 76 })
    assert.equal(await input(), 0)
    await touch('End')
    console.log('Steering, persistence, release, multi-touch and hit areas passed')
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
