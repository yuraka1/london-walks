// ---- Looking objects up in the catalogue ----
function catalogueOf(s,guide){
 const name=(s.name||'')+' '+(guide?.place||'');
 if(/young v&a|childhood/i.test(name))return {name:'V&A',look:lookVam,site:'YVA'};
 if(/v&a|victoria (and|&) albert/i.test(name)&&!/dundee|storehouse|wedgwood|east museum/i.test(name))return {name:'V&A',look:lookVam,site:'VA'};
 const smg=['Science and Industry Museum','National Railway Museum','National Science and Media Museum','Locomotion','Science Museum'].find(m=>new RegExp('(^|\\b)'+m,'i').test(name));
 return smg?{name:'Science Museum Group',look:lookScience,site:smg}:null;
}
function sameThing(record,wanted,type=''){
 const x=new Set(plainWords(record)),y=new Set(plainWords(wanted)),both=[...x].filter(w=>y.has(w)).length,most=Math.max(x.size,y.size);
 return both>0&&both===Math.min(x.size,y.size)&&both/most>=.6&&COPIES.test(record+' '+type)===COPIES.test(wanted);
}
const sameNumber=(a,b)=>{const c=v=>String(v||'').toLowerCase().replace(/[^a-z0-9]/g,'');return !!c(a)&&c(a)===c(b)};
async function lookVam(item,site){
 const ask=async q=>{const r=await fetch('https://api.vam.ac.uk/v2/objects/search?page_size=15&q='+encodeURIComponent(q));if(!r.ok)throw Error('HTTP '+r.status);return (await r.json()).records||[]};
 let found=item.number?(await ask('"'+item.number+'"')).filter(r=>sameNumber(r.accessionNumber,item.number)):[];
 if(!found.length)found=(await ask(item.name)).filter(r=>sameThing(r._primaryTitle||'',item.name,r.objectType));
 if(!found.length)return null;
 const here=found.find(r=>r._currentLocation?.onDisplay&&r._currentLocation.site===site),best=here||found[0],at=best._currentLocation||{};
 return {on:!!here,where:here?at.displayName||'':at.onDisplay?'At another V&A site':'In store or on loan',url:'https://collections.vam.ac.uk/item/'+encodeURIComponent(best.systemNumber)+'/'};
}
async function lookScience(item,site){
 const ask=async q=>{const r=await fetch('https://collection.sciencemuseumgroup.org.uk/search/objects?page[size]=50&q='+encodeURIComponent(q),{headers:{Accept:'application/vnd.api+json'}});if(!r.ok)throw Error('HTTP '+r.status);return (await r.json()).data||[]};
 const names=r=>[r.attributes?.summary?.title,...(r.attributes?.title||[]).map(t=>t.value)].filter(Boolean),shown=r=>(Array.isArray(r.attributes?.ondisplay)?r.attributes.ondisplay:[]);
 let found=item.number?(await ask(item.number)).filter(r=>(r.attributes?.identifier||[]).some(i=>sameNumber(i.value,item.number))):[];
 if(!found.length)found=(await ask(item.name)).filter(r=>names(r).some(n=>sameThing(n,item.name)));
 if(!found.length)return null;
 const isHere=r=>shown(r).some(x=>x.type==='museum'&&x.value===site),here=found.find(isHere),best=here||found[0],room=shown(best).find(x=>x.type==='gallery')?.value||'',other=shown(best).find(x=>x.type==='museum')?.value;
 return {on:!!here,where:here?room:other?'At the '+other:'Not listed as on display',url:guideLink(best.links?.self)?.href||''};
}
async function checkGuide(s,force=false){
 const guide=guideOf(s),book=catalogueOf(s,guide);if(!guide||!book||guideBusy||(!force&&Date.now()-(guide.checked||0)<12*3600000))return;
 guideBusy=true;let answered=false;
 try{
  for(const room of guide.rooms)for(const item of room.items){
   try{item.look=await book.look(item,book.site);answered=true;}catch(e){if(!answered)break;}
  }
  const now=guideOf(s);if(!now||now.made!==guide.made)return;
  // Ticks made meanwhile are kept.
  guide.rooms.forEach((r,i)=>r.items.forEach((x,j)=>{x.seen=!!now.rooms[i]?.items[j]?.seen}));if(answered)guide.checked=Date.now();keepGuide(s,guide);
 }finally{guideBusy=false;if(guideStop===s)showGuide();}
}
// ChatGPT may put a thing in one room while the catalogue names another. The catalogue is right.
const roomNumber=v=>(String(v||'').match(/\brooms? (\d+[a-z]?)\b/i)||[])[1]?.toLowerCase()||'';
const otherRoom=(room,look)=>!!look?.on&&!!roomNumber(room)&&!!roomNumber(look.where)&&roomNumber(room)!==roomNumber(look.where);
// ---- The guide on the screen ----
function openGuide(s){guideStop=s;audioMini();guideSaid='';guideAgain=guideBase=false;document.body.classList.add('guiding');showGuide();window.scrollTo(0,0);void audioReady(audioAt(s));void checkGuide(s);if(!document.body.classList.contains('simple'))void window.lwSyncGuides?.()}
function closeGuide(){
 const s=guideStop;guideStop=null;audioLeave(s);guideAgain=guideBase=false;localStorage.removeItem('lw-guide-ask');document.body.classList.remove('guiding');if(document.body.classList.contains('simple')){window.scrollTo(0,0);return}
 render();setTimeout(()=>{map.invalidateSize();if(onWalkScreen()){window.scrollTo(0,0);return}const row=[...document.querySelectorAll('.stop .name')].find(x=>x.textContent===s?.name);row?.scrollIntoView({block:'center'})},60);
}
// The phone may close the app while ChatGPT is open: back to the same question.
function resumeGuide(){let ask=null;try{ask=JSON.parse(localStorage.getItem('lw-guide-ask')||'null')}catch(e){}if(!ask)return;const s=Date.now()-ask.at<3*3600000&&stops.find(x=>placeKey(x)===ask.key);if(!s){localStorage.removeItem('lw-guide-ask');return}openGuide(s);guideAgain=!!guideOf(s);guideBase=!!ask.base;showGuide()}
function showGuide(){
 const s=guideStop,root=document.getElementById('guideBody');if(!s)return;root.innerHTML='';
 const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e},guide=guideOf(s);
 const source=(url,date)=>{const u=guideLink(url),e=make(u?'a':'span','guide-source',u?u.hostname.replace(/^www\./,'')+' ↗':'No source. Check on site');if(u)externalLink(e,u.href);return e};
 document.getElementById('guideTitle').textContent=guide?.place||s.name;
 const audio=audioBox(s);if(audio)root.append(audio);const story=storyBox(s);if(story)root.append(story);const picks=pickBox(s);if(picks)root.append(picks);
 if(!guide&&!mayGuide(s))return;
 if(!guide||guideAgain){root.append(guideForm(s,make));return}
 const mayMake=anyAI()&&!demoPlan()&&canPlan()&&!document.body.classList.contains('simple'),foreign=!!guide.lang&&guide.lang!==guideLang(),kidsCome=!guide.shared||localStorage.getItem('lw-guide-kids')!=='0',madeOn=new Date(guide.made+'T12:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'long',...(guide.made.slice(0,4)===dayKey().slice(0,4)?{}:{year:'numeric'})});root.dataset.lang=guide.lang||'';
 const items=guide.rooms.flatMap(r=>r.items),seen=items.filter(i=>i.seen).length,book=catalogueOf(s,guide),away=items.filter(i=>i.look&&!i.look.on).length;
 const here=onTheWalk()&&walkOn()&&!document.body.classList.contains('simple')?whereNow():null,until=here?.current&&placeKey(here.current)===placeKey(s)?here.free:0;
 root.append(make('div','guide-count',seen+' of '+items.length+' seen'+(until-Date.now()>5*MIN?' · here until about '+about(until):'')));
 if(guide.from)root.append(make('div','note','Made by “'+guide.from+'”.'));else if(guide.shared)root.append(make('div','note','Another visitor made this guide on '+madeOn+'.'));else if(window.lwTripSees?.(placeKey(s)))root.append(make('div','note','All crews of the trip see this guide.'));
 if(mayMake&&(foreign||guide.shared&&guide.due)){const box=make('div','fit guide-renew'),go=make('button','secondary',foreign?'Make it in '+langName(guideLang()):manualAI()?'Check it with ChatGPT':'Check it again');go.type='button';go.id='guideRenew';go.onclick=()=>{guideAgain=guideBase=true;showGuide();window.scrollTo(0,0)};box.append(make('div','',foreign?'This guide is in '+langName(guide.lang)+'.':'This guide may be out of date.'),go);root.append(box)}
 if(guideBusy)root.append(make('div','note','Asking the '+(book?.name||'museum')+' catalogue what is on display…'));
 else if(book&&!guide.checked)root.append(make('div','note','The '+book.name+' catalogue did not answer, so rooms are not confirmed.'));
 else if(away)root.append(make('div','guide-warn',away===1?'1 thing may not be on display now. It is marked below.':away+' things may not be on display now. They are marked below.'));
 const block=(title,list,cls='')=>{if(!list.length)return;const box=make('section','guide-block '+cls);box.append(make('h3','',title));list.forEach(x=>{const p=make('p');p.append(x.what?make('b','',x.what+': '):'',document.createTextNode(x.text+' '),source(x.source));box.append(p)});root.append(box)};
 block(guide.visit===dayKey()?'Special today':'Special on this day',guide.today,'today');block('Closed',guide.closed,'closed');
 if(guide.shared&&guide.visit!==visitDate(s)&&dayOpen())root.append(make('div','note','Exhibitions and closed rooms change by the day. Check them with the opening hours on the Route screen.'));
 guide.rooms.forEach((r,ri)=>{
  const box=make('section','guide-room');box.append(make('h3','',r.room||'Ask where it is'),...(r.floor?[make('div','note',r.floor)]:[]));
  r.items.forEach((item,ii)=>{
   const row=make('div','guide-item'+(item.seen?' seen':'')+(item.look&&!item.look.on?' away':'')),label=make('label','idea-tick'),tick=make('input');tick.type='checkbox';tick.checked=item.seen;
   tick.onchange=()=>{const now=guideOf(s);now.rooms[ri].items[ii].seen=tick.checked;keepGuide(s,now);const y=window.scrollY;showGuide();window.scrollTo(0,y)};
   label.append(tick,make('strong','',item.name));row.append(label);
   if(item.look){const badge=make('div','guide-look '+(item.look.on?'on':'off'),item.look.on?'On display'+(item.look.where?' · '+item.look.where:''):'Not on display here now · '+item.look.where),u=guideLink(item.look.url);if(u){const a=externalLink(make('a','guide-source','catalogue ↗'),u.href);badge.append(' ',a);}row.append(badge);}
   if(otherRoom(r.room,item.look))row.append(make('div','guide-warn','Go to Room '+roomNumber(item.look.where)+', not Room '+roomNumber(r.room)+'.'));
   if(item.seen||item.look&&!item.look.on){box.append(row);return}
   if(item.why)row.append(make('div','',item.why));if(item.kids&&kidsCome)row.append(make('div','guide-kids',item.kids));
   if(!item.look?.url)row.append(source(item.source));else if(guideLink(item.source))row.append(source(item.source));
   box.append(row);
  });root.append(box);
 });
 block('Good to know',guide.practical);
 root.append(make('div','note',aiName()+' wrote this on '+madeOn+'. It can be wrong. Rooms, events and prices change, so check the links.'+(guide.checked?' Display checked with the '+(book?.name||'museum')+' catalogue '+(new Date(guide.checked).toDateString()===new Date().toDateString()?'today':'on '+new Date(guide.checked).toLocaleDateString('en-GB',{day:'numeric',month:'long'}))+'.':'')));
 const again=make('button','link',guide.from||guide.shared?'Make our own guide':'Make a new guide');again.type='button';again.onclick=()=>{guideAgain=true;guideBase=false;showGuide();window.scrollTo(0,0)};if(mayMake){if(window.lwUnsavedWalk?.())root.append(make('div','note','Save the walk, and your family will see this guide too.'));root.append(again)}
 if(guide.shared&&mayMake){const said=storedList('lw-doubted').includes(guide.id),wrong=make(said?'div':'button',said?'note':'link',said?'Thank you. The next visitor will be asked to check it.':'Something is wrong here');if(!said){wrong.type='button';wrong.id='guideWrong';wrong.onclick=async()=>{wrong.disabled=true;if(!await window.lwDoubtGuide?.(s)){wrong.disabled=false;wrong.textContent='This was not sent. Try again when there is a connection.';return}localStorage.setItem('lw-doubted',JSON.stringify([...storedList('lw-doubted'),guide.id].slice(-100)));const now=guideOf(s);if(now)keepGuide(s,{...now,due:true});const y=window.scrollY;showGuide();window.scrollTo(0,y)}}root.append(wrong)}
}
let guideMaking='';
function guideForm(s,make){
 const base=guideBase&&guideOf(s)||null,form=make('div','trip-form'),row=make('div','guide-time'),label=make('label'),time=make('select'),kids=make('label','idea-tick'),tick=make('input'),ask=make('a','button','1. Copy and open ChatGPT'),paste=make('button','','2. Paste the answer'),said=make('div','note',guideSaid),hand=make('div'),field=make('textarea'),use=make('button','','Make the guide'),go=make('button','',base?'Check it now':'Make the guide');
 label.innerHTML='<b>How long do you have?</b>';label.htmlFor=time.id='guideTime';const near=[30,60,90,120,180].reduce((a,b)=>Math.abs(b-stayMinutes(s))<Math.abs(a-stayMinutes(s))?b:a);[30,60,90,120,180].forEach(m=>time.append(new Option(stayText(m),m,m===near,m===near)));row.append(label,time);
 tick.type='checkbox';tick.id='guideKids';tick.checked=localStorage.getItem('lw-guide-kids')!=='0';tick.onchange=()=>localStorage.setItem('lw-guide-kids',tick.checked?'1':'0');kids.append(tick,make('span','','Children come with us'));
 paste.type=use.type='button';hand.hidden=true;field.id='guideAnswer';field.rows=4;field.placeholder='Paste the answer here';field.setAttribute('aria-label','Answer from ChatGPT');hand.className='guide-hand';hand.append(field,use);said.setAttribute('role','status');said.id='guideSaid';
 externalLink(ask,'https://chatgpt.com/');ask.id='guideAsk';ask.onclick=event=>{const text=guidePrompt(s,Number(time.value),tick.checked,base),done='The question is copied. Paste it in ChatGPT and send it.';localStorage.setItem('lw-guide-ask',JSON.stringify({key:placeKey(s),at:Date.now(),...(base?{base:true}:{})}));ask.classList.add('secondary');paste.classList.remove('secondary');if(copyNow(text)){said.textContent=done;return}if(!navigator.clipboard?.writeText){event.preventDefault();said.textContent='This browser does not let the app copy.';return}navigator.clipboard.writeText(text).then(()=>{said.textContent=done}).catch(()=>{said.textContent='Could not copy the question. Tap the button again.'})};
 const take=text=>{try{keepGuide(s,readGuide(text,s));passGuide(s);guideSaid='';guideAgain=guideBase=false;localStorage.removeItem('lw-guide-ask');void window.lwSyncGuides?.();showGuide();window.scrollTo(0,0);void checkGuide(s,true)}catch(e){hand.hidden=false;said.textContent=e.message}};
 paste.onclick=async()=>{let text='';try{text=await navigator.clipboard.readText()}catch(e){hand.hidden=false;said.textContent='Paste the answer into the field.';field.focus({preventScroll:true});return}if(!text.trim()){said.textContent='Nothing is copied yet. In ChatGPT tap Copy on the answer, then come back.';return}take(text)};use.onclick=()=>take(field.value);
 form.append(make('div','',base?(manualAI()?'ChatGPT looks':'We look')+' at every line of this guide again'+(base.lang&&base.lang!==guideLang()?' and '+(manualAI()?'writes':'write')+' it in '+langName(guideLang()):'')+'. Everybody after you gets the new one.':'What to see here, in which order, and what is special that day.'),...(base?[]:[row,kids]),...(manualAI()?[ask,paste,said,hand,chatHelp()]:[go,said]),...(base?[]:[make('div','note','Visitors after you can read this guide too: only the text about the place, nothing about you.')]),make('div','note',(manualAI()?'ChatGPT searches the website of the place. It':'It is made by AI from the website of the place. It')+' can be wrong, so every line shows its source.'+(catalogueOf(s)?' What is on display is checked with the '+catalogueOf(s).name+' catalogue.':'')));
 go.type='button';go.id='guideMake';go.disabled=guideMaking===placeKey(s);if(go.disabled){go.textContent='Writing…';said.textContent='It takes about half a minute.'}
 go.onclick=async()=>{
  if(guideMaking)return;const key=placeKey(s),kidsCome=tick.checked,mins=Number(time.value);guideMaking=key;guideSaid='';go.disabled=true;go.textContent='Writing…';said.textContent='It takes about half a minute.';let bad='';
  try{const {guides}=await askAI('guides',{city:String(savedMeta().city||'').slice(0,120),kids:kidsCome,places:[guidePlace(s,mins)],...(base?{before:plainGuide(base)}:{})});guideMaking='';keepGuide(s,readGuide(asPasted(guides[0]||{}),s));passGuide(s);guideAgain=guideBase=false;void window.lwSyncGuides?.()}
  catch(e){guideMaking='';bad=e.code?e.message:'Nothing was found that we could check. Try again later.'}
  guideSaid=bad;if(guideStop===s){showGuide();if(!bad){window.scrollTo(0,0);void checkGuide(s,true)}}else if(!bad)render();
 };
 const asked=!!localStorage.getItem('lw-guide-ask');(asked?ask:paste).classList.add('secondary');
 if(guideOf(s)){const keep=make('button','link','Keep the guide I have');keep.type='button';keep.onclick=()=>{guideAgain=guideBase=false;localStorage.removeItem('lw-guide-ask');showGuide();window.scrollTo(0,0)};form.append(keep)}return form;
}
// A walk asked for near us that begins far away says so at once.
function askAway(list){const {near,where}=readAsk(),first=list.find(s=>!baseKind(s))||list[0];if(!near||where||!first||Date.now()-near.at>12*HOUR)return '';const m=metres({lat:Number(near.lat),lon:Number(near.lon)},first);return m<15000?'':' It is far: about '+kmText(m)+' from you in a straight line.'}
async function importRoute(){
 try{
  const data=readPlan(document.getElementById('routeJson').value);localStorage.removeItem('lw-plan-asked');showAskSteps();await takeRoute(data);
 }catch(e){pasteByHand(e.message)}
}
// A new walk from an answer, pasted or from our server. True when it is open now.
async function takeRoute(data,asked=false){
 if(data.walks||ideaPick().length){if(document.body.classList.contains('no-walk'))window.lwShowScreen?.('create');await offerWalks(data.walks||[data]);return false}
 const {ready,lost}=await placesFrom(data.stops,plain(data.city));
 if(!ready.length)throw Error('None of the places could be found on the map.');
 plannerMessage('Checking the places on the map…');
 // Where a stop of a tour is, its guide knows better than the map.
 ready.filter(x=>x.p.guide?.tour).forEach(x=>rememberExact(x.stop));const later=await exactPlaces(ready.filter(x=>!x.p.guide?.tour).map(x=>x.stop),plain(data.city));
 // The route that is open now is replaced only with a yes when it has something to lose.
 if(!asked&&typeof window.lwMayReplace==='function'&&!await window.lwMayReplace()){plannerMessage('Nothing changed. Your route is still open.');return false}
 const spare=await placesFrom((Array.isArray(data.extras)?data.extras:[]).slice(0,21),plain(data.city));
 const next=ready.map(x=>x.stop),plan=ready.map(x=>x.p),title=plain(data.title)||plain(data.city)||'My route';
 plan.forEach((p,i)=>{if(typeof p.indoors==='boolean')rememberPlace(next[i],p.indoors);if(typeof p.meal==='boolean')rememberMeal(next[i],p.meal);rememberBest(next[i],p.best);rememberTold(next[i],p.guide)});
 // The planner may say which stop is the hotel or the car park when the name does not.
 plan.forEach((p,i)=>{const kind=/^(hotel|car|station)$/.exec(String(p.base||'').trim().toLowerCase())?.[1];if(kind){next[i].visitMinutes='';if(baseKind(next[i])!==kind)next[i].name=baseTitle(kind,next[i].name);}});
 localStorage.setItem('lw-previous-stops',JSON.stringify(stops));
 stops=next;
 const numbers=[...new Set(plan.map(p=>Number(p.day)).filter(n=>Number.isInteger(n)&&n>0))].sort((a,b)=>a-b);
 plan.forEach((p,i)=>{const at=numbers.indexOf(Number(p.day));if(numbers.length>1)next[i].day=(at<0?0:at)+1});
 localStorage.setItem('lw-extras',JSON.stringify(spare.ready.map(({p,stop})=>{const at=numbers.indexOf(Number(p.day));return {name:stop.name,address:stop.address,lat:stop.lat,lon:stop.lon,visitMinutes:Number(p.visitMinutes)||'',why:plain(p.why||p.notes).slice(0,200),day:(at<0?0:at)+1}})));
 const firstDay=Date.parse((data.date||'')+'T12:00:00Z');
 setDays(numbers.length>1?numbers.map((n,i)=>({n:i+1,date:Number.isFinite(firstDay)?new Date(firstDay+(n-numbers[0])*86400000).toISOString().slice(0,10):'',startTime:clock(data.startTime)||'10:00'})):[]);
 // The cloud module keeps its own copy of the route id, so it must be told to detach.
 if(typeof window.lwDetachCloudRoute==='function')window.lwDetachCloudRoute();
 else localStorage.removeItem('lw-cloud-route-id');
 rememberShort(title,plain(data.short));localStorage.setItem('lw-route-meta',JSON.stringify({title,city:plain(data.city),date:Number.isFinite(firstDay)?data.date:'',startTime:clock(data.startTime)||''}));
 save();document.getElementById('routeJson').value='';document.getElementById('pasteBox').hidden=true;document.getElementById('tripRequest').value='';localStorage.removeItem('lw-trip-request');
 if(later.length)void comparePlaces();
 window.lwShowScreen?.('route');
 routeActionMessage('New route: '+title+', '+next.length+(next.length===1?' stop':' stops')+'.'+askAway(next)+(lost.length?' Not found on the map: '+lost.join(', ')+'. Add '+(lost.length===1?'it':'them')+' with “＋ Add”.':'')+unsureWords(next));return true;
}
// What has to be put in order: the stops ahead, with where the day starts and ends.
function orderTask(chosen=null,fresh=false){
 const active=activeStopsNow(),end=dayEnds()[0]||loopEnd(),morning=dayStart(),marked=!fresh&&(walkBegun()||!!active[0]?.actualArrivalAt),begun=marked||!fresh&&walkOn(),from=begun?whereNow():null,mark=marked?lastMark():null,planned=clockMs(routeMeta().startTime);
 const start=from?.current?null:begun?from?.point||mark?.stop||(marked?null:morning):morning;
 // The stop the person is at stays first. A round walk that has not begun can start anywhere on its circle.
 // The car is left before anything else, and so are the bags at the hotel.
 const parked=marked||from?.current?null:active.find(s=>['car','station'].includes(baseKind(s)))||(baseKind(active[0])==='hotel'?active[0]:null);
 const first=from?.current||parked||((!start||start===morning)&&active.includes(chosen)?chosen:null),round=!!end&&!dayEnds().length&&active.includes(end)&&!from?.current&&(!start||!marked);
 const timed=active.filter(hasSetTime).map(s=>clockMs(s.arrivalTime)),free=from?.free??(begun?Date.now():Number.isFinite(planned)?(onTheWalk()?Math.max(planned,Date.now()):planned):Math.min(clockMs('10:00'),...timed));
 // The list may show the first stop later than the day starts: what tickets cost is counted for the hours on the screen.
 const shift=begun||fresh?0:Math.max(0,clockMs(startOfDay())-free);
 return {active,end,morning,begun,from,start,parked,first,round,free,shift};
}
function orderNodes({active,start,end}){return [...active,...(start?[start]:[]),...(end&&!active.includes(end)?[end]:[])]}
