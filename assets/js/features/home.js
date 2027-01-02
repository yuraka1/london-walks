// ---- The first screen, the town, "I've arrived" and what is around us ----
// There is one destination: the "Where?" of a new walk (readAsk, setAsk in new-walk.js). The form, the tours and the guides have always read it;
// here it only gets its point on the map and a list of the towns that were chosen before. Walks keep their own town and never change it.
// The place of the phone is asked for after a tap, stays in the memory of the page and goes out only roughly. docs/HOME.md
const townBare=name=>String(name||'').split(',')[0].trim();
function sameTown(a,b){
 const parts=x=>String(x||'').toLowerCase().split(',').map(t=>t.trim()).filter(Boolean),x=parts(a),y=parts(b);if(!x.length||!y.length)return false;
 return x.length>1&&y.length>1?x[0]===y[0]&&x.at(-1)===y.at(-1):x.includes(y[0])||y.includes(x[0]);
}
function destination(){const a=readAsk(),name=String(a.where||'').trim();return name.length<2?null:{name,...(a.town?.name===name?a.town:{})}}
const keptTowns=()=>Array.isArray(readAsk().towns)?readAsk().towns.filter(t=>t?.name):[];
// The one way a town is chosen. here: the person said they have arrived.
function chooseTown(t,here=false){
 const town={name:t.name,...(Number.isFinite(t.lat)?{lat:t.lat,lon:t.lon}:{})};
 setAsk({where:t.name,near:null,town,towns:[town,...keptTowns().filter(x=>!sameTown(x.name,t.name))].slice(0,8),arrived:here?{name:t.name,date:dayKey()}:sameTown(readAsk().arrived?.name,t.name)?readAsk().arrived:null});
}
const hasArrived=t=>{const a=readAsk().arrived;return !!t&&!!a&&sameTown(a.name,t.name)&&a.date>=addDays(dayKey(),-14)};
// ---- 1. The open map: towns by name, and well-known places of a kind. It is asked only after a tap, one question a second, each only once. ----
async function mapAnswer(url){const r=await fetch(url,{signal:AbortSignal.timeout(10000)});if(!r.ok)throw Error('HTTP '+r.status);return r.json()}
async function findTowns(text){
 const q=encodeURIComponent(text),rows=[];let answered=false;
 try{((await mapAnswer('https://photon.komoot.io/api/?limit=8&lang=en&layer=city&layer=district&layer=locality&layer=county&q='+q)).features||[]).forEach(f=>rows.push({name:f.properties?.name,area:f.properties?.type==='district'||f.properties?.type==='locality'?f.properties.city||f.properties.state:f.properties?.state,country:f.properties?.country,cc:f.properties?.countrycode,lat:Number(f.geometry?.coordinates?.[1]),lon:Number(f.geometry?.coordinates?.[0])}));answered=true}catch(e){}
 if(!rows.length)try{(await mapAnswer('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&addressdetails=1&accept-language=en&featureType=settlement&q='+q)).forEach(x=>rows.push({name:x.name,area:x.address?.state,country:x.address?.country,cc:x.address?.country_code,lat:Number(x.lat),lon:Number(x.lon)}));answered=true}catch(e){}
 if(!answered)throw Error('no answer');
 return rows.filter((t,i)=>t.name&&Number.isFinite(t.lat)&&Number.isFinite(t.lon)&&rows.findIndex(x=>x.name===t.name&&metres(x,t)<30000)===i).slice(0,6).map(t=>({name:[t.name,t.country].filter(x=>x&&plain(x)).map(plain).filter((x,i,all)=>all.indexOf(x)===i).join(', '),about:[t.area,t.country].filter((x,i,all)=>x&&x!==t.name&&all.indexOf(x)===i).join(', '),lat:t.lat,lon:t.lon,...(/^[a-z]{2}$/i.test(t.cc||'')?{cc:t.cc.toUpperCase()}:{})}));
}
// ---- 2. The public site and the ready walks. An address may name one of these towns, one of its walks (routes/) and words to look for; nothing else in it counts. ----
const TOWN_LINKS={
 london:{name:'London, United Kingdom',lat:51.5074,lon:-0.1278,walks:['london-along-the-thames','london-museums-and-park']},
 prague:{name:'Prague, Czechia',lat:50.0875,lon:14.4213,walks:['prague-castle-to-old-town','prague-petrin-with-children']},
};
const townLink=t=>t&&Object.entries(TOWN_LINKS).find(([,x])=>sameTown(x.name,t.name)),siteLink=path=>/^https:\/\/[^\s]+\/$/.test(LW_CONFIG.site||'')?LW_CONFIG.site+path:'';
let siteAsked=false;
function fromSite(){
 if(siteAsked)return false;siteAsked=true;const q=new URLSearchParams(location.search),id=q.get('town')||'',walk=q.get('walk')||'',find=q.get('find');if(!id&&!walk&&find===null)return false;
 ['town','walk','find'].forEach(k=>q.delete(k));history.replaceState(history.state,'',location.pathname+(q.size?'?'+q:'')+location.hash);
 if(location.hash||document.body.classList.contains('simple')||!canPlan())return false;
 const town=Object.hasOwn(TOWN_LINKS,id)?TOWN_LINKS[id]:null;
 if(town){chooseTown(town);showTownView(town.walks.includes(walk)?{what:'ready',id:walk}:{what:'town'});return true}
 if(find===null)return false;const text=find.replace(/\s+/g,' ').trim().slice(0,80);showTownView({what:'find',text});return true;
}
const readyWalk=async id=>{const r=await fetch('routes/'+id+'.json',{signal:AbortSignal.timeout(10000)});if(!r.ok)throw Error('HTTP '+r.status);return r.json()};
function readyRows(t,run){
 const link=townLink(t);if(!link)return null;const box=planParts('section','sheet-part');box.id='townReady';box.hidden=true;
 void Promise.all(link[1].walks.map(id=>readyWalk(id).then(w=>townRow(w.title,countText(w.stops.length,'place')+'. '+w.about,()=>showTownView({what:'ready',id}))).catch(()=>null))).then(l=>{l=l.filter(Boolean);if(!l.length||!nowOn(run))return;box.append(planParts('h3','','Ready-made walks'),...l);box.hidden=false});return box;
}
function readyPage(view,run){
 const t=destination(),box=planParts('div'),back=()=>actButton('readyBack','Everything in '+townBare(t.name),()=>showTownView({what:'town'}),'secondary');box.id='readyWalk';box.append(sayLine('readySaid','Loading the walk…'));
 void readyWalk(view.id).then(w=>{
  if(!nowOn(run))return;const list=planParts('ol','ready-stops'),said=sayLine('readySaid');list.append(...w.stops.map(s=>{const li=planParts('li');li.append(planParts('b','',s.name),planParts('small','',[s.visitMinutes&&'about '+stayText(s.visitMinutes),s.notes].filter(Boolean).join('. ')));return li}));
  const open=actButton('readyOpen','Open this walk',async()=>{open.disabled=true;said.textContent='Checking the places on the map…';try{if(!await takeRoute({...w,date:'',startTime:'10:00'}))said.textContent='Nothing changed. Your walk is still open.'}catch(e){said.textContent='The walk could not be opened. Try again.'}finally{open.disabled=false}});
  box.replaceChildren(planParts('h2','',w.title),planParts('p','',w.about),list,open,said,back());
 }).catch(()=>{if(nowOn(run))box.replaceChildren(sayLine('readySaid',navigator.onLine===false?'The walk could not be loaded without a connection.':'The walk could not be loaded now. Try again in a minute.'),back())});
 return [box];
}
const NEAR_KINDS=[['sights','Sights',['historic=castle','tourism=attraction'],['castle','church','outside','sight','show','fun','']],['museums','Museums',['tourism=museum','tourism=gallery'],['museum']],['parks','Parks',['leisure=park','leisure=garden'],['park']],['food','Food',['amenity=cafe','amenity=restaurant'],['food']]];
const mapKept=new Map();let mapTurn=Promise.resolve(),mapLast=0;
function askMap(type,box){
 const key=type+'|'+Object.values(box).join();if(mapKept.has(key))return mapKept.get(key);
 const job=mapTurn=mapTurn.catch(()=>{}).then(async()=>{const rest=mapLast+1100-Date.now();if(rest>0)await new Promise(done=>setTimeout(done,rest));mapLast=Date.now();return mapAnswer('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=50&accept-language=en&bounded=1&viewbox='+[box.w,box.n,box.e,box.s].join()+'&q='+encodeURIComponent('['+type+']'))});
 mapKept.set(key,job);job.catch(()=>mapKept.delete(key));return job;
}
// The name of the town at a rough point, or null.
async function townOf(spot){
 let name='',country='';try{const p=(await mapAnswer('https://photon.komoot.io/reverse?limit=1&lang=en&lat='+spot.lat+'&lon='+spot.lon)).features?.[0]?.properties;if(p){name=p.type==='city'?p.name:p.city||p.county||p.state;country=p.country}}catch(e){}
 if(!name)try{const a=(await mapAnswer('https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=12&accept-language=en&lat='+spot.lat+'&lon='+spot.lon)).address||{};name=a.city||a.town||a.village||a.municipality||a.county||'';country=a.country}catch(e){}
 return name?{name:[name,country].filter(Boolean).map(plain).join(', ')}:null;
}
// The country at a rough point, as two letters, or nothing.
async function landAt(spot){
 try{const c=(await mapAnswer('https://photon.komoot.io/reverse?limit=1&lang=en&lat='+spot.lat+'&lon='+spot.lon)).features?.[0]?.properties?.countrycode;if(c)return String(c).toUpperCase()}catch(e){}
 try{return String((await mapAnswer('https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=3&lat='+spot.lat+'&lon='+spot.lon)).address?.country_code||'').toUpperCase()}catch(e){return ''}
}
const roughly=p=>({lat:Number(Number(p.lat).toFixed(2)),lon:Number(Number(p.lon).toFixed(2))});
// Near us the nearest come first, in a town the best known. What nobody has written about is shown only close by: the map also knows every cage of a zoo.
async function placesOf(center,kind,near){
 const [,,types,kinds]=NEAR_KINDS.find(k=>k[0]===kind),spot=roughly(center),list=[];let silent=0,asked=0;
 const add=p=>{if(!p.name||!Number.isFinite(p.lat)||!Number.isFinite(p.lon)||list.some(x=>x.osm&&x.osm===p.osm||samePlaceName(x.name,p.name,1)&&metres(x,p)<200))return;const away=metres(center,p);if(kind==='sights'&&!(p.known>.02)&&away>1500)return;list.push({...p,away})};
 const ours=await window.lwKnownPlaces?.([spot],near?2500:5000).catch(()=>[])||[];ours.filter(p=>kinds.includes(MAP_KINDS[p.type]||'')).forEach(p=>add({name:p.name,lat:p.lat,lon:p.lon,osm:p.osm,type:p.type,visit:p.stay||'',known:.1}));
 for(const wide of kind==='food'?[.013,.04]:near?[.02,.07]:[.016,.05,.14]){ // 50 answers are the most the map gives, in no order: a town is asked from its middle outwards, or its best known places are missing
  for(const type of types)try{asked++;(await askMap(type,boxAround(spot,wide))).filter(x=>!/^(highway|boundary|landuse|route)$/.test(x.category)).forEach(x=>add({name:plain(x.name),address:plain(x.display_name).split(', ').slice(0,4).join(', '),lat:Number(x.lat),lon:Number(x.lon),osm:osmId(x),type:KNOWN_TYPES.has(x.category+'='+x.type)?x.category+'='+x.type:type,known:Number(x.importance)||0}))}catch(e){silent++}
  if(near||kind==='food'?list.length>=5:list.filter(p=>p.known>.02).length>=8)break;
 }
 if(kind==='sights'){const small=list.filter(p=>p.type==='historic=castle').sort((x,y)=>y.known-x.known).slice(6);list.splice(0,list.length,...list.filter(p=>!small.includes(p)))} // an old town has fifty palaces, and they are not what one comes for
 if(!near&&kind!=='food'){const best=list.filter(p=>p.known>.02);if(best.length>=8)list.splice(0,list.length,...best)}
 if(!list.length&&silent===asked)throw Error('no answer');
 return list.sort((a,b)=>near||kind==='food'?a.away-b.away:b.known-a.known||a.away-b.away);
}
// ---- 2. The place of the phone ----
let phoneAt=null;
const mayLocate=async()=>{try{return (await navigator.permissions.query({name:'geolocation'})).state}catch(e){return 'prompt'}};
function locate(){
 if(phoneAt&&Date.now()-phoneAt.at<5*MIN)return Promise.resolve(phoneAt);
 return new Promise((done,fail)=>{if(!navigator.geolocation)return fail({code:2});navigator.geolocation.getCurrentPosition(p=>done(phoneAt={lat:p.coords.latitude,lon:p.coords.longitude,at:Date.now()}),fail,{timeout:12000,maximumAge:120000})});
}
const noPlaceWords=e=>e?.code===1?'This phone does not share its place with the app. You can allow it in the settings of the phone, under Location Services. Everything works without it too: search for a town.':'The phone could not find where it is. Try again, or search for a town.';
// ---- 3. The towns of this person: the chosen one, those chosen before, and those of walks and trips that are not over ----
const allWalks=()=>window.lwWalkList?.()||[];
const walksIn=t=>allWalks().filter(w=>w.rank<4&&(sameTown(w.city,t.name)||!w.city&&w.point&&Number.isFinite(t.lat)&&metres(w.point,t)<30000));
function myTowns(){
 const list=[],add=t=>{if(!townBare(t?.name))return;const old=list.find(x=>sameTown(x.name,t.name));if(!old)list.push({...t});else if(!Number.isFinite(old.lat)&&Number.isFinite(t.lat))Object.assign(old,{lat:t.lat,lon:t.lon})};
 add(destination());keptTowns().forEach(add);allWalks().filter(w=>w.rank<4&&w.city).forEach(w=>add({name:w.city}));return list;
}
async function withPoint(t){if(Number.isFinite(t.lat))return t;const found=(await findTowns(t.name))[0];if(!found)return t;const full={...t,lat:found.lat,lon:found.lon};if(destination()?.name===t.name)setAsk({town:{name:t.name,lat:found.lat,lon:found.lon}});return full}
const HERE=25000; // a town and the way in from its airport; the person confirms it anyway
async function nearestTown(at){const list=[];for(const t of myTowns().slice(0,5))try{const x=await withPoint(t);if(Number.isFinite(x.lat))list.push({...x,away:metres(at,x)})}catch(e){}return list.sort((a,b)=>a.away-b.away)}
// ---- 4. The first screen ----
const WAY_SIGNS={plan:'<path d="M3 6.5l6-2.500 6 2.500 6-2.500v13.500l-6 2.500-6-2.500-6 2.500zM9 4v13.500M15 6.500V20"/>',arrived:'<path d="M12 21s-7-6.200-7-11.500a7 7 0 0 1 14 0C19 14.800 12 21 12 21z"/><path d="M9 9.700l2.200 2.200L15.200 8"/>',around:'<circle cx="12" cy="12" r="8.500"/><path d="M15.600 8.400l-2.100 5.100-5.100 2.100 2.100-5.100z"/>'};
function townRow(title,about,click,cls='town-row'){const b=sheetRow(title,about,click);b.classList.add(cls);if(!about)b.querySelector('small').remove();return b}
let arrivedHint=null,arrivedNo=false;
const screenOn=name=>document.getElementById('screen-'+name).classList.contains('active');
function showHome(){
 const root=document.getElementById('screen-home'),t=destination(),walks=allWalks(),next=walks.filter(w=>w.rank<4).slice(0,2),parts=[],top=planParts('div','home-top');
 top.append(planParts('h2','',lwCounting.words('app-title','Let’s plan your day.')),planParts('p','',lwCounting.words('app-lead','Choose where you’re going, or see what’s near you.')));parts.push(top);
 if(arrivedHint&&!arrivedNo&&!hasArrived(arrivedHint)){
  const card=planParts('div','home-arrived'),yes=planParts('button','','Yes, I’ve arrived'),no=planParts('button','link','Not yet');card.id='homeArrived';card.append(planParts('b','','Are you in '+townBare(arrivedHint.name)+'?'),planParts('p','','This phone seems to be there.'),yes,no);yes.onclick=()=>welcome(arrivedHint);no.onclick=()=>{arrivedNo=true;showHome()};parts.push(card);
 }
 if(next.length){
  const box=planParts('section','home-part'),all=planParts('button','link','All my walks');box.id='homeWalks';box.append(planParts('h3','','Continue'),...next.map(w=>townRow(w.title,w.text,w.open,'home-walk')),all);all.id='homeAll';all.onclick=()=>window.lwShowScreen('library');parts.push(box);
 }
 if(t){const row=townRow(townBare(t.name),(hasArrived(t)?'You are here':'Your destination')+(t.name.includes(',')?' · '+t.name.split(',').slice(1).join(',').trim():''),()=>openTown(t));row.id='homeTown';const box=planParts('section','home-part');box.append(row);parts.push(box)}
 const ways=planParts('div','home-ways');[['goPlan','plan','I’m planning a trip','Find places in a city and make a walk',()=>showTownView({what:'find'})],['goArrived','arrived','I’ve arrived',t&&walksIn(t).length?'Open your walk or see what’s near':'See what you can do today',()=>void iArrived()],['goAround','around','Explore around me','A map of places near you',()=>void around()]].forEach(([id,sign,title,about,click])=>{
  const b=planParts('button','home-way'),words=planParts('span');b.id=id;b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">'+WAY_SIGNS[sign]+'</svg>';words.append(planParts('strong','',title),planParts('small','',about));b.append(words,planParts('i','','›'));b.onclick=click;ways.append(b)});parts.push(ways);
 if(LW_CONFIG.guests&&!window.lwSignedIn?.()&&!next.length){const b=planParts('button','link','I have an account');b.id='homeSignIn';b.onclick=()=>void window.lwSignIn();parts.push(b)}
 top.classList.toggle('home-small',!!(next.length||t));if(siteLink('')){const a=planParts('a','town-site','What is Any Walks?');a.id='homeSite';a.href=siteLink('');parts.push(a)}root.replaceChildren(...parts);skyHead();
}
// Over the sky the sign and the menu need no glass under them; over the page below it they do.
function skyHead(){const sky=screenOn('home')&&document.querySelector('.home-top');document.body.classList.toggle('on-sky',!!sky&&sky.getBoundingClientRect().bottom>70)}
addEventListener('scroll',skyHead,{passive:true});
window.lwHomeChanged=()=>{if(screenOn('home'))showHome();else if(screenOn('town')&&['arrive','welcome'].includes(townView?.what))drawTownView()};
// Only when the phone was allowed to tell before: no question comes up by itself, and nothing is changed without a yes.
async function hintArrival(){
 if(arrivedHint||arrivedNo||!myTowns().length||await mayLocate()!=='granted')return;
 try{const near=(await nearestTown(await locate()))[0];if(near?.away<HERE&&!hasArrived(near)){arrivedHint=near;window.lwHomeChanged()}}catch(e){}
}
// ---- 5. The screen behind the three ways ----
let townView=null,townRun=0,townPlaces=null;
function showTownView(view){townView=view;window.lwShowScreen('town')}
function drawTown(){if(!townView)townView=destination()?{what:'town'}:{what:'find'};if(townView.what==='town'&&!destination())townView={what:'find'};drawTownView()}
function drawTownView(){const root=document.getElementById('townBody'),view=townView,run=++townRun;root.replaceChildren(...TOWN_VIEWS[view.what](view,run).filter(Boolean));root.dataset.view=view.what;countSteps()}
const nowOn=run=>run===townRun&&screenOn('town'),sayLine=(id,text='')=>{const e=planParts('p','note',text);e.id=id;e.setAttribute('role','status');return e},actButton=(id,text,click,cls='')=>{const b=planParts('button',cls,text);b.id=id;b.onclick=click;return b};
function openTown(t){if(destination()?.name!==t.name)chooseTown(t);showTownView({what:'town'})}
// The search. pick gets the town.
function townSearch(pick,label='City or town',text=''){
 const form=planParts('form','town-search'),name=planParts('label','',label),field=planParts('input'),go=planParts('button','','Search'),found=planParts('div','sheet-list'),told=sayLine('townSaid');form.id='townSearch';field.id='townQuery';name.htmlFor='townQuery';field.type='search';field.placeholder='e.g. Prague';field.autocomplete='off';field.maxLength=80;field.enterKeyHint='search';go.type='submit';found.id='townFound';
 const row=planParts('div','town-field');row.append(field,go);form.append(name,row,told,found);let turn=0;
 form.onsubmit=async e=>{
  e.preventDefault();const text=field.value.replace(/\s+/g,' ').trim(),mine=++turn;found.replaceChildren();if(text.length<2){told.textContent='Type the name of a city or town.';field.focus();return}told.textContent='Looking on the map…';go.disabled=true;
  try{const list=await findTowns(text);if(mine!==turn)return;told.textContent=list.length?'':'“'+text+'” was not found. Check the spelling, or try a bigger town nearby.';found.replaceChildren(...list.map(t=>townRow(townBare(t.name),t.about,()=>pick(t))))}
  catch(err){if(mine===turn)told.textContent=navigator.onLine===false?'You need a connection to search.':'The map isn’t answering. Try again in a minute.'}finally{if(mine===turn)go.disabled=false}
 };if(text){field.value=text;setTimeout(()=>{if(form.isConnected)form.requestSubmit()},0)}return form;
}
function townsBox(title,list,click){if(!list.length)return null;const box=planParts('section','sheet-part');box.id='townMine';box.append(planParts('h3','',title),...list.map(t=>{const w=walksIn(t);return townRow(townBare(t.name),w.length?w[0].title+(w.length>1?' and '+countText(w.length-1,'more walk'):''):t.name.split(',').slice(1).join(',').trim(),()=>click(t))}));return box}
// ---- 6. The town: everything there is for it, on the pages that are there already ----
function openAsk(){askFrom=screenNow();startOwn=false;window.lwShowScreen(stops.length?'create':'route')}
const openHere=t=>stops.length>0&&(sameTown(savedMeta().city,t.name)||Number.isFinite(t.lat)&&stops.some(s=>metres(s,t)<30000));
function townPage(view,run){
 const t=destination(),bare=townBare(t.name),head=planParts('div','town-head'),words=planParts('div'),walks=walksIn(t),more=planParts('section','sheet-part');
 words.append(planParts('h2','',bare),planParts('small','',[t.name.split(',').slice(1).join(',').trim(),hasArrived(t)?'you are here':''].filter(Boolean).join(' · ')));head.append(words,actButton('townChange','Change',()=>showTownView({what:'find'}),'secondary'));
 const box=walks.length?planParts('section','sheet-part'):null;if(box){box.id='townWalks';box.append(planParts('h3','',walks.length===1?'Your walk here':'Your walks here'),...walks.slice(0,3).map(w=>townRow(w.title,w.text,w.open)))}
 more.append(planParts('h3','','More for '+bare));if(featureOn('guide_discovery')){const g=townRow('Guides and tours','Looking…',()=>{});g.id='townGuides';g.setAttribute('aria-busy','true');more.append(g);void townGuides(t,run,g)}
 const tickets=townRow(anyAI()?'Tickets and savings':'Tickets',anyAI()?'Prices, passes and your own tickets':'Your own tickets, kept with their places',()=>{
  if(openHere(t)){openTickets();return}const saved=walksIn(t)[0],box=document.getElementById('townTicketsBox');
  box.replaceChildren(sayLine('townTicketsSaid',(anyAI()?'Prices and passes are worked out for the places of a walk. ':'Your own tickets are kept with the places of a walk. ')+(saved?'Open your walk in '+bare+' first.':'There is no walk in '+bare+' yet.')),actButton('townTicketsWalk',saved?'Open “'+saved.title+'”':'Make a walk in '+bare,()=>saved?saved.open():openAsk(),'secondary'));
 }),ticketsBox=planParts('div');tickets.id='townTickets';ticketsBox.id='townTicketsBox';more.append(tickets,ticketsBox);
 const page=siteLink('destinations/'+(townLink(t)?.[0]||'')+'/'),about=page&&townLink(t)?planParts('a','town-site','Read about '+bare):null;if(about){about.id='townSite';about.href=page}
 return [head,box,actButton('townWalk',walks.length?'Make another walk':'Make a walk in '+bare,openAsk,walks.length?'secondary':''),readyRows(t,run),placesPart(run,()=>withPoint(t),false,bare),more,about];
}
async function townGuides(t,run,row){
 const where=t.name,[tours,area]=await Promise.all([window.lwTours?.(where,null),window.lwGuideArea?.(where,guideLang(),null)]).catch(()=>[null,null]);if(!nowOn(run))return;row.removeAttribute('aria-busy');
 const all={guides:[],works:[],recommendations:[],...area,tours:(tours||[]).filter(x=>!['series','list'].includes(x.kind))},small=row.querySelector('small'),bare=townBare(where),n=[all.guides.length&&countText(all.guides.length,'guide'),all.tours.length&&countText(all.tours.length,'tour'),all.recommendations.length&&countText(all.recommendations.length,'place they recommend','places they recommend')].filter(Boolean);
 if(!n.length){small.textContent=area===null&&tours===null?'They could not be loaded now.':'No guides in '+bare+' yet.';row.disabled=true;row.querySelector('i').remove();return}
 small.textContent=n.join(' · ');row.onclick=()=>void openPage({what:'area',title:'Guides in '+bare,area:all},true);guidePlaces(all.recommendations,run);
 const places=all.recommendations.map(r=>r.place).filter((p,i,l)=>l.findIndex(x=>x.name===p.name)===i).slice(0,40),stories=places.length?((await window.lwStories?.(places.map(p=>({name:p.name,lat:p.lat,lon:p.lon,...(p.osm?{osm:p.osm}:{})}))))||[]).filter((s,i,l)=>(s.kind!=='audio'||featureOn('audio'))&&l.findIndex(x=>x.id===s.id)===i):[];
 if(!stories.length||!nowOn(run))return;const b=townRow('Stories',countText(stories.length,'story','stories')+' about places here',()=>void openPage({what:'stories',title:'Stories in '+bare,list:stories,places},true));b.id='townStories';row.after(b);
}
// ---- 7. The map with places, for a town and for what is around us ----
let townMap=null,townPins=null;
function guidePlaces(list,run){if(!nowOn(run)||!list.length||!townPlaces)return;townPlaces.guides=list;townPlaces.kinds()}
function placesPart(run,point,near,where){
 const part=planParts('section','sheet-part'),chips=planParts('div','ask-chips'),box=document.getElementById('townMap')||planParts('div'),told=sayLine('placeSaidNear','Looking for places…'),rows=planParts('div','sheet-list'),extra=planParts('div');let kind='sights',turn=0;
 chips.id='townKinds';chips.setAttribute('role','group');chips.setAttribute('aria-label','What to show');box.id='townMap';box.hidden=true;rows.id='placeRows';part.append(planParts('h3','',near?'Near you':'Places in '+where),chips,box,told,rows,extra);
 const all=()=>[...NEAR_KINDS.map(k=>[k[0],k[1]]),...(townPlaces.guides.length?[['guides','By guides']]:[])];
 const load=async()=>{
  const mine=++turn;told.textContent='Looking for places…';rows.replaceChildren();extra.replaceChildren();let list=[],trouble=false,center=null;
  try{center=await point();if(!Number.isFinite(center?.lat))throw Error('no point');list=kind==='guides'?townPlaces.guides.map(r=>({...r.place,visit:r.visit,rec:r,away:metres(center,r.place)})).sort((a,b)=>near?a.away-b.away:0):await placesOf(center,kind,near)}catch(e){trouble=true}
  if(mine!==turn||!nowOn(run))return;list=list.slice(0,24);box.hidden=!list.length;
  if(!list.length){
   told.textContent=trouble?navigator.onLine===false?'You need a connection for the map.':'The map isn’t answering.':'Nothing found '+(near?'near you':'here')+'. Try another kind, or another town.';
   extra.replaceChildren(...[trouble&&actButton('nearAgain','Try again',()=>void load(),'secondary'),actButton('nearSearch','Search for a town',()=>showTownView({what:'find'}),'secondary')].filter(Boolean));return;
  }
  told.textContent='Tap a place to read more and add it to a walk.';const open=p=>void openPage({what:'place',place:{...p,city:p.rec?.city||townPlaces.town||''},rec:p.rec,title:p.name},true);
  rows.replaceChildren(...list.map((p,i)=>{const k=kindRow(MAP_KINDS[p.type]||p.kind||guessKind(p)),b=townRow(p.name,[p.rec?'“'+p.rec.title+'” · '+p.rec.by:k&&k[0]!=='sight'?k[2]:'Sight',near&&farText(p.away)].filter(Boolean).join(' · '),()=>open(p),'place-row');b.prepend(planParts('span','place-n',String(i+1)));return b}));
  drawPlaces(box,list,near?phoneAt:null,open);
 };
 townPlaces={guides:[],town:near?'':destination()?.name||'',kinds(){chips.replaceChildren(...all().map(([k,text])=>{const b=planParts('button','',text);b.setAttribute('aria-pressed',String(k===kind));b.onclick=()=>{kind=k;townPlaces.kinds();void load()};return b}))}};townPlaces.kinds();void load();return part;
}
function drawPlaces(box,list,me,open){
 if(!townMap){townMap=L.map(box,{scrollWheelZoom:false});void drawMap(townMap);townPins=L.layerGroup().addTo(townMap)}
 townMap.invalidateSize();townPins.clearLayers();const pin=(p,html,cls)=>L.marker([p.lat,p.lon],{icon:L.divIcon({className:cls,html,iconSize:[30,30]}),title:p.name||'You are here',alt:p.name||'You are here'});
 list.forEach((p,i)=>pin(p,String(i+1),'shared-pin place-pin').on('click',()=>open(p)).addTo(townPins));if(me)pin(me,'','me-pin').addTo(townPins);
 townMap.fitBounds(L.latLngBounds([...list.slice(0,10),...(me?[me]:[])].map(p=>[p.lat,p.lon])).pad(.12),{maxZoom:16,animate:false});
}
// ---- 8. Around us ----
async function around(){const may=await mayLocate();if(may==='granted'||phoneAt)return aroundNow();showTownView({what:'near',why:true,refused:may==='denied'?{code:1}:null})}
async function aroundNow(){showTownView({what:'near',wait:true});const run=townRun;try{await locate();if(nowOn(run))showTownView({what:'near'})}catch(e){if(nowOn(run))showTownView({what:'near',why:true,refused:e})}}
function nearPage(view,run){
 if(view.wait)return [planParts('h2','','Around you'),sayLine('nearSaid','Looking for you…')];
 if(view.why)return [planParts('h2','','Around you'),view.refused?sayLine('nearSaid',noPlaceWords(view.refused)):planParts('p','town-why','To show places near you, we need to know where you are. Your phone will ask first. We don’t save your place, and other services get it only roughly.'),
  view.refused?.code===1?null:actButton('nearAsk',view.refused?'Try again':'Use my location',()=>void aroundNow()),townSearch(openTown,view.refused?'Search for a town':'Or search for a town')];
 const at=phoneAt,head=planParts('div','town-head'),words=planParts('div'),small=planParts('small'),foot=planParts('section','sheet-part');words.append(planParts('h2','','Around you'),small);head.append(words);
 const part=placesPart(run,async()=>at,true,'');void (async()=>{
  const spot=roughly(at),area=featureOn('guide_discovery')?await window.lwGuideArea?.('',guideLang(),spot):null;if(area?.recommendations?.length)guidePlaces(area.recommendations,run);
  const town=await townOf(spot);
  if(!town||!nowOn(run))return;small.textContent=town.name;townPlaces.town=town.name;const row=townRow('Everything for '+townBare(town.name),'Guides, tickets and walks. '+townBare(town.name)+' becomes your destination.',()=>openTown(town));row.id='nearTown';foot.prepend(row);
 })();
 foot.append(actButton('nearWalk','Make a walk from here',()=>{setAsk({near:{lat:at.lat.toFixed(3),lon:at.lon.toFixed(3),at:Date.now()}});openAsk()},'secondary'));return [head,part,foot];
}
// ---- 9. "I've arrived": which town, the yes of the person, and then the trip ----
async function iArrived(){const t=destination();if(t&&hasArrived(t))return welcome(t);showTownView({what:'arrive'});if(await mayLocate()==='granted'&&screenOn('town'))void arriveHere()}
async function arriveHere(){
 const run=townRun,told=document.getElementById('arriveSaid');if(told)told.textContent='Looking for you…';
 try{
  const at=await locate(),near=await nearestTown(at);if(!nowOn(run))return;let guess=near[0]?.away<HERE?near[0]:null;
  if(!guess){const spot=roughly(at),town=await townOf(spot);if(town)guess={...town,...spot,fresh:true}}
  if(nowOn(run))showTownView({what:'arrive',guess,near});
 }catch(e){if(nowOn(run))showTownView({what:'arrive',refused:e})}
}
function arrivePage(view){
 const towns=myTowns(),one=towns.length===1?towns[0]:null,known=view.guess&&!view.guess.fresh?view.guess:null,parts=[],yes=t=>actButton('arriveYes','Yes, I’m in '+townBare(t.name),()=>welcome(t)),far=view.near?.find(t=>one&&sameTown(t.name,one.name));
 if(known)parts.push(planParts('h2','','Are you in '+townBare(known.name)+'?'),planParts('p','town-why','This phone seems to be there.'),yes(known));
 else if(one)parts.push(planParts('h2','','Are you in '+townBare(one.name)+'?'),far&&planParts('p','town-why','This phone seems to be about '+Math.round(far.away/1000)+' km from '+townBare(one.name)+'.'),yes(one));
 else parts.push(planParts('h2','',towns.length?'Which place are you in?':'Where are you now?'));
 if(view.guess?.fresh)parts.push(actButton('arriveGuess','I’m in '+townBare(view.guess.name),()=>welcome(view.guess),'secondary'));
 if(view.near&&!known)parts.push(actButton('arriveAround','See what is around me',()=>void aroundNow(),'secondary'));
 const others=known?towns.filter(t=>!sameTown(t.name,known.name)):one?[]:towns;parts.push(townsBox(known?'Or another place of yours':'Your places',others,t=>welcome(t)));
 const told=sayLine('arriveSaid',view.refused?noPlaceWords(view.refused):'');if(!view.near)parts.push(told,...(view.refused?.code===1?[]:[actButton('arriveHere',view.refused?'Try again':'Check with my location',()=>void arriveHere(),'secondary'),planParts('p','note','Your phone will ask first. We don’t save your place.')]));
 parts.push(townSearch(t=>welcome(t),towns.length?'Somewhere else? Search for a town':'Search for a town'));return parts;
}
function welcome(t){chooseTown(t,true);arrivedHint=null;showTownView({what:'welcome'})}
function welcomePage(){
 const t=destination();if(!t)return arrivePage({});const bare=townBare(t.name),walks=walksIn(t),today=walks.filter(w=>w.rank<2),list=today.length?today:walks,parts=[planParts('h2','','Welcome to '+bare+'!')];
 if(list.length){const box=planParts('section','sheet-part');box.append(planParts('h3','',today.length?'For today':'Your trip'),...list.slice(0,3).map((w,i)=>{const row=townRow(w.title,w.text,w.open);if(!i)row.id='welcomeWalk';return row}));parts.push(box)}
 const near=townRow('What is around me','A map of places near you',()=>void around()),all=townRow('Everything for '+bare,'Places, guides, tickets and savings',()=>showTownView({what:'town'}));near.id='welcomeNear';all.id='welcomeTown';const box=planParts('section','sheet-part');box.append(near,all);parts.push(box);
 parts.push(actButton('welcomeMake',today.length?'Make another walk for today':'Make a walk for today',()=>{setAsk({when:'today',start:''});openAsk()},list.length?'secondary':''));return parts;
}
const TOWN_VIEWS={
 find:view=>[planParts('h2','','Where are you going?'),townSearch(openTown,undefined,view.text),townsBox('Your places',myTowns(),openTown)],
 town:townPage,ready:readyPage,near:nearPage,arrive:arrivePage,welcome:welcomePage
};
// Whether the app opens with the first screen: nothing is open, and nothing was left half done in the form.
const startsHome=()=>!stops.length&&canPlan()&&!ideaPick().length&&!walkOptions().length&&!(manualAI()&&Date.now()-Number(localStorage.getItem('lw-plan-asked')||0)<3*HOUR);
// Signing in with Google leaves the page. The screen, and what the town screen showed, are there again afterwards; a town, a form and a walk are kept anyway.
function keepWayBack(){localStorage.setItem('lw-sign-back',JSON.stringify({at:Date.now(),screen:screenNow(),view:townView&&!['near','arrive'].includes(townView.what)?{what:townView.what}:null}))}
function goWayBack(){
 let b=null;try{b=JSON.parse(localStorage.getItem('lw-sign-back'))}catch(e){}localStorage.removeItem('lw-sign-back');
 if(b?.page==='admin'&&Date.now()-b.at<30*MIN){location.replace('admin.html');return} // they were on their way there, admin.html
 if(!b||!(Date.now()-b.at<30*MIN)||location.hash||document.body.classList.contains('simple')||!document.getElementById('screen-'+b.screen)||b.screen===screenNow())return;
 if(b.screen==='town')townView=b.view;window.lwShowScreen(b.screen);
}
// The sign-in and the screens get ready in any order; the later one of the two opens it.
let troubleSaid=false;
function openHome(){
 if(!lwAppActivated||!window.lwShowScreen)return;if(fromSite())return;if(!screenOn('town')&&startsHome()){window.lwShowScreen('home');void hintArrival()}
 if(!lwSignTrouble||troubleSaid||!LW_CONFIG.guests)return;troubleSaid=true;goWayBack();if(!window.lwSignedIn?.())void askSignIn('Sign in','',lwSignTrouble);
}
