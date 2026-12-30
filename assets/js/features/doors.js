// ---- Getting there and back, from door to door ----
// Where we go to is on the plan already. Where we come from is one tap: the phone says where it is, rounded to about a kilometre. It stays on this phone, and ChatGPT gets the names of the station and the town only.
let fromAsk={};
const wayDate=(d,add=0)=>Date.parse(addDays(d,add)+'T00:00:00');
function homeFrom(){try{const f=JSON.parse(localStorage.getItem('lw-from')||'null');return f&&typeof f.name==='string'&&f.name&&Number.isFinite(f.lat)&&Number.isFinite(f.lon)?f:null}catch(e){return null}}
async function townAt(path){const r=await fetch('https://photon.komoot.io/'+path+'&limit=1&lang=en',{signal:AbortSignal.timeout(8000)});if(!r.ok)throw Error('HTTP '+r.status);const f=(await r.json()).features?.[0],c=f?.geometry?.coordinates,name=townName(f?.properties)||bareStation(f?.properties?.name||'');return name&&c?{name,...(f.properties.name&&stopTag(f.properties)!==null?{station:stopTag(f.properties)?plain(f.properties.name).slice(0,80)+' ('+stopTag(f.properties)+')':bareStation(f.properties.name)}:{}),...(f.properties.type==='city'?{wide:true}:{}),land:plain(f.properties.country).slice(0,60),lat:+Number(c[1]).toFixed(2),lon:+Number(c[0]).toFixed(2)}:null}
function fromDrawn(){showHow();if(openedDrop()?.id==='ticketsSheet')showTickets();showTrain()}
function setFrom(f){localStorage.setItem('lw-from',JSON.stringify(f));localStorage.removeItem('lw-tickets-ask');fromAsk={};setMeta({noWay:undefined});render();fromDrawn()}
// The name of a big city says nothing about the fare zone, the station or the stop does. The nearest one is taken from the place of the phone; for a whole city it is asked.
// spot: the exact place, only to compare the distances here on the phone.
async function askStation(town,ask,spot=town){
 if(town.station&&!ask)return setFrom(town);fromAsk={busy:true};fromDrawn();const mine=fromAsk;let list=[];
 try{list=(await stopsNear(town)).map(p=>({station:p.kind?p.name:bareStation(p.name),rail:!p.kind||p.kind==='tram',lat:p.lat,lon:p.lon,away:metres(p,spot)})).sort((a,b)=>b.rail-a.rail||a.away-b.away)}catch(e){}
 if(fromAsk!==mine)return;list=list.filter((p,i)=>list.findIndex(x=>x.station===p.station)===i);const use=p=>({name:town.name,land:town.land,station:p.station,lat:+p.lat.toFixed(2),lon:+p.lon.toFixed(2)});
 if(!list.length){const {wide,...rest}=town;if(ask){fromAsk={edit:true};fromDrawn()}else setFrom(rest);return}
 if(!ask&&!town.wide)return setFrom(use(list[0]));fromAsk={edit:true,town,list:list.map(use)};fromDrawn();
}
function fromHere(){
 const fail=note=>{fromAsk={edit:true,note};fromDrawn()};if(!navigator.geolocation)return fail('This phone does not give its location. Write the station or the town.');fromAsk={busy:true};fromDrawn();
 navigator.geolocation.getCurrentPosition(async p=>{const lat=+p.coords.latitude.toFixed(2),lon=+p.coords.longitude.toFixed(2);let town=null;try{town=await townAt('reverse?lat='+lat+'&lon='+lon)}catch(e){}if(!fromAsk.busy)return;town?void askStation({name:town.name,land:town.land,lat,lon},false,{lat:p.coords.latitude,lon:p.coords.longitude}):fail('The map did not say which town it is. Write it.')},()=>fail('The location did not come. Write the station or the town.'),{enableHighAccuracy:false,timeout:15000,maximumAge:600000});
}
async function fromText(text){
 const near=fromAsk.town||sights()[0],bias=near?'&lat='+Number(near.lat).toFixed(1)+'&lon='+Number(near.lon).toFixed(1):'',q='api/?q='+encodeURIComponent(text)+bias;fromAsk={busy:true,text};fromDrawn();
 let town=null,off=false;const part='&layer=city&layer=district&layer=locality';try{town=/station|gare|bahnhof|stop\b|haltestelle|arrêt/i.test(text)?await townAt(q)||await townAt(q+part):await townAt(q+part)||await townAt(q)}catch(e){off=true}if(!fromAsk.busy)return;if(town)void askStation(town);else{fromAsk={edit:true,text,note:off?'The map does not answer now. Try again in a minute.':'Not found. Write the station, the town or the postcode.'};fromDrawn()}
}
// The same question in the card “How do you get there?” and before the prices are asked.
function fromPart(make){
 const home=homeFrom(),box=make('div','from-part'),line=make('div','how-edge'),link=(text,click)=>{const b=make('button','link',text);b.onclick=click;return b};
 line.append(make('span','',fromAsk.list?'Which station or stop do you use?':home&&!fromAsk.edit?'You come from':'Where do you come from?'));
 if(fromAsk.busy){line.append(make('div','','Looking…'));box.append(line);return box}
 if(home&&!fromAsk.edit){const change=link('Change',()=>void askStation(home,true));change.setAttribute('aria-label','Change where you come from');const place=make('div','',home.station?stopWords(home.station):home.name);if(home.station&&home.name!==home.station)place.append(make('small','',home.name));line.append(place,change);box.append(line);if(!home.station){box.append(make('div','note','Fares depend on the zone, and the zone on the station or stop.'),link('Choose the station',()=>void askStation(home,true)))}return box}
 if(fromAsk.list){box.append(line);fromAsk.list.forEach(p=>{const b=make('button','how-option'),t=make('span','',stopWords(p.station));b.append(t);b.setAttribute('aria-pressed',String(p.station===home?.station));b.onclick=()=>setFrom(p);box.append(b)});const more=make('div','note','Fares depend on the zone, and the zone on the station or stop.');box.append(more)}
 const here=make('button','secondary from-here','Use my location'),two=make('div','from-two');here.onclick=fromHere;two.append(here);if(!fromAsk.list)box.append(line,two);
 if(fromAsk.edit){const form=make('form','how-field'),input=make('input'),go=make('button','secondary','Find');go.type='submit';input.id='fromField';input.placeholder=fromAsk.list?'Another station, stop or town':'Station, stop, town or postcode';input.setAttribute('aria-label',input.placeholder);input.autocomplete='off';input.value=fromAsk.text||'';form.append(input,go);form.onsubmit=e=>{e.preventDefault();input.value.trim()?void fromText(input.value.trim()):input.focus()};box.append(form);if(fromAsk.list)box.append(here)}
 else{const write=link('Write it',()=>{fromAsk={edit:true};fromDrawn();document.getElementById('fromField')?.focus()});write.className='secondary';two.append(write)}
 if(fromAsk.note)box.append(make('div','note',fromAsk.note));if(home)box.append(link('Keep '+(home.station||home.name),()=>{fromAsk={};fromDrawn()}));
 box.append(make('div','note','Only the station and the town are used.'+(otherCrews().length?' The other crews do not see it.':'')));return box;
}
// Every day has its first place and its last one. A day by car needs no tickets.
function wayDays(){
 return (hasDays()?dayPlan.map(d=>d.n):[0]).map(n=>{
  const list=stops.filter(s=>s.skip!=='skipped'&&(!n||s.day===n)),see=list.filter(s=>!baseKind(s));if(!see.length)return null;
  const base=list.filter(s=>baseKind(s)==='station'),first=base[0]&&list.indexOf(base[0])<list.indexOf(see[0])?base[0]:see[0],end=ofDay('endAt',n),last=see.at(-1),loop=(n&&savedMeta().finish?.[n]||finishMode)==='loop',back=end||(!baseOff(n)&&base.at(-1))||(loop?first:last),at=clock(first.arrivalTime)||(first!==see[0]&&clock(see[0].arrivalTime)?hourText(Math.floor((Date.parse('2020-01-02T'+clock(see[0].arrivalTime)+':00')-wayTime(first,see[0])*MIN)/(5*MIN))*5*MIN):'')||clock(see[0].arrivalTime)||clock(dayPlan.find(d=>d.n===n)?.startTime||savedMeta().startTime)||'10:00',left=clock(last.arrivalTime);
  return{n,date:visitDate(see[0]),first,back,at,left:left?hourText(Math.min(Date.parse('2020-01-01T'+left+':00')+(Number(last.visitMinutes)||60)*MIN,Date.parse('2020-01-01T23:30:00'))):'',car:list.some(s=>baseKind(s)==='car'),here:['here','foot'].includes(ofDay('how',n))}}).filter(Boolean);
}
const wayWanted=()=>!savedMeta().noWay&&wayDays().some(d=>!d.car&&!d.here);
// With a hotel, or far from home, it is one journey: there on the first day and back on the last one. Otherwise there and back every day.
function wayTrips(){if(LW_CONFIG.planner)return[]; // the planner has no train tickets yet
 const home=homeFrom(),days=wayDays();if(!home||savedMeta().noWay||!days.length)return[];const first=days[0],last=days.at(-1),nights=days.length>1&&(stops.some(s=>baseKind(s)==='hotel')||savedMeta().sleep==='hotel'||metres(home,first.first)>150000);
 return (nights?first.car||first.here?[]:[[first,last]]:days.filter(d=>!d.car&&!d.here).map(d=>[d,d])).filter(([a,b])=>b.date>=dayKey()&&metres(home,a.first)<1e6&&Math.max(metres(home,a.first),metres(home,b.back))>1800).slice(0,10)
  .map(([a,b])=>({n:a.n,backN:b.n,out:{date:a.date,at:a.at,to:a.first},back:{date:b.date,at:b.left,from:b.back}}));
}
const wayPlace=s=>baseKind(s)==='station'?stopWords(stationName(s)):s.name,wayFarHome=()=>{const h=homeFrom(),d=wayDays()[0];return !!h&&!!d&&metres(h,d.first)>=1e6};
const shortTown=()=>{const h=homeFrom();return h?.station?.replace(/ \((tram|bus|boat|stop)\)$/,'')||h?.name.split(', ')[0]||''},homeWords=h=>[h.station?stopWords(h.station):'',h.name,h.land].filter(Boolean).join(', ');
function wayQuestion(trips,home){return trips.length?`

Getting there and back: ${home.station?'our own station is '+homeWords(home):'we live in '+homeWords(home)}, and we go by public transport of any kind. Our ways:
${trips.map((t,i)=>(i+1)+'. '+JSON.stringify({there:t.out.date,arriveBy:t.out.at,to:wayPlace(t.out.to),address:t.out.to.address||undefined,back:t.back.date,leaveAbout:t.back.at||undefined,backFrom:wayPlace(t.back.from)})).join('\n')}`:''}
let wayMemo={sign:'',state:null};
// All ways to pay for the journeys that are left, the cheapest first. A ride in the city that is in the ticket is not paid a second time.
function wayState(set){
 const trips=wayTrips(),none={trips,plans:[],unseen:trips,chosen:null,access:[]};if(!trips.length||!set?.way)return none;const w=set.way,home=homeFrom();if(!w.from||metres(home,w.from)>2500||(w.from.station||'')!==(home.station||''))return none;
 const sign=JSON.stringify([ticketSign(),home,savedMeta(),dayPlan,finishMode,dayKey(),set.people,stops.map(s=>[s.name,s.day,s.arrivalTime,s.visited,s.skip,s.lat])]);if(wayMemo.sign===sign)return wayMemo.state;
 const used=new Set(),number=trips.map(t=>{const fits=w.trips.map((x,i)=>metres(x.to,t.out.to)<2500&&metres(x.back,t.back.from)<2500?i:-1).filter(i=>i>=0),i=fits.find(i=>!used.has(i))??fits[0]??-1;used.add(i);return i+1}),had=w.had||[];
 const legs=trips.flatMap((t,i)=>[{t,k:number[i],out:true,date:t.out.date,ms:Date.parse(t.out.date+'T'+t.out.at+':00')},{t,k:number[i],date:t.back.date,ms:Date.parse(t.back.date+'T'+(t.back.at||'18:00')+':00')}]).filter(l=>l.k);
 const unseen=trips.filter((_,i)=>!number[i]),cityDays=[...new Set(ticketVisits(set).filter(v=>v.info).map(v=>v.date))];
 const cost=way=>{let sum=0,missing=0;way.parts.forEach(p=>{if(had.includes(partKey(p)))return;const g=partCost(set.people,p);sum+=g.sum*p.count;if(g.missing)missing++});return{sum,missing}},costs=new Map(w.ways.map(x=>[x,cost(x)]));
 const rideDay=set.ride?Math.min(...set.transport.flatMap(t=>t.options).filter(o=>o.unit==='days'?o.length===1:o.unit==='hours'&&o.length<=24).map(o=>groupCost(set.people,o.prices.slice(0,set.people.length),familyTickets(o))).filter(g=>!g.missing).map(g=>g.sum)):0,ride=Number.isFinite(rideDay)?rideDay:0;
 // From one leg on: how far does this ticket reach?
 const reach=(way,i)=>{
  const l=legs[i];if(!way.trips.includes(l.k))return null;if(way.kind==='single')return{to:i+1,city:way.city?[l.date]:[]};
  if(way.kind==='return'){const next=legs[i+1];return l.out&&next?.t===l.t&&wayDate(next.date)<wayDate(l.date,way.within)?{to:i+2,city:way.city?[...new Set([l.date,next.date])]:[]}:null}
  const d=new Date(l.date+'T12:00:00'),monday=addDays(l.date,-((d.getDay()+6)%7)),start=way.unit==='hours'?l.ms-(way.minutes||60)*MIN:way.starts==='monday'?wayDate(monday):way.starts==='month'?wayDate(l.date.slice(0,8)+'01'):wayDate(l.date),end=way.starts==='monday'?wayDate(monday,7):way.starts==='month'?new Date(d.getFullYear(),d.getMonth()+1,1).getTime():way.unit==='hours'?start+way.length*HOUR:wayDate(l.date,way.length);
  let to=i;while(to<legs.length&&legs[to].ms<end&&way.trips.includes(legs[to].k))to++;return to>i?{to,city:way.city?cityDays.filter(x=>wayDate(x)>=wayDate(dayOfMs(start))&&(way.unit==='hours'?Date.parse(x+'T18:00:00')<end:wayDate(x)<end)):[]}:null};
 const at=legs.map(()=>[]);at.push([]);if(legs.length)at[0].push({sum:0,missing:0,gaps:0,uses:[],city:[]});const order=(a,b)=>a.gaps-b.gaps||a.missing-b.missing||a.sum-ride*a.city.length-(b.sum-ride*b.city.length)||a.uses.length-b.uses.length;
 for(let i=0;i<legs.length;i++){at[i].sort(order);const moves=w.ways.map(way=>({way,r:reach(way,i)})).filter(m=>m.r);at[i].slice(0,40).forEach(p=>{
  if(!moves.length)at[i+1].push({...p,gaps:p.gaps+1});moves.forEach(({way,r})=>{const c=costs.get(way);at[r.to].push({sum:p.sum+c.sum,missing:p.missing+c.missing,gaps:p.gaps,uses:[...p.uses,{way,legs:legs.slice(i,r.to)}],city:[...new Set([...p.city,...r.city])]})})})}
 const seen=new Set(),base=ticketSums(set,cityDays).best.sum,rest=new Map(),city=list=>{const k=[...list].sort().join();if(!rest.has(k))rest.set(k,ticketSums(set,list).best.sum-base);return Math.max(0,rest.get(k))};
 const plans=at.at(-1).sort(order).map(p=>({...p,id:p.uses.map(u=>partSign(u.way)).sort().join('+'),names:[...new Set(p.uses.map(u=>u.way.name))]})).filter(p=>p.uses.length&&!seen.has(p.id)&&seen.add(p.id)).slice(0,14).map(p=>{const extra=city(p.city);return{...p,extra,total:p.sum+extra}}).sort((a,b)=>a.gaps-b.gaps||a.missing-b.missing||a.total-b.total||a.uses.length-b.uses.length);
 // A dearer mix that only adds something to a cheaper way is no choice of its own.
 const shown=[];plans.forEach(p=>{if(shown.length<3&&!shown.some(q=>q.names.every(x=>p.names.includes(x))))shown.push(p)});const picked=plans.find(p=>p.id===w.pick);if(picked&&!shown.includes(picked))shown.splice(Math.min(2,shown.length),1,picked);
 const state={trips,unseen,plans:shown,chosen:picked||shown[0]||null,had,cityDays,access:trips.map((t,i)=>({t,...(w.access||[]).find(a=>a.trip===number[i])})).filter(a=>a.trip)};wayMemo={sign,state};return state;
}
const wayCity=set=>set?.way?wayState(set).chosen?.city||[]:[];
function wayPart(root,make,set,money,ask){
 if(!wayWanted())return;const state=wayState(set),home=homeFrom(),box=make('div','way-part'),line=t=>box.append(make('div','note',t));box.append(make('h3','buy-title','Getting there and back'));root.append(box);
 if(!home||fromAsk.edit||fromAsk.busy){box.append(fromPart(make));return}
 if(wayFarHome()){box.append(fromPart(make));line('That is too far for one day. Say where you stay.');return}if(!state.trips.length){box.append(fromPart(make));line('It is near: no tickets are needed.');return}
 box.append(fromPart(make));const plan=state.chosen;
 state.access.forEach(a=>{const day=state.trips.length>1?dayWords(a.t.out.date)+': ':'',late=lateBack(a),words=[a.public?'':'No public transport goes to '+wayPlace(a.t.out.to)+' and back on that day.',a.text,late].filter(Boolean).join(' ');if(!words)return;const note=make('div','way-access'+(a.public&&!late?'':' warn'),day+words);if(!a.public&&canPlan()){const car=make('button','link','Go by car');car.onclick=()=>{closeDrop();window.lwShowScreen('route');if(hasDays())showDay(a.t.n);void findBases('car')};note.append(car)}box.append(note)});
 if(!plan){const go=make('button','secondary','Ask for these tickets');go.onclick=ask;if(state.access.length&&!state.unseen.length)return;line(set.way&&!state.unseen.length?'ChatGPT found no tickets for this way.':'Tickets from '+shortTown()+' are not asked yet.');box.append(go);return}
 const cityWords=p=>!set.ride?'':p.extra>.005?'With '+money(p.extra)+' for city transport':p.city.length>=state.cityDays.length?'City transport is in it':!set.transport.length?'City transport is not in it':'';
 const bookWords=p=>p.uses.some(u=>u.way.book)?'Book ahead':'',byWords=p=>upper([...new Set(p.uses.flatMap(u=>u.way.by||[]))].join(', ')),zoneWords=p=>{const z=[...new Set(p.uses.map(u=>u.way.zones).filter(Boolean))];return z.length?'Zones '+z.join(', '):''};
 if(state.plans.length>1){const list=make('div','way-options');list.setAttribute('role','group');list.setAttribute('aria-label','Ways to pay');state.plans.forEach(p=>{const b=make('button','way-option'),words=make('span');words.append(make('b','',p.names.join(' and ')),...[[byWords(p),zoneWords(p),cityWords(p),bookWords(p)].filter(Boolean).join('. ')].filter(Boolean).map(t=>make('small','',t)));b.append(words,make('strong','',wayMoney(p,money)));b.setAttribute('aria-pressed',String(p===plan));b.onclick=()=>{set.way.pick=p.id;keepTickets(set)};list.append(b)});box.append(list)}
 else{const one=make('div','way-one');one.append(make('span','',[byWords(plan),zoneWords(plan),cityWords(plan),bookWords(plan)].filter(Boolean).join('. ')||'For all of you'),make('strong','',wayMoney(plan,money)));box.append(one)}
 const many=state.trips.length>1;
 wayBuy(set,plan).forEach(b=>{const id='way|'+partKey(b.p),card=make('div','buy-card'),pin=make('span','buy-pin rail'),words=make('button','buy-words'),more=make('div','buy-more');pin.setAttribute('aria-hidden','true');
  words.append(make('b','',b.name),make('span','',b.had?'You have it':buyWords(b)));words.setAttribute('aria-expanded',String(buyOpen.has(id)));more.hidden=!buyOpen.has(id);words.onclick=()=>{more.hidden=!more.hidden;more.hidden?buyOpen.delete(id):buyOpen.add(id);words.setAttribute('aria-expanded',String(!more.hidden))};
  const rows=make('ul','buy-lines');b.lines.forEach(l=>{const li=make('li');li.append(make('span','',lineWords(l)),make('span','',l.each===null?'price not found':!l.each?'free':money(l.each)+(l.count>1?' each':'')));rows.append(li)});more.append(rows);const own=b.unknown?'':ownMoney(b.cost,set);more.append(make('span','',(b.unknown?b.cost?'Over '+money(b.cost)+' in all':'Price not found':money(b.cost)+' in all')+(own?', '+own:'')+'.'));
  if(many||b.dates.length>1)more.append(make('span','','For '+names2(b.dates.map(d=>dayWords(d)))+'.'));if(b.way.book)more.append(make('span','note','Book ahead: '+b.way.book));if(b.note)more.append(make('span','note',b.note));
  const mine=make('button','secondary',b.had?'We do not have it':'We have it');mine.onclick=()=>{const k=partKey(b.p),list=(set.way.had||[]).filter(x=>x!==k);if(!b.had){list.push(k);set.way.pick=plan.id}set.way.had=list;keepTickets(set)};more.append(mine);
  card.append(pin,words);if(!b.had)card.append(b.p.tap&&!guideLink(b.buy)?make('span','train-have','Card at the gate'):buyLink({...b,name:b.name+' '+home.name},make));card.append(more);box.append(card)});
 const other=plan.uses.find(u=>u.way.kind==='return'&&metres(u.legs[0].t.out.to,u.legs[0].t.back.from)>3000);if(other)box.append(make('div','note guide-warn','You go back from '+wayPlace(other.legs[0].t.back.from)+', not from '+wayPlace(other.legs[0].t.out.to)+': check that the return is good from there.'));
 if(plan.gaps||state.unseen.length)line((state.unseen.length?'Not checked yet: '+names2(state.unseen.map(t=>dayWords(t.out.date)))+'.':'No ticket was found for a part of the way.')+' Ask for prices again.');
 const minutes=plan.uses.find(u=>u.way.minutes)?.way.minutes,t=state.trips[0],go=make('a','link way-times','Routes and times ↗');externalLink(go,transitLink(homeWords(home),pointWords(t.out.to)));const foot=make('div','way-foot');if(minutes)foot.append(make('span','','About '+longText(minutes)+' one way'));foot.append(go);box.append(foot);
}
// The same on the plan: before the first stop and after the last one.
function wayTicket(n,back){const set=ticketsOf(),trip=wayTrips().find(t=>(back?t.backN:t.n)===n);if(!trip)return null;const state=set?wayState(set):null,plan=state?.chosen,use=plan?.uses.find(u=>u.legs.some(l=>l.t.n===trip.n&&!!l.out===!back));const access=state?.access.find(a=>a.t.n===trip.n);if(!use)return{trip,access};const buy=wayBuy(set,{uses:[use]}),left=buy.filter(b=>!b.had);return{trip,access,use,buy,left,plan,both:back&&use.legs[0].t.n===trip.n&&use.legs[0].out||back&&use.way.kind==='pass'}}
function waySide(t,back,make){
 if(t?.use&&!t.left.length)return make('span','train-have','Bought');if(t?.both)return make('span','train-have',t.use.way.kind==='pass'?'In the pass':'Return ticket');
 if(t?.use){const b=t.left[0];return b.p.tap&&!guideLink(b.buy)?make('span','train-have','Card at the gate'):buyLink({...b,name:b.name+' '+(homeFrom()?.name||'')},make)}
 const home=homeFrom();void askRail(home);return trainLink(home,wayPlace(t.trip.out.to));
}
const wayWords=t=>{const set=ticketsOf();if(!t.use)return'';const sum=t.buy.reduce((a,b)=>a+b.cost,0),lost=t.buy.some(b=>b.unknown);return t.use.way.name+(t.left.length?lost?'':', '+moneyText(sum,set.currency):'')};
function wayCard(cls,title,text,side,click){const make=(tag,c,x)=>{const e=document.createElement(tag);if(c)e.className=c;if(x)e.textContent=x;if(tag==='button')e.type='button';return e},card=make('div','buy-card train-card '+cls),pin=make('span','buy-pin rail'),words=make('button','buy-words');pin.setAttribute('aria-hidden','true');words.append(make('b','',title),...text.filter(Boolean).map(t=>make('span','',t)));words.onclick=click;card.append(pin,words,...(side?[side(make)]:[]));return card}
function showWay(){
 document.querySelectorAll('#stops .way-out,#stops .way-back').forEach(x=>x.remove());if(manyDays()||!canPlan()||onWalkScreen()||!stops.length||howStep()?.auto)return;const list=document.getElementById('stops'),n=dayN(),out=wayTicket(n);
 if(out&&!walkOn()){const way=out.use?.way,at=out.trip.out.at,access=out.access,leave=way?.minutes?hourText(Math.floor((Date.parse('2020-01-02T'+at+':00')-way.minutes*MIN)/(5*MIN))*5*MIN):'';
  list.prepend(wayCard('way-out',shortTown()+' to '+wayPlace(out.trip.out.to).replace(/ station$/,''),[access&&!access.public?'No public transport goes there and back on that day.':(leave?'Leave home by about '+leave+', be':'Be')+' there by '+at+'.',(way?.book?'Book ahead: '+way.book:''),wayWords(out)||(access?'':'Find the best ticket')],access&&!access.public&&!way?null:make=>waySide(out,false,make),()=>openTickets()))}
 else if(!homeFrom()&&!walkOn()&&wayWanted()){const d=wayDays().find(d=>d.n===n);if(d&&!d.car&&!d.here&&baseKind(d.first)==='station')list.prepend(wayCard('way-out','Tickets to '+wayPlace(d.first).replace(/ station$/,''),['Say where you come from, and we find the best ones.'],null,()=>openTickets()))}
 const back=wayTicket(n,true);if(back&&!trainEnd()){const last=sights().pop();if(last)list.append(wayCard('way-back','Back to '+shortTown(),[lastWords(back),'Choose the station or stop, and we say when to leave.',back.both?'':wayWords(back)],make=>waySide(back,true,make),()=>void stationAtEnd(last)))}
}
