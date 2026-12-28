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
  const load=async(now,r,edit={},meta={})=>{rain=r;await pg.clock.setFixedTime(T(now));await pg.evaluate(([S,edit,meta])=>{['lw-forecast','lw-rain-ok','lw-places','lw-cloud-route-id','lw-meals','lw-meals-no'].forEach(k=>localStorage.removeItem(k));localStorage.setItem('lw-stops',JSON.stringify(S.map((x,i)=>({...x,...(edit[i]||{})}))));localStorage.setItem('lw-route-meta',JSON.stringify(meta));localStorage.setItem('lw-finish-mode','last')},[S,edit,meta]);await pg.reload();await W(2600)};
  const st=()=>pg.evaluate(()=>({card:rainCard.innerText,meal:mealCard.innerText,plan:planCard.innerText,late:lateCard.innerText,opts:[...rainCard.querySelectorAll('.late-option')].map(b=>b.innerText.replace(/\s+/g,' ')),order:stops.map(s=>s.name+(s.visited?'✓':s.skip?'-':'')).join(', '),tr:document.querySelector('.transport')?.innerText||'',toast:routeActionStatus.textContent}));
  const click=async(t,root)=>{await pg.evaluate(([t,root])=>{const b=[...document.querySelectorAll(root+' button')].find(b=>b.textContent.startsWith(t));if(!b)throw Error('no button '+t);b.click()},[t,root]);await W()};
  const begun={visited:true,markedAt:T('11:55').toISOString()};let s;
  const pl=(id,n,lon,rating,x={})=>({id,displayName:{text:n},formattedAddress:n+' addr',location:{latitude:51.5138,longitude:lon},rating,userRatingCount:900,types:['restaurant'],businessStatus:'OPERATIONAL',googleMapsUri:'https://maps.google.com/?cid=1',regularOpeningHours:{periods:[{open:{day:0,hour:0,minute:0}}]},...x});
  const food=[pl('1','Good Table',-.0125,4.7,{websiteUri:'https://good.example/',internationalPhoneNumber:'+44 20 7946 0000'}),pl('2','Plain Table',-.0130,4.0),pl('3','Bad link',-.0135,3.9,{websiteUri:'javascript:alert(1)'})];
  const mock=()=>pg.evaluate(p=>{window.__b=[];window.lwSearchPlaces=async b=>{__b.push(b);return{places:p}}},food);
  const day=n=>new Date(T('12:00').getTime()+n*86400000).toISOString().slice(0,10);
  // 11:00 Start 30, Museum 11:35-12:35, Park 12:42-13:42, Gallery 13:49-14:49, Bridge
  await load('09:00',{},{},{startTime:'11:00',date:day(1),title:'W'});s=await st();ok('before the walk: lunch is suggested near the right stop',s.meal.includes('Lunch falls into this walk')&&/near (City Museum|Regent Park)/.test(s.meal)&&s.meal.includes('Quick bite'),s);
  await pg.evaluate(()=>window.scrollTo(0,0));await pg.screenshot({path:__dirname+'/out/meal-ask.png'});await mock();
  await click('Restaurant','#mealCard');let b=await pg.evaluate(()=>__b);ok('searches once, next to that stop',b.length===1&&b[0].points.length===1&&b[0].includedTypes[0]==='restaurant',b);await pg.screenshot({path:__dirname+'/out/meal-list.png'});
  await click('Add','#mealCard');s=await st();ok('added right after the stop, booking offered',/(City Museum|Regent Park), Good Table/.test(s.order)&&s.plan.includes('Book a table?')&&!s.meal,s);
  b=await pg.evaluate(()=>[...planCard.querySelectorAll('a')].map(a=>[a.textContent,a.getAttribute('href'),a.target]));ok('website in a new window, call directly',b[0][1]==='https://good.example/'&&b[0][2]==='_blank'&&b[1][1]==='tel:+442079460000',b);await pg.screenshot({path:__dirname+'/out/meal-book.png'});
  let time=await pg.evaluate(()=>planCard.querySelectorAll('.finish-mode button')[1].textContent);await click(time,'#planCard');b=await pg.evaluate(()=>stops.find(s=>s.name==='Good Table'));ok('booked time becomes a set time',b.fixed&&b.arrivalTime===time&&b.visitMinutes===60,b);s=await st();ok('and nothing more is asked about lunch',!s.meal&&!s.plan,s);
  await load('09:00',{},{},{startTime:'11:00',date:day(1),title:'W'});await mock();await click('Restaurant','#mealCard');await click('Add','#mealCard');await click('Undo','#planCard');s=await st();ok('undo',!s.order.includes('Good Table')&&s.meal.includes('Lunch'),s);
  await click('Quick bite','#mealCard');await click('Add','#mealCard');s=await st();ok('quick bite: no booking step',!s.plan&&s.late.includes('Lunch: Good Table'),s);await click('Undo','#lateCard');
  await click('No, thanks','#mealCard');s=await st();ok('declined',!s.meal,s);await pg.reload();await W(2500);ok('stays declined after reopening',!(await st()).meal);
  await load('09:00',{},{2:{name:'Regent Park Café'}},{startTime:'11:00',date:day(1),title:'W'});ok('a café on the way counts as lunch',!(await st()).meal);
  await load('09:00',{},{3:{name:'Nice place',notes:'lunch booked'}},{startTime:'11:00',date:day(1),title:'W'});ok('notes count too',!(await st()).meal);
  await load('09:00',{},{},{startTime:'14:15',date:day(1),title:'W'});s=await st();ok('14:15 to 18:40: a break, not lunch',s.meal.includes('A break on this walk?'),s);
  await load('07:00',{},{1:{visitMinutes:60},2:{visitMinutes:60},3:{visitMinutes:30},4:{visitMinutes:20}},{startTime:'07:15',date:day(1),title:'W'});s=await st();ok('short early walk: silent',!s.meal,s);
  await load('07:00',{},{1:{visitMinutes:90},2:{visitMinutes:60},3:{visitMinutes:60}},{startTime:'07:00',date:day(1),title:'W'});s=await st();ok('over 4 hours, no lunch time: a snack in the middle',s.meal.includes('A break on this walk?')&&s.meal.includes('over 4 hours'),s);
  await load('09:00',{},{3:{fixed:true,arrivalTime:'13:50',slack:0}},{startTime:'11:00',date:day(1),title:'W'});s=await st();ok('lunch is not put where a set time would be missed',s.meal.includes('near Art Gallery'),s);
  // on the way
  await load('12:00',{},{0:begun},{date:day(0),title:'W'});s=await st();ok('on the way, not answered: still asked',s.meal.includes('Lunch'),s);
  await load('12:00',{'13':1.2},{0:begun},{date:day(0),title:'W'});s=await st();ok('on the way rain comes first',s.card.includes('Rain')&&!s.meal,s);
  await load('09:00',{'13':3},{},{startTime:'11:00',date:day(0),title:'W'});s=await st();ok('before the walk food comes first',!!s.meal&&!s.card,s);await click('No, thanks','#mealCard');s=await st();ok('then rain',s.card.includes('Rain'),s);
  await load('14:45',{},{0:begun,1:{name:'Lunch bar',visited:true,markedAt:T('13:30').toISOString()}},{date:day(0),title:'W'});ok('lunch already eaten: silent',!(await st()).meal);
  // several days
  await load('08:00',{},{},{title:'W'});await mock();await pg.evaluate(()=>{stops=[...stops,...stops.map(s=>({...s,name:s.name+' 2',address:s.address+'2',lat:s.lat+.05}))];save();lwShowScreen('create');lwTripPlanner.open=true;lwTripDayCount.value=2;lwTripStart.value='10:30';lwMakeDays.click()});await W();
  const days=()=>pg.evaluate(()=>[...document.querySelectorAll('#lwTripDays>.planner')].map(c=>c.innerText));let d=await days();ok('every day has its own lunch',d.length===2&&d.every(x=>x.includes('Lunch at about')&&x.includes('h total with food')),d);
  await pg.evaluate(()=>document.querySelectorAll('#lwTripDays .meal-item button')[1].click());await W();await pg.evaluate(()=>[...document.querySelectorAll('#lwTripDays .plan-grid button')].find(b=>b.textContent==='Restaurant').click());await W();await pg.evaluate(()=>[...document.querySelectorAll('#lwTripDays .plan-row button')][0].click());await W();d=await days();ok('place goes into that day only',!d[0].includes('Good Table')&&d[1].includes('Good Table · Food')&&d[1].includes('Book a table?')&&!d[1].includes('Lunch at about'),d);await pg.evaluate(()=>document.querySelectorAll('#lwTripDays>.planner')[1].scrollIntoView());await pg.screenshot({path:__dirname+'/out/meal-days.png'});
  b=await pg.evaluate(async()=>{let got;window.lwPersistDayPlan=async p=>{got=p};lwSaveDays.click();await new Promise(r=>setTimeout(r,200));return got.map(x=>x.stopIndexes.map(i=>stops[i].name).join()===x.places.map(p=>p.name).join())});ok('saved plan points at the right stops',b.every(Boolean),b);
  b=await pg.evaluate(()=>{return tripPrompt('x')});ok('prompt plans food for every day',b.includes('Plan food for every day')&&b.includes('"meal":false'));
  ok('no page errors',!errs.length,errs);
 },{stops:S})})().catch(e=>{console.error(e);process.exit(1)})
