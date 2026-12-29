const fs=require('fs');const F=process.argv[2]||require('path').join(__dirname,'..','index.html');
const src=fs.readFileSync(__dirname+'/run.js','utf8').replace("viewport:{","geolocation:{latitude:51.5138,longitude:-0.0984,accuracy:10},permissions:['geolocation'],viewport:{").replace("pg.on('dialog',d=>d.accept())","pg.on('dialog',d=>{(global.dlg=global.dlg||[]).push(d.message());d.accept()})")
 .replace("if(url.includes('supabase.co')){","if(url.includes('supabase.co')){const z=await global.dbHook(q,url);if(z!==undefined)return r.fulfill({status:z.status||200,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'},contentType:'application/json',body:JSON.stringify(z.body)});");
const m={exports:{}};new Function('require','module','__dirname',src)(require,m,__dirname);const run=m.exports;
const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(c?'':' '+JSON.stringify(x)));if(!c)process.exitCode=1};
const S=[['A',-.0984],['B',-.1100],['C',-.1200],['D',-.1300],['E',-.1400]].map(([n,lon])=>({name:n,address:n.toLowerCase(),lat:51.5138,lon}));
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

 const J=x=>JSON.stringify(x);
 await run(F,async(pg,{errs,cx})=>{const W=(ms=300)=>pg.waitForTimeout(ms);
  const at=lon=>cx.setGeolocation({latitude:51.5138,longitude:lon,accuracy:10});
  const base=async(edit)=>{await pg.evaluate(([id,rows,S,edit])=>{const s=S.map((x,i)=>({...x,id:rows[i].id,...(edit[i]||{})}));localStorage.setItem('lw-stops',JSON.stringify(s));localStorage.setItem('lw-cloud-route-id',id);localStorage.setItem('lw-finish-mode','last')},[id,rows,S,edit||{}]);await pg.reload();await W(2600)};
  const st=()=>pg.evaluate(()=>({s:stops.map(x=>x.name+(x.visited?'✓':x.skip==='unsure'?'?':x.skip?'-':'')).join(' '),next:stops.find(isAhead)?.name||null,ahead:activeStopsNow().map(x=>x.name).join(''),card:passedCard.innerText,sel:[...passedCard.querySelectorAll('[aria-pressed=true]')].map(b=>b.textContent).join(),prog:visitProgress.innerText,wait:!!passed?.waiting}));
  const click=async(t,root='#passedCard')=>{await pg.evaluate(([t,root])=>{const b=[...document.querySelectorAll(root+' button')].find(b=>b.textContent===t||b.firstChild?.nodeValue===t);if(!b)throw Error('no button '+t);b.click()},[t,root]);await W()};
  const pick=async v=>{await pg.evaluate(v=>[...passedCard.querySelectorAll('.passed-row')].forEach(r=>[...r.querySelectorAll('button')].find(b=>b.textContent===v).click()),v);await click('Save answers')};
  const ago=m=>new Date(Date.now()-m*60000).toISOString();
  // manual tick further along
  await at(0);await base({0:{visited:true,markedAt:ago(200)}});let s=await st();ok('nothing asked when far from every stop',!s.card&&s.next==='B',s);
  await pg.evaluate(()=>toggleVisited(3));await W();s=await st();ok('tick on D: route goes on to E, not back',s.s==='A✓ B? C? D✓ E'&&s.next==='E'&&s.ahead==='E',s);ok('message names the right next stop',await pg.evaluate(()=>routeActionStatus.textContent.includes('Next: E')));ok('one card about both stops, enough time suggests Visited',s.card.includes("You're at D")&&s.sel==='Visited,Visited',s);
  await pg.screenshot({path:__dirname+'/out/passed.png'});
  await click('Save answers');s=await st();ok('confirmed as visited',s.s==='A✓ B✓ C✓ D✓ E'&&!s.card,s);
  // no time to have been there
  await base({0:{visited:true,markedAt:ago(12)}});await pg.evaluate(()=>toggleVisited(3));await W();s=await st();ok('too little time suggests Skipped',s.sel==='Skipped,Skipped',s);await pick('Skipped');s=await st();ok('skipped stops stay in the list',s.s==='A✓ B- C- D✓ E'&&s.prog.includes('2 skipped'),s);
  await click('Put back in route','#stops');s=await st();ok('a skipped stop can be put back',s.s==='A✓ B C- D✓ E'&&s.next==='B',s);
  await pg.evaluate(()=>toggleVisited(4));await W();s=await st();ok('a stop put back on purpose is not asked about again',!s.card&&s.next==='B',s);
  await base({0:{visited:true,markedAt:ago(12)}});await pg.evaluate(()=>toggleVisited(3));await W();await pg.evaluate(()=>toggleVisited(3));await W();s=await st();ok('removing the mark takes the question back',s.s==='A✓ B C D E'&&!s.card,s);
  // no earlier mark
  await base();await pg.evaluate(()=>toggleVisited(2));await W();s=await st();ok('no earlier mark: no answer suggested',s.sel===''&&s.s==='A? B? C✓ D E',s);
  await pg.evaluate(()=>{const r=[...passedCard.querySelectorAll('.passed-row')];r[0].querySelectorAll('button')[0].click();r[1].querySelectorAll('button')[2].click()});await click('Save answers');s=await st();ok('mixed answers: visited and going later',s.s==='A✓ B C✓ D E'&&s.next==='B',s);
  // later, then the end of the walk
  await base({0:{visited:true,markedAt:ago(100)}});await pg.evaluate(()=>toggleVisited(2));await W();await click('Ask me later');s=await st();ok('later: card closes, stops stay open',!s.card&&s.s==='A✓ B? C✓ D E'&&s.prog.includes('1 stop to confirm'),s);
  await pg.evaluate(()=>toggleVisited(3));await W(100);await pg.evaluate(()=>toggleVisited(4));await W();s=await st();ok('asked again once nothing is left',s.card.includes('B')&&s.next===null,s);
  // opened next to a later stop
  await at(-.1300);await base({0:{visited:true,markedAt:ago(200)}});await W(500);s=await st();ok('opened at D: asks, route not changed yet',s.card.includes('You seem to be at D')&&s.s==='A✓ B C D E'&&s.wait,s);
  await click("I'm not there");s=await st();ok('not there: nothing changes',!s.card&&s.s==='A✓ B C D E',s);await pg.reload();await W(2800);s=await st();ok('not asked again after reopening',!s.card,s);
  await base({0:{visited:true,markedAt:ago(200)}});await W(500);await pick('Visited');s=await st();ok('answer confirms the position',s.s==='A✓ B✓ C✓ D E'&&s.next==='D',s);
  await base({0:{visited:true,markedAt:ago(3000)}});await W(500);s=await st();ok('a walk from days ago raises no question',!s.card,s);
  await base();await W(500);s=await st();ok('a walk that has not begun raises no question',!s.card,s);
await click('Start the walk','#visitProgress');await click('We are here','#visitProgress');await click('Done, next B','#visitProgress');s=await st();ok('done here moves to the next stop',s.s==='A✓ B C D E'&&s.next==='B',s);
  // walking past
  await at(0);await base({0:{visited:true,markedAt:ago(200)}});await W(300);await at(-.1200);await W(1500);s=await st();ok('walking past does not ask',!s.card,s);await pg.evaluate(()=>{passedNear.since-=130000});await at(-.12001);await W(600);s=await st();ok('two minutes nearby asks',s.card.includes('You seem to be at C'),s);
  // skip button and loop
  await at(0);await base({0:{visited:true,markedAt:ago(9)}});await pg.click('#menuToggle');await pg.click('#plansChanged');await pg.waitForTimeout(300);await click('It is closed, or too busy','#planCard');await click('Go on to C','#planCard');s=await st();ok('skip the next stop',s.s==='A✓ B- C D E'&&s.next==='C',s);
  await pg.evaluate(()=>setFinishMode('loop'));ok('loop still returns to the start',await pg.evaluate(()=>loopEnd()?.name)==='A');
  // cloud round trip, copies and older app versions
  await pg.evaluate(()=>{stops[2].skip='unsure';save()});await pg.evaluate(()=>lwSaveCloud());await W();let db=async()=>(await D.q('select name,visited,skip_status k from route_stops where route_id=$1 order by position',[id])).map(x=>x.name+(x.visited?'✓':x.k==='unsure'?'?':x.k?'-':'')).join(' ');ok('statuses saved to the cloud',await db()==='A✓ B- C? D E',await db());
  const p=(await D.q('select id,position,name,address,visited,latitude,longitude from route_stops where route_id=$1 order by position',[id]));await D.rep(id,p);ok('older app version keeps statuses',await db()==='A✓ B- C? D E',await db());
  await pg.evaluate(id=>{cloudRouteSelect.value=id;return lwLoadCloud()},id).catch(()=>{});await W(3000);s=await st();ok('statuses load from the cloud',s.s==='A✓ B- C? D E',s);
  await pg.evaluate(()=>putBack(1));await pg.evaluate(()=>lwSaveCloud());ok('put back clears the cloud status',await db()==='A✓ B C? D E',await db());
  let bad='';try{await D.q("update route_stops set skip_status='x' where route_id=$1",[id])}catch{bad='refused'}ok('database refuses unknown statuses',bad==='refused');
  // recorded walk
  await D.q('update route_stops set visited=false,skip_status=null,actual_arrival_at=null,actual_departure_at=null where route_id=$1',[id]);await base();await at(-.0984);await pg.evaluate(()=>lwStartWalk());await W(1000);await pg.evaluate(()=>lwWalkArrive());await pg.evaluate(()=>lwWalkLeave());await at(-.13);await W(1200);
  s=await pg.evaluate(()=>({m:lwWalkStatus.textContent,o:lwWalkStopSelect.selectedOptions[0].textContent}));ok('recorded walk notices D',s.o.includes('D'),s);await pg.evaluate(()=>lwWalkArrive());await W();s=await st();ok("I'm here at D asks about B and C",s.s==='A✓ B? C? D E'&&s.card.includes('B')&&s.card.includes('C'),s);
  await pick('Skipped');await W();ok('answers reach the cloud during the walk',await db()==='A✓ B- C- D E',await db());
  await pg.evaluate(()=>lwWalkLeave());await W();s=await st();ok('after D the next stop is E',s.next==='E',s);await pg.evaluate(()=>lwFinishWalk());await W();
  // day plan by identity
  await pg.evaluate(()=>{const a=stops.pop();stops.unshift(a);save()});await pg.evaluate(()=>lwPersistDayPlan([{dayNumber:1,stopIndexes:[0]}])).catch(()=>{});ok('day plan keeps the chosen stop when the order is unsaved',errsDb.length===0,errsDb);
  ok('no page errors',!errs.length,errs);
 },{stops:S})})().catch(e=>{console.error(e);process.exit(1)})
