const fs=require('fs');const F=process.argv[2]||require('path').join(__dirname,'..','index.html');
const src=fs.readFileSync(__dirname+'/run.js','utf8').replace("viewport:{","geolocation:{latitude:51.5138,longitude:5,accuracy:1000},permissions:['geolocation'],viewport:{").replace("pg.on('dialog',d=>d.accept())","pg.on('dialog',d=>{(global.dlg=global.dlg||[]).push(d.message());d.accept()})")
 .replace("if(url.includes('supabase.co')){","if(url.includes('supabase.co')){const z=await global.dbHook(q,url);if(z!==undefined)return r.fulfill({status:z.status||200,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'},contentType:'application/json',body:JSON.stringify(z.body)});");
const m={exports:{}};new Function('require','module','__dirname',src.replace('return r.abort()',"const x=global.ext&&global.ext(url,q);if(x)return r.fulfill({status:x.status||200,headers:h,contentType:'application/json',body:JSON.stringify(x.body)});return r.abort()"))(require,m,__dirname);const run=m.exports;
const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(c?'':' '+JSON.stringify(x)));if(!c)process.exitCode=1};
const S=[['Start',0,30],['City Museum',-.004,60],['Regent Park',-.010,60],['Art Gallery',-.016,60],['Tower Bridge',-.022,30]].map(([n,lon,v])=>({name:n,address:n.toLowerCase()+' street',lat:51.5138,lon,visitMinutes:v}));
(async()=>{const D=await require('./db.js')();const errsDb=[];
 let id=await D.mk('Walk');await D.rep(id,S.map((s,i)=>({position:i,name:s.name,address:s.address,latitude:s.lat,longitude:s.lon})));
 const rows=await D.q('select id,name from route_stops where route_id=$1 order by position',[id]);
 // generic PostgREST subset on top of the local database, with row level security active
 global.dbHook=async(q,url)=>{if(q.method()==='OPTIONS')return{body:''};if(url.includes('/auth/'))return;if(global.netDown)return{status:503,body:{message:'offline'}};const u=new URL(url),t=u.pathname.split('/').pop(),b=JSON.parse(q.postData()||'null'),single=(q.headers().accept||'').includes('vnd.pgrst.object');
  const w=[],a=[];for(const [k,v] of u.searchParams){if(['select','order','limit','columns'].includes(k))continue;const m2=v.match(/^(not\.)?(eq|is|in)\.(.*)$/);if(!m2)continue;if(m2[2]==='is')w.push(`"${k}" is ${m2[1]?'not ':''}null`);else if(m2[2]==='in'){a.push(m2[3].slice(1,-1).split(','));w.push(`"${k}"::text=any($${a.length})`)}else{a.push(m2[3]);w.push(`"${k}"::text=$${a.length}`)}}
  const where=w.length?' where '+w.join(' and '):'';
  try{if(u.pathname.includes('/rpc/')){const k=Object.keys(b);return{body:(await D.q(`select ${t}(${k.map((x,i)=>x+'=>$'+(i+1)+(x==='p_stops'||x==='p_days'?'::jsonb':'')).join()}) v`,k.map(x=>typeof b[x]==='object'&&b[x]?JSON.stringify(b[x]):b[x])))[0].v}}
   let r;if(q.method()==='GET')r=await D.q(`select * from ${t}${where}${u.searchParams.get('order')?' order by '+u.searchParams.get('order').replace(/\.(asc|desc)/g,' $1'):''}`,a);
   else if(q.method()==='POST'){const k=Object.keys(b);r=await D.q(`insert into ${t}(${k.join()}) values(${k.map((_,i)=>'$'+(i+1)).join()})${u.searchParams.get('select')?' returning *':''}`,k.map(x=>b[x]))}
   else if(q.method()==='PATCH'){const k=Object.keys(b);r=await D.q(`update ${t} set ${k.map((x,i)=>`${x}=$${a.length+i+1}`).join()}${where}`,[...a,...k.map(x=>b[x])])}
   return{body:single?r[0]:r||[]}
  }catch(e){errsDb.push(t+' '+q.method()+': '+e.message);return{status:400,body:{code:'P0001',message:e.message}}}};



 await run(F,async(pg,{errs,cx})=>{const W=(ms=300)=>pg.waitForTimeout(ms);const DAY=new Date().toISOString().slice(0,10),T=h=>new Date(DAY+'T'+h+':00Z');
  let rain={},met=0,tfl=null,places=[],asked=[];
  global.ext=(url,q)=>{if(url.includes('api.met.no')){met++;if(rain==='down')return{status:500,body:{}};const ts=[];for(let i=0;i<54;i++){const d=new Date(T('00:00').getTime()+i*3600000),k=(i>=24?'+':'')+String(i%24);ts.push({time:d.toISOString(),data:{next_1_hours:{summary:{symbol_code:rain.sky||'rain'},details:{precipitation_amount:rain[k]||0}}}})}return{body:{properties:{timeseries:ts}}}}
   if(url.includes('api.tfl'))return tfl==='down'?{status:404,body:{}}:{body:tfl};};
  const at=(lon,acc=10)=>cx.setGeolocation({latitude:51.5138,longitude:lon,accuracy:acc});
  const load=async(now,r,edit={},meta={})=>{rain=r;await pg.clock.setFixedTime(T(now));await pg.evaluate(([S,edit,meta])=>{['lw-forecast','lw-rain-ok','lw-places','lw-cloud-route-id'].forEach(k=>localStorage.removeItem(k));localStorage.setItem('lw-stops',JSON.stringify(S.map((x,i)=>({...x,...(edit[i]||{})}))));localStorage.setItem('lw-route-meta',JSON.stringify(meta));localStorage.setItem('lw-finish-mode','last');localStorage.setItem('lw-meals',JSON.stringify({'City Museum|city museum street':true}))},[S,edit,meta]);await pg.reload();await W(2600)};
  const st=()=>pg.evaluate(()=>({card:rainCard.innerText,plan:planCard.innerText,late:lateCard.innerText,opts:[...rainCard.querySelectorAll('.late-option')].map(b=>b.innerText.replace(/\s+/g,' ')),order:stops.map(s=>s.name+(s.visited?'✓':s.skip?'-':'')).join(', '),tr:document.querySelector('.transport')?.innerText||'',toast:routeActionStatus.textContent}));
  const click=async(t,root)=>{await pg.evaluate(([t,root])=>{const b=[...document.querySelectorAll(root+' button')].find(b=>b.textContent.startsWith(t));if(!b)throw Error('no button '+t);b.click()},[t,root]);await W()};
  const begun={visited:true,markedAt:T('11:55').toISOString()};let s;
  // walk: Museum 12:00-13:00, Park 13:07-14:07, Gallery 14:14-15:14, Bridge 15:21
  await load('12:00',{},{0:begun});s=await st();ok('dry day: silent',!s.card&&met===1,{s,met});
  await load('12:00',{'13':1.2},{0:begun});s=await st();ok('rain during the park is announced',s.card.includes('Rain from about 13:00 to 14:00')&&s.card.includes('Regent Park at about 13:05'),s);
  ok('one stop is enough: move it',/^(Visit Regent Park after Art Gallery|Go to Art Gallery first)/.test(s.opts[0]),s.opts);ok('three choices at most, rain minutes shown',s.opts.length===3&&s.opts[1].startsWith('Plan B')&&s.opts[2].startsWith('Keep the route')&&/~\d+ min ?in the rain/.test(s.opts[2]),s.opts);
  await pg.evaluate(()=>window.scrollTo(0,0));await pg.screenshot({path:__dirname+'/out/rain-card.png'});
  await click('Change the route','#rainCard');s=await st();ok('gallery now comes before the park',s.order==='Start✓, City Museum, Art Gallery, Regent Park, Tower Bridge'&&s.late.includes('Undo'),s);await click('Undo','#lateCard');s=await st();ok('undo',s.order==='Start✓, City Museum, Regent Park, Art Gallery, Tower Bridge'&&!!s.card,s);
  await load('12:00',{'13':1.2},{0:begun,2:{fixed:true,arrivalTime:'13:10',slack:0}});s=await st();ok('a stop with a set time is not moved',!s.opts.some(o=>o.includes('Regent Park after')||o.startsWith('Go to Art')),s.opts);
  // several changes
  const many={3:{name:'Hyde Park',lon:-.013},4:{name:'Art Gallery',lon:-.016}};
  await pg.evaluate(()=>0);await load('12:00',{'13':2,'14':2},{0:begun,...many,4:{name:'Art Gallery',lon:-.016,visitMinutes:120}});s=await st();ok('two outdoor hours: the rest is replanned or gallery goes first',s.opts[0].includes('Art Gallery')||s.opts[0].startsWith('Replan'),s.opts);await click('Change the route','#rainCard');s=await st();ok('nothing is dropped',s.order.split(', ').length===5&&!s.order.includes('-')&&s.order.startsWith('Start✓, City Museum, Art Gallery')&&s.order.includes('Regent Park')&&s.order.includes('Hyde Park'),s.order);
  // before the start, tomorrow
  await load('12:00',{'+11':3},{},{date:new Date(T('12:00').getTime()+86400000).toISOString().slice(0,10),startTime:'10:00'});s=await st();ok('tomorrow: checked for the planned start',s.card.includes('Rain from about 11:00')&&s.card.includes('Regent Park at about 11:40')&&!s.card.includes('Use my location'),s);
  await load('12:00',{'13':3},{},{date:new Date(T('12:00').getTime()+9*86400000).toISOString().slice(0,10)});s=await st();ok('nine days ahead: silent, no request',!s.card,s);
  // keep, wrong guess, forecast down
  await load('12:00',{'13':1.2},{0:begun});await click('Keep the route','#rainCard');await click('Keep the route','#rainCard');await pg.evaluate(()=>[...rainCard.querySelectorAll('button')].filter(b=>b.textContent==='Keep the route').pop()?.click());await W();s=await st();ok('keep: quiet for today',!s.card,s);
  await load('12:00',{'13':.9},{0:begun});await click("It's indoors",'#rainCard');s=await st();ok('correcting the guess removes the warning',!s.card,s);
  await load('12:00','down',{0:begun});s=await st();ok('forecast down: silent, app works',!s.card&&s.order.includes('City Museum'),s);
  await load('12:00',{'13':1.2});s=await st();ok('no date and not begun: silent',!s.card,s);await pg.evaluate(()=>checkRain());await W(600);s=await st();ok('asked by hand: shown as if starting now',s.card.includes('Rain'),s);
  await load('12:00',{});await pg.evaluate(()=>checkRain());await W(600);s=await st();ok('asked by hand on a dry day: says so',s.toast.includes('No rain'),s);
  // plan B
  const pl=(id,n,lon,rating,open=true)=>({id,displayName:{text:n},formattedAddress:n+' addr',location:{latitude:51.5138,longitude:lon},rating,userRatingCount:900,types:['museum'],businessStatus:'OPERATIONAL',regularOpeningHours:open==null?undefined:{periods:[{open:{day:0,hour:0,minute:0}}].map(x=>open?x:{open:{day:(new Date(DAY).getUTCDay()+3)%7,hour:9,minute:0},close:{day:(new Date(DAY).getUTCDay()+3)%7,hour:10,minute:0}})}});
  await load('12:00',{'13':1.2},{0:begun});await pg.evaluate(p=>{window.__b=[];window.lwSearchPlaces=async b=>{__b.push(b);return{places:p}}},[pl('1','Far Museum',-.0195,4.9),pl('2','Near <b>Museum</b>',-.0112,4.4),pl('3','Closed Museum',-.0102,5,false),pl('4','Mid Gallery',-.0125,4.7,null)]);
  await click('Plan B','#rainCard');await click('Choose a plan B','#rainCard');s=await st();ok('asks what you feel like',['Museum or gallery','Shopping','Souvenirs','Café or pub'].every(x=>s.plan.includes(x))&&s.plan.includes('Instead of Regent Park')&&!s.card,s.plan);await pg.evaluate(()=>window.scrollTo(0,0));await pg.screenshot({path:__dirname+'/out/planb-ask.png'});
  await click('Souvenirs','#planCard');let b=await pg.evaluate(()=>__b);ok('one search near the stop, gift shops',b.length===1&&b[0].points.length===1&&b[0].points[0].longitude===-.01&&b[0].includedTypes.includes('gift_shop'),b);s=await st();ok('closed places are left out, a far one is not worth the rain',!s.plan.includes('Closed')&&s.plan.indexOf('Near <b>')<s.plan.indexOf('Far')&&s.plan.includes('check opening hours'),s.plan);await pg.screenshot({path:__dirname+'/out/planb-list.png'});
  await pg.click('#planCard .back-icon');await W();await click('Souvenirs','#planCard');ok('the same choice does not search again',await pg.evaluate(()=>__b.length)===1);
  await click('Swap','#planCard');s=await st();ok('swapped: plan B in, park skipped',s.order==='Start✓, City Museum, Mid Gallery, Regent Park-, Art Gallery, Tower Bridge'&&s.late.includes('Plan B')&&!s.plan,s);await click('Undo','#lateCard');s=await st();ok('plan B can be undone',s.order==='Start✓, City Museum, Regent Park, Art Gallery, Tower Bridge',s.order);
  await load('12:00',{},{0:begun});await pg.evaluate(p=>{window.lwSearchPlaces=async b=>({places:p})},[pl('2','Dry Cafe',-.0050,4.4)]);await pg.evaluate(()=>openPlanB());await click('Café','#planCard');await click('Go','#planCard');s=await st();ok('by hand without rain: added before the next stop',s.order==='Start✓, Dry Cafe, City Museum, Regent Park, Art Gallery, Tower Bridge',s.order);
  await pg.evaluate(()=>{window.lwSearchPlaces=async()=>{throw Error('limit')};openPlanB()});await click('Shopping','#planCard');s=await st();ok('search error is explained',s.plan.includes('Search failed: limit'),s.plan);await pg.evaluate(()=>closeSheet());
  // transport
  const j=(a,legs)=>({arrivalDateTime:DAY+'T'+a+':00',legs}),leg=(id,name,d)=>({mode:{id,name:id},duration:d,routeOptions:[{name}]});
  await at(0);await load('12:00',{'12':2},{0:begun,1:{lon:-.03}});
  tfl={journeys:[j('12:25',[leg('walking','',4),leg('bus','15',9),leg('walking','',2)]),j('12:18',[leg('walking','',5),leg('tube','District',6),leg('walking','',3)]),j('12:10',[leg('walking','',10)])]};
  await click('Go by transport?','#visitProgress');await W(900);s=await st();ok('fastest ride named, compared with walking',s.tr.includes('District line is about 18 min faster')&&s.tr.includes('On foot about 36 min')&&s.tr.includes('about 18 min with waiting'),s.tr);ok('rain is part of the answer',s.tr.includes('8 min outside instead of 36'),s.tr);
  b=await pg.evaluate(()=>{const a=document.querySelector('.transport a');return{h:a.href,t:a.target}});ok('map opens from the current place, by transport',b.h.includes('travelmode=transit')&&!b.h.includes('origin'),b);await pg.evaluate(()=>visitProgress.scrollIntoView());await pg.screenshot({path:__dirname+'/out/transport.png'});
  await pg.evaluate(()=>render());ok('answer survives a redraw',(await st()).tr.includes('District'));await click('Close','.transport');ok('can be closed',!(await st()).tr);
  tfl={journeys:[j('12:50',[leg('walking','',4),leg('bus','15',9)])]};await click('Go by transport?','#visitProgress');await W(900);s=await st();ok('walking faster',s.tr.includes('Walking is about 14 min faster'),s.tr);
  tfl='down';await click('Go by transport?','#visitProgress');await W(900);s=await st();ok('outside London: explained, map still offered',s.tr.includes('cover London only')&&s.tr.includes('Go by transport'),s.tr);
  await pg.evaluate(()=>toggleVisited(1));await W();ok('answer goes away with the stop',!(await st()).tr);
  // imported plan
  await load('12:00',{'13':2},{0:begun});const plan={title:'P',date:DAY,startTime:'12:30',stops:[{name:'Alpha',address:'a',lat:51.5138,lon:-.004,arrivalTime:'12:30',visitMinutes:20,indoors:true},{name:'Rooftop Hall',address:'b',lat:51.5138,lon:-.006,arrivalTime:'12:55',visitMinutes:60,indoors:false},{name:'Park Lane Table',address:'c',lat:51.5138,lon:-.01,arrivalTime:'14:15',visitMinutes:60,fixedTime:true,indoors:true}]};
  await pg.evaluate(p=>{routeJson.value=JSON.stringify(p);importRoute()},plan);await W(700);await click('No, thanks','#mealCard').catch(()=>{});await W(300);b=await pg.evaluate(()=>({f:stops.map(s=>!!s.fixed),o:stops.map(isOutdoors)}));ok('import: set time and open air are taken from the plan, not guessed',JSON.stringify(b)==='{"f":[false,false,true],"o":[false,true,false]}',b);s=await st();ok('and the rain check uses them',s.card.includes('Rooftop Hall'),s);
  b=await pg.evaluate(async()=>{return tripPrompt('x')});ok('prompt asks for both',b.includes('"fixedTime":false,"indoors":true')&&b.includes('Never move bookings'),b.slice(0,80));
  ok('no page errors',!errs.length,errs);
 },{stops:S})})().catch(e=>{console.error(e);process.exit(1)})
