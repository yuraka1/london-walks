// ---- Stops that were passed without a mark ----
// Being further along suggests a visit but does not prove it, so the app asks once.
let passed=null; // {at, waiting}: the stop the person is at; waiting = only suspected from GPS
let passedNear=null,passedWatch=null,passedChoices=new Map();
function unsureStops(){return stops.filter(s=>!s.visited&&s.skip==='unsure'&&inDay(s))}
// Stops still ahead that come before this one. 'keep' marks those the person plans to return to.
function skippedOver(at){const index=stops.indexOf(at);return index<0?[]:stops.slice(0,index).filter(s=>isAhead(s)&&!s.keep)}
function passedBefore(at){
 const gap=skippedOver(at);if(!gap.length)return false;
 suggestAnswers(gap,at);
 gap.forEach(s=>{s.skip='unsure'});
 passed={at,waiting:false,gap};save();showPassed({scroll:true});
 return true;
}
// A walk that goes on after a pause starts anew: from where the person is now, not from the stops ticked before.
const wentOn=()=>{const start=savedMeta().started;return start?.again?start:null};
function lastMark(except=null){
 let best=null;const since=wentOn()?.at||0;
 stops.forEach(s=>{if(!s.visited||s===except||!inDay(s))return;const time=Date.parse(s.actualDepartureAt||s.markedAt||s.actualArrivalAt||'');if(Number.isFinite(time)&&time>=since&&(!best||time>=best.time))best={stop:s,time};});
 return best;
}
// Preselects an answer when the time since the last mark makes one of them likely.
function suggestAnswers(gap,at){
 passedChoices=new Map();
 const mark=lastMark(at);if(!mark||Date.now()-mark.time>18*3600000)return;
 const elapsed=(Date.now()-mark.time)/60000,walk=(a,b)=>haversine(Number(a.lat),Number(a.lon),Number(b.lat),Number(b.lon))*1.3/75,stay=s=>Math.min(Number(s.visitMinutes)||20,20);
 const path=[mark.stop,...gap,at];
 const all=path.slice(1).reduce((n,s,i)=>n+walk(path[i],s),0)+gap.reduce((n,s)=>n+stay(s),0);
 gap.forEach(s=>{
  if(elapsed>=all)passedChoices.set(s,'visited');
  else if(elapsed<walk(mark.stop,s)*.7+walk(s,at)*.7+Math.min(stay(s),5))passedChoices.set(s,'skipped');
 });
}
function applyAnswers(answers){
 const changed=[];
 answers.forEach((choice,s)=>{
  if(!stops.includes(s)||s.visited)return;
  s.visited=choice==='visited';s.skip=choice==='skipped'?'skipped':'';s.keep=choice==='later';changed.push(s);
 });
 passedChoices=new Map();
 if(!unsureStops().length)passed=null;
 save();showPassed();refreshTimes();
 if(changed.length)routeActionMessage('Answers saved. '+finishText());
}
function closePassed(){passed=null;passedChoices=new Map();document.getElementById('passedCard').innerHTML='';refreshTimes();}
function showPassed({scroll=false}={}){
 const root=document.getElementById('passedCard'),waiting=!!passed?.waiting;root.innerHTML='';
 const list=waiting?skippedOver(passed.at):unsureStops();
 if(!list.length){if(waiting)passed=null;return}
 const button=(text,cls,click)=>{const b=document.createElement('button');b.type='button';b.textContent=text;if(cls)b.className=cls;b.onclick=click;return b};
 const card=document.createElement('div');card.className='planner';
 const title=document.createElement('b');title.textContent=waiting?'You seem to be at '+passed.at.name+'.':passed?.at?'You\'re at '+passed.at.name+'.':passed?.near?'These places are close together.':'Some stops need an answer.';
 const note=document.createElement('div');note.className='note';note.style.margin='4px 0 8px';note.textContent=list.length===1?'Did you visit this stop?':'Did you visit these stops?';
 card.append(title,note);
 // Any answer to a suspected position also confirms it.
 const confirm=()=>{if(passed?.waiting){skippedOver(passed.at).forEach(s=>{s.skip='unsure'});passed.waiting=false;}};
 list.forEach(s=>{
  const line=document.createElement('div');line.className='passed-row';
  const name=document.createElement('div');name.className='name';name.textContent=s.name;
  const options=document.createElement('div');options.className='row finish-mode';options.setAttribute('role','group');options.setAttribute('aria-label',s.name);
  [['visited','Visited'],['skipped','Skipped'],['later','Going later']].forEach(([value,label])=>{
   const b=button(label,'',()=>{passedChoices.set(s,value);[...options.children].forEach(x=>x.setAttribute('aria-pressed',String(x===b)));done.disabled=false;});
   b.setAttribute('aria-pressed',String(passedChoices.get(s)===value));options.appendChild(b);
  });
  line.append(name,options);card.appendChild(line);
 });
 const done=button('Save answers','',()=>{const answers=new Map([...passedChoices].filter(([s])=>list.includes(s)));confirm();applyAnswers(answers);});
 done.style.cssText='width:100%;margin-top:8px';done.disabled=!list.some(s=>passedChoices.has(s));card.appendChild(done);
 const links=document.createElement('div');links.style.cssText='display:flex;flex-wrap:wrap;gap:0 22px;justify-content:center;margin-top:4px';
 const all=value=>()=>{confirm();applyAnswers(new Map(list.map(s=>[s,value])));};
 if(list.length>3)links.append(button('All visited','link',all('visited')),button('All skipped','link',all('skipped')));
 if(waiting)links.append(button('I\'m not there','link',()=>{passed.at.notHereAt=Date.now();localStorage.setItem('lw-stops',JSON.stringify(stops));closePassed();}));
 links.append(button('Ask me later','link',()=>{const was=passed?.waiting;confirm();if(was)save();closePassed();routeActionMessage('The route continues from here. The app will ask again at the end of the walk.');}));
 card.appendChild(links);
 root.appendChild(card);
 if(scroll)openSheet();
}
function putBack(i){const s=stops[i];if(!s)return;s.skip='';s.keep=true;save();routeActionMessage('Back in the route: '+s.name+'.');}
function skipStop(i){const s=stops[i];if(!s)return;s.skip='skipped';save();const next=stops.find(isAhead);routeActionMessage('Skipped: '+s.name+'. '+(next?'Next: '+next.name+'.':'No stops left to visit.')+' You can put it back from the list.');}
// Only when it is known where the person is: from GPS or from the last marked stop.
function walkToNext(next){const mark=lastMark(),here=herePoint&&Date.now()-herePoint.at<5*MIN?herePoint:mark&&walkBegun()?mark.stop:null;const minutes=here?footMinutes(here,next):0;return minutes<=90?minutes:0}
// The closest stop still ahead within the given distance.
function stopNear(point,metres){
 let best=null,bestD=Infinity;
 stops.forEach(s=>{const d=haversine(point.lat,point.lon,Number(s.lat),Number(s.lon));if(d<bestD){bestD=d;best=s;}});
 return best&&bestD<=metres&&isAhead(best)?best:null;
}
// Suggests that stops were passed: at once when the app is opened next to a later stop,
// otherwise after two minutes nearby, so that walking past does not raise the question.
function watchForPassed(point,justOpened=false){
 if(passed||point.accuracy>80)return;
 const at=stopNear(point,60);
 if(!at){passedNear=null;return}
 if(passedNear?.at!==at)passedNear={at,since:Date.now()};
 if(!justOpened&&Date.now()-passedNear.since<120000)return;
 if(at.notHereAt&&Date.now()-at.notHereAt<3*3600000)return;
 const next=stops.find(isAhead);if(!stay)stay=readStay();if(next&&next!==at&&walkOn()&&stayed(next)&&haversine(point.lat,point.lon,Number(next.lat),Number(next.lon))>STAY_AWAY)leftStop(next);
 const gap=skippedOver(at);if(!gap.length||passed)return;
 suggestAnswers(gap,at);passed={at,waiting:true};showPassed();
}
// Runs only during a walk that has begun today, or on its day when a stop has a set time, and only where location access was already
// given, so opening the app never brings up a permission request by itself.
async function startPassedWatch(byTap=false){
 if(passedWatch!==null||document.visibilityState!=='visible'||!lwAppActivated||!navigator.geolocation)return;
 const asksAboutPassed=()=>walkBegun()&&activeStopsNow().length>=2;
 if(!asksAboutPassed()&&!(walkOn()&&activeStopsNow().length)&&!(onTheWalk()&&activeStopsNow().some(hasSetTime)))return;
 try{const may=(await navigator.permissions.query({name:'geolocation'})).state;if(may!=='granted'&&!(byTap&&may==='prompt'))return}catch(e){return}
 if(passedWatch!==null||document.visibilityState!=='visible')return;
 let first=true;
 passedWatch=navigator.geolocation.watchPosition(pos=>{
  const c=pos.coords,point={lat:c.latitude,lon:c.longitude,accuracy:c.accuracy};notePosition(point);if(asksAboutPassed())watchForPassed(point,first);
  if(c.accuracy<=80)first=false;
 },error=>{if(error.code===1)stopPassedWatch();},{enableHighAccuracy:true,maximumAge:5000,timeout:20000});
}
function stopPassedWatch(){if(passedWatch!==null)navigator.geolocation.clearWatch(passedWatch);passedWatch=null;passedNear=null;}

// ---- Stops with a set time ----
// What the phone has seen of the next stop: when we came near it and when we were last seen there. Kept through a restart.
// Only this is remembered: no path and no other points. came: the way up to it was seen too, so the hour of coming is known.
let stay=null; // {key, at, last, came}
function readStay(){try{return JSON.parse(localStorage.getItem('lw-stay')||'null')}catch(e){return null}}
function keepStay(next){stay=next;if(next)localStorage.setItem('lw-stay',JSON.stringify(next));else localStorage.removeItem('lw-stay')}
// Walking past is not a visit. A third of the planned time is, from three to five minutes; a car park or a station needs one.
const stayEnough=s=>(baseKind(s)?1:Math.max(3,Math.min(5,stayMinutes(s)/3)))*MIN;
const stayed=s=>!!stay&&stay.key===stayKey(s)&&(saidHere(s)||stay.last-stay.at>=stayEnough(s));
let awaySince=0;
function noteStay(point,before){
 const next=stops.find(isAhead);if(!next||!walkOn()||document.body.classList.contains('simple')||point.accuracy>80)return;
 const now=Date.now(),far=haversine(point.lat,point.lon,Number(next.lat),Number(next.lon)),key=stayKey(next);if(!stay)stay=readStay();if(stay&&stay.key!==key)keepStay(null);
 if(far<=STAY_NEAR){awaySince=0;if(!stay)keepStay({key,at:now,last:now,came:!!before&&now-before.at<5*MIN&&haversine(before.lat,before.lon,Number(next.lat),Number(next.lon))>STAY_NEAR});else if(now-stay.last>=15000||now-stay.at<60000)keepStay({...stay,last:now});return}
 if(!stay||far<=STAY_AWAY+point.accuracy)return;
 // One wrong point is not enough to say that we have left.
 if(!awaySince){awaySince=now;return}if(now-awaySince<45000)return;
 if(!stayed(next)){keepStay(null);awaySince=0;return}
 leftStop(next);
}
// Hours that were not seen are not made up: they stay empty.
function visitTimes(s,leaving){
 const seen=stay?.key===stayKey(s)?stay:null;if(!s.actualArrivalAt&&seen?.came)s.actualArrivalAt=new Date(seen.at).toISOString();
 s.actualDepartureAt=leaving?new Date(leaving).toISOString():'';if(leaving)noteVisit(s);
}
// Places closer to each other than the phone can tell apart are asked about; any other is marked, with Undo.
function leftStop(s){
 const field=document.activeElement;if(sheetOpen||editForm||field&&/^(INPUT|TEXTAREA|SELECT)$/.test(field.tagName))return false;
 const now=Date.now(),left=awaySince&&awaySince-stay.last<3*MIN?stay.last:0,ahead=activeStopsNow(),close=[];
 for(const x of ahead.slice(ahead.indexOf(s)+1)){if(baseKind(x)||hasSetTime(x)&&clockMs(x.arrivalTime)>now+10*MIN||haversine(Number(s.lat),Number(s.lon),Number(x.lat),Number(x.lon))>STAY_AWAY)break;close.push(x)}
 const spent=(stay.last-stay.at)/MIN;awaySince=0;
 if(close.length&&!passed){
  const gap=[s,...close];passedChoices=new Map([[s,'visited']]);let need=stayMinutes(s)/2;close.forEach(x=>{need+=stayMinutes(x)/2;if(spent>=need)passedChoices.set(x,'visited')});
  visitTimes(s,0);keepStay(null);gap.forEach(x=>{x.skip='unsure'});passed={waiting:false,gap,near:true};save();showPassed();return true;
 }
 const seen={...s};visitTimes(seen,left);
 changeWithUndo(()=>{visitTimes(s,left);s.visited=true;s.skip='';s.markedAt=new Date(left||now).toISOString()},'Visited: '+s.name,visitWords(seen));
 keepStay(null);return true;
}
let herePoint=null,nearSince=null; // last known position; {stop, at} since when the person is at a stop
let late=null; // the open question: {stop, picked, step}
let lateDone=null,lateShown='',editForm=null;
function savedMeta(){try{return JSON.parse(localStorage.getItem('lw-route-meta')||'{}')||{}}catch(e){return {}}}
function routeMeta(){const meta=savedMeta(),day=dayInfo();return day?{...meta,date:day.date||'',startTime:day.startTime||meta.startTime||'',day:day.n}:meta}
// All days at once cannot be timed as one walk.
function manyDays(){return hasDays()&&!dayView}
function stayMinutes(s){if(baseKind(s)&&!Number(s.visitMinutes))return 0;const n=Number(s.visitMinutes);return s.visitMinutes!==''&&s.visitMinutes!=null&&Number.isFinite(n)&&n>=0?n:usualOf(s)||DEFAULT_STAY}
function walkMinutes(a,b){return rideOf(a,b)?.minutes??footMinutes(a,b)}
// A mark made before the day of the walk, for a try, does not begin it.
function walkBegun(){const mark=lastMark(),date=routeMeta().date||'';return !!mark&&Date.now()-mark.time<=18*3600000&&(!date||dayKey(new Date(mark.time))>=date)}
// Compared with the clock only on the day of the walk. Before that only the plan itself is checked.
function onTheWalk(){return walkBegun()||walkOn()||routeMeta().date===dayKey()}
function notePosition(point){
 if(point.accuracy>80)return;
 const before=herePoint;herePoint={lat:point.lat,lon:point.lon,at:Date.now()};if(startAsk?.state==='wait')setTimeout(()=>void lookAtStart(true),0);
 const next=stops.find(isAhead),was=isHere(next);
 if(next&&haversine(point.lat,point.lon,Number(next.lat),Number(next.lon))<=100){if(nearSince?.stop!==next)nearSince={stop:next,at:Date.now()};}else nearSince=null;
 if(notHere&&nearSince?.stop!==notHere)notHere=null;
 noteStay(point,before);
 if(onWalkScreen()){if(isHere(next)!==was)showProgress();else walkMap()}
 refreshTimes();
}
// Where the person is and when they are free to move on.
// {point, free, current, since, list}: list holds the stops that can be timed after that; null means nothing is known.
function whereNow(){
 const list=activeStopsNow(),first=list[0],now=Date.now(),start=clockMs(routeMeta().startTime);
 if(!first||manyDays())return null;
 if(!onTheWalk()){
  if(Number.isFinite(start))return {point:null,free:start,current:null,list};
  const index=list.findIndex(hasSetTime);
  return index<0?null:{point:null,free:clockMs(list[index].arrivalTime),current:null,list:list.slice(index)};
 }
 const at=(since)=>({point:first,since,current:first,list:list.slice(1),free:Math.max(now,(hasSetTime(first)?Math.max(since,clockMs(first.arrivalTime)):since)+stayMinutes(first)*MIN)});
 const arrived=Date.parse(first.actualArrivalAt||'');
 if(Number.isFinite(arrived)&&now-arrived<18*3600000)return at(arrived);
 if(herePoint&&now-herePoint.at<5*MIN){
  if(nearSince?.stop===first)return at(nearSince.at);
  // Too far to be walking there: the person has not arrived in the area yet.
  if(haversine(herePoint.lat,herePoint.lon,Number(first.lat),Number(first.lon))>5000)return null;
  return {point:herePoint,free:now,current:null,list,gps:true};
 }
 const mark=lastMark();
 if(mark&&walkBegun()){const eta=mark.time+walkMinutes(mark.stop,first)*MIN;return eta<=now?at(eta):{point:mark.stop,free:mark.time,current:null,list};}
 if(Number.isFinite(start)&&start>now)return {point:null,free:start,current:null,list};
 return at(Number.isFinite(start)?start:now);
}
// Estimated arrival at each stop. stay replaces planned minutes, free replaces the time of leaving.
function timeline(from,{list=from.list,stay=new Map(),free=from.free}={}){
 let point=from.point,time=free;
 return list.map(stop=>{
  const left=time,eta=time+(point?walkMinutes(point,stop)*MIN:0),begin=hasSetTime(stop)?Math.max(eta,clockMs(stop.arrivalTime)):eta;
  time=begin+(stay.get(stop)??stayMinutes(stop))*MIN;point=stop;
  return {stop,eta,left,begin,leave:time};
 });
}
function findLate(){
 const from=whereNow();if(!from)return null;
 const rows=timeline(from);
 for(const {stop} of rows){if(!hasSetTime(stop))continue;const minutes=lateBy(rows,stop);if(isLate(stop,minutes)&&!isMuted(stop,minutes))return {from,rows,stop,minutes};}
 return null;
}
// Ways to change the route: skip, shorten or postpone what comes before the stop, or keep everything.
function lateOptions({from,rows,stop,minutes}){
 const list=from.list,index=list.indexOf(stop),before=list.slice(0,index),lastSet=before.map(hasSetTime).lastIndexOf(true),slack=slackOf(stop);
 const flexible=before.slice(lastSet+1).filter(s=>!hasSetTime(s)),options=[];
 const result=(change)=>{const r=timeline(from,change);return {rows:r,eta:r.find(x=>x.stop===stop).eta,minutes:lateBy(r,stop)}};
 if(flexible.length){
  const without=gone=>result({list:list.filter(s=>!gone.includes(s))});
  // The smallest loss that is enough; otherwise everything before the stop.
  const single=flexible.map(s=>({gone:[s],...without([s])})).filter(o=>o.minutes<=slack).sort((a,b)=>b.minutes-a.minutes)[0];
  const skip=single||{gone:flexible,...without(flexible)};
  options.push({id:'skip',name:skip.gone.length===1?'Skip '+skip.gone[0].name:'Skip '+skip.gone.length+' stops',note:skip.gone.length===1?'You can put it back from the list':names(skip.gone),...skip,
   apply:()=>skip.gone.forEach(s=>{s.skip='skipped'})});
 }
 // Shorter visits, at the current stop first and never below 10 minutes at the others.
 let need=minutes-Math.min(slack,5),free=from.free;const stay=new Map(),parts=[];
 if(from.current&&lastSet<0&&!hasSetTime(from.current)){
  const cut=Math.min(need,(from.free-Date.now())/MIN);
  if(cut>=1){free-=cut*MIN;need-=cut;parts.push(free-Date.now()<3*MIN?'leave '+from.current.name+' now':'leave '+from.current.name+' by '+timeText(free));}
 }
 for(const s of flexible){if(need<=0)break;const planned=stayMinutes(s),cut=Math.min(Math.ceil(need/5)*5,planned-10);if(cut<=0)continue;stay.set(s,planned-cut);need-=cut;parts.push((planned-cut)+' min at '+s.name);}
 const short=parts.length?result({stay,free}):null;
 if(short&&short.minutes<=slack){
  const text=parts.join(', ');
  options.push({id:'short',name:parts.length===1?(stay.size?'Only '+text:text[0].toUpperCase()+text.slice(1)):'Shorter stops',note:parts.length===1?'The rest stays as planned':text[0].toUpperCase()+text.slice(1),stay,...short,
   apply:()=>{stay.forEach((value,s)=>{s.visitMinutes=value});if(free!==from.free)from.current.visitMinutes=Math.max(0,Math.round((free-from.since)/MIN));}});
 }else if(flexible.length){
  const order=[...list.slice(0,lastSet+1),stop,...flexible,...list.slice(index+1)],r=result({list:order});
  const harms=r.rows.some(({stop:s})=>s!==stop&&hasSetTime(s)&&isLate(s,lateBy(r.rows,s))&&!isLate(s,lateBy(rows,s)));
  if(!harms&&r.minutes<minutes-1)options.push({id:'after',name:'Go to '+stop.name+' first',note:names(flexible)+(flexible.length===1?' comes':' come')+' after it',...r,
   apply:()=>{const rest=stops.filter(s=>!flexible.includes(s));rest.splice(rest.indexOf(stop)+1,0,...flexible);stops=rest;}});
 }
 options.push({id:'keep',name:'Keep the route',note:'Arrive late and change nothing',rows,eta:rows.find(r=>r.stop===stop).eta,minutes,apply:()=>{stop.lateAccepted={day:dayKey(),minutes}}});
 return options;
}
// Every change made from the card can be taken back until the route is edited again.
function changeWithUndo(change,title,note){
 closeDrop();
 const before=stops.map(s=>({s,copy:{...s}})),meta=savedMeta(),mode=finishMode;
 change();late=null;sheetOpen=false;save();
 lateDone={before,meta,mode,title,note,after:JSON.stringify(stops)};refreshTimes();
}
function undoLate(){
 const {before,meta,mode,days:lateDays}=lateDone;lateDone=null;how=null;
 if(lateDays){dayPlan=JSON.parse(lateDays);if(dayPlan.length)localStorage.setItem('lw-days',lateDays)}
 if(meta){setMeta(Object.fromEntries(['how','startAt','endAt','finish','noBase','sleep','train','date','startTime','started','ended'].map(k=>[k,meta[k]])));finishMode=mode;localStorage.setItem('lw-finish-mode',mode);}
 before.forEach(({s,copy})=>{Object.keys(s).forEach(k=>delete s[k]);Object.assign(s,copy)});
 stops=before.map(x=>x.s);save();routeActionMessage('Your route is back as it was.');
}
function showLate(){
 const root=document.getElementById('lateCard');
 if(lateDone&&JSON.stringify(stops)!==lateDone.after)lateDone=null;
 const clear=()=>{if(root.firstChild)root.innerHTML='';lateShown='';};
 // One question at a time: stops that were passed come first, because the answer changes the estimate.
 if(document.getElementById('passedCard').firstChild){clear();return}
 const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e};
 const button=(text,cls,click)=>{const b=make('button',cls,text);b.type='button';b.onclick=click;return b};
 if(lateDone){
  if(lateShown==='done:'+lateDone.title)return;
  lateShown='done:'+lateDone.title;root.innerHTML='';
  const card=make('div','planner late-done'),links=make('div','late-links');
  links.append(button('Undo','link',undoLate),button('Close','link',()=>{lateDone=null;refreshTimes()}));
  card.append(make('b','',lateDone.title),make('div','note',lateDone.note),links);root.appendChild(card);return;
 }
 const found=findLate();
 if(!found){late=null;clear();return}
 const {stop,from,minutes}=found,walking=onTheWalk(),options=lateOptions(found),eta=options[options.length-1].eta;
 if(late?.stop!==stop)late={stop,picked:options[0].id,step:'choose'};
 if(!options.some(o=>o.id===late.picked))late.picked=options[0].id;
 const picked=options.find(o=>o.id===late.picked);
 const sign=JSON.stringify([late.step,late.picked,walking,!!from.gps,about(eta),lateText(minutes),options.map(o=>[o.name,o.note,about(o.eta),lateText(o.minutes),o.rows.map(r=>r.stop.name+about(r.eta))])]);
 if(sign===lateShown)return;
 const hadFocus=root.contains(document.activeElement)?document.activeElement.textContent:null;
 lateShown=sign;root.innerHTML='';
 const card=make('div','planner'),again=()=>{lateShown='';showLate()};
 if(late.step==='ask'){
  card.append(make('b','late-title','Is there a new time?'),make('div','note','Pick it if '+stop.name+' was moved or you have more time. The route stays as it is.'));
  const row=make('div','row finish-mode'),step=15*MIN,first=Math.ceil(eta/step)*step;
  [0,1,2].forEach(n=>{const time=timeText(first+n*step);row.appendChild(button(time,'',()=>changeWithUndo(()=>{stop.arrivalTime=time;stop.lateAccepted=null;stop.lateOff='';},stop.name+' is now at '+time,'The route has not changed. Save it in Library to share the new time.')));});
  const links=make('div','late-links');
  links.append(button('Just stop warning me','link',()=>changeWithUndo(()=>{stop.lateOff=dayKey()},'Sorted','No more warnings about '+stop.name+' today.')),button('Back','link',()=>{late.step='choose';again()}));
  card.append(row,links);
 }else{
  card.append(make('b','late-title',walking?'You may be '+lateText(minutes)+' for '+stop.name:'This plan gets you to '+stop.name+' '+lateText(minutes)));
  card.append(make('div','note','Be there by '+clock(stop.arrivalTime)+'. '+(walking?'At this pace you':'You')+' arrive at about '+about(eta)+(!walking?'.':from.gps||nearSince?.stop===from.current&&from.current?', judging by your location.':', judging by your last marked stop.')));
  if(options.length>1){
   options.forEach(o=>{
    const b=button('','late-option',()=>{late.picked=o.id;again()});b.setAttribute('aria-pressed',String(o===picked));
    const text=make('span','late-name',o.name);text.appendChild(make('small','',o.note));
    const time=make('span','late-time','~'+about(o.eta));time.appendChild(make('small',o.minutes>slackOf(stop)+1?'bad':'',lateText(o.minutes)));
    b.append(text,time);card.appendChild(b);
   });
   const upTo=picked.rows.slice(0,picked.rows.findIndex(r=>r.stop===stop)+1);
   if(picked.id!=='keep'&&upTo.length>1){
    const list=make('div','late-route');
    upTo.forEach(r=>{const line=make('div','');line.append(make('span','','~'+about(r.eta)),make('span','',r.stop.name));list.appendChild(line)});
    card.appendChild(list);
   }
   const go=button(picked.id==='keep'?'Keep the route':'Change the route','',()=>{
    if(picked.id==='keep'){picked.apply();late=null;save();routeActionMessage('The route stays as it is. The app will warn you again only if you fall further behind.');return}
    changeWithUndo(picked.apply,'Route changed',stop.name+' at about '+about(picked.eta)+', '+lateText(picked.minutes)+'.');
   });go.style.cssText='width:100%;margin-top:10px';card.appendChild(go);
  }else{
   card.appendChild(make('div','note','There is nothing to skip before it'+(from.point&&walking?': it is about '+Math.max(1,Math.round(footMinutes(from.point,stop)))+' min on foot.':'.')));
  }
  const links=make('div','late-links');
  links.appendChild(button('It\'s sorted','link',()=>{late.step='ask';again()}));
  if(options.length===1)links.appendChild(button('OK','link',()=>{picked.apply();late=null;save()}));
  if(walking&&!from.gps&&nearSince?.stop!==from.current)links.appendChild(button('Use my location','link',locateForTimes));
  card.appendChild(links);
 }
 root.appendChild(card);
 if(hadFocus)[...root.querySelectorAll('button')].find(b=>b.textContent===hadFocus)?.focus({preventScroll:true});
}
function locateForTimes(){
 if(!navigator.geolocation){routeActionMessage('Geolocation is not supported by this browser.');return}
 routeActionMessage('Getting your location…');
 navigator.geolocation.getCurrentPosition(pos=>{
  const c=pos.coords;if(c.accuracy>80){routeActionMessage('Your location is not precise enough yet. Try again in a moment.');return}
  notePosition({lat:c.latitude,lon:c.longitude,accuracy:c.accuracy});routeActionMessage('Arrival times now use your location.');
 },()=>routeActionMessage('Could not get your location. Allow location access in your browser settings.'),{enableHighAccuracy:true,timeout:12000,maximumAge:15000});
}
// "Be at … by …, leave by …" for the nearest stop with a set time.
function setTimeLine(){
 const from=whereNow(),list=activeStopsNow().filter(s=>s!==from?.current),index=list.findIndex(hasSetTime);
 if(index<0)return '';
 const stop=list[index],previous=index?list[index-1]:from?.current||from?.point,by='Be at '+stop.name+' by '+clock(stop.arrivalTime)+'.';
 if(!previous)return by;
 const leave=Math.floor((clockMs(stop.arrivalTime)-walkMinutes(previous,stop)*MIN)/(5*MIN))*5*MIN;
 if(onTheWalk()&&leave<=Date.now())return by+(index?'':' Leave now.');
 return by+' Leave '+(previous.name?previous.name+' ':'')+'by about '+timeText(leave)+'.';
}
function refreshTimes(){
 if(!lwAppActivated)return;
 const line=document.getElementById('setTimeLine'),text=setTimeLine();
 if(line&&line.textContent!==text){line.textContent=text;line.style.display=text?'':'none';}
 const facts=document.getElementById('walkFacts'),ahead=stops.find(isAhead);if(facts&&ahead){if(document.getElementById('visitProgress').dataset.far!==String(farAhead(ahead))){showProgress();return refreshTimes()}}
 if(onWalkScreen()){const box=document.getElementById('visitProgress'),times=liveTimes(),shut=ahead&&!peek?activeStopsNow().slice(1).find(s=>shutText(s,times))?.name||'':null;if(shut!==null&&(box.dataset.shut||'')!==shut)showProgress();else walkTimes()}
 showRowTimes();showReady();void keepReminder();
 showLate();
 // Before the walk food is planned first; on the way rain comes first.
 if(walkBegun()&&!mealAsked){showRain();showMeal();}else{showMeal();showRain();}
 updateNotice();
 void loadForecast();
}

// ---- The train home: for a day that ends at a station. What is written here stays on this phone. ----
let trainForm=null;
// The national railway of each country, where tickets are sold. Any other country gets a search.
const RAIL={gb:['National Rail','https://www.nationalrail.co.uk/'],ie:['Irish Rail','https://www.irishrail.ie/'],fr:['SNCF Connect','https://www.sncf-connect.com/en-en'],de:['Deutsche Bahn','https://int.bahn.de/en'],at:['ÖBB','https://www.oebb.at/en/'],ch:['SBB','https://www.sbb.ch/en'],cz:['České dráhy','https://www.cd.cz/en/eshop/'],pl:['PKP Intercity','https://www.intercity.pl/en/'],it:['Trenitalia','https://www.trenitalia.com/en.html'],es:['Renfe','https://www.renfe.com/es/en'],pt:['CP','https://www.cp.pt/passageiros/en'],nl:['NS','https://www.ns.nl/en'],be:['SNCB','https://www.belgiantrain.be/en'],no:['Vy','https://www.vy.no/en'],se:['SJ','https://www.sj.se/en'],fi:['VR','https://www.vr.fi/en'],si:['Slovenske železnice','https://eshop.sz.si/en']};
const trainEnd=()=>{if(manyDays())return null;const end=dayEnds()[0];return baseKind(end)==='station'?end:null},stationName=s=>s.name.replace(/^station\s*:\s*/i,'');
const railKey=s=>Number(s.lat).toFixed(1)+','+Number(s.lon).toFixed(1);
function savedRail(){try{return JSON.parse(localStorage.getItem('lw-rail')||'{}')||{}}catch(e){return {}}}
const railAsked=new Set();
// The map says which country the station is in; it is asked once for a place.
async function askRail(s){
 const key=railKey(s);if(key in savedRail()||railAsked.has(key))return;railAsked.add(key);
 try{const r=await fetch('https://photon.komoot.io/reverse?limit=1&lat='+Number(s.lat).toFixed(2)+'&lon='+Number(s.lon).toFixed(2),{signal:AbortSignal.timeout(6000)});if(!r.ok)return;const code=String((await r.json()).features?.[0]?.properties?.countrycode||'').toLowerCase();if(!/^[a-z]{2}$/.test(code))return;localStorage.setItem('lw-rail',JSON.stringify(Object.fromEntries([...Object.entries(savedRail()),[key,code]].slice(-20))));showTrain()}catch(e){}
}
function trainLink(s,to){
 const stop=s.station||stationName(s),word=rideWord(stop),site=word==='Train'?RAIL[savedRail()[railKey(s)]]:null,a=document.createElement('a');a.className='button buy-go';a.textContent=(site?'Buy':'Find')+' ↗';a.setAttribute('aria-label',site?'Buy train tickets on '+site[0]:'Find where to buy '+word.toLowerCase()+' tickets');
 return externalLink(a,site?site[1]:'https://www.google.com/search?q='+encodeURIComponent('official '+word.toLowerCase()+' tickets from '+stopWords(stop)+(to?' to '+to:'')));
}
// When to leave the last stop, ten minutes for the platform included; and whether the day as planned is in time.
function trainTimes(end,train){
 const at0=clockMs(train?.at),last=sights().pop()||lastMark()?.stop;if(!Number.isFinite(at0)||!last||last===end)return null;
 const plan=activeStopsNow().length?planTimes(startOfDay()):null,row=plan?.rows.filter(r=>!baseKind(r.s)).pop(),way=wayTime(last,end)*MIN,planned=clockMs(row?.s.arrivalTime),done=row?Math.max(row.time,planned||0)+stayMinutes(row.s)*MIN:NaN,at=at0<4*HOUR+clockMs('00:00')&&done>12*HOUR+clockMs('00:00')?at0+24*HOUR:at0,leave=Math.floor((at-way-10*MIN)/(5*MIN))*5*MIN;
 return {last,leave,late:Number.isFinite(done)?Math.max(0,Math.ceil((done+way+10*MIN-at)/(5*MIN))*5):0};
}
function trainCard(end){
 const word=rideWord(stationName(end)),n=dayN(),train=ofDay('train'),make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;if(tag==='button')e.type='button';return e},keep=v=>{setOfDay('train',v);trainForm=null;window.lwTripBar?.();showTrain();refreshTimes()},card=make('div','buy-card train-card'),pin=make('span','buy-pin rail'),words=make('button','buy-words'),b=make('b'),small=make('span'),times=trainTimes(end,train),open=trainForm?.n===n,way=wayTicket(n,true);
 pin.setAttribute('aria-hidden','true');b.textContent=train?.at||train?.to?word+(train.at?' at '+train.at:'')+(train.to?' to '+train.to:''):word+' from '+stationName(end).replace(/ \((tram|bus|boat|stop)\)$/,'')+(way?' to '+shortTown():'');
 small.textContent=times?.late?'You may be about '+times.late+' min late with this plan.':times?'Leave '+times.last.name+' by '+timeText(times.leave)+'.':'Add your '+word.toLowerCase()+', and we say when to leave.';if(times?.late)small.className='guide-warn';words.append(b,small);if(lastWords(way))words.append(make('span','',lastWords(way)));if(way?.use&&!way.both)words.append(make('span','',wayWords(way)));
 words.setAttribute('aria-expanded',String(open));words.onclick=()=>{trainForm=open?null:{n,to:train?.to||(way?shortTown():''),at:train?.at||''};showTrain()};if(!canPlan())words.disabled=true;
 card.append(pin,words,train?.have?make('span','train-have','Bought'):canPlan()?way?.use?waySide(way,true,make):trainLink(end,train?.to||(way?shortTown():'')):'');if(!open||!canPlan())return card;
 const form=make('form','buy-more train-form'),field=(text,type,key)=>{const l=make('label','',text),i=make('input');i.type=type;i.value=trainForm[key];i.maxLength=80;i.id='train-'+key;i.oninput=()=>{trainForm[key]=i.value};l.append(i);return l},ok=make('button','','Save'),row=make('div','train-links'),link=(text,click)=>{const x=make('button','link',text);x.onclick=click;row.append(x)};
 ok.type='submit';form.append(field('Where to?','text','to'),field('Leaves at','time','at'),ok,row,make('div','note','Only on this phone. Check the time and the platform with the '+(word==='Train'?'railway':'operator')+'.'));form.onsubmit=e=>{e.preventDefault();const to=trainForm.to.trim(),at=clock(trainForm.at)||'';keep(to||at||train?.have?{to,at,...(train?.have?{have:true}:{})}:null)};
 link(train?.have?'Not bought yet':'We have the tickets',()=>keep({to:trainForm.to.trim(),at:clock(trainForm.at)||'',...(train?.have?{}:{have:true})}));if(train)link('Remove this '+word.toLowerCase(),()=>keep(null));card.append(form);return card;
}
function showTrain(){
 const old=document.querySelector('#stops .train-card:not(.way-out):not(.way-back)'),end=trainEnd(),row=document.querySelector('#stops .leg.home,#stops .edge.home'),typing=document.activeElement?.closest?.('.train-card')&&document.activeElement.id;if(!end||!row){old?.remove();showWay();return}
 void askRail(end);const card=trainCard(end);old?old.replaceWith(card):row.after(card);if(typing)document.getElementById(typing)?.focus({preventScroll:true});showWay();
}
// The same in one line for the walk screen, at the last stop and after it.
function trainLine(){
 const end=trainEnd(),train=end&&ofDay('train');if(!train?.at)return '';const t=trainTimes(end,train),left=activeStopsNow().some(s=>!baseKind(s));return rideWord(stationName(end))+' at '+train.at+(train.to?' to '+train.to:'')+(t&&left?'. Leave by '+timeText(t.leave)+'.':'.');
}
// At the last stop and after it: our train, and where the other crews go.
function partWays(progress){
 const line=trainLine(),others=window.lwPartWays?.()||[];if(!line&&!others.length)return;const box=document.createElement('div');box.className='part-ways';
 const add=(name,text)=>{const p=document.createElement('p');if(name){const b=document.createElement('b');b.textContent=name+' ';p.append(b)}p.append(text);box.append(p)};if(line)add('',line);others.forEach(o=>add(o.name,'goes '+o.words));progress.append(box);
}
