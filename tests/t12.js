const fs=require('fs');const F=process.argv[2]||require('path').join(__dirname,'..','index.html');
const src=fs.readFileSync(__dirname+'/run.js','utf8').replace("viewport:{","geolocation:{latitude:51.5138,longitude:5,accuracy:1000},permissions:['geolocation'],viewport:{").replace("pg.on('dialog',d=>d.accept())","pg.on('dialog',d=>{(global.dlg=global.dlg||[]).push(d.message());d.accept()})")
 .replace("if(url.includes('supabase.co')){","if(url.includes('supabase.co')){const z=await global.dbHook(q,url);if(z!==undefined)return r.fulfill({status:z.status||200,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'},contentType:'application/json',body:JSON.stringify(z.body)});");
const m={exports:{}};new Function('require','module','__dirname',src)(require,m,__dirname);const run=m.exports;
const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(c?'':' '+JSON.stringify(x)));if(!c)process.exitCode=1};
const S=[['Start',0,30],['Museum',-.01,60],['Park',-.015,20],['Lunch',-.03166,75],['Garden',-.04,60]].map(([n,lon,v])=>({name:n,address:n.toLowerCase()+' street',lat:51.5138,lon,visitMinutes:v}));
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


 await run(F,async(pg,{errs,cx})=>{const W=(ms=300)=>pg.waitForTimeout(ms);const DAY=new Date().toISOString().slice(0,10);
  const T=h=>new Date(DAY+'T'+h+':00');const at=lon=>cx.setGeolocation({latitude:51.5138,longitude:lon,accuracy:10});
  const unsure=()=>cx.setGeolocation({latitude:51.5138,longitude:5,accuracy:1000});const load=async(now,edit={},meta={})=>{await pg.clock.setFixedTime(T(now));await pg.evaluate(([S,edit,meta,rows,id])=>{localStorage.setItem('lw-stops',JSON.stringify(S.map((x,i)=>({...x,id:rows[i].id,...(edit[i]||{})}))));localStorage.setItem('lw-route-meta',JSON.stringify(meta));localStorage.setItem('lw-cloud-route-id',id);localStorage.setItem('lw-finish-mode','last')},[S,edit,meta,rows,id]);await pg.reload();await W(2500)};
  const st=()=>pg.evaluate(()=>({card:lateCard.innerText,opts:[...lateCard.querySelectorAll('.late-option')].map(b=>b.innerText.replace(/\s+/g,' ')),line:document.getElementById('setTimeLine')?.textContent||'',order:stops.map(s=>s.name+(s.visited?'✓':s.skip?'-':'')).join(' ')}));
  const click=async(t,root='#lateCard')=>{await pg.evaluate(([t,root])=>{const b=[...document.querySelectorAll(root+' button')].find(b=>b.textContent.startsWith(t));if(!b)throw Error('no button '+t);b.click()},[t,root]);await W()};
  const go=async h=>{await pg.clock.setFixedTime(T(h));await pg.evaluate(()=>refreshTimes());await W(100)};
  const begun={visited:true,markedAt:T('11:28').toISOString()},lunch={fixed:true,arrivalTime:'13:30:00',slack:10};
  let s;
  // form
  await load('09:00');s=await st();ok('no set time: no card, no line',!s.card&&!s.line,s);
  await pg.evaluate(()=>editStop(3));await W();ok('form opens in the list',await pg.locator('.stop-edit').isVisible()&&await pg.evaluate(()=>getComputedStyle(document.querySelectorAll('.stop-edit .finish-mode')[0].parentNode).display==='none'));
  await pg.locator('.set-time input').check();await pg.click('.stop-edit button[type=submit]');ok('time is required',(await pg.locator('.form-error').textContent()).includes('Enter the time'));
  await pg.fill('.stop-edit input[type=time]','13:30');await pg.fill('.stop-edit input[type=number]','75');await pg.locator('.stop-edit textarea').fill('table for 7');await pg.evaluate(()=>render());ok('redrawing the list keeps typed text',await pg.inputValue('.stop-edit textarea')==='table for 7');
  await pg.locator('.stop-edit').scrollIntoViewIfNeeded();await pg.screenshot({path:__dirname+'/out/set-form.png'});await pg.click('.stop-edit button[type=submit]');await W();
  let x=await pg.evaluate(()=>({...stops[3],row:document.querySelectorAll('.stop')[3].innerText,form:!!document.querySelector('.stop-edit')}));ok('saved: fixed 13:30, slack 10',x.fixed&&x.arrivalTime==='13:30'&&x.slack===10&&x.notes==='table for 7'&&x.row.includes('Be here by 13:30')&&!x.form,x);
  s=await st();ok('before the walk: line without a warning',s.line==='Be at Lunch by 13:30. Leave Park by about 13:10.'&&!s.card,s);
  // plan check
  await load('09:00',{3:lunch},{startTime:'10:00:00',date:'2030-01-01'});s=await st();ok('plan from 10:00 fits',!s.card,s);
  await load('09:00',{3:lunch},{startTime:'12:00:00',date:'2030-01-01'});s=await st();ok('plan from 12:00 is late at any hour',s.card.includes('This plan gets you to Lunch')&&!s.card.includes('Use my location'),s);
  // on the walk
  await load('12:00',{0:begun,3:lunch});s=await st();ok('on time: no card',!s.card&&await pg.evaluate(()=>[...document.querySelectorAll('.walk-then button')].some(b=>b.textContent.startsWith('13:30Lunch'))),s);
  await go('13:05');s=await st();ok('late by 20 is announced',s.card.includes('You may be 20 min late for Lunch')&&s.card.includes('last marked stop'),s);ok('skip suggested first, on time',s.opts[0].startsWith('Skip Park')&&s.opts[0].includes('~13:30'),s.opts);ok('at most three choices',s.opts.length===3&&s.opts[2].startsWith('Keep the route')&&s.opts[2].includes('20 min late'),s.opts);ok('going to lunch first keeps the park',s.opts[1].includes('Go to Lunch first')&&s.opts[1].includes('Park comes after it'),s.opts);
  await pg.evaluate(()=>window.scrollTo(0,0));await pg.screenshot({path:__dirname+'/out/late-card.png'});
  await click('Change the route');s=await st();ok('skipped, with undo',s.order==='Start✓ Museum Park- Lunch Garden'&&s.card.includes('Route changed')&&s.card.includes('Undo'),s);
  await click('Undo');s=await st();ok('undo restores and asks again',s.order==='Start✓ Museum Park Lunch Garden'&&s.card.includes('20 min late'),s);
  await click('Go to Lunch first');await click('Change the route');s=await st();ok('lunch first, park after',s.order==='Start✓ Museum Lunch Park Garden',s);await click('Undo');
  await click('Keep the route');await click('Keep the route');await pg.evaluate(()=>[...lateCard.querySelectorAll('button')].filter(b=>b.textContent==='Keep the route').pop()?.click());await W();s=await st();ok('keep: card goes, order same',!s.card&&s.order==='Start✓ Museum Park Lunch Garden',s);
  await go('13:10');s=await st();ok('5 min more: silent',!s.card,s);await go('13:20');s=await st();ok('15 min more: warns again',s.card.includes('35 min late'),s);
  await load('13:05',{0:begun,3:lunch});await click("It's sorted");s=await st();ok('new times after the expected arrival',s.card.includes('14:00')&&s.card.includes('14:30'),s);await pg.screenshot({path:__dirname+'/out/late-sorted.png'});
  await click('14:00');s=await st();x=await pg.evaluate(()=>stops[3].arrivalTime);ok('moved to 14:00, nothing skipped',x==='14:00'&&s.order==='Start✓ Museum Park Lunch Garden'&&s.card.includes('Lunch is now at 14:00'),s);await click('Close');s=await st();ok('new time clears the warning',!s.card,s);await go('13:35');s=await st();ok('the new time is watched too',s.card.includes('late for Lunch'),s);
  await click("It's sorted");await click('Just stop warning me');await click('Close');await go('13:59');s=await st();ok('stopped for today',!s.card,s);
  await pg.evaluate(()=>editStop(3));await pg.click('.stop-edit button[type=submit]');await W();s=await st();ok('saving the stop again turns warnings on',s.card.includes('late'),s);
  // shorter
  await load('12:45',{0:begun,2:{visitMinutes:40},3:lunch});s=await st();ok('shorter visit offered when enough',s.opts[1]?.startsWith('Only 20 min at Park')&&s.opts.length===3,s.opts);await click('Only 20 min');await click('Change the route');x=await pg.evaluate(()=>stops[2].visitMinutes);ok('visit shortened',x===20,x);
  await load('11:45',{0:begun,1:{visitMinutes:90},2:{visitMinutes:10},3:lunch});s=await st();ok('leaving the current stop earlier is offered',s.opts.some(o=>o.startsWith('Leave Museum by')),s);await click('Leave Museum by');await click('Change the route');s=await st();ok('and is enough',s.card.includes('Route changed'),s);await click('Close');s=await st();ok('no warning afterwards',!s.card,s);
  // nothing to skip, already there, far away, ticked
  await load('13:35',{0:begun,1:{visited:true,markedAt:T('12:40').toISOString()},2:{visited:true,markedAt:T('13:35').toISOString()},3:lunch});s=await st();ok('next stop itself late: no options, walking time shown',s.opts.length===0&&s.card.includes('nothing to skip')&&s.card.includes('20 min on foot'),s);
  await go('14:20');s=await st();ok('silent once they should be there',!s.card,s);
  await load('14:30',{0:begun,3:lunch,4:{fixed:true,arrivalTime:'20:00',slack:0}});await at(5);await W(400);s=await st();await unsure();ok('far away by GPS: no false estimate',!s.card,s);
  await load('15:00',{0:{visited:true,markedAt:T('00:10').toISOString()},3:{...lunch,arrivalTime:'09:00'}});s=await st();ok('hours late (another day): not announced',!s.card,s);
  // GPS
  await at(-.01);await load('12:30',{0:begun,3:lunch});await W(500);s=await st();ok('GPS at the museum since now: counts the whole visit',s.card.includes('judging by your location')&&!s.card.includes('Use my location'),s);await unsure();
  // XSS
  await load('13:05',{0:begun,2:{name:'<img src=x onerror=window.hacked=1>'},3:{...lunch,name:'<b>L</b>'}});await W();ok('names are shown as text',await pg.evaluate(()=>!window.hacked&&!lateCard.querySelector('img,b b')&&lateCard.innerText.includes('<img')));
  // cloud
  await load('12:00',{0:begun,3:lunch});await pg.evaluate(()=>lwSaveCloud());await W();const row=async()=>(await D.q('select time_fixed f,late_ok_minutes l,arrival_time::text a from route_stops where route_id=$1 order by position',[id]))[3];x=await row();ok('set time saved to the cloud',x.f===true&&x.l===10&&x.a==='13:30:00',x);
  const old=await D.q('select id,position,name,address,arrival_time,visited,latitude,longitude from route_stops where route_id=$1 order by position',[id]);await D.rep(id,old);x=await row();ok('older app version keeps it',x.f===true&&x.l===10,x);
  await pg.evaluate(id=>{cloudRouteSelect.value=id;return lwLoadCloud()},id).catch(()=>{});await W(3000);x=await pg.evaluate(()=>({f:stops[3].fixed,l:stops[3].slack,g:stops[4].fixed,row:document.querySelectorAll('.stop')[3].innerText}));ok('loads from the cloud',x.f&&x.l===10&&!x.g&&x.row.includes('Be here by 13:30'),x);
  await pg.evaluate(()=>{stops[3].fixed=false;save();return lwSaveCloud()});x=await row();ok('can be turned off in the cloud',x.f===false,x);
  await load('22:00',{3:lunch});s=await st();ok('evening planning without a date raises nothing',!s.card,s);
  ok('no database errors',!errsDb.length,errsDb);ok('no page errors',!errs.length,errs);
 },{stops:S})})().catch(e=>{console.error(e);process.exit(1)})
