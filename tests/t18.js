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





 await D.db.exec("reset role");await D.q("update routes set travel_date=current_date+3 where id=$1",[id]);await D.db.exec("set role authenticated");
 const id2=await D.mk('Other');await D.rep(id2,[{position:0,name:'Zoo',address:'z st',latitude:51.5,longitude:-.1}]);
 await run(F,async(pg,{errs})=>{const W=(ms=400)=>pg.waitForTimeout(ms);await pg.evaluate(()=>lwShowScreen('ideas'));await W(900);
  const ui=()=>pg.evaluate(()=>({walks:[...document.querySelectorAll('.idea-walk')].map(b=>b.innerText.replace(/\s+/g,' ')+(b.getAttribute('aria-pressed')==='true'?' *':'')),send:ideaSend.textContent,off:ideaSend.disabled,status:ideaStatus.textContent,list:suggestionList.innerText.replace(/\s+/g,' ')}));
  let u=await ui();ok('only the chosen walk is shown',u.walks.length===1&&u.walks[0].startsWith('Walk '),u);await pg.click('text=Choose another walk');await W();u=await ui();ok('nothing open: the nearest dated walk is offered, by name',u.walks.length===2&&u.walks.find(w=>w.endsWith('*')).startsWith('Walk ')&&u.send==='Send for “Walk”',u);ok('its stops are listed',u.walks.some(w=>w.includes('A, B, C, D and 2 more')),u.walks);
  ok('one field only',await pg.evaluate(()=>[...suggestionTools.querySelectorAll('input,textarea')].length===1&&!document.querySelector('.idea-quick')));await pg.evaluate(()=>scrollTo(0,0));await pg.screenshot({path:__dirname+'/out/ideas.png'});await pg.fill('#suggestionTitle','Plush <b>cat</b>');await pg.click('#ideaSend');await W();u=await ui();const row=(await D.q('select route_id,title,status from route_suggestions'))[0];ok('goes to the walk that was named',row.route_id===id&&row.title==='Plush <b>cat</b>'&&u.status.includes('Sent for “Walk”')&&u.list.includes('Thinking about it')&&u.list.includes('<b>cat</b>'),{row,u});
  await pg.click('.idea-walk:has-text("Other")');await W();u=await ui();ok('another walk: its own ideas',u.send==='Send for “Other”'&&u.list.includes('No ideas')&&!u.status,u);
  await pg.click('text=Choose another walk');await pg.click('.idea-walk:has-text("Walk")');await W();await pg.click('.idea button:has-text("Yes")');await W();await pg.click('text=Say yes, choose the place later');await W();u=await ui();ok('answer is visible to everyone',u.list.includes('Yes! Choosing the place')&&(await D.q('select status from route_suggestions'))[0].status==='accepted',u);await pg.evaluate(()=>suggestionList.scrollIntoView({block:'center'}));await pg.screenshot({path:__dirname+'/out/ideas-list.png'});
  await pg.click('#ideaSend');u=await ui();ok('empty idea is not sent',u.status.includes('Write your idea')&&(await D.q('select 1 from route_suggestions')).length===1,u);
  ok('no database errors',!errsDb.filter(e=>!e.startsWith('nearby-places')).length,errsDb);ok('no page errors',!errs.length,errs);
 },{stops:S})})().catch(e=>{console.error(e);process.exit(1)})
