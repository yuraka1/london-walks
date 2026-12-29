// Real service worker, real https origins served locally.
const https=require('https'),fs=require('fs');const {chromium}=require('playwright-core');
const R=require('path').join(__dirname,'..')+'/',nm=__dirname+'/node_modules/';let mode='up',hits=[],sbMode='up';
const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(c?'':' '+JSON.stringify(x)));if(!c)process.exitCode=1};
const uid='11111111-1111-4111-8111-111111111111',u={id:uid,aud:'authenticated',role:'authenticated',email:'test@example.com',app_metadata:{},user_metadata:{},created_at:'2026-01-01T00:00:00Z'};
const b=o=>Buffer.from(JSON.stringify(o)).toString('base64url');const token=exp=>b({alg:'HS256',typ:'JWT'})+'.'+b({sub:uid,exp,role:'authenticated'})+'.'+b('x');
const T={js:'text/javascript',html:'text/html',css:'text/css',png:'image/png',webmanifest:'application/json'};
https.createServer({key:fs.readFileSync(__dirname+'/out/k.pem'),cert:fs.readFileSync(__dirname+'/out/c.pem')},async(q,s)=>{const h=q.headers.host.split(':')[0],p=q.url.split('?')[0];hits.push(h+p);
 if(mode==='down')return q.socket.destroy();
 const send=(c,t,d)=>{s.writeHead(c,{'content-type':t,'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*','cache-control':'no-store'});s.end(d)};
 const file=f=>fs.existsSync(f)?send(200,T[f.split('.').pop()]||'text/plain',fs.readFileSync(f)):send(404,'text/plain','');
 if(h==='yuraka1.github.io'){if(mode==='slow'&&!p.endsWith('.js'))await new Promise(r=>setTimeout(r,15000));const f=p.replace('/london-walks/','');return file(R+(f||'index.html'))}
 if(h==='unpkg.com')return file(nm+'leaflet/dist/'+p.split('/dist/')[1]);if(h==='cdn.jsdelivr.net')return file(nm+'@supabase/supabase-js/dist/umd/supabase.js');
 if(h.endsWith('supabase.co')){if(q.method==='OPTIONS')return send(200,'text/plain','');if(sbMode==='rejected'&&p.includes('/token'))return send(400,'application/json',JSON.stringify({code:'refresh_token_not_found',error_code:'refresh_token_not_found',msg:'Invalid Refresh Token'}));
  const e=Math.floor(Date.now()/1000)+3600;let d=[];if(p.includes('/token'))d={access_token:token(e),expires_at:e,expires_in:3600,refresh_token:'r2',token_type:'bearer',user:u};else if(p.includes('/user'))d=u;else if(p.includes('family_members'))d=[{family_id:'f',role:'owner',user_id:uid}];return send(200,'application/json',JSON.stringify(d))}
 send(404,'text/plain','')}).listen(8443);
const U='https://yuraka1.github.io/london-walks/';const S=[{name:'<img src=x onerror="window.__x=1">',address:'<b>addr</b>',notes:'<script>1</script>',lat:51.5138,lon:-.0984},{name:'Two',address:'two',lat:51.51,lon:-.12}];
(async()=>{const br=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',args:['--no-sandbox','--no-proxy-server','--ignore-certificate-errors','--host-resolver-rules=MAP * 127.0.0.1:8443']});
 const ctx=async()=>{const c=await br.newContext({viewport:{width:390,height:844},ignoreHTTPSErrors:true});return c};
 const st=pg=>pg.evaluate(()=>({auth:document.body.classList.contains('authenticated'),status:document.getElementById('authStatus').textContent,login:document.getElementById('loginStatus').textContent,stops:document.querySelectorAll('.stop').length,markers:document.querySelectorAll('.leaflet-marker-icon').length,setup:document.getElementById('familySetup').style.display,add:typeof map,fam:document.getElementById('cloudActions').style.display}));
 let c=await ctx(),pg=await c.newPage();const errs=[];pg.on('pageerror',e=>errs.push(e.message));
 await pg.goto(U+'?invite=secret123');await pg.waitForFunction(()=>navigator.serviceWorker.controller,null,{timeout:8000}).catch(()=>{});await pg.waitForTimeout(800);
 let k=await pg.evaluate(async()=>{const o=await caches.open('london-walks-v105');return(await o.keys()).map(r=>r.url)});ok('offline copy stored even before sign-in',k.length>=11&&k.some(x=>x.includes('leaflet.js'))&&k.some(x=>x.includes('supabase.js')),k);ok('invitation link not stored',!k.some(x=>x.includes('secret')),k);
 const sess=(exp)=>pg.evaluate(([s,st])=>{localStorage.removeItem('lw-pending-invite');localStorage.setItem('sb-mvszvfehmexshvolvwnk-auth-token',s);localStorage.setItem('lw-stops',st)},[JSON.stringify({access_token:token(exp),expires_at:exp,expires_in:3600,refresh_token:'r',token_type:'bearer',user:u}),JSON.stringify(S)]);
 const now=()=>Math.floor(Date.now()/1000);await sess(now()+3600);await pg.goto(U);await pg.waitForTimeout(1500);let s=await st(pg);ok('online start is unchanged',s.auth&&s.fam==='block',s);
 await pg.evaluate(()=>document.querySelector('.leaflet-marker-icon').click());await pg.waitForTimeout(400);const pop=await pg.evaluate(()=>({x:window.__x,t:document.querySelector('.leaflet-popup-content').textContent,tags:document.querySelectorAll('.leaflet-popup-content img,.leaflet-popup-content script').length}));ok('map popup shows code as plain text',!pop.x&&pop.tags===0&&pop.t.includes('<img'),pop);
 for(const [n,exp] of [['fresh session',3600],['session expired hours ago',-9000]]){await sess(now()+exp);mode='down';await c.setOffline(true);await pg.goto(U);await pg.waitForTimeout(2500);s=await st(pg);ok('offline, '+n+': opens with saved stops',s.auth&&s.stops===2&&s.markers===2&&s.setup!=='block',s);
  if(exp<0){ok('offline state is explained',s.status.includes('No connection'),s);await pg.evaluate(()=>toggleVisited(0));await pg.waitForTimeout(14000);s=await st(pg);ok('stays open after the sign-in check gives up',s.auth&&s.stops===2,s);}
  mode='up';await c.setOffline(false);await pg.waitForFunction(()=>document.getElementById('cloudActions').style.display==='block',null,{timeout:45000}).catch(()=>{});s=await st(pg);ok('back online after '+n+': family cloud loads by itself',s.fam==='block',s);}
 ok('changes made offline are kept',await pg.evaluate(()=>stops[0].visited));
 mode='slow';const t0=Date.now();await pg.goto(U);const ms=Date.now()-t0;ok('very slow network: stored copy within about 4 s',ms<7000,ms);mode='up';
 await pg.waitForTimeout(500);sbMode='rejected';await sess(now()-9000);await pg.goto(U);await pg.waitForTimeout(3000);s=await st(pg);ok('rejected session goes to the sign-in screen',!s.auth&&s.login.startsWith('Sign in'),s);sbMode='up';
 await sess(now()+3600);await pg.goto(U);await pg.waitForTimeout(1500);await pg.evaluate(()=>lwSignOut());await pg.waitForTimeout(800);s=await st(pg);ok('sign out still signs out',!s.auth,s);
 mode='down';await c.setOffline(true);await pg.goto(U);await pg.waitForTimeout(2000);s=await st(pg);ok('signed out and offline: no access',!s.auth,s);
 ok('no page errors',!errs.length,errs);await br.close();process.exit()})().catch(e=>{console.error(e);process.exit(1)})
