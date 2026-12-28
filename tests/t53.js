// A new walk: four questions on an empty Route, the same form on Create, and what ChatGPT is asked.
const {join}=require('path'),run=require('./run.js');const F=process.argv[2]||join(__dirname,'..','index.html');
const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(c?'':' '+JSON.stringify(x)));if(!c)process.exitCode=1};
const S=[['Old Town Square',50.0875,14.4213],['Charles Bridge',50.0865,14.4114]].map(([name,lat,lon])=>({name,address:name,lat,lon,visitMinutes:30,arrivalTime:'',notes:''}));
(async()=>{await run(F,async(pg,{errs,cx})=>{const W=(ms=350)=>pg.waitForTimeout(ms),clock=t=>pg.clock.setFixedTime(new Date('2026-12-28T'+t));
 await cx.grantPermissions(['clipboard-read','clipboard-write','geolocation'],{origin:'https://yuraka1.github.io'});await cx.setGeolocation({latitude:50.08751,longitude:14.42131});
 await clock('11:10:00');await pg.evaluate(()=>{window.lwLoadTrips=async()=>{}});await pg.evaluate(()=>askButton.addEventListener('click',e=>e.preventDefault()));
 const st=()=>pg.evaluate(()=>({form:newWalk.closest('.lw-screen').id,seen:newWalk.checkVisibility(),map:document.getElementById('map').checkVisibility(),stops:document.querySelector('#screen-route #stops').checkVisibility(),when:askWhen.querySelector('[aria-pressed=true]').textContent,long:askLong.querySelector('[aria-pressed=true]').textContent,start:askStart.value,sum:askSum.textContent,said:plannerStatus.textContent,wide:document.documentElement.scrollWidth>innerWidth,small:[...document.querySelectorAll('#startHost button,#startHost a,#startHost input,#startHost select')].filter(x=>x.checkVisibility()&&x.getBoundingClientRect().height<44).map(x=>x.id||x.textContent)}));
 const ask=async()=>{await pg.click('#askButton');await W();return pg.evaluate(()=>navigator.clipboard.readText())},pick=(box,text)=>pg.click('#'+box+' button:has-text("'+text+'")');
 let s=await st();ok('with a walk open Route is the plan, the form is on Create',s.form==='screen-create'&&!s.seen&&s.map,s);
 await pg.evaluate(()=>{stops=[];save()});await W();s=await st();ok('no walk: the questions instead of an empty map',s.form==='screen-route'&&s.seen&&!s.map&&!s.stops&&!s.wide,s);ok('today, four hours, from the next half hour',s.when==='Today'&&s.long==='4 hours'&&s.start==='11:30',s);ok('everything is big enough for a finger',!s.small.length,s.small);
 await pg.click('#askButton');await W();s=await st();ok('no place: it is asked for',s.said==='First write where.'&&await pg.evaluate(()=>document.activeElement.id)==='askPlace',s);
 await pg.fill('#askPlace','Prague, Old Town');await pick('askLong','2 hours');s=await st();ok('the times are said',s.sum==='Today, 11:30 to about 13:30.',s);
 await pg.fill('#tripRequest','history');let q=await ask();ok('the question has it all',q.startsWith('Plan a walking route for me: Prague, Old Town. On Monday, 28 December 2026 (2026-12-28), start at 11:30, finish at about 13:30, 2 hours in all with walking and visits, not longer. We like: history')&&q.includes('Plan exactly 1 day'),q.slice(0,260));
 await pick('askWhen','Tomorrow');await pick('askLong','Whole day');s=await st();ok('tomorrow, the whole day',s.sum==='Tomorrow, 10:00 to about 18:00.',s);
 await pg.fill('#askStart','12:30');await pg.evaluate(()=>askStart.blur());s=await st();ok('another start',s.sum==='Tomorrow, 12:30 to about 18:00.',s);
 await pick('askWhen','Another day');ok('a day can be picked',await pg.evaluate(()=>askDate.checkVisibility()&&askDate.min==='2026-12-28'));await pg.fill('#askDate','2027-01-02');await pg.evaluate(()=>askDate.blur());await pick('askLong','A few days');await pg.selectOption('#tripDays','3');s=await st();ok('a few days',s.sum==='Saturday 2 January to Monday 4 January, 10:00 to about 18:00 each day.'&&s.when==='Sat 2 Jan'.replace(' ',', ')||/Sat,? 2 Jan/.test(s.when)&&s.sum.includes('each day'),s);
 q=await ask();ok('their number and first day are asked for',q.includes('3 days from Saturday, 2 January 2027 (2027-01-02), each day from 10:00 to about 18:00')&&q.includes('Plan exactly 3 days'),q.slice(0,260));
 await pg.click('#askNear');await W();q=await ask();ok('near me: about where we are',q.includes('Start near 50.088, 14.421')&&await pg.inputValue('#askPlace')==='Near me',q.slice(0,160));await pg.fill('#askPlace','Brno');q=await ask();ok('a written place wins',q.includes('for me: Brno.')&&!q.includes('50.088'),q.slice(0,160));
 // the same form on Create
 await pg.evaluate(()=>lwShowScreen('create'));await W();s=await st();ok('on Create the same form with the same answers',s.form==='screen-create'&&s.seen&&await pg.inputValue('#askPlace')==='Brno'&&await pg.inputValue('#tripRequest')==='history',s);await pg.evaluate(()=>lwShowScreen('route'));await W();
 // in the evening
 await clock('21:54:00');await pg.evaluate(()=>{localStorage.removeItem('lw-new-walk');showAsk()});s=await st();ok('in the evening it offers tomorrow',s.when==='Tomorrow'&&s.start==='10:00',s);
 await pg.reload();await W(2000);await pg.evaluate(()=>{window.lwLoadTrips=async()=>{}});s=await st();ok('after a restart the questions are still there',s.seen&&s.form==='screen-route',s);
 // the other ways
 await pg.click('#startOther button:has-text("saved walk")');await W();ok('a saved walk is in the Library',await pg.evaluate(()=>document.getElementById('screen-library').classList.contains('active')));await pg.evaluate(()=>lwShowScreen('route'));await W();
 await pg.click('#startOther button:has-text("myself")');await W();s=await st();ok('by hand: the map, the list and the field for a place',s.map&&s.stops&&!s.seen&&await pg.evaluate(()=>placeName.checkVisibility()),s);
 await pg.evaluate(S=>{stops=S;save()},S);await W();await pg.evaluate(()=>{stops=[];save()});await W();s=await st();ok('the next empty Route asks again',s.seen,s);
 await pg.click('#startOther button:has-text("Record")');await W();ok('recording is open',await pg.evaluate(()=>walkRecorder.open&&walkRecorder.checkVisibility()));
 // an answer opens the walk
 await pg.evaluate(()=>{startOwn=false;render()});await W();const plan={title:'Prague',city:'Prague',date:'2026-12-29',startTime:'10:00',stops:S.map(x=>({...x,day:1,arrivalTime:'10:00'}))};await pg.evaluate(t=>navigator.clipboard.writeText(t),JSON.stringify(plan));await pg.click('#pasteButton');await W(1500);s=await st();ok('the answer opens the walk on Route',s.map&&s.stops&&!s.seen&&await pg.evaluate(()=>stops.length)===2,s);
 ok('no errors',!errs.length,errs);
},{stops:S})})();
