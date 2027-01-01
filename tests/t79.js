// Every crew finishes where it wants: its own finish stays through a new common plan, the others see only what it tells them, and a day that ends at a station has a train.
const F=process.argv[2]||require('path').join(__dirname,'..','index.html'),run=require('./run.js');
const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(c?'':' '+JSON.stringify(x)));if(!c)process.exitCode=1};
(async()=>{await run(F,async(pg,{errs})=>{pg.setDefaultTimeout(4000);const W=(ms=400)=>pg.waitForTimeout(ms),sent=[],db={rev:1,ends:[{trip:'t1',crew:'b',day:1,kind:'car',place:''},{trip:'t1',crew:'b',day:2,kind:'hotel',place:''}],noEnds:false,put:null};
 const stop=(id,day,name,lon,time)=>({id,day,name,address:name+' street',lat:50.087,lon,time,minutes:60,notes:'',fixed:false,own:false,without:[],wishes:[]});let plan=[stop('s1',1,'Old Bridge',14.411,'10:00'),stop('s2',1,'Clock Tower',14.420,'12:00'),stop('s3',2,'Castle Hill',14.400,'11:00')];
 const today=new Date().toLocaleDateString('sv-SE'),next=new Date(Date.now()+86400000).toLocaleDateString('sv-SE');
 await pg.route(/photon\.komoot\.io\/reverse/,r=>r.fulfill({headers:{'access-control-allow-origin':'*'},contentType:'application/json',body:JSON.stringify({features:[{properties:{countrycode:'CZ'}}]})}));
 await pg.route(/rpc\/(my_trips|my_trip_wishes|my_trip_plans|my_trip_away|my_crew_people|my_trip_ends|say_trip_end|save_trip_plan|put_trip_plan|set_trip_plan)/,r=>{const q=r.request(),h={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'};if(q.method()==='OPTIONS')return r.fulfill({status:204,headers:h});const name=new URL(q.url()).pathname.split('/').pop(),b=JSON.parse(q.postData()||'{}');let body=[];
  if(name==='my_trips')body=[{id:'t1',title:'Prague',from:today,to:next,mine:'in',status:'open',needs_ok:false,run:true,crews:[{id:'a',name:'Us',status:'in',organiser:true,mine:true,speak:true},{id:'b',name:'Ann',status:'in',mine:false},{id:'c',name:'Ben',status:'in',mine:false}]}];
  if(name==='my_trip_plans')body=[{trip:'t1',rev:db.rev,stops:plan,...(db.left?{left_out:true}:{})}];
  if(name==='my_trip_ends'){if(db.noEnds)return r.fulfill({status:404,headers:h,contentType:'application/json',body:'{"code":"PGRST202","message":"no function"}'});body=db.ends}
  if(name==='say_trip_end'){sent.push(b);db.ends=db.ends.filter(e=>!(e.crew==='a'&&e.day===b.p_day));if(b.p_kind)db.ends.push({trip:'t1',crew:'a',day:b.p_day,kind:b.p_kind,place:b.p_place});body=true}
  if(/^(save|put|set)_trip_plan$/.test(name)){db.put=b;body=++db.rev}
  return r.fulfill({headers:h,contentType:'application/json',body:JSON.stringify(body)})});
 const home=async()=>{await pg.evaluate(()=>lwShowScreen('library'));await W(200);if(!await pg.$('.trip-card.open'))await pg.click('.trip-head');await W(200)},part=()=>pg.evaluate(()=>document.querySelector('.trip-ends')?.innerText.replace(/\s+/g,' ')||''),bar=()=>pg.evaluate(()=>tripBar.hidden?'':tripBar.innerText.replace(/\s+/g,' ')),row=()=>pg.evaluate(()=>document.querySelector('#stops .train-card')?.innerText.replace(/\s+/g,' ')||'');
 {const d=new Date();d.setHours(9,30,0,0);await pg.clock.setFixedTime(d)}await pg.evaluate(d=>localStorage.setItem('lw-ready-left',d),today);
 await pg.reload();await W(2500);await home();let t=await part();
 ok('nothing is said when every crew sees everything',!await pg.$('.plan-left'));db.left=true;await pg.evaluate(()=>window.lwLoadTrips?.());await pg.reload();await W(2500);await home();ok('the organiser is told that not every crew sees every place, and not which',await pg.innerText('.plan-left')==='One or more places are only for people who have access to them, so not every crew sees them.');db.left=false;await pg.reload();await W(2500);await home();t=await part();
 ok('the trip shows who goes where after the last stop',t.includes('Ann goes to the car')&&t.includes('We have not chosen yet')&&!t.includes('Ben'),t);
 await pg.click('.trip-end-choose');await W(900);ok('choosing opens our route with the question of the finish',await pg.evaluate(()=>!howCard.hidden&&howCard.textContent.includes('finish')&&dayView===1),await pg.evaluate(()=>howCard.textContent));
 await pg.evaluate(()=>{openHow(null);const f=finishChange({name:'Station: Main Station',address:'Main Station',lat:50.083,lon:14.435});changeWithUndo(f.change,f.title,'')});await W(700);
 ok('own finish is not a change of the common plan',await bar()==='',await bar());
 t=await row();ok('the train line stands at the station',t.startsWith('Train from Main Station')&&t.includes('Buy ↗'),t);
 ok('Buy goes to the railway of that country',await pg.evaluate(()=>document.querySelector('.train-card .buy-go').href)==='https://www.cd.cz/en/eshop/');
 await pg.click('.train-card .buy-words');await pg.fill('#train-to','Brno');await pg.fill('#train-at','18:40');await pg.locator('.train-card').screenshot({path:__dirname+'/out/train-form.png'});await pg.click('.train-form button[type=submit]');await W();t=await row();
 ok('when to leave for the train',/^Train at 18:40 to Brno Leave Clock Tower by 1[78]:\d\d\./.test(t),t);
 await pg.click('.train-card .buy-words');await pg.fill('#train-at','13:05');await pg.click('.train-form button[type=submit]');await W();t=await row();ok('a train that is too early is said',/You may be about \d+ min late with this plan/.test(t),t);
 await pg.click('.train-card .buy-words');await pg.fill('#train-at','18:40');await pg.click('.train-form button:has-text("We have the tickets")');await W();t=await row();ok('bought: no Buy any more',t.includes('Bought')&&!t.includes('Buy ↗'),t);
 await home();t=await part();ok('only we see our finish at first',t.includes('We go to the train, Main Station')&&t.includes('Until you tell them, only you see it.')&&!sent.length,t);
 await pg.click('.trip-ends button:has-text("Tell the others")');await W(700);ok('told: the station and nothing else',JSON.stringify(sent[0])==='{"p_trip":"t1","p_day":1,"p_kind":"train","p_place":"Main Station"}',sent);t=await part();ok('and we see what they see',t.includes('The others see: “to the train, Main Station”.')&&t.includes('Stop showing it'),t);
 await pg.locator('.trip-ends').screenshot({path:__dirname+'/out/trip-ends.png'});
 // our own car on day 2, and then a new common plan
 await pg.evaluate(()=>{lwShowScreen('route');showDay(2);const car={...newBase('car',{name:'Garage West',address:'g',lat:50.09,lon:14.39}),day:2};changeWithUndo(()=>{stops.splice(stops.findIndex(s=>s.day===2),0,car)},'x','')});await W(500);
 ok('own car: nothing to save for all crews',!(await bar()).includes('Save for all'),await bar());
 plan=[...plan.slice(0,2),stop('s4',1,'River Island',14.425,'14:00'),plan[2]];db.rev++;await home();await pg.evaluate(()=>window.lwLoadTrips?.());await pg.reload();await W(2500);await pg.evaluate(()=>lwShowScreen('route'));await W();
 ok('a new common plan is offered',(await bar()).includes('has changed'),await bar());await pg.click('#tripBar button:has-text("Open the new plan")');await W(1200);
 let s=await pg.evaluate(()=>({n:stops.map(s=>s.day+s.name),m:savedMeta(),bar:tripBar.hidden,start:dayPlan.find(d=>d.n===2).startTime}));
 ok('the new stop is there and our finish, train and car stayed',s.n.join()==='1Old Bridge,1Clock Tower,1River Island,2Parking: Garage West,2Castle Hill'&&s.m.endAt[1].name==='Station: Main Station'&&s.m.train[1].at==='18:40'&&s.m.trip.had.length===4&&s.bar,s);
 ok('we leave our car early enough for the first stop',s.start<'11:00'&&s.start>='10:00',s.start);
 await pg.evaluate(()=>{const s=stops.find(s=>s.name==='River Island');s.notes='new';save()});await W();ok('the organiser can save the plan',(await bar()).includes('Save for all crews'));await pg.click('#tripBar button:has-text("Save for all crews")');await W(900);
 ok('our car and station do not go into the common plan',db.put&&!/Garage|Main Station|Brno/.test(JSON.stringify(db.put))&&/River Island/.test(JSON.stringify(db.put)),db.put);
 ok('and the car is still ours',await pg.evaluate(()=>stops.some(s=>s.name==='Parking: Garage West'&&!s.tripStop)));
 // another walk in between
 await pg.evaluate(()=>{localStorage.setItem('lw-route-meta','{}');setDays([]);stops=[];save()});await home();await pg.click('button:has-text("Open as my route")');await W(1200);ok('after another walk the finish is still there',await pg.evaluate(()=>savedMeta().endAt?.[1]?.name==='Station: Main Station'&&stops.some(s=>s.name==='Parking: Garage West')),await pg.evaluate(()=>savedMeta()));
 // on the walk
 await pg.evaluate(()=>{showDay(1);stops.filter(s=>s.day===1&&s.name!=='River Island').forEach(s=>{s.visited=true;s.markedAt=new Date().toISOString()});save();startWalk()});await W(700);await pg.evaluate(()=>{weAreHere(stops.find(isAhead))});await W(500);t=await pg.evaluate(()=>document.querySelector('.part-ways')?.innerText||'');
 ok('at the last stop: our train and where the others go',/Train at 18:40 to Brno\. Leave by 1[78]:\d\d\./.test(t)&&t.includes('Ann goes to the car'),t);await pg.screenshot({path:__dirname+'/out/part-ways.png'});
 // taking it back, and a server without the function
 await home();await pg.click('.trip-ends button:has-text("Stop showing it")');await W(700);ok('it can be taken back',sent.at(-1).p_kind==='',sent.at(-1));
 db.noEnds=true;await pg.reload();await W(2500);await home();ok('a server without it: nothing is offered',await part()==='',await part());
 await pg.route(/photon\.komoot\.io\/reverse/,r=>r.abort());await pg.evaluate(()=>{localStorage.removeItem('lw-rail');lwShowScreen('route');savedMeta().ended;const m=savedMeta();delete m.started;localStorage.setItem('lw-route-meta',JSON.stringify(m));setOfDay('train',null);stops.forEach(s=>{s.visited=false});save()});await W();ok('an unknown country: a search instead of a shop',(await pg.evaluate(()=>[document.querySelector('.train-card .buy-go')?.textContent,document.querySelector('.train-card .buy-go')?.href.startsWith('https://www.google.com/search?q=official%20train%20tickets%20from%20Main%20Station')])).join()==='Find ↗,true',await row());
 ok('no page errors',!errs.length,errs)},{stops:[]})})().catch(e=>{console.error(e);process.exit(1)});
