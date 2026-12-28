// The same five miniature circuits follow two routes. Keep the pin coordinates
// and the road in the same viewBox so a phone rotation never moves a stop off land.
const landscape = [[134,297],[361,160],[592,329],[818,154],[1056,297]]
const portrait = [[126,134],[388,242],[124,397],[396,532],[139,676]]
const stamps = (n,draw) => Array.from({ length:n }, (_, i)=>draw(i)).join('')
const use = (id,x,y,k=1) => `<use href="#is-${id}" transform="translate(${x} ${y}) scale(${k})"/>`
const tree = (x,y,k) => use("tree",x,y,k)
function art() {
  return `<defs>
    <linearGradient id="is-grass" x2="0" y2="1"><stop stop-color="#d3ec65"/><stop offset="1" stop-color="#47b780"/></linearGradient>
    <linearGradient id="is-ice" x2="0" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="#71cffd"/></linearGradient>
    <g id="is-cloud" fill="#e2fcff"><ellipse rx="62" ry="13"/><circle cx="-20" cy="-12" r="19"/><circle cx="9" cy="-19" r="24"/><circle cx="32" cy="-9" r="16"/></g>
    <g id="is-tree"><path stroke="#71462f" stroke-width="7" d="M0 2v-23"/><path fill="#107562" d="M0-54L-19-8Q0-2 19-8L9-24h5Z"/><path fill="#22ae70" d="M0-54L-17-19L1-26L9-22Z"/><path fill="#beff95" d="M0-54L-10-34L0-39L5-36Z"/></g>
    <g id="is-base">
      <ellipse cy="18" rx="129" ry="44" fill="#03275e" opacity=".42"/>
      <ellipse cy="9" rx="127" ry="40" fill="#53efff" stroke="#c4ffff" stroke-width="3"/>
      <path fill="#82533f" d="M-116-5v14Q-109 43 0 44Q106 40 116 8V-7Z"/>
      <ellipse cy="-6" rx="117" ry="42" fill="#ffe3a2"/>
      <ellipse cy="-12" rx="111" ry="40" fill="url(#is-grass)"/>
    </g>
    <g id="is-peak"><path d="M-73 0L-7-112Q1-127 9-112L75 0Z" fill="#4987bf"/><path d="M-73 0L0-119L-4-37L-31 0Z" fill="#92cbeb"/><path d="M-40-56L-7-112Q1-127 9-112L41-56L19-73L12-53L-4-72L-18-59L-19-72Z" fill="#fff"/><path d="M0-118L9-111L41-56L19-73L12-53L2-74Z" fill="#cceeff"/></g>
    <g id="is-0">${use('base',0,0)}${use('peak',38,-32,.83)}${use('peak',-30,-26,1.03)}
      <ellipse rx="97" ry="22" fill="url(#is-ice)" cy="-22"/>
      ${tree(-78,-12,1)}${tree(-57,-2,.72)}${tree(76,-17,1.2)}${tree(94,-8,.7)}
      <path d="M-43-16v-27l26-18 26 18v27Z" fill="#ee7d30"/><path d="M9-16h36v-27H9Z" fill="#97412c"/><path d="M-52-40L-17-69H23L54-40H8L-17-58L-43-40Z" fill="#f74323"/>
      <path d="M-53-43L-18-70H26L56-43H43L23-60H-16L-40-43Z" fill="white"/><path fill="#fff49b" d="M-24-38h13v22h-13ZM17-36h8v10h-8ZM30-36h8v10h-8Z"/>
      <path d="M-108-92Q-30-129 100-105" stroke="#163151" stroke-width="3" fill="none"/>
      <path d="M57-109v11" stroke="#14244d" stroke-width="4"/><rect x="42" y="-100" rx="6" width="30" height="22" fill="#ff451c"/><path d="M44-96h26v9H44Z" fill="#203857"/>
    </g>
    <g id="is-blossom"><path d="M0 0v-34l-14-9M0-20l19-16" stroke="#7a4051" stroke-width="7" fill="none"/>
      ${stamps(7,i=>`<circle cx="${23*Math.cos(i)}" cy="${-45+16*Math.sin(i)}" r="17" fill="${i<4?'#ec5c99':'#ffb3db'}"/>`)}<circle cy="-50" r="21" fill="#ff92bc"/></g>
    <g id="is-1">${use('base',0,0)}<circle cx="-23" cy="-82" r="54" fill="#ffb146"/>
      ${use('blossom',-74,-25,.92)}${use('blossom',74,-17,1.1)}
      <path stroke="#741d39" stroke-width="5" d="M0-90v-64"/><circle cy="-146" r="7" fill="#ffd53c"/>
      ${stamps(3,i=>`<g transform="translate(0 ${-20-34*i}) scale(${1-i*.105})"><path d="M-42 0v-44H42V0" fill="#d52d2a"/>
      ${stamps(5,j=>`<path d="M${j*15-34} -25h9v19h-9Z" fill="#ffd478"/>`)}
      <path d="M-64-40Q-35-31 0-65Q35-31 64-40L46-25H-46Z" fill="#293056" stroke="#ffb939" stroke-width="3"/></g>`)}
      ${use('blossom',-49,2,.74)}<path d="M35-6v-52M69-6v-52M20-55h64M25-43h54" stroke="#ee482e" stroke-width="9"/><path d="M17-62Q48-53 88-62" stroke="#31204b" stroke-width="7" fill="none"/>
    </g>
    <g id="is-coral" stroke-linecap="round" fill="none" stroke-width="10" stroke="#ff5873"><path d="M0 0v-50M0-17q-22 0-22-17M0-25q18 0 18-18"/></g>
    <g id="is-2">${use('base',0,0)}<ellipse rx="111" cy="-10" ry="37" fill="#27acc3"/>
      <path d="M-86-14a86 86 0 1 1 172 0q-86 35-172 0" fill="#3addde" stroke="#ddfffb" stroke-width="5"/>
      <path d="M-74-22a74 74 0 0 1 148 0q-74 24-148 0" fill="#1462a6"/><path d="M-64-36q8-28 38-38" stroke="#eaffff" stroke-width="9" stroke-linecap="round" fill="none"/>
      <path d="M-56-53Q-24-48-10-57L0-53L15-58L61-70L24-33L10-31Q8-9 44-6Q10 0-5-29Z" fill="#92f9ff"/><path d="M-46-48Q0-88 45-58L12-41L-3-35Z" fill="#4373ed"/>
      ${use('coral',-71,-5,1.1)}${use('coral',69,-8,.85)}
      ${stamps(6,i=>`<circle cx="${40+i*8}" cy="${-57-i*13}" r="${3+i%3}" stroke="#b4ffff" stroke-width="2" fill="#78dfff"/>`)}
    </g>
    <g id="is-balloon">
      <path d="M-19-38L-8-10h16L19-38" fill="none" stroke="#4b496a" stroke-width="3"/>
      <path d="M-9-34Q-41-58-41-86a41 41 0 0 1 82 0Q41-58 9-34Z" fill="currentColor"/>
      <path d="M-6-34Q-23-60-23-88Q-22-116 0-127Q22-116 23-88Q23-60 6-34Z" fill="#fff3d5"/>
      <path d="M-2-34Q-14-85 0-127Q14-85 2-34Z" fill="currentColor"/>
      <path fill="#e38938" d="M-12-18h24L8-4H-8Z"/><path fill="#844851" d="M-12-19h24v4h-24Z"/>
    </g>
    <g id="is-3">${use('base',0,0)}${use('cloud',-64,-23,1)}${use('cloud',62,-19,.94)}
      <g color="#884fff">${use('balloon',-71,-51,.55)}</g><g color="#ff5631">${use('balloon',-11,-14,1.06)}</g><g color="#ffb023">${use('balloon',65,-39,.77)}</g>
      ${use('cloud',-36,-4,.67)}
    </g>
    <g id="is-4">${use('base',0,0)}<ellipse cy="-12" rx="112" ry="37" fill="#5454b7"/>
      <circle cy="-76" r="65" fill="#ff648a"/>
      ${[2,4,3,6,4,5,2].map((n,j)=>`<g transform="translate(${j*27-81} -20)"><rect x="-15" y="-${n*18}" width="30" height="${n*18}" fill="#232854" stroke="${j%2?'#f06dff':'#51dffa'}" stroke-width="3"/>
      ${stamps(n,i=>`<path d="M-8 -${i*18+12}h6v6h-6ZM3 -${i*18+12}h6v6H3Z" fill="${i%2?'#ffe4ae':'#6feaff'}"/>`)}</g>`).join('')}
      <path d="M-62 1v-47M62 1v-47M-110-10Q-61-35-62-43Q0 18 62-43Q70-27 110-10" stroke="#fd56c5" stroke-width="6" fill="none"/><path d="M-104-9H104" stroke="#88ffff" stroke-width="7"/>
    </g>
  </defs>`
}
function route(points,w,h,progress,orientation) {
  const segments = points.slice(1).map(([x,y],i)=>{
    const [a,b]=points[i]
    const d=orientation==='wide' ? `M${a} ${b}C${a+133} ${b+90} ${x-120} ${y+91} ${x} ${y}` :
    `M${a} ${b}C${a+(a>x?-116:125)} ${b+122} ${x+(a>x?-114:104)} ${y-110} ${x} ${y}`
    return `<path d="${d}" fill="none" stroke="${i<progress?'#ffd45a':'#b5e6f6'}" stroke-dasharray="5 16" stroke-width="8" stroke-linecap="round"/>`
  }).join('')
  return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" class="${orientation}" aria-hidden="true">
    ${segments}${points.map(([x,y],i)=>use(i,x,y,orientation==='wide'?.93:.81)).join('')}</svg>`
}
export function islands(progress) {
  return `<svg class="island-defs" width="0" height="0" aria-hidden="true">${art()}</svg>`+
    route(landscape,1200,480,progress,'wide')+route(portrait,520,800,progress,'tall')
}
