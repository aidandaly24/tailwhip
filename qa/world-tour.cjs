// Against the in-memory server. Use normal player buttons and speed up only
// the simulation. No localStorage edits or unlock grants are needed.
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
async function run() {
 const browser = await chromium.launch({
   executablePath: process.env.CHROME || chromium.executablePath(),
   args: ['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']
 })
 const phone=process.argv.includes('--phone')
 const page=await browser.newPage({viewport:phone?{width:390,height:844}:{width:1280,height:720},hasTouch:phone,isMobile:phone,reducedMotion:'reduce'})
 const errors=[]
 page.setDefaultTimeout(24000)
 page.on('pageerror',e=>errors.push(e.message))
 page.on('response',r=>{if(r.url().includes('/story/')&&r.status()>=400)errors.push('Missing scene audio')})
 const ready=()=>page.waitForFunction(()=>window.qa&&document.body.dataset.ready==='1',null,{timeout:90000})
 const button=a=>page.locator('[data-action="'+a+'"]').first()
 const press=async a=>phone?button(a).tap():button(a).click()
 const render=()=>page.evaluate(()=>qa.step(0,1))
 const progress=()=>page.evaluate(()=>[qa.career.tour||0,qa.career.journey||0,qa.career.street?.strip||0])
 try{
  await page.goto('http://localhost:'+(process.env.QA_PORT||4173)+'/?qa&portable')
  await ready()
  await press('story')
  for(let i=0;i<25;i++){
   if(i%5===0)await press('volume-'+i/5)
   await press('chapter-'+i)
   assert.equal(await page.evaluate(()=>qa.mode),'scene')
   await press('scene-skip')
   if(i>=5&&i<15){
    await press('car-'+(i%3))
    await press('partyrun')
   }
   const result=await page.evaluate(()=>{
     qa.auto(true)
     qa.step(320,0)
     return [qa.mode,qa.party?.target?.motor?.reason,document.querySelector('.screenplay footer')?.innerText]
   })
   assert.equal(result[0],'scene',i+' ended in '+result)
   assert.deepEqual((await progress()).slice(0,2),[Math.min(i+1,5),Math.max(0,i-4)])
   if(i%5===4||i===8)assert.match(result[2],/unlocked/i)
   await press('scene-skip')
   if(i%5===4){
    await render()
    console.log('Chapter '+(1+Math.floor(i/5))+' complete')
   }
  }
  await press('airstrip')
  for(let i=0;i<5;i++){
   await press('dragcup-'+i)
   await press('partyrun')
   await page.evaluate(()=>qa.step(85,0))
   assert.equal((await progress())[2],i+1)
   await press('streetback')
  }
  await press('world')
  await press('home')
  await page.reload()
  await ready()
  assert.deepEqual(await progress(),[5,20,5])
  for(let id of [10,12,13,14,15])assert.equal(await button('driver-'+id).evaluate(e=>e.classList.contains('locked')),false)
  await page.evaluate(()=>{qa.start();qa.step(6,1)})
  assert(await page.evaluate(()=>qa.cars.length===8&&!qa.party&&qa.cars.every(c=>!c.motor)))
  assert.deepEqual(errors,[])
  console.log('Saved five chapter rewards and five Airstrip Cup victories. Back to normal karts.')
 }catch(e){
  console.error(await page.evaluate(()=>[qa.mode,document.querySelector('#layer')?.innerText?.slice(0,230)]).catch(()=>null))
  console.error(errors.slice(0,5))
  throw e
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
