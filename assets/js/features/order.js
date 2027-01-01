// ---- A place that is better later: one tap gives it that hour. It moves to where the hour fits, and what is left over is free time, said in words. ----
function betterHour(s){
 if(!isAhead(s)||hasSetTime(s)||baseKind(s)||manyDays()||s.actualArrivalAt||!canPlan()||document.body.classList.contains('simple'))return null;
 const date=routeMeta().date||'',best=bestTime(s,date),live=liveTimes(),eta=live?.get(s)??clockMs(s.arrivalTime);if(!best||!Number.isFinite(eta))return null;
 const at=dayMin(eta),from=Math.ceil(best.from/5)*5,late=eta>=clockMs('00:00')+86400000;if(!late&&at>=best.from-10&&at<=best.to)return null;
 const ms=clockMs('00:00')+from*MIN;return onTheWalk()&&ms<Date.now()+5*MIN?null:timeText(ms);
}
function comeAt(s,time){settleTime(s,()=>{s.arrivalTime=time;s.fixed=true;s.slack=30;if(peek===s)peek=null},'You come to '+s.name+' at '+time)}
// Minutes with nothing to do before a stop with a set time, for all of them at once.
function freeBefore(){
 const live=walkOn()&&onTheWalk()?whereNow():null,free=new Map();if(manyDays())return free;
 if(live?.free){timeline(live).forEach(x=>free.set(x.stop,(x.begin-x.eta)/MIN));return free}
 let time=NaN,before=null;activeStopsNow().forEach(s=>{const set=clockMs(s.arrivalTime);if(before&&Number.isFinite(time))free.set(s,(set-time-wayTime(before,s)*MIN)/MIN);time=Number.isFinite(set)?set+stayMinutes(s)*MIN:NaN;before=s});return free;
}
const longText=m=>long5(Math.round(m/5)*5);
// ---- When to start: the order can only do so much. If places are closed or not at their best at that hour, other starts are tried, each with its own best order. ----
// strict: right after "Start the walk" only a walk that is mostly closed now is worth a word.
async function startGain(active,strict=false){
 if(walkBegun()||manyDays()||active.some(s=>!Number.isFinite(Number(s.lat))))return null;
 const date=routeMeta().date||'',today=!date||date<=dayKey(),planned=walkOn()?Date.now():clockMs(startOfDay()),task=orderTask(null,true),way=await footTimes(orderNodes(task));if(way.rough)return null;task.tickets=ticketClock(active,date||dayKey());
 const at=free=>{const {best,cost}=solveOrder({...task,free},way),end=dayMin(free)+best.time;return {...best,free,value:cost(best)+Math.max(0,end-1320)+Math.max(0,540-dayMin(free))*.3+Math.abs(free-planned)/MIN/30}};
 const now=at(planned),primes=active.filter(s=>!hasSetTime(s)&&bestTime(s,date)).length;if(!now.shut&&now.good>=primes&&(strict||now.pay<1)||strict&&now.shut<Math.max(2,active.length/2))return null;
 // Every hour first, then the half hours around the best one. The phone draws in between.
 const from=today?Date.now():0,tried=new Map([[planned,now]]),look=async list=>{for(const t of list){const free=clockMs('00:00')+t*MIN;if(t<480||t>1200||free<from||tried.has(free))continue;await pause(0);tried.set(free,at(free))}},top=()=>[...tried.values()].reduce((a,b)=>b.value<a.value-.01?b:a);
 await look(Array.from({length:13},(_,i)=>480+i*60));const mid=dayMin(top().free);await look([mid-30,mid+30]);const best=top();
 const open=now.shut-best.shut,good=best.good-now.good,cheap=now.money-best.money;if(best===now||Math.abs(best.free-planned)<25*MIN||open<0||!(open>0||(good>0||cheap>.5)&&now.value-best.value>=20)||strict&&best.shut>now.shut/2)return null;
 const start=timeText(best.free),order=best.order.map(i=>active[i]),rows=planTimes(start,order).rows,isGood=({s,time})=>{const b=!hasSetTime(s)&&bestTime(s,date),m=dayMin(time);return b&&m>=b.from-10&&m<=b.to?b:null},better=rows.filter(isGood).length-planTimes(timeText(planned),active).rows.filter(isGood).length;
 return {start,date:today?dayKey():date,order,rows,isGood,why:[open>0?open+(open===1?' more place is':' more places are')+' open when you come.':'',better>0?(better===1?'One more place is':better+' more places are')+' at '+(better===1?'its':'their')+' best time.':'',cheap>.5?'Tickets cost about '+ticketMoney(cheap)+' less.':''].filter(Boolean).join(' ')};
}
const useStart=gain=>setWhen(gain.date,gain.start,gain.why,()=>{stops=[...stops.filter(s=>!isAhead(s)),...gain.order];sortIntoDays()});
const keepOrder=active=>{localStorage.setItem('lw-order-kept',hintPlaces(active));document.getElementById('orderHint').replaceChildren();routeActionMessage('Your order stays. You can still ask with “Change” above the stops.')};
// ---- Another order, tried on in the list: the stops stand in their new places with their new times. Nothing is saved until "Use". ----
let trial=null; // {key, note}
const trialKey=()=>activeStopsNow().map(s=>[s.name,s.lat,s.lon,s.arrivalTime,s.fixed,s.visitMinutes,s.openingHours].join()).join(';')+JSON.stringify([savedMeta().date,routeMeta().startTime,dayView,finishMode,dayStart()?.name]);
function endTrial(){if(!trial)return;trial=null;document.getElementById('orderHint').replaceChildren()}
// The hours a change would give, without making it.
function tryOn(change){
 const was=stops,kept=was.map(s=>({s,time:s.arrivalTime,day:s.day,had:'day' in s}));
 try{change();const live=liveTimes();return new Map(activeStopsNow().map(s=>[s,live?.get(s)??clockMs(s.arrivalTime)]))}finally{stops=was;kept.forEach(({s,time,day,had})=>{s.arrivalTime=time;if(had)s.day=day;else delete s.day})}
}
function showTrial({active,order,at,out,title,about,choice=[],use,keep}){
 const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;if(tag==='button')e.type='button';return e},box=document.getElementById('orderHint'),tops=new Map();
 if(trial)box.querySelectorAll('.try-row').forEach(e=>tops.set(e.stop,e.getBoundingClientRect().top));else timeRows.forEach(({s,node})=>{const top=node.closest('.stop')?.getBoundingClientRect().top;if(Number.isFinite(top))tops.set(s,top)});
 closeDrop();clearTimeout(hintTimer);
 const root=make('div','try-out'),head=make('div','try-head'),note=make('small','',about),list=make('div','try-list'),foot=make('div','try-foot'),date=(hasDays()?dayPlan.find(d=>d.n===order[0].day)?.date:savedMeta().date)||'',went=movedIn(active,order);
 const numbers=list=>{let n=0;return new Map(list.filter(s=>!baseKind(s)).map(s=>[s,++n]))},before=numbers(dayStops()),after=numbers([...dayStops().filter(s=>!isAhead(s)),...order]);
 const moved=new Set([...went].filter(s=>before.get(s)!==after.get(s)));head.tabIndex=-1;head.append(make('b','',title),note);if(choice.length){const row=make('div','try-start');row.append(...choice);head.append(row)}
 order.forEach(s=>{
  const row=make('div','try-row'+(moved.has(s)?' moved':'')),info=make('div','info'),ms=at.get(s),best=!hasSetTime(s)&&bestTime(s,date),m=dayMin(ms),shut=hoursTrouble(s,ms,date);row.stop=s;
  info.append(make('div','name',s.name),make('div','addr',[hasSetTime(s)?'Be here by '+clock(s.arrivalTime):Number.isFinite(ms)?timeText(ms):'',kindText(s)].filter(Boolean).join(' · ')));
  if(moved.has(s))info.append(make('div','try-moved','Was '+before.get(s)+', now '+after.get(s)));
  if(shut)info.append(make('div','stop-closed',shut));else if(best&&m>=best.from-10&&m<=best.to)info.append(make('div','stop-best',best.words));
  if(s===out)info.append(make('div','stop-closed soft','You planned to be here at '+clock(s.arrivalTime)+'.'));
  row.append(make('div','num',String(after.get(s)||{car:'P',station:'T',hotel:'H'}[baseKind(s)])),info);list.append(row);
 });
 const yes=make('button','',use[0]),no=make('button','secondary',keep[0]);foot.append(no,yes);root.append(head,list,foot);
 yes.onclick=()=>{if(!sameActiveStops(active)){endTrial();routeActionMessage('The stops have changed. Try again.');return}endTrial();use[1]()};no.onclick=()=>{endTrial();keep[1]()};
 trial={key:trialKey(),note};box.replaceChildren(root);
 // The head comes up under the name of the walk, and the stops go from their old places to the new ones.
 window.scrollBy(0,box.getBoundingClientRect().top-215);head.focus({preventScroll:true});
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches)list.childNodes.forEach(row=>{const from=tops.get(row.stop)-row.getBoundingClientRect().top;if(Number.isFinite(from)&&Math.abs(from)>1)row.animate?.([{transform:`translateY(${from}px)`},{transform:'none'}],{duration:450,easing:'cubic-bezier(.2,.7,.2,1)'})});
}
// The card with the times, for the sheet of a walk that has just begun.
function startPlan(gain,keep){
 const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;if(tag==='button')e.type='button';return e},card=make('div','order-card'),list=make('ol','start-list'),active=activeStopsNow();
 card.append(make('b','','Start at about '+gain.start),make('div','note',gain.why));
 gain.rows.forEach(row=>{const li=make('li'),text=make('span','',row.s.name),best=gain.isGood(row),shut=hoursTrouble(row.s,row.time,gain.date);if(best)text.append(make('small','stop-best',best.words));else if(shut)text.append(make('small','stop-closed',shut));li.append(make('b','',timeText(row.time)),text);list.append(li)});
 const use=make('button','','Use this plan');use.onclick=()=>{if(!sameActiveStops(active)){routeActionMessage('The stops have changed. Try again.');return}endStartAsk();sheetOpen=false;useStart(gain)};
 card.append(list,use);planLinks(card,['Keep my time',()=>{localStorage.setItem('lw-start-kept',startKey(active));keep()}]);return card;
}
const startKey=list=>hintPlaces(list)+'|'+(routeMeta().date||'')+'|'+startOfDay();
// Is another order worth a word? Gives the title and what moves, or null.
function orderGain(active,{best,current,cost}){
 const less=Math.round(current.walk-best.walk),late=best.late<current.late-1,open=best.shut<current.shut,good=best.good>current.good&&cost(current)-cost(best)>=15,cheap=best.money<current.money-.5&&cost(current)-cost(best)>=15,empty=current.hole-best.hole>=15&&cost(current)-cost(best)>=15,worth=less>=10||less>=5&&less>=current.walk*.15;if(!late&&!open&&!good&&!empty&&!cheap&&!worth)return null;
 const order=best.order.map(i=>active[i]),shift=s=>Math.abs(order.indexOf(s)-active.indexOf(s)),moved=active.reduce((a,b)=>shift(b)>shift(a)?b:a),before=order[order.indexOf(moved)-1];
 return {must:late||open,title:late?'Another order fits your set times':open?'In another order more places are open':cheap?'In another order tickets cost about '+ticketMoney(current.money-best.money)+' less':empty&&!good?'Another order leaves less empty time':worth?'Another order saves about '+less+' min':'In another order more places are at their best time',move:'“'+moved.name+'” would come '+(before?'after “'+before.name+'”.':'first.')};
}
// When a place was added, or the walk was put together in a roundabout way, a better order is offered under the next stop.
// Nothing moves by itself. "Keep my order" is remembered until the places change.
let hintKey='',hintTimer=null;
const hintPlaces=list=>list.map(s=>s.name+'|'+Number(s.lat).toFixed(4)+'|'+Number(s.lon).toFixed(4)).sort().join(';');
function askOrderHint(){
 const box=document.getElementById('orderHint'),active=activeStopsNow(),body=document.body.classList,key=active.map(s=>[s.name,s.lat,s.lon,s.arrivalTime,s.fixed,s.visitMinutes,s.openingHours].join()).join(';')+JSON.stringify([savedMeta().date,routeMeta().startTime,dayView,sunsetNews(),ticketSign()]);
 if(trial){if(!onWalkScreen()&&canPlan()&&trial.key===trialKey())return;endTrial()}
 if(active.length<2||manyDays()||walkBegun()||walkOn()&&!planOpen||body.contains('member')||body.contains('simple')){box.replaceChildren();hintKey='';return}
 if(key===hintKey)return;hintKey=key;box.replaceChildren();clearTimeout(hintTimer);const keptOrder=localStorage.getItem('lw-order-kept')===hintPlaces(active),keptStart=localStorage.getItem('lw-start-kept')===startKey(active);if(keptOrder&&keptStart)return;
 hintTimer=setTimeout(async()=>{try{
  const when=keptStart?null:await startGain(active);if(trial||key!==hintKey||!sameActiveStops(active))return;
  if(when){const stay=()=>{localStorage.setItem('lw-start-kept',startKey(active));box.replaceChildren();routeActionMessage('Your time stays. “Change” by the day sets another one.')};box.replaceChildren(hintRow('Better to start at about '+when.start,when.why,'Show',()=>showTrial({active,order:when.order,at:new Map(when.rows.map(r=>[r.s,r.time])),title:'New plan: start at about '+when.start,about:when.why,use:['Use this plan',()=>useStart(when)],keep:['Keep my time',stay]}),['Keep my time',stay]));return}
  if(keptOrder||walkOn()||active.length<3)return;
  const task=orderTask(),way=await footTimes(orderNodes(task));if(trial||way.rough||key!==hintKey||walkOn()||!sameActiveStops(active))return;
  const gain=orderGain(active,solveOrder(task,way));if(!gain)return;
  box.replaceChildren(hintRow(gain.title,gain.move,'Show',()=>void findBestOrder(null,box),['Keep my order',()=>keepOrder(active)]));
 }catch(e){/* offline or a stop without a place: no advice then */}},1200);
}
// Just after "Start the walk" the order is looked at once more, from where the person is and the time it is now.
// The walk goes on meanwhile. A better order is one line at the bottom; a tap shows it, and only a tap uses it.
let startAsk=null; // {at, active, first, state:'wait'|'busy'|'show', title}
function endStartAsk(){clearTimeout(startAsk?.timer);startAsk=null;const box=document.getElementById('orderCard');if(box.firstChild)box.replaceChildren()}
function askAtStart(){
 endStartAsk();const active=activeStopsNow(),body=document.body.classList;const again=!!wentOn();if(active.length<(again?1:3)||manyDays()||walkBegun()||body.contains('member')||body.contains('simple'))return;
 // Without a location only the time is known: then it speaks up only about set times and closed doors.
 startAsk={at:Date.now(),active,again,state:'wait',timer:setTimeout(()=>void lookAtStart(false),15000)};if(herePoint&&Date.now()-herePoint.at<MIN)void lookAtStart(true);
}
const startAskOver=(ask,ended=false)=>!ended&&startAsk!==ask||Date.now()-ask.at>15*MIN||!walkOn()||walkBegun()||!!ask.active[0].actualArrivalAt||activeStopsNow().some((s,i)=>s!==ask.active[i])||activeStopsNow().length!==ask.active.length;
async function lookAtStart(seen){
 const ask=startAsk;if(!ask||ask.state!=='wait')return;clearTimeout(ask.timer);ask.state='busy';const box=document.getElementById('orderCard');
 try{
  if(ask.again){await goOnFromHere(ask);return}
  const when=await startGain(ask.active,true);if(startAskOver(ask)){if(startAsk===ask)endStartAsk();return}
  if(when){box.replaceChildren(startPlan(when,()=>{endStartAsk();closeSheet();updateNotice()}));ask.state='show';ask.title='Most places are closed now';updateNotice();return}
  const from=whereNow(),here=!!(from?.gps||from?.current&&isHere(from.current));if(seen&&!here){endStartAsk();return}
  const task=orderTask(),way=await footTimes(orderNodes(task));if(startAskOver(ask)){if(startAsk===ask)endStartAsk();return}
  const gain=way.rough?null:orderGain(ask.active,solveOrder(task,way));if(!gain||!gain.must&&(!here||localStorage.getItem('lw-order-kept')===hintPlaces(ask.active))){endStartAsk();return}
  await findBestOrder(null,box);if(startAskOver(ask)||!box.querySelector('.order-card button')){if(startAsk===ask)endStartAsk();return}
  const title=box.querySelector('.order-card b'),from2=document.createElement('div');title.textContent=gain.title;from2.className='note';from2.textContent=here?'Counted from where you are now.':'Counted from the time now.';title.after(from2);
  planLinks(box.querySelector('.order-card'),['Keep my order',()=>{localStorage.setItem('lw-order-kept',hintPlaces(ask.active));endStartAsk();closeSheet();updateNotice()}]);
  ask.state='show';ask.title=gain.title;updateNotice();
 }catch(e){/* offline or a stop without a place: the walk goes on as planned */if(startAsk===ask)endStartAsk()}
}
// After a pause the rest is planned from here: only the stops that are left, the best order for them, the times from now. One tap takes it back.
async function goOnFromHere(ask){
 const from=whereNow();if(!from?.gps){endStartAsk();return}
 setMeta({started:{...savedMeta().started,from:{name:'Where you went on',lat:from.point.lat,lon:from.point.lon}}});
 let gain=null,order=ask.active;
 if(order.length>1)try{const task=orderTask(),way=await footTimes(orderNodes(task)),found=way.rough?null:solveOrder(task,way);gain=found&&orderGain(ask.active,found);if(gain&&!gain.must&&localStorage.getItem('lw-order-kept')===hintPlaces(ask.active))gain=null;if(gain)order=found.best.order.map(i=>ask.active[i])}catch(e){/* offline: the order stays */}
 if(startAsk===ask)endStartAsk();if(startAskOver(ask,true))return;
 const change=()=>{if(gain){stops=[...stops.filter(s=>!isAhead(s)),...order];sortIntoDays()}const plan=planTimes(timeText(Date.now()));if(!plan.over&&order.some(s=>clock(s.arrivalTime)))useTimes(plan)};
 if(gain)changeWithUndo(change,'The route is new from where you are',gain.title+'.');
 else{change();const same=lateDone;save();if(same){lateDone=same;same.after=JSON.stringify(stops);refreshTimes()}}
}
// Guards slow calculations against edits made while they were running.
function sameActiveStops(before){const now=activeStopsNow();return now.length===before.length&&now.every(s=>before.includes(s))}
let routeMessageTimer=null;
function routeActionMessage(message){
 const el=document.getElementById('routeActionStatus');
 if(el){el.textContent=message;el.classList.add('show');clearTimeout(routeMessageTimer);routeMessageTimer=setTimeout(()=>el.classList.remove('show'),Math.max(4000,message.length*70));}
}
async function recalculateRoute(){routeActionMessage('Recalculating walking route…');const ok=await route();if(ok===null)return;routeActionMessage(ok?'Route recalculated using the current stop order. '+finishText():'Could not calculate the walking route. Please try again.');}
function routeExtraMessage(msg){const el=document.getElementById('routeExtraResults');if(el)el.textContent=msg;}
async function findNearbyPlaces(){
 if(!stops.some(isAhead)){routeExtraMessage('Add a stop to the route first.');return}
 const root=document.getElementById('routeExtraResults');
 root.innerHTML='';
 const known=document.createElement('div'),wider=document.createElement('button'),panel=document.createElement('div');panel.className='planner';known.className='known';
 panel.innerHTML='<b style="display:block;margin-bottom:8px">Search Google along your route</b><label for="nearbyTheme">Category</label><select id="nearbyTheme" style="width:100%;padding:12px;border:1px solid var(--line);border-radius:10px;background:white;margin:5px 0 10px"><option value="food">Food</option><option value="coffee">Coffee & desserts</option><option value="sights">Sightseeing & history</option><option value="culture">Museums, galleries & theatres</option><option value="shopping">Shops</option><option value="parks">Parks & scenic spots</option><option value="pubs">Pubs & bars</option><option value="all">All places of interest</option></select><label for="nearbyCustomQuery">Anything specific to look for? (optional)</label><input id="nearbyCustomQuery" type="text" maxlength="160" placeholder="e.g. vintage shops, LEGO, vinyl, city views" style="width:100%;padding:12px;border:1px solid var(--line);border-radius:10px;background:white;margin:5px 0 10px"><label for="nearbyWhen">When do you plan to arrive?</label><select id="nearbyWhen" style="width:100%;padding:12px;border:1px solid var(--line);border-radius:10px;background:white;margin:5px 0 10px"><option value="0">Now</option><option value="60">In about an hour</option><option value="120">In about 2 hours</option><option value="180">In about 3 hours</option></select><label for="nearbyDetour">Maximum detour from route</label><select id="nearbyDetour" style="width:100%;padding:12px;border:1px solid var(--line);border-radius:10px;background:white;margin:5px 0 10px"><option value="300">Up to 5 min walk</option><option value="600" selected>Up to 10 min walk</option><option value="900">Up to 15 min walk</option><option value="1200">Up to 20 min walk</option></select><label for="nearbyMinRating">Minimum rating</label><select id="nearbyMinRating" style="width:100%;padding:12px;border:1px solid var(--line);border-radius:10px;background:white;margin:5px 0 10px"><option value="0">Any rating</option><option value="3.5">3.5 or higher</option><option value="4" selected>4.0 or higher</option><option value="4.5">4.5 or higher</option></select><label for="nearbySort">Sort by</label><select id="nearbySort" style="width:100%;padding:12px;border:1px solid var(--line);border-radius:10px;background:white;margin:5px 0 10px"><option value="best">Best choice</option><option value="distance">Distance from route</option><option value="rating">Rating</option><option value="reviews">Number of reviews</option></select><button id="nearbySearchButton" style="width:100%">Search along route</button><div id="nearbySearchStatus" class="note" aria-live="polite" style="margin:8px 0 0"></div></div>';
 wider.type='button';wider.className='secondary';wider.style.cssText='width:100%;margin-top:12px';wider.textContent='Search Google for more';wider.onclick=()=>{wider.hidden=true;panel.hidden=false;panel.scrollIntoView({behavior:'smooth',block:'nearest'})};
 panel.hidden=true;root.append(known,wider,panel);document.getElementById('nearbySearchButton').onclick=()=>searchAlongRoute();
 if(await showKnown(known,'Known places on the way',600)===0&&known.isConnected){wider.hidden=true;panel.hidden=false}
}
async function searchAlongRoute(){
 const root=document.getElementById('routeExtraResults'),status=document.getElementById('nearbySearchStatus'),button=document.getElementById('nearbySearchButton');
 if(!root||!status||!button)return;
 const theme=document.getElementById('nearbyTheme').value,offset=Number(document.getElementById('nearbyWhen').value),detour=Number(document.getElementById('nearbyDetour').value);
 document.getElementById('nearbyResults')?.remove();
 const typeMap={
  food:['restaurant','fast_food_restaurant','meal_takeaway','food_court'],
  coffee:['cafe','coffee_shop','bakery','ice_cream_shop'],
  sights:['tourist_attraction','historical_landmark','museum','observation_deck'],
  culture:['museum','art_gallery','performing_arts_theater','cultural_center'],
  shopping:['shopping_mall','clothing_store','department_store','store'],
  parks:['park','garden','national_park'],
  pubs:['bar','pub','wine_bar'],
  all:['restaurant','cafe','tourist_attraction','museum','art_gallery','park','bar','shopping_mall']
 };
 const active=activeStopsNow();
 let path=[];
 if(line&&line.getLatLngs){const pts=line.getLatLngs();let cumulative=0,last=null;for(const p of pts){if(last)cumulative+=haversine(last.lat,last.lng,p.lat,p.lng);path.push({lat:p.lat,longitude:p.lng,at:cumulative});last=p;}}
 if(path.length<2)path=active.map((p,i)=>({lat:Number(p.lat),longitude:Number(p.lon),at:i*1000}));
 const targetMetres=offset*75;let startAt=0;while(startAt<path.length-1&&path[startAt].at<targetMetres)startAt++;
 const future=path.slice(startAt);let samples=[];
 if(future.length){let lastAt=-Infinity;for(const p of future){if(p.at-lastAt>=1800||!samples.length){samples.push({latitude:p.lat,longitude:p.longitude});lastAt=p.at;}}if(samples.length<5)samples.push({latitude:future[future.length-1].lat,longitude:future[future.length-1].longitude});}
 if(!samples.length)samples=active.map(p=>({latitude:Number(p.lat),longitude:Number(p.lon)}));
 samples=samples.slice(0,5);
 button.disabled=true;button.textContent='Searching…';status.textContent='Searching Google for places along the remaining route…';
 try{
  if(!window.lwSearchPlaces)throw Error('Google Places is not yet connected to the app.');
  const customQuery=(document.getElementById('nearbyCustomQuery')?.value||'').trim();
  const data=await window.lwSearchPlaces({points:samples,radius:detour,includedTypes:typeMap[theme]||typeMap.all,customQuery});
  const candidates=(data.places||[]).map(p=>({...p,lat:p.location?.latitude,lon:p.location?.longitude})).filter(p=>Number.isFinite(p.lat)&&Number.isFinite(p.lon)&&p.displayName?.text).map(p=>({...p,distance:Math.min(...samples.map(s=>haversine(s.latitude,s.longitude,p.lat,p.lon)))})).filter(p=>p.distance<=detour&&!stops.some(t=>haversine(t.lat,t.lon,p.lat,p.lon)<45));
  const minRating=Number(document.getElementById('nearbyMinRating')?.value||0),sortBy=document.getElementById('nearbySort')?.value||'best';
  const arrival=new Date(Date.now()+offset*60000);
  const unique=[...new Map(candidates.map(p=>[p.id||p.displayName.text,p])).values()].filter(p=>{if(p.rating==null)return minRating===0;if(p.rating<minRating)return false;const open=lwPlaceOpenAt(p,arrival);return open!==false;}).sort((a,b)=>sortBy==='best'?placeWorth(b,b.distance*1.3/75)-placeWorth(a,a.distance*1.3/75):sortBy==='rating'?((b.rating||0)-(a.rating||0)||b.distance-a.distance):sortBy==='reviews'?((b.userRatingCount||0)-(a.userRatingCount||0)||a.distance-b.distance):a.distance-b.distance).slice(0,20);
  const results=document.createElement('div');results.id='nearbyResults';results.style.marginTop='10px';
  const when=arrival.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});
  const heading=document.createElement('div');heading.className='note';heading.textContent='Estimated arrival: '+when+'. Arrival time is an estimate based on the remaining walking route.';results.appendChild(heading);
  if(!unique.length){const empty=document.createElement('div');empty.className='planner';empty.textContent='Google found no suitable places. Try increasing the detour or choosing another category.';results.appendChild(empty);}
  const labels={restaurant:'Restaurant',fast_food_restaurant:'Fast food',meal_takeaway:'Takeaway',food_court:'Food court',cafe:'Café',coffee_shop:'Coffee shop',bakery:'Bakery',ice_cream_shop:'Ice cream',tourist_attraction:'Tourist attraction',historical_landmark:'Historic site',museum:'Museum',observation_deck:'Observation deck',art_gallery:'Gallery',performing_arts_theater:'Theatre',cultural_center:'Cultural centre',shopping_mall:'Shopping centre',clothing_store:'Clothing store',department_store:'Department store',store:'Shop',park:'Park',garden:'Garden',national_park:'Nature area',bar:'Bar',pub:'Pub',wine_bar:'Wine bar'};
  unique.forEach(p=>{
   const card=document.createElement('div');card.className='planner';card.style.margin='8px 0';
   const title=document.createElement('b');title.textContent=p.displayName.text;
   const type=(p.types||[]).find(t=>labels[t])||p.primaryType||'place';
   const meta=document.createElement('div');meta.className='note';meta.style.margin='5px 0';meta.textContent=(labels[type]||type.replaceAll('_',' '))+' · '+Math.round(p.distance)+' m from route';
   const rating=document.createElement('div');rating.className='note';rating.style.margin='4px 0';rating.textContent=p.rating?'★ '+p.rating.toFixed(1)+(p.userRatingCount?' · '+p.userRatingCount.toLocaleString('en-GB')+' reviews':''):'Google rating not available';
   const hours=document.createElement('div');hours.className='note';hours.style.margin='4px 0';const openingAt=lwPlaceOpenAt(p,arrival);hours.textContent=openingAt===true?'Open at '+when:openingAt===false?'Closed at '+when:(p.regularOpeningHours?.weekdayDescriptions?.length?'Opening hours are listed in Google Maps, but the exact time is unconfirmed':'Opening hours not listed');
   const why=document.createElement('div');why.className='note';why.style.margin='4px 0';why.textContent=(labels[type]||'Place of interest')+' along your route. '+(p.priceLevel?'Price level: '+p.priceLevel.replace('PRICE_LEVEL_','').toLowerCase()+'.':'');
   const add=document.createElement('button');add.className='secondary';add.textContent='＋ Add to route';add.onclick=async()=>{add.disabled=true;add.textContent='Adding…';const own=await ownPlace({name:p.displayName.text,lat:p.lat,lon:p.lon,google:true}),bestPos=cheapestInsertIndex(own,activeStopsNow(),(x,y)=>haversine(Number(x.lat),Number(x.lon),Number(y.lat),Number(y.lon)));stops.splice(bestPos,0,{...own,openingHours:'',visited:false});save();add.textContent='Added · route updated';routeActionMessage('Added “'+p.displayName.text+'” at a suitable point in your route and recalculating the walk.');};
   const maps=externalLink(document.createElement('a'),p.googleMapsUri||('https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(p.displayName.text)));maps.textContent='Open in Google Maps ↗';maps.style.display='inline-block';maps.style.margin='10px 0 0 12px';
   card.append(title,meta,rating,hours,why,add,maps);results.appendChild(card);
  });
  root.appendChild(results);status.textContent='Places found: '+unique.length+'. Search by Google. Only the name and the place on the map go into your route.';
 }catch(e){status.textContent='Search failed: '+(e.message||e)+'. Please try again.';}
 finally{button.disabled=false;button.textContent='Search along route';}
}

// Stop details can come from other people, so they are only ever shown as text.
function stopPopup(s,i){
 const box=document.createElement('div'),title=document.createElement('b');
 title.textContent=(i+1)+'. '+(s.name||'');box.appendChild(title);
 [s.address,s.arrivalTime&&(hasSetTime(s)?'Be here by ':'Arrival: ')+(clock(s.arrivalTime)||s.arrivalTime),s.openingHours&&'Hours: '+s.openingHours,s.notes].filter(Boolean)
  .forEach(text=>{const row=document.createElement('div');row.textContent=text;box.appendChild(row);});
 return box;
}
let openStop=null; // the stop whose menu is open
// ---- More places for the same days, kept until another route is opened ----
function extraPlaces(){let list=[];try{list=JSON.parse(localStorage.getItem('lw-extras')||'[]')||[]}catch(e){}return list.filter(p=>p?.name&&!stops.some(s=>s.name===p.name&&s.address===p.address))}
function showExtras(){
 const box=document.getElementById('morePlaces'),list=extraPlaces().filter(p=>!hasDays()||!dayView||p.day===dayView);box.hidden=!list.length||!stops.length;if(box.hidden)return;
 document.getElementById('morePlacesCount').textContent=list.length===1?'1 more near your way':list.length+' more near your way';
 const root=document.getElementById('morePlacesList');root.innerHTML='';if(!manualAI()&&!demoPlan())root.append(planParts('div','note',madeWords()));
 list.forEach(p=>{
  const line=document.createElement('div'),text=document.createElement('div'),name=document.createElement('div'),about=document.createElement('small'),add=document.createElement('button');line.className='extra-place';name.className='name';name.textContent=p.name;
  about.textContent=[hasDays()&&!dayView?'Day '+p.day:'',stayText(p.visitMinutes)&&'About '+stayText(p.visitMinutes),p.why].filter(Boolean).join(' · ');text.append(name,about);add.type='button';add.className='secondary';add.textContent='Add';add.setAttribute('aria-label','Add '+p.name);add.onclick=()=>addExtra(p);line.append(text,add);root.appendChild(line);
 });
}
// Goes where it makes the walk longest by the least, never before a place that was already visited.
function addExtra(p,spot){
 const day=hasDays()?p.day||dayView||1:0,own=stops.filter(s=>!hasDays()||s.day===day),last=own.reduce((n,s,i)=>s.visited?i:n,-1),far=(a,b)=>a&&b?haversine(Number(a.lat),Number(a.lon),Number(b.lat),Number(b.lon)):0;let best=own.length,cost=Infinity;
 for(let i=Math.max(1,last+1);i<=own.length;i++){const more=far(own[i-1],p)+far(p,own[i])-far(own[i-1],own[i]);if(more<cost-1){cost=more;best=i;}}
 if(Number.isInteger(spot))best=spot;
 const stop={name:p.name,address:p.address,lat:p.lat,lon:p.lon,arrivalTime:'',visitMinutes:p.visitMinutes||'',openingHours:p.openingHours||'',hoursSource:'',notes:p.why||'',fixed:false,slack:10,...(kindRow(p.kind)?{kind:p.kind}:{}),...(day?{day}:{})};
 changeWithUndo(()=>{const before=own[best],at=before?stops.indexOf(before):own.length?stops.indexOf(own[own.length-1])+1:stops.length;stops=[...stops.slice(0,at),stop,...stops.slice(at)];retimeDay(day)},p.name+' is added',finishText());
}
function stopMenu(s,i){
 if(editForm?.stop===s)return [stopForm(s)];
 const parts=[],{from,note}=noteParts(s.notes),told2=toldWords(s),usual=s.visited||told2?0:usualOf(s),own=Number(s.visitMinutes)||0,facts=[demoPlan()&&planFact(s),isUnsure(s)&&'The map does not know this place by name. Check that it is there before you go.',told2||stayText(own)&&'Plan about '+stayText(own)+' here.',usual&&Math.abs(usual-own)>=(own?15:1)&&'Visits usually take about '+stayText(usual)+'.',from&&from+'.',!from&&originOf(s)].filter(Boolean),told=note&&noteBlock(note,150,110);
 if(facts.length){const text=document.createElement('div');text.className='stop-about';text.append(...facts.map(t=>{const line=document.createElement('div');line.textContent=t;return line}));parts.push(text);}
 if(told){told.className='stop-note';parts.push(told)}
 if(s.openingHours){const hours=document.createElement('div');hours.className='stop-hours';hours.textContent=s.openingHours;if(/^https:\/\//.test(s.hoursSource||'')){const from=externalLink(document.createElement('a'),s.hoursSource);from.textContent='Where this is from';hours.append(' · ',from)}parts.push(hours);}
 const menu=document.createElement('div');menu.className='stop-menu';
 const add=(text,click,{cls='secondary',disabled=false}={})=>{const b=document.createElement('button');b.type='button';b.className=cls;b.textContent=text;b.disabled=disabled;b.onclick=click;menu.appendChild(b)};
 if(mayGuide(s)||audioAt(s).length||storiesAt(s).length||picksAt(s).length)add(guideOf(s)?'Open the guide':audioAt(s).length?'Listen':storiesAt(s).length?'Read the stories':picksAt(s).length?'What guides say':'Make a guide',()=>openGuide(s));
 add(s.visited?'Not visited':'Visited',()=>{openStop=null;toggleVisited(i)});
 if(own&&usual&&Math.abs(usual-own)>=15&&isAhead(s))add('Plan '+stayText(usual),()=>changeWithUndo(()=>{s.visitMinutes=usual;retimeDay(s.day||0)},s.name+': '+stayText(usual),finishText()));
 if(stops.find(isAhead)===s)add('By transport?',()=>{openStop=null;planOpen=false;render();checkTransport();document.getElementById('visitProgress').scrollIntoView({behavior:'smooth',block:'center'})});
 add('↑ Up',()=>move(i,-1),{disabled:neighbour(i,-1)<0});add('↓ Down',()=>move(i,1),{disabled:neighbour(i,1)<0});add('Time & details',()=>editStop(i));
 if(hasDays()&&!s.visited)dayPlan.filter(d=>d.n!==s.day).forEach(d=>add('To Day '+d.n,()=>moveToDay([s],d.n)));
 if(isAhead(s)&&!baseKind(s))add('Replace',()=>replaceStop(s));
 if(isAhead(s))add('Skip',()=>skipStop(i));
 add('Delete',()=>{if(confirm('Remove “'+s.name+'” from the route?'+(toldNeeded(s)?' It is a main stop of the tour.':'')))removeStop(i)},{cls:'danger'});
 parts.push(menu);return parts;
}
