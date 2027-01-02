// Another walk takes the place of the open one: save, do not save, or stay. Save is also in the menu of the walk.
const {join}=require('path'),fs=require('fs');
const src=fs.readFileSync(__dirname+'/run.js','utf8').replace("if(url.includes('supabase.co')){","if(url.includes('supabase.co')){if(global.dbHook){const z=await global.dbHook(q,url);if(z!==undefined)return r.fulfill({status:z.status||200,headers:h,contentType:'application/json',body:JSON.stringify(z.body)})}");
const m={exports:{}};new Function('require','module','__dirname',src)(require,m,__dirname);const run=m.exports;global.askByHand=true;
const F=process.argv[2]||join(__dirname,'..','index.html');
const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(c?'':' '+JSON.stringify(x)));if(!c)process.exitCode=1};
global.valhalla=()=>({});
const P=(name,lat,lon)=>({name,address:name,lat,lon,visitMinutes:30,arrivalTime:'',openingHours:'',notes:'',fixed:false});
const S=[P('Alpha',50.086,14.4237),P('Beta',50.088,14.4206),P('Gamma',50.087,14.4208)];
(async()=>{await run(F,async(pg,{errs})=>{const W=(ms=300)=>pg.waitForTimeout(ms);
 const box=()=>pg.evaluate(()=>({open:askSave.open,title:askSaveTitle.textContent,text:askSaveText.textContent,said:askSaveSaid.textContent,buttons:[...askSave.querySelectorAll('button')].filter(b=>b.checkVisibility()).map(b=>b.textContent).join()}));
 // a stand-in for the server: saving works or not
 await pg.evaluate(()=>{document.getElementById('cloudRouteTitle').value='Prague';window.__saves=0;window.__down=false;const real=window.lwSaveCloud;window.__real=real;window.lwSaveCloud=async q=>{__saves++;await new Promise(r=>setTimeout(r,900));if(__down){cloudActionFeedback.textContent='Could not save: no connection.';return}lwDetachCloudRoute();cloudRouteTitle.value='Prague';window.__keep=stops;stops=[];lwShowSaveState()}});
 const ask=()=>pg.evaluate(()=>{window.__a='waiting';void lwMayReplace().then(a=>{__a=a})}),answer=()=>pg.evaluate(()=>__a);
 await ask();await W();let b=await box();ok('three plain answers',b.open&&b.title==='Save “Prague” first?'&&b.text==='It is only on this phone so far.'&&b.buttons==='Save,Don’t save,Cancel',b);await pg.screenshot({path:__dirname+'/out/ask-save.png'});
 await pg.click('#askSaveCancel');ok('Cancel: we stay',await answer()===false&&!(await box()).open);
 await ask();await W();await pg.keyboard.press('Escape');await W();ok('Escape is Cancel',await answer()===false);
 await ask();await W();ok('a second question does not open over the first',await pg.evaluate(()=>lwMayReplace())===false);await pg.click('#askSaveNo');ok('Do not save: the other walk may open, nothing is sent',await answer()===true&&await pg.evaluate(()=>__saves)===0);
 await pg.evaluate(()=>{__down=true});await ask();await W();await pg.click('#askSaveYes');b=await box();ok('while it saves the buttons wait',b.buttons.startsWith('Saving…')&&await pg.evaluate(()=>askSaveNo.disabled&&askSaveCancel.disabled),b);await pg.waitForFunction(()=>askSaveYes.textContent!=='Saving…');b=await box();
 ok('not saved: said, nothing is lost, one may try again',b.open&&b.said==='Could not save: no connection.'&&b.buttons==='Try again,Don’t save,Cancel'&&await answer()==='waiting',b);
 await pg.evaluate(()=>{__down=false});await pg.click('#askSaveYes');await pg.waitForFunction(()=>!askSave.open);ok('saved: the other walk may open',await answer()===true&&!(await box()).open);
 ok('a new question right after the last one stays open',await pg.evaluate(async()=>{const keep=stops;stops=__keep||keep;save();void lwMayReplace();askSaveCancel.click();void lwMayReplace();await new Promise(r=>setTimeout(r,200));const open=askSave.open;askSaveCancel.click();stops=keep;save();return open}));
 ok('nothing to lose: no question',await pg.evaluate(()=>lwMayReplace())===true);
 // it is asked where walks are opened
 await pg.evaluate(()=>{stops=__keep;save()});await pg.evaluate(()=>{void lwOpenWalk('x')});await W();ok('it is asked before another walk opens',(await box()).open);await pg.click('#askSaveCancel');ok('and the walk stays',await pg.evaluate(()=>stops.length)===3);
 await pg.evaluate(()=>{void lwNewRoute()});await W();ok('and before a new one',(await box()).open);await pg.click('#askSaveNo');await W();ok('Do not save: a new empty walk',await pg.evaluate(()=>stops.length)===0);
 ok('no page errors',!errs.length,errs);
},{stops:S});
 // Save on the walk, with the database rebuilt here
 const D=await require('./db.js')();global.dbHook=async(q,url)=>{if(q.method()==='OPTIONS'||url.includes('/auth/'))return;const u=new URL(url),t=u.pathname.split('/').pop(),b=JSON.parse(q.postData()||'{}');
  try{if(u.pathname.includes('/rpc/')){const k=Object.keys(b);return{body:(await D.q(`select ${t}(${k.map((x,i)=>x+'=>$'+(i+1)+(typeof b[x]==='object'&&b[x]?'::jsonb':'')).join()}) v`,k.map(x=>typeof b[x]==='object'&&b[x]?JSON.stringify(b[x]):b[x])))[0].v}}
   const id=(u.searchParams.get('route_id')||u.searchParams.get('id')||'').replace('eq.','');
   if(t==='route_stops'&&q.method()==='GET')return{body:await D.q('select * from route_stops where route_id=$1 order by position',[id])};
   if(t==='routes'&&q.method()==='GET')return{body:await D.q('select * from routes where deleted_at is null')};
   if(t==='family_members')return{body:await D.q('select * from family_members')};return{body:[]};
  }catch(e){return{status:400,body:{code:'P0001',message:e.message}}}};
 await run(F,async(pg,{errs})=>{const W=(ms=300)=>pg.waitForTimeout(ms),menu=()=>pg.evaluate(()=>[...document.querySelectorAll('#menuWalk button')].map(b=>b.firstChild.textContent).join()),rows=async()=>(await D.q('select r.title,s.name,s.visited,s.notes from routes r join route_stops s on s.route_id=r.id order by s.position'));
  await pg.evaluate(()=>{cloudRouteTitle.value='Prague';localStorage.setItem('lw-route-meta',JSON.stringify({title:'Prague',date:dayKey(),startTime:'00:05'}));render();lwShowScreen('route')});await W();
  await pg.click('#walkMore');await W();let m=await menu();ok('on the plan: add a place, change the plan',m==='Add a place,Change plan,Tickets'&&await pg.isVisible('#saveCloudButton'),m);await pg.keyboard.press('Escape');
  await pg.evaluate(()=>startWalk());await W(600);await pg.click('#walkMore');await W();m=await menu();
  ok('on the walk its own things, Save before Pause',m.startsWith('Whole day,Plans changed,Add a place')&&m.endsWith('Save the walk,Pause the walk'),m);
  ok('no name, copy or delete on the walk',await pg.evaluate(()=>!cloudRouteTitle.checkVisibility()&&!copyRouteButton.checkVisibility()&&!deleteOpenButton.checkVisibility()&&!saveCloudButton.checkVisibility()));
  ok('Save is big enough and says why',await pg.evaluate(()=>walkSave.getBoundingClientRect().height>=44&&walkSave.innerText.includes('Not saved yet')&&walkSave.classList.contains('unsaved')));await pg.screenshot({path:__dirname+'/out/walk-save.png'});
  await pg.click('#walkSave');await W(900);let d=await rows();ok('one tap saves, the walk goes on',d.length===3&&d[0].title==='Prague'&&await pg.evaluate(()=>walkOn()&&!walkSheet.open),d);
  m=await menu();ok('then it says Saved and waits',m.endsWith('Saved,Pause the walk')&&await pg.evaluate(()=>walkSave.disabled&&!walkMore.classList.contains('unsaved')),m);
  await pg.evaluate(()=>{stops[1].notes='New';save()});ok('a change on the walk can be saved again',(await menu()).endsWith('Save the walk,Pause the walk'),await menu());
  await pg.click('#walkMore');await W();await pg.click('#walkSave');await W(900);d=await rows();ok('it reaches the family without a question',d.length===3&&d[1].notes==='New',d);
  await pg.click('#walkMore');await W();await pg.click('#walkMore');await W();ok('the same button closes the panel',await pg.evaluate(()=>!walkSheet.open&&walkMore.getAttribute('aria-expanded')==='false'));
  await pg.click('#walkMore');await W();await pg.click('#addPlace');await W(600);ok('Add a place opens the form, the walk is still on',await pg.evaluate(()=>placeName.checkVisibility()&&walkOn()));
  // a message about the walk stands on the button and in its panel
  await pg.evaluate(()=>{showPlan(false);closeDrop();const real=urgentNotice;window.__real=real;urgentNotice=()=>({kind:'late',title:'You are about 40 min late',action:'Options',key:'You are about 40 min late'});updateNotice()});await W();
  ok('a message puts a number on the button',await pg.evaluate(()=>walkCount.checkVisibility()&&walkMore.getAttribute('aria-label').startsWith('You are about 40 min late. ')),await pg.getAttribute('#walkMore','aria-label'));
  await pg.click('#noticeClose');await W();ok('hidden below: no number, still in the panel',await pg.evaluate(()=>!walkCount.checkVisibility()&&notice.hidden&&!walkNews.hidden));
  await pg.click('#walkMore');await W();ok('the panel says it first, with what to do',await pg.evaluate(()=>walkNews.checkVisibility()&&walkNews.innerText.includes('Options')&&walkNews.getBoundingClientRect().bottom<=menuWalk.getBoundingClientRect().top));await pg.screenshot({path:__dirname+'/out/walk-news.png'});
  ok('every tile has its sign, words are not cut',await pg.evaluate(()=>[...menuWalk.children].every(b=>getComputedStyle(b,'::before').maskImage.includes('svg')&&b.scrollWidth<=b.clientWidth)));
  await pg.evaluate(()=>{urgentNotice=()=>null;updateNotice();closeDrop()});await W();ok('when it is over, nothing is left',await pg.evaluate(()=>walkNews.hidden&&walkCount.hidden),await pg.evaluate(()=>urgentNotice()));
  await pg.click('#menuToggle');await W();ok('the menu in the middle has the screens only',await pg.evaluate(()=>[...accountMenu.querySelectorAll('.lw-tab')].filter(b=>b.checkVisibility()).map(b=>b.querySelector('span').textContent).join()==='Plan your day,This walk,My walks,My ideas,My family'&&!accountMenu.querySelector('#menuWalk')));
  // the man is the walk, the burger is the app
  await pg.click('#walkMore');await W();ok('the man closes the menu of the app and opens his own',await pg.evaluate(()=>walkSheet.open&&!accountMenu.checkVisibility()));
  await pg.click('#menuToggle');await W();ok('and the burger the other way round',await pg.evaluate(()=>!walkSheet.open&&accountMenu.checkVisibility()));
  await pg.click('.lw-tab[data-screen=library]');await W();await pg.click('#walkMore');await W();ok('in the list of walks the man still opens the walk, by its name',await pg.evaluate(()=>walkSheet.open&&walkSheetName.textContent==='Prague'));
  await pg.click('#openPlan');await W(600);ok('and what is pressed there leads to the walk',await pg.evaluate(()=>screenNow()==='route'&&!sheet.hidden));await pg.evaluate(()=>closeSheet());
  ok('the man is in the middle, the burger on the right, nothing covers them',await pg.evaluate(()=>{const m=walkMore.getBoundingClientRect(),b=menuToggle.getBoundingClientRect(),at=r=>document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return Math.abs(m.left+m.width/2-innerWidth/2)<2&&m.width===54&&m.height===54&&b.width===b.height&&b.right>innerWidth-20&&b.width>=44&&!!at(m).closest('#walkMore')&&!!at(b).closest('#menuToggle')}));
  // what he does tells how the walk goes
  const mood=()=>pg.evaluate(()=>{dressMan();const m=document.querySelector('.menu-pin');return{is:['steps','waiting','paused','over','looking','back','front'].filter(c=>m.classList.contains(c)).join(),moves:[...new Set(m.getAnimations({subtree:true}).filter(a=>{const r=a.effect.target.getBoundingClientRect();return r.width+r.height>0}).map(a=>a.animationName))].filter(n=>/^(read-body|lean|hop-body|hello$|thigh)/.test(n)).sort().join()}});let o=await mood();
  ok('on the walk he walks',o.is==='steps'&&o.moves==='thigh',o);await pg.click('#walkMore');await W();o=await mood();ok('his menu is open: he turns to us and looks down',o.is==='steps,looking,front'&&o.moves==='read-body',o);
  await pg.click('#menuToggle');await W();o=await mood();ok('the menu of the app: the same',o.is==='steps,looking,front',o);await pg.click('#menuToggle');await W();o=await mood();ok('closed: he goes on',o.is==='steps'&&o.moves==='thigh',o);
  await pg.evaluate(()=>{Object.assign(stops[0],{visited:true,markedAt:new Date().toISOString()});save();render();endWalk()});await W(500);o=await mood();ok('on a pause he leans on a wall',o.is==='paused,front'&&o.moves==='lean'&&await pg.evaluate(()=>getComputedStyle(document.querySelector('.pin-wall')).display!=='none'),o);
  await pg.evaluate(()=>{startWalk();stops.forEach(s=>{s.visited=true;s.markedAt=new Date().toISOString()});save();render()});await W(500);o=await mood();ok('nothing is left: he goes back in jumps',o.is==='steps,over,back'&&o.moves==='hop-body',o);
  await pg.evaluate(()=>endWalk());await W(500);o=await mood();ok('and when it is over he stands, looks at us and waves',o.is==='over,front'&&o.moves==='hello',o);
  await pg.emulateMedia({reducedMotion:'reduce'});ok('no movement for those who asked for none',await pg.evaluate(()=>document.querySelector('.menu-pin').getAnimations({subtree:true}).length)===0);await pg.emulateMedia({reducedMotion:'no-preference'});
  await pg.evaluate(()=>{stops=[];save();render()});await W();await pg.click('#walkMore');await W();ok('without a walk there is one menu',await pg.evaluate(()=>accountMenu.checkVisibility()&&!walkSheet.open));
  ok('no page errors',!errs.length,errs);
 },{stops:S});
})().catch(e=>{console.error(e);process.exit(1)});
