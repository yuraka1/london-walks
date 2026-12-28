const fs=require('fs');const F=process.argv[2]||require('path').join(__dirname,'..','index.html');
const src=fs.readFileSync(__dirname+'/run.js','utf8').replace("viewport:{","geolocation:{latitude:51.5138,longitude:5,accuracy:1000},permissions:['geolocation'],viewport:{").replace("pg.on('dialog',d=>d.accept())","pg.on('dialog',d=>{(global.dlg=global.dlg||[]).push(d.message());d.accept()})")
 .replace("if(url.includes('supabase.co')){","if(url.includes('supabase.co')){const z=await global.dbHook(q,url);if(z!==undefined)return r.fulfill({status:z.status||200,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'},contentType:'application/json',body:JSON.stringify(z.body)});");
const dlg=global.dlg=[];const m={exports:{}};new Function('require','module','__dirname',src.replace('return r.abort()',"const x=global.ext&&global.ext(url,q);if(x)return r.fulfill({status:x.status||200,headers:h,contentType:'application/json',body:JSON.stringify(x.body)});return r.abort()"))(require,m,__dirname);const run=m.exports;
const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(c?'':' '+JSON.stringify(x)));if(!c)process.exitCode=1};
const S=[['Start',0,30],['City Museum',-.004,60],['Regent Park',-.010,60],['Art Gallery',-.016,60],['Tower Bridge',-.022,30]].map(([n,lon,v])=>({name:n,address:n.toLowerCase()+' street',lat:51.5138,lon,visitMinutes:v}));
(async()=>{const D=await require('./db.js')();const errsDb=[];const OWN='11111111-1111-4111-8111-111111111111',ANN='22222222-2222-4222-8222-222222222222';
 await D.db.exec(`reset role;insert into auth.users values('${ANN}','ann@example.com'),('33333333-3333-4333-8333-333333333333','dad@example.com');insert into profiles(user_id,email,display_name) values('${OWN}','t@e.com','Alex'),('${ANN}','ann@example.com','Ann'),('33333333-3333-4333-8333-333333333333','dad@example.com','Sam') on conflict(user_id) do update set display_name=excluded.display_name;insert into family_members values('${D.fam}','${ANN}','member'),('${D.fam}','33333333-3333-4333-8333-333333333333','admin');set role authenticated`);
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



 await run(F,async(pg,{errs})=>{const W=(ms=500)=>pg.waitForTimeout(ms);
  const ui=()=>pg.evaluate(()=>({m:[...familyMembers.querySelectorAll('.person-line')].map(e=>e.innerText.replace(/\s+/g,' ')),w:familyWaiting.innerText.replace(/\s+/g,' '),st:familyToolsStatus.textContent,inv:inviteControls.style.display,note:inviteNote.style.display}));
  await pg.evaluate(()=>{lwShowScreen('family')});await W();
  let u=await ui();ok('owner: Remove for others, not for self',u.m.length===3&&u.m.filter(x=>x.endsWith('Remove')).length===2&&!u.m.find(x=>x.includes('you')).includes('Remove'),u);
  ok('nobody waiting: block is empty',u.w==='',u);
  await pg.evaluate(()=>{inviteEmail.value='grandma@gmial.com';return lwInviteMember()});await W();u=await ui();ok('wrong address appears as waiting',u.w.includes('grandma@gmial.com · until')&&u.w.includes('Cancel'),u);
  await pg.evaluate(()=>scrollTo(0,familyTools.getBoundingClientRect().top+scrollY-30));await W();await pg.screenshot({path:__dirname+'/out/people.png'});
  const small=await pg.evaluate(()=>[...document.querySelectorAll('.person-line button')].some(b=>b.getBoundingClientRect().height<44||b.getBoundingClientRect().right>innerWidth));ok('buttons fit and are big enough',!small);
  await pg.evaluate(()=>familyWaiting.querySelector('button').click());await W();u=await ui();ok('cancelled after a question',u.w===''&&u.st.includes('cancelled')&&dlg.some(d=>d.startsWith('Cancel the invitation for grandma')),{u,d:global.dlg});
  ok('old link is hidden',await pg.evaluate(()=>inviteLinkWrap.style.display==='none'&&!inviteLink.value));
  await pg.evaluate(()=>[...familyMembers.querySelectorAll('.person-line')].find(e=>e.textContent.startsWith('Ann')).querySelector('button').click());await W(900);u=await ui();ok('person removed after a question',u.m.length===2&&u.st==='Ann is no longer in the family.'&&dlg.some(d=>d.startsWith('Remove Ann from the family?')),{u,d:global.dlg});
  // the database without the new functions: names stay, buttons are not offered
  await D.db.exec('reset role;alter function cancel_family_invite(uuid) rename to cancel_later;set role authenticated');await pg.reload();await W(2600);await pg.evaluate(()=>{inviteEmail.value='x@e.com';return lwInviteMember()});await W();u=await ui();
  ok('database not ready: list and invitation work, no dead buttons',u.m.length===2&&!u.m.some(x=>x.includes('Remove'))&&u.w.includes('x@e.com')&&!u.w.includes('Cancel'),u);
  await D.db.exec('reset role;alter function cancel_later(uuid) rename to cancel_family_invite;set role authenticated');errsDb.length=0;await pg.reload();await W(2600);u=await ui();ok('appear by themselves once it is ready',u.m.some(x=>x.includes('Remove'))&&u.w.includes('Cancel'),u);
  await D.db.exec(`reset role;update family_members set role='member' where user_id='${OWN}';set role authenticated`);await pg.reload();await W(2600);u=await ui();
  ok('no saved walk: ideas go to the common list',await pg.evaluate(()=>{lwShowScreen('ideas');const good=suggestionTitle.checkVisibility()&&ideaLabel.textContent==='Where would you like to go?';lwShowScreen('family');return good}));ok('member: no invite, no Remove, told why',u.inv==='none'&&u.note==='block'&&!u.m.some(x=>x.includes('Remove'))&&u.w==='',u);
  await pg.evaluate(()=>{lwShowScreen('family');scrollTo(0,familyTools.getBoundingClientRect().top+scrollY-30)});await W();await pg.screenshot({path:__dirname+'/out/people-kid.png'});
  ok('no page or database errors',!errs.length&&!errsDb.length,{errs,errsDb});
 },{stops:S})})().catch(e=>{console.error(e);process.exit(1)})
