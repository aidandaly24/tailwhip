import {crew,storyProgress} from './career.js'
import {games,dragId} from './party-rules.js'
import {airstrip} from './campaign.js'
import {fleet,pavement,streetRank,endings,notices,gate,angleDiff,green,finishLine,escapeDistance,highwayLevel,highwayLevels,radar,spots} from './street.js'
const seconds=s=>s.toFixed(2)+'s'
const pts=n=>Math.floor(n).toLocaleString('en-US')
const city = h=>h.kind!=='highway'&&h.kind!=='drag'
const guides = {
  sprint:'Follow the arrows through every gate before time runs out. Slide through tight turns.',
  duel:'Beat Officer Rex through eight gates on the closed course. The blue car is his pace.',
  pursuit:'Lose the cops for 5 seconds to bank your score. Boxed in for 3 seconds? Busted.',
  highway:'Dodge traffic. The left lanes run against you. One touch ends the run.',
  drag:'Hold rev and keep the needle in green at GO. Shift in green. Use nitro from second gear.',
}
const cardArt=['viper-gt','phantom','riptide']
function carCard(car,i,selected){
 return `<button style="--livery:${car.color}" aria-pressed="${i===selected}" data-action="car-${i}">
   <div class="st-photo"><img src="/cars/${cardArt[i]}.webp" width="576" height="264" alt="" draggable="false"></div>
   <strong>${car.name}</strong><span>${car.note}</span></button>`
}
export function streetMenu(ui,career,id,model,event,stage){
 const car=fleet[model], isCup=stage>=0, open=career.testDrive||storyProgress(career)>=9, free=!isCup&&!event
 const mode=event?.discipline||['pursuit','highway','drag'][id-10]
 const brief=mode==='pursuit'?'Drive '+escapeDistance({target:event?.target||0})+' m. '+guides.pursuit:
   mode==='highway'?(event?'Reach '+pts(event.target)+' m. '+guides.highway:'Traffic gets heavier as you go. Left lanes pay double. One hit ends your run.'):guides[mode]
 const title=event?.title||(isCup?airstrip[stage][0]:'After Hours')
 const record=career.street||{}
 const pb=[record.pursuit&&pts(record.pursuit)+' pts',record.highway&&pts(record.highway)+' m',record.drag&&seconds(record.drag/1000)][id-10]
 return `<section class="afterhours" style="--paint:${car.color}">
  <header><button data-action="streetback" class="map-back">${ui.icon('left')} Back</button>
  <div><small>${event?'Story · '+event.stop:isCup?'Airstrip Cup · '+(stage+1)+' / 5':'Party · Street events'}</small><h2>${title}</h2></div></header>
  <div class="street-name"><small>${car.body}</small><b>${car.name}</b></div>
  <article>${free?`<nav>${[10,11,12].map(j=>`<button aria-pressed="${id===j}" data-action="street-${j}">${games[j][0]}</button>`).join('')}</nav>`:''}
  <div class="st-brief"><small>${pavement[id-10]}${free&&pb?' · Best '+pb:''}</small>
   <p>${brief}</p>
   ${event?'<div class="st-goal">★ '+event.goal+'</div>':isCup?'<div class="st-goal">Beat '+airstrip[stage][1]+' in a best of three.</div>':''}
   ${free&&id===dragId?open?'<button class="st-cup" data-action="airstrip">'+ui.icon('trophy')+' Airstrip Cup · '+(record.strip||0)+'/5 '+ui.icon('right')+'</button>':'<span class="st-goal">Airstrip Cup opens after Chapter 2, race 4.</span>':''}
  </div>
  <div class="st-cars" role="group" aria-label="Choose your car">${fleet.map((v,i)=>carCard(v,i,model)).join('')}</div>
  <div class="st-stats">${[['Top speed',car.max/90],['Launch',car.launch/16.5],['Handling',car.turn/1.32]].map(([label,v])=>`<span>${label}<i style="--value:${Math.round(100*(v-.5)*2)}%"></i></span>`).join('')}</div>
  <div class="st-go">${ui.btn('partyrun',free?'Drive':'Start event','play',true)}${free?ui.btn('partyhost','Host room','group'):''}</div>
  </article></section>`
}
const button=(key,text,cls)=>'<button type="button" class="'+cls+'" data-key="'+key+'">'+text+'</button>'
export function streetRace(ui,settings,p){
 const h=p.street,drag=h.kind==='drag',chase=h.kind==='pursuit'
 const steering=settings.steering==='buttons'?'<div class="steering">'+button('ArrowLeft',ui.icon('left'),'')+button('ArrowRight',ui.icon('right'),'')+'<i></i></div>':'<div id="steer-guide" class="'+settings.steering+'"><i></i></div>'
 return `<section class="hud st-hud is-${h.kind}">
 <button class="round" aria-label="Pause" data-action="pause">${ui.icon('pause')}</button>
 ${chase?'<div id="st-blue" aria-hidden="true"></div>':''}
 <div class="st-info"><small id="st-label"></small>
 ${chase?'<div id="st-heat" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>':''}
 <strong id="st-value"></strong><div id="st-extra"></div>
 ${chase?'<div id="st-range"><i id="st-bearing" aria-hidden="true"></i><span id="st-cops"></span></div>':''}</div>
 ${city(h)?'<canvas id="st-grid" width="340" height="340"></canvas>':''}
 <div class="st-nav"><b id="st-way"></b><strong id="st-action"></strong><span id="st-target"></span>${chase?'<div id="st-gauge" aria-hidden="true"><i></i></div><i id="st-rear" aria-hidden="true"></i>':''}</div>
 <div class="st-flash" id="st-flash"></div>
 <div class="st-speed"><strong id="st-v"></strong><small>KM/H</small><b id="st-gear"></b>
 ${drag?'<div id="st-tach"><i></i></div><span id="st-rpm"></span>':''}</div>
 <div class="st-help" id="st-help"></div>
 <div class="touch">${drag?button('Rev','Rev','st-rev')+button('Space','Nitro','st-nos')+button('KeyE','Shift','st-shift'):steering+button('ArrowDown','Brake','brake')+(h.kind==='highway'?'':button('Space','Drift',''))}</div></section>`
}
function map(h,m){
 const c=document.getElementById('st-grid').getContext('2d')
 c.setTransform(1,0,0,1,0,0)
 c.clearRect(0,0,340,340)
 c.translate(170,170);c.scale(.71,-.71)
 c.lineCap='round';c.lineJoin='round'
 const path=(nodes,color,width)=>{
  c.beginPath()
  for(const pt of nodes)c.lineTo(pt.x,pt.z)
  c.strokeStyle=color;c.lineWidth=width;c.stroke()
 }
 for(let i=-208;i<=208;i+=104){
  path([{x:i,z:-208},{x:i,z:208}],'#8ba1c4',18)
  path([{z:i,x:-208},{z:i,x:208}],'#8ba1c4',18)
 }
 const dot=(r,color,size)=>{c.fillStyle=color;c.beginPath();c.arc(r.x,r.z,size,0,Math.PI*2);c.fill()}
 if(h.kind!=='pursuit'&&h.route[m.checkpoint]){
   path([m,...h.route.slice(m.checkpoint)],'#ffc143',8)
   dot(h.route[m.checkpoint],'#ffed9b',16)
 }else for(const r of m.patrol)if(r.stun<=0){
    const locked=spots(m,r)
    const dx=r.x-m.x,dz=r.z-m.z,d=Math.hypot(dx,dz)
    // At full city scale a bumper-to-bumper pursuer would disappear
    // under the player icon. Indicate its direction on the icon rim.
    if(locked&&d<45){
      const a=Math.atan2(dz,dx)
      c.beginPath()
      c.arc(m.x,m.z,33,a-.83,a+.83)
      c.strokeStyle='#240d26';c.lineWidth=19;c.stroke()
      c.strokeStyle='#ff3148';c.lineWidth=13;c.stroke()
      continue
    }
    if(locked){
      path([m,r],'#ff5578',6)
      dot(r,'#ff324c50',31)
    }
    dot(r,'#041025',21)
    dot(r,locked?'#fff5df':'#6db6ff',16)
    dot(r,locked?'#fa2950':'#244fba',12)
  }
 c.translate(m.x,m.z);c.rotate(-m.yaw)
 c.beginPath();c.moveTo(0,24);c.lineTo(17,-18);c.lineTo(0,-12);c.lineTo(-17,-18);c.closePath()
 c.fillStyle='white';c.fill();c.strokeStyle='#071127';c.lineWidth=5;c.stroke()
}
const put=(id,value)=>{const e=document.getElementById('st-'+id);if(e&&e.textContent!==String(value))e.textContent=value}
function chaseHud(h,m){
 const left=Math.max(0,Math.ceil(escapeDistance(h)-m.travel))
 const threat=radar(m)
 const pin=m.pinned>.06&&m.blocked!==false,hide=!pin&&m.hidden>0
 const hud=document.getElementById('st-heat').closest('.is-pursuit')
 const phase=pin?'pinned':hide?'escaping':threat.seen?'pursued':'search'
 if(hud.dataset.phase!==phase)hud.dataset.phase=phase
 const heat=document.getElementById('st-heat')
 if(heat.dataset.level!==String(m.heat)){
   heat.dataset.level=m.heat
   Array.from(heat.children).forEach((bar,i)=>bar.classList.toggle('lit',i<m.heat))
 }
 const gauge=document.getElementById('st-gauge').firstElementChild
 const progress=pin?m.pinned/3:hide?m.hidden/5:left?m.travel/escapeDistance(h):0
 gauge.style.transform='scaleX('+Math.min(1,progress).toFixed(3)+')'
 const arrow=document.getElementById('st-bearing')
 arrow.hidden=!threat.units
 arrow.style.transform='rotate('+threat.bearing.toFixed(2)+'rad)'
 const d=Math.round(threat.metres)
 put('cops',threat.units?threat.units+(threat.units===1?' cop':' cops')+' · '+d+' m':'Patrol down')
 const opacity=threat.seen?(pin?.83:.14+.52*Math.max(0,1-d/50)):0
 document.getElementById('st-blue').style.opacity=opacity.toFixed(2)
 if(pin)return ['Busted in '+Math.max(0,3-m.pinned).toFixed(1)+'s','Hold brake to reverse']
 if(hide)return ['Escaping · '+Math.max(0,5-m.hidden).toFixed(1)+'s','Stay out of sight']
 if(left)return ['Drive '+left+' m','Then hide for 5s']
 return ['Lose the cops','Break sight for 5s']
}
export function streetHud(p,wait){
 const h=p.street,m=p.target.motor
 if(!document.getElementById('st-value'))return
 const t=h.clock, drag=h.kind==='drag', highway=h.kind==='highway', chase=h.kind==='pursuit'
 const count=Math.max(0,h.count,wait)
 const gates=!highway&&!chase&&!drag
 put('v',Math.round(Math.abs(m.v)*3.6))
 put('gear',m.v<0?'R':m.gear)
 put('label',drag?'Heat '+h.round+' / 3':highway?(h.target||h.legacyTraffic?'Distance':'Traffic '+highwayLevel(m.z)+' / '+highwayLevels):chase?'Heat '+m.heat+' / 5':'Gates')
 put('value',drag?m.wins+' – '+Math.max(0,...h.line.filter(c=>c!==p.target&&c.motor.reason!==9).map(c=>c.motor.wins)):highway?pts(m.z)+' m':chase?pts(m.points):m.checkpoint+' / '+h.route.length)
 put('extra',drag?'Best of three':highway?pts(m.points)+' pts · ×'+m.multi:chase?'Points · ×'+m.multi:seconds(Math.max(0,h.limit-t)))
 let instruction='',target='',msg=m.hold?notices[m.msg]:'',way=''
 if(drag){
  const el=document.getElementById('st-tach')
  el.style.setProperty('--rpm',Math.min(100,100*m.rpm)+'%')
  el.classList.toggle('green',green(m.rpm))
  put('rpm',count?green(m.rpm)?'Hold here':m.rpm>.93?'Ease off':'Rev now':m.gear===6?'Top gear':green(m.rpm)?'Shift now':m.rpm>.93?'Shift!':'Shift in green')
  instruction=count?'Rev into green':Math.max(0,Math.round(finishLine-m.z))+' m'
  const other=h.line.filter(c=>c!==p.target&&c.motor.reason!==9).sort((a,b)=>b.motor.z-a.motor.z)[0]
  const gap=m.z-(other?.motor.z||0)
  target=count?'520 m · '+(p.room?h.line.length+' drivers':'Head to head'):!other?'Finish the heat':(gap>=0?'Ahead ':'Behind ')+Math.abs(gap).toFixed(1)+' m'
  const rev=document.querySelector('.st-rev'),shift=document.querySelector('.st-shift'),nos=document.querySelector('.st-nos')
  rev.hidden=!count;shift.hidden=!!count;nos.classList.toggle('ready',!count&&m.gear>1&&!!m.nos)
  nos.textContent=m.nos?'Nitro':'Used'
  if(h.reset>0){msg=h.winner===m.id?'Heat won':'Heat lost';instruction=m.finish?seconds(m.finish):'DNF';target='Next heat in '+Math.ceil(h.reset)}
 }else if(highway){
  instruction=h.target?Math.max(0,Math.ceil(h.target-m.z))+' m to go':m.near+(m.near===1?' close pass':' close passes')
  target=m.x<0?'Oncoming · double points':(m.chain>0?'Keep it going · '+m.chain.toFixed(1)+'s':'One touch ends it')
 }else if(chase){
  const goal=chaseHud(h,m)
  instruction=goal[0]
  target=goal[1]
  if(m.msg===15||m.msg===14||m.hidden||m.pinned>.06)msg=''
  if(m.msg===17&&msg)msg='Heat '+m.heat
  if(m.msg===11&&msg)msg='Roadblock ×'+m.multi
 }else if(gates){
  const g=gate(h,m.checkpoint)
  if(g){
    const d=Math.hypot(g.x-m.x,g.z-m.z),a=angleDiff(Math.atan2(g.x-m.x,g.z-m.z)-m.yaw)
    instruction=Math.round(d)+' m'
    target=Math.abs(a)>2?'Turn around':g.turn>0?'Right at gate':g.turn<0?'Left at gate':'Finish'
    way='↑';document.getElementById('st-way').style.transform='rotate('+a+'rad)'
  }
 }
 if(city(h))map(h,m)
 if(h.event&&t<5&&!chase)target='★ '+h.event.goal
 if(chase&&h.event&&t<4&&!m.pinned&&!m.hidden)put('extra','★ '+h.event.goal)
 if(h.limit&&h.limit-t<12&&!gates){
   const remaining=Math.ceil(h.limit-t)+'s left'
   if(chase)put('extra',remaining)
   else target=remaining
 }
 put('way',way)
 put('action',instruction)
 put('target',target)
 put('flash',m.ended?'Waiting for drivers':wait>0?'Get ready':count?Math.min(3,Math.ceil(count)):!drag&&t<.55?'Go!':msg)
 put('help',drag?(count?'W / ↑   REV':'E   SHIFT      SPACE   NITRO'):t<6?'W / ↑   GAS     A D   STEER     S   BRAKE'+(highway?'':'     SPACE   DRIFT'):'')
}
export function streetResults(ui,p){
 const h=p.street,m=p.target.motor,drag=h.kind==='drag', highway=h.kind==='highway',chase=h.kind==='pursuit'
 const rank=streetRank(h)
 const rows=drag?[['Heats won',m.wins],['Perfect shifts',m.perfect],['Best time',m.best?seconds(m.best):'—']]:highway?[['Distance',pts(m.z)+' m'],['Close passes',m.near],['Top speed',Math.round(m.top*3.6)+' km/h']]:chase?[['Heat',m.heat+'/5'],['Takedowns',m.hits],['Banked',pts(m.bank)]]:[['Gates',m.checkpoint+'/'+h.route.length],['Time',seconds(h.clock)]]
 const cues=m.qualified?'':m.reason===2?'Use corners to lose the patrol. Reverse if you’re boxed in.':m.reason===3?'Stay in the right lanes until there’s room to pass.':m.reason===7||drag?'Shift just as the needle turns green. Use nitro after first gear.':h.event?'Brake before each gate and turn under the arch.':''
 const back=h.stage>=0?'Airstrip Cup':h.event?'Chapter map':'Party modes'
 return ui.panel(endings[m.reason]||'Event over',
 '<div class="st-result">'+rows.map(([a,b])=>'<div><span>'+a+'</span><b>'+b+'</b></div>').join('')+'</div>'+
 (p.room?rank.map((c,i)=>'<div class="result-line '+(c===p.target?'self':'')+'">'+(i+1)+'. '+ui.safeName(c.name||crew[c.character].name)+'<span>'+(c.motor.reason===9?'Left':drag?c.motor.wins+(c.motor.wins===1?' win':' wins'):pts(c.motor.bank)+' pts')+'</span></div>').join(''):'')+
 '<div class="st-payout"><strong>+'+h.gain+' XP</strong><span>'+(h.record?'Personal best':h.stage>=0&&m.qualified?'Duel complete':!drag?pts(m.bank)+' pts':'')+'</span></div>'+
 (h.unlocks||[]).map(k=>'<div class="driver-prize">'+ui.face(k.id)+'<b>'+k.name+' unlocked</b></div>').join('')+
 (!p.room&&cues?'<p>'+cues+'</p>':'')+
 (p.room?(!p.room.slot?ui.btn('rematch','Play again','retry',true)+ui.btn('reset','Back to lobby','flag'):'<p>Waiting for the host.</p>'):
  (h.stage>=0&&m.qualified?ui.btn('streetback',h.stage===4?'Cup complete':'Next duel','trophy',true):ui.btn('restart','Try again','retry',true)+
   ui.btn('streetback',back,'left')))+ui.btn('home','Main menu','home'),h.event?.title||games[p.id][0])
}
