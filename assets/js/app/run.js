// Everything that starts by itself. It stands in the last file, because between two files the page may already react to a finger or a timer.
void drawMap(map);
{
 const at=id=>document.getElementById(id);
 at('askPlace').oninput=e=>setAsk({where:e.target.value,near:null});at('askPlace').onfocus=e=>{if(readAsk().near)e.target.select()};
 at('askDate').onchange=e=>{if(e.target.value>=dayKey())setAsk({when:'date',date:e.target.value})};at('askStart').onchange=e=>setAsk({start:e.target.value});at('tripDays').onchange=e=>setAsk({days:Number(e.target.value)});
 at('askNear').onclick=()=>{at('askPlace').blur();findAsk('',true)};
 // Something is written and no place: it is looked for near us, and “Near me” shows it. An old “Near me” is looked up again.
 at('tripRequest').addEventListener('change',()=>{const a=readAsk();if(at('tripRequest').value.trim()&&!ideaPick().length&&!String(a.where||'').trim()&&(!a.near||nearOld(a.near)))findAsk('We will look near you. For another place write it in “Where?”.')});
 at('tripRequest').addEventListener('focus',()=>{if(!ideaPick().length&&nearOld(readAsk().near))findAsk('')});
}
new MutationObserver(placeHead).observe(document.body,{attributes:true,attributeFilter:['class']});
for(const id of ['meetBar','pushCard'])new MutationObserver(placeHead).observe(document.getElementById(id),{attributes:true,childList:true});
window.addEventListener('resize',placeHead);
window.addEventListener('scroll',()=>document.body.classList.toggle('head-small',scrollY>40),{passive:true});
setInterval(dressMan,60000);
homeCurrency();
addEventListener('load',showMoney);
new ResizeObserver(()=>{if(viewWaits&&!onWalkScreen())fitMap()}).observe(document.getElementById('map'));
{
 const zone=document.getElementById('visitProgress'),box=map.getContainer(),body=document.body.classList;let x=0,y=0,dy=0,at=0,side=null,base=0,room=0;
 // While the sign is pulled, the map already has its full height underneath and keeps its place.
 const begin=()=>{side=true;at=performance.now();if(mapOpen||!box.offsetHeight){base=0;return}base=box.offsetHeight;room=Math.max(0,innerHeight-base-90);body.remove('map-back-in');body.add('map-drag');box.style.height=innerHeight+'px';box.style.marginBottom=base-innerHeight+'px';map.invalidateSize({animate:false,pan:false})};
 const clean=()=>{body.remove('map-drag','map-back-in');zone.style.top='';box.style.height=box.style.marginBottom=''};
 zone.addEventListener('touchstart',e=>{const t=e.touches[0];side=e.touches.length>1||!onWalkScreen()||!mapOpen&&scrollY>2?false:null;x=t.clientX;y=t.clientY;dy=0},{passive:true});
 zone.addEventListener('touchmove',e=>{
  if(side===false)return;const t=e.touches[0],dx=t.clientX-x;dy=t.clientY-y;const wanted=mapOpen?-dy:dy;
  if(side===null){if(wanted<=0||wanted<Math.abs(dx)){if(Math.abs(dx)>=10||Math.abs(dy)>=10)side=false;return}if(wanted>3&&e.cancelable)e.preventDefault();if(wanted<10)return;begin()} // stopped from the first step, or the phone would pull the whole page
  if(e.cancelable)e.preventDefault();
  if(mapOpen){const panel=zone.querySelector('.map-panel');if(panel)panel.style.transform='translateY('+Math.max(-40,Math.min(0,dy*.4))+'px)'}else if(base)zone.style.top=Math.max(0,Math.min(room,dy))+'px';
 },{passive:false});
 const end=ok=>{
  if(side!==true)return;side=false;const far=ok&&(mapOpen?-dy:dy)>(performance.now()-at<250?30:80);
  if(mapOpen){if(far)return openMap(false);const panel=zone.querySelector('.map-panel');if(panel)panel.style.transform='';return}
  if(far){clean();return openMap(true)}
  if(!base)return;body.add('map-back-in');zone.style.top='0px';setTimeout(()=>{if(side===true)return;clean();if(!mapOpen&&box.offsetHeight)map.invalidateSize({animate:false,pan:false})},210);
 };
 zone.addEventListener('touchend',()=>end(true));zone.addEventListener('touchcancel',()=>end(false));
}
measureScreen();
window.addEventListener('resize',measureScreen);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'&&(peek||mapOpen)){peek=null;mapOpen=false;walkMapKey='';showProgress();refreshTimes()}});
window.addEventListener('resize',()=>{if(onWalkScreen())requestAnimationFrame(walkMap)});
map.getContainer().addEventListener('pointerdown',()=>{walkPanned=Date.now()});
if('serviceWorker' in navigator){
 navigator.serviceWorker.addEventListener('controllerchange',()=>void noteNewVersion());
 window.addEventListener('load',()=>{navigator.serviceWorker.register('./sw.js').catch(e=>console.warn('Offline support is unavailable:',e));updateLooked=Date.now();void noteNewVersion();});
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')void lookForUpdate()});
 setInterval(()=>{if(document.visibilityState==='visible')void lookForUpdate()},30*60000);
}
window.addEventListener('online',()=>{if(lwAppActivated&&!line)route();});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')void startPassedWatch();else stopPassedWatch();});
setInterval(()=>{if(document.visibilityState==='visible')refreshTimes()},30000);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){readyByItself();refreshTimes()}});
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!document.getElementById('codeSheet').open){closeDrop();closeSheet();window.lwToggleAccountMenu?.(false)}});
window.lwActivateApp=()=>{
 if(lwAppActivated)return;
 lwAppActivated=true;
 // Any card that appears or goes away updates the line at the bottom.
 const watch=new MutationObserver(updateNotice);Object.values(SHEET_CARDS).forEach(id=>watch.observe(document.getElementById(id),{childList:true}));
 chooseDay();sortIntoDays();readyByItself();
 showMapsApp();render();route();void startPassedWatch();
 {const check=readCheck();if(check?.copied&&check.date===routeMeta().date&&dayOpen()){whenPart='hours';showWhen();if(!document.getElementById('whenCard').hidden)openDrop('whenSheet')}}
 if(localStorage.getItem('lw-compare'))void comparePlaces(); // it was cut short last time
 externalLink(document.getElementById('askButton'),'https://chatgpt.com/');document.getElementById('tripRequest').value=localStorage.getItem('lw-trip-request')||'';showIdeaPick();aiModeChanged();void loadFlags(true);showWalkOptions();showAskSteps();if(readGuidesAsk()?.copied)setTimeout(()=>document.getElementById('guidesCard').scrollIntoView({block:'center'}),400);
 openHome();
 // The page may get its size after the first route is drawn; then the whole world would be shown.
 setTimeout(()=>{if(onWalkScreen())map.invalidateSize();else fitMap()},150);
};

// The panels from the bottom open in two levels. The walk's own menu hangs from the top and stays as it is.
twoLevels(document.getElementById('sheetBox'),()=>closeSheet());
document.querySelectorAll('.drop:not(#walkSheet)>.drop-box').forEach(box=>twoLevels(box,()=>closeDrop()));
