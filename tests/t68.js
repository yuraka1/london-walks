// Tickets: what to buy is worked out in the app from plain facts.
const F=process.argv[2]||require('path').join(__dirname,'..','index.html'),run=require('./run.js');
const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(c?'':' '+JSON.stringify(x)));if(!c)process.exitCode=1};
const P=(name,day,t,x={})=>({name,address:name.toLowerCase()+' street',lat:50.08+day/100,lon:14.42,visitMinutes:60,arrivalTime:t,day,openingHours:'',notes:'',fixed:false,...x});
const S=[P('Castle',1,'10:00'),P('Town Hall',1,'14:00'),P('Lunch: Café',1,'13:00'),P('Tower',2,'09:30'),P('Synagogue',2,'12:00'),P('City Museum',3,'10:30')];
(async()=>{await run(F,async(pg,{errs})=>{const W=(ms=300)=>pg.waitForTimeout(ms),txt=()=>pg.evaluate(()=>{document.querySelectorAll('.buy-words[aria-expanded=false]').forEach(b=>b.click());return ticketsCard.innerText.replace(/\s+/g,' ')});
 const D=await pg.evaluate(()=>[0,1,2].map(n=>addDays(dayKey(),3+n)));
 await pg.evaluate(D=>{localStorage.setItem('lw-route-meta',JSON.stringify({title:'Prague',city:'Prague',date:D[0],startTime:'10:00'}));setDays(D.map((date,i)=>({n:i+1,date,startTime:'10:00'})));render();lwShowScreen('route')},D);await W();
 await pg.click('#walkMore');await W();await pg.click('#ticketsTile');await W();
 ok('it asks who is going',await pg.evaluate(()=>ticketsSheet.open&&ticketsCard.innerText.includes('Who is going?')&&ticketsCard.innerText.includes('5 places')),await txt());
 await pg.click('#ticketsSheet [aria-label="More: Children"]');await W(100);await pg.selectOption('#ticketsSheet [aria-label="Age of child 1"]','10');await W(100);
 ok('the group is kept on this phone',await pg.evaluate(()=>JSON.stringify(ticketPeople()))==='[{"type":"adult","count":2},{"type":"child 10","count":1}]');
 const q=await pg.evaluate(()=>ticketsPrompt(ticketStops(),ticketPeople(),true));
 ok('the question has the people, the places and the days, no meals',q.includes('1) an adult, 2) a child aged 10')&&q.includes('"name":"Castle"')&&!q.includes('Café')&&q.includes(D[0])&&q.includes(D[2]),q.slice(0,900));
 const ask=()=>pg.evaluate(()=>{localStorage.setItem('lw-tickets-ask',JSON.stringify({at:Date.now(),keys:ticketStops().map(placeKey),people:ticketPeople(),ride:true,copied:true}))});await ask();
 const place=(n,a,c,x={})=>({place:n,prices:[a,c],family:null,cheaper:[],note:'',buy:'https://example.org/'+n,source:'https://example.org/'+n,...x});
 const facts=(x={})=>({tickets:{currency:'CZK',places:[place(1,450,300,{family:950}),place(2,450,300,{cheaper:[{date:'',from:'09:00',to:'10:00',prices:[225,150],why:'Half price in the first hour'}]}),place(3,250,170),place(4,600,200),place(5,300,0)],
  passes:[{name:'City Pass',covers:[1,2,3,4],partly:[],transport:true,options:[{length:48,unit:'hours',prices:[1500,1500]},{length:72,unit:'hours',prices:[2500,1600]}],buy:'https://pass.example.org',source:''}],
  transport:[{name:'24 hours',length:24,unit:'hours',prices:[120,60],source:''},{name:'72 hours',length:72,unit:'hours',prices:[330,150],source:''}],discounts:[{text:'Voucher at the hotel',source:'javascript:alert(1)'}],...x}});
 const take=async d=>{await ask();await pg.evaluate(t=>takeTickets(t),typeof d==='string'?d:'```json\n'+JSON.stringify(d)+'\n```');await W(150);return pg.evaluate(()=>{const s=ticketsOf();if(!s)return null;const r=ticketSums(s);return{none:r.none.sum,best:r.best.sum,saved:r.saved,buy:r.buy.map(b=>[b.p.name,b.o.length,b.who.map(w=>w.type).join('+'),b.cost,hourText(b.from)].join('|')),others:r.others.map(o=>[o.p.name,o.o.length,Math.round(o.more)].join('|')),tips:r.tips.map(t=>t.text+Math.round(t.save)),prices:r.best.rows.map(x=>(x.x.name||'ride')+':'+x.price)}})};
 ok('the question itself is not an answer',(await pg.evaluate(t=>{takeTickets(t);return ticketsSaid},q)).startsWith('This is the question'));
 // Adults: singles 450+450+250+600+300 and 3 days of rides at 120 = 2410; the pass at 1500 covers all but the museum and the third day: 1500+300+120=1920.
 // The child: 300+300+170+200+0+3*60=1150, a 72 h ride ticket makes it 1120; the pass does not pay off.
 // Without passes the family ticket for the castle takes 250 off.
 let r=await take(facts());
 ok('the adults take the pass, the child does not',r&&r.buy.includes('City Pass|48|adult|3000|10:00')&&!r.buy.some(b=>b.startsWith('City Pass')&&b.includes('child')),r);
 ok('the sums are right',Math.round(r.best)===1920*2+1120&&Math.round(r.none)===2410*2+1150-250,r);
 ok('three days of rides are cheaper with one ticket for the child',r.buy.includes('72 hours|72|child 10|150|10:00'),r.buy);
 ok('the longer pass is shown as dearer',r.others.some(o=>o.startsWith('City Pass|72|')&&Number(o.split('|')[2])>0),r.others);
 let t=await txt();ok('said in plain words',t.includes('Take City Pass')&&t.includes('You save about CZK 760')&&t.includes('City Pass, 48 hours 2 adults: CZK 3,000')&&t.includes('In the pass for 2 adults')&&t.includes('City Museum')&&t.includes('Not worth it for you')&&t.includes('check them on the official site'),t);
 ok('a wrong link is not a link',await pg.evaluate(()=>!ticketsCard.querySelector('a[href^="javascript"]')&&ticketsCard.querySelectorAll('a[href^="https://"]').length>1));
 await pg.screenshot({path:__dirname+'/out/tickets.png'});
 // a dear pass: tickets one by one, the family ticket and the cheap hour
 r=await take(facts({passes:[{name:'City Pass',covers:[1,2,3,4],partly:[],transport:false,options:[{length:48,unit:'hours',prices:[5000,4000]}]}],transport:[]}));
 ok('a dear pass is not taken, the family ticket is',!r.buy.length&&r.prices.includes('Castle:950')&&r.best===950+1200+670+1400+600,r);
 ok('the cheaper hour is a tip with its saving',r.tips.some(t=>t.startsWith('Town Hall: 09:00–10:00. Half price')&&t.endsWith('600')),r.tips);
 t=await txt();ok('and it says why not',t.includes('A pass does not pay off here')&&/City Pass, 48 hours \+CZK/.test(t),t);
 await pg.evaluate(()=>{stops[1].arrivalTime='09:15';save();showTickets()});r=await pg.evaluate(()=>ticketSums(ticketsOf()).best.rows.find(x=>x.x.name==='Town Hall').price);ok('come in that hour and the price is the lower one',r===600,r);await pg.evaluate(()=>{stops[1].arrivalTime='14:00';save()});
 // a pass which ends just before a visit
 r=await take(facts({passes:[{name:'City Pass',covers:[1,2,3,4],partly:[],transport:false,options:[{length:24,unit:'hours',prices:[900,2000]}]}],transport:[]}));
 ok('the pass starts where it covers the most',r.buy[0]==='City Pass|24|adult|1800|14:00',r.buy);
 {const d=facts({passes:[{name:'City Pass',covers:[1,2,3,4],partly:[],transport:false,options:[{length:24,unit:'hours',prices:[900,2000]}]}],transport:[]});d.tickets.places[3].prices=[300,200];r=await take(d)}
 ok('a place just after the end of the pass is a tip',r.buy[0]?.startsWith('City Pass|24|adult|1800')&&r.tips.some(t=>t.startsWith('Synagogue: the pass ends at 10:00')),r);
 // calendar days, number of places, reduction in percent
 r=await take(facts({passes:[{name:'Two days',covers:[4,5],partly:[],options:[{length:2,unit:'days',prices:[500,500]}]}],transport:[]}));ok('calendar days',r.buy.some(b=>b.startsWith('Two days|2|adult|1000|12:00')),r);
 r=await take(facts({passes:[{name:'Pick two',covers:[1,2,3,4,5],partly:[],options:[{length:2,unit:'visits',prices:[800,900]}]}],transport:[]}));ok('a pass for two places takes the two dearest',r.buy.some(b=>b.startsWith('Pick two|2|adult|1600'))&&r.prices.includes('Tower:670'),r);
 r=await take(facts({passes:[{name:'Card',covers:[],partly:[{place:4,percent:50}],options:[{length:3,unit:'days',prices:[100,150]}]}],transport:[]}));ok('a reduction in percent',r.buy.some(b=>b.startsWith('Card|3|adult|200'))&&r.prices.includes('Synagogue:800'),r);
 // not known is not free
 const d=facts({passes:[],transport:[]});d.tickets.places[4].prices=[null,null];d.tickets.places.splice(2,1);r=await take(d);t=await txt();
 ok('a price that was not found is said, and is not in the sum',t.includes('Price not found')&&t.includes('Not in the sum, no price found: City Museum')&&t.includes('Not checked yet: Tower'),t);
 ok('nothing usable: it says so and keeps what was there',await pg.evaluate(()=>{const before=localStorage.getItem('lw-tickets');localStorage.setItem('lw-tickets-ask',JSON.stringify({at:Date.now(),keys:ticketStops().map(placeKey),people:ticketPeople(),ride:true,copied:true}));takeTickets('{"tickets":{"currency":"CZK","places":[{"place":1,"prices":["free",-5]}]}}');const said=ticketsSaid;localStorage.removeItem('lw-tickets-ask');return said.startsWith('There are no prices')&&before===localStorage.getItem('lw-tickets')}));
 const slow=await pg.evaluate(()=>{const keys=ticketStops().map(placeKey),set=ticketsOf();set.passes=Array.from({length:12},(_,i)=>({name:'P'+i,covers:keys.filter((_,k)=>(i>>k%4&1)||k===i%5),partly:[],transport:false,options:[1,2,3,4,5,6].map(l=>({length:l*20+i,unit:'hours',prices:[100+i*37+l*50,60+i*11+l*20]}))}));const t=performance.now();ticketSums(set);return performance.now()-t});ok('many passes are worked out quickly',slow<1500,slow);
 ok('no sideways scroll on a small phone',await(async()=>{await pg.setViewportSize({width:320,height:568});await W();return pg.evaluate(()=>{const b=ticketsSheet.querySelector('.drop-box');return b.scrollWidth<=b.clientWidth})})());
 ok('no page errors',!errs.length,errs);
},{stops:S})})().catch(e=>{console.error(e);process.exit(1)});
