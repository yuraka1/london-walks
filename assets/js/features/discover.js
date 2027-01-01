// ---- Finding guides: a profile, a town, a series, a story, a place somebody recommends, and what such a place does to the day ----
// All of it is one sheet with a way back. The server decides what this person may see; nothing here is guessed, and nothing about who looks at what
// is kept or sent. A guide's words are shown as they are, and what AI or the practice mode has put in is never called a recommendation. docs/GUIDE_DISCOVERY.md
let sheetPages=[],pageRun=0;
const BACK_SIGN='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
function openPage(page,fresh=false){if(fresh)sheetPages=[];else if(sheetPages.length)sheetPages.at(-1).top=document.querySelector('#tourSheet .drop-box').scrollTop;sheetPages.push(page);return drawPage()}
function pageBack(){sheetPages.pop();return drawPage()}
async function drawPage(){
 const page=sheetPages.at(-1),run=++pageRun,sheet=document.getElementById('tourSheet'),box=sheet.querySelector('.drop-box'),body=document.getElementById('tourCard'),name=document.getElementById('tourName'),was=openedDrop()===sheet;
 box.querySelector('.back-icon')?.remove();box.classList.toggle('has-back-page',sheetPages.length>1);if(sheetPages.length>1){const back=planParts('button','back-icon');back.setAttribute('aria-label','Back');back.innerHTML=BACK_SIGN;back.onclick=()=>void pageBack();box.querySelector('.sheet-x').before(back)}
 name.textContent=page.title||'One moment';body.replaceChildren(planParts('p','note','Loading…'));if(!was)openDrop('tourSheet');
 const made=await PAGES[page.what](page).catch(()=>null);if(run!==pageRun)return;
 if(!made){body.replaceChildren(planParts('p','note',navigator.onLine===false?'You need a connection for this.':'This is not open for you.'));return}
 name.textContent=page.title=made.title;body.replaceChildren(...made.parts.filter(Boolean));if(was)box.focus({preventScroll:true});box.scrollTop=page.top||0;
}
const redrawPage=()=>{if(openedDrop()?.id==='tourSheet'&&sheetPages.length){sheetPages.at(-1).top=document.querySelector('#tourSheet .drop-box').scrollTop;return drawPage()}};
// ---- The parts pages are made of ----
function sheetRow(title,about,click,sign='›'){const b=planParts('button','tour-row'),words=planParts('span');words.append(planParts('strong','',title),planParts('small','',about));b.append(words,planParts('i','',sign));b.onclick=()=>void click();return b}
// Whose work it is. The name leads to the profile when there is one.
function byLine(x,rest=''){
 const p=planParts('div','note by-line');if(!x.by){p.append(rest);return p}if(x.byId){const b=planParts('button','link',x.by);b.onclick=()=>void openPage({what:'guide',id:x.byId,title:x.by});p.append('By ',b)}else p.append('By '+x.by);
 const more=[...(x.with?.length?['with '+names2(x.with)]:[]),...(rest?[rest]:[])];if(more.length)p.append(planParts('span','',more.join(' · ')));return p;
}
const partOf=(title,...rows)=>{if(!rows.length)return null;const s=planParts('section','sheet-part');s.append(planParts('h3','',title),...rows);return s};
const CARD_WORDS={tour:'Tour',route:'Suggested route',series:'Series',list:'List'};
// Of a premium tour or story only the title and the time are known here. Of an exclusive one nothing is, not even that it is there.
const aboutTime=t=>'about '+stayText(Math.max(5,Math.round((t.visitMinutes+t.contentSeconds/60)/5)*5));
const cardRow=t=>sheetRow(t.title,(t.locked?[CARD_WORDS[t.kind]||'Tour',aboutTime(t),PREMIUM]:[CARD_WORDS[t.kind]||'Tour','by '+t.by+(t.with?.length?' with '+names2(t.with):''),tourWords(t)]).join(' · '),()=>openPage({what:'tour',id:t.id,title:t.title,card:t}),t.locked?'':'›');
const recRow=(r,where='')=>sheetRow(r.place.name,['“'+r.title+'”',r.by,where].filter(Boolean).join(' · '),()=>openPage({what:'place',place:{...r.place,visit:r.visit,city:r.city},rec:r,title:r.place.name}));
const audienceWords=c=>AUDIENCES[c.audience]||'';
const storyFacts=c=>[c.kind==='audio'?'To hear':'To read',minutesOf60(c.seconds)+' min',audienceWords(c),...(c.lang===guideLang()?[]:[langName(c.lang)])].filter(Boolean).join(' · ');
function storyRow(c,{sign='›',more='',page={}}={}){
 const text=[storyFacts(c),more].filter(Boolean).join(' · ');
 return c.locked?sheetRow(c.title,minutesOf60(c.seconds)+' min · '+PREMIUM,()=>openPage({what:'closed',title:c.title,story:c}),''):sheetRow(c.title,text,()=>openPage({what:'story',id:c.id,title:c.title,...page}),sign);
}
// ---- 1. A guide ----
const guideFace=name=>{const e=planParts('span','guide-face',name.split(/\s+/).filter(Boolean).slice(0,2).map(w=>[...w][0].toUpperCase()).join(''));e.setAttribute('aria-hidden','true');return e};
async function guidePage(page){
 const g=await window.lwGuideProfile?.(page.id);if(!g)return null;const head=planParts('div','guide-head'),words=planParts('div'),open=g.works.filter(w=>!w.locked);
 const counts=[open.length&&countText(open.length,'tour or collection','tours and collections'),g.stories.filter(s=>!s.locked).length&&countText(g.stories.filter(s=>!s.locked).length,'story','stories'),g.recommendations.length&&countText(g.recommendations.length,'recommended place')].filter(Boolean).join(' · ');
 words.append(planParts('strong','','Guide'+(g.regions.length?' in '+names2(g.regions):'')),planParts('small','',counts||'Nothing is published yet.'));head.append(guideFace(g.name),words);
 const facts=[['Knows about',g.goodAt.join(', ')],['Tells about',g.topics.filter(t=>!g.goodAt.includes(t)).join(', ')],['Speaks',g.langs.map(langName).join(', ')]].filter(([,v])=>v),list=planParts('dl','guide-facts');facts.forEach(([k,v])=>{const row=planParts('div');row.append(planParts('dt','',k),planParts('dd','',v));list.append(row)});
 const access=s=>s.visibility==='exclusive'?'Only for people with access':'',within=s=>s.within.length?'part of '+names2(s.within.map(w=>'“'+w+'”')):'';
 return {title:g.name,parts:[head,g.about&&planParts('p','',g.about),facts.length&&list,
  partOf('Tours and collections',...g.works.map(cardRow)),
  partOf(g.name+' recommends',...g.recommendations.map(r=>recRow({...r,by:''}))),
  partOf('Stories',...g.stories.map(s=>storyRow(s,{more:[s.place&&'at '+s.place,access(s),within(s)].filter(Boolean).join(' · ')}))),
  partOf('In the work of other guides',...g.others.map(cardRow)),
  featureOn('creator_earnings')&&earningsLink(g)].map(x=>x||null)};
}
// How earnings could be counted, with made-up numbers. The switch is on only where the demonstration is installed, in the test project.
function earningsLink(g){const a=planParts('a','link demo-money','Demo: how the earnings of a guide could look (made up, not payable)');a.href='earnings.html?guide='+encodeURIComponent(g.id);return a}
// ---- 2. A town: who knows it, what they have put together, where they send people ----
async function areaPage(page){
 const a=page.area,near=page.near;return {title:page.title,parts:[
  partOf('Guides',...a.guides.map(g=>sheetRow(g.name,[g.works&&countText(g.works,'tour or collection','tours and collections'),g.places&&countText(g.places,'recommended place'),g.langs.map(langName).join(', ')].filter(Boolean).join(' · '),()=>openPage({what:'guide',id:g.id,title:g.name})))),
  partOf('Tours',...(a.tours||[]).map(cardRow)),partOf('Series and lists',...a.works.map(cardRow)),partOf('Places they recommend',...a.recommendations.map(r=>recRow(r))),
  planParts('p','note','Guides who speak your language come first, then those with more to show here. Nobody can pay for a better place.')]};
}
// ---- 3. A series or a list. What was opened is remembered on this phone only. ----
const doneIn=id=>Array.isArray(storedMap('lw-series')[id])?storedMap('lw-series')[id]:[];
const markDone=(id,n)=>{if(!doneIn(id).includes(n))keepIn('lw-series',id,[...doneIn(id),n])};
function collectionParts(tour){
 const done=doneIn(tour.id),series=tour.kind==='series',list=planParts('ol','sheet-list'+(series?' numbered':'')),steps=tour.parts.filter(p=>p.content&&!p.content.locked),next=series&&steps.find(p=>!done.includes(p.n));
 for(const p of tour.parts){
  if(!p.recommendation&&!p.tour&&!p.content&&!p.place)continue;
  const li=planParts('li'),mine=x=>x.by===tour.by?'':'by '+x.by,c=p.content;
  li.append(p.recommendation?recRow(p.recommendation):p.tour?cardRow(p.tour):c?storyRow(c,{sign:done.includes(p.n)?'✓':'›',more:[p.place&&'at '+p.place.name,mine(c)].filter(Boolean).join(' · '),page:{series:series?tour:null,n:p.n}}):sheetRow(p.place.name,'visit '+stayText(p.visit),()=>openPage({what:'place',place:{...p.place,visit:p.visit,city:tour.city},title:p.place.name})));
  list.append(li);
 }
 if(!series)return [list];const go=next&&planParts('button','',done.length?'Go on with part '+(tour.parts.indexOf(next)+1):'Start with part 1');if(go){go.id='seriesGo';go.onclick=()=>void openPage({what:'story',id:next.content.id,title:next.content.title,series:tour,n:next.n})}
 return [...go?[go]:steps.length?[planParts('p','note','You have opened every part.')]:[],list];
}
// ---- 4. One story ----
async function storyPage(page){
 const c=await window.lwGuideStory?.(page.id);if(!c)return null;const parts=[byLine(c,storyFacts(c))],steps=page.series?.parts.filter(p=>p.content&&!p.content.locked)||[],at=steps.findIndex(p=>p.n===page.n),next=steps[at+1];if(page.series)markDone(page.series.id,page.n);
 if(page.series)parts.unshift(planParts('p','note','Part '+(at+1)+' of '+steps.length+' of “'+page.series.title+'”'));
 if(c.kind==='story')parts.push(...String(c.body||'').split(/\n{2,}/).map(t=>planParts('p','story-text',t)));
 else if(!window.lwSignedIn?.()){const b=planParts('button','','Sign in to listen');b.onclick=async()=>{if(await askSignIn('Sign in to listen','Stories to hear need an account.'))void redrawPage()};parts.push(b)}
 else{
  const go=planParts('button','','Play'),player=planParts('audio'),said=planParts('p','note');go.id='storyPlay';said.setAttribute('role','status');player.setAttribute('aria-label',c.title);
  go.onclick=async()=>{
   audioStop();audioMini();go.disabled=true;said.textContent='Loading…';const url=await audioFetch(player,c.file);go.disabled=false;player.pause();if(!go.isConnected){if(url)URL.revokeObjectURL(url);return}
   if(!url){said.textContent=navigator.onLine===false?'You need a connection to listen.':'It cannot be played now. Try again later.';return}
   said.textContent='';player.controls=true;go.replaceWith(player);audioSource(player,url);player.onplay=()=>{if(audioRuns())audioPlayer.pause()};player.play().catch(()=>{});
  };parts.push(go,said);
 }
 if(c.place)parts.push(partOf('The place',sheetRow(c.place.name,c.place.about||c.place.address,()=>openPage({what:'place',place:c.place,title:c.place.name}))));
 if(next){const go=planParts('button','','Next: '+next.content.title);go.id='seriesNext';go.onclick=()=>{sheetPages.pop();void openPage({what:'story',id:next.content.id,title:next.content.title,series:page.series,n:next.n})};parts.push(go)}
 return {title:c.title,parts};
}
const closedPage=async page=>({title:page.title,parts:[planParts('p','note',minutesOf60(page.story.seconds)+' min'),planParts('p','note',PREMIUM)]});
// ---- 5. A place: who recommends it, and what it does to the walk that is open ----
const DAY_NAMES=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
function hoursOfPlace(h){if(!h)return '';const text=n=>h[n]===null?'closed':h[n]?h[n].join('–'):'',days=[1,2,3,4,5,6,0].map(n=>[DAY_NAMES[n],text(n)]).filter(([,t])=>t);return days.length===7&&new Set(days.map(d=>d[1])).size===1?'Daily '+days[0][1]:days.map(d=>d.join(' ')).join('; ')}
const inWalk=p=>stops.find(s=>metres(s,p)<25||metres(s,p)<400&&samePlaceName(s.name,p.name));
const FAR_AWAY=30000;
// Every spot is tried with the clock of the plan. The best one brings no new trouble with set times, opening hours and the end that was asked for, and then the least walking.
function tryPlace(p){
 const near=stops.reduce((a,s)=>!a||metres(s,p)<metres(a,p)?s:a,null),day=hasDays()?p.day||dayView||near?.day||1:0,own=stops.filter(s=>!day||s.day===day),last=own.reduce((n,s,i)=>s.visited?i:n,-1),open=s=>!s.visited&&!s.skip;
 const now=(!day||day===dayView)&&walkBegun(),timed=now||own.some(s=>open(s)&&clock(s.arrivalTime)),start=now?nowText():!day||day===dayView?startOfDay():clock(dayPlan.find(d=>d.n===day)?.startTime)||clock(own.find(open)?.arrivalTime)||'10:00',date=(day?dayPlan.find(d=>d.n===day)?.date:savedMeta().date)||'';
 const stop={name:p.name,address:p.address||p.name,lat:p.lat,lon:p.lon,arrivalTime:'',visitMinutes:p.visit||'',openingHours:hoursOfPlace(p.hours),fixed:false,...(kindRow(p.kind)?{kind:p.kind}:{}),...(day?{day}:{})};
 const wish=clockMs(clock(readStore('lw-plan')?.ask?.end||'')||''),look=list=>{const plan=planTimes(start,list),bad=new Map();plan.rows.forEach(({s,time,late})=>{if(late)bad.set(s,{late});else{const h=hoursTrouble(s,time,date);if(h)bad.set(s,{h})}});return {...plan,bad,past:Number.isFinite(wish)&&plan.end>wish+MIN}};
 const before=look(own.filter(open)),walk=list=>list.reduce((n,s,i)=>i?n+metres(list[i-1],s):n,0),was=walk(own),spots=[];
 for(let i=own.length?Math.max(1,last+1):0;i<=own.length;i++){
  const list=[...own.slice(0,i),stop,...own.slice(i)],after=look(list.filter(open)),fresh=[...after.bad].filter(([s,b])=>{const old=before.bad.get(s);return !old||b.late>(old.late||0)+4||b.h&&b.h!==old.h});
  spots.push({i,after,fresh,more:walk(list)-was});
 }
 const best=spots.reduce((a,x)=>x.fresh.length<a.fresh.length||x.fresh.length===a.fresh.length&&x.more<a.more-1?x:a);return {...best,before,day,own,stop,timed,prior:own[best.i-1]||null};
}
// What changes, in words, before anything is changed.
function changeWords(t){
 const at=t.after.rows.find(x=>x.s===t.stop)?.time,good=[],bad=t.fresh.map(([s,b])=>s===t.stop?'Look at the hours: '+b.h+'.':b.late?s.name+' is set for '+clock(s.arrivalTime)+'. You would be about '+b.late+' min late.':s.name+': '+b.h+'.');
 good.push((t.prior?'After '+t.prior.name:'As the first stop')+(t.day?' on day '+t.day:'')+(t.timed&&at?', at about '+timeText(at):'')+'.');
 if(t.timed&&Math.abs(t.after.end-t.before.end)>=5*MIN)good.push('The day ends at about '+timeText(t.after.end)+' instead of '+timeText(t.before.end)+'.');
 if(t.timed&&t.after.past&&t.after.end>t.before.end+4*MIN)bad.push('That is later than '+clock(readStore('lw-plan').ask.end)+', the end you asked for.');
 if(!bad.length&&t.timed&&t.own.some(s=>hasSetTime(s)&&!s.visited))good.push('Your set times stay as they are.');return {good,bad};
}
const pickNote=r=>('Recommended by '+plain(r.by).replace(/[.:]/g,' ').replace(/\s+/g,' ').trim().slice(0,60)+'. '+plain(r.why)).slice(0,700);
function addPlace(p,rec,t){
 const extra={name:p.name,address:p.address||p.name,lat:p.lat,lon:p.lon,visitMinutes:p.visit||'',openingHours:t.stop.openingHours,why:rec?pickNote(rec):plain(p.about),kind:p.kind,...(t.day?{day:t.day}:{})};
 if(!stops.length&&p.city&&!savedMeta().city)localStorage.setItem('lw-route-meta',JSON.stringify({...savedMeta(),city:p.city})); // a walk that begins with a place belongs to its town
 if(p.osm)keepIn('lw-osm',placeKey(extra),p.osm);if(p.type)rememberType(extra,...p.type.split('='));if(typeof p.indoors==='boolean')rememberPlace(extra,p.indoors);rememberExact(extra);
 addExtra(extra,t.i);if(guideStop)closeGuide();if(screenNow()!=='route')window.lwShowScreen('route');
}
const newWalkHere=(p,rec)=>{const b=planParts('button','','Start a new walk with this place');b.id='placeNew';b.onclick=async()=>{if(await window.lwNewRoute())addPlace(p,rec,{i:0,day:0,stop:{openingHours:hoursOfPlace(p.hours)}})};return b};
async function placePage(page){
 const p=page.place,mine=page.rec,parts=[],may=canPlan()&&!document.body.classList.contains('simple'),ask={name:p.name,lat:p.lat,lon:p.lon,...(p.osm?{osm:p.osm}:{})};
 const [recs,stories]=await Promise.all([window.lwRecommended?.([ask]),window.lwStories?.([ask])]),others=(recs||[]).filter(r=>r.here&&r.id!==mine?.id),said=r=>{const q=planParts('blockquote','guide-says');q.append(planParts('strong','',r.title),planParts('p','',r.why),byLine(r));return q};
 if(mine)parts.push(said(mine));else if(p.about)parts.push(planParts('p','',p.about));
 if(others.length)parts.push(partOf(mine?'Others send people here too':'Recommended by guides',...others.map(said)));
 const facts=planParts('dl','guide-facts');[['Visit',p.visit?'about '+stayText(p.visit):''],['Best time',mine?.best],['Good for',mine?.tags?.join(', ')],['Hours',hoursOfPlace(p.hours)],['Where',p.address||p.city]].filter(([,v])=>v).forEach(([k,v])=>{const row=planParts('div');row.append(planParts('dt','',k),planParts('dd','',v));facts.append(row)});parts.push(facts);
 if(may){
  const box=planParts('div','place-do'),there=inWalk(p),near=stops.length?Math.min(...stops.map(s=>metres(s,p))):0;
  if(there)box.append(planParts('p','note','It is in your walk'+(there.day&&hasDays()?', on day '+there.day:'')+'.'));
  else if(stops.length&&near>FAR_AWAY)box.append(planParts('p','note','The walk that is open is in another place, about '+Math.round(near/1000)+' km away.'),newWalkHere(p,mine));
  else{
   const add=planParts('button','',stops.length?'Add to the walk':'Start a walk with this place');add.id='placeAdd';let t=null;
   if(stops.length){t=tryPlace(p);const w=changeWords(t),l=planParts('div','place-change');l.id='placeChange';l.append(...w.good.map(x=>planParts('div','',x)),...w.bad.map(x=>planParts('div','plan-over',x)));box.append(l);if(w.bad.length)add.textContent='Add it anyway'}
   add.onclick=()=>{const was=JSON.stringify(stops);addPlace(p,mine,t||{i:0,day:0,stop:{openingHours:hoursOfPlace(p.hours)}});if(JSON.stringify(stops)===was)void redrawPage()};box.append(add);
  }
  const keep=planParts('button','secondary','Save for later'),told=planParts('p','note');told.id='placeSaid';told.setAttribute('role','status');keep.id='placeKeep';
  keep.onclick=async()=>{
   if(!window.lwSignedIn?.()&&!await askSignIn('Sign in to save','Saved places are kept in Ideas, on every phone you use.'))return;keep.disabled=true;const wrong=await window.lwKeepIdea(plain([p.name,p.city&&!p.name.includes(p.city)&&p.city].filter(Boolean).join(', ')).slice(0,80)+(mine?' (recommended by '+plain(mine.by).slice(0,20)+')':''));
   keep.disabled=!wrong;keep.textContent=wrong?'Save for later':'Saved in Ideas';told.textContent=wrong;if(openedDrop()?.id!=='tourSheet')routeActionMessage(wrong||p.name+' is saved in Ideas.'); // signing in closes the sheet
  };box.append(keep,told);parts.push(box);
 }
 if(stories?.length)parts.push(partOf('Stories here',...stories.filter(s=>s.kind==='story'||s.locked).map(s=>storyRow(s,{more:'by '+s.by}))));
 return {title:p.name,parts};
}
// The stories of a town, each with its place.
const storiesPage=async page=>({title:page.title,parts:[planParts('p','note','Told by guides. Each belongs to a place.'),...page.list.map(s=>storyRow(s,{more:[page.places[s.at]&&'at '+page.places[s.at].name,'by '+s.by].filter(Boolean).join(' · ')}))]});
const PAGES={stories:storiesPage,guide:guidePage,area:areaPage,tour:tourPage,story:storyPage,closed:closedPage,place:placePage};
// ---- 6. What guides recommend at the places of the walk and around it ----
let picksWalk='',picksAsked=0,picksBusy=false,picksNear=[];const picksFound=new Map(),picksAt=s=>!!s&&picksFound.get(placeKey(s))||[];
async function askPicks(list){
 const places=toldPlaces(list),walk=JSON.stringify(places.map(placeKey));if(!places.length){picksNear=[];return}if(picksBusy||walk===picksWalk&&Date.now()-picksAsked<HOUR)return;picksBusy=true;
 try{
  const rows=await window.lwRecommended?.(places.map(toldAsk));picksWalk=walk;picksAsked=Date.now();if(!rows){picksAsked-=HOUR-MIN;return}
  const before=JSON.stringify([...picksFound,...picksNear]);picksFound.clear();picksNear=[];for(const r of rows){const s=places[r.at];if(!s)continue;if(r.here)picksFound.set(placeKey(s),[...picksAt(s),r]);else picksNear.push({...r,from:s.name,day:s.day})}
  if(before!==JSON.stringify([...picksFound,...picksNear]))boxShown('pickBox',pickBox);
 }finally{picksBusy=false}
}
// In the guide of a place: who sends people here, and why.
function pickBox(s){
 const list=picksAt(s);if(!list.length)return null;const box=planParts('section','audio-box story-box pick-box'),kids=document.body.classList.contains('simple');box.id='pickBox';box.append(planParts('h3','',list.length===1?'A guide recommends this place':'Guides recommend this place'));
 list.forEach(r=>{const q=planParts('blockquote','guide-says');q.append(planParts('strong','',r.title),planParts('p','',r.why));if(kids)q.append(planParts('div','note','By '+r.by));else{const line=planParts('div','note by-line'),b=planParts('button','link',r.by);b.onclick=()=>void openPage({what:'guide',id:r.byId,title:r.by},true);line.append('By ',b,...[r.best&&planParts('span','',r.best)].filter(Boolean));q.append(line)}box.append(q)});return box;
}
// On the route screen: near the way, with who says so. Nothing is added by itself.
const farText=m=>m<1000?Math.max(50,Math.round(m/50)*50)+' m':(m/1000).toFixed(1)+' km';
function showPicks(){
 const box=document.getElementById('guidePicks'),seen=new Set(),list=picksNear.filter(r=>stops.some(s=>s.name===r.from)&&!inWalk(r.place)&&(!hasDays()||!dayView||r.day===dayView)&&!seen.has(r.place.osm||r.place.name)&&seen.add(r.place.osm||r.place.name));box.hidden=!list.length||!stops.length;if(box.hidden)return;
 document.getElementById('guidePicksCount').textContent=list.length+' near your way';const root=document.getElementById('guidePicksList');
 root.replaceChildren(...list.slice(0,20).map(r=>sheetRow(r.place.name,'“'+r.title+'” · '+[r.by,...picksNear.filter(x=>x!==r&&x.by!==r.by&&(x.place.osm||x.place.name)===(r.place.osm||r.place.name)).map(x=>x.by)].join(', ')+' · '+farText(r.metres)+' from '+r.from,()=>openPage({what:'place',place:{...r.place,visit:r.visit,city:r.city,...(hasDays()&&!dayView&&r.day?{day:r.day}:{})},rec:r,title:r.place.name},true))));
}
// ---- 7. Where a stop comes from: a guide, or AI. Never the one for the other. ----
const madeWords=()=>practiceNote()?'Put in by the practice mode, not by a guide.':'Suggested by AI, not by a guide.';
const madeOf=list=>({by:practiceNote()?'practice':'ai',stops:list.filter(s=>!toldAt(s)?.tour&&!baseKind(s)&&!noteParts(s.notes).from).map(placeKey).slice(0,200)});
function rememberMade(list){const k=readStore('lw-plan');if(!k?.ask||k.ask.v!==2)return;const old=k.ask.made?.stops||[];localStorage.setItem('lw-plan',JSON.stringify({...k,ask:{...k.ask,made:{by:practiceNote()?'practice':'ai',stops:[...new Set([...old,...list.map(placeKey)])].slice(-200)}}}))}
function originOf(s){
 const g=guidePlan(),m=readStore('lw-plan')?.ask?.made;if(toldAt(s)?.tour&&g.tour)return 'From the tour “'+g.tour.title+'” by '+g.tour.by+'.';
 return m?.stops?.includes(placeKey(s))?m.by==='practice'?'Put in by the practice mode, not by a guide.':'Suggested by AI, not by a guide.':'';
}
