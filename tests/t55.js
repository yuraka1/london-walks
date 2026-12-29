// "Start the walk" looks at the order once more, from where the person is and what time it is. It offers, it never moves anything.
const {join}=require('path'),run=require('./run.js');const F=process.argv[2]||join(__dirname,'..','index.html');
const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(c?'':' '+JSON.stringify(x)));if(!c)process.exitCode=1};
global.valhalla=(url,b)=>{const L=b.locations||[];if(url.includes('matrix')||url.includes('sources_to')){const g=(a,b)=>Math.hypot((a.lat-b.lat)*111.2,(a.lon-b.lon)*71)*1.2;return{sources_to_targets:b.sources.map(a=>b.targets.map(c=>({distance:g(a,c),time:g(a,c)/4.8*3600})))}}if(!url.includes('/route'))return{};const d=(a,b)=>Math.hypot((a.lat-b.lat)*111.2,(a.lon-b.lon)*71)*1.2;const legs=L.slice(1).map((p,i)=>({summary:{length:d(L[i],p),time:d(L[i],p)/4.8*3600},shape:'_p~iF~ps|U_ulLnnqC'}));return{trip:{legs,summary:{length:legs.reduce((n,l)=>n+l.summary.length,0),time:legs.reduce((n,l)=>n+l.summary.time,0)}}}};
const P=(name,lat,lon,more={})=>({name,address:name,lat,lon,visitMinutes:30,arrivalTime:'',openingHours:'',notes:'',fixed:false,...more});
// In a line from east to west; people come out of the metro at its west end.
const S=[P('Old Town Square',50.0875,14.4213),P('Old Town Hall',50.087,14.4180),P('Klementinum',50.0866,14.4150),P('Charles Bridge',50.0865,14.4114),P('Kampa',50.0855,14.4078)],WEST={latitude:50.0855,longitude:14.4060},EAST={latitude:50.0876,longitude:14.4222};
(async()=>{await run(F,async(pg,{errs,cx})=>{const W=(ms=350)=>pg.waitForTimeout(ms),origin='https://yuraka1.github.io';
 await cx.grantPermissions(['geolocation'],{origin});await pg.clock.install({time:new Date('2026-12-28T11:00:00')});
 const names=()=>pg.evaluate(()=>stops.map(s=>s.name).join()),line=()=>pg.evaluate(()=>notice.hidden||notice.dataset.kind==='meal'?'':noticeText.textContent+' | '+noticeAction.textContent),go=async(list,at,{meta={},time='11:00'}={})=>{
  await pg.clock.setSystemTime(new Date('2026-12-28T'+time+':00'));if(at)await cx.setGeolocation({accuracy:15,...at});
  await pg.evaluate(([list,meta])=>{stopPassedWatch();endStartAsk();lateDone=null;herePoint=null;nearSince=null;['lw-order-kept','lw-notice-off'].forEach(k=>localStorage.removeItem(k));localStorage.setItem('lw-finish-mode','last');finishMode='last';localStorage.setItem('lw-route-meta',JSON.stringify({title:'Prague',city:'Prague',date:'2026-12-28',startTime:'11:00',...meta}));stops=list;save();showPlan(false);},[list,meta]);await W();
  await pg.evaluate(()=>startWalk());await W(1500)};
 const was=S.map(s=>s.name).join(),back=[...S].reverse().map(s=>s.name).join();
 await go(S,WEST);let l=await line();ok('from the other end: one line says that another order is shorter',/^Another order saves about \d+ min \| Show$/.test(l),l);ok('the walk has started and nothing has moved',await names()===was&&await pg.evaluate(()=>onWalkScreen()));
 await pg.click('#noticeMain');await W();const t=await pg.evaluate(()=>orderCard.innerText);ok('the sheet shows the order, counted from here',t.includes('Counted from where you are now.')&&t.indexOf('Kampa')<t.indexOf('Old Town Square')&&t.includes('Use this order')&&t.includes('Keep my order')&&!t.includes('Start at'),t);
 await pg.screenshot({path:__dirname+'/out/start-order.png'});await pg.click('#orderCard >> text=Use this order');await W();ok('one tap uses it, the sheet closes',await names()===back&&await pg.evaluate(()=>sheet.hidden),await names());l=await line();ok('and it can be undone',/new order \| Undo$/.test(l),l);await pg.click('#noticeMain');await W();ok('the old order is back, the walk goes on',await names()===was&&await pg.evaluate(()=>walkOn()));
 await go(S,WEST);await pg.click('#noticeMain');await W();await pg.click('#orderCard >> text=Keep my order');await W();ok('“Keep my order”: the line goes and stays away',await line()===''&&await names()===was&&await pg.evaluate(()=>sheet.hidden),await line());
 await go(S,EAST);ok('at the right end nothing is said',await line()==='',await line());
 await go(S,{latitude:50.2,longitude:14.4});ok('far away from the walk nothing is said',await line()==='',await line());
 await go(S,WEST,{meta:{date:''}});l=await line();ok('a walk without a date is counted too',l.startsWith('Another order saves'),l);
 await go(S,WEST);await pg.evaluate(()=>{Object.assign(stops[0],{visited:true,markedAt:new Date().toISOString(),actualArrivalAt:new Date().toISOString(),actualDepartureAt:new Date().toISOString()});save()});await W();ok('after the first stop the advice is gone',!(await line()).includes('Another order')&&await pg.evaluate(()=>!orderCard.firstChild),await line());
 // two people away from the hotel: a parked car is still left first
 await go([P('Parking: Letna',50.0885,14.4225),...S.slice(1)],WEST);ok('the car park stays first',await pg.evaluate(()=>orderTask().first?.name)==='Parking: Letna');
 // no location: only the clock is known
 await cx.clearPermissions();await go(S,null);await pg.clock.fastForward(16000);await W(1200);ok('no location: no guess about the way',await line()==='',await line());
 await go(S.map(s=>s.name==='Kampa'?{...s,openingHours:'Mon-Sun 10:00-15:30'}:s),null,{time:'14:00'});await pg.clock.fastForward(16000);await W(1200);l=await line();ok('started late: a place that would be closed is noticed by the clock alone',l==='In another order more places are open | Show',l);
 await pg.click('#noticeMain');await W();ok('and it says so',await pg.evaluate(()=>orderCard.innerText.includes('Counted from the time now.')));
 // the card of a place that closes before we come
 await cx.grantPermissions(['geolocation'],{origin});
 await go(S.map((s,i)=>i?s:{...s,name:'Klementinum Baroque Library and Astronomical Tower',openingHours:'Mon-Sun 08:00-10:30',notes:'Idea from Ann: old books. '+'The library is seen with a guide only. '.repeat(9)}),WEST);
 const c=await pg.evaluate(()=>{const c=document.querySelector('#visitProgress>.kid-next'),w=e=>Math.round(e.getBoundingClientRect().width);return{cols:getComputedStyle(c).gridTemplateColumns.split(' ').length,shut:c.querySelector('.walk-shut').textContent,wide:w(c.querySelector('strong'))>w(c)*.8,note:c.querySelector('.card-note').textContent,buttons:document.getElementById('weAreHere').getBoundingClientRect().bottom<innerHeight}});
 ok('a closed next stop: the card keeps its width, the text is short, the buttons are in sight',c.cols===1&&c.wide&&c.shut.startsWith('Closed by then')&&c.note.startsWith('The library')&&c.note.length<180&&c.buttons,c);
 ok('no errors',!errs.length,errs);
},{stops:S})})();
