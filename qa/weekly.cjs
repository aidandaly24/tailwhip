const assert = require('node:assert/strict')
const playtest = require('./playtest.cjs')
const base = process.env.URL || 'http://localhost:' + (process.env.QA_PORT || 4173)
assert(['localhost', '127.0.0.1'].includes(new URL(base).hostname), 'Run this fixture on a local in-memory server')
process.env.PREFIX ||= 'weekly'

playtest(async ({ page, tap, step, collect, snap, open }) => {
  const { event } = await import('../src/weekly.js')
  const e = event()
  const layout = async (selector) => {
    const failures = await page.locator(selector).evaluateAll((nodes) =>
      nodes.filter((node) => node.scrollWidth > node.clientWidth + 1).map((node) => node.outerHTML.slice(0, 100)))
    assert.deepEqual(failures, [])
  }
  const stats = async () => {
    await tap('stats')
    await page.waitForSelector('.rally-status button:enabled')
    await layout('.panel,.rally-board,.rally-board button')
  }
  const resize = async (width, height) => {
    await page.setViewportSize({ width, height })
    await step(0, 1)
  }
  assert.equal(await page.evaluate(() => performance.getEntriesByType('resource').filter((r) => r.name.endsWith('/api/weekly')).length), 0)
  await stats()
  assert(await page.locator('.rally-copy').textContent().then((s) => s.includes(e.unit)))
  await snap('challenge')
  await tap('wraps-' + e.base)
  assert.equal(await page.locator('.wrap-list button').count(), 8)
  await snap('preview')
  await tap('wraptry-' + e.foil)
  await snap('foil')
  assert.equal(await page.evaluate(() => qa.settings.wrap), 0)
  for (const [w, h] of [[320, 568], [780, 360], [1366, 768]]) {
    await resize(w, h)
    await layout('.wrap-bay,.wrap-list button')
    await snap('preview-' + w)
  }
  await stats()
  await snap('desktop')
  await tap('home')
  await tap('garage')
  await snap('garage')
  await tap('wraps')
  await tap('wraptry-8')
  await tap('garage')
  await tap('home')
  await resize(393, 765)

  // Fill the rest of the goal with another anonymous save. No production
  // sessions or account names are used. Replaying a total must be harmless.
  const post = async (job) => {
    const res = await fetch(base + '/api/weekly', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-race-sync': '1', origin: base },
      body: JSON.stringify(job),
    })
    assert.equal(res.status, 200)
    return res.json()
  }
  const guest = { week: e.week, key: 'c'.repeat(32), points: e.cap }
  const first = await post(guest)
  assert.deepEqual(await post(guest), first)
  await post({ ...guest, key: 'd'.repeat(32), points: e.goal })

  // Exercise a real finish. Seed the week's stat so the fixture stays
  // deterministic regardless of which objective is active on the runner.
  const race = async () => {
    await page.evaluate((e) => {
      qa.start('quick')
      qa.auto()
      qa.cars[0].stats[e.stat] = e.goal
    }, e)
    await step(290, 0)
    await collect()
  }
  await race()
  if (e.stat === 'finishes') await race()
  await page.waitForSelector('[data-action="wrapwear-' + e.foil + '"]')
  assert.equal(await page.locator('.wrap-prize').count(), 2)
  await tap('wrapwear-' + e.foil)
  await snap('reward')
  assert.equal(await page.evaluate(() => qa.settings.wrap), e.foil)
  await open('/')
  assert.equal(await page.evaluate(() => qa.settings.wrap), e.foil)
  await tap('garage')
  await snap('garage-phone')
  await tap('wraps')
  await snap('equipped')
  await tap('wraptry-' + e.base)
  await tap('wrapwear-' + e.base)
  assert.equal(await page.evaluate(() => qa.settings.wrap), e.base)
  await tap('garage')
  await tap('home')
  assert.equal(await page.evaluate(() => { qa.start('trial'); return qa.cars[0].wrap }), e.base)
  await open('/?portable')
  await stats()
  assert.match(await page.locator('.rally-status').textContent(), /Offline/)
  await snap('offline')
  console.log('Weekly rally layout, local scoring, wrap preview, rewards, reload and offline fallback passed.')
}).catch((err) => {
  console.error(err)
  process.exitCode = 1
})
