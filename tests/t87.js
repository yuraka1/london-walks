// Audio of a place on the phone: the list, choosing, the player, and two phones of one family that do not know of each other. The real functions of the
// database answer; the storage of Supabase is played here: addresses for published files, and the sound itself.
const {join}=require('path'),fs=require('fs');const F=process.argv[2]||join(__dirname,'..','index.html');
const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(c?'':' '+JSON.stringify(x)).slice(0,900));if(!c)process.exitCode=1};
const run=require('./run.js'),SOUND=fs.readFileSync(__dirname+'/fixtures/sound.mp3');global.valhalla=()=>({});
const P=(name,lat,lon,o={})=>({name,address:name.toLowerCase()+' street',lat,lon,visitMinutes:30,arrivalTime:'',openingHours:'',notes:'',fixed:false,kind:'museum',...o});
const S=[P('Town Clock',50.0870,14.4207),P('Stone Bridge',50.0865,14.4114),P('Quiet Park',50.1,14.5)];
const id=n=>String(n).padStart(8,'0')+'-0000-4000-8000-000000000000',H=c=>c.repeat(64);
(async()=>{
 const D=await require('./db.js')(),ME='11111111-1111-4111-8111-111111111111',root=async q=>{await D.db.exec('reset role');return (await D.db.query(q)).rows};
 await D.db.exec(`reset role;insert into places(osm,name,lat,lon,type) values('W1','Town Clock',50.0870,14.4207,'tourism=attraction'),('W2','Stone Bridge',50.0865,14.4114,'tourism=attraction');
  insert into creators(id,name) values('${id(1)}','Creator One'),('${id(2)}','Creator Two');insert into creator_terms(id,creator_id,terms,terms_sha256,licence,accepted_at) values('${id(11)}','${id(1)}','Creator terms 1','${H('a')}','Free test',now()),('${id(12)}','${id(2)}','Creator terms 1','${H('a')}','Free test',now());
  insert into audio_fragments(id,osm,lang,audience,topic,title) values('${id(21)}','W1','en','children','Stories','The little skeleton'),('${id(22)}','W1','en','adults','History','Who built the clock'),('${id(23)}','W1','cs','general','History','<b>Orloj</b>'),('${id(24)}','W2','en','general','Legends','Eggs in the mortar');`);
 for(const [f,t] of [[21,11],[22,12],[23,12],[24,11]])await root(`insert into audio_versions(id,fragment_id,number,terms_id,seconds,file,sha256,published_at) values('${id(f+10)}','${id(f)}',1,'${id(t)}',20,'${id(f)}/1.mp3','${H('b')}',now())`);
 const h={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*','access-control-expose-headers':'*'};
 // What a phone sees. missing: a database without the migration. broken: the storage refuses.
 const phone=async(pg,o={})=>{pg.o=o;pg.sent=[];pg.files=[];
  await pg.route(/rpc\/audio_here/,async r=>{const q=r.request();if(q.method()==='OPTIONS')return r.fulfill({status:204,headers:h});if(o.missing)return r.fulfill({status:404,headers:h,contentType:'application/json',body:JSON.stringify({code:'PGRST202',message:'not found'})});
   const ask=JSON.parse(q.postData());pg.sent.push(ask.p_places);await D.db.exec(`reset role;set t.u='${ME}'`);const v=(await D.db.query('select audio_here($1::jsonb) v',[JSON.stringify(ask.p_places)])).rows[0].v;return r.fulfill({headers:h,contentType:'application/json',body:JSON.stringify(v)})});
  await pg.route(/storage\/v1\/object\/sign\/audio/,async r=>{const q=r.request(),url=q.url();if(o.gone)return r.abort();if(q.method()==='OPTIONS')return r.fulfill({status:204,headers:h});
   if(q.method()==='POST'){const paths=JSON.parse(q.postData()).paths;pg.files.push(...paths);return r.fulfill({headers:h,contentType:'application/json',body:JSON.stringify(paths.map(p=>o.broken?{path:p,error:'Either the object does not exist or you do not have access to it',signedURL:null}:{path:p,error:null,signedURL:'/object/sign/audio/'+p+'?token=x'}))})}
   const m=/bytes=(\d+)-(\d*)/.exec(q.headers().range||''),from=m?+m[1]:0,to=m&&m[2]?+m[2]:SOUND.length-1;return r.fulfill({status:m?206:200,headers:{...h,'accept-ranges':'bytes','content-type':'audio/mpeg',...(m?{'content-range':`bytes ${from}-${to}/${SOUND.length}`}:{})},body:SOUND.subarray(from,to+1)})});
  await pg.reload();await pg.waitForTimeout(2300)};
 const pin=pg=>pg.evaluate(()=>{const m=document.querySelector('#walkMore .menu-pin'),run=x=>getComputedStyle(m.querySelector(x)).animationName;return [m.classList.contains('playing'),run('.hp-band')!=='none',getComputedStyle(m.querySelector('.hp-waves')).display!=='none'].join()});
 const box=pg=>pg.evaluate(()=>{const b=document.getElementById('audioBox');return b?b.innerText.replace(/\s+/g,' '):''}),state=pg=>pg.evaluate(()=>({src:audioPlayer.getAttribute('src')||'',on:!audioPlayer.paused,at:audioPlayer.currentTime,now:audioNow?.title||'',said:document.getElementById('audioSaid')?.innerText||''})),
  playing=async pg=>{for(let i=0;i<60&&!(await state(pg)).on;i++)await pg.waitForTimeout(100);await pg.waitForTimeout(500);return state(pg)},open=(pg,i)=>pg.evaluate(i=>openGuide(stops[i]),i),row=(pg,i)=>pg.evaluate(i=>[...document.querySelectorAll('#stops .stop')][i].innerText,i);

 await run(F,async(pg,{errs,reqs})=>{
  await phone(pg);ok('one question for the whole walk, with the points only for what has no number',pg.sent.length===1&&pg.sent[0].length===3&&pg.sent[0].every(p=>Object.keys(p).sort().join()==='lat,lon,name'),pg.sent);
  ok('a stop with something to hear says so, one without does not',/Listen/.test(await row(pg,0))&&/Listen/.test(await row(pg,1))&&!/Listen/.test(await row(pg,2)),await row(pg,2));
  await open(pg,0);await pg.waitForTimeout(300);let b=await box(pg);ok('several stories at one place, with creator, audience, topic and length',['The little skeleton','Creator One · For children · Stories · 1 min','Who built the clock','Creator Two · For adults · History','For everybody'].every(x=>b.includes(x)),b);
  ok('another language is named and stands last',/Czech$/.test(b.split('Creator Two · For everybody')[1].trim())&&b.indexOf('Orloj')>b.indexOf('skeleton'),b);ok('a title is text, not code',b.includes('<b>Orloj</b>'));
  ok('nothing of a price or of credits is said',!/credit|price|pay|£|€|\$/i.test(b),b);ok('making a guide is still there below',await pg.isVisible('#guideBody .trip-form'));
  if(process.env.SHOT)await pg.screenshot({path:process.env.SHOT.replace('.png','-list.png')});
  await pg.selectOption('#audioPick-audience','children');b=await box(pg);ok('for whom: only the one for children',b.includes('skeleton')&&!b.includes('Who built'),b);await pg.selectOption('#audioPick-by','Creator Two');ok('nothing fits: it says what to do',/Nothing fits/.test(await box(pg)));await pg.selectOption('#audioPick-audience','');await pg.selectOption('#audioPick-by','');
  ok('the headphones on the button stand still',await pin(pg)==='false,false,false',await pin(pg));
  await pg.click('#audioPlay-'+id(21));let s=await playing(pg);ok('they move while a story is heard',await pin(pg)==='true,true,true',await pin(pg));ok('plays',s.on&&s.at>0&&s.src.includes(id(21)+'/1.mp3')&&s.said==='',s);ok('the address was there before the tap',pg.files.length===3,pg.files);
  if(process.env.SHOT)await pg.screenshot({path:process.env.SHOT.replace('.png','-play.png')});

  // ---- the other phone of the family, at the same place, at the same time ----
  const before=reqs.length;await run(F,async(two,{errs})=>{await phone(two);await open(two,0);await two.waitForTimeout(300);s=await state(two);ok('the other phone: nothing plays, nothing is shown of the first',!s.on&&!s.now&&!/Pause/.test(await two.evaluate(()=>audioBox(guideStop).innerHTML)),s);
   await two.click('#audioPlay-'+id(22));s=await playing(two);const first=await state(pg);ok('it plays its own story, the first phone goes on with another one',s.on&&s.now==='Who built the clock'&&first.on&&first.now==='The little skeleton',[s,first]);
   await two.click('#audioPlay-'+id(22));await two.waitForTimeout(200);ok('a pause stops the headphones',await pin(two)==='false,false,false',await pin(two));ok('a pause here is no pause there',!(await state(two)).on&&(await state(pg)).on);ok('other phone: no errors',!errs.length,errs)},{stops:S});
  ok('the first phone sent nothing while it played',!reqs.slice(before).some(r=>/audio|listen|charge|wallet/.test(r.url)||r.m!=='GET'&&r.m!=='OPTIONS'&&/rest\/v1/.test(r.url)&&!/rpc/.test(r.url)),reqs.slice(before).map(r=>r.m+' '+r.url));

  // ---- pause, moving, another story, coming back ----
  await pg.evaluate(()=>{const b=document.getElementById('audioBar');b.value=12;b.dispatchEvent(new Event('input'));b.dispatchEvent(new Event('change'))});await pg.waitForTimeout(500);s=await state(pg);ok('the bar moves the sound',s.at>=11.9&&s.at<15,s);await pg.click('#audioBack');await pg.waitForTimeout(300);ok('back 15 seconds, not before the start',(await state(pg)).at<3);
  await pg.evaluate(()=>{audioPlayer.currentTime=9});await pg.waitForTimeout(300);await pg.click('#audioPlay-'+id(22));s=await playing(pg);ok('another story instead of the first, never two',s.now==='Who built the clock'&&await pg.evaluate(()=>document.querySelectorAll('.audio-item.on').length)===1,s);
  await pg.click('#audioPlay-'+id(21));s=await playing(pg);ok('the first one goes on where it was',s.at>=8.5&&s.at<13,s);await pg.click('#guideClose');await pg.waitForTimeout(400);let a=(await state(pg)).at;await pg.waitForTimeout(500);s=await state(pg);
  const mini=(id='audioMiniGuide')=>pg.evaluate(id=>{const b=document.getElementById(id),r=b.getBoundingClientRect(),hit=r.width&&document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return b.checkVisibility()?[b.getAttribute('aria-label'),!!hit&&b.contains(hit),Math.min(r.width,r.height)].join():''},id);
  const sign=()=>pg.evaluate(()=>walkHear.checkVisibility()?(walkHear.querySelector('.pause')?'pause ':'play ')+walkMore.getAttribute('aria-label').split('. ')[0]:''),panel=()=>pg.evaluate(()=>walkAudio.checkVisibility()?walkAudio.innerText.replace(/\s+/g,' '):'');
  // ---- the place is closed, the story goes on ----
  ok('closing the place: the story goes on',s.on&&s.at>a,[a,s]);ok('the headphones on the map move',await pin(pg)==='true,true,true',await pin(pg));ok('and it carries the sign of a pause',await sign()==='pause Playing: The little skeleton',await sign());
  const middle=()=>pg.evaluate(()=>{const r=e=>e.getBoundingClientRect(),d=r(document.querySelector('#walkMore .menu-pin path[fill="#ffeed8"]')),i=r(walkHear.firstElementChild);return [Math.abs(i.x+i.width/2-d.x-d.width/2)<1.5&&i.top>d.top&&i.bottom<d.bottom,!!document.querySelector('#walkMore .pin-turn').getClientRects().length].join()});ok('the pause stands in the middle of the pin, in place of the man',await middle()==='true,false',await middle());
  if(process.env.SHOT)await pg.screenshot({path:process.env.SHOT.replace('.png','-map.png')});
  await pg.click('#walkMore');await pg.waitForTimeout(500);let w=await panel();ok('a tap on it: the player is on top of the panel, the rest of the panel stays',/The little skeleton Creator One.*Town Clock.*of 0:20 Back 15 s/.test(w)&&await pg.evaluate(()=>menuWalk.checkVisibility()&&walkAudio.getBoundingClientRect().bottom<=menuWalk.getBoundingClientRect().top),w);
  if(process.env.SHOT)await pg.screenshot({path:process.env.SHOT.replace('.png','-panel.png')});
  await pg.click('#walkAudio .audio-play');await pg.waitForTimeout(300);ok('paused: the man is back, the sign is at the corner',await middle()==='false,true',await middle());s=await state(pg);ok('Pause in the panel: still, and Play is offered',!s.on&&await sign()==='play Paused: The little skeleton'&&await pin(pg)==='false,false,false'&&await pg.evaluate(()=>document.activeElement.getAttribute('aria-label'))==='Play The little skeleton',[s,await sign()]);
  a=s.at;await pg.click('#walkAudio .audio-play');s=await playing(pg);ok('Play goes on from there',s.on&&s.at>=a&&s.at<a+3,[a,s]);
  await pg.evaluate(()=>{const b=document.querySelector('#walkAudio input');b.value=6;b.dispatchEvent(new Event('input'));render();b.dispatchEvent(new Event('change'))});await pg.waitForTimeout(400);s=await state(pg);ok('the bar moves the sound there too',s.at>=5.9&&s.at<8,s);
  await pg.click('#walkMore');await pg.waitForTimeout(300);ok('the panel is closed, the story goes on',(await state(pg)).on&&await panel()==='');
  await open(pg,1);await pg.waitForTimeout(300);s=await state(pg);ok('another place is opened: it goes on, Pause is at the top',s.on&&await mini('audioMiniGuide')==='Pause The little skeleton,true,44',await mini('audioMiniGuide'));
  if(process.env.SHOT)await pg.screenshot({path:process.env.SHOT.replace('.png','-other.png')});
  await pg.click('#guideClose');await open(pg,0);await pg.waitForTimeout(300);ok('its own place: Pause is only in the story',await mini('audioMiniGuide')===''&&/Pause/.test(await pg.evaluate(()=>document.getElementById('audioBox').innerHTML)));
  await pg.click('#audioPlay-'+id(21));await pg.waitForTimeout(200);await pg.click('#guideClose');await pg.waitForTimeout(200);s=await state(pg);ok('paused, then closed: gone from the map',!s.on&&!s.src&&await sign()==='',[s,await sign()]);
  const again=async()=>{await open(pg,0);await pg.waitForTimeout(200);await pg.click('#audioPlay-'+id(21));await playing(pg);await pg.click('#guideClose');await pg.waitForTimeout(200)};
  await again();await pg.evaluate(()=>{audioPlayer.currentTime=audioPlayer.duration-.4});await pg.waitForTimeout(1300);s=await state(pg);ok('heard to the end on the map: the button goes',!s.on&&!s.now&&await sign()==='',[s,await sign()]);
  await again();await pg.evaluate(()=>{window.__s=stops;stops=stops.slice(1);render()});await pg.waitForTimeout(300);s=await state(pg);ok('the place is not in the walk any more: silence',!s.on&&!s.now&&await sign()==='',[s,await sign()]);await pg.evaluate(()=>{stops=__s;render()});
  await again();await pg.setViewportSize({width:320,height:568});await pg.waitForTimeout(300);await pg.click('#walkMore');await pg.waitForTimeout(400);ok('a small phone: the player fits',/skeleton/.test(await panel())&&await pg.evaluate(()=>document.querySelector('#walkSheet .drop-box').scrollWidth<=document.querySelector('#walkSheet .drop-box').clientWidth&&walkAudio.getBoundingClientRect().bottom<=innerHeight),await panel());await pg.click('#walkMore');await pg.setViewportSize({width:390,height:844});
  await pg.evaluate(()=>{document.body.classList.add('simple');audioLeave(stops[0])});await pg.waitForTimeout(200);s=await state(pg);ok('simple view: closing stops the sound',!s.on&&!s.now,s);await pg.evaluate(()=>document.body.classList.remove('simple'));
  await open(pg,2);await pg.waitForTimeout(200);ok('a place without audio: no empty heading',await box(pg)==='');await pg.click('#guideClose');
  // ---- simple view of a child ----
  await pg.evaluate(()=>{document.body.classList.add('simple');openGuide(stops[0])});await pg.waitForTimeout(200);b=await box(pg);ok('simple view: the one for children first, and no form for a guide',b.indexOf('skeleton')<b.indexOf('Who built')&&!await pg.evaluate(()=>!!document.querySelector('#guideBody .trip-form')),b);
  await pg.click('#guideClose');ok('nothing is wider than the phone',await pg.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  // ---- withdrawn meanwhile ----
  await root(`update audio_versions set withdrawn_at=now() where id='${id(34)}'`);await pg.evaluate(()=>{document.body.classList.remove('simple')});await pg.reload();await pg.waitForTimeout(2300);ok('withdrawn: gone from the walk',!/Listen/.test(await row(pg,1)),await row(pg,1));ok('no errors',!errs.length,errs);
 },{stops:S});

 await run(F,async(pg,{errs})=>{await phone(pg,{broken:true});await open(pg,0);await pg.waitForTimeout(300);await pg.click('#audioPlay-'+id(21));await pg.waitForTimeout(400);const s=await state(pg);ok('nothing is heard: the headphones stand still',await pin(pg)==='false,false,false',await pin(pg));ok('the file is refused: it says so and does not play',!s.on&&/could not be played/.test(s.said),s);
  pg.o.broken=false;await pg.click('#audioPlay-'+id(21));ok('and a second tap tries again',(await playing(pg)).on);
  // ---- no connection ----
  await pg.click('#guideClose');await open(pg,0);await pg.evaluate(()=>audioUrls.clear());pg.o.gone=true;await pg.context().setOffline(true);await pg.click('#audioPlay-'+id(22));await pg.waitForTimeout(500);ok('no connection: it says so',/need a connection/.test((await state(pg)).said),await state(pg));ok('no errors here',!errs.length,errs)},{stops:S});
 await run(F,async(pg,{errs})=>{let n=0;pg.on('request',r=>{if(r.url().includes('audio_here')&&r.method()==='POST')n++});await phone(pg,{missing:true});await pg.evaluate(()=>{render();render()});await pg.waitForTimeout(900);await pg.evaluate(()=>{stops[0].name='Other';render()});await pg.waitForTimeout(900);
  ok('a database without audio: asked once, nothing is shown, nothing breaks',n===1&&!/Listen/.test(await pg.innerText('body'))&&!errs.length,[n,errs]);await open(pg,0);ok('the place looks as before',await box(pg)===''&&await pg.isVisible('#guideBody .trip-form'))},{stops:S});
 process.exit()})();
