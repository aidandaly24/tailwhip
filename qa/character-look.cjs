// Local visual regression against the built game's HDRI, lighting, tracks and camera.
// npm run build && npm start, then CHROME=/path/to/chrome node qa/character-look.cjs after
// Use "portraits" instead of "after" to regenerate public/crew.webp. Set PORT for alternate local servers.
const { chromium } = require('playwright')
const { buildSync } = require('esbuild')
const { writeFileSync } = require('node:fs')
const stem = process.argv[2] || 'new'

const js = buildSync({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
  import * as T from 'three'
  import {sculpture,finish} from './src/characters.js'
  import {createView} from './src/view.js'
  import {driver} from './src/sim.js'
  import {HDRLoader} from 'three/examples/jsm/loaders/HDRLoader.js'
  window.board=async function(portraits){
   const renderer=new T.WebGLRenderer({antialias:true,alpha:portraits})
   const scene=new T.Scene()
   const hdr=await new HDRLoader().loadAsync('/sun.hdr')
   scene.environment=new T.PMREMGenerator(renderer).fromEquirectangular(hdr).texture
   scene.environmentIntensity=.63
   scene.background=new T.Color(0x17203a)
   scene.add(new T.HemisphereLight(0xdfedff,0xffa584,.71))
   const key=new T.DirectionalLight(0xffefca,3.2);key.position.set(-2,3,-3);scene.add(key)
   const rim=new T.DirectionalLight(0xffcaf0,2.2);rim.position.set(3,1,3);scene.add(rim)
   renderer.toneMapping=T.ACESFilmicToneMapping
   if(portraits){
     const guests=${Boolean(process.env.GUESTS)}
     const legends=${Boolean(process.env.LEGENDS)}
     const size=legends?160:guests?192:240, first=legends?12:guests?10:0, last=legends?17:guests?12:10
     renderer.setSize(size,size)
     const sheet=document.createElement('canvas')
     sheet.width=(last-first)*size
     sheet.height=size*4
     const ctx=sheet.getContext('2d')
     const camera=new T.OrthographicCamera(-.5,.5,.5,-.5,.1,20)
     camera.position.set(0,0,-5)
     camera.lookAt(0,0,0)
     scene.background=null
     renderer.setClearColor(0,0)
     const point=new T.Vector3()
     for(let style=0;style<4;style++)for(let i=first;i<last;i++){
       const mesh=new T.Mesh(sculpture(i,false,style),finish)
       mesh.rotation.set(-.037,-.185,0)
       mesh.updateMatrix()
       const bounds=new T.Box3()
       const attr=mesh.geometry.getAttribute('position')
       for(let j=0;j<attr.count;j++)bounds.expandByPoint(point.fromBufferAttribute(attr,j).applyMatrix4(mesh.matrix))
       const extent=bounds.getSize(new T.Vector3())
       const scale=.946/Math.max(extent.x,extent.y)
       mesh.scale.setScalar(scale)
       mesh.position.copy(bounds.getCenter(new T.Vector3())).multiplyScalar(-scale)
       scene.add(mesh)
       renderer.render(scene,camera)
       ctx.drawImage(renderer.domElement,(i-first)*size,style*size)
       scene.remove(mesh)
       mesh.geometry.dispose()
     }
     renderer.dispose()
     renderer.forceContextLoss()
     return sheet.toDataURL('image/webp',.92)
   }
   renderer.setSize(1900,760)
   const camera=new T.OrthographicCamera(-3.125,3.125,1.25,-1.25,.1,22)
   camera.position.set(0,.1,-5)
   camera.lookAt(0,.1,0)
   for(let i=0;i<10;i++){
     let mesh=new T.Mesh(sculpture(i,${Boolean(process.env.LOW)},${Number(process.env.LOOK) || 0}),finish)
     mesh.rotation.y=${process.env.REAR ? 3.04 : -0.31}
     mesh.position.set((2-i%5)*1.25,i<5?.625:-.625,0)
     if(i===6||i===9)mesh.scale.setScalar(.87)
     scene.add(mesh)
   }
   renderer.render(scene,camera)
   console.log(JSON.stringify(renderer.info.render))
   const image=renderer.domElement.toDataURL('image/png')
   renderer.dispose();renderer.forceContextLoss()
   return image
  }
  window.hero=async function(){
   const view=await createView(document.body,{quality:'high',character:${Number(process.env.DRIVER) || 0},color:${Number(process.env.DRIVER) || 0},blur:true,cam:0},()=>{},()=>{})
   const cars=Array.from({length:8},(_,i)=>driver(i))
   window.shot=(mode)=>{
    view.draw({mode,cars,time:1.81,dt:.016,ranking:cars,podium:1.35,angle:0})
    console.log('frame',mode,view.renderer.userDataStats?.calls)
   }
  }
 `,
  },
  bundle: true,
  write: false,
}).outputFiles[0].text
;(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || '/tmp/chromium',
    args: [
      '--no-sandbox',
      '--renderer-process-limit=1',
      '--js-flags=--max-old-space-size=384',
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--disable-dev-shm-usage',
    ],
  })
  const errors = []
  try {
    const p = await browser.newPage({ viewport: { width: 1350, height: 780 } })
    p.on('console', (m) => {
      console.log(m.text().slice(0, 1400))
      if (m.type() === 'error') errors.push(m.text())
    })
    p.on('pageerror', (e) => errors.push(e.message))
    await p.goto('http://localhost:' + (process.env.PORT || 4173) + '/app.css')
    await p.setContent('<style>*{margin:0;padding:0}canvas{width:100vw;height:100vh}</style><body></body>')
    await p.addScriptTag({ content: js })
    if (stem === 'portraits') {
      const data = await p.evaluate(() => board(true))
      if (!data.startsWith('data:image/webp;base64,') || errors.length)
        throw Error('Could not render WebP: ' + errors)
      writeFileSync(process.env.LEGENDS ? 'public/legends.webp' : process.env.GUESTS ? 'public/guests.webp' : 'public/crew.webp', Buffer.from(data.split(',')[1], 'base64'))
      return
    }
    if (!process.env.WORLD) {
      const data = await p.evaluate(() => board())
      writeFileSync('qa/' + stem + '-heads.png', Buffer.from(data.split(',')[1], 'base64'))
    }
    if (!process.env.HEADS) {
      await p.evaluate(() => hero())
      for (const name of ['home', 'race', 'results']) {
        await p.evaluate((n) => shot(n), name)
        await p.screenshot({ path: 'qa/' + stem + '-' + name + '.png' })
      }
    }
    if (errors.length) throw Error(errors.join('\n'))
  } finally {
    await browser.close()
  }
})()
