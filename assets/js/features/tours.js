// ---- Tours and stories of guides: choosing a tour in the form, what of it is in the plan, and reading a story at its place ----
// What takes how long is worked out by our server (supabase/functions/_shared/tour-time.ts). Here it is only shown. The words of a story are
// asked for by the place and kept beside the walk for a day without a connection, never inside a walk that is saved or shared. docs/GUIDE_CONTENT.md
const minutesOf60=s=>Math.max(1,Math.ceil(s/60)),PREMIUM='Premium. It cannot be opened yet.';
// ---- 1. The tours of the place in the form, and the way to its guides ----
let toursFor='',toursList=[],toursArea=null,toursTimer=0;const tourPick=()=>readStore('lw-tour-pick');
function toursSoon(){
 clearTimeout(toursTimer);const a=walkAsk(),near=!a.where.trim()&&a.near?{lat:Number(a.near.lat),lon:Number(a.near.lon)}:null,key=near?near.lat.toFixed(2)+','+near.lon.toFixed(2):a.where.trim().toLowerCase();if(key===toursFor)return;
 toursTimer=setTimeout(async()=>{
  toursFor=key;const [list,area]=key.length<2?[[],null]:await Promise.all([window.lwTours?.(near?'':a.where.trim(),near),window.lwGuideArea?.(near?'':a.where.trim(),guideLang(),near)]);if(toursFor!==key)return;toursArea=area?.guides?.length||area?.works?.length||area?.recommendations?.length?{...area,where:near?'':a.where.trim()}:null;
  if(list===null||list===undefined){toursFor='';toursList=[]}else toursList=list; // no answer: asked again at the next touch
  if(list&&tourPick()&&!list.some(t=>t.id===tourPick().id&&!t.locked))localStorage.removeItem('lw-tour-pick');showTours();
 },500);
}
const countText=(n,one,many)=>n+' '+(n===1?one:many||one+'s');
const tourWords=t=>[...['series','list'].includes(t.kind)?[countText(t.items,'part')]:[countText(t.places,'place'),'about '+stayText(Math.max(5,Math.round((t.visitMinutes+t.contentSeconds/60)/5)*5))+', plus walking'],...(t.lang===guideLang()?[]:[langName(t.lang)])].join(' · ');
function showTours(){
 const box=document.getElementById('planTours');if(!box)return;box.hidden=manualAI()||!!ideaPick().length||!toursList.length&&!toursArea;if(box.hidden){box.replaceChildren();return}
 const on=tourPick()?.id,typing=box.contains(document.activeElement)?document.activeElement.id:'',a=toursArea,town=a?.where?cityOf(a.where)?.name||a.where.split(',')[0].slice(0,40):'';
 box.replaceChildren(...toursList.length?[planParts('b','','Tours by guides')]:[],...toursList.slice(0,8).map(t=>{const b=sheetRow(t.title,t.locked?PREMIUM:'By '+t.by+' · '+tourWords(t),()=>openTour(t),t.id===on?'✓':t.locked?'':'›');b.id='tour-'+t.id;b.setAttribute('aria-pressed',String(t.id===on));return b}),
  ...a?[(b=>{b.id='guidesHere';return b})(sheetRow(town?'Guides in '+town:'Guides near you',[a.guides.length&&countText(a.guides.length,'guide'),a.works.length&&countText(a.works.length,'collection'),a.recommendations.length&&countText(a.recommendations.length,'place')+' they recommend'].filter(Boolean).join(' · '),()=>openPage({what:'area',area:a,title:town?'Guides in '+town:'Guides near you'},true)))]:[]);
 if(typing)document.getElementById(typing)?.focus({preventScroll:true});
}
// One tour, route, series or list, as a page of the sheet: features/discover.js.
const PATH_WORDS={route:'A suggested route: the places in a good order.',series:'A series: made to be read or heard in this order.',list:'A list: take what you like, in any order.'};
const openTour=t=>openPage({what:'tour',id:t.id,title:t.title,card:t},true);
async function tourPage(page){
 const t=page.card||{};if(t.locked)return {title:t.title,parts:[planParts('p','',t.about),byLine(t),planParts('p','note',PREMIUM)]};
 const tour=await window.lwTour?.(page.id);if(!tour)return null;const free=['series','list'].includes(tour.kind),card={...t,...tour,places:t.places??new Set(tour.parts.map(p=>p.place?.id).filter(Boolean)).size,items:tour.parts.length,visitMinutes:t.visitMinutes??0,contentSeconds:t.contentSeconds??0};
 const intro=[...(tour.about?[planParts('p','',tour.about)]:[]),...(PATH_WORDS[tour.kind]?[planParts('p','note',PATH_WORDS[tour.kind])]:[]),byLine({...tour,with:t.with||[...new Set(tour.parts.flatMap(p=>[p.content,p.tour,p.recommendation]).map(x=>x?.by).filter(n=>n&&n!==tour.by))].sort()},t.id?tourWords(card):'')];
 if(free)return {title:tour.title,parts:[...intro,...collectionParts(tour)]};
 const list=planParts('ol','tour-stops');let last=null,li=null;
 for(const p of tour.parts){
  if(!p.place){list.append(planParts('li','note','A place that is not open for you'));last=null;continue}
  if(p.place.id!==last){last=p.place.id;li=planParts('li');const need=tour.parts.some(x=>x.place?.id===last&&x.needed);li.append(planParts('strong','',p.place.name),planParts('small','',(need?'':'If there is time · ')+'visit '+stayText(p.visit)));list.append(li)}
  if(p.content){const c=p.content;li.append(planParts('small','tour-told',c.locked?'A story that is not open for you':(c.kind==='audio'?'Listen: ':'Read: ')+c.title+(c.by===tour.by?'':' by '+c.by)+', '+minutesOf60(c.seconds)+' min'+({way:' on the way there',apart:' on top of the visit'}[c.heard]||'')+(p.needed?'':' · if there is time')))}
 }
 const on=tourPick()?.id===tour.id,go=planParts('button',on?'secondary':'',on?'Plan without this tour':'Use this tour'),may=featureOn('ai_planner')&&!manualAI()&&canPlan()&&!document.body.classList.contains('simple');go.id='tourUse';
 go.onclick=()=>{if(on)localStorage.removeItem('lw-tour-pick');else{localStorage.setItem('lw-tour-pick',JSON.stringify({id:tour.id,title:tour.title}));if(!cityOf(walkAsk().where)&&!walkAsk().where.trim())setAsk({where:tour.city,near:null})}closeDrop();if(screenNow()!=='create')window.lwShowScreen('create');showPlanForm()};
 return {title:tour.title,parts:[...intro,list,planParts('p','note','The stops of the tour stay in this order. What says “if there is time” is left out when your day is too short, and the plan tells you why.'),...may?[go]:[]]};
}
// ---- 2. What the plan knows of them, kept with the answers of the form: route_plans on the server ----
let toldFresh=null;
const toldStart=()=>{toldFresh=new Map()},rememberTold=(stop,g)=>{if(g&&toldFresh)toldFresh.set(stop,g)};
// Taken once, right after a plan was made. Only numbers and titles, never the words of a story.
function takeTold(answer){
 const stopsOf=Object.fromEntries([...toldFresh||[]].filter(([s])=>stops.includes(s)).map(([s,g])=>[placeKey(s),{tour:g.tour===true,needed:g.needed===true,visit:g.visit,content:g.content,pieces:g.pieces.map(p=>({id:p.id,title:plain(p.title).slice(0,120),kind:p.kind,seconds:p.seconds,heard:p.heard}))}]));toldFresh=null;
 const left=(answer.left||[]).slice(0,40).map(x=>({name:plain(x.name).slice(0,120),what:x.what,why:plain(x.why).slice(0,160)})),warnings=(answer.warnings||[]).slice(0,12).map(w=>plain(w).slice(0,240));
 return Object.keys(stopsOf).length||left.length||warnings.length?{...(answer.tour?{tour:{id:answer.tour.id,title:plain(answer.tour.title),by:plain(answer.tour.by)}}:{}),stops:stopsOf,left,warnings}:null;
}
const guidePlan=()=>readStore('lw-plan')?.ask?.guide||null,toldAt=s=>s&&guidePlan()?.stops?.[placeKey(s)]||null;
const toldNeeded=s=>!!toldAt(s)?.needed;
// The minutes a stop needs at least, so that what is told there can be heard: the server does not go below it.
const toldLeast=s=>{const t=toldAt(s);return t?minutesUp(t.pieces.filter(p=>p.heard!=='way').reduce((n,p)=>n+p.seconds,0)):0},minutesUp=s=>Math.ceil(s/60);
function toldWords(s){
 const t=toldAt(s);if(!t)return '';const here=toldLeast(s),way=minutesUp(t.pieces.filter(p=>p.heard==='way').reduce((n,p)=>n+p.seconds,0)),own=Number(s.visitMinutes)||0;
 return (own?'Plan about '+stayText(own)+' here':'')+(own&&here?', with '+stayText(here)+' of stories':here?stayText(here)+' of stories':'')+'.'+(way?' '+stayText(way)+' of stories are for the way there.':'')+(t.tour?t.needed?' A main stop of the tour.':' This stop of the tour can be left out.':'');
}
// The card on the plan: which tour it is, what does not fit, and what was left out with the reason.
function tourParts(){
 const g=guidePlan();if(!g)return [];const parts=[],left=g.left||[],say=x=>(x.name||'A place')+': '+x.why+'.';
 if(g.tour)parts.push(planParts('div','tour-head','Tour: '+g.tour.title+', by '+g.tour.by+'.'));(g.warnings||[]).forEach(w=>parts.push(planParts('div','plan-over tour-warn',w)));
 if(left.length){const box=planParts('details','tour-left'),list=planParts('ul');box.id='tourLeft';box.open=left.length<4;box.append(planParts('summary','','Left out: '+left.length));left.forEach(x=>list.append(planParts('li','',say(x))));box.append(list);parts.push(box)}
 return parts;
}
// ---- 3. The words of a story at its place ----
let storiesWalk='',storiesAsked=0,storiesBusy=false;const storiesFound=new Map();
const storiesAt=s=>!!s&&storiesFound.get(placeKey(s))||[];
// The places of a walk, without homes and meals, as the server is asked about them.
function toldPlaces(list){const seen=new Set();return list.filter(s=>s?.name&&s.lat!=null&&s.lat!==''&&Number.isFinite(Number(s.lat))&&!baseKind(s)&&!isMeal(s)&&!seen.has(placeKey(s))&&seen.add(placeKey(s))).slice(0,60)}
const toldAsk=s=>{const osm=storedMap('lw-osm')[placeKey(s)];return {name:s.name,lat:Number(s.lat),lon:Number(s.lon),...(osm?{osm}:{})}};
async function askStories(list){
 const places=toldPlaces(list),walk=JSON.stringify(places.map(placeKey));
 if(!places.length||storiesBusy||walk===storiesWalk&&Date.now()-storiesAsked<HOUR)return;storiesBusy=true;
 try{
  const rows=await window.lwStories?.(places.map(toldAsk));storiesWalk=walk;storiesAsked=Date.now();
  const kept=readStore('lw-stories');if(!rows){storiesAsked-=HOUR-MIN;if(kept)putStories(kept.places||{});return}
  const found={};rows.forEach(r=>{const s=places[r.at];if(s&&(r.locked||r.kind==='story'))(found[placeKey(s)]||=[]).push(r)});try{localStorage.setItem('lw-stories',JSON.stringify({places:found}))}catch(e){}putStories(found);
 }finally{storiesBusy=false}
}
function putStories(found){
 const before=JSON.stringify([...storiesFound]);storiesFound.clear();Object.entries(found).forEach(([k,v])=>storiesFound.set(k,v));if(before===JSON.stringify([...storiesFound]))return;
 boxShown('storyBox',storyBox);
}
// A box of the open place is drawn anew, or the list with its buttons. What somebody types is not touched.
function boxShown(id,make){if(guideStop){const old=document.getElementById(id),now=make(guideStop);if(old)now?old.replaceWith(now):old.remove();else if(now){const root=document.getElementById('guideBody'),after=[...root.querySelectorAll('.audio-box')].at(-1);after?after.after(now):root.prepend(now)}}else if(!document.body.classList.contains('simple'))render()}
function storyBox(s){
 const told=(toldAt(s)?.pieces||[]).map(p=>p.id),all=storiesAt(s).filter(r=>r.lang===guideLang()||told.includes(r.id)||r.lang==='en');if(!all.length)return null;
 const box=planParts('section','audio-box story-box');box.id='storyBox';box.append(planParts('h3','','Stories'));
 // What the plan has time for comes first.
 [...all].sort((a,b)=>Number(told.includes(b.id))-Number(told.includes(a.id))).forEach(r=>{
  const note=[r.by,...(AUDIENCES[r.audience]&&r.audience!=='general'?[AUDIENCES[r.audience]]:[]),minutesOf60(r.seconds)+' min',...(r.lang===guideLang()?[]:[langName(r.lang)])].join(' · ');
  if(r.locked){const row=planParts('div','story-item');row.append(planParts('strong','',r.title),planParts('div','note',note+' · '+PREMIUM));box.append(row);return}
  const item=planParts('details','story-item'),head=planParts('summary'),words=planParts('span');words.append(planParts('strong','',r.title),planParts('small','note',note));head.append(words);item.append(head,...String(r.body||'').split(/\n{2,}/).map(t=>planParts('p','',t)));if(all.length===1)item.open=true;box.append(item);
 });
 return box;
}
