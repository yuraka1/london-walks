// ---- Food on the way ----
function knownMeals(){try{return JSON.parse(localStorage.getItem('lw-meals')||'{}')||{}}catch(e){return {}}}
// ---- The best time of the day for a place, when it matters. ChatGPT says which places and why; the sun is worked out here. ----
const knownBest=()=>{try{return JSON.parse(localStorage.getItem('lw-best')||'{}')||{}}catch(e){return {}}};
function rememberBest(s,best){
 const from=clock(best?.from),to=clock(best?.to);if(!from||!to||to<=from)return;
 localStorage.setItem('lw-best',JSON.stringify(Object.fromEntries([...Object.entries(knownBest()).filter(([k])=>k!==placeKey(s)).slice(-199),[placeKey(s),{from,to,sun:['sunset','dark'].includes(best.sun)?best.sun:'',why:plain(best.why).replace(/\s+/g,' ').slice(0,60)}]])));
}
// The clock there may differ from the clock of this phone, so the hour comes from the hours in the plan and the minutes from the sun.
// A sunset behind clouds is not worth waiting for. Up to two days ahead the forecast decides; further ahead it is only a doubt.
function sunsetSky(s,best,date){
 if(!best?.down||!date||!forecast)return '';const [lat,lon]=forecast.key.split(',').map(Number),offset=Date.parse(date)-Date.parse(dayKey()),at=clockMs('00:00')+offset+(best.down-10)*MIN;if(offset<0||haversine(lat,lon,Number(s.lat),Number(s.lon))>30000)return '';
 const hour=(forecast.hours||[]).find(h=>h.t<=at&&h.t+HOUR>at),part=hour||(forecast.later||[]).find(h=>h.t<=at&&h.t+6*HOUR>at);if(!part)return '';
 const wet=/rain|sleet|snow|fog|thunder/.test(part.sky),gaps=/showers/.test(part.sky),hidden=wet&&!gaps||(Number.isFinite(part.cloud)?part.cloud>=90:/^cloudy/.test(part.sky)),near=hour&&offset<=2*86400000;
 return hidden?near?'hidden':'doubt':wet||part.cloud>=65?near?'maybe':'':'';
}
// What the weather does to a view at the hour we come, in a few words.
function viewTrouble(s,ms,date){
 if(!forecast||!isView(s)||!Number.isFinite(ms))return '';const [lat,lon]=forecast.key.split(',').map(Number),offset=date?Date.parse(date)-Date.parse(dayKey()):0;if(offset<0&&!onTheWalk()||haversine(lat,lon,Number(s.lat),Number(s.lon))>30000)return '';
 const a=ms+Math.max(0,offset),b=a+Math.max(20,stayMinutes(s))*MIN,hours=(forecast.hours||[]).filter(h=>h.t<b&&h.t+HOUR>a),parts=hours.length?hours:(forecast.later||[]).filter(h=>h.t<b&&h.t+6*HOUR>a);if(!parts.length)return '';
 const early=!hours.length,type=weatherType(parts,!early),what=WEATHER_NAMES[type];
 return !what?'':['thunder','storm'].includes(type)?what+' '+(early?'is possible':'is expected')+' then':what+(early?' could':' may')+' spoil the view then';
}
function viewWords(s,live){if(!isAhead(s))return '';const eta=live?.get(s),day=hasDays()?dayPlan.find(d=>d.n===s.day)?.date:savedMeta().date;return viewTrouble(s,Number.isFinite(eta)?eta:clockMs(s.arrivalTime),day||'')}
let sunsetSaid='';
function sunsetNews(){return stops.filter(isAhead).map(s=>{const date=(s.day?dayPlan.find(d=>d.n===s.day)?.date:savedMeta().date)||'';return sunsetSky(s,bestHours(s,date),date)}).join()}
function bestTime(s,date){const best=bestHours(s,date);return best&&sunsetSky(s,best,date)==='hidden'?null:best}
function bestHours(s,date){
 const b=knownBest()[placeKey(s)];if(!b)return null;const mins=t=>Number(t.slice(0,2))*60+Number(t.slice(3)),text=m=>String(Math.floor(m/60)%24).padStart(2,'0')+':'+String(Math.round(m)%60).padStart(2,'0');
 const from=mins(b.from),to=mins(b.to),sun=b.sun&&date?sunsetUtc(Number(s.lat),Number(s.lon),date):null;
 if(sun!==null){const near=b.sun==='sunset'?(from+to)/2:from-35,zone=Math.round((near-sun)/60)*60,down=Math.round((sun+zone)/5)*5;
  if(Math.abs(zone/60-Number(s.lon)/15)<=3&&down>0&&down<1440)return b.sun==='sunset'?{from:down-30,to:down+20,down,words:'Best at sunset, about '+text(down),why:b.why}:{from:down+35,to:1439,words:'Best after dark, from '+text(down+35),why:b.why}}
 return {from,to,words:'Best from '+b.from+' to '+b.to,why:b.why};
}
function rememberMeal(s,yes){localStorage.setItem('lw-meals',JSON.stringify({...knownMeals(),[placeKey(s)]:yes}))}
function isMeal(s){const name=s.name||'',notes=(s.notes||'').trim();return MEAL_NAME.test(name)||(kindRow(s.kind)?s.kind==='food':knownMeals()[placeKey(s)]??(FOOD.test(name+' '+notes)||FOOD_NAME.test(name)||MEAL_NAME.test(notes.split(/[\s,.!–—-]+/)[0]||'')))}
// Which meals one day still needs, and after which stop each fits best.
// rows: {stop, eta, begin, leave} in order; eaten: times of meals already had; blocked(row): there is no time for a meal after this stop.
// A free place at the hours of the meal comes first. When there is none, the meal is still named, with full: true, and nobody is told that it fits.
function mealNeeds(rows,{start,now=0,eaten=[],blocked=()=>false}){
 const night=atHour(start,22),day=rows.filter(r=>r.begin<night);if(!day.length)return [];
 const end=Math.min(day[day.length-1].leave,night),needs=[];
 const place=(kind,target,from0=start,to0=night)=>{
  const open=day.filter(r=>r.leave>=now&&r.leave<night),free=open.filter(r=>!blocked(r)),near=free.filter(r=>r.leave>=from0-HOUR&&r.leave<=to0+HOUR),from=near.length?near:open;if(!from.length)return;
  const row=from.reduce((a,b)=>Math.abs(b.leave-target)<Math.abs(a.leave-target)?b:a);
  needs.push({kind,at:row.leave,after:row.stop,before:day[day.indexOf(row)+1]?.stop||null,full:!near.length});
 };
 MEAL_TIMES.forEach(([kind,a,b,best])=>{
  const from=atHour(start,a),to=atHour(start,b),overlap=Math.min(end,to)-Math.max(start,now,from);
  const covered=rows.some(r=>isMeal(r.stop)&&r.begin<(kind==='Dinner'?night+2*HOUR:to+HOUR)&&r.leave>from-HOUR)||eaten.some(t=>t>from-HOUR&&t<to+HOUR);
  if(overlap>=45*MIN&&!covered)place(kind,Math.max(atHour(start,best),start+HOUR),from,to);
 });
 if(!needs.length&&end-start>4*HOUR&&!eaten.length&&!day.some(r=>isMeal(r.stop))&&(start+end)/2>now)place('Snack',(start+end)/2);
 return needs;
}
// The same day with a break of so many minutes after one stop.
function withBreak(from,after,minutes){const at=from.list.indexOf(after)+1;return timeline(from,{list:[...from.list.slice(0,at),{name:'',lat:after.lat,lon:after.lon,visitMinutes:minutes},...from.list.slice(at)]})}
// What a meal does to the rest of the day, in a few words.
function mealEffect(need){
 if(need.full)return 'No free time for it: every place has its hour';const next=need.before;if(!next)return 'After the last stop';
 if(hasSetTime(next))return 'There is time before '+next.name;
 return 'The next stops move by about an hour';
}
function mealsToday(){
 const list=activeStopsNow();if(!list.length||manyDays())return [];
 // A walk that was started counts from now, also before the first mark: no meal is offered at an hour that has passed.
 const now=Date.now(),begun=walkBegun()||walkOn()&&onTheWalk(),hour=new Date().getHours(),planned=clockMs(routeMeta().startTime);
 // Before the walk: the planned start, or now, or 10:00 when it is being planned in the evening or at night.
 const from=begun&&whereNow()||{point:null,free:Number.isFinite(planned)?planned:!routeMeta().date&&hour>=7&&hour<17?now:clockMs('10:00'),current:null,list};
 const rows=timeline(from);if(from.current)rows.unshift({stop:from.current,eta:from.since,begin:from.since,leave:from.free});
 if(!rows.length)return [];
 const marks=stops.filter(s=>s.visited&&inDay(s)).map(s=>({s,time:Date.parse(s.actualDepartureAt||s.markedAt||s.actualArrivalAt||'')})).filter(x=>now-x.time<18*HOUR&&dayKey(new Date(x.time))===dayKey());
 const usual=timeline(from),date=routeMeta().date||dayKey(),blocked=row=>{
  const next=withBreak(from,row.stop,45),begin=(list,s)=>list.find(r=>r.stop===s)?.begin;
  return from.list.some(s=>hasSetTime(s)?isLate(s,lateBy(next,s))&&!isLate(s,lateBy(usual,s)):hoursTrouble(s,begin(next,s),date)&&!hoursTrouble(s,begin(usual,s),date));
 };
 return mealNeeds(rows,{start:Math.min(from.free,...marks.map(m=>m.time),rows[0].begin),now:begun?now:0,eaten:marks.filter(m=>isMeal(m.s)).map(m=>m.time),blocked});
}
function mealKey(need){const meta=routeMeta();return [need.kind,meta.title||stops[0]?.name||'',meta.date||(walkBegun()?dayKey():''),meta.day||''].join('|')}
function mealsDeclined(){try{return JSON.parse(localStorage.getItem('lw-meals-no')||'[]')}catch(e){return []}}
let mealShown='';
function showMeal(){
 const root=document.getElementById('mealCard'),clear=()=>{if(root.firstChild)root.innerHTML='';mealShown=''};
 if(['passedCard','lateCard','planCard'].some(id=>document.getElementById(id).firstChild)||(!mealAsked&&walkBegun()&&document.getElementById('rainCard').firstChild)){clear();return}
 const needs=mealsToday(),need=needs.find(n=>mealKey(n)===mealAsked)||needs.find(n=>!mealsDeclined().includes(mealKey(n)));if(!need){clear();return}
 const sign=[need.kind,about(need.at),need.after.name].join('|');if(sign===mealShown)return;mealShown=sign;
 planB={meal:need,point:{lat:Number(need.after.lat),lon:Number(need.after.lon)},near:need.after.name,found:new Map(),root};
 mealChoices();
}
// Used by the Route screen and by each day of a multi-day plan. added(place) runs once a place is chosen.
function openMeal(need,root,added,arrive){
 planB={meal:need,point:{lat:Number(need.after.lat),lon:Number(need.after.lon)},near:need.after.name,found:new Map(),root,added,arrive};mealChoices();
}
function mealChoices(){
 const plan=planB,need=plan.meal,snack=need.kind==='Snack';
 const card=planBox(snack?'A break on this walk?':need.kind+' falls into this walk',(snack?'It is over 4 hours long. ':'')+'At about '+about(need.at)+' you will be near '+plan.near+'. '+(need.full?'There is no free hour for it, so a quick bite is best.':'Look for somewhere to eat close by?'));
 const grid=document.createElement('div');grid.className='plan-grid';
 (snack||need.full?[...MEAL_KINDS].reverse():MEAL_KINDS).forEach(([name,types,minutes])=>{const b=document.createElement('button');b.type='button';b.className='secondary';b.textContent=name;b.onclick=()=>{planB=plan;plan.minutes=minutes;plan.canBook=minutes===60;void planSearch(name,types)};grid.appendChild(b)});
 card.appendChild(grid);
 planLinks(card,['No, thanks',()=>{if(plan.added){planB=null;plan.root.innerHTML='';return}localStorage.setItem('lw-meals-no',JSON.stringify([...mealsDeclined(),mealKey(need)].slice(-40)));planB=null;refreshTimes()}]);
}
function takeMeal(x){
 const plan=planB,need=plan.meal,place=planPlace(x,plan.minutes);rememberPlace(place,true);rememberMeal(place,true);
 const insert=()=>{const at=stops.indexOf(need.after);stops.splice(at<0?stops.length:at+1,0,place)};
 if(plan.added){insert();plan.root.innerHTML='';plan.added(place);bookMeal(plan,place,x,null);return}
 planB=null;changeWithUndo(insert,need.kind+': '+x.name,'At about '+about(need.at)+', after '+need.after.name+'.');
 if(!plan.canBook)return;
 const undo=lateDone;lateDone=null;showLate();plan.root=document.getElementById('planCard');bookMeal(plan,place,x,undo);
}
// The table is booked with the restaurant; the app keeps the time and watches it like any set time.
function bookMeal(plan,place,x,undo){
 if(!plan.canBook){planB=null;return}
 planB=plan;const close=()=>{planB=null;plan.root.innerHTML='';refreshTimes()};
 const card=planBox('Book a table?',place.name+' is in the route at about '+about(plan.meal.at)+', after '+plan.meal.after.name+'.'),row=document.createElement('div');row.className='row';
 const link=(text,url,same)=>{const a=document.createElement('a');a.className='button';a.textContent=text;a.href=url;if(!same){a.target='_blank';a.rel='noopener';}row.appendChild(a)};
 const web=/^https?:\/\//i.test(x.p.websiteUri||'')?x.p.websiteUri:'',phone=String(x.p.internationalPhoneNumber||'').replace(/[^+\d]/g,'');
 if(web)link('Website ↗',web);if(phone)link('Call','tel:'+phone,true);
 if(!web&&!phone)link('Open in Google Maps ↗',/^https:\/\//.test(x.p.googleMapsUri||'')?x.p.googleMapsUri:'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(place.name));
 card.appendChild(row);
 const note=document.createElement('div');note.className='note';note.style.marginTop='12px';note.textContent='Booked? Tap the time and the app will help you be there.';card.appendChild(note);
 const times=document.createElement('div');times.className='row finish-mode';const first=Math.round(plan.meal.at/(15*MIN))*15*MIN;
 [0,1,2].forEach(n=>{const time=timeText(first+n*15*MIN),b=document.createElement('button');b.type='button';b.textContent=time;b.onclick=()=>{const moved=settleTime(place,()=>{place.fixed=true;place.arrivalTime=time;place.slack=10});close();if(!moved)routeActionMessage('Table at '+time+': '+place.name+'. Another time can be set in “Time & details”.')};times.appendChild(b)});
 card.appendChild(times);
 planLinks(card,['No booking',close],...(undo?[['Undo',()=>{close();lateDone=undo;undoLate()}]]:[]));
 if(!plan.added)openSheet();
}
