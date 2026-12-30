const fs=require('fs');const F=process.argv[2]||require('path').join(__dirname,'..','index.html');
const src=fs.readFileSync(__dirname+'/run.js','utf8').replace("viewport:{","geolocation:{latitude:51.5138,longitude:5,accuracy:1000},permissions:['geolocation'],viewport:{").replace("pg.on('dialog',d=>d.accept())","pg.on('dialog',d=>{(global.dlg=global.dlg||[]).push(d.message());d.accept()})")
 .replace("if(url.includes('supabase.co')){","if(url.includes('supabase.co')){const z=await global.dbHook(q,url);if(z!==undefined)return r.fulfill({status:z.status||200,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'},contentType:'application/json',body:JSON.stringify(z.body)});");
const dlg=global.dlg=[];const m={exports:{}};new Function('require','module','__dirname',src.replace('return r.abort()',"const x=global.ext&&global.ext(url,q);if(x)return r.fulfill({status:x.status||200,headers:h,contentType:'application/json',body:JSON.stringify(x.body)});return r.abort()"))(require,m,__dirname);const run=m.exports;
const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(c?'':' '+JSON.stringify(x)));if(!c)process.exitCode=1};
const S=[['Start',0,30],['City Museum',-.004,60],['Regent Park',-.010,60],['Art Gallery',-.016,60],['Tower Bridge',-.022,30]].map(([n,lon,v])=>({name:n,address:n.toLowerCase()+' street',lat:51.5138,lon,visitMinutes:v}));
const enc=pts=>{let o='',pa=0,pb=0;const e=v=>{v=v<0?~(v<<1):v<<1;let s='';while(v>=32){s+=String.fromCharCode((32|(v&31))+63);v>>=5}return s+String.fromCharCode(v+63)};for(const [a,b] of pts){const x=Math.round(a*1e6),y=Math.round(b*1e6);o+=e(x-pa)+e(y-pb);pa=x;pb=y}return o};
global.valhalla=(u,b)=>{const L=b.locations;if(!L)return{};return{trip:{legs:L.slice(1).map((p,i)=>({shape:enc([[L[i].lat,L[i].lon],[p.lat,p.lon]]),summary:{time:600}})),summary:{length:2.4,time:1800}}}};
(async()=>{const D=await require('./db.js')();const errsDb=[];const id=await D.mk('Camden day');
 await D.rep(id,[{position:0,name:'Home',address:'1 Secret Rd',latitude:51.52,longitude:-.12,notes:'key'},{position:1,name:'Anime <b>House</b>',address:'Camden High St',latitude:51.54,longitude:-.14,visit_minutes:60},{position:2,name:'Gelato',address:'Lock Pl',latitude:51.541,longitude:-.147}]);
 const root=async q=>{await D.db.exec('reset role');const x=await D.db.query(q);await D.db.exec('set role authenticated');return x.rows};
 // generic PostgREST subset on top of the local database, with row level security active
 global.dbHook=async(q,url)=>{if(q.method()==='OPTIONS')return{body:''};if(url.includes('/auth/'))return;if(global.netDown)return{status:503,body:{message:'offline'}};const u=new URL(url),t=u.pathname.split('/').pop(),b=JSON.parse(q.postData()||'null'),single=(q.headers().accept||'').includes('vnd.pgrst.object');
  const w=[],a=[];for(const [k,v] of u.searchParams){if(['select','order','limit','columns'].includes(k))continue;const m2=v.match(/^(not\.)?(eq|is|in)\.(.*)$/);if(!m2)continue;if(m2[2]==='is')w.push(`"${k}" is ${m2[1]?'not ':''}null`);else if(m2[2]==='in'){a.push(m2[3].slice(1,-1).split(','));w.push(`"${k}"::text=any($${a.length})`)}else{a.push(m2[3]);w.push(`"${k}"::text=$${a.length}`)}}
  const where=w.length?' where '+w.join(' and '):'';
  try{if(u.pathname.includes('/rpc/')){const k=Object.keys(b);return{body:(await D.q(`select ${t}(${k.map((x,i)=>x+'=>$'+(i+1)+(x==='p_stops'||x==='p_days'?'::jsonb':x==='p_stop_ids'?'::uuid[]':'')).join()}) v`,k.map(x=>x==='p_stop_ids'?'{'+b[x].join()+'}':typeof b[x]==='object'&&b[x]?JSON.stringify(b[x]):b[x])))[0].v}}
   let r;if(q.method()==='GET')r=await D.q(`select * from ${t}${where}${u.searchParams.get('order')?' order by '+u.searchParams.get('order').replace(/\.(asc|desc)/g,' $1'):''}`,a);
   else if(q.method()==='POST'){const k=Object.keys(b);r=await D.q(`insert into ${t}(${k.join()}) values(${k.map((_,i)=>'$'+(i+1)).join()})${u.searchParams.get('select')?' returning *':''}`,k.map(x=>b[x]))}
   else if(q.method()==='PATCH'){const k=Object.keys(b);r=await D.q(`update ${t} set ${k.map((x,i)=>`${x}=$${a.length+i+1}`).join()}${where}`,[...a,...k.map(x=>b[x])])}
   else if(q.method()==='DELETE')r=await D.q(`delete from ${t}${where}`,a);
   return{body:single?r[0]:r||[]}
  }catch(e){errsDb.push(t+' '+q.method()+': '+e.message);return{status:400,body:{code:'P0001',message:e.message}}}};




 await run(F,async(pg,{errs,cx})=>{const W=(ms=700)=>pg.waitForTimeout(ms);await cx.grantPermissions(['clipboard-read','clipboard-write','geolocation'],{origin:'https://yuraka1.github.io'});
  const btn=()=>pg.evaluate(()=>[...document.querySelectorAll('button,a.button')].filter(b=>b.checkVisibility()).map(b=>b.innerText.trim()));const txt=s=>pg.evaluate(s=>document.querySelector(s).innerText.replace(/\s+/g,' '),s);
  await pg.evaluate(()=>lwShowScreen('library'));await W();ok('unsaved route: nothing to share',!(await btn()).includes('Share this walk'));
  await pg.evaluate(id=>{cloudRouteSelect.value=id;return lwLoadCloud()},id);await W(3000);await pg.evaluate(()=>lwShowScreen('route'));await W();await pg.click('#walkMore');await pg.click('#shareButton');await W();
  const ticks=()=>pg.evaluate(()=>[...document.querySelectorAll('.share-places label')].map(l=>l.innerText.trim()+(l.querySelector('input').checked?'*':'')));let t=await ticks();ok('home is not ticked by itself',t.join('|')==='Home|Anime <b>House</b>*|Gelato*',t);
  await pg.fill('#shareNote','We loved it, <i>go</i>');await pg.click('text=Make the link');await W();ok('link is ready',(await txt('#sharePanel')).includes('The link is ready')&&(await btn()).includes('Turn off the link'),await txt('#sharePanel'));await pg.evaluate(()=>scrollTo(0,sharePanel.getBoundingClientRect().top+scrollY-110));await W(300);await pg.screenshot({path:__dirname+'/out/share1.png'});
  await pg.evaluate(()=>{navigator.share=undefined});await pg.evaluate(()=>[...document.querySelectorAll('#sharePanel button')].find(b=>/Copy the link|Send the link/.test(b.textContent)).click());await W();const url=await pg.evaluate(()=>navigator.clipboard.readText()),token=(await root('select token from route_shares'))[0].token;ok('link is copied, the code stays after #',url==='https://yuraka1.github.io/london-walks/#walk='+token,url);
  // the reader, signed in as a family owner
  const before=await pg.evaluate(()=>localStorage.getItem('lw-stops'));await pg.evaluate(u=>{location.hash=u.split('#')[1]},url);await W(1500);let s=await txt('#sharedScreen');ok('opens in the app that is already open',s.includes('Camden day')&&s.includes('“We loved it, <i>go</i>”')&&s.includes('Anime <b>House</b>')&&s.includes('2.4 km')&&!/Home|Secret|key/.test(s)&&!await pg.evaluate(()=>appShell.checkVisibility()),s);
  ok('map with numbered places and a line',await pg.evaluate(()=>document.querySelectorAll('#sharedMap .shared-pin').length===2&&document.querySelectorAll('#sharedMap .leaflet-overlay-pane path').length===1));
  await pg.click('text=Save a copy');await W(1200);s=await txt('#sharedPlaces');const rows=await root("select r.title,count(s.id)::int n from routes r join route_stops s on s.route_id=r.id group by r.id order by n");ok('copy goes to the library, open route stays',s.includes('Saved in My walks')&&rows.length===2&&rows[0].n===2&&await pg.evaluate(()=>localStorage.getItem('lw-stops'))===before,{s,rows});
  await pg.click('#sharedApp');await W();ok('back to the app, address is clean',await pg.evaluate(()=>appShell.checkVisibility()&&!location.hash));
  await pg.evaluate(()=>{openWalkSheet();sharePanel.hidden||shareButton.click()});await W(300);await pg.click('#shareButton');await W();t=await ticks();ok('remembers the choice and the words',t.join('|')==='Home|Anime <b>House</b>*|Gelato*'&&await pg.inputValue('#shareNote')==='We loved it, <i>go</i>',t);
  // the end of the walk
  await pg.evaluate(()=>{lwShowScreen('route');stops.forEach(s=>{s.visited=true;s.markedAt=new Date().toISOString()});save()});await W(1500);ok('offered when the walk is over',(await btn()).includes('Share this walk'),await btn());await pg.click('#visitProgress >> text=Share this walk');await W();ok('leads to the same panel',await pg.evaluate(()=>sharePanel.checkVisibility()&&!!document.getElementById('shareNote')));
  ok('says until when it works',/The link works until \d+ \w+ 20\d\d/.test(await txt('#sharePanel')),await txt('#sharePanel'));
  await pg.click('text=Turn off the link');await W();ok('turned off after a question',(await txt('#sharePanel')).includes('The link is off')&&dlg.some(d=>d.startsWith('Turn off the link?'))&&!(await root('select 1 from route_shares')).length);
  await pg.evaluate(t=>{location.hash='walk='+t},token);await W(1000);s=await txt('#sharedWalk');ok('old link says so',s.includes('This link is turned off'),s);await pg.click('#sharedScreen >> text=Open Any Walks');await W(300);
  await root(`update family_members set role='member'`);await pg.evaluate(()=>localStorage.setItem('lw-simple-view','0'));await pg.reload();await W(2600);await pg.evaluate(()=>lwShowScreen('library'));await W();ok('member has no sharing',!(await btn()).includes('Share this walk'));await root(`update family_members set role='owner'`);
  ok('no page errors',!errs.length,errs);
 },{stops:[{name:'Own',address:'o',lat:51.5,lon:-.1}]});
 // a friend without an account
 await root(`insert into route_shares(route_id,token,content) values('${id}','${'ab'.repeat(16)}','{"title":"Camden day","city":"London","note":"Loved it","stops":[{"name":"Anime House","address":"Camden High St","lat":51.54,"lon":-0.14,"minutes":60},{"name":"Gelato","address":"Lock Pl","lat":51.541,"lon":-0.147,"minutes":null}]}')`);
 await run(F,async(pg,{errs})=>{const W=(ms=700)=>pg.waitForTimeout(ms);await W();const vis=()=>pg.evaluate(()=>({shared:sharedScreen.checkVisibility(),login:loginScreen.checkVisibility(),text:sharedScreen.innerText.replace(/\s+/g,' '),st:loginStatus_()}));await pg.evaluate(()=>{window.loginStatus_=()=>document.getElementById('loginStatus').textContent});
  let v=await vis();ok('friend sees the walk without signing in',v.shared&&!v.login&&v.text.includes('Camden day')&&v.text.includes('“Loved it”')&&v.text.includes('Save a copy'),v);await pg.screenshot({path:__dirname+'/out/share2.png',fullPage:true});
  const top=await pg.evaluate(()=>{const b=sharedApp.getBoundingClientRect(),n=sharedName.getBoundingClientRect();return{name:sharedName.innerText.replace(/\s+/g,' '),man:!!sharedMark.querySelector('svg'),seen:b.top>=0&&b.right<=innerWidth&&b.height>=44,clear:b.bottom<=n.top+6||b.left>=n.right-1,way:sharedWalk.innerText}});
  ok('the top is the one of the app, with the way in at hand',top.name.startsWith('Camden day')&&top.man&&top.seen,top);
  const link=await pg.evaluate(()=>location.hash);await pg.click('#sharedApp');await W(300);v=await vis();ok('a guest gets to the app: the sign-in screen, address clean',!v.shared&&v.login&&await pg.evaluate(()=>!location.hash),v);await pg.evaluate(h=>{location.hash=h},link);await W(1200);
  await pg.click('text=Save a copy');await W(300);v=await vis();ok('to keep it he signs in, the copy waits',!v.shared&&v.login&&v.st.includes('Sign in to keep your copy of “Camden day”')&&await pg.evaluate(()=>JSON.parse(localStorage.getItem('lw-shared-copy')).stops.length===2),v);ok('no page errors, friend',!errs.length,errs);
 },{signedIn:false,query:'#walk='+'ab'.repeat(16)});
 // the friend after signing in, without a family
 await root('delete from family_members');
 await run(F,async(pg,{errs})=>{const W=(ms=700)=>pg.waitForTimeout(ms);await pg.evaluate(()=>{localStorage.setItem('lw-stops','[]');localStorage.setItem('lw-shared-copy',JSON.stringify({title:'Camden day',city:'London',stops:[{name:'Anime House',address:'c',lat:51.54,lon:-.14,arrivalTime:'',visitMinutes:60}]}))});await pg.reload();await W(3000);
  ok('after signing in the copy is open on the phone',await pg.evaluate(()=>stops.length===1&&stops[0].name==='Anime House'&&document.getElementById('screen-route').classList.contains('active')&&!localStorage.getItem('lw-shared-copy')),await pg.evaluate(()=>[stops.length,[...document.querySelectorAll('.lw-screen.active')].map(x=>x.id)]));ok('no page errors, new user',!errs.length,errs);
 },{stops:[]});
})().catch(e=>{console.error(e);process.exit(1)})
