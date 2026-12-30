// Tickets that are bought already: not counted again, seen before leaving and used for the order of the stops.
const F=process.argv[2]||require('path').join(__dirname,'..','index.html'),run=require('./run.js');
const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(c?'':' '+JSON.stringify(x)));if(!c)process.exitCode=1};
const P=(name,day,t,x={})=>({name,address:name.toLowerCase()+' street',lat:50.08+day/100,lon:14.42,visitMinutes:60,arrivalTime:t,day,openingHours:'',notes:'',fixed:false,kind:'museum',...x});
const S=[P('Castle',1,'10:00'),P('Town Hall',1,'14:00'),P('Tower',2,'09:30'),P('Synagogue',2,'12:00'),P('City Museum',3,'10:30')];
(async()=>{await run(F,async(pg,{errs})=>{const W=(ms=300)=>pg.waitForTimeout(ms),txt=(s='#ticketsCard')=>pg.evaluate(s=>document.querySelector(s).innerText.replace(/\s+/g,' '),s);
 const D=await pg.evaluate(()=>[0,1,2].map(n=>addDays(dayKey(),1+n)));
 await pg.evaluate(D=>{localStorage.setItem('lw-ticket-group',JSON.stringify({adult:2,child:[10]}));localStorage.setItem('lw-route-meta',JSON.stringify({title:'Prague',city:'Prague',date:D[0],startTime:'10:00'}));setDays(D.map((date,i)=>({n:i+1,date,startTime:'10:00'})));render();lwShowScreen('route')},D);await W();
 const place=(n,a,c,x={})=>({place:n,prices:[a,c],family:null,cheaper:[],note:'',buy:'',source:'',...x});
 const facts=(x={})=>({tickets:{currency:'CZK',places:[place(1,450,300),place(2,450,300,{cheaper:[{date:'',from:'09:00',to:'10:00',prices:[225,150],why:'Half price in the first hour'}]}),place(3,250,170),place(4,600,200),place(5,300,0)],passes:[{name:'City Pass',covers:[1,2,3,4],partly:[],transport:true,options:[{length:48,unit:'hours',prices:[1500,1500]}],buy:'',source:''}],transport:[{name:'24 hours',length:24,unit:'hours',prices:[120,60],source:''}],discounts:[],...x}});
 const take=d=>pg.evaluate(d=>{localStorage.setItem('lw-tickets-ask',JSON.stringify({at:Date.now(),keys:ticketStops().map(placeKey),people:ticketPeople(),ride:true,copied:true}));takeTickets(JSON.stringify(d))},d);
 const sums=()=>pg.evaluate(()=>{const r=ticketSums(ticketsOf());return{sum:Math.round(r.best.sum),buy:r.buy.map(b=>b.p.name+'|'+b.who.map(w=>w.type).join('+')),rows:r.best.rows.map(w=>(w.x.name||'ride')+':'+w.price+(w.owned.every(Boolean)?':have':'')),tips:r.tips.map(t=>t.text)}});
 const ready=()=>pg.evaluate(()=>{const c=readyChecks(readyPlan()).find(c=>c.name==='Tickets');return c?{state:c.state,text:c.text,act:c.action?.[0]}:null});
 // before leaving, nothing is known yet
 let c=await pg.evaluate(()=>{dayView=1;render();return readyPlan()?1:0});ok('there is a day to leave for',c===1);
 c=await ready();ok('before leaving: prices are not checked yet',c?.state==='wait'&&c.act==='Check',c);
 await take(facts());let r=await sums();ok('nothing is bought: the pass and the rest',r.buy.includes('City Pass|adult')&&r.sum===3840+300+300+170+200+180,r);
 c=await ready();ok('before leaving: what to buy for this day',c?.state==='look'&&c.text.startsWith('To buy: City Pass, 48 hours; ')&&c.text.includes('Castle for a child aged 10')&&!c.text.includes('Tower'),c);
 // bought, straight from the advice
 await pg.evaluate(()=>openTickets());await W();await pg.click('.buy-card:has-text("City Pass") .buy-words');await pg.click('.buy-card:has-text("City Pass") .buy-more button');await W();r=await sums();
 ok('a pass we have costs nothing more',!r.buy.some(b=>b.startsWith('City Pass'))&&r.sum===840+300+300+170+200+180,r);
 let t=await txt();ok('the screen says what we have',t.includes('You have City Pass, 48 hours for 2 adults, not used yet')&&t.includes('still to pay'),t);
 await pg.screenshot({path:__dirname+'/out/bought.png'});
 // ticks for the rest
 await pg.click('#ticketsHave');await W();await pg.click('label:has-text("a child aged 10")');await W();r=await sums();ok('the pass for everybody: only the museum and the last day are left',r.sum===600+300,r);
 await pg.click('.ticket-tick:has-text("City Museum") input');await W();r=await sums();ok('a ticket for one place',r.sum===300&&r.rows.includes('City Museum:0:have'),r);
 await pg.click('#ticketsDone');await W();ok('the ticks are left with Done',(await txt()).includes('City Museum')&&!await pg.evaluate(()=>ticketsHave));await pg.evaluate(()=>closeDrop());
 // day two counts nothing again, after the first day was walked
 const two=await pg.evaluate(()=>{const s0=JSON.stringify(stops),at=(h,d=0)=>new Date(clockMs('00:00')+h*HOUR-d*86400000);stops.filter(s=>s.day===1).forEach((s,i)=>{s.visited=true;s.actualArrivalAt=new Date(Date.now()-(20-i)*HOUR).toISOString()});const set=ticketsOf(),start=passStart(set.have[0]),r=ticketSums(set);const o={start:Math.round((Date.now()-start)/HOUR),need:r.best.rows.filter(w=>w.x.name==='Tower'||w.x.name==='Synagogue').map(w=>w.x.name+w.x.at+'|'+w.price),until:passEnd(set.have[0].o,start)};stops=JSON.parse(s0);save();return o});
 ok('the pass began with the first place it opened',two.start===20,two);
 // the hour it began, given by hand
 await pg.evaluate(D=>{const s=ticketsOf();s.have[0].from=Date.parse(D[0]+'T10:00:00');keepTickets(s)},D);
 c=await ready();ok('before leaving: everything for this day is there',c?.state==='ok'&&/^You have: City Pass, 48 hours until .+ 10:00\.$/.test(c.text),c);
 c=await pg.evaluate(()=>readyThings(readyPlan()).map(x=>x[1]));ok('the pass is among the things to take',c.includes('City Pass, 48 hours'),c);
 ok('on the third day the pass still runs till its hour and the paid museum is not bought again',await pg.evaluate(D=>{const t=ticketsOn(D[2]);return t.have.length===1&&t.paid[0]==='City Museum'&&!t.need.includes('City Museum')},D));
 // new prices keep what was bought
 await take(facts({passes:[{name:'City pass',covers:[1,2,3],partly:[],transport:true,options:[{length:48,unit:'hours',prices:[1600,1600]}]}]}));r=await pg.evaluate(()=>{const s=ticketsOf();return{have:s.have.map(h=>[h.p.name,h.p.covers.length,h.who.length,!!h.from]),paid:Object.keys(s.paid).length}});
 ok('after new prices what was bought is still bought',JSON.stringify(r)==='{"have":[["City pass",3,2,true]],"paid":1}',r);
 ok('ChatGPT hears of it in both questions',await pg.evaluate(()=>{const q=ticketsPrompt(ticketStops(),ticketPeople(),true),f=fitPrompt(stops,[{title:'a bakery'}]);return q.includes('We already have: City pass (48 hours)')&&f.includes('Tickets: We already have City pass, 48 hours, used since')&&f.includes('We already have tickets for: City Museum.')&&f.includes('Town Hall costs less from 09:00 until 10:00.')}));
 // the order of the stops: the half price hour, and a pass which ends
 const order=set=>pg.evaluate(([set,D])=>{dayView=1;const s=ticketsOf();s.have=[];s.paid={};Object.assign(s,set.pass?{have:[{p:{...s.passes[0],covers:ticketStops().map(placeKey)},o:s.passes[0].options[0],from:Date.parse(D[0]+'T00:00:00')-(48-10)*HOUR,who:['adult','child 10']}]}:{});s.passes=[];if(set.pass)Object.values(s.places).forEach(p=>p.cheaper=[]);localStorage.setItem('lw-tickets',JSON.stringify([s]));setMeta({startTime:'09:00'});dayPlan[0].startTime='09:00';stops.filter(s=>s.day===1).forEach((s,i)=>s.arrivalTime=i?'10:15':'09:00');const active=activeStopsNow();if(set.pass)s.places[placeKey(active[0])].prices=[10,10];if(set.pass)localStorage.setItem('lw-tickets',JSON.stringify([s]));const task=orderTask(null,true),n=orderNodes(task).length,way=Array.from({length:n},(_,i)=>Array.from({length:n},(_,j)=>i===j?0:15)),x=solveOrder(task,way);return{was:active.map(s=>s.name),now:x.best.order.map(i=>active[i].name),less:Math.round(x.current.money-x.best.money),title:orderGain(active,x)?.title}},[set,D]);
 let o=await order({});ok('the place with the cheaper first hour comes first',o.now[0]==='Town Hall'&&o.less===600&&/tickets cost about CZK 600 less/.test(o.title),o);
 await take(facts());o=await order({pass:true});ok('a pass which ends in the morning is used for the dear place',o.now[0]==='Town Hall'&&o.less>1000,o);
 // the start of the day: an hour earlier is worth it for half the price
 await take(facts({passes:[]}));o=await pg.evaluate(async()=>{const rough=footTimes;footTimes=async n=>Array.from({length:n.length},(_,i)=>Array.from({length:n.length},(_,j)=>i===j?0:15));const s=ticketsOf();s.have=[];s.paid={};localStorage.setItem('lw-tickets',JSON.stringify([s]));dayPlan[0].startTime='10:00';setMeta({startTime:'10:00'});stops.filter(s=>s.day===1).forEach((s,i)=>s.arrivalTime=i?'14:00':'10:00');const g=await startGain(activeStopsNow());
  // the first stop is written an hour later than the day starts: no saving is promised for an hour nobody sees
  dayPlan[0].startTime='09:00';setMeta({startTime:'09:00'});const task=orderTask(),x=solveOrder(task,await footTimes(orderNodes(task)));footTimes=rough;return g&&{start:g.start,why:g.why,first:g.order[0].name,shown:startOfDay(),late:Math.round(x.current.money-x.best.money)}});
 ok('an earlier start is offered for the cheaper hour',/^09:[03]0$/.test(o?.start)&&o.first==='Town Hall'&&/Tickets cost about CZK 600 less/.test(o.why),o);
 ok('no saving is promised for an hour that is not on the screen',o?.shown==='10:00'&&o.late===0,o);
 await pg.evaluate(()=>{localStorage.removeItem('lw-tickets')});ok('without prices the order knows nothing of money',await pg.evaluate(()=>{const a=activeStopsNow();return ticketClock(a,dayKey())===null&&ticketFacts()===''}));
 ok('no page errors',!errs.length,errs);
},{stops:S})})().catch(e=>{console.error(e);process.exit(1)});
