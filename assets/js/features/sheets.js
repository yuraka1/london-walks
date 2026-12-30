// ---- Panels from the bottom in two levels ----
// On a phone a panel opens over half of the screen, with the page still in sight, and goes up to the full height when it is pulled up,
// when its content is scrolled, or when something is written in it. Pulled down it goes back to a half and then away.
const SHEET_WIDE=700;
function twoLevels(box,close){
 const grab=document.createElement('button');grab.type='button';grab.className='sheet-grab';box.prepend(grab);
 const small=()=>innerWidth<=SHEET_WIDE,half=()=>Math.round(innerHeight*.56),full=()=>innerHeight-Math.max(40,Math.round(innerHeight*.07));
 let level='half',drag=null;
 // A panel that is only a little taller than a half is shown whole: nothing should be cut for the sake of a rule.
 const height=()=>level==='full'?full():box.scrollHeight<=half()*1.15?Math.min(full(),Math.ceil(half()*1.15)+2):half();
 const put=()=>{
  if(!small()){box.style.maxHeight='';box.classList.remove('is-half');return}
  const h=height();box.style.maxHeight=h+'px';const cut=level==='half'&&box.scrollHeight>h+1;box.classList.toggle('is-half',cut);
  grab.setAttribute('aria-label',cut?'Show the whole panel':level==='full'?'Make the panel smaller':'Close');
 };
 const to=l=>{level=l;box.classList.add('sliding');put();if(l==='half')box.scrollTop=0;setTimeout(()=>box.classList.remove('sliding'),300)};
 box.toHalf=()=>{level='half';box.classList.remove('sliding');box.style.transform='';put()};
 grab.onclick=()=>{if(box.classList.contains('is-half'))to('full');else if(level==='full'&&box.scrollHeight>half()*1.15)to('half');else close()};
 // What is inside changes while the panel is open.
 new MutationObserver(()=>{if(!drag&&box.checkVisibility())put()}).observe(box,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','open']});
 addEventListener('resize',()=>{if(box.checkVisibility())put()});
 box.addEventListener('scroll',()=>{if(box.classList.contains('is-half')&&box.scrollTop>4&&!drag){level='full';box.classList.add('sliding');put();setTimeout(()=>box.classList.remove('sliding'),300)}},{passive:true});
 box.addEventListener('wheel',e=>{if(box.classList.contains('is-half')&&e.deltaY>0)to('full')},{passive:true});
 box.addEventListener('focusin',e=>{if(box.classList.contains('is-half')&&e.target.matches('textarea,input:not([type=checkbox]):not([type=radio]):not([type=file]):not([type=button])'))to('full')});
 box.addEventListener('touchstart',e=>{
  drag=null;if(!small()||e.touches.length!==1||e.target.closest('input[type=range],textarea,select'))return;
  const t=e.touches[0];drag={x:t.clientX,y:t.clientY,at:e.timeStamp,h:box.offsetHeight,top:box.scrollTop<=0,on:false,d:0};
 },{passive:true});
 box.addEventListener('touchmove',e=>{
  if(!drag)return;const t=e.touches[0],dx=t.clientX-drag.x,dy=t.clientY-drag.y;
  if(!drag.on){
   if(Math.abs(dx)<5&&Math.abs(dy)<5)return;
   // Sideways is for what lies inside; up in a whole panel is ordinary scrolling.
   if(Math.abs(dx)>Math.abs(dy)||!box.classList.contains('is-half')&&(dy<0||!drag.top)){drag=null;return}
   drag.on=true;
  }
  if(e.cancelable)e.preventDefault();drag.d=dy;
  if(dy<0){box.style.transform='';box.style.maxHeight=Math.min(full(),drag.h-dy)+'px'}else{box.style.maxHeight=drag.h+'px';box.style.transform='translateY('+dy+'px)'}
 },{passive:false});
 const end=e=>{
  const d=drag;drag=null;if(!d?.on)return;const speed=d.d/Math.max(1,e.timeStamp-d.at),far=Math.abs(d.d)>70||Math.abs(speed)>.45&&Math.abs(d.d)>18,tall=level==='full'&&box.scrollHeight>half()*1.15;
  box.classList.add('sliding');box.style.transform='';
  if(e.type==='touchcancel'||!far)put();else if(d.d<0)to('full');else if(tall&&d.d<innerHeight*.45)to('half');else{box.classList.remove('sliding');close();box.toHalf()}
  setTimeout(()=>box.classList.remove('sliding'),300);
 };
 box.addEventListener('touchend',end);box.addEventListener('touchcancel',end);
}
