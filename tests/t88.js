// The page for step 0 of the audio: sounds, the change of sound by itself and by a tap, the list of what happened. In Chrome; what an iPhone does with a
// locked screen only an iPhone shows (docs/AUDIO_STEP0.md). Everything outside of its folder is refused, so it is seen to ask for nothing else.
const {chromium}=require('playwright-core'),fs=require('fs'),path=require('path'),R=path.join(__dirname,'..')+'/',B='https://yuraka1.github.io/london-walks/';
const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(c?'':' '+JSON.stringify(x)));if(!c)process.exitCode=1};
(async()=>{
 const br=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',args:['--no-sandbox']}),cx=await br.newContext({viewport:{width:390,height:844},serviceWorkers:'block'}),errs=[],asked=[];
 const type={html:'text/html',mp3:'audio/mpeg',png:'image/png',webmanifest:'application/json'};
 await cx.route('**/*',r=>{const url=r.request().url(),p=url.split('?')[0].replace(B,'').replace(/\/$/,'/index.html');asked.push(p);if(!url.startsWith(B)||!fs.existsSync(R+p))return r.abort();return r.fulfill({contentType:type[p.split('.').pop()],headers:{'accept-ranges':'bytes'},body:fs.readFileSync(R+p)})});
 const pg=await cx.newPage();pg.on('pageerror',e=>errs.push(e.message));await pg.goto(B+'audio-test/');const log=()=>pg.innerText('#log'),until=async re=>{for(let i=0;i<60&&!re.test(await log());i++)await pg.waitForTimeout(100);return re.test(await log())};
 const end=()=>pg.evaluate(async()=>{for(let i=0;i<50&&!(player.duration>5);i++)await new Promise(r=>setTimeout(r,50));player.currentTime=player.duration-.3});
 ok('says that it was opened in the browser',(await pg.innerText('#where')).startsWith('Opened in the browser'));
 ok('search engines are told to keep out, and nothing links here',/noindex/.test(await pg.getAttribute('meta[name=robots]','content'))&&!['index.html','creators/index.html','sw.js','manifest.webmanifest'].some(f=>fs.readFileSync(R+f,'utf8').includes('audio-test')));
 await pg.click('#auto');ok('test 1: part one plays',await until(/part 1 plays, after a tap/),await log());await end();ok('and part two by itself',await until(/part 1 ended[\s\S]*part 2 plays, by itself/),await log());await pg.click('#stop');
 await pg.click('#ask');await until(/test 2[\s\S]*part 1 plays/);await end();await until(/test 2[\s\S]*part 1 ended/);ok('test 2: part two waits',await pg.isVisible('#more')&&!/test 2[\s\S]*part 2/.test(await log()),await log());
 await pg.click('#more');ok('and plays two seconds after the tap',await until(/part 2 plays, 2 s after a tap/),await log());
 await pg.evaluate(()=>{player.pause()});ok('a pause from outside is written down',await until(/paused, part 2 at/));await pg.click('#again');ok('“Go on” goes on',await until(/goes on, part 2/),await log());await pg.click('#stop');
 const before=await log();await pg.reload();ok('the list is still there after opening the page again',(await log()).startsWith(before)&&before.length>100);await pg.click('#clear');ok('and can be emptied',(await log())===''&&await pg.evaluate(()=>localStorage.length)===0);
 ok('it asked for its own files only',asked.every(p=>p.startsWith('audio-test/')||p==='icon-192.png'),[...new Set(asked)]);ok('nothing is wider than the phone',await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));ok('no errors',!errs.length,errs);
 if(process.env.SHOT)await pg.screenshot({path:process.env.SHOT,fullPage:true});await br.close();process.exit()})();
