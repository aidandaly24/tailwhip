// Reuse one private lobby to exercise a full round of each party game.
// Run with npm start on an in-memory local server. No sign-in is needed.
const { chromium } = require('playwright')
const assert = require('node:assert/strict')

async function main() {
  const { games, battleId } = await import('../src/party-rules.js')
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
  const press = (page, key) => page.locator('[data-action="' + key + '"]').first().click()
  async function open(path) {
    const page = await browser.newPage({ viewport: { width: 800, height: 480 } })
    page.on('pageerror', (e) => errors.push(e.message))
    page.setDefaultTimeout(65000)
    await page.goto(path)
    await page.waitForFunction(() => window.qa && document.body.dataset.ready === '1')
    return page
  }
  try {
    const host = await open(url)
    await press(host, 'party')
    await press(host, 'pickparty-1')
    await press(host, 'partyhost')
    await host.fill('#room-name', 'Robin')
    await press(host, 'hostroom')
    await host.waitForFunction(() => qa.net?.slot === 0)
    const guest = await open(url + '&room=' + (await host.evaluate(() => qa.net.room)))
    await guest.fill('#room-name', 'Alex')
    await press(guest, 'join')
    await guest.waitForFunction(() => qa.net?.slot === 1)
    await host.waitForFunction(() => qa.net.members.length === 2)
    const both = (fn) => Promise.all([host, guest].map(fn))
    const progress = () => both((page) => page.evaluate(() => [qa.career.xp, qa.career.races]))
    const before = await progress()
    for (let id = 1; id <= battleId; id++) {
      if (id > 1) await press(host, 'rule-next')
      await guest.waitForFunction((expected) => qa.net.game === expected, id)
      if (id === 3) {
        await press(guest, 'director')
        await host.waitForFunction(() => qa.net.members.some((p) => p.slot === 1 && p.director))
      }
      await press(host, 'launch')
      await both((page) => page.waitForFunction((expected) => qa.party?.id === expected, id))
      await guest.evaluate(() => qa.step(6.4, 0))
      await guest.keyboard.down('KeyW')
      await guest.evaluate(() => qa.step(0.12, 0))
      await host.waitForFunction(() => qa.party.pads.get(1)?.current[1] & 1)
      await host.evaluate(() => {
        qa.auto()
        qa.step(6.6, 0)
      })
      await guest.waitForFunction(() => qa.party.time > 0.6)
      if (id === 3) {
        // Draw the live voting HUD once the host countdown has finished.
        await guest.evaluate(() => {
          const clock = qa.net.now
          qa.net.now = () => qa.net.epoch + 850
          qa.tick(0.05)
          qa.render(0.022)
          qa.net.now = clock
        })
        await press(guest, 'ballot-3')
        await guest.evaluate(() => qa.step(0.12, 0))
        await host.waitForFunction(() => qa.party.pads.get(1)?.current[8] === 3)
        const event = await host.evaluate(() => {
          qa.party.next = qa.party.time + 0.05
          qa.step(0.24, 0)
          return qa.party.event
        })
        assert.equal(event, 3)
      }
      await host.evaluate(() => qa.step(244, 0))
      await guest.waitForFunction(() => qa.party.ended)
      await guest.keyboard.up('KeyW')
      const [first, second] = await both((page) =>
        page.evaluate(() => {
          // Advance past the real-world countdown for the result screen.
          const clock = qa.net.now
          qa.net.now = () => qa.net.epoch + 50000
          qa.tick(0.03)
          qa.net.now = clock
          return {
            mode: qa.mode,
            grid: qa.party.ordered.map((c) => [
              c.slot,
              Math.round(c.d * (qa.party.id === 9 ? 100 : 1000)),
              Math.round(c.done * 1000),
              c.partyPoints,
              c.pilot,
            ]),
          }
        }),
      )
      assert.equal(first.mode, 'partyResult')
      assert.deepEqual(second, first)
      assert.deepEqual(await progress(), before)
      await press(host, 'reset')
      await both((page) => page.waitForFunction(() => qa.mode === 'lobby' && !qa.net.epoch))
      console.log(games[id][0], 'passed')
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
