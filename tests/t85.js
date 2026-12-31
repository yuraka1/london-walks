// The start of the app: for the first time, with walks on the phone, without one of its files, and with something damaged on the phone.
const {chromium}=require('playwright-core'),http=require('http'),fs=require('fs'),path=require('path');const R=path.join(__dirname,'..')+'/';
const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(c?'':' '+JSON.stringify(x)));if(!c)process.exitCode=1};
const T={'.js':'text/javascript','.html':'text/html','.css':'text/css','.png':'image/png','.webmanifest':'application/json'};
const server=http.createServer((q,r)=>{const f=R+(decodeURIComponent(q.url.split('?')[0]).slice(1)||'index.html');if(!fs.existsSync(f))return r.writeHead(404,{'content-type':'text/html'}).end('<h1>Not found</h1>');r.writeHead(200,{'content-type':T[path.extname(f)]||'text/plain'});r.end(fs.readFileSync(f))});
const S=JSON.stringify([{name:'Old Mill',address:'Mill Lane',lat:51.5,lon:-.1,day:1},{name:'Tall Tower',address:'Tower Street',lat:51.51,lon:-.1,day:2}]),D=JSON.stringify([{n:1,date:'2027-03-01'},{n:2,date:'2027-03-02'}]);
server.listen(0,async()=>{const U='http://localhost:'+server.address().port+'/',br=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',args:['--no-sandbox']});
 const start=async(kept={},missing='')=>{const c=await br.newContext({viewport:{width:390,height:844},serviceWorkers:'block'}),pg=await c.newPage(),errs=[];pg.on('pageerror',e=>errs.push(e.message));
  await pg.route(/^https:/,r=>r.abort());if(missing)await pg.route(u=>u.pathname.endsWith(missing),r=>r.abort());
  await pg.addInitScript(o=>{if(!sessionStorage.begun){sessionStorage.begun=1;for(const k in o)localStorage.setItem(k,o[k])}},kept);await pg.goto(U);await pg.waitForTimeout(700);
  await pg.evaluate(()=>{dispatchEvent(new Event('focus'));dispatchEvent(new Event('resize'));document.dispatchEvent(new Event('visibilitychange'))});await pg.waitForTimeout(200);
  return {c,pg,errs,said:await pg.innerText('#loginStatus')}};
 let a=await start();ok('for the first time: no error',!a.errs.length&&a.said.startsWith('Sign in'),[a.errs,a.said]);
 ok('the icon is there',await a.pg.evaluate(()=>document.querySelector('.login-mark').naturalWidth===192));
 const icons=await a.pg.evaluate(async()=>{const m=await(await fetch(document.querySelector('link[rel=manifest]').href)).json(),all=[...m.icons.map(i=>[i.src,i.sizes]),[document.querySelector('link[rel="apple-touch-icon"]').getAttribute('href'),'192x192']];return Promise.all(all.map(async([src,size])=>{const i=new Image();i.src=src;await i.decode();return i.naturalWidth+'x'+i.naturalHeight===size}))});
 ok('and those of the home screen, in the size they say',icons.length>=3&&icons.every(Boolean),icons);await a.c.close();
 a=await start({'lw-stops':S,'lw-days':D});ok('with a walk of two days: no error',!a.errs.length,a.errs);ok('the walk is as it was',await a.pg.evaluate(()=>stops.length===2&&stops[1].name==='Tall Tower'&&dayPlan.length===2));await a.c.close();
 for(const file of ['leaflet.js','start.js','days.js','cloud.js']){a=await start({'lw-stops':S,'lw-days':D},file);
  ok('without '+file+': says that a part did not load',/^A part of the app did not load/.test(a.said),a.said);
  ok('and offers to try again, not to sign in',await a.pg.isVisible('#loginAgain')&&!await a.pg.isVisible('#loginGoogle')&&!await a.pg.isVisible('#appShell'));
  ok('the walk on the phone is untouched',await a.pg.evaluate(s=>JSON.parse(localStorage.getItem('lw-stops')).map(x=>x.name).join()===JSON.parse(s).map(x=>x.name).join(),S));
  if(file==='leaflet.js'){await a.pg.unrouteAll();await a.pg.route(/^https:/,r=>r.abort());await a.pg.click('#loginAgain');await a.pg.waitForFunction(()=>document.getElementById('loginStatus')?.textContent.startsWith('Sign in'),null,{timeout:8000}).catch(()=>{});ok('it came: the app opens with the walk',await a.pg.evaluate(()=>!document.body.classList.contains('broken')&&stops.length===2))}
  await a.c.close()}
 a=await start({'lw-stops':S},'leaflet.js');await a.pg.evaluate(()=>{document.body.classList.add('authenticated','shared')});ok('somebody who is signed in sees it too',await a.pg.isVisible('#loginAgain'));await a.c.close();
 for(const [n,v] of [['cut off','[{"name":"Old'],['not a list','{"a":1}'],['with empty places','[null,'+S.slice(1)]]){a=await start({'lw-stops':v});ok('walk '+n+': the app starts',!a.errs.length&&a.said.startsWith('Sign in'),[a.errs,a.said]);
  ok('what was there is kept',await a.pg.evaluate(v=>localStorage.getItem('lw-stops-damaged')===v||stops.length===2,v));await a.c.close()}
 // Nothing that the app keeps on the phone may stop it, whatever has happened to it.
 const files=[...fs.readFileSync(R+'index.html','utf8').matchAll(/src="(assets\/[^"?]+)/g)].map(m=>fs.readFileSync(R+m[1],'utf8')).join('\n'),keys=[...new Set([...files.matchAll(/'(lw-[a-z0-9-]+)'/g)].map(m=>m[1]))].filter(k=>new RegExp("Item\\('"+k+"'").test(files));
 for(const v of ['{"cut','null','5'])  {a=await start(Object.fromEntries(keys.map(k=>[k,v])));ok('everything kept is '+v+': no error',keys.length>20&&!a.errs.length,[keys.length,a.errs.slice(0,3)]);await a.c.close()}
 a=await start();await a.pg.evaluate(()=>{setTimeout(()=>{throw Error('first')});setTimeout(()=>{throw Error('second')},30)});await a.pg.waitForTimeout(150);ok('of two errors the first is shown',/first/.test(await a.pg.innerText('#loginStatus')),await a.pg.innerText('#loginStatus'));
 // Another page of the same site, with the app and its service worker on the phone: until version 127 it got the page of the app without its files.
 const c=await br.newContext({viewport:{width:390,height:844}}),pg=await c.newPage(),errs=[];pg.on('pageerror',e=>errs.push(e.message));await pg.goto(U);await pg.waitForFunction(()=>navigator.serviceWorker.controller,null,{timeout:15000});
 const there=await pg.goto(U+'nowhere/');ok('an address that does not exist is not the app',there.status()===404&&!errs.length&&!await pg.$('#loginScreen'),[there.status(),errs]);
 await c.setOffline(true);await pg.goto(U);ok('without a connection the app itself opens',await pg.isVisible('#startOther button:has-text("Add places myself")')&&!errs.length,errs);
 await pg.goto(U+'index.html');ok('also by its full address',await pg.isVisible('#startOther button:has-text("Add places myself")')&&!errs.length,errs);await pg.goto(U+'?x=1#walk='+'0'.repeat(32));ok('and by a link',await pg.isVisible('#sharedScreen')&&!errs.length,errs);await c.close();
 await br.close();server.close();process.exit()});
