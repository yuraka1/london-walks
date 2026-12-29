// Visits are marked by where the phone is; hours are kept, no path is.
const fs=require('fs'),src=fs.readFileSync(__dirname+'/run.js','utf8').replace("viewport:{","geolocation:{latitude:51.5138,longitude:-0.0900,accuracy:10},permissions:['geolocation'],viewport:{");
const m={exports:{}};new Function('require','module','__dirname',src)(require,m,__dirname);const run=m.exports;
const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(c?'':' '+JSON.stringify(x)));if(!c)process.exitCode=1};
const P=(name,lon,more={})=>({name,address:name.toLowerCase(),lat:51.5138,lon,visitMinutes:30,arrivalTime:'',openingHours:'',notes:'',fixed:false,...more});
const S=[P('Museum',-.1),P('Park',-.12),P('Square',-.14),P('Church',-.1408),P('Bridge',-.16)];
(async()=>{await run(require('path').join(__dirname,'..','index.html'),async(pg,{errs})=>{const W=(ms=150)=>pg.waitForTimeout(ms);
 let now=Date.parse('2026-12-29T10:00:00');const clock=async t=>{now=t;await pg.clock.setFixedTime(new Date(t))};
 // One known position after another, as the phone gives them.
 const go=async(min,lon,acc=10)=>{await clock(now+min*60000);await pg.evaluate(([lon,acc])=>{const p={lat:51.5138,lon,accuracy:acc};notePosition(p);if(walkBegun())watchForPassed(p)},[lon,acc]);await W(30)};
 const st=()=>pg.evaluate(()=>({s:stops.map(x=>x.name+(x.visited?'✓':x.skip==='unsure'?'?':x.skip?'-':'')).join(' '),in:stops.map(x=>x.actualArrivalAt?timeText(Date.parse(x.actualArrivalAt)):'').join(),out:stops.map(x=>x.actualDepartureAt?timeText(Date.parse(x.actualDepartureAt)):'').join(),said:notice.hidden?'':noticeText.textContent+' | '+noticeAction.textContent,card:passedCard.innerText.replace(/\s+/g,' '),next:stops.find(isAhead)?.name,stay:localStorage.getItem('lw-stay')}));
 const begin=async(list=S)=>{await clock(Date.parse('2026-12-29T10:00:00'));await pg.evaluate(l=>{window.startPassedWatch=async()=>{};stopPassedWatch();keepStay(null);awaySince=0;passed=null;passedCard.innerHTML='';lateDone=null;herePoint=null;nearSince=null;notHere=null;localStorage.setItem('lw-route-meta',JSON.stringify({title:'London',city:'London',date:'2026-12-29',startTime:'10:00'}));setOfDay('how','later');stops=l;save();openReady(false);startWalk();stopPassedWatch()},list);await W(250)};
 await begin();await go(0,-.09);await go(4,-.096);await go(1,-.1);await go(1,-.1);await go(1,-.105);await go(1,-.11);await go(1,-.115);let s=await st();ok('walking past is not a visit',s.s==='Museum Park Square Church Bridge'&&!s.said.includes('Visited'),s);
 await begin();await go(0,-.09);await go(4,-.096);await go(1,-.1);for(let i=0;i<8;i++)await go(5,-.1002);s=await st();ok('at the place nothing is marked yet',s.next==='Museum',s);
 await go(1,-.13,500);s=await st();ok('a very rough position says nothing',s.next==='Museum',s);
 await go(1,-.104);s=await st();ok('one point away is not enough',s.next==='Museum',s);await go(1,-.105);s=await st();
 ok('after leaving it is marked as visited, with Undo',s.s.startsWith('Museum✓ Park ')&&s.said==='Visited: Museum | Undo',s);ok('both hours are kept: came 10:05, left 10:45',s.in.startsWith('10:05,')&&s.out.startsWith('10:45,'),s);
 await pg.evaluate(()=>{showPlan(true)});await W();ok('the list says when',await pg.evaluate(()=>document.querySelector('.stop').innerText.includes('Here from about 10:05 to 10:45')),await pg.evaluate(()=>document.querySelector('.stop').innerText));await pg.evaluate(()=>showPlan(false));
 await pg.evaluate(()=>undoLate());await W();s=await st();ok('Undo takes the mark and the hours back',s.next==='Museum'&&s.in===',,,,'&&s.out===',,,,',s);await go(2,-.106);await go(2,-.107);s=await st();ok('and it is not marked again',s.next==='Museum',s);
 // the app was closed at the museum and opened far away
 await begin();await go(0,-.09);await go(4,-.096);await go(1,-.1);await go(6,-.1);await pg.evaluate(()=>{stay=null;herePoint=null;nearSince=null});await go(60,-.11);await go(1,-.111);s=await st();ok('closed inside, opened later: marked, the hour of leaving stays empty',s.s.startsWith('Museum✓')&&s.in.startsWith('10:05,')&&s.out===',,,,',s);
 ok('the list does not make it up',await pg.evaluate(()=>visitWords(stops[0]))==='Here from about 10:05');
 // opened when already there: the hour of coming is not known
 await begin();await go(5,-.1);await go(7,-.1);await go(1,-.104);await go(1,-.105);s=await st();ok('opened at the place: only the hour of leaving',s.s.startsWith('Museum✓')&&s.in===',,,,'&&s.out.startsWith('10:12'),s);
 // a tap on "We are here"
 await begin();await go(0,-.09);await go(4,-.096);await go(1,-.1);await pg.evaluate(()=>weAreHere(stops[0]));await go(1,-.1);await go(1,-.104);await go(1,-.105);s=await st();ok('“We are here” counts at once, also for a short visit',s.s.startsWith('Museum✓'),s);
 await begin();await go(0,-.09);await pg.evaluate(()=>weAreHere(stops[0]));await go(1,-.09);await go(2,-.09);s=await st();ok('a tap where the phone sees another place marks nothing by itself',s.next==='Museum',s);
 await begin();await go(0,-.09);await go(4,-.096);await go(1,-.1);await go(6,-.1);await pg.evaluate(()=>notHereYet(stops[0]));await go(1,-.104);await go(1,-.105);s=await st();ok('“Not here yet” is believed',s.next==='Museum',s);
 // Done by hand on the spot, and from the list
 await begin();await go(0,-.09);await go(4,-.096);await go(1,-.1);await go(9,-.1);await pg.evaluate(()=>toggleVisited(0));s=await st();ok('Done on the spot keeps the hours too',s.in.startsWith('10:05,')&&s.out.startsWith('10:14,'),s);
 await pg.evaluate(()=>toggleVisited(1));s=await st();ok('a mark from the list has no hours',s.in==='10:05,,,,'&&s.out==='10:14,,,,',s);await pg.evaluate(()=>toggleVisited(0));s=await st();ok('a mark taken off takes the hours with it',s.in===',,,,'&&s.out===',,,,',s);
 // two places next to each other
 await begin(S.map((x,i)=>i<2?{...x,visited:true,markedAt:new Date(Date.parse('2026-12-29T09:50:00')).toISOString()}:x));await go(0,-.13);await go(4,-.136);await go(1,-.14);for(let i=0;i<9;i++)await go(5,-.1403);await go(1,-.15);await go(1,-.151);s=await st();
 ok('places close together are asked about',s.s==='Museum✓ Park✓ Square? Church? Bridge'&&s.card.includes('These places are close together.')&&s.card.includes('Square')&&s.card.includes('Church')&&s.said.includes('Answer'),s);
 ok('what the time says is chosen',await pg.evaluate(()=>[...passedCard.querySelectorAll('[aria-pressed=true]')].map(b=>b.textContent).join())==='Visited,Visited');await pg.evaluate(()=>{passedCard.querySelectorAll('.passed-row')[1].querySelectorAll('button')[1].click();[...passedCard.querySelectorAll('button')].find(b=>b.textContent==='Save answers').click()});await W();s=await st();ok('the answers count',s.s==='Museum✓ Park✓ Square✓ Church- Bridge'&&s.in.split(',')[2]==='10:05',s);
 // not on a walk
 await begin();await pg.evaluate(()=>{endWalk()});await go(0,-.09);await go(4,-.096);await go(1,-.1);await go(9,-.1);await go(1,-.105);await go(1,-.106);s=await st();ok('no marks while the walk is off',!s.s.includes('✓')&&!s.stay,s);
 ok('nothing about the way is kept',await pg.evaluate(()=>!Object.keys(localStorage).some(k=>/track|path|points/.test(k))));ok('no page errors',!errs.length,errs);
},{stops:S})})().catch(e=>{console.error(e);process.exit(1)})
