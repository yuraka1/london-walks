// ---- What kind of place it is: chosen by hand or named by the planner, otherwise guessed from the name ----
// In English the last word says what it is ("Church Street", "Bridge Theatre"), unless "of" or "at" follows. In Russian and Ukrainian the first one does.
function guessKind(s){
 if(baseKind(s))return '';if(isMeal(s))return 'food';const name=String(s.name||'');
 if(/[а-яёіїєґ]{3}/i.test(name)){let best=null;KINDS.forEach(k=>{const at=k[5]?name.search(k[5]):-1;if(at>=0&&(!best||at<best.at))best={at,key:k[0]}});if(best)return best.key}
 const head=name.split(/\s(?:of|at|in|by|on|near|and)\s|\s[–—-]\s|[,(]/i)[0]||name,look=text=>{let best=null;KINDS.forEach(k=>{if(!k[4])return;const all=[...text.matchAll(new RegExp(k[4].source,'gi'))].at(-1);if(all&&(!best||all.index+all[0].length>best.at))best={at:all.index+all[0].length,key:k[0]}});return best?.key||''};
 if(/tower of london/i.test(name))return 'castle';if(/\b(covent|hatton) garden\b/i.test(name))return 'outside';return look(head)||look(name);
}
// ---- Places everybody's walks have already found on the map. Only what the map says goes there: not who, not when, no hotels and homes ----
function storedMap(key){try{const map=JSON.parse(localStorage.getItem(key)||'{}');return map&&typeof map==='object'&&!Array.isArray(map)?map:{}}catch(e){return {}}}
const keepIn=(key,name,value)=>{localStorage.setItem(key,JSON.stringify(Object.fromEntries([...Object.entries(storedMap(key)).filter(([k])=>k!==name).slice(-399),[name,value]])));if(key==='lw-osm')guidesSoon()};
let guidesTimer=null;
const guidesSoon=()=>{clearTimeout(guidesTimer);guidesTimer=setTimeout(()=>void window.lwSharedGuides?.(),4000)}; // now the map knows the place, so there may be a guide for it
function storedList(key){try{const list=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(list)?list:[]}catch(e){return []}}
let shareTimer=null;
function sharePlace(found,stop){
 const type=found.group+'='+found.type,name=String(found.name||'').trim().slice(0,120);if(!found.osm||name.length<2||!KNOWN_TYPES.has(type)||stop&&baseKind(stop))return;
 if(stop)keepIn('lw-osm',placeKey(stop),found.osm);if(storedList('lw-shared').includes(found.osm))return;
 const wait=storedList('lw-to-share');if(!wait.some(p=>p.osm===found.osm))localStorage.setItem('lw-to-share',JSON.stringify([...wait,{osm:found.osm,name,lat:Number(found.lat),lon:Number(found.lon),type}].slice(-60)));
 clearTimeout(shareTimer);shareTimer=setTimeout(()=>void window.lwSendPlaces?.(),3000);
}
// Stops from before the list of known places are asked about once, slowly, while the walk is open.
let learning=false;
async function learnStops(){
 if(learning||!window.lwMayShare?.())return;learning=true;const city=savedMeta().city||'';
 try{for(const stop of stops.filter(s=>!baseKind(s)&&Number.isFinite(Number(s.lat))&&!storedList('lw-learned-2').includes(exactKey(s))).slice(0,25)){
  await exactPoint(stop,city,q=>photonNear(stop,q));localStorage.setItem('lw-learned-2',JSON.stringify([...storedList('lw-learned-2'),exactKey(stop)].slice(-400)));await new Promise(done=>setTimeout(done,1500));
 }}catch(e){/* the map does not answer now: next time */}finally{learning=false;window.lwUsualTimes?.()}
}
const learnSoon=()=>setTimeout(()=>void learnStops(),8000);
// ---- How long people usually stay. Counted only when this phone saw both the coming and the leaving ----
function usualOf(s){return Number(storedMap('lw-usual')[storedMap('lw-osm')[placeKey(s)]])||0}
function noteVisit(s){
 const came=Date.parse(s.actualArrivalAt||''),gone=Date.parse(s.actualDepartureAt||''),minutes=Math.round((gone-came)/MIN);if(baseKind(s)||!(minutes>=5&&minutes<=360))return;
 localStorage.setItem('lw-visits',JSON.stringify([...storedList('lw-visits').filter(v=>v.key!==placeKey(s)||v.came!==s.actualArrivalAt),{key:placeKey(s),came:s.actualArrivalAt,gone:s.actualDepartureAt,minutes}].slice(-30)));setTimeout(()=>void window.lwSendVisits?.(),150000);
}
// Two minutes are left for Undo. A mark that was taken off or changed is not counted.
function readyVisits(){
 const osm=storedMap('lw-osm'),keep=[],send=[];
 storedList('lw-visits').forEach(v=>{const age=Date.now()-Date.parse(v.gone),s=stops.find(s=>placeKey(s)===v.key);if(age<2*MIN){keep.push(v);return}if(s&&!(s.visited&&s.actualArrivalAt===v.came&&s.actualDepartureAt===v.gone)||age>7*86400000)return;(osm[v.key]?send:keep).push({...v,osm:osm[v.key]})});
 return {keep,send};
}
// A place looked for by hand counts when the map calls it the same.
function shareAsked(query,f){const p=f?.properties,found={name:p?.name,group:p?.osm_key,type:p?.osm_value,osm:osmId(p),lat:f?.geometry?.coordinates?.[1],lon:f?.geometry?.coordinates?.[0]};if(samePlace(found,query))sharePlace(found)}
// Up to 25 points along the walk that is left.
function walkPoints(){
 const ahead=activeStopsNow(),list=ahead.length?ahead:dayStops().length?dayStops():stops,path=ahead.length&&line?.getLatLngs?line.getLatLngs().map(p=>({lat:p.lat,lon:p.lng})):[],all=[...list,...path].filter(p=>Number.isFinite(Number(p.lat))&&Number.isFinite(Number(p.lon))).map(p=>({lat:Number(p.lat),lon:Number(p.lon)}));
 return all.length<=25?all:Array.from({length:25},(_,i)=>all[Math.round(i*(all.length-1)/24)]);
}
const notInRoute=p=>!stops.some(s=>metres(s,p)<25||metres(s,p)<400&&samePlaceName(s.name,p.name));
// Known places as a list with one button each. Says how many there are; nothing is drawn when there are none.
async function showKnown(box,title,radius){
 const run=box.run=(box.run||0)+1,points=walkPoints();let all=[];box.replaceChildren();
 if(points.length&&window.lwKnownPlaces)try{all=await window.lwKnownPlaces(points,radius)||[]}catch(e){}
 if(box.run!==run)return null;let open=false;
 const draw=()=>{
  const list=all.filter(p=>p?.name&&Number.isFinite(p.lat)&&Number.isFinite(p.lon)&&notInRoute(p));box.replaceChildren();if(!list.length)return 0;
  const head=document.createElement('b');head.textContent=title;box.append(head);
  list.slice(0,open?60:4).forEach(p=>{
   const row=document.createElement('div'),text=document.createElement('div'),name=document.createElement('div'),about=document.createElement('small'),add=document.createElement('button'),kind=kindRow(MAP_KINDS[p.type]||guessKind(p)),by=stops.filter(inDay).reduce((a,s)=>!a||metres(s,p)<metres(a,p)?s:a,null);
   row.className='extra-place';name.className='name';name.textContent=p.name;about.textContent=[kind&&kind[0]!=='sight'?kind[1]+' '+kind[2]:'📍 Sight',by?(d=>d<1000?Math.max(50,Math.round(d/50)*50)+' m':(d/1000).toFixed(1)+' km')(metres(by,p))+' from '+by.name:'',p.stay?'about '+stayText(p.stay):''].filter(Boolean).join(' · ');text.append(name,about);
   add.type='button';add.className='secondary';add.textContent='Add';add.setAttribute('aria-label','Add '+p.name);
   add.onclick=()=>{const [group,type]=p.type.split('='),stop={name:p.name,address:p.name,lat:p.lat,lon:p.lon,...(p.stay?{visitMinutes:p.stay}:{}),...(hasDays()&&!dayView&&by?.day?{day:by.day}:{})};rememberType(stop,group,type);rememberExact(stop);keepIn('lw-osm',placeKey(stop),p.osm);const old=box.id==='addKnown'&&replacing();if(old)putInstead(old,stop);else addExtra(stop);box.added?.();draw()};
   row.append(text,add);box.append(row);
  });
  if(!open&&list.length>4){const more=document.createElement('button');more.type='button';more.className='link';more.textContent='Show all '+list.length;more.onclick=()=>{open=true;draw()};box.append(more)}
  return list.length;
 };
 return draw();
}
function mapTypes(){try{return JSON.parse(localStorage.getItem('lw-types')||'{}')||{}}catch(e){return {}}}
function rememberType(s,group,type){if(group&&type)localStorage.setItem('lw-types',JSON.stringify(Object.fromEntries([...Object.entries(mapTypes()).filter(([k])=>k!==placeKey(s)).slice(-399),[placeKey(s),group+'='+type]])))}
function kindOf(s){return kindRow(s.kind)?s.kind:MAP_KINDS[mapTypes()[placeKey(s)]]||guessKind(s)}
function isView(s){const type=mapTypes()[placeKey(s)];return !baseKind(s)&&!isMeal(s)&&(VIEW_TYPES.includes(type)||!type&&VIEW_NAME.test(s.name||''))}
function kindText(s){const k=baseKind(s)?null:kindRow(kindOf(s));return k&&k[0]!=='sight'?k[1]+' '+k[2]:''}
// What the person or the imported plan says comes first, then a guess from the name.
function isOutdoors(s){
 const known=knownPlaces()[placeKey(s)];if(known)return known==='out';if(kindRow(s.kind)&&kindRow(s.kind)[3]!==null)return !kindRow(s.kind)[3];
 if(INDOORS.test(s.name||''))return false;return OUTDOORS.test(s.name||'')||kindRow(kindOf(s))?.[3]===false;
}
