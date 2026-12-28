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
  const load=async(now,r,edit={},meta={})=>{rain=r;await pg.clock.setFixedTime(T(now));await pg.evaluate(([S,edit,meta])=>{['lw-forecast','lw-rain-ok','lw-places','lw-cloud-route-id','lw-rides'].forEach(k=>localStorage.removeItem(k));localStorage.setItem('lw-stops',JSON.stringify(S.map((x,i)=>({...x,...(edit[i]||{})}))));localStorage.setItem('lw-route-meta',JSON.stringify(meta));localStorage.setItem('lw-finish-mode','last');localStorage.setItem('lw-meals',JSON.stringify({'City Museum|city museum street':true}))},[S,edit,meta]);await pg.reload();await W(2600)};
  const st=()=>pg.evaluate(()=>({card:rainCard.innerText,plan:planCard.innerText,late:lateCard.innerText,opts:[...rainCard.querySelectorAll('.late-option')].map(b=>b.innerText.replace(/\s+/g,' ')),order:stops.map(s=>s.name+(s.visited?'✓':s.skip?'-':'')).join(', '),tr:document.querySelector('.transport')?.innerText||'',toast:routeActionStatus.textContent}));
  const click=async(t,root)=>{await pg.evaluate(([t,root])=>{const b=[...document.querySelectorAll(root+' button')].find(b=>b.textContent.startsWith(t));if(!b)throw Error('no button '+t);b.click()},[t,root]);await W()};
  const begun={visited:true,markedAt:T('11:55').toISOString()};let s;

  const far={1:{lon:-.004,visitMinutes:30},2:{name:'Far Gallery',lon:-.032,visitMinutes:30}};const j=(a,legs,d=DAY)=>({arrivalDateTime:d+'T'+a+':00',legs}),leg=(id,name,d)=>({mode:{id,name:id},duration:d,routeOptions:[{name}]});let last='';
  const ext0=global.ext;global.ext=(u,q)=>{if(u.includes('api.tfl'))last=u;return ext0(u,q)};
  const ui=()=>pg.evaluate(()=>{if(walkOn()&&!planOpen&&!window.onCard)showPlan(true);return {legs:[...document.querySelectorAll('.leg')].filter(e=>e.checkVisibility()).map(e=>e.innerText.replace(/\s+/g,' ')),next:visitProgress.innerText.replace(/\s+/g,' ')}});
  await load('10:00',{},{0:begun,...far},{date:DAY,startTime:'10:00'});await pg.evaluate(()=>{stops[0].markedAt=new Date(Date.now()).toISOString();save()});await W();let u=await ui();
  ok('only stretches over 20 min are offered',u.legs.length===1&&/About 3\d min on foot Go by transport\?/.test(u.legs[0]),u);
  // leaves Museum 10:04+30=10:34
  tfl={journeys:[j('10:56',[leg('walking','',5),leg('bus','9',12),leg('walking','',3)])]};await click('Go by transport?','#stops');await W(700);u=await ui();ok('compared for the time of leaving',/Bus 9: about 2[12] min, 8 of them on foot, leaving at about 10:35\. That is 1\d min faster/.test(u.legs[0])&&last.includes('timeIs=Departing')&&/time=103\d/.test(last)&&last.includes('date='+DAY.replace(/-/g,'')),{u,last});
  await pg.evaluate(()=>document.querySelector('.leg-answer').scrollIntoView({block:'center'}));await pg.screenshot({path:__dirname+'/out/leg.png'});
  const eta=()=>pg.evaluate(()=>timeline(whereNow()).find(r=>r.stop.name==='Far Gallery').eta);const t1=await eta();await click('Plan it this way','#stops');u=await ui();const t2=await eta();ok('planned ride is shown and speeds up the estimate',u.legs[0].startsWith('Bus 9, about 2')&&u.legs[0].includes('Walk instead')&&t1-t2>9*60000,{u,d:(t1-t2)/60000});
  ok('map link: both ends, transit',await pg.evaluate(()=>{const p=new URL(document.querySelector('.leg a').href).searchParams;return p.get('travelmode')==='transit'&&p.get('origin')===stops[1].lat+','+stops[1].lon&&p.get('destination')===stops[2].lat+','+stops[2].lon}));
  await pg.reload();await W(2600);ok('survives reload',(await ui()).legs[0].startsWith('Bus 9'));await click('Walk instead','#stops');ok('can go back to walking',(await ui()).legs[0].includes('on foot'));
  tfl='down';await click('Go by transport?','#stops');await W(700);u=await ui();ok('outside London: says so, map is offered',u.legs[0].includes('cover London only')&&u.legs[0].includes('Open the map'),u);await click('Close','#stops');
  await pg.evaluate(()=>{window.onCard=true;planOpen=false;toggleVisited(1)});await W();u=await ui();ok('next stop far away: said in the card',/Next we go to Far Gallery About 3\d min on foot/.test(u.next)&&u.next.includes('Go by transport?'),u.next);await pg.evaluate(()=>saveRide(stops[1],stops[2],{name:'Bus 9',minutes:22,outside:8}));await W();u=await ui();ok('a chosen bus is said in the card, the way is by transport',u.next.includes('Bus 9, about 22 min')&&!u.next.includes('Go by transport?')&&await pg.evaluate(()=>navigateNext.href.includes('transit')),u.next);
  await load('10:00',{},{0:begun});ok('short walks: nothing extra',(await ui()).legs.length===0);
  ok('no page errors',!errs.length,errs);
 },{stops:S})})().catch(e=>{console.error(e);process.exit(1)})
