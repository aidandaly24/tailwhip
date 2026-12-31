// The same five miniature circuits follow two routes. Keep the pin coordinates
// and the road in the same viewBox so a phone rotation never moves a stop off land.
const landscape = [[134,297],[361,160],[592,329],[818,154],[1056,297]]
const portrait = [[126,134],[388,242],[124,397],[396,532],[139,676]]
const stamps = (n,draw) => Array.from({ length:n }, (_, i)=>draw(i)).join('')
const use = (id,x,y,k=1) => `<use href="#is-${id}" transform="translate(${x} ${y}) scale(${k})"/>`
const tree = (x,y,k) => use("tree",x,y,k)
const stops=[
  [0,5,4,6,7], [0,1,2,3,4], [5,9,4,8,5], [4,8,9,5,4],
  [6,10,5,0,6], [0,2,10,3,7], [8,5,4,6,7],
]
const turret=(x,y,k,red=false)=>`<g transform="translate(${x} ${y}) scale(${k})">
 <path d="M-16 0v-58h32V0q-14 10-32 0" fill="#fff0c2"/><path d="M2 4v-62h14V0" fill="#efa180"/>
 <path d="M-8-30v-9a4 4 0 0 1 8 0v9Z" fill="#463562"/><path d="M-22-53H22" stroke="#ffcd61" stroke-width="6"/>
 <path d="M-24-56L0-94L24-56Z" fill="${red?'#f9522e':'#6558da'}"/><path d="M0-56V-94L24-56Z" fill="${red?'#ab3543':'#473488'}"/>
 <path d="M0-92v-15" stroke="#674570" stroke-width="2"/><path d="M0-107l20 3-20 5" fill="#ff4836"/>
 </g>`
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
    <linearGradient id="at-gold" x2="0" y2="1"><stop stop-color="#fff789"/><stop offset="1" stop-color="#ff8a12"/></linearGradient>
    <g id="is-ring">
      ${use('base',0,0)}
      <ellipse cy="-11" rx="92" ry="30" fill="none" stroke="#fff4ca" stroke-width="16"/>
      <ellipse cy="-11" rx="92" ry="30" fill="none" stroke="#394267" stroke-width="12"/>
      <ellipse cy="-11" rx="92" ry="30" fill="none" stroke="white" stroke-dasharray="7 6" stroke-width="2"/>
    </g>
    <g id="is-car"><ellipse ry="5" rx="32" fill="#182b40" opacity=".36"/><path d="M-30-5L-27-12L-14-14L-7-23H13L23-14L32-12V-4H-30Z" fill="#ff5d18"/><path d="M-10-14L-5-20H12L18-14Z" fill="#112647"/><circle cx="-19" cy="-5" r="6" fill="#132341"/><circle cx="20" cy="-5" r="6" fill="#132341"/></g>
    <g id="is-palm"><path d="M0 0Q0-50-8-65" stroke="#975442" stroke-width="6"/><path d="M-8-60Q-42-88-47-44Q-38-59-8-60Q-41-100-9-82L-2-63Q11-102 33-72Q6-77-4-58Q28-68 26-38Q13-52-8-60Z" fill="#11ac70"/></g>
    <g id="is-boat"><path d="M-14 0H18L12 6H-8Z" fill="#ac3f38"/><path d="M0-28V0H-17Z" fill="#fff6ca"/><path d="M2-22V-2H14Z" fill="#ff9e3e"/></g>
    <g id="is-5">${use('ring',0,0)}
    <path d="M36-20V-122H43V-20M-14-111H88V-105H-14Z" fill="#ff762e"/>
    <path d="M-12-111L38-124L87-110M7-107V-80M65-107V-70" fill="none" stroke="#593557" stroke-width="2"/>
    <path d="M-2-81H16V-64H-2Z" fill="#ffbe3d"/>
    <path d="M-59-46L9-66L57-45V-8L-2 3L-59-12Z" fill="#2a4369"/>
    <path d="M-59-46L4-57V1L-59-12" fill="#17819d"/>
    <path d="M-63-47L-22-70L11-72L61-46L4-37Z" fill="#f25027"/>
    <path d="M-63-47L4-37L61-46" stroke="#ffbd3f" stroke-width="6" fill="none"/>
    <path d="M-49-11V-35L-7-29V-2Z" fill="#202641"/>
    ${stamps(3,j=>`<path d="M13 ${-32+j*8}l34-6" stroke="#ffcb67" stroke-width="4"/>`)}
    ${use('car',-24,2,.94)}${use('palm',64,-3,.86)}${use('palm',-67,1,.63)}</g>
    <g id="is-6">${use('ring',0,0)}${tree(-77,-7,.95)}${tree(72,-17,1.1)}
    ${turret(3,-25,1.06)}${turret(-38,-24,.81,true)}${turret(37,-19,.94,true)}
    <path d="M-60 0v-37h120V0Z" fill="#fff0bb"/><path d="M-58-18H58" stroke="#d87960" stroke-width="3"/>
    ${stamps(10,i=>`<rect x="${-60+i*12}" y="-44" width="8" height="10" fill="#ffecb5"/>`)}
    <path d="M-15 1V-16A15 15 0 0 1 15-16V1" fill="#49315a" stroke="#ec9944" stroke-width="4"/>
    <path d="M-12-2L-22 16H23L12-2" fill="#db8649"/>
    ${turret(-52,-3,.68)}${turret(52,-3,.68)}</g>
    <g id="is-7">${use('ring',0,0)}
    ${stamps(2,j=>`<g transform="translate(${j?68:-68} -19)"><path d="M0 5V-60" stroke="#243254" stroke-width="4"/><rect x="-20" y="-69" width="40" height="23" rx="3" fill="#2a3b68"/>${stamps(8,k=>`<circle cx="${-13+k%4*9}" cy="${-63+Math.floor(k/4)*10}" r="3.8" fill="#fffec1"/>`)}</g>`)}
    <path d="M-79-39H79L66-3Q0 19-66-3Z" fill="#f1471c"/>
    <ellipse cy="-37" ry="25" rx="80" fill="#26385b" stroke="#fff4cd" stroke-width="6"/>
    <ellipse cy="-31" ry="16" rx="68" fill="#66be67"/>
    ${stamps(12,i=>`<path d="M${-67+12*i} ${-16-.002*(67-12*i)**2}v15" stroke="#ffc03b" stroke-width="6"/>`)}
    <g class="at-cup"><path d="M-27-111H-47Q-49-69-17-69M27-111H47Q49-69 17-69" stroke="#ffb11e" fill="none" stroke-width="7"/>
    <path d="M-32-120H32Q31-72 7-65V-53L20-48V-42H-20V-48L-7-53V-65Q-31-72-32-120Z" fill="url(#at-gold)" stroke="#ffdf78" stroke-width="3"/>
    <path d="M0-113L5-102H17L8-94L12-82L0-89L-11-82L-8-94L-17-102H-5Z" fill="#ca6618"/>
    <path d="M-24-45H24V-35H-24Z" fill="#513264"/></g></g>
    <g id="is-strip"><path d="M-84-21H84V1H-84Z" fill="#384965" stroke="#ffda8b" stroke-width="3"/><path d="M-82-10H82" stroke="#fff" stroke-width="2" stroke-dasharray="9 7"/>
    <g transform="translate(4 -58) rotate(-16)"><path d="M-34 0L-27-6L-7-6L11-27H18L10-6H26L33-11H38L35 0L38 11H33L26 6H10L18 27H11L-7 6H-27Z" fill="#fff8dc"/><path d="M-23-5L-18-5V5H-23M26-6H35V6H26" fill="#f65f2d"/></g>
    ${use('car',-41,-6,.66)}${use('palm',55,-25,.81)}</g>
    <g id="is-8">${use('ring',0,0)}${use('strip',0,-9)}</g>
    <g id="is-9">${use('base',0,0)}${use('palm',64,-12)}${use('palm',-72,-22,.88)}
      <path d="M-73 2L-19-86H17L78 2Z" fill="#364266" stroke="#fff" stroke-width="3"/>
      <path d="M4 1L0-86" stroke="#ffe470" stroke-width="3" stroke-dasharray="7 6"/>${use('car',-14,-5)}${use('car',15,-42,.51)}</g>
    <g id="is-10">${use('ring',0,0)}<path d="M-80-13L-15-93H15L85-13Z" fill="#723750"/><path d="M-47-50L-15-97H18L57-45L28-55L17-23L0-68L-34-16L-23-60Z" fill="#ff6e24"/>
    ${stamps(7,j=>`<circle cx="${-15+6*j}" cy="${-109-(j%3)*11}" r="${3+j%3}" fill="#ffce50"/>`)}</g>
  </defs>`
}
function route(points,w,h,progress,orientation,volume,choice) {
  const segments = points.slice(1).map(([x,y],i)=>{
    const [a,b]=points[i]
    const d=orientation==='wide' ? `M${a} ${b}C${a+133} ${b+90} ${x-120} ${y+91} ${x} ${y}` :
    `M${a} ${b}C${a+(a>x?-116:125)} ${b+122} ${x+(a>x?-114:104)} ${y-110} ${x} ${y}`
    return `<path d="${d}" fill="none" stroke="${i<progress?'#ffd45a':'#b5e6f6'}" stroke-dasharray="5 16" stroke-width="8" stroke-linecap="round"/>`
  }).join('')
  return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" class="${orientation}" aria-hidden="true">
    ${segments}${orientation==='wide'?use('boat',480,100,1.32)+use('boat',267,381,1.2)+use('boat',737,373,1.52):use('boat',321,365,1.23)+use('boat',206,251)}${points.map(([x,y],i)=>`<g transform="translate(${x} ${y}) scale(${orientation==='wide'?.93:.81})" opacity="${i>progress&&i!==choice?.78:1}">${i===choice?'<ellipse cy="13" rx="133" ry="51" stroke="#ffe170" fill="#ffda39" fill-opacity=".39" stroke-width="4"/>':''}${use(stops[volume+1][i],0,0)}</g>`).join('')}</svg>`
}
export function islands(progress,volume=0,choice=progress) {
  return `<svg class="island-defs" width="0" height="0" aria-hidden="true">${art()}</svg>`+
    route(landscape,1200,480,progress,'wide',volume,choice)+route(portrait,520,800,progress,'tall',volume,choice)
}
