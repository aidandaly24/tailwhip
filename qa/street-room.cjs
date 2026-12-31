// Only After Hours events appear in this private lobby.
// Run with npm start on an in-memory local server. No sign-in is needed.
const { chromium } = require('playwright')
const assert = require('node:assert/strict')

async function main() {
  const { games } = await import('../src/party-rules.js')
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
    await press(host, 'street')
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
    for (let id=10; id<=12; id++) {
      if (id>10) await press(host, 'rule-next')
      await guest.waitForFunction(expected=>qa.net.game===expected, id)
      if (id===10) await press(guest, 'lobbycar-next')
      await host.waitForFunction(()=>qa.net.members.some(m=>m.slot===1&&m.model===1))
      await press(host, 'launch')
      await both(page=>page.waitForFunction(expected=>qa.party?.id===expected,id))
      await both(page=>page.evaluate(()=>qa.step(6.2,0)))
      await guest.keyboard.down('KeyW')
      await guest.evaluate(()=>qa.step(.1,0))
      await host.waitForFunction(()=>qa.party.pads.get(1)?.current[1]&1)
      await host.keyboard.down('KeyW')
      await host.evaluate(()=>qa.step(1.65,0))
      await host.waitForFunction(()=>qa.party.pads.get(1)?.at>1.5)
      await host.evaluate(()=>qa.step(1.46,1))
      await guest.waitForFunction(()=>qa.party.time>3.3)
      const snapshot=()=>both(page=>page.evaluate(()=>qa.party.street.line.map(c=>[c.slot,c.motor.model,Math.round(c.motor.z*100),Math.round(c.motor.v*10)])))
      const [a,b]=await snapshot()
      assert.deepEqual(a,b)
      assert(a.find(v=>v[0]===1)[1]===1)
      assert(a.every(v=>v[3]>0),JSON.stringify(a))
      await guest.evaluate(()=>qa.step(.05,1))
      if (id===12) {
        for(let i=0;i<2;i++){
          if(i)await host.evaluate(()=>qa.step(4.9,0))
          for(let j=0;j<5;j++){
            await host.evaluate(()=>qa.step(1.35,0))
            await host.keyboard.down('KeyE')
            await host.evaluate(()=>qa.step(.04,0))
            await host.keyboard.up('KeyE')
          }
          await host.evaluate(()=>qa.step(6.15,0))
        }
      }
      await host.evaluate(()=>qa.step(166,0))
      await guest.waitForFunction(()=>qa.party.ended)
      await both(page=>page.keyboard.up('KeyW'))
      const [first,second]=await both(page=>page.evaluate(()=>{
        const clock=qa.net.now
        qa.net.now=()=>qa.net.epoch+250000
        qa.tick(.03)
        qa.net.now=clock
        return {mode:qa.mode,grid:qa.party.street.line.map(({motor:m})=>[m.id,m.reason,m.wins,m.bank,Math.round(m.ended*1000)])}
      }))
      assert.equal(first.mode,'partyResult')
      assert.deepEqual(second,first)
      if(id===12)assert.equal(first.grid.find(row=>row[0]===0)[2],2)
      await press(host,'reset')
      await both(page=>page.waitForFunction(()=>qa.mode==='lobby'&&!qa.net.epoch))
      console.log(games[id][0],'passed')
    }
    // A dropped packet must not count as leaving. The explicit leave
    // reaches the host via the regular room membership snapshot.
    await press(host,'launch')
    await both(page=>page.waitForFunction(()=>qa.party?.id===12))
    await both(page=>page.evaluate(()=>qa.step(6.2,0)))
    await guest.evaluate(()=>qa.net.close())
    await host.waitForFunction(()=>qa.net.members.length===1)
    const departure=await host.evaluate(()=>{
      qa.step(3,0)
      return qa.party.street.line.map(c=>c.motor.reason)
    })
    assert.deepEqual(departure,[0,9])
    console.log('Street room departure passed')
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
