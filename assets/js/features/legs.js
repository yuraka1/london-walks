// ---- Walk or transport to the next stop ----
let transport=null; // {stop, node}: the answer stays in the card while the list is redrawn
async function walkFrom(point,stop){
 try{
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);
  try{
   const minutes=Number((await askWalkServer('route',{locations:[{lat:point.lat,lon:point.lon},{lat:Number(stop.lat),lon:Number(stop.lon)}],costing:'pedestrian',units:'kilometers'},{signal:controller.signal})).trip?.summary?.time)/60;if(Number.isFinite(minutes))return minutes;
  }finally{clearTimeout(timer);}
 }catch(e){}
 return walkMinutes(point,stop);
}
// The journey that arrives first, counted from now, so that waiting is included.
async function fastestJourney(point,stop,at=0){
 const start=at?Date.parse(new Date(at).toLocaleString('sv-SE',{timeZone:'Europe/London'}).replace(' ','T')+'Z'):0,when=start?new Date(start).toISOString():'';
 const url='https://api.tfl.gov.uk/Journey/JourneyResults/'+encodeURIComponent(point.lat+','+point.lon)+'/to/'+encodeURIComponent(stop.lat+','+stop.lon)+'?mode=walking%2Cbus%2Ctube%2Coverground%2Cdlr%2Celizabeth-line&journeyPreference=leasttime'+(when?'&date='+when.slice(0,10).replace(/-/g,'')+'&time='+when.slice(11,16).replace(':','')+'&timeIs=Departing':'');
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
 try{
  const r=await fetch(url,{signal:controller.signal});if(!r.ok)throw Error('TfL HTTP '+r.status);
  const rides=((await r.json()).journeys||[]).filter(j=>(j.legs||[]).some(l=>l.mode?.id!=='walking'));
  return rides.map(j=>({legs:j.legs,minutes:(Date.parse(j.arrivalDateTime+'Z')-(start||londonNow()))/MIN,outside:j.legs.filter(l=>l.mode?.id==='walking').reduce((n,l)=>n+(Number(l.duration)||0),0)})).filter(j=>Number.isFinite(j.minutes)).sort((a,b)=>a.minutes-b.minutes)[0]||null;
 }finally{clearTimeout(timer);}
}
function rideName(leg){const name=leg.routeOptions?.[0]?.name||'';return leg.mode?.id==='bus'?'Bus '+name:name?name+(/line$/i.test(name)||leg.mode?.id!=='tube'?'':' line'):leg.mode?.name||'Transport'}
// ---- Long walks between stops ----
let legRows=[],legAnswer=null,startRow=null;
const canPlan=()=>!document.body.classList.contains('member');
// The first and the last row of a day.
function edgeRow(letter,title,sub,change,cls=''){
 const row=document.createElement('div');fillEdge(row,letter,title,sub,change);if(cls)row.classList.add(cls);return row;
}
function fillEdge(row,letter,title,sub,change,link){
 const icon=document.createElement('div'),info=document.createElement('div'),name=document.createElement('div');row.innerHTML='';row.className='edge';icon.className='num';icon.textContent=letter;info.className='info';name.className='edge-name';name.textContent=title;info.append(name);
 if(sub||link){const small=document.createElement('div');small.className='addr';small.textContent=sub+(link?' ':'');if(link)small.append(link);info.append(small);}
 row.append(icon,info);if(change&&canPlan()){const b=document.createElement('button');b.type='button';b.className='link edge-change';b.textContent='Change';b.onclick=change;row.append(b);}
}
function dayEdges(n){
 const view=dayView;dayView=n;try{const start=dayStart()||dayStops().find(s=>['car','station'].includes(baseKind(s))),ends=dayEnds();return [start&&'From '+start.name,ends.length&&'back to '+ends.map(s=>s.name).join(', then ')].filter(Boolean).join(', ').replace(/^b/,'B')}finally{dayView=view}
}
function savedRides(){try{return JSON.parse(localStorage.getItem('lw-rides')||'{}')||{}}catch(e){return {}}}
function rideOf(a,b){return a&&b?savedRides()[legKey(a,b)]||null:null}
function saveRide(a,b,ride){const all=savedRides();if(ride)all[legKey(a,b)]=ride;else delete all[legKey(a,b)];localStorage.setItem('lw-rides',JSON.stringify(all));legAnswer=null;showLegs();refreshTimes();}
// When this stretch would start: the estimate for the day, or 11:00 when nothing is planned.
function legStart(a){
 const from=manyDays()?null:whereNow();
 if(from){const row=timeline(from).find(r=>r.stop===a),leave=row?row.leave:from.current===a?from.free:0;if(leave)return Math.max(leave+walkOffset(),Date.now());}
 const d=new Date(),day=dayPlan.find(x=>x.n===a.day)?.date||routeMeta().date||'';
 if(day&&day>=dayKey()){const [y,m,n]=day.split('-').map(Number);d.setFullYear(y,m-1,n);d.setHours(11,0,0,0);return Math.max(d.getTime(),Date.now());}
 if(d.getHours()>=20||d.getHours()<7){if(d.getHours()>=20)d.setDate(d.getDate()+1);d.setHours(11,0,0,0);}
 return d.getTime();
}
function showLegs(){
 if(startRow){const {node,base,next}=startRow,foot=next?footMinutes(base,next):NaN,time=clockMs(next?.arrivalTime),kind=baseKind(base);node.textContent=[kind==='car'?'By car':kind==='station'?'By public transport':'',next?foot>TOO_FAR?'Then about '+kmText(metres(base,next)*1.2)+' to the first place':Number.isFinite(time)&&kind!=='hotel'?'Be there at about '+about(time-foot*MIN):'About '+Math.max(1,Math.round(foot))+' min on foot to the first place':''].filter(Boolean).join('. ');}
 legRows.forEach(({node,a,b,home,from,last})=>{
  const minutes=footMinutes(a,b),ride=rideOf(a,b),key=legKey(a,b);node.innerHTML='';node.hidden=minutes<=LONG_WALK&&!ride&&!home&&!from;if(node.hidden)return;
  const text=document.createElement('span');text.textContent=ride?ride.name+', about '+ride.minutes+' min':'About '+Math.round(minutes)+' min on foot';node.appendChild(text);
  const link=(label,click)=>{const x=document.createElement('button');x.type='button';x.className='link';x.textContent=label;x.onclick=click;node.appendChild(x)};
  if(home||from){
   const far=!ride&&minutes>TOO_FAR,drive=drives(a,b),end=from?a:b,sub=ride?ride.name+', about '+ride.minutes+' min':far?(drive?'Drive, about ':'Bus or train, about ')+kmText(metres(a,b)*1.2):'About '+Math.max(1,Math.round(minutes))+' min on foot';let m=null;
   if(far||ride){m=externalLink(document.createElement('a'),directionsUrl([a,b],drive&&!ride?'driving':'transit'));m.className='link';m.textContent='Map ↗';}
   fillEdge(node,{car:'P',station:'T',hotel:'H'}[baseKind(end)]||'•',from?'Start: '+end.name:home+end.name,sub,from?()=>openHow({step:'how'}):last?()=>openHow({step:'finish'}):null,m);if(home)node.classList.add('home');
   return;
  }
  if(!ride&&minutes>TOO_FAR){node.classList.add('gap');const drive=drives(a,b),m=externalLink(document.createElement('a'),directionsUrl([a,b],drive?'driving':'transit'));m.className='link';text.textContent=(drive?'Drive':'Ride')+', about '+kmText(metres(a,b)*1.2);m.textContent=drive?'Drive ↗':'Bus or train ↗';node.appendChild(m);if(legAnswer?.key===key)node.appendChild(legAnswer.node);else if(gapMoves(a,b).length)link('Move to another day',()=>showGapMoves(a,b));return}
  node.classList.remove('gap');
  if(ride){const m=externalLink(document.createElement('a'),directionsUrl([a,b],'transit'));m.className='link';m.textContent='Map ↗';node.appendChild(m);link('Walk instead',()=>saveRide(a,b,null));}
  else if(legAnswer?.key!==key)link('Go by transport?',()=>void checkLeg(a,b));
  if(legAnswer?.key===key)node.appendChild(legAnswer.node);
 });
}
async function checkLeg(a,b){
 const key=legKey(a,b),node=document.createElement('div');node.className='leg-answer';node.setAttribute('role','status');node.textContent='Comparing with transport…';legAnswer={key,node};showLegs();
 const at=legStart(a),foot=footMinutes(a,b),ride=await fastestJourney({lat:a.lat,lon:a.lon},b,at).catch(()=>undefined);
 if(legAnswer?.node!==node)return;
 const text=document.createElement('div'),row=document.createElement('div');row.className='late-links';node.innerHTML='';
 const map=externalLink(document.createElement('a'),directionsUrl([a,b],'transit'));map.className='link';map.textContent='Open the map ↗';
 const button=(label,click)=>{const x=document.createElement('button');x.type='button';x.className='link';x.textContent=label;x.onclick=click;row.appendChild(x)};
 if(!ride)text.textContent=ride===null?'TfL found no bus or train that helps here.':'Times could not be compared: they come from TfL and cover London only.';
 else{
  const names=ride.legs.filter(l=>l.mode?.id!=='walking').map(rideName).join(', then '),minutes=Math.round(ride.minutes),saved=Math.round(foot-minutes);
  text.textContent=names+': about '+minutes+' min, '+(ride.outside?ride.outside+' of them on foot':'almost no walking')+', leaving at about '+about(at)+'. '+(saved>=3?'That is '+saved+' min faster.':saved<=-3?'Walking is '+(-saved)+' min faster, but this is easier.':'About the same time, but easier.');
  button('Plan it this way',()=>{saveRide(a,b,{name:names,minutes,outside:ride.outside});routeActionMessage(names+' is planned from '+a.name+' to '+b.name+'. Times are updated.')});
 }
 row.appendChild(map);button('Close',()=>{legAnswer=null;showLegs()});node.append(text,row);
}
function checkTransport(){
 const stop=stops.find(isAhead);if(!stop)return;
 const node=document.createElement('div');node.className='transport';node.setAttribute('role','status');transport={stop,node};
 const say=(...parts)=>{node.innerHTML='';node.append(...parts)};
 const text=(tag,cls,value)=>{const e=document.createElement(tag);if(cls)e.className=cls;e.textContent=value;return e};
 const finish=(title,note,walking)=>{
  const link=externalLink(text('a','button',(walking?'See transport anyway':'Go by transport')+' in '+mapsAppName()+' ↗'),directionsUrl([stop],'transit'));if(walking)link.classList.add('plain');
  const close=text('button','link','Close');close.type='button';close.onclick=()=>{transport=null;render()};
  const row=text('div','late-links','');row.appendChild(close);
  say(text('b','',title),text('div','note',note),link,row);
 };
 say(text('div','note','Finding out where you are…'));render();
 if(!navigator.geolocation){finish('Cannot compare without your location','The map can still find transport to '+stop.name+'.');return}
 navigator.geolocation.getCurrentPosition(async pos=>{
  const point={lat:pos.coords.latitude,lon:pos.coords.longitude,accuracy:pos.coords.accuracy};notePosition(point);
  say(text('div','note','Comparing walking and transport to '+stop.name+'…'));
  const [walk,ride]=await Promise.all([walkFrom(point,stop),fastestJourney(point,stop).catch(()=>undefined)]);
  if(transport?.node!==node)return;
  const onFoot='On foot about '+Math.max(1,Math.round(walk))+' min.';
  if(ride===undefined){finish('Could not compare times here',onFoot+' Times for buses and trains come from TfL and cover London only. The map can still show transport.');return}
  if(!ride){finish('Walking is the way to go',onFoot+' TfL found no bus or train that helps.',true);return}
  const rides=ride.legs.filter(l=>l.mode?.id!=='walking').map(rideName),saved=walk-ride.minutes,rain=forecastWet(Date.now(),Date.now()+walk*MIN);
  const detail=onFoot+' By transport about '+Math.round(ride.minutes)+' min with waiting: '+rides.join(', then ')+(ride.outside?', and '+ride.outside+' min of it on foot':'')+'.';
  const dry=rain>=5&&ride.outside+4<walk?' It is likely to rain: transport means about '+ride.outside+' min outside instead of '+Math.round(walk)+'.':'';
  const n=Math.round(Math.abs(saved));
  finish(saved>=3?rides[0]+(rides.length>1?' and '+rides.slice(1).join(', '):'')+(rides.length>1?' are':' is')+' about '+n+' min faster':saved<=-3?'Walking is about '+n+' min faster':'Both take about the same time',detail+dry,saved<3&&!dry);
 },()=>{if(transport?.node===node)finish('Could not get your location','Allow location access to compare times. The map can still find transport to '+stop.name+'.')},{enableHighAccuracy:true,timeout:12000,maximumAge:30000});
}

// ---- Rain on the way ----
// Hourly forecast from the Norwegian Meteorological Institute, for the area of the route.
let forecast=null,forecastBusy=false,forecastRetry=0,rainPicked='',rainShown='',rainAsked=false;
function walkOffset(){const date=routeMeta().date;if(onTheWalk()||!date)return 0;return Math.round((Date.parse(date+'T12:00:00Z')-Date.parse(dayKey()+'T12:00:00Z'))/86400000)*86400000}
function rainWanted(){if(manyDays())return false;const offset=walkOffset();return !!stops.find(isAhead)&&(rainAsked||onTheWalk()||(!!routeMeta().date&&offset>=0))&&offset>=0&&offset<=2*86400000}
function forecastPlace(){const s=stops.find(isAhead);return {lat:Number(s.lat).toFixed(2),lon:Number(s.lon).toFixed(2)}}
async function loadForecast(){
 if(forecastBusy||Date.now()<forecastRetry||!rainWanted()&&!weatherWanted())return;
 const place=forecastPlace(),key=place.lat+','+place.lon;
 if(!forecast){try{forecast=JSON.parse(localStorage.getItem('lw-forecast')||'null')}catch(e){}}
 if(forecast?.key===key&&forecast.later&&Date.now()-forecast.at<60*MIN)return;
 forecastBusy=true;
 try{
  const r=await fetch('https://api.met.no/weatherapi/locationforecast/2.0/compact?lat='+place.lat+'&lon='+place.lon);if(!r.ok)throw Error('HTTP '+r.status);
  const series=(await r.json()).properties.timeseries,one=(x,next)=>({t:Date.parse(x.time),mm:Number(next.details?.precipitation_amount)||0,sky:next.summary?.symbol_code||'',temp:x.data.instant?.details?.air_temperature,wind:x.data.instant?.details?.wind_speed,cloud:x.data.instant?.details?.cloud_area_fraction});
  const hours=series.filter(x=>x.data.next_1_hours).map(x=>one(x,x.data.next_1_hours)),later=series.filter(x=>!x.data.next_1_hours&&x.data.next_6_hours).map(x=>one(x,x.data.next_6_hours));
  forecast={key,at:Date.now(),hours,later};localStorage.setItem('lw-forecast',JSON.stringify(forecast));
 }catch(e){forecastRetry=Date.now()+10*MIN;if(forecast?.key!==key)forecast=null;}
 finally{forecastBusy=false;}
 showRain();showMeal();updateNotice();if(!whenForm)showWhen();showReady();showRowTimes();walkTimes();dressMan();if(sunsetSaid!==sunsetNews()&&!editForm)render();
}
function wetHours(){return (forecast?.hours||[]).filter(h=>h.mm>=.2)}
function forecastWet(a,b,offset=0){return wetHours().reduce((n,h)=>n+Math.max(0,Math.min(b+offset,h.t+60*MIN)-Math.max(a+offset,h.t)),0)/MIN}
function knownPlaces(){try{return JSON.parse(localStorage.getItem('lw-places')||'{}')||{}}catch(e){return {}}}
function rememberPlace(s,indoors){localStorage.setItem('lw-places',JSON.stringify({...knownPlaces(),[placeKey(s)]:indoors?'in':'out'}))}
