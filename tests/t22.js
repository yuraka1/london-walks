// Real service worker, real https origins served locally.
const https=require('https'),fs=require('fs');const {chromium}=require('playwright-core');
const R=require('path').join(__dirname,'..')+'/',nm=__dirname+'/node_modules/';let ver=61,mode='up',hits=[],sbMode='up';
const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(c?'':' '+JSON.stringify(x)));if(!c)process.exitCode=1};
const uid='11111111-1111-4111-8111-111111111111',u={id:uid,aud:'authenticated',role:'authenticated',email:'test@example.com',app_metadata:{},user_metadata:{},created_at:'2026-01-01T00:00:00Z'};
const b=o=>Buffer.from(JSON.stringify(o)).toString('base64url');const token=exp=>b({alg:'HS256',typ:'JWT'})+'.'+b({sub:uid,exp,role:'authenticated'})+'.'+b('x');
const T={js:'text/javascript',html:'text/html',css:'text/css',png:'image/png',webmanifest:'application/json'};
https.createServer({key:fs.readFileSync(__dirname+'/out/k.pem'),cert:fs.readFileSync(__dirname+'/out/c.pem')},async(q,s)=>{const h=q.headers.host.split(':')[0],p=q.url.split('?')[0];hits.push(h+p);
 if(mode==='down')return q.socket.destroy();
 const send=(c,t,d)=>{s.writeHead(c,{'content-type':t,'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*','cache-control':'no-store'});s.end(d)};
 const file=f=>fs.existsSync(f)?send(200,T[f.split('.').pop()]||'text/plain',/(index\.html|sw\.js)$/.test(f)?String(fs.readFileSync(f)).replace(/APP_VERSION=\d+/,'APP_VERSION='+ver).replace(/\?v=\d+/g,'?v='+ver).replace(/london-walks-v\d+/,'london-walks-v'+ver):fs.readFileSync(f)):send(404,'text/plain','');
 if(h==='yuraka1.github.io'){if(mode==='slow'&&!p.endsWith('.js'))await new Promise(r=>setTimeout(r,15000));const f=p.replace('/london-walks/','');return file(R+(f||'index.html'))}
 if(h==='unpkg.com')return file(nm+'leaflet/dist/'+p.split('/dist/')[1]);if(h==='cdn.jsdelivr.net')return file(nm+'@supabase/supabase-js/dist/umd/supabase.js');
 if(h.endsWith('supabase.co')){if(q.method==='OPTIONS')return send(200,'text/plain','');if(sbMode==='rejected'&&p.includes('/token'))return send(400,'application/json',JSON.stringify({code:'refresh_token_not_found',error_code:'refresh_token_not_found',msg:'Invalid Refresh Token'}));
  const e=Math.floor(Date.now()/1000)+3600;let d=[];if(p.includes('/token'))d={access_token:token(e),expires_at:e,expires_in:3600,refresh_token:'r2',token_type:'bearer',user:u};else if(p.includes('/user'))d=u;else if(p.includes('family_members'))d=[{family_id:'f',role:'owner',user_id:uid}];return send(200,'application/json',JSON.stringify(d))}
 send(404,'text/plain','')}).listen(8443);
const U='https://yuraka1.github.io/london-walks/';const S=[{name:'<img src=x onerror="window.__x=1">',address:'<b>addr</b>',notes:'<script>1</script>',lat:51.5138,lon:-.0984},{name:'Two',address:'two',lat:51.51,lon:-.12}];
(async()=>{const br=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',args:['--no-sandbox','--no-proxy-server','--ignore-certificate-errors','--host-resolver-rules=MAP * 127.0.0.1:8443']});
 const ctx=async()=>{const c=await br.newContext({viewport:{width:390,height:844},ignoreHTTPSErrors:true});return c};
 const st=pg=>pg.evaluate(()=>({auth:document.body.classList.contains('authenticated'),status:document.getElementById('authStatus').textContent,login:document.getElementById('loginStatus').textContent,stops:document.querySelectorAll('.stop').length,markers:document.querySelectorAll('.leaflet-marker-icon').length,setup:document.getElementById('familySetup').style.display,add:typeof map,fam:document.getElementById('cloudActions').style.display}));

 let c=await ctx(),pg=await c.newPage();const errs=[];pg.on('pageerror',e=>errs.push(e.message));const W=ms=>pg.waitForTimeout(ms);
 await pg.goto(U);await pg.waitForFunction(()=>navigator.serviceWorker.controller,null,{timeout:8000});
 const now=Math.floor(Date.now()/1000);const sign=(extra={})=>pg.evaluate(([s,st])=>{localStorage.setItem('sb-mvszvfehmexshvolvwnk-auth-token',s);localStorage.setItem('lw-stops',st)},[JSON.stringify({access_token:token(now+3600),expires_at:now+3600,expires_in:3600,refresh_token:'r',token_type:'bearer',user:u}),JSON.stringify(S.map((x,i)=>({...x,name:'Stop '+i,...extra})))]);
 const open=async()=>{await pg.goto(U);await W(1800)};const now2=()=>pg.evaluate(()=>({v:APP_VERSION,n:notice.hidden?'':noticeText.textContent+'|'+noticeAction.textContent,stops:stops.length}));
 const back=()=>pg.evaluate(()=>{updateLooked=0;document.dispatchEvent(new Event('visibilitychange'))});
 await sign();await open();let x=await now2();ok('same version: no message',x.v===61&&!x.n.includes('version'),x);
 await back();await W(1500);ok('coming back without a new version: quiet',!(await now2()).n.includes('version'));
 ver=62;await back();await W(3000);x=await now2();ok('coming back after a release: one line, the page is not touched',x.v===61&&x.n==='A new version is ready|Update'&&x.stops===2,x);await pg.evaluate(()=>scrollTo(0,0));await pg.screenshot({path:__dirname+'/out/update.png'});
 await pg.click('#noticeMain');await W(3000);x=await now2();ok('Update: new version, stops kept, message gone',x.v===62&&x.stops===2&&!x.n.includes('version'),x);
 ver=63;await open();await W(1500);x=await now2();ok('opened anew with a fresh page: no false message',x.v===63&&!x.n.includes('version'),x);
 await sign({visited:false});await pg.evaluate(()=>{toggleVisited(0)});ver=64;await back();await W(3000);x=await now2();ok('during a walk it stays quiet',x.v===63&&!x.n.includes('version'),x);
 await pg.evaluate(()=>showPlan(true));await W(200);await pg.click('#menuToggle');await W(200);await pg.screenshot({path:__dirname+'/out/update-menu.png'});await pg.click('#refreshAppButton');await W(4000);x=await now2();ok('menu: Refresh works at any time',x.v===64&&await pg.evaluate(()=>stops[0].visited),x);
 mode='down';await pg.evaluate(()=>showPlan(true));await W(200);await pg.click('#menuToggle');await pg.click('#refreshAppButton');await W(1500);ok('no connection: says so, stays open',await pg.evaluate(()=>routeActionStatus.textContent.includes('No connection')&&!refreshAppButton.disabled&&stops.length===2));
 ok('no page errors',!errs.length,errs);await br.close();process.exit()})().catch(e=>{console.error(e);process.exit(1)});
