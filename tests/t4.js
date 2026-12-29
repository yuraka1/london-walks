const fs=require('fs');const F=require('path').join(__dirname,'..','index.html');
const src=fs.readFileSync(__dirname+'/run.js','utf8').replace("pg.on('dialog',d=>d.accept())","pg.on('dialog',d=>{(global.dlg=global.dlg||[]).push(d.message());global.deny?d.dismiss():d.accept()})").replace("if(url.includes('supabase.co')){","if(url.includes('supabase.co')){if(global.dbHook){const z=await global.dbHook(q,url);if(z!==undefined)return r.fulfill({status:z.status||200,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-expose-headers':'*',...(z.h||{})},contentType:'application/json',body:JSON.stringify(z.body)})}");
const m={exports:{}};new Function('require','module','__dirname',src)(require,m,__dirname);const run=m.exports;
const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(c?'':' '+JSON.stringify(x)));if(!c)process.exitCode=1};
const S=[{name:'A',address:'a',lat:51.5138,lon:-0.0984}];
(async()=>{const D=await require('./db.js')();let role='owner',owner=null;
 const ids={};for(const t of ['One','Two','Three']){ids[t]=await D.mk(t);await D.rep(ids[t],[{position:0,name:'A',address:'a'}])}
 global.dbHook=async(q,url)=>{if(q.method()==='OPTIONS'||url.includes('/auth/'))return;const u=new URL(url),t=u.pathname.split('/').pop(),b=JSON.parse(q.postData()||'{}'),id=(u.searchParams.get('route_id')||u.searchParams.get('id')||'').replace('eq.','');
  try{if(u.pathname.includes('/rpc/')){const k=Object.keys(b);return{body:(await D.q(`select ${t}(${k.map((x,i)=>x+'=>$'+(i+1)+(x==='p_stops'?'::jsonb':'')).join()}) v`,k.map(x=>typeof b[x]==='object'&&b[x]?JSON.stringify(b[x]):b[x])))[0].v}}
   if(t==='routes'&&q.method()==='PATCH'){if(!('deleted_at' in b))return{body:[]};const n=(await D.q('update routes set deleted_at=$2 where id=$1 and deleted_at is null returning 1',[id,b.deleted_at])).length;return{body:[],h:{'content-range':'*/'+n}}}
   if(t==='routes')return{body:(await D.q('select * from routes where deleted_at is null order by title')).map(x=>owner?{...x,owner_id:owner}:x)};
   if(t==='route_stops')return{body:await D.q('select * from route_stops where route_id=$1 order by position',[id])};
   if(t==='family_members')return{body:(await D.q('select * from family_members')).map(x=>({...x,role}))};return{body:[]}
  }catch(e){return{status:400,body:{code:'P0001',message:e.message}}}};
 const ui=pg=>pg.evaluate(()=>({titles:[...document.querySelectorAll('.route-card-title')].map(x=>x.textContent).sort().join(),dels:+(deleteOpenButton.style.display!=='none'),fb:document.getElementById('cloudActionFeedback').textContent,open:localStorage.getItem('lw-cloud-route-id'),stops:JSON.parse(localStorage.getItem('lw-stops')).length,mode:document.getElementById('cloudEditMode').textContent}));
 const click=async(pg,t)=>{await pg.evaluate(t=>lwDeleteCloudRoute(t.id,t.t,null),{id:ids[t],t});await pg.waitForTimeout(600)};
 await run(F,async(pg,{errs})=>{
  await pg.evaluate(id=>localStorage.setItem('lw-cloud-route-id',id),ids.Two);await pg.reload();await pg.waitForTimeout(2200);await pg.evaluate(()=>lwShowScreen('library'));await pg.waitForTimeout(500);
  await pg.screenshot({path:__dirname+'/out/library.png'});let s=await ui(pg);ok('the open walk has a delete button on its page, the list has none',s.dels===1&&!await pg.evaluate(()=>/Delete/.test(familyRouteCards.innerText)),s);
  global.deny=true;await click(pg,'One');s=await ui(pg);ok('cancel keeps the route',s.titles==='One,Three,Two',s);global.deny=false;
  await click(pg,'One');s=await ui(pg);ok('other route deleted, open one stays',s.titles==='Three,Two'&&s.open===ids.Two&&s.fb.startsWith('Deleted: One'),s);
  await pg.evaluate(()=>{lwWalkSession='x'});await click(pg,'Two');s=await ui(pg);ok('blocked during an active walk',s.titles==='Three,Two',s);await pg.evaluate(()=>{lwWalkSession=null});
  await click(pg,'Two');s=await ui(pg);ok('open walk deleted: it is closed, the list is shown',s.titles==='Three'&&s.open===null&&s.stops===0&&s.fb.startsWith('Deleted: Two')&&await pg.evaluate(()=>document.querySelector('.lw-screen.active').id==='screen-library'),s);await pg.evaluate(S=>{stops=S;save()},S);
  await pg.evaluate(()=>{document.getElementById('cloudRouteTitle').value='Again';return lwSaveCloud()});s=await ui(pg);ok('saving afterwards creates a new route',s.titles==='Again,Three',s);
  const open=s.open;await D.q('update routes set deleted_at=now() where id=$1',[open]);await pg.evaluate(()=>lwRefreshCloud());s=await ui(pg);ok('route deleted by another member is detached',s.open===null&&s.titles==='Again,Three',s);
  await click(pg,'Three');s=await ui(pg);ok('last saved route deleted, only the one on this phone is left',s.titles==='Again'&&s.fb.startsWith('Deleted: Three'),s);ok('no page errors',!errs.length,errs);
 },{stops:S});
 await D.db.exec('reset role');const left=(await D.q('select (select count(*)::int from routes) r,(select count(*)::int from route_stops) s'))[0];ok('rows stay in the database',left.r===4&&left.s===4,left);await D.db.exec('set role authenticated');
 await D.mk('Four');role='member';owner='99999999-9999-4999-8999-999999999999';
 await run(F,async pg=>{const s=await ui(pg);ok('plain member cannot delete someone else\'s route in the app',s.titles==='Four,New walk'&&s.dels===0,s)},{stops:S});
})().catch(e=>{console.error(e);process.exit(1)})
