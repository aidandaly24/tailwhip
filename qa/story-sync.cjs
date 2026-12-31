// Simulate changing devices without opening Account again. The fixture owns
// the local mock identity and in-memory save. No game service or mail is used.
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const fixture = require('./account-fixture.cjs')

async function main() {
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
  const service = await fixture()
  const errors = []
  async function open(width, height, phone) {
    const page = await browser.newPage({
      viewport: { width, height },
      isMobile: phone,
      hasTouch: phone,
    })
    page.on('pageerror', (e) => errors.push(e.message))
    page.setDefaultTimeout(70000)
    await page.goto(service.base + '/?qa')
    await ready(page)
    return page
  }
  const ready = (page) => page.waitForFunction(() => window.qa && document.body.dataset.ready === '1')
  const click = (page, action) => page.locator('[data-action="' + action + '"]').click()
  const revision = (page, version) =>
    page.waitForFunction((n) => JSON.parse(localStorage.tailwhipAccountV2 || '{}').revision >= n, version)
  async function submit(page, fields) {
    for (const [name, value] of Object.entries(fields))
      await page.locator('#account-form [name="' + name + '"]').fill(value)
    await page.locator('#account-form button').click()
  }
  function progress(page) {
    return page.evaluate(() => {
      const p = qa.career
      return {
        tour: p.tour || 0,
        badges: p.badges || 0,
        turbo: p.records[0][4] ?? null,
        elite: p.records[0][5] ?? null,
        races: p.races,
        xp: p.xp,
        revision: JSON.parse(localStorage.tailwhipAccountV2).revision,
      }
    })
  }
  async function roundTrip(from, to, races) {
    await revision(from, races + 1)
    const saved = await progress(from)
    assert.equal(saved.races, races)
    await to.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    await revision(to, saved.revision)
    assert.deepEqual(await progress(to), saved)
    assert.equal(await to.locator('[data-action=cloud-remote]').count(), 0)
  }
  try {
    const a = await open(800, 473, false)
    const b = await open(390, 781, true)
    const account = { email: 'story@example.test', password: 'two-browser-fixture' }
    await click(a, 'sync')
    await click(a, 'cloud-tosignup')
    await submit(a, account)
    await a.locator('[name=otp]').waitFor()
    await submit(a, { otp: service.code() })
    await revision(a, 1)
    await click(a, 'home')
    await click(b, 'sync')
    await submit(b, account)
    await revision(b, 1)
    await click(b, 'home')
    for (const [page, other, chapter] of [[a, b, 0], [b, a, 1]]) {
      await click(page, 'story')
      await click(page, 'volume-0')
      await click(page, 'chapter-' + chapter)
      await click(page, 'scene-skip')
      await page.evaluate(() => {
        qa.auto()
        qa.step(310, 0)
      })
      assert.equal((await progress(page)).tour, chapter + 1)
      await roundTrip(page, other, chapter + 1)
      await click(page, 'scene-skip')
      await click(page, 'world')
      await click(page, 'home')
    }
    for (const [page, other, level, column, races] of [[a, b, 3, 'turbo', 3], [b, a, 4, 'elite', 4]]) {
      await page.evaluate((level) => {
        qa.settings.track = 0
        qa.settings.level = level
        qa.start()
        qa.auto()
        qa.step(310, 0)
      }, level)
      while (await page.locator('.reveal').count()) await click(page, 'collect')
      if (await page.locator('.film').count()) await click(page, 'film-stop')
      assert((await progress(page))[column] > 0)
      await roundTrip(page, other, races)
      await click(page, 'home')
    }
    const saved = await progress(a)
    assert.equal(saved.tour, 2)
    assert.equal(saved.races, 4)
    assert(saved.turbo && saved.elite)
    for (const page of [a, b]) {
      await page.reload()
      await ready(page)
      assert.deepEqual(await progress(page), saved)
    }
    assert.deepEqual(errors, [])
    console.log('Two chapters, XP and both new records synced without reopening Account and survived reloads')
  } finally {
    service.stop()
    await browser.close()
  }
}
main().catch((e) => {
  console.error(e)
  process.exit(1)
})
