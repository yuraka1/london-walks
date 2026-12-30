// The stop to return to after the remaining stops, or null when the walk ends at the last one.
// ---- Where the day goes back to: the hotel every evening, the car on the day it was left somewhere ----
// The name says it ("Premier Inn", "Trenwith Car Park"); any other name gets "Hotel:" or "Parking:" in front, so the family sees it too.
function baseKind(s){
 const name=s?.name||'';
 if(/^(parking|car)\s*:/i.test(name)||/\b(car ?park|parking|park (and|&) ride)\b/i.test(name))return 'car';
 if(/^(hotel|home)\s*:/i.test(name))return 'hotel';
 if(/^(парковка|паркинг|паркінг|автостоянка|стоянка)(?![а-яёіїєґ])/i.test(name))return 'car';
 if(/^station\s*:/i.test(name))return 'station'; // only with the word in front: Battersea Power Station is a sight
 const stay=Number(s?.visitMinutes)||0;if(stay>30||/hotel chocolat/i.test(name))return '';
 if(/\b(premier inn|holiday inn|travelodge)\b/i.test(name))return 'hotel';
 if(/^(отель|гостиница|готель|хостел|апартаменты|апартаменти)(?![а-яёіїєґ])/i.test(name)&&!isMeal(s))return 'hotel';
 return /\b(hotel|hostel|motel|b&b|guest ?house|airbnb|aparthotel)\b/i.test(name)&&!isMeal(s)?'hotel':'';
}
// Each day of a trip finishes in its own way; a walk without days uses the usual choice.
const dayN=()=>hasDays()?dayView:0,setMeta=change=>localStorage.setItem('lw-route-meta',JSON.stringify({...savedMeta(),...change}));
const ofDay=(key,n=dayN())=>savedMeta()[key]?.[n];
function setOfDay(key,value,n=dayN()){const all={...savedMeta()[key]};if(value==null)delete all[n];else all[n]=value;setMeta({[key]:all})}
function pointOf(key,n=dayN()){const p=ofDay(key,n);if(!p)return null;const id=key+JSON.stringify(p);if(!points.has(id))points.set(id,p);return points.get(id)}
const drives=(a,b)=>[a,b].some(s=>baseKind(s)==='car'&&!parkRide(s)); // from a park and ride people go on by bus or train
function finishNow(){return hasDays()&&!manyDays()&&savedMeta().finish?.[dayView]||finishMode}
function baseOff(n){return (savedMeta().noBase||[]).includes(n)} // the person chose another finish for that day
function hotelOf(n){return stops.filter(s=>s.skip!=='skipped'&&baseKind(s)==='hotel'&&(!hasDays()||s.day<=n)).pop()||null}
// With a ride later in the day people walk back to the car first and drive on from there.
function carLeaves(){
 if(manyDays()||baseOff(hasDays()?dayView:0))return null;
 const list=dayStops().filter(s=>s.skip!=='skipped'),car=list.filter(s=>baseKind(s)==='car').pop(),from=list.indexOf(car);
 const at=car?list.findIndex((s,i)=>i>from+1&&isGap(list[i-1],s)):-1;return at<0?null:{car,before:list[at-1],after:list[at]};
}
// The stops ahead with everything around them: from the hotel, back to the car on the way, and back at the end.
function dayChain(){
 const active=activeStopsNow(),pick=carLeaves(),morning=dayStart(),at=pick?active.indexOf(pick.after):-1;
 return [...(morning?[morning]:[]),...(at<0?active:[...active.slice(0,at),pick.car,...active.slice(at)]),...backTo()];
}
// First the car, then the hotel.
function dayEnds(){
 const n=hasDays()?dayView:0;if(manyDays()||baseOff(n))return[];
 const car=dayStops().filter(s=>s.skip!=='skipped'&&baseKind(s)==='car').pop(),station=dayStops().filter(s=>s.skip!=='skipped'&&baseKind(s)==='station').pop(),hotel=hotelOf(n);
 // A car left at the hotel itself is not a place to go back to first.
 const parked=car&&!carLeaves()&&!(hotel&&metres(car,hotel)<600)?car:null;
 return [pointOf('endAt')||parked||(car?null:station),hotel].filter(Boolean);
}
// The morning after a night at the hotel starts there, although the hotel is a stop of an earlier day.
function dayStart(){
 if(manyDays()||walkBegun())return null;const on=walkOn()&&wentOn();if(on)return on.from||null;
 const point=pointOf('startAt');if(point)return point;if(!hasDays())return null;
 const hotel=hotelOf(dayView-1),first=activeStopsNow()[0];return hotel&&first&&!sameSpot(hotel,first)?hotel:null;
}
// Everything that comes after the last stop.
function backTo(){
 const active=activeStopsNow(),last=active[active.length-1],ends=dayEnds();if(!last)return[];
 if(ends.length){const list=ends.filter((e,i)=>i||!(e===last||sameSpot(e,last)));return active.every(s=>list.includes(s))?[]:list}
 const start=pointOf('startAt')||walkStart();return finishNow()==='loop'&&start&&active.some(s=>s!==start)?[start]:[];
}
function loopEnd(){return backTo()[0]||null}
function setFinishMode(mode){
 const days=manyDays()?dayPlan.map(d=>d.n):[dayN()],off=new Set(savedMeta().noBase||[]);days.forEach(n=>mode==='base'?off.delete(n):off.add(n));
 const end={...savedMeta().endAt};days.forEach(n=>delete end[n]);setMeta({noBase:[...off],endAt:end});
 if(mode!=='base'){
  mode=mode==='loop'?'loop':'last';
  // On an open day only that day changes; in “All days” every day does.
  const one=hasDays()&&!manyDays();setMeta({finish:one?{...savedMeta().finish,[dayView]:mode}:{}});
  if(!one){finishMode=mode;localStorage.setItem('lw-finish-mode',finishMode);}
 }
 document.getElementById('smartStartResults').innerHTML='';render();route();
 if(stops.length)routeActionMessage(finishText());
}
function savedExtras(){try{const list=JSON.parse(localStorage.getItem('lw-extras')||'[]');return Array.isArray(list)?list:[]}catch(e){return []}}
const baseTitle=(kind,name)=>{const word={hotel:'Hotel: ',car:'Parking: ',station:'Station: '}[kind],bare=name.replace(/^(hotel|home|parking|car|station)\s*:\s*/i,'');return baseKind({name})===kind?name:word+(kind==='station'?bare.replace(/ (railway |train |underground |tube )?station$/i,''):bare)};
function newBase(kind,place){return {name:baseTitle(kind,place.name),address:place.address||place.name,lat:Number(place.lat),lon:Number(place.lon),arrivalTime:'',visitMinutes:'',openingHours:'',hoursSource:'',notes:'',fixed:false,slack:10}}
function setHotel(place){
 const known=stops.find(s=>s.name===place.name),others=stops.some(s=>s!==known&&baseKind(s)==='hotel'),day=hasDays()?dayView||1:0;
 changeWithUndo(()=>{
  const base=known||newBase('hotel',place);base.name=baseTitle('hotel',base.name);base.visitMinutes='';base.skip='';setMeta({noBase:[],sleep:'hotel'});if(known)return;
  // The first hotel is where the trip begins; another one later means moving there.
  if(day)base.day=others?day:dayPlan[0].n;
  const own=stops.filter(s=>!day||s.day===base.day),done=own.reduce((k,s,i)=>s.visited?i+1:k,0);
  own.splice(others?own.length:done,0,base);stops=[...stops.filter(s=>day&&s.day!==base.day),...own];sortIntoDays();
 },'You go back to the hotel every evening',baseTitle('hotel',place.name));
}
// ---- Getting there and back: one question at a time ----
let how=null; // the open step: {step:'how'|'place'|'sleep'|'hotel'|'finish'|'preview'|'wait', …}
const foundPlaces=new Map();
const sights=()=>activeStopsNow().filter(s=>!baseKind(s));
const moving=s=>['car','station'].includes(baseKind(s))&&inDay(s)&&!s.visited;
function howStep(){
 if(how)return how;
 if(walkOn()||halfWalked()||!sights().length||document.body.classList.contains('member'))return null;
 if(manyDays()&&!stops.some(s=>baseKind(s)==='hotel')&&!savedMeta().sleep)return {step:'ends',auto:true};
 if(manyDays()||ofDay('how')||dayStart()||dayStops().some(s=>['car','station'].includes(baseKind(s)))||baseKind(activeStopsNow()[0])==='hotel')return null;
 return {step:'how',auto:true};
}
function openHow(step){how=step;showHow();const card=document.getElementById('howCard');if(step&&!card.hidden)card.scrollIntoView({behavior:'smooth',block:'center'})}
function showHow(){
 const root=document.getElementById('howCard'),now=howStep();root.innerHTML='';root.hidden=!now||onWalkScreen();document.body.classList.toggle('choosing',!!how&&!root.hidden);if(root.hidden)return;
 const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;if(tag==='button')e.type='button';return e},add=(...x)=>root.append(...x);
 const button=(text,cls,click)=>{const b=make('button',cls,text);b.onclick=click;return b},close=(text,click=()=>openHow(null))=>button(text,'link',()=>{how=null;click();showHow()});
 const option=(p,on,click)=>{const b=make('button','how-option'),t=make('span','',p.name);if(p.note)t.append(make('small','',p.note));b.append(t);b.setAttribute('aria-pressed',String(on));b.onclick=click;return b};
 const field=(label,done)=>{const box=make('form','how-field'),input=make('input'),go=make('button','secondary','Find');go.type='submit';input.placeholder=label;input.id='howField';input.autocomplete='off';input.setAttribute('aria-label',label);
  box.onsubmit=async e=>{e.preventDefault();const text=input.value.trim();if(!text){input.focus();return}go.disabled=true;go.textContent='Looking…';const p=await findNearRoute(text).catch(()=>null);go.disabled=false;go.textContent='Find';if(how!==now&&!now.auto)return;if(!p){now.note='Not found. Write the street and the town, or the postcode.';how=now;showHow();document.getElementById('howField').value=text;return}done({name:text,address:text,...p})};
  box.append(input,go);return box};
 const leaveIt=()=>{setOfDay('how','later');render()},asked=(text,out)=>{const head=make('div','how-head');head.append(make('b','',text));if(out)head.append(out);return head};
 const edge=(word,text,change)=>{const line=make('div','how-edge');line.append(make('span','',word),make('div','',text));if(change){const b=button('Change','link',change);b.setAttribute('aria-label','Change the '+word.toLowerCase());line.append(b)}return line};
 if(now.step==='ends'){
  // Nobody knows on the plan yet where the evening ends: it is asked on a pause and after the last stop.
  add(make('b','','Start and finish'),edge('Start',sights()[0].name,()=>{showDay(dayPlan[0].n);openHow({step:'how'})}),edge('Finish','We will ask on the way',()=>openHow({step:'sleep'})));
 }else if(now.step==='sleep'){
  // The answer is for every day of the trip; a day by car or by train goes back to the car or the station by itself.
  const row=make('div','how-three'),every=mode=>()=>{how=null;setMeta({sleep:mode,noBase:[],endAt:{},finish:Object.fromEntries(dayPlan.map(d=>[d.n,mode]))});render();route()};
  row.append(button('Back at the start','',every('loop')),button('A hotel or flat','',()=>openHow({step:'hotel'})),button('The last stop','',every('last')));
  add(asked('Where does each day end?',close('Not sure yet')),row);
 }else if(now.step==='hotel'){
  const save=p=>{how=null;setHotel(p)};
  add(make('b','','Which hotel or flat?'),...savedExtras().filter(p=>baseKind(p)==='hotel'||/sleep|stay|hotel|отел|прожив/i.test(p.why||'')&&!Number(p.visitMinutes)).slice(0,4).map(p=>option({name:p.name,note:p.why},false,()=>save(p))),field('Name or address',save));
  if(now.note)add(make('div','note',now.note));add(close('Not now',()=>setMeta({sleep:savedMeta().sleep||'later'})));
 }else if(now.step==='how'||now.step==='place'){
  const kind=now.kind||(dayStops().some(s=>baseKind(s)==='car')?'car':dayStops().some(s=>baseKind(s)==='station')?'train':ofDay('how')),foot=hasDays()&&hotelOf(dayView-1)||baseKind(activeStopsNow()[0])==='hotel',row=make('div','how-three');
  [['car','Car',()=>void findBases('car')],['train','Public transport',()=>void findBases('train')],['here',foot?'On foot':'Start from here',()=>void(foot?planChange(dayChange('foot')):startHere())]].forEach(([id,text,click])=>{const b=button(text,'',click);b.dataset.i=id;b.setAttribute('aria-pressed',String(kind===id||id==='here'&&kind==='foot'));row.append(b)});
  add(asked('How do you get there?',now.auto?close('Not sure yet',leaveIt):null),row);
  if(now.step==='place'){
   if(now.kind==='train')add(fromPart(make));
   add(make('div','',now.kind==='car'?'Where do you park?':'Where do you arrive?'),...now.options.map(p=>option(p,p===now.chosen,()=>{now.chosen=p;showHow()})),field('Another place',p=>{p.note=sights()[0]?upper(awayText(p,sights()[0]))+' to '+sights()[0].name:'';now.options=[p,...now.options];now.chosen=p;now.note='';how=now;showHow()}));
   if(now.chosen)add(button('Plan it this way','',async e=>{const b=e.currentTarget;b.disabled=true;const place=await ownPlace(now.chosen);if(how===now||now.auto&&b.isConnected)void planChange(dayChange(now.kind,place))}));
  }
  if(now.note)add(make('div','note',now.note));
  if(now.auto&&now.step==='how'){const end=backTo()[0];add(edge('Finish',end?end.name:sights().at(-1).name,()=>openHow({step:'finish'})))}
  if(!now.auto)add(close('Close',()=>render()));
 }else if(now.step==='finish'){
  const list=finishChoices();add(make('b','',hasDays()?'Where does this day finish?':'Where does the walk finish?'),...list.map(p=>option(p,p.on,p.pick)),field('Another place',p=>void planChange(finishChange({name:p.name,address:p.address,lat:p.lat,lon:p.lon}))));
  if(now.note)add(make('div','note',now.note));if(hasDays())add(button(stops.some(s=>baseKind(s)==='hotel')?'Change the hotel':'Go back to a hotel every day','link',()=>openHow({step:'hotel'})));add(close('Close'));
 }else if(now.step==='wait')add(make('div','',now.text));
 else if(now.step==='preview'){
  const grid=make('div','how-grid'),line=(a,b,bad)=>{if(b)grid.append(make('span','',a),make('div',bad?'guide-warn':'',b))};
  line('Start',now.start);line('Finish',now.finish);line('Order',now.order);line('Ends',now.ends);line('Late',now.late,true);
  const use=apply=>()=>{
   if(JSON.stringify(stops)!==now.was){how=null;routeActionMessage('The stops have changed. Choose again.');showHow();return}
   how=null;changeWithUndo(apply,now.title,'Planned times are worked out again.');
  };
  add(make('b','','The plan changes'),grid,button('Use the new plan','',use(now.apply)));
  if(now.keep)add(button('Keep my order of stops','secondary',use(now.keep)));
  add(close('Cancel'));
 }
}
async function stopsNear(point){
 const key=['stops',Number(point.lat).toFixed(3),Number(point.lon).toFixed(3)].join();if(foundPlaces.has(key))return foundPlaces.get(key).map(p=>({...p}));
 const at=[{latitude:Number(point.lat),longitude:Number(point.lon)}],read=data=>(data?.places||[]).map(p=>{const kinds=p.types||[],kind=STOP_KINDS.find(([t])=>kinds.includes(t))?.[1]||'',name=p.displayName?.text||'';return{name:name&&kind&&!stopKind(name)?name+' ('+kind+')':name,kind,address:p.formattedAddress||'',lat:Number(p.location?.latitude),lon:Number(p.location?.longitude),google:true}}).filter(p=>p.name&&Number.isFinite(p.lat)&&Number.isFinite(p.lon)).map(p=>({...p,away:metres(p,point)})).sort((a,b)=>a.away-b.away).filter((p,i,l)=>l.findIndex(x=>x.name===p.name)===i),ask=(includedTypes,radius,customQuery='')=>window.lwSearchPlaces({points:at,includedTypes,customQuery,radius}).then(read);
 const near=await ask(['train_station','subway_station','light_rail_station','bus_station','ferry_terminal'],2000),rail=near.filter(p=>!p.kind||p.kind==='tram');let other=near.filter(p=>p.kind&&p.kind!=='tram');
 if(!(rail[0]?.away<900))other=[...other,...(await ask(['bus_stop','transit_station'],1000).catch(()=>[])).filter(p=>p.kind&&!near.some(x=>x.name===p.name||metres(x,p)<30))].sort((a,b)=>a.away-b.away);
 const far=rail.length?[]:(await ask([],2000,'railway station').catch(()=>[])).filter(p=>p.away<40000).slice(0,other.length?1:3),list=[...rail.slice(0,3),...far,...other.slice(0,2)];if(list.length)foundPlaces.set(key,list);return list.map(p=>({...p}));
}
// Car parks and stations near the first place, from Google. Prices and free spaces are not known.
async function findBases(kind){
 const first=sights()[0],now={step:'place',kind,options:[],note:'Looking around…'};openHow(now);if(!first)return;
 const key=[kind,Number(first.lat).toFixed(3),Number(first.lon).toFixed(3)].join(),at=[{latitude:Number(first.lat),longitude:Number(first.lon)}];
 const read=data=>(data.places||[]).map(p=>({name:p.displayName?.text||'',address:p.formattedAddress||'',lat:Number(p.location?.latitude),lon:Number(p.location?.longitude),google:true})).filter(p=>p.name&&Number.isFinite(p.lat)&&Number.isFinite(p.lon)).map(p=>({...p,away:metres(p,first)})).sort((a,b)=>a.away-b.away);
 const near=list=>list.filter((p,i)=>list.findIndex(x=>x.name===p.name)===i);
 try{
  if(!foundPlaces.has(key)){
   if(!window.lwSearchPlaces)throw Error('Search is not ready yet. Write the place below.');
   const ask=body=>window.lwSearchPlaces({points:at,includedTypes:[],customQuery:'',...body}).then(read);let list;
   if(kind==='car'){
    const [parks,rides]=await Promise.all([ask({includedTypes:['parking'],radius:1500}),ask({customQuery:'park and ride',radius:2000}).catch(()=>[])]);
    list=[...near(parks.filter(p=>!parkRide(p))).slice(0,3),...near(rides.filter(p=>/park\W+(and|&)?\W*ride/i.test(p.name)&&p.away<20000)).slice(0,1).map(p=>({...p,name:parkRide(p)?p.name:p.name+' (Park and Ride)'}))];
   }else list=await stopsNear(first);
   foundPlaces.set(key,list);
  }
  now.options=foundPlaces.get(key).map(p=>({...p,note:upper(awayText(p,first))+(parkRide(p)?': leave the car, then bus or train':' to '+first.name)}));
  now.chosen=now.options[0];now.note=now.options.length?kind==='car'?'Prices and free spaces are not known here.':'':kind==='car'?'Nothing found nearby. Write the place.':'No station or stop is near. Some places need a car, a taxi or a bus on request. You can write where you arrive.';
 }catch(e){now.note=(e.message||String(e)).replace(/\.?$/,'.')+' You can write the place yourself.'}
 if(how===now)showHow();
}
function startHere(){
 openHow({step:'wait',text:'Looking where you are…'});
 if(!navigator.geolocation){openHow({step:'how',note:'This phone does not give its location.'});return}
 navigator.geolocation.getCurrentPosition(p=>{
  const point={name:'your starting point',lat:p.coords.latitude,lon:p.coords.longitude},near=sights().reduce((a,b)=>!a||metres(point,b)<metres(point,a)?b:a,null);
  if(!near)return openHow(null);
  if(footMinutes(point,near)>TOO_FAR)return openHow({step:'how',note:'The nearest stop is '+awayText(point,near)+'. How do you get there?'});
  void planChange(dayChange('here',null,point));
 },()=>openHow({step:'how',note:'The location did not come. Allow it for this site, or choose another way.'}),{enableHighAccuracy:true,timeout:15000,maximumAge:60000});
}
// How one day changes with another way of getting there. The places, set times and visited stops stay.
function dayChange(kind,place,point){
 const base=place?newBase(kind==='car'?'car':'station',place):null,n=dayN();
 return {title:base?'You start at '+base.name:point?'You start from here':'You start on foot',change:()=>{
  const own=stops.filter(s=>inDay(s)&&!moving(s)),done=own.reduce((k,s,i)=>s.visited?i+1:k,0);
  if(base){if(n)base.day=n;own.splice(done,0,base);}
  stops=[...stops.filter(s=>!inDay(s)),...own];sortIntoDays();setOfDay('how',kind);setOfDay('startAt',point||null);setOfDay('endAt',null);
  if(base||!point)setMeta({noBase:(savedMeta().noBase||[]).filter(x=>x!==n)});
 }};
}
function finishChange(end){const n=dayN(),off=(savedMeta().noBase||[]).filter(x=>x!==n);
 return {title:typeof end==='object'?'You finish at '+end.name:'Another finish',change:()=>{
  setOfDay('endAt',typeof end==='object'?end:null);setMeta({noBase:typeof end==='object'||end==='base'?off:[...off,n]});
  if(end==='last'||end==='loop'){if(n)setOfDay('finish',end);else{finishMode=end;localStorage.setItem('lw-finish-mode',end)}}
 }};
}
function finishChoices(){
 const n=dayN(),day=dayStops().filter(s=>s.skip!=='skipped'),car=day.filter(s=>baseKind(s)==='car').pop(),station=day.filter(s=>baseKind(s)==='station').pop(),hotel=hotelOf(n),end=pointOf('endAt'),off=baseOff(n),last=sights().pop(),mode=finishNow(),base=car||station||hotel,list=[];
 const pick=x=>()=>void planChange(finishChange(x)),away=p=>last?upper(awayText(last,p))+' from the last stop':'';
 if(end)list.push({name:end.name,note:away(end),on:!off,pick:()=>openHow(null)});
 if(base)list.push({name:(car?'Back to the car: ':station?'Back to the station: ':'')+base.name.replace(/^(parking|station)\s*:\s*/i,''),note:away(base)+(hotel&&base!==hotel?', then to the hotel':''),on:!off&&!end,pick:pick('base')});
 if(!car)list.push({name:'A station near the last stop',note:'For a walk that ends somewhere else',on:false,pick:()=>void stationAtEnd(last)});
 if(!base)list.push({name:'Back where you start',note:'',on:!end&&mode==='loop',pick:pick('loop')});
 list.push({name:'At the last stop',note:last?.name||'',on:!end&&(off||!base)&&mode==='last',pick:pick('last')});
 return list;
}
async function stationNear(last){
 if(!window.lwSearchPlaces)throw Error('Search is not ready yet');
 const best=(await stopsNear(last))[0];
 if(!best)throw Error('No station found nearby.');return best;
}
async function stationAtEnd(last){
 openHow({step:'wait',text:'Looking for a station…'});
 try{const best=await stationNear(last);best.name=baseTitle('station',best.name);await planChange(finishChange(await ownPlace(best)))}
 catch(e){openHow({step:'finish',note:(e.message||String(e)).replace(/\.?$/,'.')+' You can write the place yourself.'})}
}
// Tries a change and puts everything back, so that the new day can be shown before it is used.
function attempt(change,read){
 const list=stops,copies=stops.map(s=>({...s})),meta=localStorage.getItem('lw-route-meta'),mode=finishMode;
 try{change();return read()}finally{
  stops=list;list.forEach((s,i)=>{Object.keys(s).forEach(k=>delete s[k]);Object.assign(s,copies[i])});
  if(meta===null)localStorage.removeItem('lw-route-meta');else localStorage.setItem('lw-route-meta',meta);finishMode=mode;localStorage.setItem('lw-finish-mode',mode);
 }
}
// Works the day out again. A new order is shown first; without one the change is made at once and can be undone.
async function planChange({change,title}){
 const n=dayN(),was=JSON.stringify(stops),wait={step:'wait',text:'Working out the day…'};openHow(wait);
 const endOf=()=>{const last=dayStops().filter(s=>!s.skip&&!baseKind(s)&&clock(s.arrivalTime)).pop();return last?clockMs(last.arrivalTime)+stayMinutes(last)*MIN:NaN},names=()=>sights().map(s=>s.name),before=names(),endBefore=endOf();
 const task=attempt(change,orderTask);let order=task.active;
 if(sights().length>1){const nodes=orderNodes(task);let way=await footTimes(nodes).catch(()=>null);way=way||nodes.map(a=>nodes.map(b=>a===b?0:walkMinutes(a,b)));const {best,current}=solveOrder(task,way);
  // The order stays unless another one really helps.
  if(best.late<current.late-1||current.walk-best.walk>=5)order=best.order.map(i=>task.active[i]);}
 if(how!==wait)return;
 if(JSON.stringify(stops)!==was||dayN()!==n){openHow(null);return}
 const put=order=>()=>{change();stops=[...stops.filter(s=>!isAhead(s)),...order];sortIntoDays();if(n||!hasDays())tidyTimes([n])},apply=put(order);
 const next=attempt(apply,()=>{const list=names(),lead=activeStopsNow()[0],start=dayStart()||(baseKind(lead)?lead:null),ends=backTo(),at=new Map(sights().map(s=>[s,s]));let time=NaN,late='';sights().forEach(s=>{const t=clockMs(s.arrivalTime);if(hasSetTime(s)&&Number.isFinite(time)&&time>t+slackOf(s)*MIN)late=s.name+' at '+clock(s.arrivalTime);if(Number.isFinite(t))time=Math.max(t,time||0)+stayMinutes(s)*MIN});
  return {list,start:start?upper(start.name):'At the first stop',finish:ends.length?ends.map(s=>s.name).join(', then '):'At the last stop',end:endOf(),late}});
 if(next.list.join('|')===before.join('|')&&!next.late){how=null;changeWithUndo(apply,title,finishText());return}
 openHow({step:'preview',was,apply,keep:order!==task.active&&put(task.active),title,start:next.start,finish:next.finish,order:next.list.join(' → '),late:next.late&&'You may not be in time for '+next.late,ends:Number.isFinite(next.end)?'At about '+about(next.end)+(Number.isFinite(endBefore)&&Math.abs(next.end-endBefore)>=10*MIN?', now '+about(endBefore):''):''});
}
// Apple Maps is offered on Apple devices only; Google Maps opens in the browser when its app is missing.
const appleDevice=/iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent);
let mapsApp=appleDevice&&localStorage.getItem('lw-maps-app')==='apple'?'apple':'google';
function mapsAppName(){return mapsApp==='apple'?'Apple Maps':'Google Maps'}
function showMapsApp(){
 document.getElementById('mapsAppChoice').style.display=appleDevice?'block':'none';
 document.getElementById('mapsAppGoogle').setAttribute('aria-pressed',String(mapsApp==='google'));
 document.getElementById('mapsAppApple').setAttribute('aria-pressed',String(mapsApp==='apple'));
 showMapsLink();
}
// On a phone a plain link hands over to the maps app and leaves this page as it is; a link to a
// new window leaves an empty one behind. On a computer the map opens beside the app.
const touchDevice=/iPhone|iPad|iPod|Android/.test(navigator.userAgent)||(/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1);
function externalLink(link,url){link.href=url;if(!touchDevice){link.target='_blank';link.rel='noopener';}return link}
function showMapsLink(){
 const link=document.getElementById('openMapsButton'),active=activeStopsNow(),end=loopEnd();
 link.textContent=mapsAppName()+' ↗';link.style.display=active.length?'':'none';
 // On foot only as far as the first ride: the rest is another area.
 const morning=dayStart(),chain=dayChain(),from=morning&&active.length&&isGap(morning,active[0])?1:0,cut=chain.findIndex((s,i)=>i>from&&isGap(chain[i-1],s));
 if(active.length)externalLink(link,directionsUrl(chain.slice(from,cut<0?undefined:cut)));
}
function setMapsApp(app){mapsApp=app==='apple'?'apple':'google';localStorage.setItem('lw-maps-app',mapsApp);showMapsApp();render();}
// With one point, both apps start from the current location.
function directionsUrl(points,mode='walking'){
 const last=points[points.length-1],first=points.length>1?points[0]:null,middle=points.slice(1,-1);
 if(mapsApp==='apple'){
  const at=s=>encodeURIComponent(s.lat+','+s.lon);
  return 'https://maps.apple.com/directions?'+(first?'source='+at(first)+'&':'')+middle.map(s=>'waypoint='+at(s)+'&').join('')+'destination='+at(last)+'&mode='+mode;
 }
 // By position: Google looks an address up anew and can find a namesake in another county.
 const place=s=>encodeURIComponent(s.lat+','+s.lon);
 return 'https://www.google.com/maps/dir/?api=1'+(first?'&origin='+place(first):'')+'&destination='+place(last)+(middle.length?'&waypoints='+encodeURIComponent(middle.map(s=>s.lat+','+s.lon).join('|')):'')+'&travelmode='+mode;
}
function finishText(){
 if(!stops.length)return finishNow()==='loop'?'The walk will return to its start.':'The walk will finish at the last stop.';
 const end=loopEnd(),active=activeStopsNow();
 if(end)return 'The walk returns to “'+end.name+'”.';
 return active.length?'The walk finishes at “'+active[active.length-1].name+'”.':'No stops left to visit.';
}
// Where a new stop adds the least walking. legs(a,b) returns the distance between two stops.
function cheapestInsertIndex(newStop,active,legs){
 if(!active.length)return stops.length;
 const end=loopEnd()||(finishNow()==='loop'?walkStart():null),n=active.length;let best=n,bestExtra=Infinity;
 // In a loop that has not started yet, the first stop stays the start.
 for(let pos=end&&end===active[0]?1:0;pos<=n;pos++){
  const before=pos>0?active[pos-1]:null,after=pos<n?active[pos]:end;
  const extra=(before?legs(before,newStop):0)+(after?legs(newStop,after):0)-(before&&after?legs(before,after):0);
  if(Number.isFinite(extra)&&extra<bestExtra){bestExtra=extra;best=pos;}
 }
 if(best<n){const index=stops.indexOf(active[best]);if(index>=0)return index;}
 const last=stops.indexOf(active[n-1]);return last<0?stops.length:last+1;
}
function save(){sortIntoDays();localStorage.setItem("lw-stops",JSON.stringify(stops));render();route();window.lwTripBar?.()}
function plannerMessage(message){document.getElementById('plannerStatus').textContent=message}
// The plan stays, the wishes are added to it. Homes and hotels go out without a name and only roughly on the map.
function fitPrompt(list,wishes){
 const at=s=>baseKind(s)==='hotel'?{name:'The place where we sleep',lat:Number(Number(s.lat).toFixed(2)),lon:Number(Number(s.lon).toFixed(2))}:{name:s.name,lat:Number(Number(s.lat).toFixed(4)),lon:Number(Number(s.lon).toFixed(4))};
 const days=hasDays()?dayPlan.filter(d=>list.some(s=>s.day===d.n)):[{n:1,date:savedMeta().date,startTime:savedMeta().startTime}],now=onTheWalk()&&walkBegun();
 return `Here is our plan${savedMeta().city?' for '+savedMeta().city:''}. Keep every stop of it and fit our wishes in.
Today is ${dayKey()}.${now?' We are on the way now, it is '+timeText(Date.now())+'. Places we have already visited are not in the list.':''} Do not ask me questions.

Our plan:
${days.map(d=>'Day '+d.n+(d.date?', '+String(d.date).slice(0,10):'')+(clock(d.startTime)?', from '+clock(d.startTime):'')+'\n'+list.map((s,i)=>({s,i})).filter(({s})=>!hasDays()||s.day===d.n).map(({s,i})=>(i+1)+'. '+JSON.stringify({...at(s),arrivalTime:clock(s.arrivalTime)||undefined,visitMinutes:Number(s.visitMinutes)||undefined,fixedTime:hasSetTime(s)||undefined})).join('\n')).join('\n')}

${ticketFacts()}
Wishes:
${wishes.map((w,i)=>(i+1)+'. '+w.title.replace(/\s+/g,' ')).join('\n')}

Reply with ONE JSON code block and nothing else: no introduction, no explanation, no pictures, no maps, no tables, no links, no citations.

{"stops":[{"keep":1,"day":1,"arrivalTime":"10:30","best":{"from":"16:00","to":"16:45","sun":"sunset","why":"Lights on the river"}},{"wish":[1],"day":1,"name":"Name","address":"Full address, city, country","lat":0.0,"lon":0.0,"arrivalTime":"12:00","visitMinutes":45,"indoors":true,"meal":false,"kind":"museum","openingHours":"Opening hours for this date","notes":"What to see first, ticket. One or two short sentences","best":{"from":"16:00","to":"16:45","sun":"sunset","why":"Lights on the river"},"what":"The part of the wish this place is for","options":[{"name":"Another place for the same","address":"Full address, city, country","lat":0.0,"lon":0.0,"visitMinutes":45,"openingHours":"","why":"How it is different, in a few words"}]}],"left":[{"wish":2,"why":"Why it does not fit, in a few words"}]}

Rules: put every stop of our plan in stops exactly once, by its number in keep, on the same day as now. You may change the order and the times inside a day, but never a time marked fixedTime, and do not make our visits shorter. Try to fit every wish: turn it into one real place, open on that date, as close as possible to the way of one of our days. One place may cover several wishes. One wish may hold several things, like “a theatre and a toy shop”: then make a stop for each of them, all with the number of that wish, and say in what which part it is for. The wishes may be in any language and with spelling mistakes: read them as they were meant. A wish may also be vague or only half remembered: think what we most likely mean, take the best real place for it, and give 2 or 3 clearly different others in options, all close to our way, so that we can choose. For a wish that names one exact place leave options empty. When a stop of our plan already covers a wish, add the number of the wish to that stop, like {"keep":3,"wish":[2]}. Put a wish in left only when it really does not fit, and say why. Write notes, what and why in ${langName(guideLang())}. Add nothing that we did not wish for. Use real distances and walking times, and check opening hours; if you could not check them, say so in notes and never invent details. kind is what the place is: museum, castle, church, show, food, shop, park, outside, fun or sight. Every new stop has lat and lon. ${BEST_RULE} List the stops day by day in the order we visit them.`}
// Copies at once, so the text is ready before ChatGPT opens.
function copyNow(text){
 const box=document.createElement('textarea');box.value=text;box.readOnly=true;box.style.cssText='position:fixed;top:0;left:0;opacity:0;font-size:16px';document.body.appendChild(box);
 box.select();box.setSelectionRange(0,text.length);let done=false;try{done=document.execCommand('copy')}catch(e){}box.remove();return done;
}
