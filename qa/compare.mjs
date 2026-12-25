import { readFileSync, writeFileSync } from 'node:fs'
const roster = process.argv.includes('--roster')
const shots = ['race', 'turn', 'menu'].map((shot) =>
  (roster ? ['after', 'crew'] : ['beforeGP', 'newGP']).map(
    (state) =>
      'data:image/png;base64,' + readFileSync('qa/' + state + '-' + shot + '.png').toString('base64'),
  ),
)
const file = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Tailwhip · Rendering comparison</title>
<style>
@font-face{font-family:B;src:url(data:font/woff2;base64,${readFileSync('dist/barlow.woff2').toString('base64')})}
@font-face{font-family:A;src:url(data:font/woff2;base64,${readFileSync('dist/barlow-condensed.woff2').toString('base64')});font-weight:800;font-style:italic}
*{box-sizing:border-box}body{background:#101319;color:#f8f9fb;margin:0;font:16px B,Arial,sans-serif}
main{width:min(94vw,1440px,135vh);margin:3vh auto}
header,nav,footer,.tools{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
h1{font:italic 800 clamp(34px,5.5vh,60px)/1 A,sans-serif;margin:0 auto 0 0}
span{color:#ff561e}button,a{font:15px B,sans-serif;color:white;background:#252b37;padding:10px 14px;border-radius:5px;border:0;cursor:pointer;text-decoration:none}
button:hover,a:hover{background:#38404f}button.on{background:#ff500c}
figure{margin:20px 0 14px;position:relative;width:100%;aspect-ratio:1.6;--p:42%;overflow:hidden;border-radius:7px}
img{width:100%;position:absolute;inset:0}#aft{clip-path:inset(0 0 0 var(--p))}
figure b{position:absolute;top:10px;left:10px;font:italic 800 21px A;background:#101319dd;padding:6px 14px;border-radius:4px}b.right{left:auto;right:10px}
i{position:absolute;top:0;height:100%;width:2px;left:var(--p);background:white;box-shadow:0 0 8px #0007}
i::before{content:'‹  ›';position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);background:white;color:#171c24;display:grid;place-items:center;width:42px;height:42px;border-radius:50%;font:700 22px Arial;box-shadow:0 2px 12px #0006;white-space:pre}
input{opacity:0;cursor:ew-resize;position:absolute;inset:0;width:100%;height:100%;margin:0;touch-action:none}input::-webkit-slider-thumb{appearance:none;width:1px}figure:focus-within{outline:2px solid #ff561e}
footer{justify-content:space-between}.small{font-size:14px;color:#b3bcc9}p{margin:12px 0;line-height:1.5}
@media(max-width:660px){h1{width:100%}button,a{font-size:13px;padding:9px}figure b{font-size:14px;padding:5px 10px}nav{gap:6px}i::before{width:27px;height:27px;font-size:16px}main{width:94vw}}
</style></head>
<body><main><header><h1>TAIL<span>WHIP</span></h1><nav><button>Starting grid</button><button>First straight</button><button>Kart view</button></nav></header>
<figure><img id="bef" alt="Before"><img id="aft" alt="After"><b>BEFORE</b><b class="right">AFTER</b><i></i><input type="range" aria-label="Before and after slider" min="0" max="100" value="42"></figure>
<footer><div class="small">Drag to compare &nbsp; · &nbsp; 1440 × 900 &nbsp; · &nbsp; Same camera and kart positions</div>
<div class="tools"><a id="old">Save before PNG</a><a id="latest">Save after PNG</a></div></footer>
<p id="note"></p><p class="small">${roster ? 'These screenshots compare the previous release with the new drivers and item pickups.' : 'These screenshots compare basic and upgraded rendering.'} Both sets use the same course, camera and simulation times. Race overlays are hidden.</p></main>
<script>
const shots=${JSON.stringify(shots)},tabs=[...document.querySelectorAll('nav button')],slider=document.querySelector('input'),pic=document.querySelector('figure')
const notes=${roster ? JSON.stringify(['Eight different characters start on the grid. Look for Pip’s sprout and Cinder’s horns.', 'The first row of question marks starts on the opening straight. The item shuffle begins when you drive through one.', 'Preview every driver from the menu. The trophy opens your progress and save code.']) : 'null'}||['Look under the rear tires and across the wet starting grid. The road picks up the gantry, sky and other karts.','The opening straight shows the rocky hillside, foreground trees, aerial haze and distant mountains.','Light catches the front fairing, exposed wheels and edges of the asphalt.']
function update(){pic.style.setProperty('--p',slider.value+'%');pic.querySelector('b').hidden=slider.value<14;pic.querySelector('.right').hidden=slider.value>86}
function pick(i){
 tabs.forEach((b,j)=>{b.classList.toggle('on',j===i);b.setAttribute('aria-pressed',j===i)})
 let name=['Starting-grid','First-straight','Kart-view'][i]
 document.querySelector('#bef').src=document.querySelector('#old').href=shots[i][0]
 document.querySelector('#aft').src=document.querySelector('#latest').href=shots[i][1]
 document.querySelector('#old').download=name+'-before.png'
 document.querySelector('#latest').download=name+'-after.png'
 document.querySelector('#note').textContent=notes[i]
 slider.value=42;update()
}
slider.oninput=update;tabs.forEach((b,i)=>b.onclick=()=>pick(i));pick(0)
</script></body></html>`
writeFileSync(process.argv[2] || 'Tailwhip-Comparison.html', file)
