const fs=require('fs');const F=require('path').join(__dirname,'..','index.html');
const {chromium}=require('playwright-core');
let src=fs.readFileSync(__dirname+'/run.js','utf8').replace("reqs.push(","global.hook&&await global.hook(q,url,r,h)?0:reqs.push(");
// route REST/RPC calls to the local database rebuilt from the repo migrations
const mkRun=()=>{const m={exports:{}};new Function('require','module','__dirname',src.replace("if(url.includes('supabase.co')){","if(url.includes('supabase.co')){if(global.dbHook){const z=await global.dbHook(q,url);if(z!==undefined)return r.fulfill({status:z.status||200,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'},contentType:'application/json',body:JSON.stringify(z.body)})}"))(require,m,__dirname);return m.exports};
const run=mkRun();const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(c?'':' '+JSON.stringify(x)));if(!c)process.exitCode=1};
const S=[{name:'A',address:'a',lat:51.5138,lon:-0.0984},{name:'B',address:'b',lat:51.5131,lon:-0.1419}];
(async()=>{
 // hours
 const h=await run(F,pg=>pg.evaluate(()=>{const D=(d,hh,mm=0)=>new Date(2026,11,20+d,hh,mm);const P=(...p)=>({regularOpeningHours:{periods:p.map(([a,b,c,d,e,f])=>({open:{day:a,hour:b,minute:c},...(d===undefined?{}:{close:{day:d,hour:e,minute:f}})}))}});
  return {noon:lwPlaceOpenAt(P([1,9,0,1,18,0]),D(1,12)),before:lwPlaceOpenAt(P([1,9,0,1,18,0]),D(1,8,59)),atClose:lwPlaceOpenAt(P([1,9,0,1,18,0]),D(1,18)),bar1am:lwPlaceOpenAt(P([5,18,0,6,2,0]),D(6,1)),bar3am:lwPlaceOpenAt(P([5,18,0,6,2,0]),D(6,3)),satToSun:lwPlaceOpenAt(P([6,18,0,0,2,0]),D(0,1)),h24:lwPlaceOpenAt(P([0,0,0]),D(3,4)),none:lwPlaceOpenAt({},D(1,1)),holiday:lwPlaceOpenAt({...P([1,9,0,1,18,0]),currentOpeningHours:{periods:[{open:{day:2,hour:9,minute:0},close:{day:2,hour:18,minute:0}}]}},D(1,12))}}),{stops:S});
 ok('opening hours',JSON.stringify(h)===JSON.stringify({noon:true,before:false,atClose:false,bar1am:true,bar3am:false,satToSun:true,h24:true,none:null,holiday:false}),h);
 const s=await run(F,pg=>pg.evaluate(async()=>{const all=(o,c)=>[0,1,2,3,4,5,6].map(day=>({open:{day,hour:o,minute:0},close:{day,hour:c,minute:59}}));const n=new Date().getHours();window.lwSearchPlaces=async()=>({places:[['Open',all(0,23)],['Closed',all((n+3)%24,(n+3)%24)],['NoHours',null]].map(([x,p],i)=>({id:''+i,displayName:{text:x},location:{latitude:51.5139,longitude:-0.1000-i/5000},rating:4.6,...(p?{regularOpeningHours:{periods:p}}:{})}))});await findNearbyPlaces();await searchAlongRoute();return [...document.querySelectorAll('#nearbyResults b')].map(x=>x.textContent).sort().join()}),{stops:S});
 ok('search shows open, hides closed',s==='NoHours,Open',s);
 // real database rebuilt locally
 const D=await require('./db.js')();let invites=[];
 global.dbHook=async(q,url)=>{if(q.method()==='OPTIONS'||url.includes('/auth/'))return;const u=new URL(url),t=u.pathname.split('/').pop(),b=JSON.parse(q.postData()||'{}');
  try{if(u.pathname.includes('/rpc/')){const k=Object.keys(b);if(t==='accept_family_invite')invites.push(b.p_token);
    const v=(await D.q(`select ${t}(${k.map((x,i)=>x+'=>$'+(i+1)+(x==='p_stops'||x==='p_days'?'::jsonb':'')).join()}) v`,k.map(x=>typeof b[x]==='object'&&b[x]?JSON.stringify(b[x]):b[x])))[0].v;return{body:v}}
   const id=(u.searchParams.get('route_id')||u.searchParams.get('id')||'').replace('eq.','');
   if(t==='route_stops'&&q.method()==='GET')return{body:await D.q('select * from route_stops where route_id=$1 order by position',[id])};
   if(t==='routes'&&q.method()==='GET')return{body:await D.q('select * from routes where deleted_at is null')};
   if(t==='routes'&&q.method()==='PATCH'){await D.q('update routes set title=$2 where id=$1',[id,b.title]);return{body:[]}}
   if(t==='family_members')return{body:await D.q('select * from family_members')};return{body:[]};
  }catch(e){return{status:400,body:{code:'P0001',message:e.message}}}};
 const save=async pg=>{await pg.evaluate(()=>lwSaveCloud());return pg.evaluate(()=>document.getElementById('cloudActionFeedback').textContent)};
 const cnt=async()=>(await D.q('select (select count(*)::int from routes) r,(select count(*)::int from route_day_stops) d'))[0];
 await run(F,async pg=>{
  await pg.evaluate(()=>document.getElementById('cloudRouteTitle').value='One');let f=await save(pg);
  await pg.evaluate(()=>lwPersistDayPlan([{dayNumber:1,stopIndexes:[1,0]}]));let c=await cnt();ok('plan saved',c.r===1&&c.d===2,{c,f});
  await save(pg);c=await cnt();ok('plan survives second save',c.r===1&&c.d===2,c);
  await pg.evaluate(()=>{stops[0].name='A renamed';stops.reverse();stops.push({name:'C',address:'c',lat:51.51,lon:-.12});save()});await save(pg);c=await cnt();ok('plan survives rename+reorder+add',c.d===2,c);
  const pl=(await D.q('select s.name from route_day_stops x join route_stops s on s.id=x.stop_id order by x.position')).map(x=>x.name).join();ok('plan points to the same stops',pl==='B,A renamed',pl);
  await D.q("delete from route_stops where name='C'");f=await save(pg);ok('stop removed by another member does not block saving',f.startsWith('Saved: '),f);
  await pg.evaluate(()=>{document.getElementById('routeJson').value=JSON.stringify({title:'Rome',stops:[{name:'X',address:'x',lat:41.9,lon:12.5}]});return importRoute()});f=await save(pg);
  const rs=await D.q('select title,(select count(*)::int from route_stops s where s.route_id=r.id) n from routes r order by title');ok('import creates its own route',JSON.stringify(rs)===JSON.stringify([{title:'One',n:3},{title:'Rome',n:1}]),{rs,f});
  await pg.evaluate(()=>{lwDetachCloudRoute();document.getElementById('cloudRouteTitle').value='Copy'});f=await save(pg);c=await cnt();ok('copy of an open route saves',c.r===3&&f.startsWith('Saved: '),{c,f});
 },{stops:S});
 // invitations
 const tok=(await D.q('select create_family_invite($1,$2) t',[D.fam,'t@e.com']))[0].t;let dialogs=[];
 await run(F,async pg=>{ok('login screen mentions invitation',(await pg.evaluate(()=>document.getElementById('loginStatus').textContent)).includes('family invitation'));
  // simulate Google returning to the fixed URL in the same browser
  const s=await pg.evaluate(()=>localStorage.getItem('lw-pending-invite'));ok('token kept before sign-in',s===tok,s);ok('and gone from the address',!(await pg.evaluate(()=>location.href)).includes(tok))},{signedIn:'',query:'?invite='+tok,stops:S});
 await run(F,async pg=>{ok('a link of today: the token after #, kept and gone from the address',await pg.evaluate(t=>localStorage.getItem('lw-pending-invite')===t&&!location.href.includes(t),tok));
  await pg.evaluate(()=>{localStorage.removeItem('lw-pending-invite');location.hash='invite=second-one'});await pg.waitForFunction(()=>localStorage.getItem('lw-pending-invite')==='second-one',null,{timeout:8000}).catch(()=>{});ok('opened in the page that is already there',await pg.evaluate(()=>localStorage.getItem('lw-pending-invite')==='second-one'))},{signedIn:'',query:'#invite='+tok,stops:S});
 const inv=async(t,pre)=>{const b=invites.length;return run(F,async pg=>{pg.on('dialog',d=>dialogs.push(d.message()));await pg.evaluate(x=>localStorage.setItem('lw-pending-invite',x),t);await pg.reload();await pg.waitForTimeout(2500);return{calls:invites.slice(b),left:await pg.evaluate(()=>localStorage.getItem('lw-pending-invite')),fam:await pg.evaluate(()=>cloudActions.style.display)}},{stops:S})};
 let r=await inv(tok);const acc=(await D.db.query('select 1')) && (await (async()=>{await D.db.exec('reset role');const x=(await D.q('select accepted_at is not null a from family_invites'))[0].a;await D.db.exec('set role authenticated');return x})());
 ok('invitation accepted after Google return',r.calls.length===1&&r.left===null&&acc&&r.fam==='block',{r,acc});
 r=await inv('bad');ok('bad invitation is reported once and dropped',r.left===null&&dialogs.length===1&&dialogs[0].includes('invalid or expired'),{r,dialogs});
 // baseline sign-in
 global.dbHook=null;const e=await run(F,async(pg,{errs})=>({errs,s:await pg.evaluate(()=>document.getElementById('authStatus').textContent)}),{stops:S});ok('sign-in still works, no page errors',!e.errs.length&&e.s.startsWith('Signed in'),e);
})().catch(e=>{console.error(e);process.exit(1)})
