const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const base = 'http://localhost:' + (process.env.QA_PORT || 4173)
;(async () => {
  const b = await chromium.launch({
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
  try {
    async function open(width, height, touch) {
      const p = await b.newPage({ viewport: { width, height }, hasTouch: touch })
      p.setDefaultTimeout(95000)
      p.on('pageerror', (e) => {
        errors.push(e)
        console.log(e.message)
      })
      await p.goto(base + '/?qa')
      await p.waitForSelector('body[data-ready]', { state: 'attached' })
      return p
    }
    const [a, g] = await Promise.all([open(1000, 690, false), open(390, 730, true)])
    const press = (p, k) => p.locator('[data-action="' + k + '"]').click()
    const shot = (p, id) => p.screenshot({ path: 'qa/arena-' + id + '.png' })
    for (const [i, p] of [a, g].entries()) {
      await press(p, 'pit')
      await p.waitForSelector('.pit-live i')
      await shot(p, 'hub' + i)
      await press(p, 'pit-ranked')
      await p.locator('[data-action=sync]').waitFor()
      await press(p, 'pit')
      await press(p, 'pit-profile')
      await p.fill('#pit-name', i ? 'Spokes' : 'Wheels')
      await press(p, 'pit-save')
    }
    await press(a, 'queue-casual')
    await a.waitForSelector('[data-action=warm]')
    await press(g, 'pit-rooms')
    await g.locator('[data-action^=queue-join-]').first().click()
    await a.waitForFunction(() => qa.net.members.length === 2)
    await press(a, 'vote-2')
    await press(g, 'say-1')
    await a.waitForFunction(() => qa.net.members.some((x) => x.signal))
    await shot(g, 'phone')
    await press(a, 'warm')
    assert.equal(
      await a.evaluate(() => {
        qa.step(1)
        return qa.net.warming
      }),
      true,
    )
    await g.waitForFunction(() => qa.mode === 'race')
    await a.waitForFunction(() => qa.mode === 'race' && !qa.net.warming)
    for (const p of [a, g]) {
      assert.deepEqual(await p.evaluate(() => [qa.cars.filter((c) => c.bot).length, qa.track]), [6, 2])
      await p.evaluate(() => qa.render())
    }
    await shot(a, 'intro')
    await a.waitForTimeout(5900)
    await a.evaluate(() => qa.step(1))
    await press(a, 'chat')
    await press(a, 'say-3')
    await g.waitForFunction(() => document.querySelector('#pit-signal')?.textContent.includes('GG'))
    await a.evaluate(() => {
      qa.cars.forEach((c, i) => {
        if (c.local) c.done = 90 + i
      })
      qa.render()
    })
    await g.evaluate(() => {
      qa.cars[0].done = 96
      qa.render()
    })
    await a.waitForFunction(() => qa.net.closed && qa.mode === 'results')
    await a.waitForSelector('.finish article')
    await a.evaluate(() => qa.ceremony(2))
    await a.waitForTimeout(600)
    await shot(a, 'results')
    await a.waitForFunction(() => qa.mode === 'lobby')
    assert.equal(await a.evaluate(() => qa.net.members.length), 2)
    await g.waitForFunction(() => qa.mode === 'lobby')
    await press(a, 'pit')
    await press(g, 'pit')
    assert.deepEqual(errors, [])
    console.log('Public race, vote, warmup, chat, results and automatic rematch passed.')
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
