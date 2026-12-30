// ---- The weather on the day of the walk, early enough to think of another plan ----
function weatherWanted(){if(manyDays()||onWalkScreen()||walkBegun()||!stops.some(isAhead)||!routeMeta().date)return false;const offset=Date.parse(routeMeta().date)-Date.parse(dayKey());return offset>=0&&offset<=8*86400000}
// When we are outside on this plan: the way between places and the places in the open air. A museum in the rain is no trouble.
function outsideTimes(plan,offset){
 const out=[];let before=dayStart(),free=null;const leg=(to,at)=>{if(!before)return;const ride=rideOf(before,to),m=ride?ride.outside:wayTime(before,to),from=free??at-m*MIN;out.push([from+offset,from+offset+m*MIN])};
 plan.rows.forEach(({s,time})=>{leg(s,time);free=time+stayMinutes(s)*MIN;if(!baseKind(s)&&isOutdoors(s))out.push([time+offset,free+offset]);before=s});if(!manyDays())backTo().forEach(h=>{leg(h,free);free=(free||0)+wayTime(before,h)*MIN;before=h});
 return out.map(([a,b])=>[Math.max(a,Date.now()),b]).filter(([a,b])=>b>a);
}
const outsideIn=(out,a,b)=>out.reduce((n,[x,y])=>n+Math.max(0,Math.min(b,y)-Math.max(a,x)),0)/MIN,soakedIn=out=>wetHours().reduce((n,h)=>n+outsideIn(out,h.t,h.t+HOUR),0);
// A later start with a dry way, when the forecast by the hour knows one and no place is lost by it.
function dryStart(plan,offset,soaked){
 const last=(forecast.hours||[]).at(-1)?.t+HOUR,date=routeMeta().date||'';if(soaked<20||!canPlan()||walkOn()||walkBegun()||document.body.classList.contains('simple'))return null;
 const list=plan.rows.map(r=>r.s),count=p=>({shut:p.rows.filter(r=>hoursTrouble(r.s,r.time,date)).length,late:p.rows.filter(r=>r.late).length,best:p.rows.filter(r=>{const x=!hasSetTime(r.s)&&!baseKind(r.s)&&bestTime(r.s,date),m=dayMin(r.time);return x&&m>=x.from-10&&m<=x.to}).length}),now=count(plan);
 const begin=Math.ceil(Math.max(clockMs(startOfDay()),offset?0:Date.now())/(30*MIN))*30*MIN;
 for(let t=begin;t<=clockMs(startOfDay())+5*HOUR;t+=30*MIN){
  if(t<=clockMs(startOfDay()))continue;const start=timeText(t),p=planTimes(start,list),c=count(p);if(p.over||p.end>Math.max(plan.end,clockMs('21:00'))||p.end+offset>last)break;if(c.shut>now.shut||c.late>now.late||c.best<now.best)continue;
  const out=outsideTimes(p,offset),wet=soakedIn(out);if(wet<=Math.min(10,soaked*.25)){const seen=forecast.hours.filter(h=>outsideIn(out,h.t,h.t+HOUR)>0),sun=seen.filter(h=>/^(clearsky|fair|partlycloudy)/.test(h.sky)).length>=seen.length/2;return {start,sun}}
 }
 return null;
}
function dayWeather(){
 if(!forecast||!weatherWanted())return null;const offset=Date.parse(routeMeta().date)-Date.parse(dayKey()),plan=planTimes(startOfDay()),rows=plan.rows.filter(r=>!baseKind(r.s));if(!rows.length)return null;
 let begin=rows[0].time+offset;const end=Math.min(plan.end,clockMs('00:00')+86400000)+offset;if(begin<Date.now())begin=Date.now();if(end<=begin)return null;
 const hours=(forecast.hours||[]).filter(h=>h.t+60*MIN>begin&&h.t<end),exact=hours.length&&hours.at(-1).t+60*MIN>=end-60*MIN,parts=exact?hours:[...hours,...(forecast.later||[]).filter(h=>h.t+6*HOUR>begin&&h.t<end)];if(!parts.length)return null;
 const out=outsideTimes(plan,offset),long=exact?60*MIN:6*HOUR,met=h=>outsideIn(out,h.t,h.t+long),all=parts.filter(h=>h.mm>=(exact?.2:.5)),soaked=exact?soakedIn(out):0,hits=(exact?soaked>=10:all.some(h=>met(h)>=20))?all.filter(h=>met(h)>0):[],wet=hits.length?all.filter(h=>h.t>=hits[0].t):[];
 const temps=parts.map(h=>h.temp).filter(Number.isFinite),winds=parts.filter(h=>h.wind>=WINDY&&met(h)>0),wind=Math.max(0,...winds.map(h=>h.wind)),words=[];
 if(wet.length)words.push(exact?rainWords(wet,begin):(wet.some(h=>/snow/.test(h.sky))?'Snow':'Rain')+' is likely'+(wet.length<parts.length?(h=>h<11?' in the morning':h<16?' in the afternoon':' in the evening')(new Date(Math.max(begin,wet[0].t)).getHours()):''));
 if(parts.some(h=>/thunder/.test(h.sky)&&met(h)>0))words.push('Thunder is possible');
 if(winds.length)words.push((wind>=STORMY?'Very windy':'Windy')+(exact&&winds[0].t>begin?' from about '+timeText(winds[0].t):'')+', up to '+kmh(wind)+' km/h');
 const bad=words.length>0,low=Math.round(Math.min(...temps)),high=Math.round(Math.max(...temps)),total=out.reduce((n,[a,b])=>n+(b-a)/MIN,0);if(!bad)words.push(all.length?(exact?'Dry':'Probably dry')+' while you are outside':'Dry');if(temps.length)words.push(low===high?low+'°C':low+' to '+high+'°C');
 const hit=(h,r)=>h.t+long>r.time+offset&&h.t<r.time+offset+stayMinutes(r.s)*MIN,outside=bad?rows.filter(r=>isOutdoors(r.s)&&[...wet,...winds].some(h=>hit(h,r))).map(r=>r.s):[],snow=wet.some(h=>/snow|sleet/.test(h.sky)),what=snow?'snow':'rain';
 const long2=soaked>=60&&soaked>=total*.7,walk=wet.length&&exact?long2?'Most of the walk is in the '+what+', about '+longText(soaked)+' outside.':'You are outside in the '+what+' for about '+longText(soaked)+'.':'',later=walk?dryStart(plan,offset,soaked):null;
 return {text:words.join('. ').replace(/\. (?=-?\d)/,', ')+'.',walk,later,date:routeMeta().date,bad,low,high,snow,rain:wet.length>0,windy:winds.length>0,outside,early:!exact,near:offset<=2*86400000,sky:parts.filter(h=>/^(clearsky|fair)/.test(h.sky)).length<parts.length/2?'cloud':parts.filter(h=>/_night/.test(h.sky)).length>parts.length/2?'moon':'sun'};
}
const startLater=w=>setWhen(w.date,w.later.start,laterWords(w));
function showWeather(root,make){
 const w=dayWeather();if(!w)return;const box=make('div','when-weather'),line=make('div',w.bad?'when-warn':'note',w.text);box.append(line);if(w.walk)box.append(make('div','note',w.walk));
 if(w.later){const go=make('button','secondary','Start at '+w.later.start);go.id='dryStart';go.onclick=()=>startLater(w);box.append(make('div','note',laterWords(w)),go)}
 if(w.outside.length)box.append(make('div','note','Outside then: '+names(w.outside)+'.'));if(w.early)box.append(make('div','note','An early forecast, it can still change.'));
 const row=make('div','when-weather-row');if(w.bad){const hide=make('button','link','Where to hide');hide.id='whereToHide';hide.onclick=()=>{if(w.rain&&w.near)void checkRain();else openPlanB(w.outside[0]||null)};row.append(hide)}
 const by=externalLink(make('a','note','Forecast: MET Norway'),'https://api.met.no/doc/License');row.append(by);box.append(row);root.append(box);
}
// On the way only the wind of the next hours is worth a word; the rain has its own message.
function windText(){const now=Date.now(),next=(forecast?.hours||[]).filter(h=>h.t+60*MIN>now&&h.t<now+3*HOUR&&h.wind>=WINDY);return next.length?(Math.max(...next.map(h=>h.wind))>=STORMY?' Very windy':' Windy')+(next[0].t>now?' from about '+timeText(next[0].t):' now')+', up to '+kmh(Math.max(...next.map(h=>h.wind)))+' km/h.':''}
// Minutes outside in the rain: outdoor stops and the walks between stops.
function rainExposure(from,offset,{list=from.list,indoors=null}={}){
 let total=0;const wetStops=[],wetWalks=[];
 const stay=(stop,a,b)=>{if(stop===indoors||!isOutdoors(stop))return;const n=forecastWet(a,b,offset);total+=n;if(n>=10)wetStops.push({stop,at:a,minutes:n})};
 if(from.current)stay(from.current,Math.max(Date.now(),from.since),from.free);
 let previous=from.current;
 timeline(from,{list}).forEach(row=>{const ride=rideOf(previous,row.stop),n=forecastWet(row.left,row.eta,offset)*(ride?Math.min(1,ride.outside/ride.minutes):1);total+=n;if(n>=10)wetWalks.push({stop:row.stop,from:previous,at:row.left,minutes:(row.eta-row.left)/MIN});stay(row.stop,row.begin,row.leave);previous=row.stop;});
 return {total,wetStops,wetWalks};
}
// Reorders what is left, from where the person is now, to keep outdoor stops and long walks out of
// the rain. It starts from the planned order and changes it only while each change is worth it.
function replanAroundRain(from,offset,fine){
 const list=from.list,walking=order=>timeline(from,{list:order}).reduce((n,r)=>n+r.eta-r.left,0)/MIN,usual=walking(list);
 const measure=order=>{
  const extra=walking(order)-usual;let swapped=0;
  for(let a=0;a<order.length;a++)for(let b=a+1;b<order.length;b++)if(list.indexOf(order[a])>list.indexOf(order[b]))swapped++;
  const score=rainExposure(from,offset,{list:order}).total;return {order,extra,score,cost:score+Math.max(0,extra)*.8+swapped*1.5};
 };
 let best=measure(list);
 for(let round=0;round<12;round++){
  let better=null;
  best.order.forEach((stop,i)=>{if(hasSetTime(stop))return;const rest=best.order.filter(s=>s!==stop);
   for(let j=0;j<=rest.length;j++){if(j===i)continue;const next=measure([...rest.slice(0,j),stop,...rest.slice(j)]);if(next.extra<=25&&next.cost<(better||best).cost-1&&fine(timeline(from,{list:next.order})))better=next;}});
  if(!better)break;best=better;
 }
 if(best.order===list)return null;
 // The stops that really moved: everything outside the longest run that kept its order.
 const keep=[];
 best.order.forEach((s,i)=>{let run=[s];for(let k=0;k<i;k++)if(list.indexOf(best.order[k])<list.indexOf(s)&&keep[k].length+1>run.length)run=[...keep[k],s];keep.push(run)});
 const stay=keep.reduce((a,b)=>b.length>a.length?b:a,[]);
 return {...best,moved:best.order.filter(s=>!stay.includes(s))};
}
function rainOptions(from,offset,now){
 const options=[],list=from.list,fine=rows=>{const before=timeline(from);return rows.every(({stop})=>!hasSetTime(stop)||!isLate(stop,lateBy(rows,stop))||isLate(stop,lateBy(before,stop)))};
 const plan=replanAroundRain(from,offset,fine);
 if(plan&&plan.score<=now.total-15){
  const {order,moved}=plan,only=moved.length===1?moved[0]:null,after=only&&order[order.indexOf(only)-1];
  options.push({id:'move',name:!only?'Replan the rest of the walk':after?'Visit '+only.name+' after '+after.name:'Go to '+only.name+' first',
   note:(only?'':moved.length+' stops change places, none is dropped. ')+(plan.extra>=3?'About '+Math.round(plan.extra)+' min more walking':'About the same walking'),minutes:plan.score,rows:timeline(from,{list:order}),moved,
   apply:()=>{const slots=stops.map((s,i)=>list.includes(s)?i:-1).filter(i=>i>=0),next=[...stops];slots.forEach((slot,k)=>{next[slot]=order[k]});stops=next;}});
 }
 const worst=now.wetStops.filter(w=>w.stop!==from.current&&!hasSetTime(w.stop)).sort((a,b)=>b.minutes-a.minutes)[0];
 if(worst)options.push({id:'planb',name:'Plan B: go indoors',note:'Instead of '+worst.stop.name+': gallery, shops, café…',stop:worst.stop,minutes:rainExposure(from,offset,{indoors:worst.stop}).total});
 else options.push({id:'planb',name:'Plan B: go indoors',note:'Wait for it to stop: gallery, shops, café…',stop:null,minutes:null});
 const first=now.wetWalks[0];
 if(options.length<2&&onTheWalk()&&first&&first.stop===stops.find(isAhead))options.push({id:'ride',name:'Take transport to '+first.stop.name,note:'Check if it is faster too',minutes:Math.max(0,now.total-first.minutes)});
 options.push({id:'keep',name:'Keep the route',note:'Take an umbrella',minutes:now.total});
 return options;
}
function rainTitle(from,rows,offset){
 const begin=from.current?Date.now():rows[0]?.left??Date.now(),end=rows.length?rows[rows.length-1].leave:from.free,wet=wetHours().filter(h=>h.t+60*MIN>begin+offset&&h.t<end+offset);
 if(!wet.length)return '';
 return rainWords(wet,begin+offset);
}
function showRain(){if(rainAsked)document.getElementById('mealCard').innerHTML='';
 const root=document.getElementById('rainCard'),clear=()=>{if(root.firstChild)root.innerHTML='';rainShown=''};
 // One card at a time; missing a set time matters more than the rain.
 if(document.getElementById('passedCard').firstChild||document.getElementById('lateCard').firstChild||document.getElementById('planCard').firstChild||((mealAsked||!walkBegun())&&!rainAsked&&document.getElementById('mealCard').firstChild)||!rainWanted()||!forecast){clear();return}
 const offset=walkOffset(),list=activeStopsNow(),start=clockMs(routeMeta().startTime),from=whereNow()||{point:null,free:Number.isFinite(start)?start:Date.now(),current:null,list};
 if(!forecast.hours.some(h=>h.t+60*MIN>from.free+offset)){clear();return}
 const now=rainExposure(from,offset),rows=timeline(from),title=rainTitle(from,rows,offset);
 let muted=null;try{muted=JSON.parse(localStorage.getItem('lw-rain-ok')||'null')}catch(e){}
 const quiet=now.total<20||!title||(muted?.day===dayKey()&&now.total<=muted.minutes+20);
 if(quiet){clear();if(rainAsked){rainAsked=false;if(now.total<20)routeActionMessage(title?title+'. You are mostly indoors or done by then.':'No rain is expected during this walk.');}return}
 const options=rainOptions(from,offset,now);if(!options.some(o=>o.id===rainPicked))rainPicked=options[0].id;
 const picked=options.find(o=>o.id===rainPicked),round=n=>Math.round(n/5)*5;
 const sign=JSON.stringify([title,rainPicked,options.map(o=>[o.name,o.note,o.minutes==null?'':round(o.minutes)]),now.wetStops.map(w=>w.stop.name+about(w.at)),now.wetWalks.map(w=>w.stop.name)]);
 if(sign===rainShown)return;rainShown=sign;root.innerHTML='';
 const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e},button=(text,cls,click)=>{const b=make('button',cls,text);b.type='button';b.onclick=click;return b},again=()=>{rainShown='';showRain()};
 const card=make('div','planner');card.append(make('b','late-title',title),make('div','note','With this route you spend about '+round(now.total)+' min outside in it.'));
 const facts=make('div','rain-facts');
 now.wetStops.slice(0,2).forEach(w=>{const line=make('div','',w.stop.name+' at about '+about(w.at)+(MUDDY.test(w.stop.name)?': outdoors, paths may be muddy ':': outdoors '));line.appendChild(button('It\'s indoors','link',()=>{rememberPlace(w.stop,true);again()}));facts.appendChild(line)});
 now.wetWalks.slice(0,2).forEach(w=>facts.appendChild(make('div','',Math.round(w.minutes)+' min walk to '+w.stop.name+' at about '+about(w.at))));
 card.appendChild(facts);
 options.forEach(o=>{const b=button('','late-option',()=>{rainPicked=o.id;again()});b.setAttribute('aria-pressed',String(o===picked));const text=make('span','late-name',o.name);text.appendChild(make('small','',o.note));const time=make('span','late-time',o.minutes==null?'':'~'+round(o.minutes)+' min');if(o.minutes!=null)time.appendChild(make('small',o.id==='keep'?'bad':'','in the rain'));b.append(text,time);card.appendChild(b)});
 if(picked.rows){const route=make('div','late-route');picked.rows.slice(0,6).forEach(r=>{const line=make('div','');line.append(make('span','','~'+about(r.eta)),make(picked.moved.includes(r.stop)?'b':'span','',r.stop.name));route.appendChild(line)});if(picked.rows.length>6)route.appendChild(make('div','','and '+(picked.rows.length-6)+' more'));card.appendChild(route);}
 const go=button({move:'Change the route',planb:'Choose a plan B',ride:'Compare with transport',keep:'Keep the route'}[picked.id],'',()=>{
  if(picked.id==='move')changeWithUndo(picked.apply,'Route changed','About '+round(picked.minutes)+' min in the rain instead of '+round(now.total)+'.');
  else if(picked.id==='planb')openPlanB(picked.stop);
  else if(picked.id==='ride'){closeSheet();planOpen=false;render();checkTransport();document.getElementById('visitProgress').scrollIntoView({behavior:'smooth',block:'center'});}
  else{localStorage.setItem('lw-rain-ok',JSON.stringify({day:dayKey(),minutes:now.total}));rainAsked=false;clear();}
 });go.style.cssText='width:100%;margin-top:10px';card.appendChild(go);
 if(onTheWalk()&&!(herePoint&&Date.now()-herePoint.at<5*MIN)){const row=make('div','late-links');row.appendChild(button('Use my location','link',locateForTimes));card.appendChild(row);}
 const credit=make('div','note rain-credit','Forecast for the area, by the hour: '),link=externalLink(make('a','','MET Norway, CC BY 4.0'),'https://api.met.no/doc/License');credit.appendChild(link);card.appendChild(credit);
 root.appendChild(card);
}
async function checkRain(){
 if(manyDays()){routeActionMessage('Choose a day above the map first.');return}
 if(!stops.some(isAhead)){routeActionMessage('Add a stop first.');return}
 const offset=walkOffset();
 if(offset>=0&&offset<=2*86400000){
  rainAsked=true;mealAsked=false;forecastRetry=0;localStorage.removeItem('lw-rain-ok');rainShown='';
  await loadForecast();if(forecast)showRain();
  // Stays on while the sheet is open, so that a route without a date keeps its answer.
  if(document.getElementById('rainCard').firstChild){openSheet();return}
  rainAsked=false;
  if(!forecast)routeActionMessage('The forecast is not available right now.');
 }
 openPlanB();
}
// ---- Plan B: somewhere dry nearby ----
let planB=null; // {stop, point, near, found}: stop is the one to replace, or null to go there before the next stop
function openPlanB(stop=null){
 const next=stops.find(isAhead),here=herePoint&&Date.now()-herePoint.at<5*MIN?herePoint:null,place=stop||here||next;
 if(!place){routeActionMessage('Add a stop first.');return}
 planB={stop,next,point:{lat:Number(place.lat),lon:Number(place.lon)},near:stop?stop.name:here?'you':next.name,found:new Map()};
 planChoices();document.getElementById('rainCard').innerHTML='';document.getElementById('mealCard').innerHTML='';mealShown='';rainShown='';
 openSheet();
}
function planBack(plan){planB=plan;plan.meal?mealChoices():planChoices()}
function closePlanB(){if(planB?.root)planB.root.innerHTML='';mealShown='';planB=null;document.getElementById('planCard').innerHTML='';refreshTimes();}
// back: the round button at the top left, in the look of the buttons on the main screen.
function backIcon(card,back){
 const b=document.createElement('button');b.type='button';b.className='back-icon';b.setAttribute('aria-label','Back');b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';b.onclick=back;card.classList.add('has-back');card.prepend(b);
}
function planBox(title,note,back){
 const root=planB?.root||document.getElementById('planCard'),card=document.createElement('div'),b=document.createElement('b'),n=document.createElement('div');
 root.innerHTML='';card.className='planner';b.className='late-title';b.textContent=title;n.className='note';n.textContent=note;card.append(b,n);if(back)backIcon(card,back);root.appendChild(card);return card;
}
function planLinks(card,...links){
 const row=document.createElement('div');row.className='late-links';
 links.forEach(([text,click])=>{const b=document.createElement('button');b.type='button';b.className='link';b.textContent=text;b.onclick=click;row.appendChild(b)});card.appendChild(row);
}
function planChoices(){
 const card=planBox('Plan B: what do you feel like?',(planB.stop?'Instead of '+planB.stop.name+', ':'')+(planB.stop?'close to it':'Close to '+planB.near)+' and under a roof.');
 const grid=document.createElement('div');grid.className='plan-grid';
 PLAN_B.forEach(([name,types])=>{const b=document.createElement('button');b.type='button';b.className='secondary';b.textContent=name;b.onclick=()=>void planSearch(name,types);grid.appendChild(b)});
 const known=document.createElement('div');known.className='known';card.append(known,grid);void planKnown(planB,known);
}
// No request to Google for these. Hours are not known, so it says to check them.
async function planKnown(plan,box){
 if(!plan.known)try{plan.known=await window.lwKnownPlaces?.([plan.point],1100)||[]}catch(e){plan.known=[]}
 if(planB!==plan||!box.isConnected)return;const list=plan.known.filter(p=>p?.name&&kindRow(MAP_KINDS[p.type])?.[3]&&notInRoute(p)).slice(0,3);if(!list.length)return;
 const head=document.createElement('b'),more=document.createElement('div');head.textContent='Known places close by';more.className='note';more.textContent='Or search Google for';more.style.margin='14px 0 8px';box.append(head);
 list.forEach(p=>{
  const row=document.createElement('div'),text=document.createElement('div'),name=document.createElement('div'),about=document.createElement('small'),go=document.createElement('button'),kind=kindRow(MAP_KINDS[p.type]);row.className='extra-place';name.className='name';name.textContent=p.name;
  about.textContent=[kind[1]+' '+kind[2],'about '+Math.max(1,Math.round(metres(plan.point,p)*1.3/75))+' min on foot','check opening hours'].join(' · ');text.append(name,about);
  go.type='button';go.className='secondary';go.textContent=plan.stop?'Swap':'Go';go.setAttribute('aria-label',plan.stop?'Go to '+p.name+' instead of '+plan.stop.name:'Go to '+p.name+' first');
  go.onclick=()=>{if(plan.stop&&!stops.includes(plan.stop)){closePlanB();return}const place=planPlace(p,0),[group,type]=p.type.split('=');rememberType(place,group,type);rememberExact(place);keepIn('lw-osm',placeKey(place),p.osm);planB=plan;takePlanB(p)};
  row.append(text,go);box.append(row);
 });
 box.append(more);
}
async function planSearch(name,types){
 const plan=planB;let places=plan.found.get(name);
 if(!places){
  planBox(name,'Looking for places near '+plan.near+'…',()=>planBack(plan));
  try{
   if(!window.lwSearchPlaces)throw Error('Sign in to search for places');
   const data=await window.lwSearchPlaces({points:[{latitude:plan.point.lat,longitude:plan.point.lon}],radius:1000,includedTypes:types,customQuery:''});
   // Plan B is for bad weather, so every minute outside counts twice there. Hours that nobody confirms are a small minus.
   const arrival=new Date(planArrival(plan)),worth=x=>placeWorth(x.p,x.walk,plan.meal?1:2)-(x.open?0:.1);
   places=(data.places||[]).map(p=>({p,lat:p.location?.latitude,lon:p.location?.longitude,name:p.displayName?.text,open:lwPlaceOpenAt(p,arrival)}))
    .filter(x=>x.name&&Number.isFinite(x.lat)&&Number.isFinite(x.lon)&&x.open!==false&&(!x.p.businessStatus||x.p.businessStatus==='OPERATIONAL')&&!stops.some(s=>haversine(Number(s.lat),Number(s.lon),x.lat,x.lon)<45))
    .map(x=>({...x,walk:haversine(plan.point.lat,plan.point.lon,x.lat,x.lon)*1.3/75}))
    .sort((a,b)=>worth(b)-worth(a));
   plan.found.set(name,places);
  }catch(e){
   if(planB!==plan)return;
   planBox(name,'Search failed: '+(e.message||e)+'.',()=>planBack(plan));return;
  }
 }
 if(planB===plan)planResults(name,places,plan.meal?3:4);
}
// Which found place comes first. The stars decide; a minute or two on foot does not, a long walk costs some of them: ten more minutes are worth a third of a star.
// A few votes say little, so their stars are pulled towards an ordinary place. 4.7 of 900 people is better than 5.0 of three.
function placeWorth(p,walk,dear=1){const n=p.userRatingCount||0,stars=p.rating?(p.rating*n+4.1*60)/(n+60):3.9;return stars-(Math.max(0,walk-3)*.035+walk*.002)*dear}
const votes=n=>n>=1000?Math.round(n/1000)+'k':String(n);
function planArrival(plan){if(plan.meal)return plan.arrive??plan.meal.at+walkOffset();const from=plan.stop&&whereNow(),row=from&&timeline(from).find(r=>r.stop===plan.stop);return (row?row.eta:Date.now())+walkOffset()}
function planResults(name,places,count){
 const plan=planB;
 if(plan.stop&&!stops.includes(plan.stop)){closePlanB();return}
 const card=planBox(name,places.length?'The best close to '+plan.near+'.':'Nothing suitable within a 15 min walk of '+plan.near+'.',()=>planBack(plan));
 places.slice(0,count).forEach(x=>{
  const row=document.createElement('div'),info=document.createElement('div'),title=document.createElement('div'),meta=document.createElement('div'),go=document.createElement('button');
  row.className='plan-row';info.className='info';title.className='name';title.textContent=x.name;meta.className='addr';
  meta.textContent=['about '+Math.max(1,Math.round(x.walk))+' min on foot',x.p.rating?'★ '+x.p.rating.toFixed(1)+(x.p.userRatingCount?' ('+votes(x.p.userRatingCount)+')':''):'',x.open?'open then':'check opening hours'].filter(Boolean).join(' · ');
  go.type='button';go.className='secondary';go.textContent=plan.meal?'Add':plan.stop?'Swap':'Go';go.setAttribute('aria-label',(plan.meal?'Add '+x.name+' to the route':plan.stop?'Go to '+x.name+' instead of '+plan.stop.name:'Go to '+x.name+' first'));go.onclick=async()=>{planB=plan;go.disabled=true;go.textContent='Adding…';const own=await ownPlace({name:x.name,lat:x.lat,lon:x.lon,google:true});if(!go.isConnected)return;planB=plan;plan.meal?takeMeal({...x,...own}):takePlanB({...x,...own})};
  info.append(title,meta);row.append(info,go);card.appendChild(row);
 });
 const links=plan.added?[['Close',closePlanB]]:[];if(places.length>count)links.unshift(['More',()=>planResults(name,places,count+4)]);
 if(links.length)planLinks(card,...links);
}
function planPlace(x,minutes){return {name:x.name,address:x.name,lat:x.lat,lon:x.lon,openingHours:'',visitMinutes:minutes,visited:false}}
function takePlanB(x){
 const {stop,next}=planB,place=planPlace(x,x.stay||stop?.visitMinutes||45);
 rememberPlace(place,true);
 const before=stops.includes(stop)?stop:stops.includes(next)?next:null;
 planB=null;document.getElementById('planCard').innerHTML='';
 changeWithUndo(()=>{stops.splice(before?stops.indexOf(before):stops.length,0,place);if(stop)stop.skip='skipped';},stop?'Plan B: '+x.name:'Next: '+x.name,stop?stop.name+' is skipped. You can put it back from the list.':'Then on to '+(before?.name||'the rest of the walk')+'.');
}
