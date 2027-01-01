// ---- On the way ----
let planOpen=false; // the map and the tools were opened during a walk
function walkStarted(){const start=savedMeta().started;return !!start&&Date.now()-start.at<18*3600000&&dayKey(new Date(start.at))>=(routeMeta().date||'')&&(start.day||0)===(hasDays()?dayView:0)}
function walkEnded(){const end=savedMeta().ended;return !!end&&Date.now()-end.at<18*3600000&&(end.day||0)===(hasDays()?dayView:0)&&end.date===(routeMeta().date||'')}
function walkOn(){return !manyDays()&&dayStops().length>0&&!walkEnded()&&(walkBegun()||walkStarted())}
// Some stops are done and some are left: the walk can go on from there, later or on another day.
function halfWalked(){return !manyDays()&&!walkOn()&&dayStops().some(s=>s.visited&&!baseKind(s))&&activeStopsNow().some(s=>!baseKind(s))}
function walkPaused(){const end=savedMeta().ended;return !!end&&(end.day||0)===(hasDays()?dayView:0)&&halfWalked()}
function startOver(){changeWithUndo(()=>{dayStops().forEach(s=>{s.visited=false;s.skip='';s.markedAt='';s.actualArrivalAt='';s.actualDepartureAt='';s.lateOff='';s.lateAccepted=null});if(activeStopsNow().some(s=>clock(s.arrivalTime))){const plan=planTimes(clock(routeMeta().startTime)||startOfDay());if(!plan.over)useTimes(plan)}},'The walk starts from the beginning',finishText())}
// The marks stay, so the walk can be continued where it was left.
function endWalk(){
 const {started,...rest}=savedMeta();localStorage.setItem('lw-route-meta',JSON.stringify({...rest,ended:{at:Date.now(),day:hasDays()?dayView:0,date:routeMeta().date||''}}));
 planOpen=false;mapOpen=false;peek=null;openStop=null;goAsk=null;closeSheet();window.lwShowScreen?.('route');render();window.scrollTo(0,0);
 if(walkPaused())setTimeout(()=>document.getElementById('visitProgress').scrollIntoView({block:'center'}),420);routeActionMessage(stops.some(isAhead)?'The walk is paused. “'+(halfWalked()?'Continue':'Start')+' the walk” goes on from here.':'The walk is over. Your marks stay.');
}
function onWalkScreen(){return walkOn()&&!planOpen}
function startWalk(){
 const next=stops.find(isAhead);if(!next)return;goAsk=null;
 if(manyDays())showDay(next.day);
 // Started on another day than planned: the plan moves to today and is counted from now.
 const planned=routeMeta().date||'',today=dayKey(),half=halfWalked(),left=savedMeta().ended?.at||lastMark()?.time||0,first=activeStopsNow()[0];
 if(half&&first?.actualArrivalAt&&dayKey(new Date(first.actualArrivalAt))!==today)first.actualArrivalAt='';
 if(planned&&planned!==today&&(half||!walkBegun())){if(planned>today&&!confirm('This walk is planned for '+dayWords(planned,true).replace(/^T/,'t')+'. Start it now?'))return;// Late in the evening too: a walk that would end after midnight is still started.
  const now=nowText();setWhen(today,now,planTimes(now).over?'It would end after midnight, so some stops may not fit.':'Times are counted from now.',null,half)}
 else if(half&&Date.now()-left>15*MIN&&activeStopsNow().some(s=>clock(s.arrivalTime))){const plan=planTimes(nowText());if(!plan.over)changeWithUndo(()=>useTimes(plan),'Times are counted from now','Set times stay.')}
 localStorage.setItem('lw-route-meta',JSON.stringify({...savedMeta(),ended:undefined,started:{at:Date.now(),day:hasDays()?dayView:0,...(half?{again:true}:{})}}));
 planOpen=false;mapOpen=false;openStop=null;render();askAtStart();void startPassedWatch(true);window.scrollTo(0,0);
}
function showPlan(open){planOpen=open;mapOpen=false;openStop=null;editForm=null;render();window.lwTripBar?.();window.scrollTo(0,0)}
// While another tab is open the map has no size, and any view worked out for it shows the whole world. The view then waits for the map.
let viewWaits=false;
function showOnMap(view){const box=map.getContainer();if(!box.clientWidth||!box.clientHeight){viewWaits=true;return}viewWaits=false;map.invalidateSize();view()}
function fitMap(){const all=[...markers,...(line?[line]:[])];if(all.length)showOnMap(()=>map.fitBounds(L.featureGroup(all).getBounds().pad(.08),{maxZoom:16,paddingTopLeft:[14,headRoom()+(headRoom()?26:0)],paddingBottomRight:[14,10]}));else map.invalidateSize()}
// At the stop: somebody tapped "We are here", or the phone knows it.
let notHere=null; // the stop the phone was wrong about
const saidHere=s=>{const at=Date.parse(s?.actualArrivalAt||'');return !s?.visited&&Number.isFinite(at)&&Date.now()-at<18*3600000};
function isHere(s){return !!s&&(saidHere(s)||notHere!==s&&nearSince?.stop===s&&!!herePoint&&Date.now()-herePoint.at<5*MIN)}
function weAreHere(s){notHere=null;mapOpen=false;s.actualArrivalAt=new Date().toISOString();save();passedBefore(s);window.scrollTo(0,0);const files=filesFor(s);if(files.length&&!allUsed(files))openCodes(files,s.name)}
function notHereYet(s){notHere=s;keepStay(null);s.actualArrivalAt='';save();window.scrollTo(0,0)}
// Everything about the next stop that helps right now. A set time has a line of its own.
const rideAhead=s=>rideOf(lastMark()?.stop,s); // the bus or train chosen earlier for this stretch
// The last known place: from GPS, or the last marked stop.
const lastPlace=()=>herePoint&&Date.now()-herePoint.at<5*MIN?herePoint:walkBegun()?lastMark()?.stop:null;
const tooFar=s=>{const from=lastPlace();return !!from&&!isHere(s)&&footMinutes(from,s)>TOO_FAR};
const farAhead=s=>!isHere(s)&&!rideAhead(s)&&!tooFar(s)&&walkToNext(s)>LONG_WALK;
// A note is cut only between sentences and only when it is really long. A sentence that warns always stays.
const WARNS=/(^|[^а-яё])(не |нельзя|осторож|опасн|берегит|запрещ|прилив|высокой вод|скольз|закрыт)|\b(do not|don['’]t|never|danger|careful|caution|warning|avoid|beware|tides?|slippery|closed|steep|allerg)/i;
// brief: beside the button of the guide only a warning is needed, or else the first sentence.
function shortNote(text,most=320,part=220,brief=false){
 const note=String(text||'').replace(/https?:\/\/\S+/g,'').replace(/\s+/g,' ').trim();if(note.length<=most)return {short:note,full:note};
 const parts=note.match(/[^.!?…]+[.!?…]*\s*/g)||[note],warned=brief&&parts.some(p=>WARNS.test(p));let used=0;
 const short=parts.filter((p,i)=>{const keep=WARNS.test(p)||!warned&&(!i||used+p.length<=part);if(keep)used+=p.length;return keep}).join('').trim();
 return {short,full:note};
}
const ONLY_IDEA=/^((?:Idea from|Recommended by) [^:]{1,60}(: [^.]{1,120})?(\. )?)+\.?$/;
// Whose idea a place was stands at the start of its note.
function noteParts(text){const all=String(text||'').trim(),from=all.match(/^((?:Idea from|Recommended by) [^:.]{1,60}(: [^.]{1,120})?(\. ?|$))+/)?.[0]||'';return {from:from.trim().replace(/\.$/,''),note:all.slice(from.length).trim()}}
function noteBlock(text,most,part,brief){
 if(ONLY_IDEA.test(String(text||'').trim()))return null;
 const {short,full}=shortNote(text,most,part,brief),box=document.createElement('div');if(!full)return null;box.className='card-note';box.textContent=short;
 if(short!==full){const more=document.createElement('button');more.type='button';more.className='link';more.textContent='More';more.onclick=()=>{box.textContent=full};box.append(' ',more);}
 return box;
}
// ---- The whole map: the sign is pulled down with a finger, or its handle is tapped. Up again, or a tap, brings the sign back. ----
let mapOpen=false;
function openMap(on){if(mapOpen===on||on&&!onWalkScreen())return;mapOpen=on;walkMapKey='';map.closePopup();window.scrollTo(0,0);showProgress();refreshTimes()}
function grabHandle(){const b=document.createElement('button');b.type='button';b.className='walk-grab';b.setAttribute('aria-label','Show the whole map');b.onclick=()=>openMap(true);return b}
function mapPanel(s,text){
 const panel=document.createElement('div'),b=document.createElement('button'),name=document.createElement('strong'),facts=document.createElement('span');panel.className='map-panel';b.type='button';b.className='map-back';b.setAttribute('aria-label','Back to '+s.name);name.textContent=s.name;facts.textContent=text||'';if(text===null)facts.id='walkFacts';b.append(name,facts);panel.append(b);panel.onclick=()=>openMap(false);
 if(stops.includes(s)&&(mayGuide(s)||audioAt(s).length)){const guide=document.createElement('button');guide.type='button';guide.className='map-guide';guide.textContent=guideOf(s)?'Open the guide':audioAt(s).length?'Listen':'Make a guide';guide.onclick=e=>{e.stopPropagation();openGuide(s)};panel.append(guide)}
 return panel;
}
// An app from the Home Screen: iOS cuts the row of the clock off at the bottom when the page is shorter than the screen.
function measureScreen(){document.body.style.setProperty('--screen',(navigator.standalone&&innerHeight>innerWidth?screen.height+1:0)+'px')}
// ---- Looking ahead: the card is swiped to see the stops after the next one. Nothing is marked by a swipe. ----
let peek=null,hereSee=null;
const CARD_GAP=12;
// One card goes out and the other comes in right behind it, from where the finger left them.
function flip(step,dx=0){
 const list=activeStopsNow(),at=Math.max(0,list.indexOf(peek)),to=Math.min(list.length-1,Math.max(0,at+step));if(to===at)return;
 const old=document.querySelector('#visitProgress>.kid-next'),box=old?.getBoundingClientRect(),calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
 peek=to?list[to]:null;showProgress();refreshTimes();if(!box||calm||!onWalkScreen())return;
 const home=box.left-dx,far=(step>0?-1:1)*(box.width+CARD_GAP),card=document.querySelector('#visitProgress>.kid-next'),how={duration:220,easing:'ease-out'};
 if(card){const now=card.getBoundingClientRect();card.animate([{transform:`translate(${dx-far}px,${box.top-now.top}px)`},{transform:'none'}],how)}
 besides(old,{left:home,top:box.top,width:box.width});old.animate([{transform:`translateX(${dx}px)`},{transform:`translateX(${far}px)`}],how).finished.catch(()=>{}).then(()=>cardGone(old));
}
// A card that is only passing by: it lies over the page and moves nothing else.
function besides(card,{left,top,width}){
 card.querySelectorAll('[id]').forEach(e=>e.removeAttribute('id'));card.setAttribute('aria-hidden','true');card.classList.add('beside');card.style.cssText=`left:${left}px;top:${top}px;width:${width}px`;
 // The phone makes the whole page smaller to fit anything outside its edge, so the card lies in a box of the size of the screen.
 const box=document.createElement('div');box.className='beside-box';box.append(card);document.getElementById('visitProgress').append(box);
}
const cardGone=card=>(card.closest('.beside-box')||card).remove();
function goNow(s){
 peek=null;changeWithUndo(()=>{const first=stops.find(isAhead);if(!first||first===s)return;stops.splice(stops.indexOf(s),1);stops.splice(stops.indexOf(first),0,s);tidyTimes([dayN()])},'Next: '+s.name,'The other stops follow in the same order.');window.scrollTo(0,0);
}
function swipeable(card){
 let x=0,y=0,dx=0,side=null,near={};
 const beside=step=>{
  if(near[step])return near[step];const list=activeStopsNow(),s=list[Math.max(0,list.indexOf(peek))+step];if(!s||!card.isConnected)return null;
  const box=card.getBoundingClientRect(),home=box.left-(new DOMMatrix(getComputedStyle(card).transform)).m41,one=stopSign(s);one.classList.add('flip');one.append(grabHandle());besides(one,{left:home+step*(box.width+CARD_GAP),top:box.top,width:box.width});return near[step]=one;
 };
 card.addEventListener('touchstart',e=>{const t=e.touches[0];side=e.touches.length>1||t.clientX<24||t.clientX>innerWidth-24?false:null;x=t.clientX;y=t.clientY;dx=0},{passive:true}); // the edge belongs to the phone's own "back"
 card.addEventListener('touchmove',e=>{if(side===false)return;const t=e.touches[0];dx=t.clientX-x;const dy=t.clientY-y;if(side===null){if(Math.abs(dx)<10&&Math.abs(dy)<10)return;side=Math.abs(dx)>Math.abs(dy)*1.3;if(!side)return}
  if(e.cancelable)e.preventDefault();const list=activeStopsNow(),at=Math.max(0,list.indexOf(peek)),end=dx<0?at===list.length-1:at===0;const step=dx<0?1:-1;if(!end)beside(step);for(const one of [card,...Object.values(near)]){one.style.transition='none';one.style.transform='translateX('+(end?dx*.2:dx)+'px)'}},{passive:false});
 const done=()=>{
  if(side!==true)return;side=false;const all=Object.values(near),list=activeStopsNow(),at=Math.max(0,list.indexOf(peek)),step=dx<0?1:-1;near={};
  if(Math.abs(dx)>60&&list[at+step]){all.forEach(cardGone);return flip(step,dx)}
  for(const one of [card,...all]){one.style.transition='';one.style.transform=''}setTimeout(()=>all.forEach(cardGone),220);
 };
 card.addEventListener('touchend',done);card.addEventListener('touchcancel',()=>{dx=0;done()});
}
function flipBar(){
 const list=activeStopsNow(),at=Math.max(0,list.indexOf(peek)),bar=document.createElement('div');bar.className='flip-bar';if(list.length<2)return bar;
 const arrow=(text,label,step,off)=>{const b=document.createElement('button');b.type='button';b.textContent=text;b.setAttribute('aria-label',label);b.disabled=off;b.onclick=()=>flip(step);return b},dots=document.createElement('span');dots.className='flip-dots';dots.setAttribute('role','img');dots.setAttribute('aria-label',(at+1)+' of '+list.length);
 if(list.length<=10)list.forEach((_,i)=>{const d=document.createElement('i');if(i===at)d.className='on';dots.append(d)});else dots.textContent=(at+1)+' of '+list.length;
 bar.append(arrow('‹','Previous stop',-1,!at),dots,arrow('›','Next stop',1,at===list.length-1));return bar;
}
// How far it is and when we are there. The clock is always "about": the app does not know the crowds and the lights.
function signText(s){
 if(isHere(s))return 'You are here.';
 const ride=rideAhead(s),foot=walkToNext(s),plan=clock(s.arrivalTime),eta=liveTimes()?.get(s),off=Number.isFinite(eta)&&plan?Math.round((eta-clockMs(plan))/(5*MIN))*5:0;
 const way=ride?ride.name+', about '+Math.round(ride.minutes)+' min.':tooFar(s)?'About '+kmText(metres(lastPlace(),s)*1.2)+' away.':foot?'About '+Math.max(1,Math.round(foot))+' min on foot.':'';
 if(hasSetTime(s))return [way,Number.isFinite(eta)&&eta>=clockMs(plan)-60*MIN?'There at about '+about(eta)+'.':'','Be there by '+plan+'.',eta<=clockMs(plan)-20*MIN?'About '+longText((clockMs(plan)-eta)/MIN)+' free before it.':''].filter(Boolean).join(' ');
 if(!Number.isFinite(eta))return [way,plan?'Planned for '+plan+'.':''].filter(Boolean).join(' ');
 return [way,'There at about '+about(eta)+(!plan?'':off>=10?', '+long5(off)+' later than planned':off<=-10?', '+long5(-off)+' earlier than planned':', on time')+'.'].filter(Boolean).join(' ');
}
// Until when we stay here: the planned stay, or earlier when a set time calls.
function hereUntil(s){
 const from=whereNow(),since=from?.current===s?from.since:Date.parse(s.actualArrivalAt||'')||nearSince?.at||Date.now(),begin=hasSetTime(s)?Math.max(since,clockMs(s.arrivalTime)):since;
 let until=begin+stayMinutes(s)*MIN,call=null,way=0,before=s;
 for(const x of activeStopsNow().filter(x=>x!==s)){way+=walkMinutes(before,x)*MIN;if(hasSetTime(x)){const leave=clockMs(x.arrivalTime)-way;if(leave<until&&leave>since){until=leave;call=x}break}way+=stayMinutes(x)*MIN;before=x}
 return {since,until,call};
}
// A place that is closed when we come is said right here, while there is still time to change the order.
function shutText(s,live){if(!isAhead(s))return '';const eta=live?.get(s),day=hasDays()?dayPlan.find(d=>d.n===s.day)?.date:savedMeta().date;return hoursTrouble(s,Number.isFinite(eta)?eta:clockMs(s.arrivalTime),day||'')||''}
function walkTimes(){
 const next=stops.find(isAhead);if(!next)return;const facts=document.getElementById('walkFacts'),here=document.getElementById('hereTime'),put=(node,text)=>{if(node&&node.textContent!==text)node.textContent=text};
 put(facts,signText(next));
 if(here){const {since,until,call}=hereUntil(next),left=Math.round((until-Date.now())/MIN),bar=document.getElementById('hereBar'),part=Math.min(1,Math.max(0,(Date.now()-since)/Math.max(MIN,until-since)));
  put(here,left<=0?(call?'Time to go to '+call.name+'. ':'Time to go on. ')+'We planned to leave at about '+about(until)+'.':(call?'Leave at about '+about(until)+' for '+call.name+'.':'Here until about '+about(until)+'.')+' '+long5(left)+' left.');bar.hidden=!(until>since);bar.firstChild.style.width=Math.round(part*100)+'%';bar.setAttribute('aria-label',Math.round(part*100)+'% of the time here is gone')}
 const live=liveTimes();document.querySelectorAll('#visitProgress [data-shut]').forEach(node=>{const s=stops[Number(node.dataset.shut)];put(node,s?shutText(s,live):'')});document.querySelectorAll('#visitProgress [data-view]').forEach(node=>{const s=stops[Number(node.dataset.view)];put(node,s?viewWords(s,live):'')});document.querySelectorAll('.walk-then [data-at]').forEach(node=>{const s=stops[Number(node.dataset.at)],eta=live?.get(s);put(node,!s?'':hasSetTime(s)?clock(s.arrivalTime):Number.isFinite(eta)?'~'+about(eta):clock(s.arrivalTime))});
}
// The map shows the stretch we walk now, or the place on the card. A new card always moves the map;
// for the same card it stays for a minute where a finger left it.
let walkMapKey='',walkMapTo=null,walkPanned=0,youDot=null;
function drawYou(){if(!herePoint)return;if(!youDot)youDot=L.circleMarker([0,0],{radius:10,color:'#fff',weight:4,fillColor:'#2F66A8',fillOpacity:1,interactive:false});youDot.setLatLng([herePoint.lat,herePoint.lon]);if(onWalkScreen()&&Date.now()-herePoint.at<5*MIN){if(!map.hasLayer(youDot))youDot.addTo(map);youDot.bringToFront()}else youDot.remove()}
// The map takes the height that is left, at once and not a frame later: the card must not move under a finger.
function walkRoom(box=map.getContainer()){
 if(!onWalkScreen()||!box.offsetHeight)return 0;
 const clockRow=box.getBoundingClientRect().top+scrollY<5?parseFloat(getComputedStyle(document.body,'::before').height)||0:0; // the strip under the clock of the phone
 if(mapOpen)return clockRow;
 const screen=document.getElementById('lwScreens').getBoundingClientRect(),room=Math.round(Math.min(470+clockRow,Math.max(176+clockRow,box.offsetHeight+innerHeight-screen.bottom-scrollY)));if(room<box.offsetHeight-1||!peek&&room>box.offsetHeight+1)document.body.style.setProperty('--walk-map',room+'px');
 return clockRow;
}
const cardTop=()=>{const card=document.querySelector('#visitProgress>.kid-next');return card?card.getBoundingClientRect().top-(new DOMMatrix(getComputedStyle(card).transform)).m42:Infinity};
function walkMap(){
 const box=map.getContainer();if(!onWalkScreen()||!box.offsetHeight)return;const clockRow=walkRoom(box);
 if(map.getSize().y!==box.clientHeight||map.getSize().x!==box.clientWidth)map.invalidateSize({animate:false,pan:false});
 drawYou();const ahead=activeStopsNow(),at=ahead.indexOf(peek),to=at>0?peek:ahead[0]||dayEnds()[0]||walkStart();if(!to)return;const last=lastPlace(),from=at>0?ahead[at-1]:last&&last!==to?last:dayStart();
 if(mapOpen){
  // The whole day fits between the clock and the line at the bottom. After that the map belongs to the finger.
  const panel=document.querySelector('.map-panel')?.offsetHeight||110,all=dayStops(),key=['all',all.length,stops.indexOf(to),box.offsetWidth,box.offsetHeight].join('|');if(key===walkMapKey)return;walkMapKey=key;walkMapTo=null;map.invalidateSize({animate:false,pan:false});
  all.forEach((s,i)=>{if(markers[i]?.pinText)markers[i].setIcon(walkPin(s,markers[i].pinText)).setZIndexOffset(s===to?1000:0)});
  const points=[...all,...(herePoint&&Date.now()-herePoint.at<5*MIN&&!tooFar(to)?[herePoint]:[]),...(all.length?[]:[to])].map(p=>[Number(p.lat),Number(p.lon)]).filter(p=>p.every(Number.isFinite));
  if(points.length)map.fitBounds(points,{paddingTopLeft:[36,headEnd()+22],paddingBottomRight:[36,panel+30+(box.offsetHeight-innerHeight)],maxZoom:16,animate:false});return;
 }
 const spot=p=>p?Number(p.lat).toFixed(3)+','+Number(p.lon).toFixed(3):'',key=[spot(from),spot(to),stops.indexOf(to),box.offsetWidth,box.offsetHeight].join('|');if(key===walkMapKey&&to===walkMapTo||to===walkMapTo&&walkMapKey&&Date.now()-walkPanned<MIN)return;walkMapKey=key;walkMapTo=to;map.invalidateSize({animate:false,pan:false});
 dayStops().forEach((s,i)=>{if(markers[i]?.pinText)markers[i].setIcon(walkPin(s,markers[i].pinText)).setZIndexOffset(s===to?1000:0)});
 // The card covers the lower edge of the map, so the middle of what is free lies higher.
 const cover=Math.max(0,box.getBoundingClientRect().bottom-cardTop()),far=from?haversine(Number(from.lat),Number(from.lon),Number(to.lat),Number(to.lon)):0;
 // Looking ahead: the place itself in the middle. On the way: from here to the place.
 const top=Math.max(clockRow,headEnd()-Math.max(0,box.getBoundingClientRect().top+scrollY)),free=box.offsetHeight-cover-top; // the button of the menu stands in the middle above
 if(at<=0&&from&&far>30&&far<60000)map.fitBounds([[from.lat,from.lon],[to.lat,to.lon]],{paddingTopLeft:[44,top+20],paddingBottomRight:[44,cover+(free>120?26:18)],maxZoom:17,animate:false});
 else{map.setView([to.lat,to.lon],16,{animate:false});map.panBy([0,Math.round(box.offsetHeight/2-top-free/2)],{animate:false})}
}
function walkPin(s,text){const now=(peek||stops.find(isAhead))===s;return L.divIcon({className:'walk-pin'+(now?' now':''),html:String(text),iconSize:now?[36,36]:[26,26]})}
// ---- The whole day ----
// A look at the day without leaving the walk: a tap shows a stop on the sign. Planning is one step further.
function openDay(){
 planB={changed:true};lateDone=null;showLate();const live=liveTimes(),next=stops.find(isAhead),day=dayInfo(),list=dayStops(),left=activeStopsNow().filter(s=>!baseKind(s)).length;
 const card=planBox(day?dayName(day):'The whole day',[left?left===1?'1 stop left.':left+' stops left.':'No stops left.',paceText()].filter(Boolean).join(' ')),rows=document.createElement('div');rows.className='day-rows';let n=0;
 list.forEach(s=>{
  const i=stops.indexOf(s),kind=baseKind(s),number=kind?{car:'P',station:'T',hotel:'H'}[kind]:++n,ahead=isAhead(s),row=document.createElement(ahead?'button':'div'),put=(tag,cls,text)=>{const e=document.createElement(tag);e.className=cls;e.textContent=text;row.append(e);return e};
  row.className='day-row'+(ahead?s===next?' now':'':' off');const eta=live?.get(s),plan=clock(s.arrivalTime);
  put('span','day-dot',s.visited?'✓':s.skip?'–':number);put('b','day-time',!ahead?'':hasSetTime(s)?plan:Number.isFinite(eta)?'~'+about(eta):plan);const name=put('span','day-name',s.name);
  const note=!ahead?s.visited?'Done':s.skip==='unsure'?'Did you visit this?':'Left out':[s===next?isHere(s)&&!kind?'We are here':'Next':'',hasSetTime(s)?'Be there by then':''].filter(Boolean).join('. '),shut=ahead?shutText(s,live):'';
  if(note){const small=document.createElement('small');small.textContent=note;name.append(small)}if(shut){const small=document.createElement('small');small.className='bad';small.textContent=shut;name.append(small)}
  if(ahead)row.onclick=()=>changedOver(()=>{peek=s===next?null:s;showProgress();refreshTimes();window.scrollTo(0,0)});
  else if(!s.visited){const back=document.createElement('button');back.type='button';back.className='link';back.textContent='Put back';back.setAttribute('aria-label','Put '+s.name+' back');back.onclick=()=>{changedOver(()=>putBack(i));openDay()};row.append(back)}
  if(ahead)row.type='button';rows.append(row);
 });
 card.append(rows);const foot=document.createElement('div');foot.className='day-foot';
 [[canPlan()?'Change the plan':'Open the full plan',()=>changedOver(()=>showPlan(true))],[left?'Pause the walk':'End the walk',()=>changedOver(endWalk)]].forEach(([text,click])=>{const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=click;foot.append(b)});card.append(foot);openSheet();
}
// While something else is open the walk waits in one line above the tabs.
function showWalkBar(){
 const bar=document.getElementById('walkBar'),on=walkOn();bar.hidden=!on;if(!on)return;const next=stops.find(isAhead),text='Next: '+(next?next.name:'the way back');document.getElementById('walkBarNext').textContent=text;
}
function backToWalkNow(){window.lwShowScreen?.('route');showPlan(false)}
// ---- Plans changed ----
// One question, then one ready change. Set times are never moved.
function openChanged(){planB={changed:true};lateDone=null;showLate();changedWhy();openSheet()}
function changedList(card,rows){
 const list=document.createElement('div');list.className='changed-why';rows.filter(Boolean).forEach(([name,note,click])=>{const b=document.createElement('button');b.type='button';b.textContent=name;if(note){const small=document.createElement('small');small.textContent=note;b.append(small)}b.onclick=click;list.append(b)});card.append(list);
}
function changedOver(run){if(planB?.changed)planB=null;document.getElementById('planCard').innerHTML='';sheetOpen=false;updateNotice();run?.()}
// When the day ends with another list of stops, compared with now.
function endWith(list,stay=new Map(),free){const from=whereNow();if(!from)return NaN;const rows=timeline(from,{list:list(from.list),stay,free:free??from.free}),last=rows.at(-1);let time=last?last.leave:from.free,before=last?.stop||from.current;backTo().forEach(h=>{if(before)time+=walkMinutes(before,h)*MIN;before=h});return time}
// Up to a set time leaving a stop out gives more time before it; without one the day ends earlier.
function leaveOut(count,why){
 const from=whereNow(),next=stops.find(isAhead);if(!from)return [];
 const set=from.list.find(hasSetTime),index=from.list.indexOf(set),at=list=>set?timeline(from,{list}).find(r=>r.stop===set)?.eta:endWith(()=>list),now=at(from.list);
 return from.list.filter((s,i)=>(!set||i<index)&&!hasSetTime(s)&&!baseKind(s)&&!isMeal(s)&&!(s===next&&isHere(s))).map(s=>({s,saved:Math.round((now-at(from.list.filter(x=>x!==s)))/(5*MIN))*5})).filter(x=>x.saved>=5).sort((a,b)=>b.saved-a.saved).slice(0,count)
  .map(({s,saved})=>['Leave out '+s.name,set?'About '+long5(saved)+' more before '+set.name+'.':'Finish at about '+about(now-saved*MIN)+' instead of '+about(now)+'.',()=>changedOver(()=>changeWithUndo(()=>{s.skip='skipped'},s.name+' is left out',why||'You can put it back in “Whole day”.'))]);
}
function changedBack(card){backIcon(card,changedWhy)}
function changedWhy(){
 const next=stops.find(isAhead),set=activeStopsNow().find(hasSetTime);if(!next){changedOver();return}
 const card=planBox('What happened?',set?set.name+' at '+clock(set.arrivalTime)+' stays as it is.':'Every change can be taken back.');
 changedList(card,[['We are late','Or we want to stay longer',changedLate],['It is closed, or too busy',next.name,changedClosed],['The weather','Rain, wind or cold',()=>changedOver(()=>void checkRain())],['We are hungry','Find food close by',changedFood],['We are tired','Fewer steps, please',changedTired],
  window.lwCanMeet?.()?['We split up','Call everyone to one spot',()=>changedOver(()=>window.lwMeetForm())]:null,!walkBegun()?['We come another way','By car, by train or from another place',()=>changedOver(()=>{showPlan(true);openHow({step:'how'})})]:null,walkOn()?['We stop for now','Go on later, or on another day',()=>changedOver(endWalk)]:null]);
}
function changedLate(){
 if(findLate()){changedOver(()=>{refreshTimes();openSheet()});return}
 const next=stops.find(isAhead),here=isHere(next),end=here&&!activeStopsNow().some(hasSetTime)?endWith(x=>x,new Map(),(whereNow()?.free||Date.now())+30*MIN):NaN,rows=[here?['Stay 30 min longer',Number.isFinite(end)?'Finish at about '+about(end)+'.':'The next stops move by 30 min.',()=>changedOver(()=>changeWithUndo(()=>{const was=hereUntil(next),planned=was.since+stayMinutes(next)*MIN;next.visitMinutes=stayMinutes(next)+30+Math.max(0,Math.ceil((Date.now()-planned)/MIN))},'We stay longer at '+next.name,'The other stops move on.'))]:null,...leaveOut(3)].filter(Boolean);
 const card=planBox(here?'Stay longer, or save time?':'Save some time',rows.length?'Choose one. The other stops move by themselves.':'There is nothing left that could be left out.');changedList(card,rows);changedBack(card);
}
function changedClosed(){
 const next=stops.find(isAhead),ahead=activeStopsNow(),card=planBox('Not '+next.name+', then',ahead[1]?'After it comes '+ahead[1].name+'.':'It is the last stop.');
 changedList(card,[[ahead[1]?'Go on to '+ahead[1].name:'Finish here','We do not go to '+next.name+' today.',()=>changedOver(()=>changeWithUndo(()=>{next.skip='skipped'},next.name+' is left out',ahead[1]?'Next: '+ahead[1].name+'.':'No stops left.'))],canPlan()?['Another place close by','A museum, shops or a café instead',()=>{planB=null;openPlanB(next)}]:null]);changedBack(card);
}
function changedFood(){
 const next=stops.find(isAhead),meal=activeStopsNow().find(isMeal),from=lastPlace()||next,need=mealsToday()[0],card=planBox('Food first',meal?meal.name+' is in the plan'+(clock(meal.arrivalTime)?' at '+clock(meal.arrivalTime):'')+'.':'No meal is planned for later.');
 changedList(card,[meal&&meal!==next&&!hasSetTime(meal)&&canPlan()?['Go to '+meal.name+' now','About '+Math.max(1,Math.round(footMinutes(from,meal)))+' min on foot. The other stops come after it.',()=>changedOver(()=>goNow(meal))]:null,
  ['A quick bite close by','A café or a bakery on the way',()=>{planB=null;openPlanB();void planSearch(PLAN_B[3][0],PLAN_B[3][1])}],need?['Find a place for '+(need.kind==='Snack'?'a break':need.kind.toLowerCase()),'Near '+need.after.name+', at about '+about(need.at),()=>changedOver(()=>askMealNow(need))]:null]);changedBack(card);
}
function changedTired(){
 const next=stops.find(isAhead),here=isHere(next),rest=activeStopsNow().filter(s=>!hasSetTime(s)&&!baseKind(s)),kept=activeStopsNow().find(hasSetTime),home=dayEnds()[0]||backTo()[0],card=planBox('An easier day','Choose one. You can take it back.');
 changedList(card,[!here&&!baseKind(next)?['Go by bus or train','To '+next.name,()=>changedOver(checkTransport)]:null,...leaveOut(1,'Less to walk today.'),rest.length?[kept?'Only '+kept.name+' today':home?'Go back to '+home.name:'Finish here',kept?'Rest until then. The other '+(rest.length===1?'stop is':rest.length+' stops are')+' left out.':(rest.length===1?'1 stop is':rest.length+' stops are')+' left out.',()=>changedOver(()=>changeWithUndo(()=>{rest.forEach(s=>{if(s===next&&here){s.visited=true;s.markedAt=new Date().toISOString()}else s.skip='skipped'})},kept?'Only '+kept.name+' is left':'The walk ends here','You can put the stops back in “Whole day”.'))]:null]);changedBack(card);
}
// The sign of one stop: the next one says how far it is, a later one what is planned.
function signInto(card,over,name,...lines){
 const put=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;return e},big=put('strong',name);big.style.setProperty('--name',name.length>34?'25px':name.length>22?'30px':'38px');card.append(...(over?[put('div',over)]:[]),big,...lines.filter(Boolean));
}
function stopSign(s){
 const ahead=activeStopsNow(),at=ahead.indexOf(s),card=document.createElement('div'),line=(cls,text)=>{const e=document.createElement('div');e.className=cls;e.textContent=text;return e},viewLine=x=>{const e=line('walk-view',viewWords(x,liveTimes()));e.dataset.view=stops.indexOf(x);return e};card.className='kid-next';
 if(at<1){const pick=carLeaves();signInto(card,dayStops().some(x=>x.visited&&!baseKind(x))?'':'First stop',s.name,line('sign-facts',pick?.after===s?'First back to '+pick.car.name+', then drive.':signText(s)),line('walk-shut',shutText(s,liveTimes())),viewLine(s),betterHour(s)?line('sign-best',bestTime(s,routeMeta().date||'').words+'.'):null,noteBlock(noteParts(s.notes).note,...(mayGuide(s)?[90,70,true]:[150,110])));return card}
 const before=ahead[at-1],time=clock(s.arrivalTime),stay=stayText(s.visitMinutes);card.classList.add('peek');
 signInto(card,at===1?'After that':'Later, stop '+(at+1)+' of '+ahead.length,s.name,line('',[time?(hasSetTime(s)?'Be there by ':'Planned for ')+time:'',stay&&'Stay about '+stay,isGap(before,s)?'A ride from '+before.name:'About '+Math.max(1,Math.round(walkMinutes(before,s)))+' min from '+before.name].filter(Boolean).join('. ')+'.'),viewLine(s),noteBlock(noteParts(s.notes).note,150,110));return card;
}
// ---- Where to now? Asked when it matters: on a pause and after the last stop. ----
let goAsk=null; // {step:'choose'|'hotel'|'wait'}
// The place becomes the finish of the day. A hotel or a flat is where the next days begin and end too.
function goBackTo(place,every){
 const n=dayN(),p={name:place.name,address:place.address||place.name,lat:Number(place.lat),lon:Number(place.lon)};goAsk=null;
 changeWithUndo(()=>{
  const meta=savedMeta(),endAt={...meta.endAt,[n]:p},startAt={...meta.startAt};
  if(every&&hasDays())dayPlan.filter(d=>d.n>n&&!stops.some(s=>s.day===d.n&&['car','station'].includes(baseKind(s)))).forEach(d=>{endAt[d.n]||=p;startAt[d.n]||=p});
  setMeta({endAt,startAt,noBase:(meta.noBase||[]).filter(x=>x!==n),...(every&&hasDays()?{sleep:'hotel'}:{})});
 },'Finish: '+p.name,every&&hasDays()?'The next days begin and end there too.':'');
}
async function goToStation(){
 const from=lastPlace()||lastMark()?.stop||dayStops()[0];goAsk={step:'wait'};showProgress();
 try{const best=await stationNear(from);best.name=baseTitle('station',best.name);goBackTo(await ownPlace(best))}
 catch(e){goAsk={step:'choose',note:(e.message||String(e)).replace(/\.?$/,'.')};showProgress()}
}
function goBackCard(home,title){
 const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;if(tag==='button')e.type='button';return e},box=make('div','go-back'),step=goAsk?.step,button=(text,cls,click)=>{const b=make('button',cls,text);b.onclick=click;return b},go=next=>()=>{goAsk=next;showProgress()};
 if(step==='wait'){box.append(make('div','','Looking for a station…'));return box}
 if(step==='hotel'){
  const form=make('form','how-field'),input=make('input'),find=make('button','secondary','Find'),said=make('div','note');find.type='submit';input.id='goField';input.placeholder='Name or address';input.autocomplete='off';input.setAttribute('aria-label','Name or address of the hotel or flat');input.value=goAsk.text||'';input.oninput=()=>{if(goAsk)goAsk.text=input.value};
  form.onsubmit=async e=>{e.preventDefault();const text=input.value.trim();if(!text){input.focus();return}find.disabled=true;find.textContent='Looking…';const p=await findNearRoute(text).catch(()=>null);if(goAsk?.step!=='hotel')return;find.disabled=false;find.textContent='Find';if(p)goBackTo({...p,name:text},true);else said.textContent='Not found. Write the street and the town, or the postcode.'};
  form.append(input,find);const known=savedExtras().filter(p=>Number.isFinite(Number(p.lat))&&p.lat!==''&&(baseKind(p)==='hotel'||/sleep|stay|hotel|отел|прожив/i.test(p.why||'')&&!Number(p.visitMinutes))).slice(0,3);
  box.append(make('b','','Which hotel or flat?'),...known.map(p=>button(p.name,'how-option',()=>goBackTo(p,true))),form,said,button('Not now','link',go(null)));return box;
 }
 const row=make('div','how-three');if(!home)row.style.gridTemplateColumns='1fr 1fr';
 row.append(...(home?[button('The start','',()=>goBackTo(home))]:[]),button('A hotel or flat','',go({step:'hotel'})),button('The nearest station','',()=>void goToStation()));
 box.append(make('b','',title),row);if(goAsk?.note)box.append(make('div','note',goAsk.note));return box;
}
function showProgress(){
 const progress=document.getElementById('visitProgress'),shown=dayStops(),plain=onWalkScreen();if(!progress)return;progress.innerHTML='';
 const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;if(tag==='button')e.type='button';return e};
 const places=shown.filter(s=>!baseKind(s)),done=places.filter(s=>s.visited).length,remaining=activeStopsNow().length,skipped=shown.filter(s=>!s.visited&&s.skip==='skipped').length,unsure=unsureStops().length,nextIndex=stops.findIndex(isAhead),next=remaining?stops[nextIndex]:null;
 const ends=dayEnds(),back=!remaining&&shown.length?ends.find(e=>lastMark()?.stop!==e)||(!ends.length&&finishNow()==='loop'&&shown.length>1?pointOf('startAt')||walkStart():null):null,later=back&&ends[ends.indexOf(back)+1],over=unsure||skipped?'No stops left on this walk.':'All stops visited. Great walk!';
 if(transport&&transport.stop!==next)transport=null;
 showWalkBar();if(walkOn()&&planOpen)return;
 const setTime=make('div','stop-time');setTime.id='setTimeLine';setTime.style.display='none';
 const way=(text,to)=>{const a=externalLink(make('a','button',text),directionsUrl([to],to===next&&baseKind(to)==='car'?'driving':to===next&&(rideAhead(to)||baseKind(to)==='station')||tooFar(to)?'transit':'walking'));a.id='navigateNext';return a};
 if(!plain||!next&&!back)mapOpen=false;document.body.classList.toggle('map-open',mapOpen);
 document.body.classList.toggle('at-place',plain&&!mapOpen&&!peek&&isHere(next)&&!baseKind(next));document.body.classList.toggle('no-map',plain&&!next&&!back);
 if(plain){
  let card=make('div','kid-next');const day=dayInfo(),ahead=activeStopsNow(),here=isHere(next)&&!baseKind(next),two=(...list)=>{const box=make('div','walk-two');box.append(...list.filter(Boolean));return box};
  const act=(text,click,cls='')=>{const b=make('button',cls,text);b.onclick=click;return b},row=make('div','walk-links'),link=(text,click)=>row.append(act(text,click,'link'));
  // The guide is what we come for: every card has it as a button of its own, also long before we are there.
  const guideButton=s=>{
   const audio=audioAt(s).length;if(!mayGuide(s)&&!audio)return[];const guide=guideOf(s),items=guide?guide.rooms.flatMap(r=>r.items).filter(x=>!x.look||x.look.on):[],seen=items.filter(x=>x.seen).length,b=act('',()=>{hereSee=null;openGuide(s)},'walk-guide'+(guide||audio?'':' to-make'));
   b.append(make('b','',guide?'Open the guide':audio?'Listen':'Make a guide'));if(audio&&!seen)b.append(' ',make('small','',audioCount(audio)));else if(items.length)b.append(' ',make('small','',seen?seen+' of '+items.length+' seen':items.length===1?'1 thing to see':items.length+' things to see'));return[b];
  };
  const codeButton=s=>{const files=filesFor(s);if(!files.length){const b=toBuyAt(s);if(!b)return[];const a=buyLink(b,(tag,cls,text)=>{const e=document.createElement(tag);e.className='walk-buy';e.append(make('b','',text==='Find'?'Find tickets':text==='Prices'?'Ticket prices':'Buy tickets'));return e});a.append(make('small','',buyWords(b)));return[a]}const b=act('',()=>openCodes(files,s.name),'walk-codes'),n=codeCount(files);b.append(make('b','','Show the tickets'));if(n>1)b.append(' ',make('small','',String(n)));return[b]};
  walkTiles();
  const sign=(...lines)=>signInto(card,...lines);
  const main=a=>{a.classList.add('main');return a};
  if(peek&&(!ahead.includes(peek)||peek===next))peek=null;
  if(mapOpen){const s=peek||next||back,time=peek?clock(peek.arrivalTime):'';progress.append(mapPanel(s,peek?(time?(hasSetTime(peek)?'Be there by ':'Planned for ')+time+'.':''):next?null:'No stops left. We go back.'));walkTimes();requestAnimationFrame(walkMap);return}
  const atPlace=here&&!peek;
  if(next&&peek){
   const at=ahead.indexOf(peek);card=stopSign(peek);
   progress.append(card,flipBar(),two(main(way('Show the way',peek)),canPlan()?act('Go here now',()=>goNow(peek)):null),...codeButton(peek),...guideButton(peek));link('Back to the next stop',()=>flip(-at));progress.append(row);
  }else if(next){
   const kind=baseKind(next),finish=act(kind==='car'?'Parked, next':kind==='station'?'Arrived, next':remaining>1?'Done, next '+(ahead[1].name.length>26?'stop':ahead[1].name):'Done here',()=>{notHere=null;toggleVisited(nextIndex);window.scrollTo(0,0)}),guide=guideOf(next);finish.classList.add('walk-done');
   if(here){
    const head=make('div','here-head'),top=make('div','here-top'),line=make('p'),bar=make('div','here-bar'),fill=make('i');line.id='hereTime';bar.id='hereBar';bar.setAttribute('role','img');bar.append(fill);
    top.append(make('h1','',next.name));head.append(top,line,bar,grabHandle());progress.append(head,...codeButton(next),...guideButton(next));
    const things=guide?guide.rooms.flatMap((r,ri)=>r.items.map((item,ii)=>({r,ri,item,ii}))).filter(x=>!x.item.look||x.item.look.on):[],note=noteBlock(next.notes);
    if(note){note.className='here-text';progress.append(note)}
    if(things.length){
     // Three things that are not seen yet; what was ticked stays on its place until the screen is opened again.
     if(hereSee?.stop!==next)hereSee={stop:next,keys:things.filter(x=>!x.item.seen).slice(0,3).map(x=>x.ri+'.'+x.ii)};
     const list=make('ul','here-see');things.filter(x=>hereSee.keys.includes(x.ri+'.'+x.ii)).forEach(({r,ri,item,ii})=>{
      const li=make('li'),label=make('label'),tick=make('input');tick.type='checkbox';tick.checked=item.seen;tick.onchange=()=>{const now=guideOf(next),one=now?.rooms[ri]?.items[ii];if(!one)return;one.seen=tick.checked;keepGuide(next,now);const n=[...document.querySelectorAll('.here-see input')].indexOf(tick);showProgress();refreshTimes();document.querySelectorAll('.here-see input')[n]?.focus({preventScroll:true})};
      label.append(tick,make('b','',item.name));if(!item.seen){const where=item.look?.where||r.room;if(item.why||where)label.append(make('small','',[where,item.why].filter(Boolean).join('. ')));if(item.kids)label.append(make('small','kids',item.kids))}li.append(label);list.append(li)});
     progress.append(list);
    }
    link('Not here yet',()=>notHereYet(next));progress.append(two(main(finish)),row);
   }else{
    const pick=carLeaves(),toCar=pick?.after===next;card=stopSign(next);const facts=card.querySelector('.sign-facts');if(!toCar)facts.id='walkFacts';card.querySelector('.walk-shut').dataset.shut=nextIndex;
    const drive=()=>externalLink(make('a','button','Drive to the next stop'),directionsUrl([next],'driving')),arrive=kind?finish:act('We are here',()=>weAreHere(next));arrive.id='weAreHere';
    progress.append(card,flipBar(),...(toCar?[two(main(way('Show the way to the car',pick.car)),drive()),two(arrive)]:[two(main(way('Show the way',next)),arrive)]),...codeButton(next),...guideButton(next));
    {const hour=betterHour(next);if(hour)link('Come at '+hour,()=>comeAt(next,hour))}
    progress.dataset.far=farAhead(next);if(farAhead(next))link('Go by transport?',checkTransport);if(!canPlan()&&!kind)link('Skip this stop',()=>skipStop(nextIndex));if(row.firstChild)progress.append(row);
   }
  }else if(back){
   sign('No stops left. We go back to',back.name);progress.append(card);const buttons=[main(way('Show the way',back))];
   if(later)buttons.push(externalLink(make('a','button','Then to '+later.name),directionsUrl([later],drives(back,back)?'driving':'transit')));progress.append(make('div','flip-bar'),two(...buttons));
  }else{
   // The walk ended elsewhere: the car or the hotel may still be at the start.
   const start=ends.length?null:pointOf('startAt')||walkStart(),home=start&&shown.length>1&&lastMark()?.stop!==start&&!isHere(start);
   sign('',over,home?make('div','','We started at '+start.name+'.'):null);progress.append(card);if(home)progress.append(make('div','flip-bar'),two(main(way('Back to the start',start))));progress.append(goBackCard(null,home?'Or somewhere else?':'Where do you go now?'));
   const end=make('button','secondary','End the walk');end.id='endHere';end.onclick=endWalk;progress.append(two(end));
  }
  if(!peek&&ahead.filter(s=>!baseKind(s)).length<=(here?1:0))partWays(progress);
  if(!atPlace&&(next||back))card.append(grabHandle());
  if(next){card.classList.add('flip');if(!atPlace)swipeable(card)}
  // What comes after: the next stop, the next set time and a place that will be closed by then. A tap shows it on the sign.
  if(next&&!peek){const then=make('div','walk-then'),set=ahead.slice(1).find(hasSetTime),times=liveTimes(),closed=ahead.slice(1).find(s=>shutText(s,times)),rows=[...new Set([ahead[1],set,closed].filter(Boolean))].sort((a,b)=>ahead.indexOf(a)-ahead.indexOf(b));progress.dataset.shut=closed?.name||'';
   rows.forEach(s=>{const b=make('button'),time=make('b');b.append(time,make('span','',s.name+(hasSetTime(s)?', be there by then':'')));b.onclick=()=>{peek=s;showProgress();refreshTimes();window.scrollTo(0,0)};const shut=make('small','walk-shut');time.dataset.at=shut.dataset.shut=stops.indexOf(s);b.append(shut);then.append(b)});if(rows.length)progress.append(then)}
  const count=make('div','walk-head',[day?'Day '+day.n:'',done+' of '+places.length+' done',skipped?skipped+' skipped':''].filter(Boolean).join(', ')+'. ');{const pace=make('span','',paceText());pace.id='paceLine';count.append(pace)}progress.append(count);
  measureScreen();walkTimes();walkRoom();requestAnimationFrame(walkMap);
 }else{
  const head=make('div','now-head'),info=make('div','now-next',next?'Next: '+next.name:back?'No stops left. Head back to '+back.name+'.':shown.length?over:'Add your first stop to plan a walk.');
  head.append(info,make('span','now-count',shown.length?done+' of '+places.length+(halfWalked()?' done':'')+(skipped?' · '+skipped+' skipped':''):''));setTime.style.margin='0 0 10px';const dayLine=make('div','day-line');dayLine.id='dayLine';progress.append(head,setTime,dayLine);showDayLine();
  if(next){const start=make('button','',halfWalked()?'Continue the walk':'Start the walk');start.id='startWalk';start.style.width='100%';start.onclick=startWalk;progress.append(start);
   if(walkPaused()&&Date.now()-savedMeta().ended.at<3*3600000){const end=dayEnds()[0],start=pointOf('startAt')||walkStart(),home=start&&lastMark()?.stop!==start?start:null;if(end&&!goAsk){const to=way('Show the way to '+end.name,end);to.className='button secondary';to.style.cssText='width:100%;margin-top:8px';const other=make('button','link','Somewhere else');other.style.width='100%';other.onclick=()=>{goAsk={step:'choose'};showProgress()};progress.append(to,other)}else progress.append(goBackCard(home,'Where do you go now?'))}
   if(halfWalked()&&canPlan()){const again=make('button','secondary','Start over');again.id='startOver';again.style.cssText='width:100%;margin-top:8px';again.onclick=startOver;progress.append(again)}if(readyPlan()){const look=make('button','secondary','Before you go');look.id='openReady';look.style.cssText='width:100%;margin-top:8px';look.onclick=()=>openReady(true);progress.append(look)}}
  else if(back)progress.append(way('Navigate back to start',back));
  if(!next&&done&&!manyDays()&&!stops.some(isAhead)&&canPlan()){const again=make('button','','Walk it again');again.id='walkAgain';again.style.cssText='width:100%;margin-top:8px';again.onclick=()=>void walkAgain();const sum=make('div','',walkSummary());sum.id='walkSummary';progress.append(sum,again,make('div','note','A new walk with the same places, for another day. This one stays as it is.'))}
 }
 if(transport)progress.append(transport.node);
 const following=dayInfo()&&!remaining&&!back?dayPlan.find(d=>d.n>dayView&&stops.some(s=>s.day===d.n&&!s.visited&&!s.skip)):null;
 if(!remaining&&!following&&!unsure&&done&&window.lwCanShare?.()){const tell=make('button','secondary','Share this walk');tell.id='shareEnd';tell.style.cssText='width:100%;margin-top:8px';tell.onclick=()=>{window.lwShowScreen('route');if(onWalkScreen())showPlan(true);openWalkSheet();if(document.getElementById('sharePanel').hidden)void window.lwShareWalk();document.getElementById('sharePanel').scrollIntoView({block:'center'})};if(onWalkScreen()){const box=make('div','walk-two');box.append(tell);progress.append(box)}else progress.append(tell)}
 if(following){const go=make('button','','Go to '+dayName(following));go.style.cssText=plain?'width:calc(100% - 40px);min-height:50px;margin:10px 20px 0':'width:100%;margin-top:8px';go.onclick=()=>showDay(following.n);progress.append(go)}
 if(unsure){const ask=make('button','link',unsure===1?'1 stop to confirm':unsure+' stops to confirm');ask.style.width='100%';ask.onclick=()=>showPassed({scroll:true});progress.append(ask)}
}
function render(){
 placeAsk();
 document.getElementById('stops').innerHTML='';
 const shown=dayStops();renderDays();document.getElementById('groupNearby').hidden=!hasDays();showHow();showComparing();
 // On the way there is a screen of its own: the next stop, then the rest. The map and the tools are one tap away.
 const body=document.body.classList,plain=onWalkScreen(),changed=body.contains('on-walk')!==plain;body.toggle('walking',walkOn()&&!plain);body.toggle('on-walk',plain);if(changed){walkMapKey='';map.attributionControl.setPosition(plain?'topright':'bottomright');if(!plain){youDot?.remove();setTimeout(fitMap,60)}}
 const remaining=activeStopsNow().length,unsure=unsureStops().length;showProgress();showReady();
 markers.forEach(m=>map.removeLayer(m));markers=[];
 sunsetSaid=sunsetNews();const freeTime=freeBefore();let number=0,heading=null,before=null;legRows=[];startRow=null;timeRows=[];
 stops.forEach((s,i)=>{
  if(!inDay(s))return;
  if(hasDays()&&!dayView&&s.day!==heading){heading=s.day;number=0;const title=document.createElement('h3');title.className='day-head';title.textContent=dayName(dayPlan.find(d=>d.n===s.day)||{n:s.day},true);document.getElementById('stops').appendChild(title);const edges=dayEdges(s.day);if(edges){const p=document.createElement('div');p.className='note day-edges';p.textContent=edges;document.getElementById('stops').appendChild(p)}}
  const kind=baseKind(s),letter={car:'P',station:'T',hotel:'H'}[kind];if(!kind)number++;
  const m=L.marker([s.lat,s.lon],plain?{icon:walkPin(s,letter||number)}:{}).addTo(map).bindPopup(stopPopup(s,number-1));if(plain)m.pinText=letter||number;markers.push(m);
  const el=document.createElement('div');el.className='stop';if(onWalkScreen()&&stops.find(isAhead)===s)el.classList.add('now');
  el.innerHTML=`<div class="num">${s.visited?'✓':s.skip==='unsure'?'?':s.skip?'–':letter||number}</div><div class="info"><div class="name"></div><div class="addr"></div></div><div class="actions"><button class="secondary" aria-label="Open" aria-expanded="${openStop===s}"><span class="stop-chevron" aria-hidden="true">›</span></button></div>`;
  if(!isAhead(s)){el.classList.add('off');m.setOpacity(.45);}
  if(!s.visited&&s.skip){const state=document.createElement('div');state.className='stop-state';state.textContent=s.skip==='unsure'?'Did you visit this? ':'Skipped ';const back=document.createElement('button');back.type='button';back.className='link';back.textContent='Put back in route';back.onclick=()=>putBack(i);state.appendChild(back);el.querySelector('.info').appendChild(state);}
  el.querySelector('.name').textContent=s.name;el.querySelector('.name').style.textDecoration=s.visited?'line-through':'none';{const files=filesFor(s).filter(f=>f.for===placeKey(s));if(files.length){const b=document.createElement('button');b.type='button';b.className='link stop-guide';b.textContent='Tickets ›';b.setAttribute('aria-label','Tickets for '+s.name);b.onclick=()=>openCodes(files,s.name);el.querySelector('.info').append(b)}}{const b=filesFor(s).length?null:toBuyAt(s);if(b){const go=document.createElement('button');go.type='button';go.className='link stop-guide stop-buy';go.textContent='Tickets: '+buyWords(b).replace(/: (?=[^:]*$)/,', ')+' ›';go.setAttribute('aria-label','Buy tickets for '+s.name+': '+buyWords(b));go.onclick=()=>openTickets(placeKey(s));el.querySelector('.info').append(go)}}if(guideOf(s)||audioAt(s).length){const look=document.createElement('button'),say=guideOf(s)?'What to see':'Listen';look.type='button';look.className='link stop-guide';look.textContent=say+' ›';look.setAttribute('aria-label',say+' at '+s.name);look.onclick=()=>openGuide(s);el.querySelector('.info').append(look)}
  {const warn=document.createElement('div');warn.className='stop-closed';el.querySelector('.info').append(warn);const view=document.createElement('div');view.className='stop-view';el.querySelector('.info').append(view);timeRows.push({s,node:el.querySelector('.addr'),warn,view,address:openStop===s?s.address:''});}
  if(hasSetTime(s)&&!s.visited){const time=document.createElement('div');time.className='stop-time';time.textContent='Be here by '+clock(s.arrivalTime);if(freeTime.get(s)>=20)time.textContent+='. Free time before it: about '+longText(freeTime.get(s));el.querySelector('.addr').after(time);}
  if(isAhead(s)){const date=(s.day?dayPlan.find(d=>d.n===s.day)?.date:savedMeta().date)||'',best=bestHours(s,date),sky=sunsetSky(s,best,date);if(best){const line=document.createElement('div');line.className='stop-best';line.classList.toggle('no-sun',sky==='hidden');line.textContent=(sky==='hidden'?'Clouds will hide the sunset, no need to wait for it':best.words+(best.why?': '+best.why:'')+(sky==='maybe'?'. Clouds may hide it':sky?'. It may be cloudy, look again a day before':''))+(!hasSetTime(s)&&freeTime.get(s)>=20?'. Free time before it: about '+longText(freeTime.get(s)):'');el.querySelector('.info').append(line);const hour=betterHour(s);if(hour){const b=document.createElement('button');b.type='button';b.className='link stop-later';b.textContent='Come at '+hour;b.setAttribute('aria-label','Come to '+s.name+' at '+hour);b.onclick=()=>comeAt(s,hour);el.querySelector('.info').append(b)}}}
  const more=el.querySelector('.actions button'),open=()=>{openStop=openStop===s?null:s;editForm=null;render();};more.setAttribute('aria-label','Options for '+s.name);more.onclick=open;for(const part of ['.name','.addr','.num'])el.querySelector(part).onclick=open;
  if(openStop===s)el.append(...stopMenu(s,i));
  // The day begins at a car park, a station or the hotel: that row says so and can be changed.
  const lead=isAhead(s)&&!before&&!manyDays()&&!dayStart()&&!walkBegun();
  if(lead&&kind){el.classList.add('edge-stop');el.querySelector('.name').textContent='Start: '+s.name;const when=document.createElement('div');when.className='addr';el.querySelector('.addr').after(when);const next=dayStops().find(x=>isAhead(x)&&!baseKind(x));startRow={node:when,base:s,next};if(canPlan()){const b=document.createElement('button');b.type='button';b.className='link edge-change';b.textContent='Change';b.onclick=()=>openHow({step:'how'});el.querySelector('.actions').prepend(b)}}
  else if(lead&&!howStep()?.auto)document.getElementById('stops').appendChild(edgeRow('•','Start: at the first stop','',()=>openHow({step:'how'}),'none'));
  if(isAhead(s)&&!before&&!manyDays()&&dayStart()){const leg=document.createElement('div');leg.className='leg';document.getElementById('stops').appendChild(leg);legRows.push({node:leg,a:dayStart(),b:s,from:true});}
  const drive=isAhead(s)?carLeaves():null;
  if(drive?.after===s&&drive.before!==drive.car){const leg=document.createElement('div');leg.className='leg';document.getElementById('stops').appendChild(leg);legRows.push({node:leg,a:drive.before,b:drive.car,home:'Back to '});before=drive.car;}
  if(isAhead(s)){if(before&&(before.day===s.day||before===drive?.car)){const leg=document.createElement('div');leg.className='leg';leg.hidden=true;document.getElementById('stops').appendChild(leg);legRows.push({node:leg,a:before,b:s});}before=s;}
  document.getElementById('stops').appendChild(el);
 });
 // The way back is a part of the walk, so it stands at the end of the list.
 if(!manyDays()&&before)backTo().forEach((home,i,all)=>{const leg=document.createElement('div');leg.className='leg home';document.getElementById('stops').appendChild(leg);legRows.push({node:leg,a:all[i-1]||before,b:home,home:i?'Then to ':'Back to ',last:i===all.length-1});});
 if(!manyDays()&&before&&!backTo().length&&!howStep()?.auto)document.getElementById('stops').appendChild(edgeRow('•','Finish: at the last stop','',()=>openHow({step:'finish'}),'none'));
 showRowTimes();showWhen();showGuides();showExtras();showPicks();showLegs();showTrain();showMapsLink();window.lwShowSaveState?.();window.lwSendMarksSoon?.();
 // Keep an open question in step with the list; ask what is still open once nothing is left.
 if(document.getElementById('passedCard').firstChild||(!remaining&&unsure&&!passed))showPassed();
 refreshTimes();askOrderHint();if(!document.body.classList.contains('simple'))audioSoon(stops);
 countSteps();
}


function toggleVisited(i){
 const s=stops[i];if(!s)return;
 // Marked on the spot, the hours are known too. A mark made later from the list says only that we were there.
 const there=!s.visited&&walkOn()&&isHere(s);if(there)visitTimes(s,Date.now());else if(s.visited){s.actualArrivalAt='';s.actualDepartureAt=''}
 s.visited=!s.visited;s.skip='';s.markedAt=s.visited?new Date().toISOString():'';if(stay?.key===stayKey(s))keepStay(null);
 // Removing the mark also takes back the question it raised.
 if(!s.visited&&passed?.at===s&&passed.gap){passed.gap.forEach(x=>{if(x.skip==='unsure')x.skip=''});closePassed();}
 save();
 if(s.visited)passedBefore(s);
 const next=stops.find(isAhead);
 routeActionMessage(s.visited?(next?'Marked as visited: '+s.name+'. Next: '+next.name+'.':'No stops left to visit.'):'Visit mark removed: '+s.name+'.');
 void startPassedWatch();
}
function move(i,d){const j=stops[i]?neighbour(i,d):-1;if(j<0)return;[stops[i],stops[j]]=[stops[j],stops[i]];const timed=tidyTimes([stops[i].day]);save();routeActionMessage('Stop order changed. '+(timed?'Planned times are worked out again. ':'')+finishText())}
function removeStop(i){const s=stops[i];if(!s)return;changeWithUndo(()=>{stops.splice(i,1);retimeDay(s.day||0)},s.name+' is out of the route',finishText())}
function toggleAdd(){const p=document.getElementById('addPanel');const list=document.getElementById('stops');if(p.nextElementSibling!==list)list.parentNode.insertBefore(p,list);const opening=p.style.display!=='block';p.style.display=opening?'block':'none';if(!opening)insteadOf=null;const old=replacing();p.querySelector('b').textContent=old?'Instead of “'+old.name+'”':'New stop';if(opening){showLand();document.getElementById('addSaid').textContent='';document.getElementById('addFound').replaceChildren();const known=document.getElementById('addKnown');known.added=()=>{if(p.style.display==='block')toggleAdd()};void showKnown(known,'Or a known place nearby',1500);p.scrollIntoView({behavior:'smooth',block:'nearest'});setTimeout(()=>document.getElementById('placeName').focus({preventScroll:true}),250)}}
async function addStop(picked=null){
 const field=document.getElementById('placeName'),name=field.value.trim(),address=document.getElementById('placeAddress').value.trim(),panel=document.getElementById('addPanel'),said=document.getElementById('addSaid'),found=document.getElementById('addFound');
 said.textContent='';found.replaceChildren();if(!name&&!address){said.textContent='Write the name of the place.';field.focus();return}
 const button=panel.querySelector('.row button');
 const originalLabel=button.textContent;
 button.disabled=true;button.textContent='Searching…';
 try{
  if(!picked){
   const {anchor,land,around,list}=await placeChoices(address||name),where=anchor?(anchor.town?'in ':'near ')+anchor.name:land?'in '+landWords(land):'';
   if(!list.length){said.textContent='“'+(address||name)+'” was not found. Check the spelling, or add the name of the town.';return}
   if(!around||list.length>1){
    said.textContent=around?'Which one?':where?'Not found '+where+'. Is it one of these?':'Which one? Add the name of the town to see others.';
    found.replaceChildren(...list.map(p=>{const b=sheetRow(p.name,[p.about,p.away===null?'':around?farText(p.away):Math.round(p.away/1000)+' km away'].filter(Boolean).join(' · '),()=>void addStop({...p,town:anchor?.town||''}));b.classList.add('place-choice');return b}));return;
   }
   picked={...list[0],town:anchor?.town||''};
  }
  if(picked.feature)shareAsked(address||name,picked.feature);
  const newStop={name:name||picked.name,address:address||[picked.name,picked.about].filter(Boolean).join(', '),lat:picked.lat,lon:picked.lon};rememberExact(newStop);
  const old=replacing();if(old){toggleAdd();field.value='';document.getElementById('placeAddress').value='';putInstead(old,newStop);return}
  if(!stops.length&&picked.town&&!savedMeta().city)localStorage.setItem('lw-route-meta',JSON.stringify({...savedMeta(),city:picked.town}));
  // Insert the new stop where it adds the least extra walking distance,
  // preserving the relative order of all existing unvisited stops.
  const active=activeStopsNow(),start=walkStart(),places=[...active,...(start&&!active.includes(start)?[start]:[]),newStop];
  let legs=(a,b)=>haversine(Number(a.lat),Number(a.lon),Number(b.lat),Number(b.lon));
  if(active.length){
   try{
    const locations=places.map(s=>({lat:Number(s.lat),lon:Number(s.lon)}));
    const matrix=(await askWalkServer('sources_to_targets',{sources:locations,targets:locations,costing:'pedestrian',units:'kilometers'})).sources_to_targets;
    if(!Array.isArray(matrix)||matrix.length!==locations.length)throw Error('Invalid distance matrix');
    legs=(a,b)=>matrix[places.indexOf(a)]?.[places.indexOf(b)]?.distance??NaN;
   }catch(e){/* straight-line distances are used instead */}
  }
  // Stops may have been edited while the services were responding.
  if(!sameActiveStops(active))legs=(a,b)=>haversine(Number(a.lat),Number(a.lon),Number(b.lat),Number(b.lon));
  const targetIndex=cheapestInsertIndex(newStop,activeStopsNow(),legs);
  stops.splice(targetIndex,0,newStop);if(hasDays()&&!newStop.day)sortIntoDays();retimeDay(newStop.day||0);
  document.getElementById('placeName').value='';
  document.getElementById('placeAddress').value='';
  toggleAdd();save();
  routeActionMessage('Stop added at the most convenient point in the route. Check the order and adjust it with the arrows if needed.');
 }catch(e){said.textContent=navigator.onLine===false?'You need a connection to search.':'The map does not answer now. Try again in a minute.'}
 finally{button.disabled=false;button.textContent=originalLabel}
}
let routeBuildToken=0;
// Draws one line through the current unvisited stops. Resolves to true when drawn,
// false when it could not be, and null when a newer rebuild replaced this one.
async function route(origin=null){
 const buildToken=++routeBuildToken;
 map.eachLayer(layer=>{if(layer instanceof L.Polyline && !(layer instanceof L.Polygon))map.removeLayer(layer);});
 line=null;document.getElementById('routeRetry').style.display='none';
 const distance=document.getElementById('distance'),duration=document.getElementById('duration');
 const activeStops=activeStopsNow(),end=loopEnd();
 if(!activeStops.length){distance.textContent=dayStops().length?'No stops left':'No stops yet';duration.textContent=dayStops().length?'Add another place to continue':'Add a place to start';return true}
 const points=[...(origin?[origin]:[]),...dayChain()];
 if(points.length===1){distance.textContent='1 stop remaining';duration.textContent='Route ends at '+activeStops[0].name;showOnMap(()=>map.setView([activeStops[0].lat,activeStops[0].lon],15));return true}
 distance.textContent='Calculating route…';duration.textContent='';
 try{
  const data=await askWalkServer('route',{locations:points.map(s=>({lat:s.lat,lon:s.lon})),costing:'pedestrian',units:'kilometers',shape_format:'polyline6'},{stale:()=>buildToken!==routeBuildToken});if(!data)return null;
  if(!data.trip||!data.trip.legs)throw Error('No pedestrian route');
  if(buildToken!==routeBuildToken)return null;
  const latlng=[[]],rides=[];data.trip.legs.forEach((leg,i)=>{if(Number(leg.summary?.time)>TOO_FAR*60){rides.push([points[i],points[i+1]].map(p=>[Number(p.lat),Number(p.lon)]));latlng.push([]);return}const part=latlng[latlng.length-1],pts=decodePolyline6(leg.shape);part.push(...(part.length?pts.slice(1):pts))});
  if(!rides.length&&!latlng[0].length)throw Error('Empty route');
  data.trip.legs.forEach((leg,i)=>{const minutes=Number(leg.summary?.time)/60;if(Number.isFinite(minutes)&&points[i+1])legTimes.set(legKey(points[i],points[i+1]),minutes)});
  rides.forEach(ends=>L.polyline(ends,{color:'#8a6d3b',weight:3,opacity:.8,dashArray:'2 9'}).addTo(map));
  line=L.polyline(rides.length?latlng.filter(part=>part.length):latlng[0],{color:'#14684E',weight:7,opacity:.9}).addTo(map);
  if(!onWalkScreen())fitMap();
  // What is too far to walk is a trip of its own, not a part of the walk.
  const far=data.trip.legs.filter(l=>Number(l.summary?.time)>TOO_FAR*60),sum=key=>Number(data.trip.summary[key])-far.reduce((n,l)=>n+(Number(l.summary[key])||0),0);
  distance.textContent=sum('length').toFixed(1)+' km';
  duration.textContent=Math.round(sum('time')/60)+' min walk'+(far.length?' and '+far.length+(far.length===1?' ride':' rides'):'')+(end?' · returns to '+backTo().pop().name:'');
  showLegs();refreshTimes();drawYou();
  return true;
 }catch(e){
  if(buildToken!==routeBuildToken)return null;
  if(!onWalkScreen())fitMap();
  distance.textContent='';duration.textContent='No walking route yet';document.getElementById('routeRetry').style.display='';
  // The plan has its own estimate of the ways, so the order can still be seen: dashed, because nobody walks in straight lines.
  if(!manualAI()){L.polyline(points.map(p=>[Number(p.lat),Number(p.lon)]),{color:'#14684E',weight:3,opacity:.7,dashArray:'6 8'}).addTo(map);distance.textContent='About '+(points.slice(1).reduce((n,p,i)=>n+metres(points[i],p),0)*1.3/1000).toFixed(1)+' km';duration.textContent='estimated'}
  return false;
 }
}
