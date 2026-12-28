const fs=require('fs');const F=require('path').join(__dirname,'..','index.html');
const mk=ua=>{const m={exports:{}};new Function('require','module','__dirname',fs.readFileSync(__dirname+'/run.js','utf8').replace("viewport:{","userAgent:"+JSON.stringify(ua)+",viewport:{"))(require,m,__dirname);return m.exports};
const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(c?'':' '+JSON.stringify(x)));if(!c)process.exitCode=1};
const S=[['A',-.10],['B',-.11],['C',-.12],['D',-.13]].map(([n,lon])=>({name:n,address:n+' st & co',lat:51.5,lon}));
const I='Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 Version/26.0 Mobile/15E148 Safari/604.1',A='Mozilla/5.0 (Linux; Android 16) AppleWebKit/537.36 Chrome/140 Mobile Safari/537.36';
const go=(pg,f)=>pg.evaluate(f=>document.getElementById(f==='openMaps'?'openMapsButton':'navigateNext').href,f);
(async()=>{
 await mk(I)(F,async(pg,{errs})=>{const sp=u=>new URL(u).searchParams;
  let u=await go(pg,'openMaps');ok('Google stays the default',u.includes('google.com')&&sp(u).get('waypoints')==='51.5,-0.11|51.5,-0.12'&&sp(u).get('origin')==='51.5,-0.1',u);
  await pg.click('#menuToggle');await pg.click('#mapsAppApple');u=await go(pg,'openMaps');let q=sp(u);ok('Apple Maps route with all stops, walking',u.startsWith('https://maps.apple.com/directions?')&&q.get('source')==='51.5,-0.1'&&q.getAll('waypoint').join(';')==='51.5,-0.11;51.5,-0.12'&&q.get('destination')==='51.5,-0.13'&&q.get('mode')==='walking',u);
  ok('button names the chosen app',(await pg.textContent('#openMapsButton')).includes('Apple Maps'));await pg.screenshot({path:__dirname+'/out/maps.png',clip:{x:0,y:480,width:390,height:364}});
  await pg.evaluate(()=>setFinishMode('loop'));q=sp(await go(pg,'openMaps'));ok('Apple Maps loop returns to start',q.get('destination')==='51.5,-0.1'&&q.getAll('waypoint').length===3,[...q]);
  await pg.evaluate(()=>toggleVisited(0));u=await go(pg,'navigateToNextStop');q=sp(u);ok('next stop from current location, no GPS wait',!q.has('source')&&q.get('destination')==='51.5,-0.11',u);
  await pg.reload();await pg.waitForTimeout(2500);await pg.evaluate(()=>showPlan(true));ok('choice survives reload',(await pg.textContent('#openMapsButton')).includes('Apple Maps'));
  await pg.click('#menuToggle');await pg.click('#mapsAppGoogle');await pg.evaluate(()=>showPlan(false));u=await go(pg,'navigateToNextStop');ok('Google next stop',sp(u).get('destination')==='51.5,-0.11'&&!sp(u).has('origin'),u);ok('no page errors',!errs.length,errs);ok('phone: links stay in the same window',await pg.evaluate(()=>!openMapsButton.target&&!navigateNext.target));const n=pg.context().pages().length;await pg.click('#navigateNext').catch(()=>{});await pg.waitForTimeout(300);ok('phone: no new window on tap',pg.context().pages().length===n);},{stops:S});
 await mk(A)(F,async pg=>{ok('Android: no Apple option',await pg.evaluate(()=>getComputedStyle(mapsAppChoice).display)==='none')},{stops:S});

 await mk('Mozilla/5.0 (Windows NT 10.0) Chrome/140')(F,async pg=>{ok('computer: map opens beside the app',await pg.evaluate(()=>{startWalk();return openMapsButton.target==='_blank'&&navigateNext.target==='_blank'}));await pg.evaluate(()=>{stops.forEach(s=>s.visited=true);save()});ok('nothing left: no empty link',await pg.evaluate(()=>getComputedStyle(openMapsButton).display==='none'&&(!document.getElementById('navigateNext')||navigateNext.textContent==='Back to the start'&&navigateNext.href.includes('destination='))))},{stops:S});
})().catch(e=>{console.error(e);process.exit(1)})
