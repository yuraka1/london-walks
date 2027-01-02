// ---- What to do in ChatGPT, in pictures: always there, it is not hidden after the first answer ----
// Our own simple drawings, not its real screen: that one changes and looks different on every phone.
const HELP_FRAME='<svg viewBox="0 0 132 104" aria-hidden="true"><rect x="1" y="1" width="130" height="102" rx="14" fill="#fff" stroke="#d9d9d2"/>',HELP_PICTURES=[
 HELP_FRAME+'<rect x="14" y="14" width="62" height="7" rx="3.5" fill="#ececE6"/><rect x="14" y="27" width="44" height="7" rx="3.5" fill="#ececE6"/><rect x="18" y="42" width="48" height="20" rx="7" fill="#24292c"/><path d="M36 62h12l-6 6z" fill="#24292c"/><text x="42" y="56" text-anchor="middle" font-size="11" font-weight="600" fill="#fff">Paste</text><rect x="10" y="71" width="112" height="24" rx="12" fill="#f4f4f0" stroke="#d9d9d2"/><rect x="20" y="80" width="56" height="6" rx="3" fill="#c9c9c1"/><circle cx="109" cy="83" r="9" fill="#24292c"/><path d="M109 88v-9m-4 4 4-4 4 4" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="109" cy="83" r="14" fill="none" stroke="#c2571f" stroke-width="3"/></svg>',
 HELP_FRAME+'<rect x="12" y="11" width="108" height="56" rx="8" fill="#f1f1ec"/><g font-family="ui-monospace,Menlo,monospace" font-size="9" fill="#4c5358"><text x="19" y="25">{"title":"…",</text><text x="19" y="37"> "stops":[{</text><text x="19" y="49"> "name":"…",</text><text x="19" y="61"> …}]}</text></g><g fill="none" stroke="#24292c" stroke-width="1.8"><rect x="22" y="80" width="9" height="11" rx="2.5"/><path d="M26 80v-1.5a2.5 2.5 0 0 1 2.5-2.5h4a2.5 2.5 0 0 1 2.5 2.5v6a2.5 2.5 0 0 1-2.5 2.5H31"/></g><circle cx="28.500" cy="83.500" r="13.500" fill="none" stroke="#c2571f" stroke-width="3"/><circle cx="58" cy="84" r="4" fill="#d9d9d2"/><circle cx="76" cy="84" r="4" fill="#d9d9d2"/><circle cx="94" cy="84" r="4" fill="#d9d9d2"/></svg>',
 HELP_FRAME+'<rect x="12" y="17" width="108" height="26" rx="9" fill="#1d5c4b"/><text x="66" y="34" text-anchor="middle" font-size="10.500" font-weight="600" fill="#fff">2. Paste the answer</text><path d="M60 58h12l-6-7z" fill="#24292c"/><rect x="38" y="58" width="56" height="24" rx="8" fill="#24292c"/><text x="66" y="74" text-anchor="middle" font-size="11.500" font-weight="600" fill="#fff">Paste</text><rect x="32" y="52.5" width="68" height="35" rx="14" fill="none" stroke="#c2571f" stroke-width="3"/></svg>'].map(x=>x.replace(/ececE6/g,'ecece6'));
function chatHelp(){
 const box=document.createElement('section'),title=document.createElement('h3'),list=document.createElement('ol');box.className='chat-help';title.textContent='What to do in ChatGPT';
 [['Paste and send','Button 1 has copied the question. Hold your finger on the message field, tap Paste, then the arrow.'],['Copy the answer','Wait until it stops writing, a minute or two. It looks like code, and that is right. Tap the copy sign under it, or hold the answer and choose Copy.'],['Come back here','Tap “2. Paste the answer”. If the phone asks, tap Paste.']].forEach(([head,text],i)=>{
  const row=document.createElement('li'),words=document.createElement('div'),b=document.createElement('b');row.innerHTML=HELP_PICTURES[i];b.textContent=head;words.append(b,document.createTextNode(text));row.append(words);list.append(row)});
 box.append(title,list);return box;
}
// The next step is the green one, also when the phone has closed the app in between.
function showAskSteps(){
 if(!manualAI()){document.getElementById('planHelp').replaceChildren();return}
 const asked=Date.now()-Number(localStorage.getItem('lw-plan-asked')||0)<3*3600000;document.getElementById('askButton').classList.toggle('secondary',asked);document.getElementById('pasteButton').classList.toggle('secondary',!asked);document.getElementById('planHelp').replaceChildren(chatHelp());
}
// ---- A new walk in four questions: where, when, how long, what do you like. The same form stands on Create and on an empty Route. ----
const ASK_LONG=[['2','2 hours'],['4','4 hours'],['day','Whole day'],['days','A few days']];
let startOwn=false,askFrom=''; // askFrom: the page the form was opened from, for the way back
function readAsk(){try{return JSON.parse(localStorage.getItem('lw-new-walk')||'{}')||{}}catch(e){return {}}}
// "Near me" is about this one walk: the town that was chosen stays under it and comes back when the place is old.
// What is not chosen yet: today while there is time left for a walk, tomorrow at ten in the evening.
function walkAsk(){
 const a=readAsk(),today=dayKey(),near=a.near&&!(String(a.where||'').trim()&&nearOld(a.near))?a.near:null,late=new Date().getHours()>=17,when=a.when==='date'&&!(a.date>=today)?'':a.when||'',chosen=when||(late?'tomorrow':'today'),date=chosen==='date'?a.date:chosen==='tomorrow'?addDays(today,1):today;
 const now=new Date(),half=Math.ceil((now.getHours()*60+now.getMinutes()+10)/30)*30,soon=half<9*60?'10:00':half>=24*60?'23:30':String(Math.floor(half/60)).padStart(2,'0')+':'+String(half%60).padStart(2,'0');
 return {where:near?'':String(a.where||''),near,when:chosen,date,long:a.long||'4',days:Math.min(7,Math.max(2,Number(a.days)||2)),start:clock(a.start)||(date===today?soon:'10:00')};
}
function askEnd(a){const at=Number(a.start.slice(0,2))*60+Number(a.start.slice(3)),end=a.long==='day'||a.long==='days'?Math.max(18*60,Math.min(22*60,at+4*60)):at+Number(a.long)*60;return String(Math.floor(end/60)%24).padStart(2,'0')+':'+String(end%60).padStart(2,'0')}
const askTimes=a=>a.long==='days'?dayWords(a.date,true)+' to '+dayWords(addDays(a.date,a.days-1),true)+', '+a.start+' to about '+askEnd(a)+' each day.':dayWords(a.date,true)+', '+a.start+' to about '+askEnd(a)+'.';
function askBrief(){
 const text=document.getElementById('tripRequest').value.trim(),a=walkAsk(),where=a.near?`Start near ${a.near.lat}, ${a.near.lon}, that is where I am`:a.where.trim();if(ideaPick().length)return {brief:text,days:0};if(!where||nearOld(a.near))return {brief:'',days:0};
 const day=new Date(a.date+'T12:00:00').toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric'}),end=askEnd(a);
 const time=a.long==='days'?`${a.days} days from ${day} (${a.date}), each day from ${a.start} to about ${end}`:`On ${day} (${a.date}), start at ${a.start}, finish at about ${end}${a.long==='day'?'':', '+a.long+' hours in all with walking and visits, not longer'}`;
 return {brief:where.replace(/[.\s]+$/,'')+'. '+time+'.'+(text?' We like: '+text:''),days:a.long==='days'?a.days:1,near:!!a.near};
}
let askFinding=false,askFound='',askInstead=false;
function findAsk(found,instead=false){
 askFound=found;askInstead=instead;if(askFinding)return;const none=()=>{askFinding=false;if(!String(readAsk().where||'').trim())setAsk({near:null});plannerMessage('The phone did not give its place. Write the city in “Where?”.')};
 if(!navigator.geolocation)return none();askFinding=true;plannerMessage('Looking for you…');
 navigator.geolocation.getCurrentPosition(p=>{askFinding=false;if(!askInstead&&String(readAsk().where||'').trim())return plannerMessage('');setAsk({near:{lat:p.coords.latitude.toFixed(3),lon:p.coords.longitude.toFixed(3),at:Date.now()}});plannerMessage(askFound)},none,{timeout:12000,maximumAge:120000});
}
function setAsk(change){localStorage.setItem('lw-new-walk',JSON.stringify({...readAsk(),...change}));showAsk()}
function showAsk(){
 showPlanForm();const a=walkAsk(),ideas=!!ideaPick().length,at=id=>document.getElementById(id),chips=(id,list,on,pick)=>at(id).replaceChildren(...list.map(([key,text])=>{const b=document.createElement('button');b.type='button';b.textContent=text;b.setAttribute('aria-pressed',key===on);b.onclick=()=>{pick(key);[...at(id).children].find(x=>x.textContent===text)?.focus({preventScroll:true})};return b}));
 at('walkAsk').hidden=ideas;at('askSum').textContent=ideas||!a.where.trim()&&!a.near?'':askTimes(a);
 if(document.activeElement!==at('askPlace'))at('askPlace').value=a.near?'Near me':a.where;
 chips('askWhen',[['today','Today'],['tomorrow','Tomorrow'],['date',a.when==='date'?dayWords(a.date):'Another day']],a.when,key=>{setAsk(key==='date'?{when:key,date:a.date,start:''}:{when:key,start:''})});
 at('askDate').hidden=a.when!=='date';at('askDate').min=dayKey();at('askDate').value=a.date;
 chips('askLong',ASK_LONG,a.long,key=>setAsk({long:key}));at('tripDaysRow').hidden=a.long!=='days';at('tripDays').value=a.days;if(document.activeElement!==at('askStart'))at('askStart').value=a.start;
}
// The name at the top: the short one that came with the plan, then the city, then what the walk is called, when that is short.
const shortNames=()=>{try{return JSON.parse(localStorage.getItem('lw-short-names')||'{}')||{}}catch(e){return {}}};
function rememberShort(title,short){const name=String(short||'').replace(/\s+/g,' ').trim();if(!title||!name||name.length>20||name==='Where')return;localStorage.setItem('lw-short-names',JSON.stringify(Object.fromEntries([...Object.entries(shortNames()).filter(([t])=>t!==title).slice(-59),[title,name]])))}
function walkName(){
 const meta=savedMeta(),title=String(meta.title||'').trim(),city=String(meta.city||'').trim(),first=t=>t.split(/\s*[,:;(|·–—]\s*|\s+-\s+/)[0].trim();
 // Only a short name fits the logo; without one it says Any.
 return [Object.hasOwn(shortNames(),title)?shortNames()[title]:'',first(city),title,first(title)].map(t=>t.replace(/\s+walks?$/i,'')).find(t=>t&&t.length<=20&&!/^(my route|new|my|shared)$/i.test(t))||'';
}
// "Any" gives way to the place once, when the top is first seen.
const SCREEN_NAMES={home:'Plan your day',town:'Explore',route:'New walk',library:'My walks',create:'New walk',ideas:'My ideas',family:'My family'};
const screenNow=()=>document.querySelector('.lw-screen.active')?.id.slice(7)||'route';
// Every page has a way back: from the plan and a new walk to the list, from the others to where they were opened.
const formOnRoute=()=>screenNow()==='route'&&document.body.classList.contains('no-walk');
// My family is opened from the menu, so the way out of it is the menu, with the first screen behind it, whether a walk is on or not.
const wayBack=()=>['town','family'].includes(screenNow())?'home':formOnRoute()||screenNow()==='create'&&askFrom?askFrom||'home':screenNow()==='ideas'&&localStorage.getItem('lw-screen')!=='library'&&stops.length?'route':'library';
function goBack(){if(screenOn('town')&&townView?.what==='ready')return showTownView({what:'town'});const menu=screenNow()==='family';window.lwShowScreen(wayBack());if(menu)window.lwToggleAccountMenu?.(true)}
function showHead(){
 const head=document.getElementById('headTitle'),date=routeMeta().date,open=stops.length>0,day=dayInfo(),at=clock(day?.startTime||routeMeta().startTime),when=day?.date||date;
 // The walk has its name on its own screens; everywhere else it is the name of the page, and in the open menu of who is signed in.
 const here=screenNow();
 head.children[0].textContent=open&&here==='route'&&!document.body.classList.contains('no-walk')?walkName()||String(routeMeta().title||'').trim()||'My walk':document.body.classList.contains('menu-open')&&window.lwMyName||SCREEN_NAMES[here]||'Menu';
 const back=document.getElementById('toWalks');back.classList.toggle('to-home',here==='family');back.textContent=here==='family'?'Home':{home:'‹ Home',town:'‹ '+(townBare(destination()?.name)||'Back')}[wayBack()]||(wayBack()==='route'?walkOn()?'‹ The walk':'‹ This walk':'‹ My walks');
 head.children[1].textContent=[day?'Day '+day.n:'',when?day?dayWords(when).replace(/^(Today|Tomorrow|Yesterday)$/,x=>x.toLowerCase()):dayWords(when):'',at?(when||day?'from ':'From ')+at:''].filter(Boolean).join(', ');
 document.getElementById('menuStops').textContent=open?stops.length+(stops.length===1?' stop':' stops'):'Not planned yet';
 placeHead();queueMicrotask(dressMan);
}
// The map of the plan goes up to the edge of a phone, and the name of the walk lies on it. Anything that stands above the map takes that away.
function placeHead(){
 const body=document.body.classList,has=x=>body.contains(x),shown=id=>{const e=document.getElementById(id);return !!e&&!e.hidden&&e.style.display!=='none'&&e.childElementCount>0};
 const plan=document.getElementById('screen-route').classList.contains('active')&&!has('on-walk')&&!has('getting-ready')&&!has('walking')&&!(has('no-walk')&&!has('member')),named=plan&&stops.length>0&&!shown('meetBar')&&!shown('pushCard'),top=named&&innerWidth<700,moved=has('head-map')!==top;
 body.toggle('head-named',named);body.toggle('head-map',top);body.toggle('menu-new',!localStorage.getItem('lw-menu-seen'));
 if(moved&&top)setTimeout(()=>{map.invalidateSize();if(!onWalkScreen())fitMap()},60);
}
// What the man on the button wears: on the walk the weather of the next hour, before it the weather of the time we are outside. Only our own walk, only from the forecast.
function dressMan(){
 // Only the weather of this very hour at the walk; he walks as long as the walk is on.
 const pin=document.querySelector('.menu-pin').classList,on=walkOn(),shown=on||document.getElementById('screen-route').classList.contains('active')&&stops.length>0,now=Date.now();
 const h=shown?(forecast?.hours||[]).filter(h=>h.t<=now&&h.t+60*MIN>now).at(-1):null,sky=h?.sky||'',wet=h?.mm>=.2,windy=h?.wind>=WINDY,snow=wet&&/snow/.test(sky),clear=!!h&&!wet&&!windy&&/^(clearsky|fair|partlycloudy)/.test(sky),dark=/_night|_polartwilight/.test(sky);
 const looks={wet:wet&&!snow,snow,windy,sunny:clear&&!dark,night:clear&&dark,cloudy:!!sky&&!wet&&!windy&&!clear,cold:h?.temp<=5,steps:on,waiting:!on&&shown&&readyToGo(),paused:!on&&shown&&onPause(),over:shown&&allDone(),looking:document.body.classList.contains('menu-open')||openedDrop()?.id==='walkSheet'};looks.back=on&&looks.over;audioMini();looks.playing=audioHeard();looks.front=looks.looking||looks.paused||looks.over&&!on;
 Object.entries(looks).forEach(([name,yes])=>pin.toggle(name,yes));
}
// A plan that can be started now or later, and not one stop of it seen yet.
const notPast=()=>!(routeMeta().date&&routeMeta().date<dayKey());
// Begun and stopped, with places still ahead; or nothing ahead any more.
const onPause=()=>stops.some(isAhead)&&!readyToGo()&&notPast();
const allDone=()=>!stops.some(isAhead)&&stops.some(s=>s.visited)&&(walkOn()||notPast());
const readyToGo=()=>stops.some(isAhead)&&!stops.some(s=>s.visited||s.skip)&&!walkEnded()&&notPast();
// Where the button and its name end. On a small phone the walk has the button alone.
const headEnd=()=>Math.max(document.getElementById('walkMore').getBoundingClientRect().bottom,document.getElementById('menuToggle').getBoundingClientRect().bottom,document.getElementById('headTitle').getBoundingClientRect().bottom);
// How much of the map lies under the button and the name.
const headRoom=()=>document.body.classList.contains('head-map')?Math.max(0,document.getElementById('headTitle').getBoundingClientRect().bottom-Math.max(0,document.getElementById('map').getBoundingClientRect().top)):0;
// The form goes where it is needed: on Route while there is no walk, otherwise on Create.
function placeAsk(){
 showHead();
 const empty=!stops.length&&canPlan()&&!startOwn,route=document.getElementById('screen-route').classList.contains('active'),form=document.getElementById('newWalk'),home=document.getElementById('screen-create');
 if(stops.length)startOwn=false;if(document.body.classList.contains('no-walk')!==empty){document.body.classList.toggle('no-walk',empty);if(!empty)setTimeout(()=>{map.invalidateSize();if(!onWalkScreen())fitMap()},60)}
 const to=empty&&route?document.getElementById('startForm'):home;if(form.parentNode===to||!home.dataset.form&&form.parentNode!==home)return;
 if(to===home)home.querySelector('.section').after(form);else to.append(form);showAsk();
}
function startMyself(){startOwn=true;render();toggleAdd()}
// Ideas become walks to choose from, through our server.
async function ideasInApp(){
 const field=document.getElementById('tripRequest'),brief=field.value.replace(/\s+/g,' ').trim().slice(0,500);if(planBusy)return;if(brief.length<2){plannerMessage('First write from where, when and for how long.');field.focus();return}
 localStorage.setItem('lw-trip-request',field.value.trim());planWait('plan');plannerMessage('Making walks from your ideas. It takes up to a minute.');
 try{const answer=await askAI('ideas',{brief,ideas:ideaPick().slice(0,20).map(i=>String(i.title).replace(/\s+/g,' ').trim().slice(0,200)).filter(Boolean)});plannerMessage('Checking the places on the map…');await takeRoute(answer);plannerMessage('')}
 catch(e){plannerMessage(e.message)}finally{planWait('')}
}
function askChatGPT(event){
 const field=document.getElementById('tripRequest'),{brief,days,near}=askBrief();
 if(!brief){event?.preventDefault();const a=readAsk();if(!ideaPick().length&&!String(a.where||'').trim()&&(field.value.trim()||a.near))return findAsk('Found you. Now tap “1. Copy and open ChatGPT” again.');plannerMessage(ideaPick().length?'First write from where, when and for how long.':'First write where.');(ideaPick().length?field:document.getElementById('askPlace')).focus();return}
 const text=ideaPick().length?ideasPrompt(brief,ideaPick()):tripPrompt(brief,days,near);localStorage.setItem('lw-trip-request',field.value.trim());localStorage.setItem('lw-plan-asked',Date.now());setTimeout(showAskSteps,300);
 if(copyNow(text)){plannerMessage('The question is copied. Paste it in ChatGPT and send it.');return}
 if(!navigator.clipboard?.writeText){event?.preventDefault();plannerMessage('This browser does not let the app copy.');return}
 navigator.clipboard.writeText(text).then(()=>plannerMessage('The question is copied. Paste it in ChatGPT and send it.')).catch(()=>plannerMessage('Could not copy the question. Tap the button again.'));
}
function pasteByHand(message=''){document.getElementById('pasteBox').hidden=false;if(message)plannerMessage(message);document.getElementById('routeJson').focus({preventScroll:true});}
async function pasteAnswer(){
 let text='';
 try{text=await navigator.clipboard.readText()}catch(e){pasteByHand('Paste the answer into the field.');return}
 if(!text.trim()){plannerMessage('Nothing is copied yet. In ChatGPT tap Copy on the answer, then come back.');return}
 document.getElementById('routeJson').value=text;await importRoute();
}
async function findOnMap(query){
 const near=(lat,lon)=>Number.isFinite(lat=Number(lat))&&Number.isFinite(lon=Number(lon))?{lat,lon}:null;
 try{const r=await fetch('https://photon.komoot.io/api/?limit=1&q='+encodeURIComponent(query));if(r.ok){const c=(await r.json()).features?.[0]?.geometry?.coordinates;if(c)return near(c[1],c[0]);}}catch(e){}
 try{const r=await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q='+encodeURIComponent(query));if(r.ok){const c=(await r.json())[0];if(c)return near(c.lat,c.lon);}}catch(e){}
 return null;
}
async function placesFrom(list,city){
  const ready=[],lost=[];
  for(const p of list){
   const name=plain(p?.name),address=plain(p?.address)||name;if(!name)continue;
   const given=v=>v!==''&&v!=null&&Number.isFinite(Number(v)),ok=given(p.lat)&&given(p.lon)&&Math.abs(p.lat)<=90&&Math.abs(p.lon)<=180&&!(Number(p.lat)===0&&Number(p.lon)===0);
   let place=ok?{lat:Number(p.lat),lon:Number(p.lon)}:null;
   if(!place){plannerMessage('Looking for “'+name+'” on the map…');place=await findOnMap(address)||await findOnMap(name+', '+(city||address));}
   if(!place){lost.push(name);continue}
   ready.push({p,stop:{name,address,...place,arrivalTime:clock(p.arrivalTime)||'',visitMinutes:p.visitMinutes||'',openingHours:plain(p.openingHours),hoursCheckedAt:p.hoursCheckedAt||'',hoursSource:p.hoursSource||'',notes:plain(p.notes),...(kindRow(p.kind)?{kind:p.kind}:{}),fixed:p.fixedTime===true&&!!clock(p.arrivalTime),slack:10}});
  }
  return {ready,lost};
}
// The exact point for a stop, or null when nothing clearly matches within 3 km.
async function exactPoint(stop,city,ask){
 const near=p=>p&&Number.isFinite(p.lat)&&Number.isFinite(p.lon)&&haversine(Number(stop.lat),Number(stop.lon),p.lat,p.lon)<=3000,name=stop.name.replace(/^(hotel|home|parking|car|station)\s*:\s*/i,'');
 const found=(await ask(name)).find(p=>near(p)&&samePlace(p,name,city));if(found){rememberType(stop,found.group,found.type);sharePlace(found,stop);return found}
 const house=/^\s*(\d+[a-z]?)\s+([^,]+)/i.exec(stop.address||'');if(!house)return null;
 return (await ask(stop.address)).find(p=>near(p)&&String(p.house||'').toLowerCase()===house[1].toLowerCase()&&samePlaceName(p.street,house[2]))||null;
}
async function photonNear(stop,q,ms=4000){const {w,e,n,s}=boxAround(stop);const r=await fetch('https://photon.komoot.io/api/?limit=5&bbox='+[w,s,e,n].join()+'&q='+encodeURIComponent(q),{signal:AbortSignal.timeout(ms)});if(!r.ok)throw Error('HTTP '+r.status);return ((await r.json()).features||[]).map(f=>({name:f.properties?.name,group:f.properties?.osm_key,type:f.properties?.osm_value,osm:osmId(f.properties),house:f.properties?.housenumber,street:f.properties?.street,lat:f.geometry?.coordinates?.[1],lon:f.geometry?.coordinates?.[0]}))}
// Fast search first. Returns the stops it could not ask about; those are looked up later, one by one.
async function exactPlaces(list,city){
 const queue=[...list],left=[],until=Date.now()+8000;let down=false;
 const worker=async()=>{while(queue.length){const stop=queue.shift();if(down||Date.now()>=until){left.push(stop);continue}
  const ask=q=>photonNear(stop,q,Math.max(1,Math.min(4000,until-Date.now())));
  try{const p=await exactPoint(stop,city,ask);if(p){stop.lat=p.lat;stop.lon=p.lon;}rememberExact(stop);markUnsure(stop,!p)}catch(e){down=true;left.push(stop)}
 }};
 await Promise.all([worker(),worker(),worker()]);return left;
}
// A place found through Google is only shown from there. The route keeps its name, for the person, and a point from OpenStreetMap,
// so that the app knows when they are there. No address, hours, rating or number from Google is stored.
async function ownPlace(p){
 const {google,...own}=p;if(!google)return p;own.address=own.name;
 const lat=Number(p.lat),lon=Number(p.lon),away=x=>haversine(lat,lon,x.lat,x.lon),{w,e,n,s}=boxAround(p,.004),name=p.name.replace(/^(hotel|home|parking|car|station)\s*:\s*/i,''),q=encodeURIComponent(name);
 const get=async url=>{const r=await fetch(url,{signal:AbortSignal.timeout(3500)});if(!r.ok)throw Error('HTTP '+r.status);return r.json()},sorted=list=>list.filter(x=>Number.isFinite(x.lat)&&Number.isFinite(x.lon)).sort((a,b)=>away(a)-away(b));
 const photon=async path=>sorted(((await get('https://photon.komoot.io/'+path)).features||[]).map(f=>({name:f.properties?.name,group:f.properties?.osm_key,type:f.properties?.osm_value,osm:osmId(f.properties),lat:Number(f.geometry?.coordinates?.[1]),lon:Number(f.geometry?.coordinates?.[0])})));
 const nominatim=async path=>sorted([await get('https://nominatim.openstreetmap.org/'+path)].flat().map(x=>({name:x.name,group:x.category,type:x.type,osm:osmId(x),lat:Number(x.lat),lon:Number(x.lon)})));
 // By name first. Not known by this name: the nearest thing on the map is just as good to see that somebody has arrived.
 for(const [ask,byName,byPoint] of [[photon,'api/?limit=10&bbox='+[w,s,e,n].join()+'&q='+q,'reverse?limit=1&lat='+lat+'&lon='+lon],[nominatim,'search?format=jsonv2&limit=10&bounded=1&viewbox='+[w,n,e,s].join()+'&q='+q,'reverse?format=jsonv2&lat='+lat+'&lon='+lon]])try{
  const named=(await ask(byName)).find(x=>away(x)<=300&&samePlace(x,name)),found=named||(await ask(byPoint)).find(x=>away(x)<=80);if(named){rememberType(own,named.group,named.type);sharePlace(named,own)}
  if(found){own.lat=found.lat;own.lon=found.lon;rememberExact(own);return own}
 }catch(e){}
 localStorage.setItem('lw-compare','1');return own; // the point is looked up again the next time the app opens
}
function exactKnown(){try{return JSON.parse(localStorage.getItem('lw-exact')||'[]')||[]}catch(e){return []}}
function rememberExact(s){const key=exactKey(s),all=exactKnown();if(!all.includes(key))localStorage.setItem('lw-exact',JSON.stringify([...all,key].slice(-400)))}
// An AI can name a place that is not there. What the map does not know by name or address near its point stays in the plan, and it is said.
const unsureKnown=()=>storedList('lw-unsure'),isUnsure=s=>!manualAI()&&!baseKind(s)&&unsureKnown().includes(exactKey(s));
function markUnsure(s,on){const key=exactKey(s),all=unsureKnown().filter(k=>k!==key);if(on||all.length!==unsureKnown().length)localStorage.setItem('lw-unsure',JSON.stringify([...all,...(on?[key]:[])].slice(-200)))}
const unsureWords=list=>{const some=list.filter(isUnsure).map(s=>s.name);return some.length?' The map does not know '+names2(some)+' by name: check before you go.':''};
const notCompared=()=>{const known=new Set(exactKnown());return stops.filter(s=>!s.visited&&Number.isFinite(Number(s.lat))&&!known.has(exactKey(s)))};
// The second search takes one question a second, so it works in the background and changes the route once, at the end.
let comparing=null;
async function comparePlaces(byHand=false){
 const list=notCompared(),city=savedMeta().city||'';if(comparing||!list.length)return;
 const run=comparing={done:0,all:list.length};showComparing();const moves=[];let last=0,failed=0;
 const ask=async(stop,q)=>{
  await new Promise(done=>setTimeout(done,Math.max(0,last+1100-Date.now())));last=Date.now();const {w,e,n,s}=boxAround(stop);
  const r=await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&addressdetails=1&bounded=1&viewbox='+[w,n,e,s].join()+'&q='+encodeURIComponent(q),{signal:AbortSignal.timeout(8000)});if(!r.ok)throw Error('HTTP '+r.status);
  return (await r.json()).map(p=>({name:p.name,group:p.category,type:p.type,osm:osmId(p),house:p.address?.house_number,street:p.address?.road,lat:Number(p.lat),lon:Number(p.lon)}));
 };
 for(const stop of list){
  if(!stops.includes(stop)){run.done++;continue} // another route was opened, or the stop was deleted
  const was=exactKey(stop);
  try{const p=await exactPoint(stop,city,q=>ask(stop,q));failed=0;if(p&&haversine(Number(stop.lat),Number(stop.lon),p.lat,p.lon)>=30)moves.push({stop,was,lat:p.lat,lon:p.lon});else if(stops.includes(stop)&&exactKey(stop)===was)rememberExact(stop)}catch(e){if(++failed>1)break}
  run.done++;showComparing();
 }
 comparing=null;const ready=moves.filter(m=>stops.includes(m.stop)&&!m.stop.visited&&exactKey(m.stop)===m.was);
 const apply=()=>ready.forEach(m=>{m.stop.lat=m.lat;m.stop.lon=m.lon;rememberExact(m.stop)}),text=ready.length===1?ready[0].stop.name+' is now at its exact place':ready.length+' places are now at their exact spot';
 // A change the person has just made keeps its Undo.
 if(ready.length&&lateDone&&!byHand){apply();save();routeActionMessage(text+'.')}
 else if(ready.length)changeWithUndo(apply,text,'Distances are worked out again.');
 else if(byHand)routeActionMessage(failed>1?'The map search does not answer now. Try again later.':'All places are already where they should be.');
 localStorage.setItem('lw-compare',failed>1&&!byHand?'1':'');showComparing();
}
function showComparing(){
 const b=document.getElementById('comparePlaces');if(!b)return;const left=notCompared().length;
 b.hidden=!comparing&&!left||walkOn();b.disabled=!!comparing;b.textContent=comparing?'Checking places… '+comparing.done+' of '+comparing.all:'Check places on the map';
}
// ---- Several walks from the family's ideas ----
function ideaPick(){try{return JSON.parse(localStorage.getItem('lw-idea-pick')||'[]')||[]}catch(e){return []}}
function walkOptions(){try{return JSON.parse(localStorage.getItem('lw-walk-options')||'[]')||[]}catch(e){return []}}
function showIdeaPick(){
 const picked=ideaPick(),box=document.getElementById('ideaPick');box.hidden=!picked.length;
 document.getElementById('ideaPickText').textContent=picked.length?'From your ideas: '+picked.map(i=>i.title).join(', '):'';
 document.querySelector('label[for=tripRequest]').innerHTML=picked.length?'<b>From where, when and for how long?</b>':'<b>What do you like?</b>';
 document.getElementById('tripRequest').placeholder=picked.length?'e.g. From Harpenden by train, one of the next Saturdays, 10:00 to 17:00':'e.g. history, great views, a good lunch';showAsk();
}
// An address typed by hand is looked for around the route first, then anywhere.
async function findNearRoute(query){
 const at=dayStops()[0]||stops[0];
 if(at){const lat=Number(at.lat),lon=Number(at.lon),wide=.3/Math.max(.2,Math.cos(lat*Math.PI/180)),w=(lon-wide).toFixed(4),e=(lon+wide).toFixed(4),n=(lat+.3).toFixed(4),b=(lat-.3).toFixed(4);
  try{const r=await fetch('https://photon.komoot.io/api/?limit=1&bbox='+[w,b,e,n].join()+'&q='+encodeURIComponent(query));if(r.ok){const f=(await r.json()).features?.[0],c=f?.geometry?.coordinates;if(c&&Number.isFinite(c[0])&&Number.isFinite(c[1])){shareAsked(query,f);return {lat:c[1],lon:c[0]}}}}catch(e){}
  try{const r=await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&bounded=1&viewbox='+[w,n,e,b].join()+'&q='+encodeURIComponent(query));if(r.ok){const c=(await r.json())[0];if(c)return {lat:Number(c.lat),lon:Number(c.lon)};}}catch(e){}
 }
 return findOnMap(query);
}
// A place added by hand is looked for around the walk, or in the chosen town, and only then anywhere. More than one answer, or one from
// elsewhere, is for the person to choose: a name alone fits places on every continent.
async function placeAnchor(){
 const at=dayStops()[0]||stops[0];if(at)return {lat:Number(at.lat),lon:Number(at.lon),name:'the walk'};
 const {near}=walkAsk();if(near)return {lat:Number(near.lat),lon:Number(near.lon),name:'you'};
 const t=destination();if(!t)return null;const full=await withPoint(t).catch(()=>t);return Number.isFinite(full.lat)?{...full,name:townBare(t.name),town:t.name}:null;
}
// Without a walk and a town the search stays in one country: the one that was chosen, else the one of the phone.
const askLand=()=>readAsk().land??phoneLand(),landName=code=>{try{return new Intl.DisplayNames('en',{type:'region'}).of(code)}catch(e){return code}},landWords=code=>(['GB','US','NL','AE','PH','BS','GM','MV','DO'].includes(code)?'the ':'')+landName(code);
function showLand(){
 const box=document.getElementById('addLandBox'),field=document.getElementById('addLand');box.hidden=!!(dayStops()[0]||stops[0]||walkAsk().near||destination());if(box.hidden)return;
 if(!field.options.length)field.append(new Option('Any country',''),...Object.keys(MONEY).map(c=>[landName(c),c]).filter(([name,c])=>name!==c).sort((a,b)=>a[0].localeCompare(b[0])).map(([name,c])=>new Option(name,c)));
 field.value=askLand();if(readAsk().land===undefined)void mayLocate().then(may=>{if(may==='granted')void landHere(false)});
}
// The country where the phone is: after a tap, or by itself when the phone was allowed to tell before and no country was chosen.
async function landHere(tapped){
 const field=document.getElementById('addLand'),said=document.getElementById('addSaid'),button=document.getElementById('addLandHere');if(tapped)said.textContent='';button.disabled=true;
 try{const code=await landAt(roughly(await locate()));if(code&&[...field.options].some(o=>o.value===code)&&(tapped||readAsk().land===undefined)){field.value=code;setAsk({land:code});document.getElementById('addFound').replaceChildren()}else if(tapped)said.textContent='The map does not answer now. Choose the country in the list.'}
 catch(e){if(tapped)said.textContent=e?.code===1?'This phone does not share its place with the app. Choose the country in the list.':'The phone could not find where it is. Choose the country in the list.'}
 finally{button.disabled=false}
}
async function placeChoices(query){
 const anchor=await placeAnchor(),land=anchor?'':askLand(),q=encodeURIComponent(query);let answered=false;
 const ask=async (box,code='')=>{
  let list=[];
  if(!code)try{list=((await mapAnswer('https://photon.komoot.io/api/?limit=8&lang=en'+(box?'&bbox='+[box.w,box.s,box.e,box.n].join():'')+'&q='+q)).features||[]).map(f=>({name:f.properties?.name||query,about:[...new Set([f.properties?.city||f.properties?.county||f.properties?.state,f.properties?.country].filter(Boolean).map(plain))].join(', '),lat:Number(f.geometry?.coordinates?.[1]),lon:Number(f.geometry?.coordinates?.[0]),feature:f}));answered=true}catch(e){}
  if(!list.length)try{list=(await mapAnswer('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=30&addressdetails=1&accept-language=en'+(box?'&bounded=1&viewbox='+[box.w,box.n,box.e,box.s].join():'')+(code?'&countrycodes='+code.toLowerCase():'')+'&q='+q)).sort((a,b)=>(b.importance||0)-(a.importance||0)).map(x=>({name:x.name||query,about:[...new Set([x.address?.city||x.address?.town||x.address?.village||x.address?.county||x.address?.state,x.address?.country].filter(Boolean).map(plain))].join(', '),lat:Number(x.lat),lon:Number(x.lon)}));answered=true}catch(e){}
  return list.filter((p,i)=>Number.isFinite(p.lat)&&Number.isFinite(p.lon)&&list.findIndex(x=>x===p||samePlaceName(x.name,p.name,1)&&metres(x,p)<400)===i).slice(0,6).map(p=>({...p,away:anchor?metres(anchor,p):null}));
 };
 const here=anchor?await ask(boxAround(anchor,.3)):land?await ask(null,land):[],list=here.length?here:(await ask(null)).sort((a,b)=>anchor?a.away-b.away:0);
 if(!list.length&&!answered)throw Error('no answer');
 return {anchor,land,around:!!here.length,list};
}
function clearIdeaPick(){localStorage.removeItem('lw-idea-pick');showIdeaPick()}
async function offerWalks(walks){
 const picked=ideaPick(),options=[];
 for(const w of walks.slice(0,6)){
  const {ready,lost}=await placesFrom(w.stops||[],plain(w.city));if(!ready.length)continue;
  await exactPlaces(ready.map(x=>x.stop),plain(w.city));
  const numbers=(Array.isArray(w.ideas)?w.ideas:[]).map(Number),day=Date.parse((w.date||'')+'T12:00:00Z');
  ready.forEach(({p,stop})=>{if(typeof p.indoors==='boolean')rememberPlace(stop,p.indoors);if(typeof p.meal==='boolean')rememberMeal(stop,p.meal);rememberBest(stop,p.best)});
  rememberShort((plain(w.title)||plain(w.city)).slice(0,160),plain(w.short));
  options.push({title:(plain(w.title)||plain(w.city)||'New walk').slice(0,160),city:plain(w.city),date:Number.isFinite(day)?w.date:'',startTime:clock(w.startTime)||'',stops:ready.map(x=>x.stop),lost,ideas:picked.filter((_,i)=>numbers.includes(i+1)).map(i=>i.id),words:picked.filter((_,i)=>numbers.includes(i+1)).map(i=>i.title)});
 }
 if(!options.length)throw Error('None of the places could be found on the map.');
 localStorage.setItem('lw-walk-options',JSON.stringify(options));
 document.getElementById('routeJson').value='';document.getElementById('pasteBox').hidden=true;plannerMessage('');showWalkOptions();
 document.getElementById('walkOptions').scrollIntoView({behavior:'smooth',block:'start'});
}
function showWalkOptions(){
 const root=document.getElementById('walkOptions'),options=walkOptions(),make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e};root.innerHTML='';
 if(!options.length)return;
 root.append(make('h3','saved-head',options.length===1?'One walk came out':options.length+' walks came out'));
 options.forEach((w,index)=>{
  const card=make('div','planner walk-option');
  card.append(make('strong','',w.title),make('div','note',[w.city,w.date?new Date(w.date+'T12:00:00').toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long'}):'',w.stops.length+(w.stops.length===1?' stop':' stops')].filter(Boolean).join(' · ')));
  const list=make('ol');w.stops.forEach(s=>list.append(make('li','',s.name)));card.append(list);
  if(w.words.length)card.append(make('div','','Your ideas: '+w.words.join(', ')));
  if(w.lost.length)card.append(make('div','note','Not found on the map: '+w.lost.join(', ')));
  if(w.saved){const line=make('div','idea-line'),open=make('button','link','Open');open.type='button';open.onclick=()=>window.lwOpenWalk?.(w.saved);line.append(make('span','idea-badge accepted','Saved in My walks'),open);card.append(line);}
  else{const save=make('button','','Save this walk'),said=make('div','note');save.type='button';said.setAttribute('role','status');
   save.onclick=async()=>{save.disabled=true;save.textContent='Saving…';
    try{const id=await window.lwSaveWalk(w),all=walkOptions();if(all[index]){all[index].saved=id;localStorage.setItem('lw-walk-options',JSON.stringify(all));}showWalkOptions();}
    catch(e){save.disabled=false;save.textContent='Save this walk';said.textContent='Could not save it: '+(e?.message||e);}};
   card.append(save,said);}
  root.append(card);
 });
 const used=new Set(options.flatMap(w=>w.ideas)),left=ideaPick().filter(i=>!used.has(i.id));
 if(left.length)root.append(make('div','note','Did not fit: '+left.map(i=>i.title).join(', ')+'. '+(left.length===1?'It stays':'They stay')+' in your ideas.'));
 const done=make('button','link','Done');done.type='button';done.onclick=()=>{if(walkOptions().some(w=>!w.saved)&&!confirm('Close the walks you have not saved?'))return;localStorage.removeItem('lw-walk-options');clearIdeaPick();document.getElementById('tripRequest').value='';localStorage.removeItem('lw-trip-request');showWalkOptions();};root.append(done);
}
