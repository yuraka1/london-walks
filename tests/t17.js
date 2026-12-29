const fs=require('fs');const F=process.argv[2]||require('path').join(__dirname,'..','index.html');
const src=fs.readFileSync(__dirname+'/run.js','utf8').replace("viewport:{","geolocation:{latitude:51.5138,longitude:5,accuracy:1000},permissions:['geolocation'],viewport:{").replace("pg.on('dialog',d=>d.accept())","pg.on('dialog',d=>{(global.dlg=global.dlg||[]).push(d.message());d.accept()})")
 .replace("if(url.includes('supabase.co')){","if(url.includes('supabase.co')){const z=await global.dbHook(q,url);if(z!==undefined)return r.fulfill({status:z.status||200,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'},contentType:'application/json',body:JSON.stringify(z.body)});");
const m={exports:{}};new Function('require','module','__dirname',src)(require,m,__dirname);const run=m.exports;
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




 const id2=await D.mk('Other');await D.rep(id2,[{position:0,name:'Z',address:'z st',latitude:51.5,longitude:-.1}]);
 await run(F,async(pg,{errs})=>{const W=(ms=300)=>pg.waitForTimeout(ms);
  const ui=()=>pg.evaluate(()=>({text:document.getElementById('screen-library').innerText+document.getElementById('openRoute').textContent,state:cloudEditMode.textContent,save:saveCloudButton.style.display!=='none'?saveCloudButton.textContent:'',copy:copyRouteButton.style.display!=='none',name:cloudRouteTitle.value,fb:cloudActionFeedback.textContent,cards:[...document.querySelectorAll('.route-card')].map(c=>c.innerText.replace(/\s+/g,' ')),open:document.querySelectorAll('.route-card.open').length,active:document.querySelector('.lw-screen.active').id,stops:stops.map(s=>s.name).join(''),id:localStorage.getItem('lw-cloud-route-id')}));
  const lib=async()=>{await pg.evaluate(()=>lwShowScreen('library'));await W()};const card=async t=>{await pg.evaluate(t=>[...document.querySelectorAll('.route-card')].find(c=>c.innerText.includes(t)).click(),t);await W(3200)};
  await lib();let u=await ui();ok('new route: says where it is',u.state.includes('Only on this device')&&u.save==='Save for the family'&&!u.copy,u);
  ok('no technical words',!/cloud|Mode|Step|Supabase|List refreshed|Routes: \d/i.test(u.text),u.text);
  await card('Walk');await lib();u=await ui();ok('opened route: saved, no save button',u.state.startsWith('Saved.')&&!u.save&&u.copy&&u.name==='Walk'&&u.stops==='ABCDEF',u);ok('the open one is marked',u.open===1&&await pg.evaluate(()=>document.querySelector('.route-card.open').innerText.startsWith('Walk')),u.cards);
  await pg.evaluate(()=>scrollTo(0,0));await pg.screenshot({path:__dirname+'/out/lib-saved.png'});
  await pg.reload();await W(2800);await lib();ok('still saved after reopening',(await ui()).state.startsWith('Saved.'));
  await pg.evaluate(()=>move(0,1));await W();u=await ui();ok('a change is noticed',u.state.includes('changes your family does not see')&&u.save==='Save changes',u);await pg.evaluate(()=>scrollTo(0,0));await pg.screenshot({path:__dirname+'/out/lib-changes.png'});
  await pg.evaluate(()=>move(0,1));await W();ok('undoing it by hand counts as saved',(await ui()).state.startsWith('Saved.'));
  await pg.evaluate(()=>lwShowScreen('route'));await W();await pg.click('#walkMore');await pg.fill('#cloudRouteTitle','Walk 2');await W();ok('a new name counts as a change',(await ui()).save==='Save changes');global.dlg=[];await pg.click('#saveCloudButton');await W(900);u=await ui();ok('saved with one clear question',u.state.startsWith('Saved.')&&u.fb==='Saved: Walk 2.'&&dlg.length===1&&dlg[0].includes('Everyone in your family will see them'),{u,dlg});ok('name is in the list',u.cards.some(c=>c.startsWith('Walk 2')),u.cards);
  // copy
  await pg.click('#copyRouteButton');await W(1000);u=await ui();ok('copy is a separate route and is open',u.name==='Walk 2 (copy)'&&u.id!==id&&u.cards.length===3&&u.state.startsWith('Saved.'),u);
  const n=async r=>(await D.q('select count(*)::int c from route_stops where route_id=$1',[r]))[0].c;ok('original keeps its stops',await n(id)===6&&await n(u.id)===6);
  global.netDown=true;await pg.click('#copyRouteButton');await W(900);global.netDown=false;let v=await ui();ok('failed copy: the route stays open',v.id===u.id&&v.fb.includes('Could not save'),v);
  // switching with unsaved changes
  await pg.evaluate(()=>move(0,1));global.dlg=[];await card('Other');u=await ui();ok('asks before losing changes',dlg.length===1&&dlg[0].includes('has changes that are not saved')&&u.stops==='Z',{dlg,u});
  // new
  global.dlg=[];await pg.evaluate(()=>lwNewRoute());await W();u=await ui();ok('new route is empty, nothing asked, list untouched',u.stops===''&&u.active==='screen-route'&&!dlg.length&&u.id===null&&await n(id2)===1,u);await lib();u=await ui();ok('empty route explained',u.state.includes('This walk is empty')&&!u.save,u);
  ok('no database errors',!errsDb.length,errsDb);ok('no page errors',!errs.length,errs);
 },{stops:S})})().catch(e=>{console.error(e);process.exit(1)})
