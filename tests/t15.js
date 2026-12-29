const fs=require('fs');const F=process.argv[2]||require('path').join(__dirname,'..','index.html');
const src=fs.readFileSync(__dirname+'/run.js','utf8').replace("viewport:{","geolocation:{latitude:51.5138,longitude:5,accuracy:1000},permissions:['geolocation'],viewport:{").replace("pg.on('dialog',d=>d.accept())","pg.on('dialog',d=>{(global.dlg=global.dlg||[]).push(d.message());d.accept()})")
 .replace("if(url.includes('supabase.co')){","if(url.includes('supabase.co')){const z=await global.dbHook(q,url);if(z!==undefined)return r.fulfill({status:z.status||200,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'},contentType:'application/json',body:JSON.stringify(z.body)});");
const src2=process.env.NOSW?src.replace("serviceWorkers:'allow'","serviceWorkers:'block'"):src;const m={exports:{}};new Function('require','module','__dirname',src2)(require,m,__dirname);const run=m.exports;
const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(c?'':' '+JSON.stringify(x)));if(!c)process.exitCode=1};
const S=[['A',-.1],['B',-.105],['C',-.11],['D',-.12],['E',-.125],['F',-.13]].map(([n,lon])=>({name:n,address:n.toLowerCase()+' st',lat:51.5138,lon,visitMinutes:20}));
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



 await run(F,async(pg,{errs})=>{const W=(ms=300)=>pg.waitForTimeout(ms);
  const old=pg.reload.bind(pg);let last=Date.now(),count=0,open=new Map(),ev=[],t0=0;const log=x=>ev.push((Date.now()-t0)+' '+x);
  pg.on('request',r=>{open.set(r,r.resourceType()+' '+r.url().slice(0,90));if(r.isNavigationRequest())log('nav request')});pg.on('requestfinished',r=>open.delete(r));pg.on('requestfailed',r=>open.delete(r));pg.on('framenavigated',f=>log('navigated'));pg.on('dialog',d=>log('dialog '+d.message().slice(0,60)));pg.on('domcontentloaded',()=>log('dom'));pg.on('load',()=>log('load'));pg.on('crash',()=>log('crash'));
  const cdp=await pg.context().newCDPSession(pg);await cdp.send('Page.enable');for(const e of ['frameRequestedNavigation','frameScheduledNavigation','frameStartedLoading','frameStartedNavigating','frameStoppedLoading','frameClearedScheduledNavigation'])cdp.on('Page.'+e,x=>log(e+' '+(x.reason||x.navigationType||'')));
  const ask=(f,ms=4000)=>Promise.race([pg.evaluate(f),new Promise(r=>setTimeout(()=>r('no answer'),ms))]).catch(x=>'error '+x.message.slice(0,120));
  pg.reload=async()=>{count++;const gap=Date.now()-last;ev=[];t0=Date.now();
   try{const r=await old({timeout:12000});last=Date.now();return r}catch(e){
    console.log('HANG reload '+count+' gap '+gap+' '+e.message.split('\n')[0]);console.log('HANG events '+JSON.stringify(ev));console.log('HANG open '+JSON.stringify([...open.values()].slice(-12)));
    console.log('HANG page '+JSON.stringify(await ask(async()=>({ready:document.readyState,now:performance.now(),nav:performance.getEntriesByType('navigation').map(n=>[n.type,n.duration]),sw:await Promise.race([navigator.serviceWorker?.getRegistration().then(r=>r?[r.installing?.state,r.waiting?.state,r.active?.state]:'none'),new Promise(r=>setTimeout(()=>r('sw no answer'),2000))]),wake:typeof wakeLock}))));
    ev=[];t0=Date.now();try{await old({timeout:8000});console.log('HANG second reload works '+JSON.stringify(ev))}catch(x){console.log('HANG second reload fails too '+JSON.stringify(ev));
     ev=[];t0=Date.now();try{await pg.goto('https://yuraka1.github.io/london-walks/?x=1',{timeout:8000});console.log('HANG goto works '+JSON.stringify(ev))}catch(y){console.log('HANG goto fails '+JSON.stringify(ev))}
     const p2=await pg.context().newPage();try{await p2.goto('https://yuraka1.github.io/london-walks/',{timeout:8000});console.log('HANG a new tab works')}catch(y){console.log('HANG a new tab fails')}}
    process.exit(9)}};const D0=new Date();const key=n=>{const d=new Date(D0.getTime()+n*86400000);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
  const load=async(edit={},ls={})=>{await pg.evaluate(([S,edit,rows,id,ls])=>{['lw-days','lw-day-view','lw-route-meta','lw-meals-no'].forEach(k=>localStorage.removeItem(k));localStorage.setItem('lw-stops',JSON.stringify(S.map((x,i)=>({...x,id:rows[i].id,...(edit[i]||{})}))));localStorage.setItem('lw-cloud-route-id',id);localStorage.setItem('lw-finish-mode','last');Object.entries(ls).forEach(([k,v])=>localStorage.setItem(k,typeof v==='string'?v:JSON.stringify(v)))},[S,edit,rows,id,ls]);await pg.reload();await W(2600)};
  const st=()=>pg.evaluate(()=>({bar:[...dayBar.children].map(b=>b.innerText.replace(/\s+/g,' ')+(b.getAttribute('aria-pressed')==='true'?' *':'')),list:[...document.querySelectorAll('#stops .stop')].map(e=>e.querySelector('.num').textContent+e.querySelector('.name').textContent).join(' '),heads:[...document.querySelectorAll('.day-head')].map(e=>e.textContent),prog:visitProgress.innerText.replace(/\s+/g,' '),all:stops.map(s=>s.name+(s.day||'')).join(' '),pins:markers.length,toast:routeActionStatus.textContent,meal:mealCard.innerText}));
  const btn=async(t,root='#screen-route')=>{await pg.evaluate(([t,root])=>{const b=[...document.querySelectorAll(root+' button')].find(b=>b.textContent.startsWith(t));if(!b)throw Error('no button '+t);b.click()},[t,root]);await W()};
  const DAYS=[{n:1,date:'',startTime:'10:00',budget:420},{n:2,date:'',startTime:'09:30',budget:420}],split=Object.fromEntries(S.map((_,i)=>[i,{day:i<3?1:2}]));
  await load();let s=await st();ok('one day: no day bar',s.bar.length===0&&s.list==='1A 2B 3C 4D 5E 6F',s);
  ok('confusing button is gone, the new one is there',!s.prog.includes('further along')&&s.prog.includes('Start the walk'),s.prog);
  await btn('Start the walk');await btn('We are here');await btn('Done, next');s=await st();ok('marks the stop and moves on',s.list.startsWith('✓A')&&/^(Whole day )?B /.test(s.prog)&&s.toast.includes('Marked as visited: A. Next: B'),s);
  // from Create to the Route screen
  await load();await pg.evaluate(d=>{lwShowScreen('create');lwTripDayCount.value=2;lwTripDate.value=d;lwMakeDays.click();lwUseDays.click()},key(0));await W(700);s=await st();
  ok('plan is shown on the Route screen, today is open',s.bar.length===3&&s.bar[0].endsWith('*')&&s.bar[2].startsWith('All days')&&s.list.split(' ').length===3&&s.pins===3&&s.prog.startsWith('Next: A')&&s.prog.includes('0 of 3'),s);ok('no stop is lost',s.all.split(' ').length===6&&/1 .*1 .*1 .*2 .*2 .*2$/.test(s.all),s.all);
  await pg.evaluate(()=>window.scrollTo(0,0));await pg.screenshot({path:__dirname+'/out/days-route.png'});
  await btn('All days');s=await st();ok('all days: grouped under headings',s.heads.length===2&&s.list.split(' ').length===6&&s.pins===6&&!s.meal,s);await pg.evaluate(()=>document.querySelector('.day-head').scrollIntoView());await pg.screenshot({path:__dirname+'/out/days-all.png'});
  // working inside a day
  await load(split,{'lw-days':DAYS});s=await st();ok('opens the first unfinished day',s.bar[0].endsWith('*')&&s.list==='1A 2B 3C',s);
  await btn('Day 2');s=await st();ok('second day: own numbers, next stop and map',s.list==='1D 2E 3F'&&s.prog.includes('Next: D')&&s.pins===3,s);ok('directions only for this day',await pg.evaluate(()=>{const u=new URL(openMapsButton.href).searchParams;return u.get('origin')===stops[3].lat+','+stops[3].lon&&u.get('destination')===stops[5].lat+','+stops[5].lon}));
  await pg.reload();await W(2600);s=await st();ok('open day survives reload',s.bar[1].endsWith('*'),s);
  await pg.evaluate(()=>move(3,-1));s=await st();ok('a stop does not slip into another day',s.all==='A1 B1 C1 D2 E2 F2',s.all);await pg.evaluate(()=>move(3,1));s=await st();ok('order changes inside the day',s.all==='A1 B1 C1 E2 D2 F2',s.all);
  await pg.evaluate(()=>{stops.push({name:'N',address:'n',lat:51.5,lon:-.1});save()});s=await st();ok('a new stop joins the open day',s.all.endsWith('N2'),s.all);
  await pg.evaluate(()=>editStop(stops.findIndex(s=>s.name==='N')));await W();await pg.selectOption('.stop-edit label:has-text("Day") select','1');await pg.click('.stop-edit button[type=submit]');await W();s=await st();ok('a stop can be moved to another day',s.all==='A1 B1 C1 N1 E2 D2 F2'&&!s.list.includes('N'),s);
  await btn('Day 1');await btn('Start the walk');for(let i=0;i<4;i++){await btn('We are here');await btn('Done')}s=await st();ok('day finished: offers the next one',s.bar[0].includes('done')&&s.prog.includes('Go to Day 2'),s);await pg.evaluate(()=>closePassed());await btn('Go to Day 2');s=await st();ok('and opens it',s.bar[1].endsWith('*')&&s.prog.includes('0 of 3'),s);
  await pg.evaluate(()=>{stops=stops.filter(s=>s.name!=='N');save()});
  // cloud
  await load(split,{'lw-days':[{...DAYS[0],date:key(3)},{...DAYS[1],date:key(4)}],'lw-route-meta':{title:'Trip'}});await pg.evaluate(()=>lwSaveCloud());await W(500);const db=async()=>(await D.q('select d.day_number n,d.travel_date::text t,d.start_time::text s,string_agg(rs.name,\'\' order by ds.position) x from route_days d join route_day_stops ds on ds.day_id=d.id join route_stops rs on rs.id=ds.stop_id where d.route_id=$1 group by 1,2,3 order by 1',[id])).map(r=>r.n+':'+r.x+':'+r.s).join(' ');let x=await db();ok('Save route also saves the days',x==='1:ABC:10:00:00 2:DEF:09:30:00',x);
  await pg.evaluate(id=>{localStorage.removeItem('lw-days');cloudRouteSelect.value=id;return lwLoadCloud()},id).catch(()=>{});await W(3200);s=await st();ok('days come back from the cloud with dates',s.bar.length===3&&/Day 1 · \w{3} \d+/.test(s.bar[0])&&s.list==='1A 2B 3C',s);
  x=await pg.evaluate(()=>{showDay(2);return routeMeta()});ok('each day has its own date and start',x.date===key(4)&&x.startTime==='09:30',x);
  await pg.evaluate(()=>{lwShowScreen('create');lwTripDayCount.value=1;lwMakeDays.click();lwUseDays.click()});await W();s=await st();ok('back to one day',!s.bar.length&&s.list.split(' ').length===6,s);await pg.evaluate(()=>lwSaveCloud());await W(500);await pg.evaluate(id=>{cloudRouteSelect.value=id;return lwLoadCloud()},id).catch(()=>{});await W(3200);s=await st();ok('and it stays one day after loading',!s.bar.length&&s.list.split(' ').length===6,s);
  // import
  await pg.evaluate(p=>{routeJson.value=JSON.stringify(p);importRoute()},{title:'Two',date:key(0),startTime:'09:00',stops:[1,1,2,2].map((day,i)=>({day,name:'S'+i,address:'s'+i,lat:51.5,lon:-.1-i*.01}))});await W();s=await st();ok('imported plan is split into days with dates',s.bar.length===3&&s.all==='S01 S11 S22 S32'&&s.list==='1S0 2S1',s);x=await pg.evaluate(()=>dayPlan.map(d=>d.date));ok('dates follow',x[0]===key(0)&&x[1]===key(1),x);
  await pg.evaluate(p=>{routeJson.value=JSON.stringify(p);importRoute()},{title:'One',stops:[{name:'Z',address:'z',lat:51.5,lon:-.1}]});await W();s=await st();ok('a one-day import clears the days',!s.bar.length&&s.all==='Z',s);
  ok('no database errors',!errsDb.length,errsDb);ok('no page errors',!errs.length,errs);
 },{stops:S})})().catch(e=>{console.error(e);process.exit(1)})
