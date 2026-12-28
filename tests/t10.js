const fs=require('fs');const F=process.argv[2]||require('path').join(__dirname,'..','index.html');
const src=fs.readFileSync(__dirname+'/run.js','utf8').replace("viewport:{","geolocation:{latitude:51.5138,longitude:-0.0984,accuracy:10},permissions:['geolocation'],viewport:{").replace("pg.on('dialog',d=>d.accept())","pg.on('dialog',d=>{(global.dlg=global.dlg||[]).push(d.message());d.accept()})")
 .replace("if(url.includes('supabase.co')){","if(url.includes('supabase.co')){const z=await global.dbHook(q,url);if(z!==undefined)return r.fulfill({status:z.status||200,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'},contentType:'application/json',body:JSON.stringify(z.body)});");
const m={exports:{}};new Function('require','module','__dirname',src)(require,m,__dirname);const run=m.exports;
const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(c?'':' '+JSON.stringify(x)));if(!c)process.exitCode=1};
const S=[['A',-.0984],['B',-.1100],['C',-.1200]].map(([n,lon])=>({name:n,address:n.toLowerCase(),lat:51.5138,lon}));
(async()=>{const D=await require('./db.js')();const errsDb=[];
 const id=await D.mk('Walk');await D.rep(id,S.map((s,i)=>({position:i,name:s.name,address:s.address,latitude:s.lat,longitude:s.lon})));
 const rows=await D.q('select id,name from route_stops where route_id=$1 order by position',[id]);
 // generic PostgREST subset on top of the local database, with row level security active
 global.dbHook=async(q,url)=>{if(q.method()==='OPTIONS')return{body:''};if(url.includes('/auth/'))return;if(global.netDown)return{status:503,body:{message:'offline'}};const u=new URL(url),t=u.pathname.split('/').pop(),b=JSON.parse(q.postData()||'null'),single=(q.headers().accept||'').includes('vnd.pgrst.object');
  const w=[],a=[];for(const [k,v] of u.searchParams){if(['select','order','limit','columns'].includes(k))continue;const m2=v.match(/^(not\.)?(eq|is|in)\.(.*)$/);if(!m2)continue;if(m2[2]==='is')w.push(`"${k}" is ${m2[1]?'not ':''}null`);else if(m2[2]==='in'){a.push(m2[3].slice(1,-1).split(','));w.push(`"${k}"::text=any($${a.length})`)}else{a.push(m2[3]);w.push(`"${k}"::text=$${a.length}`)}}
  const where=w.length?' where '+w.join(' and '):'';
  try{if(u.pathname.includes('/rpc/')){const k=Object.keys(b);return{body:(await D.q(`select ${t}(${k.map((x,i)=>x+'=>$'+(i+1)+(x==='p_stops'?'::jsonb':'')).join()}) v`,k.map(x=>typeof b[x]==='object'&&b[x]?JSON.stringify(b[x]):b[x])))[0].v}}
   let r;if(q.method()==='GET')r=await D.q(`select * from ${t}${where}${u.searchParams.get('order')?' order by '+u.searchParams.get('order').replace(/\.(asc|desc)/g,' $1'):''}`,a);
   else if(q.method()==='POST'){const k=Object.keys(b);r=await D.q(`insert into ${t}(${k.join()}) values(${k.map((_,i)=>'$'+(i+1)).join()})${u.searchParams.get('select')?' returning *':''}`,k.map(x=>b[x]))}
   else if(q.method()==='PATCH'){const k=Object.keys(b);r=await D.q(`update ${t} set ${k.map((x,i)=>`${x}=$${a.length+i+1}`).join()}${where}`,[...a,...k.map(x=>b[x])])}
   return{body:single?r[0]:r||[]}
  }catch(e){errsDb.push(t+' '+q.method()+': '+e.message);return{status:400,body:{code:'P0001',message:e.message}}}};
 await run(F,async(pg,{errs,cx})=>{
  await pg.evaluate(([id,rows])=>{localStorage.setItem('lw-cloud-route-id',id);const s=JSON.parse(localStorage.getItem('lw-stops'));s.forEach((x,i)=>x.id=rows[i].id);localStorage.setItem('lw-stops',JSON.stringify(s))},[id,rows]);await pg.reload();await pg.waitForTimeout(2500);
  const st=()=>pg.evaluate(()=>({opts:[...lwWalkStopSelect.options].map(o=>o.textContent),badge:lwWalkBadge.textContent,gps:lwWalkGps.textContent,km:lwWalkDistance.textContent,msg:lwWalkStatus.textContent,dis:['lwWalkFinish','lwWalkArrive','lwWalkLeave'].map(i=>document.getElementById(i).disabled),op:getComputedStyle(document.getElementById('lwWalkFinish')).opacity,sel:lwWalkStopSelect.selectedOptions[0]?.textContent}));
  await pg.evaluate(()=>liveWalkPanel.scrollIntoView());await pg.screenshot({path:__dirname+'/out/live.png'});let s=await st();ok('stop list filled before the start',s.opts.length===3,s);ok('unavailable buttons look unavailable',s.dis.every(Boolean)&&+s.op<1,s);
  await pg.evaluate(()=>lwStartWalk());await pg.waitForTimeout(1200);s=await st();ok('walk starts and GPS turns on',s.badge==='Recording'&&s.gps.startsWith('GPS ±'),s);
  ok('nearby stop recognised',s.msg.includes('near “A'),s);
  await pg.evaluate(()=>lwWalkArrive());await pg.waitForTimeout(300);s=await st();ok('arrival recorded',s.msg.startsWith('Arrival recorded: A'),s);
  await pg.evaluate(()=>lwWalkLeave());await pg.waitForTimeout(300);s=await st();ok('departure recorded, next is B',s.msg.includes('Next stop: B')&&s.sel.includes('B'),s);
  for(let i=1;i<=6;i++){await cx.setGeolocation({latitude:51.5138,longitude:-.0984-i*.0019,accuracy:10});await pg.waitForTimeout(350)}s=await st();ok('distance grows',parseFloat(s.km)>=0.7,s);ok('arrival at B noticed',s.msg.includes('near “B'),s);
  // local order differs from the cloud order
  await pg.evaluate(()=>move(1,1));await pg.waitForTimeout(200);await pg.evaluate(()=>{lwWalkSelect(stops.findIndex(x=>x.name==='B'))});await pg.evaluate(()=>lwWalkArrive());await pg.waitForTimeout(300);
  let ev=await D.q('select e.stop_name,s.name from route_visit_events e join route_stops s on s.id=e.stop_id order by e.created_at');ok('visit goes to the right stop after reordering',ev.every(e=>e.stop_name===e.name)&&ev.some(e=>e.name==='B'),ev);s=await st();ok('list follows the new order',s.opts[1]?.includes('C'),s);
  await pg.reload();await pg.waitForTimeout(3000);s=await st();ok('walk restored after reload',s.badge==='Restored'&&s.gps.startsWith('GPS ±'),s);
  await pg.evaluate(()=>lwFinishWalk());await pg.waitForTimeout(300);s=await st();const z=(await D.q('select (select count(*)::int from route_track_points) p,(select count(*)::int from route_track_sessions where ended_at is not null) f'))[0];ok('walk finished, track saved',s.badge==='Finished'&&z.f===1&&z.p>=1,{s,z});ok('no page or database errors',!errs.length&&!errsDb.length,{errs,errsDb});
 },{stops:S})})().catch(e=>{console.error(e);process.exit(1)})
