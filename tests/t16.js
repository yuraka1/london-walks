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
  const load=async(now,r,edit={},meta={})=>{rain=r;await pg.clock.setFixedTime(T(now));await pg.evaluate(([S,edit,meta])=>{['lw-forecast','lw-rain-ok','lw-places','lw-cloud-route-id','lw-meals','lw-meals-no'].forEach(k=>localStorage.removeItem(k));localStorage.setItem('lw-stops',JSON.stringify(S.map((x,i)=>({...x,...(edit[i]||{})}))));localStorage.setItem('lw-route-meta',JSON.stringify(meta));localStorage.setItem('lw-finish-mode','last');localStorage.setItem('lw-ready-left',dayKey())},[S,edit,meta]);await pg.reload();await W(2600)};
  const st=()=>pg.evaluate(()=>({card:rainCard.innerText,meal:mealCard.innerText,plan:planCard.innerText,late:lateCard.innerText,opts:[...rainCard.querySelectorAll('.late-option')].map(b=>b.innerText.replace(/\s+/g,' ')),order:stops.map(s=>s.name+(s.visited?'✓':s.skip?'-':'')).join(', '),tr:document.querySelector('.transport')?.innerText||'',toast:routeActionStatus.textContent}));
  const click=async(t,root)=>{await pg.evaluate(([t,root])=>{const b=[...document.querySelectorAll(root+' button')].find(b=>b.textContent.startsWith(t));if(!b)throw Error('no button '+t);b.click()},[t,root]);await W()};
  const begun={visited:true,markedAt:T('11:55').toISOString()};let s;
  const pl=(id,n,lon,rating,x={})=>({id,displayName:{text:n},formattedAddress:n+' addr',location:{latitude:51.5138,longitude:lon},rating,userRatingCount:900,types:['restaurant'],businessStatus:'OPERATIONAL',googleMapsUri:'https://maps.google.com/?cid=1',regularOpeningHours:{periods:[{open:{day:0,hour:0,minute:0}}]},...x});
  const food=[pl('1','Good Table',-.0125,4.7,{websiteUri:'https://good.example/',internationalPhoneNumber:'+44 20 7946 0000'}),pl('2','Plain Table',-.0130,4.0),pl('3','Bad link',-.0135,3.9,{websiteUri:'javascript:alert(1)'})];
  const mock=()=>pg.evaluate(p=>{window.__b=[];window.lwSearchPlaces=async b=>{__b.push(b);return{places:p}}},food);
  const day=n=>new Date(T('12:00').getTime()+n*86400000).toISOString().slice(0,10);

  const ui=()=>pg.evaluate(()=>({n:notice.hidden?'':noticeText.textContent+' | '+noticeAction.textContent,open:!sheet.hidden,seen:['planCard','passedCard','lateCard','rainCard','mealCard'].filter(id=>document.getElementById(id).checkVisibility()).join(),hints:planHints.textContent.replace(/\s+/g,' '),rain:rainToolWords.textContent,rows:[...document.querySelectorAll('#stops .list-hint')].map(x=>x.textContent),walking:document.body.classList.contains('walking'),order:stops.map(s=>s.name+(s.visited?'✓':s.skip?'-':'')).join(', '),mapTop:Math.round(map._container.getBoundingClientRect().top+scrollY),progTop:Math.round(visitProgress.getBoundingClientRect().top+scrollY)}));
  // planning
  await load('09:00',{},{},{startTime:'11:00',date:day(1),title:'W'});let u=await ui();ok('planning tomorrow: nothing pops up, lunch waits at its place in the list',!u.n&&!u.open&&!u.seen&&u.rows.length===1&&u.rows[0].startsWith('Lunch at about')&&u.hints.includes('Plan lunch')&&!u.walking,u);
  ok('the map is first',u.mapTop<190&&u.progTop>u.mapTop,u);await pg.click('#changePlan');await W();ok('“Change” by the stops opens the tools',await pg.evaluate(()=>routeOptions.open&&smartStartResults.isConnected&&document.querySelector('#planHints .tool').checkVisibility()));await pg.screenshot({path:__dirname+'/out/sheet-plan.png'});
  await pg.evaluate(()=>[...planHints.querySelectorAll('button')][0].click());await W();u=await ui();ok('tap opens the food options in place of the tools',u.open&&u.seen==='mealCard'&&!await pg.evaluate(()=>routeOptions.open),u);await pg.screenshot({path:__dirname+'/out/sheet-meal.png'});
  await pg.click('.sheet-x');await W();u=await ui();ok('close hides, the plan still lists it',!u.open&&u.rows.length===1,u);
  await load('09:00',{'13':1.5},{},{startTime:'11:00',date:day(0),title:'W'});u=await ui();ok('morning of the walk: no line over the page, lunch in the list, rain in the tools',!u.n&&!u.open&&u.rows.length===1&&u.rain.startsWith('Rain'),u);
  await pg.click('#stops .hint-no');await W();u=await ui();ok('× takes the line away, the tools keep it',!u.rows.length&&u.hints.includes('Plan lunch'),u);await pg.reload();await W(2600);ok('stays away after reopening',!(await ui()).rows.length);
  // on the way
  await load('10:00',{'13':1.5},{0:{visited:true,markedAt:T('09:55').toISOString()},1:{visitMinutes:170},3:{name:'Lunch bar'}},{title:'W'});u=await ui();ok('rain in three hours: quiet, listed in the plan',!u.n&&u.rain.startsWith('Rain'),u);ok('on the way: the next stop and its map',await pg.evaluate(()=>onWalkScreen()&&map._container.checkVisibility()&&document.querySelector('.kid-next strong').textContent==='City Museum'),u);
  await pg.clock.setFixedTime(T('11:40'));await pg.evaluate(()=>refreshTimes());await W();u=await ui();ok('rain within two hours: one line',u.n.startsWith('Rain from about 13:00')&&u.n.endsWith('Options')&&!u.seen,u);await pg.evaluate(()=>scrollTo(0,0));await pg.screenshot({path:__dirname+'/out/sheet-notice.png'});
  await pg.click('#noticeMain');await W();u=await ui();ok('options open on tap',u.open&&u.seen==='rainCard'&&!u.n,u);await pg.screenshot({path:__dirname+'/out/sheet-rain.png'});
  await click('Change the route','#rainCard');u=await ui();ok('after a change the sheet closes, undo stays in the line',!u.open&&u.n.endsWith('Undo'),u);const was=u.order;await pg.click('#noticeMain');await W();u=await ui();ok('undo works from the line',u.order!==was&&u.order==='Start✓, City Museum, Regent Park, Lunch bar, Tower Bridge',u);
  await pg.evaluate(()=>openSheet());await click('Plan B','#rainCard');await mock();await click('Choose a plan B','#rainCard');u=await ui();ok('Plan B continues in the same sheet',u.open&&u.seen==='planCard',u);await pg.keyboard.press('Escape');await W();u=await ui();ok('Escape closes it',!u.open&&!u.seen,u);
  // manual
  await load('12:00',{});await pg.evaluate(()=>checkRain());await W(700);u=await ui();ok('no rain: Plan B is still offered when asked',u.open&&u.seen==='planCard',u);await pg.evaluate(()=>closeSheet());
  await load('12:00',{'12':1,'13':1.2});await pg.evaluate(()=>checkRain());await W(700);u=await ui();ok('undated route: rain options open',u.open&&u.seen==='rainCard',u);await pg.evaluate(()=>refreshTimes());await W();ok('and stay open',(await ui()).open);await pg.evaluate(()=>closeSheet());await W();u=await ui();ok('then go away',!u.open&&!u.n,u);
  // passed stop
  await load('12:00',{},{0:begun});await pg.evaluate(()=>toggleVisited(3));await W();u=await ui();ok('ticking a later stop asks at once',u.open&&u.seen==='passedCard',u);await pg.evaluate(()=>closeSheet());await W();u=await ui();ok('unanswered: stays as a line',u.n.endsWith('Answer'),u);
  ok('no page errors',!errs.length,errs);
 },{stops:S})})().catch(e=>{console.error(e);process.exit(1)})
