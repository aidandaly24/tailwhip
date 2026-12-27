const { chromium } = require('playwright')
const assert = require('node:assert/strict')

async function run(browser, phone) {
  const viewport = phone ? { width: 393, height: 690 } : { width: 1440, height: 810 }
  const page = await browser.newPage({
    viewport,
    deviceScaleFactor: phone ? Number(process.env.DPR || 2) : 1,
    hasTouch: phone,
    isMobile: phone,
    reducedMotion: phone ? 'reduce' : 'no-preference',
    ignoreHTTPSErrors: Boolean(process.env.CODEX_PROXY_CERT),
  })
  page.setDefaultTimeout(120000)
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  const button = (name) => page.locator('[data-action="' + name + '"]').first()
  const press = (name) => (phone ? button(name).tap() : button(name).click())
  const inspect = () =>
    page.evaluate(() => {
      qa.render(0.05)
      const { karts, camera } = qa.view
      const models = []
      karts[0].parent.traverseVisible((g) => {
        const m = g.userData
        if (!m.standing) return
        const projected = m.boots.map((foot) => {
          const p = foot.getWorldPosition(foot.position.clone()).project(camera)
          return [((1 + p.x) * innerWidth) / 2, ((1 - p.y) * innerHeight) / 2]
        })
        models.push({ id: m.species, suit: m.style, boots: projected })
      })
      const driver = karts[0].userData.avatar.userData
      return {
        angle: camera.position.toArray(),
        cars: karts.filter((g) => g.visible).length,
        secret: !!driver.helmet?.visible && !driver.head.visible,
        models,
        paint: qa.settings.color,
        selected: qa.settings.character,
      }
    })
  const snap = async (name) => {
    await page.evaluate(async () => {
      await new Promise(requestAnimationFrame)
      qa.view.resize()
    })
    const state = await inspect()
    const { width, height } = page.viewportSize()
    await page.screenshot({ path: 'qa/suits-' + name + '.png', animations: 'disabled' })
    console.log(name, state.models[0]?.id, state.models[0]?.suit)
    assert.deepEqual(errors, [])
    assert.equal(state.models.length, 1)
    assert.equal(state.cars, 0)
    const roster = await page.locator('.roster').boundingBox()
    for (const [x, y] of state.models[0].boots) {
      assert(x > 0 && x < width && y > 0 && y < height)
      assert(x < roster.x || x > roster.x + roster.width || y < roster.y, JSON.stringify({ x, y, roster }))
    }
    return state
  }
  await page.addInitScript(
    (xp) => {
      if (!localStorage.apexCareerV1)
        localStorage.apexCareerV1 = JSON.stringify({
          career: { xp, races: 8, stars: [3, 0, 2, 1] },
          settings: { character: 0, color: 4, music: false, quality: 'high' },
          fresh: [],
        })
    },
    phone ? 2500 : 0,
  )
  await page.goto((process.env.URL || 'http://localhost:' + (process.env.QA_PORT || 4173)) + '/?qa')
  await page.waitForSelector('body[data-ready]', { state: 'attached' })
  await press('garage')
  await press('category-outfit')
  const team = await snap(phone ? 'phone' : 'desktop')
  assert.equal(team.models[0].id, 0)
  assert.equal(team.models[0].suit, 0)
  assert.equal(team.paint, 4)
  assert.equal(await page.locator('.build .swatch').count(), 0)
  if (phone) {
    for (let i = 1; i <= 3; i++) {
      await press('kit-' + i)
      assert.equal((await inspect()).models[0].suit, i)
      assert.equal(await button('kit-' + i).getAttribute('aria-pressed'), 'true')
    }
    await press('turn-left')
    assert.notDeepEqual((await inspect()).angle, team.angle)
    await press('turn-right')
    assert.deepEqual((await inspect()).angle, team.angle)
    await press('driver-1')
    await page.setViewportSize({ width: 320, height: 568 })
    assert.equal((await snap('compact')).models[0].id, 1)
    await press('kit-2')
    await press('driver-5')
    await page.setViewportSize({ width: 844, height: 390 })
    await snap('wide')
    await page.setViewportSize({ width: 393, height: 852 })
    await snap('tall')
    await press('driver-8')
    const mystery = await inspect()
    assert.equal(mystery.models.length, 0)
    assert.equal(mystery.cars, 1)
    assert(mystery.secret)
    await press('driver-0')
    assert.equal((await inspect()).models[0].suit, 2)
  } else {
    assert(await button('kit-1').isDisabled())
    await page.keyboard.press('ArrowRight')
    assert.notDeepEqual((await inspect()).angle, team.angle)
    await page.keyboard.press('ArrowLeft')
    assert.deepEqual((await inspect()).angle, team.angle)
    await page.mouse.move(770, 370)
    await page.mouse.down()
    await page.mouse.move(1220, 370)
    await page.mouse.up()
    assert.notDeepEqual((await snap('side')).angle, team.angle)
    await press('driver-4')
    const preview = await snap('locked')
    assert.equal(preview.models[0].id, 4)
    assert.equal(preview.selected, 0)
    await press('driver-0')
  }
  await press('category-body')
  assert.equal((await inspect()).models.length, 0)
  assert.equal((await inspect()).cars, 1)
  await press('color-6')
  assert.equal((await inspect()).paint, 6)
  await press('category-outfit')
  assert.equal((await inspect()).models.length, 1)
  await press('home')
  assert.equal((await inspect()).models.length, 0)
  assert.equal((await inspect()).cars, 1)
  assert.deepEqual(errors, [])
  await page.close()
}
;(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || chromium.executablePath(),
    args: [
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
    ],
    proxy:
      process.env.URL && (process.env.HTTPS_PROXY || process.env.https_proxy)
        ? { server: process.env.HTTPS_PROXY || process.env.https_proxy }
        : undefined,
  })
  try {
    await run(browser, true)
    await run(browser, false)
    console.log('Suit fitting, turn controls, paint, locks and exit passed')
  } finally {
    await browser.close()
  }
})()
