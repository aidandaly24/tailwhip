// Tail Battle controls and private matches with a desktop host and touch guest.
// Run with npm start on an in-memory local server. No sign-in is needed.
const { chromium } = require('playwright')
const assert = require('node:assert/strict')

async function main() {
  const { battleId } = await import('../src/party-rules.js')
  const url = 'http://localhost:' + (process.env.QA_PORT || 4173) + '/?qa&portable'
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
  const press = (page, key) =>
    page
      .locator('[data-action="' + key + '"]')
      .first()
      .click()
  async function open(path, phone = false) {
    const page = await browser.newPage({
      viewport: phone ? { width: 390, height: 740 } : { width: 1180, height: 690 },
      isMobile: phone,
      hasTouch: phone,
    })
    page.on('pageerror', (e) => errors.push(e.message))
    page.setDefaultTimeout(65000)
    await page.goto(path)
    await page.waitForFunction(() => window.qa && document.body.dataset.ready === '1')
    return page
  }
  try {
    const phone = await open(url + '&party=battle', true)
    assert.equal(await phone.locator('.battle-card').getAttribute('aria-pressed'), 'true')
    for (const viewport of [
      { width: 740, height: 366 },
      { width: 320, height: 553 },
      { width: 390, height: 735 },
    ]) {
      await phone.setViewportSize(viewport)
      await phone.evaluate(() => new Promise(requestAnimationFrame))
      for (const action of ['partyrun', 'partyhost']) {
        const bounds = await phone.locator('[data-action="' + action + '"]').boundingBox()
        assert(bounds.y >= 0 && bounds.y + bounds.height <= viewport.height, action + ' is off screen')
      }
    }
    await press(phone, 'partyrun')
    await phone.evaluate(() => qa.step(6.35))
    assert.equal(await phone.locator('#battle-watch').isVisible(), false)
    assert.equal(await phone.locator('.tail-meter svg').count(), 3)
    assert(await phone.evaluate(() => qa.party.target.battle.weapon > 0))
    await phone.locator('.fire').tap()
    await phone.evaluate(() => qa.step(0.05))
    assert.equal(await phone.evaluate(() => qa.party.target.stats.uses), 1)
    const cdp = await phone.context().newCDPSession(phone)
    const button = await phone.locator('[data-key="ArrowRight"]').boundingBox()
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: button.x + button.width / 2, y: button.y + button.height / 2, id: 1 }],
    })
    await phone.evaluate(() => qa.step(0.18, 0))
    assert(await phone.evaluate(() => qa.input > 0.8 && qa.cars[0].steer > 0.65))
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await phone.evaluate(() => qa.step(0.31))
    assert(await phone.evaluate(() => qa.input === 0 && Math.abs(qa.cars[0].steer) < 0.02))
    await press(phone, 'pause')
    assert.equal(await phone.evaluate(() => qa.mode), 'paused')
    await press(phone, 'pause')
    await phone.evaluate(() => {
      const b = qa.party.target.battle
      b.tails = 0
      b.out = Math.round(qa.party.time * 1000)
      qa.step(0.02)
    })
    assert.equal(await phone.locator('#battle-watch').isVisible(), true)
    assert.equal(await phone.locator('.fire').isVisible(), false)
    const watched = phone.locator('#battle-watch b')
    const firstName = await watched.textContent()
    await phone.locator('[data-action="watchkart"]').tap()
    await phone.evaluate(() => qa.step(0.02))
    assert.notEqual(await watched.textContent(), firstName)
    await phone.evaluate(() => qa.step(110))
    assert.equal(await phone.evaluate(() => qa.mode), 'partyResult')
    assert.equal(await phone.evaluate(() => qa.career.partyModes), 1 << (battleId - 1))
    await press(phone, 'partyrun')
    await phone.evaluate(() => qa.step(6.3))
    assert.equal(await phone.locator('#battle-watch').isVisible(), false)
    await press(phone, 'pause')
    await press(phone, 'home')
    await phone.evaluate(() => {
      qa.render()
      qa.start('quick')
      qa.auto()
      qa.step(8)
    })
    assert(
      await phone.evaluate(() => !qa.party && qa.cars[0].v > 0 && !document.querySelector('.tail-battle')),
    )
    await phone.close()
    console.log('Phone controls, spectating, stamp and return to Quick Race passed')
    const host = await open(url + '&party=battle')
    await press(host, 'partyhost')
    await host.fill('#room-name', 'Robin')
    await press(host, 'hostroom')
    await host.waitForFunction(() => qa.net?.slot === 0)
    const guest = await open(url + '&room=' + (await host.evaluate(() => qa.net.room)), true)
    await guest.fill('#room-name', 'Alex')
    await press(guest, 'join')
    await guest.waitForFunction((id) => qa.net?.slot === 1 && qa.net.game === id, battleId)
    await host.waitForFunction(() => qa.net.members.length === 2)
    const both = (fn) => Promise.all([host, guest].map(fn))
    const progress = () => both((page) => page.evaluate(() => [qa.career.xp, qa.career.races]))
    const before = await progress()
    assert.deepEqual(await both((p) => p.locator('.votes').count()), [0, 0])
    for (const [action, n] of [
      ['launch', 8],
      ['launch', 2],
      ['rematch', 2],
    ]) {
      if (action === 'launch' && n === 2) {
        await press(host, 'bots')
        await guest.waitForFunction(() => !qa.net.fill)
      }
      const prev = await host.evaluate(() => qa.net.epoch)
      await press(host, action)
      await both((p) =>
        p.waitForFunction(
          ([old, id]) => qa.party?.id === id && qa.net.epoch !== old && qa.mode === 'race',
          [prev, battleId],
        ),
      )
      for (const result of await both((p) => p.evaluate(() => qa.cars.map((c) => c.battle.tails))))
        assert.deepEqual(result, Array(n).fill(3))
      await guest.evaluate(() => qa.step(7, 0))
      await host.waitForFunction(() => qa.party.pads.get(1)?.current[1] & 1)
      await host.evaluate(() => qa.auto(false))
      await host.keyboard.down('KeyW')
      await host.evaluate(() => qa.step(7, 0))
      await guest.waitForFunction(() => qa.party.time >= 1.2)
      // Hold the room clock here while Chromium renders both screens.
      await both((p) =>
        p.evaluate(() => {
          qa.net.now = () => qa.net.epoch + 1410
          qa.render(0.02)
        }),
      )
      assert((await both((p) => p.evaluate(() => qa.party.target.battle.weapon > 0))).every(Boolean))
      await guest.locator('.fire').tap()
      await guest.evaluate(() => qa.step(0.08, 0))
      await host.waitForFunction(() => qa.party.pads.get(1)?.current[2] === 1)
      await host.keyboard.press('KeyE')
      await host.evaluate(() => qa.step(0.1, 0))
      await guest.waitForFunction(() => qa.party.target.stats.uses === 1)
      const uses = await both((p) => p.evaluate(() => qa.party.ordered.slice(0, 2).map((c) => c.stats.uses)))
      assert.deepEqual(uses, [
        [1, 1],
        [1, 1],
      ])
      await host.keyboard.up('KeyW')
      await host.evaluate(() => {
        qa.auto()
        qa.step(110, 0)
      })
      await guest.waitForFunction(() => qa.party.ended)
      const [a, b] = await both((p) =>
        p.evaluate(() => {
          qa.net.now = () => qa.net.epoch + 109000
          qa.tick(0.03)
          delete qa.net.now
          return {
            mode: qa.mode,
            grid: qa.party.ordered.map((c) => [
              c.slot,
              Math.round(c.done * 1000),
              c.partyPoints,
              c.battle.tails,
              c.battle.out,
            ]),
            stamps: qa.career.partyModes,
          }
        }),
      )
      assert.equal(a.mode, 'partyResult')
      assert.equal(a.stamps, 1 << (battleId - 1))
      assert.deepEqual(b, a)
      assert.deepEqual(await progress(), before)
      if (n === 8) {
        await press(host, 'reset')
        await both((p) => p.waitForFunction(() => qa.mode === 'lobby' && !qa.net.epoch))
      }
      console.log(n + '-kart ' + action + ' passed')
    }
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
}
main().catch((e) => {
  console.error(e)
  process.exit(1)
})
