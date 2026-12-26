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
      isMobile: !process.env.DESK,
      hasTouch: !process.env.DESK,
      deviceScaleFactor: Number(process.env.DPR || 1),
      viewport: { width: process.env.DESK ? 1120 : 393, height: process.env.DESK ? 660 : 690 },
    })
    page.on('pageerror', (err) => {
      throw err
    })
    page.on('console', (msg) => {
      if (msg.type() === 'error') console.log(msg.text())
    })
    page.setDefaultTimeout(90000)

    const desk = !!process.env.DESK,
      pre = desk ? 'desk' : 'phone'
    const tap = (k) => page.locator('[data-action="' + k + '"]').click()
    const snap = async (k) => {
      await page.screenshot({ path: 'qa/grid-' + pre + '-' + k + '.png' })
      if (['3', 'early', '2', '1'].includes(k)) {
        assert.equal(await page.locator('#rev-prompt').textContent(), '')
        assert.equal(await page.locator('#launch').getAttribute('data-phase'), 'countdown')
      }
      console.log(
        k,
        await page.evaluate(() => [
          document.querySelector('#digit')?.textContent,
          qa.cars[0]?.v,
          qa.cars[0]?.rev,
          qa.cars[0]?.startGrade,
        ]),
      )
    }
    await page.addInitScript(() => {
      window.audioLog = []
      const original = AudioContext.prototype.createBufferSource
      AudioContext.prototype.createBufferSource = function () {
        const n = original.call(this),
          start = n.start.bind(n)
        n.start = (...args) => {
          audioLog.push([n.loop && n.buffer.duration < 8 ? -1 : Math.round(n.buffer.duration), args[1] || 0])
          return start(...args)
        }
        return n
      }
    })
    await page.goto(base + '/?qa')
    await page.waitForSelector('body[data-ready]', { state: 'attached' })
    const step = (seconds) => page.evaluate((s) => qa.step(s, 1), seconds)
    await snap('menu')
    await tap('sync')
    await page.waitForFunction(() => audioLog.some(([t]) => t === 48))
    await snap('sync')
    await tap('home')
    await tap('driver-1')
    await tap('driver-0')
    assert.equal(
      await page.evaluate(() => audioLog.filter(([t]) => t === 3 || t === 45 || t === 15).length),
      0,
    )
    await page.evaluate(() => qa.start('trial'))
    await step(2.28)
    await snap('3')
    await page.waitForFunction(() => audioLog.some(([t]) => t === 40))
    const client = await page.context().newCDPSession(page)
    const held = async (on) => {
      if (desk) return on ? page.keyboard.down('w') : page.keyboard.up('w')
      const rect = await page.locator('.rev-button').boundingBox()
      await client.send('Input.dispatchTouchEvent', {
        type: on ? 'touchStart' : 'touchEnd',
        touchPoints: on ? [{ x: rect.x + rect.width * 0.5, y: rect.y + rect.height * 0.5, id: 1 }] : [],
      })
    }
    await held(true)
    await step(0.42)
    await snap('early')
    assert.equal(await page.locator('#rev-prompt').textContent(), '')
    await held(false)
    await step(0.6)
    await snap('2')
    await held(true)
    await step(0.89)
    await snap('1')
    assert.equal(await page.evaluate(() => qa.cars[0].v), 0)
    await step(0.98)
    await snap('go')
    assert.equal(await page.evaluate(() => qa.cars[0].startGrade), 2)
    assert(await page.evaluate(() => qa.cars[0].v > 5 && qa.cars[0].boost > 0))
    if (!desk) await held(false)
    await step(1.51)
    // Move to a right-hand sweeper. The start straight cannot earn purple.
    await page.evaluate(() => Object.assign(qa.cars[0], { d: 705, x: -2, v: 34, heading: 0, slide: 0 }))
    const pos = async (selector) => {
      const r = await page.locator(selector).boundingBox()
      return { x: r.x + r.width * 0.5, y: r.y + r.height * 0.5 }
    }
    const touch = (type, ...touchPoints) =>
      client
        .send('Input.dispatchTouchEvent', { type: 'touch' + type, touchPoints })
        .then(() => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => r()))))
    const drift = desk ? null : { ...(await pos('[data-key=Space]')), id: 2 }
    const right = desk ? null : { ...(await pos('[data-key=ArrowRight]')), id: 1 }
    if (desk) {
      await page.keyboard.down('d')
      await page.keyboard.down('Space')
    } else {
      await touch('Start', right)
      await touch('Start', right, drift)
    }
    await step(0.47)
    await snap('blue')
    if (desk) await page.keyboard.up('d')
    else {
      await touch('End', right)
      assert.equal(await page.evaluate(() => qa.input), 0)
    }
    await step(0.5)
    await snap('orange')
    if (desk) await page.keyboard.down('d')
    else await touch('Start', right, drift)
    await step(0.57)
    await snap('purple')
    assert.equal(await page.evaluate(() => qa.cars[0].tier), 3)
    if (desk) {
      await page.keyboard.up('Space')
      await page.keyboard.up('d')
    } else await touch('End')
    await step(0.08)
    await snap('release')
    assert(await page.evaluate(() => qa.cars[0].stats.perfect === 1 && qa.cars[0].boost > 1))
    assert.equal(await page.evaluate(() => audioLog.filter(([t]) => t === 3).length), 0)
    await page.evaluate(() => {
      const c = qa.cars[0],
        r = qa.ramps[0]
      Object.assign(c, { x: r.x, d: r.d - 0.05, boost: 0, slide: 0, heading: 0, v: 32, stun: 0 })
    })
    await step(0.11)
    await step(0.1)
    console.log('Sounds', await page.evaluate(() => audioLog))
    assert.equal(await page.evaluate(() => audioLog.filter(([t]) => t === 3).length), 1)
    console.log('launch, drift and airtime checks passed')
  } finally {
    await browser.close()
  }
})()
