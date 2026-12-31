// The hunt is local to a menu visit. Only the unlocked driver goes in a save.
import { road } from './courses.js'
const code=[27,5,88]
export const secretLines=['Took you long enough.','Keep the keys. I’ll see you on the grid.']
export function findPlate(progress,number){
 return number===code[progress]?progress+1:number===code[0]?1:0
}
// Attach the find to row 2 of the Alpine stand. Project only when the
// camera moves. A player turning the kart should never drag a floating icon.
export function placeWrench(button){
 const seat=road(-(6.7+15*.956),13.04,2.73).p, point=seat.clone()
 let previous='',position=''
 button.hidden=true
 return (camera,angle)=>{
   const key=angle+'/'+camera.aspect+'/'+camera.fov.toFixed(2)+'/'+innerWidth
   if(key===previous)return
   previous=key
   point.copy(seat).project(camera)
   const x=Math.round(innerWidth*(.5+.5*point.x)),y=Math.round(innerHeight*(.5-.5*point.y))
   // The driver and menu obscure the middle of the stand. Do not leave
   // an invisible button over them, or cover the account controls.
   const portrait=camera.aspect<.95
   button.hidden=point.z<0||point.z>1||x>innerWidth-24||x<innerWidth*(portrait?.7:.805)||
     y<Math.max(portrait?136:82,innerHeight*.2)||y>innerHeight*.46
   if(button.hidden)return
   const where=(x-24)+'px,'+(y-24)+'px'
   if(position===where)return
   position=where
   button.style.transform='translate('+where+')'
 }
}
export function glint(driver){
 const part=driver
 ?'<path fill="#a1cde3" d="M20 27L34 12L33 7L42 2L45 5L40 14L36 15L23 30Z"/><path d="M21 19L30 28L15 44Q10 49 4 43Q0 39 4 34Z"/><path d="M6 38L21 23" stroke="#fffbda" stroke-width="3"/>'
 :'<path d="M43 16Q45 8 41 5L34 13L28 12L27 7L34 1C22-1 17 7 20 17L4 32Q-2 39 5 44Q10 49 16 43L31 25Q40 26 43 16Z"/><circle fill="#3b2017" cx="10" cy="38" r="3"/>'
 return `<button type="button" class="secret-find ${driver?'secret-bit':'secret-wrench'}" aria-label="${driver?'Pick up the screwdriver':'Inspect the grandstand'}" data-action="secret-${driver?'bit':'wrench'}"><svg viewBox="0 0 52 52" aria-hidden="true"><g stroke="#84400b" stroke-width="1.9" fill="#ffca36">${part}</g>${driver?'<path stroke="none" fill="#fffde1" d="M42 19L44 28L52 30L44 32L42 41L40 32L31 30L40 28Z"/>':''}</svg></button>`
}
export function puzzle(ui,step,wrong){
 const plates=[ [19,6],[88,2],[27,0],[42,7],[5,1],[14,3] ]
 return ui.panel('The spare key',
 '<div class="key-case"><p>The latch is loose. Three numbers are stamped inside the lid.</p><div class="key-stamp">'+code.map((n,i)=>'<b class="'+(i<step?'found':'')+'">'+(i<step?'✓ ':'' )+String(n).padStart(2,'0')+'</b>').join('')+'</div><div class="plate-bank">'+
 plates.map(([n,id])=>'<button aria-label="Plate '+n+'" data-action="plate-'+n+'">'+ui.face(id)+'<strong>'+String(n).padStart(2,'0')+'</strong></button>').join('')+
 '</div><p role="status">'+(wrong?'The lock clicked back. Try the order on the lid.':step?'Click. '+(3-step)+' more.':'Tap the matching plates in order.')+'</p></div>'+ui.btn('garage','Close the case','left'),'Garage · Locker 00')
}
export function secretScreen(reveal,ui){
 if(!reveal)return '<div class="hidden-note"><small>Paddock find</small><h2>Golden wrench</h2><p>A note is wrapped around the handle. “Find the screwdriver in the garage.”</p>'+ui.btn('garage','To the garage','right',true)+ui.btn('home','Look later','left')+'</div>'
 return `<section class="secret-film"><header><small>Secret driver · 00</small><h2>Zero</h2></header>
 <button class="close-secret" data-action="secret-end">Skip ››</button>
 <button class="secret-caption" data-action="secret-next"><span>${secretLines[reveal.line]}</span><strong>${reveal.line?'Unlock Zero':'Next'} ›</strong></button></section>`
}
