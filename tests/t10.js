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
  const db=async()=>(await D.q("select name,visited v,actual_arrival_at a,actual_departure_at d from route_stops where route_id=$1 order by position",[id])),W=ms=>pg.waitForTimeout(ms);
  await pg.evaluate(()=>{setOfDay('how','later');openReady(false);startWalk()});await W(1600);ok('the phone sees that we are here',await pg.evaluate(()=>isHere(stops[0])));
  // The clock of the record is moved back instead of waiting.
  await pg.evaluate(()=>{keepStay({...stay,at:Date.now()-20*60000,came:true})});await cx.setGeolocation({latitude:51.5138,longitude:-.103,accuracy:10});await W(600);await pg.evaluate(()=>{awaySince-=50000});await cx.setGeolocation({latitude:51.5138,longitude:-.1031,accuracy:10});await W(2600);
  let r=await db();ok('left: visited and both hours are in the database without Save',r[0].v&&r[0].a&&r[0].d&&Math.abs(new Date(r[0].d)-new Date(r[0].a)-20*60000)<60000&&!r[1].v,r);
  ok('no track and no points are written',await (async()=>{await D.db.exec('reset role');const x=(await D.db.query('select (select count(*)::int from route_track_points)+(select count(*)::int from route_track_sessions) n')).rows[0].n;await D.db.exec('set role authenticated');return x===0})());
  await pg.evaluate(()=>undoLate());await W(2000);r=await db();ok('Undo takes them back there too',!r[0].v&&!r[0].a&&!r[0].d,r);
  await pg.evaluate(()=>toggleVisited(1));await W(2000);r=await db();ok('a mark from the list: visited, no hours',r[1].v&&!r[1].a&&!r[1].d,r);
  ok('no page or database errors',!errs.length&&!errsDb.length,{errs,errsDb});
 },{stops:S})})().catch(e=>{console.error(e);process.exit(1)})
