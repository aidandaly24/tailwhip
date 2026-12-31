// Offline only. Run from the repo root with Playwright and Chromium installed.
// CHROME can point to an existing browser. No car previews need WebGL at runtime.
import { build } from 'esbuild'
import { chromium } from 'playwright'
import { mkdir, writeFile } from 'node:fs/promises'

const gallery = await build({
  stdin: {
    contents: `import * as T from 'three'
      import { sportsCar } from './src/supercars.js'
      window.studio = { T, sportsCar }`,
    resolveDir: process.cwd(),
  },
  platform: 'browser', bundle: true, format: 'iife', write: false,
})
const browser = await chromium.launch({
  executablePath: process.env.CHROME || chromium.executablePath(),
  args: ['--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--ignore-gpu-blocklist'],
})
try {
  const page = await browser.newPage()
  await page.addScriptTag({ content: gallery.outputFiles[0].text })
  const cards = await page.evaluate(() => {
    const { T, sportsCar } = window.studio
    const width = 576, height = 264, supersample = 2
    const renderer = new T.WebGLRenderer({ alpha:true, antialias:true, preserveDrawingBuffer:true })
    renderer.setSize(width*supersample, height*supersample)
    renderer.setClearColor(0,0)
    renderer.toneMapping = T.NeutralToneMapping
    renderer.toneMappingExposure = 1.1
    const scene = new T.Scene(), studio = new T.Scene()
    studio.background = new T.Color(0x394661)
    const box = (x,y,z,w,h,power) => {
      const light = new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({
        color:new T.Color().setRGB(...power), side:T.DoubleSide,
      }))
      light.position.set(x,y,z)
      light.lookAt(0,0,0)
      studio.add(light)
    }
    box(-5,6,-3,7,2.4,[6,6,6])
    box(-5,.7,3,6,.56,[1.5,2.1,3.6])
    box(2,5,4,11,1.7,[6.5,8,12])
    box(5,3,-4,4.3,2,[2.9,2.6,2.4])
    box(1,-3,-5,7,1.3,[1.2,1.4,2])
    scene.environment = new T.PMREMGenerator(renderer).fromScene(studio,.016,.1,50).texture
    scene.environmentIntensity = .83
    scene.add(new T.HemisphereLight(0xf5f7ff,0x44314d,.61))
    for(const [x,y,z,intensity,color] of [[-5,6,-3,2.35,0xfff5eb],[3,4,6,3.2,0xc4dfff],[-4,1,3,1.2,0x98beff]]){
      const light = new T.DirectionalLight(color,intensity)
      light.position.set(x,y,z)
      scene.add(light)
    }
    const camera = new T.PerspectiveCamera(26,width/height,.1,60)
    const frame = document.createElement('canvas')
    frame.width = width
    frame.height = height
    const ctx = frame.getContext('2d')
    ctx.imageSmoothingQuality = 'high'
    return [[-6.8,2.7,-5.5],[-7.3,2.64,5.5],[-7,3,-4.65]].map(([x,y,z],id) => {
      const car = sportsCar(id)
      car.shadow.visible = false
      for(const child of car.body.children) if(child.userData.keep) child.visible = false
      car.update({v:0,steer:.45},0,true)
      scene.add(car.root)
      camera.position.set(x,y,z)
      camera.lookAt(0,.59,0)
      renderer.render(scene,camera)
      // Fit the visible pixels, so the rear wing and the open cockpit fill
      // the same footprint even when their bodywork changes.
      const w = width*supersample, h = height*supersample
      const gl = renderer.getContext(), pixels = new Uint8Array(w*h*4)
      gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
      let x0=w,x1=0,y0=h,y1=0
      for(let j=0;j<h;j++) for(let i=0;i<w;i++) if(pixels[(j*w+i)*4+3]>8){
        x0=Math.min(i,x0); x1=Math.max(i,x1); y0=Math.min(j,y0); y1=Math.max(j,y1)
      }
      if(x0<2||y0<2||x1>=w-2||y1>=h-2||x0>=x1) throw Error('Check framing of model '+id)
      const scale=Math.min((width-8)/(x1-x0),(height-10)/(y1-y0))
      ctx.clearRect(0,0,width,height)
      ctx.drawImage(renderer.domElement,(width-(x0+x1)*scale)/2,height-5-(h-y0)*scale,w*scale,h*scale)
      scene.remove(car.root)
      return frame.toDataURL('image/webp',.9)
    })
  })
  await mkdir('public/cars',{recursive:true})
  for(const [i,name] of ['viper-gt','phantom','riptide'].entries()){
    if(!cards[i].startsWith('data:image/webp;base64,')) throw Error('Expected WebP')
    await writeFile('public/cars/'+name+'.webp',Buffer.from(cards[i].split(',')[1],'base64'))
  }
} finally {
  await browser.close()
}
