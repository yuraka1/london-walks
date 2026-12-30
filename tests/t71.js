// Family tickets of different sizes, and prices in two currencies.
const F=process.argv[2]||require('path').join(__dirname,'..','index.html'),run=require('./run.js');
const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(c?'':' '+JSON.stringify(x)));if(!c)process.exitCode=1};
const S=['Castle','Museum','Tower','Garden'].map((name,i)=>({name,address:name.toLowerCase()+' street',lat:50.08,lon:14.42+i*.003,visitMinutes:60,arrivalTime:(10+i*2)+':00',openingHours:'',notes:'',fixed:false,kind:'museum'}));
(async()=>{await run(F,async(pg,{errs})=>{const W=(ms=300)=>pg.waitForTimeout(ms),card=()=>pg.evaluate(()=>ticketsCard.innerText.replace(/\s+/g,' '));const asked=[];
 await pg.route('https://api.frankfurter.dev/**',r=>{asked.push(r.request().url());return r.fulfill({headers:{'access-control-allow-origin':'*'},contentType:'application/json',body:JSON.stringify({amount:1,base:'CZK',date:'2026-12-29',rates:{GBP:.034,EUR:.04}})})});
 const group=g=>pg.evaluate(g=>localStorage.setItem('lw-ticket-group',JSON.stringify(g)),g);
 await pg.evaluate(()=>{localStorage.setItem('lw-currency','GBP');localStorage.setItem('lw-route-meta',JSON.stringify({title:'Prague',city:'Prague',date:addDays(dayKey(),2),startTime:'10:00'}));render();lwShowScreen('route')});
 await group({adult:3,child:[8,16],ride:true});
 // people in this order: adult x3, child 8, child 16
 const fam=(price,adults,children,childUpTo)=>({price,adults,children,childUpTo}),places=[
  {place:1,prices:[100,50,100],family:[fam(220,2,3,15)]},{place:2,prices:[150,80,80],family:[fam(300,2,2,17)]},
  {place:3,prices:[60,40,40],family:[fam(200,5,0,null)]},{place:4,prices:[50,30,30],family:[fam(90,1,3,17),fam(130,2,3,17)]}];
 const take=async(x={})=>{await pg.evaluate(d=>{localStorage.setItem('lw-tickets-ask',JSON.stringify({at:Date.now(),keys:ticketStops().map(placeKey),people:ticketPeople(),ride:true,copied:true}));takeTickets(JSON.stringify(d))},{tickets:{currency:'CZK',places,passes:[],transport:[],discounts:[],...x}});await W(200);return pg.evaluate(()=>{const s=ticketsOf();if(!s)return ticketsSaid;const r=ticketSums(s);return{sum:r.best.sum,rows:r.best.rows.map(w=>(w.x.name||'ride')+':'+w.price+':'+w.family.map(f=>f.adults+'+'+f.children).join('/')),buy:r.buy.map(b=>b.p.name+':'+b.cost+':'+b.family.length+':'+b.who.length),others:r.others.map(o=>o.p.name+':'+Math.round(o.more))}})};
 await pg.evaluate(()=>openTickets());let r=await take();
 ok('each place has its own size and age: the rest buy single ones',JSON.stringify(r.rows)==='["Castle:420:2+3","Museum:450:2+2","Tower:200:5+0","Garden:180:2+3"]',r);ok('and the sum',r.sum===1250,r.sum);
 let t=await card();ok('the size is said',t.includes('Family ticket for 2 adults and up to 3 children aged up to 15')&&t.includes('Group ticket for up to 5'),t);
 r=await take({passes:[{name:'City Pass',covers:[1,2,3,4],partly:[],transport:false,options:[{length:1,unit:'days',prices:[400,200,200],family:[fam(900,3,2,17)]}]}]});ok('a family pass for all of us',r.sum===900&&r.buy[0]==='City Pass:900:1:3',r);
 t=await card();ok('it is one line with its size',t.includes('Take City Pass')&&t.includes('For 3 adults, a child aged 8, a child aged 16. Family ticket for 3 adults and up to 2 children.'),t);
 r=await take({passes:[{name:'City Pass',covers:[1,2,3,4],partly:[],transport:false,options:[{length:1,unit:'days',prices:[400,200,200],family:[fam(1300,3,2,17)]}]}]});ok('a dear family pass is not taken, and it says by how much',r.sum===1250&&!r.buy.length&&r.others[0]==='City Pass:50',r);
 r=await take({transport:[{name:'24 hours',length:24,unit:'hours',prices:[120,60,120],family:[fam(300,5,0,null)],source:''}]});ok('one day ticket for the group on the tram',r.sum===1550,r);
 r=await take({places:[{...places[0],prices:[100,null,100]},...places.slice(1)]});ok('a price not found is covered by the family ticket',r.rows[0]==='Castle:420:2+3',r);
 await group({adult:2,child:[]});r=await take();ok('two adults without children do not get a family ticket',r===undefined||r.rows[0].startsWith('Castle:200:'),r);
 await group({adult:4,child:[5,6,7,8]});r=await pg.evaluate(()=>{const p=ticketPeople(),g=groupCost(p,p.map(x=>x.type==='adult'?100:50),[{price:220,adults:2,children:2,upTo:15}]);return[g.sum,g.family.length]});ok('two families together take two tickets',r[0]===440&&r[1]===2,r);
 r=await pg.evaluate(()=>{const p=ticketPeople();return groupCost(p,p.map(x=>x.type==='adult'?100:50),familyTickets({family:430})).sum});ok('an answer from before still counts',r===430,r);
 // the money
 await group({adult:3,child:[8,16],ride:true});await pg.evaluate(()=>{localStorage.removeItem('lw-rates');ratesAsked=''});await take({rate:{to:'USD',value:.05}});await pg.evaluate(()=>openTickets());await W(500);t=await card();
 ok('the money of the country first, ours beside it',t.includes('About CZK 1,250 in all ≈ £43')&&t.includes('CZK 420 ≈ £14 ')&&t.includes('Rate of 29 December, European Central Bank'),t);
 ok('only the code of the money went out',asked.length>0&&asked.every(u=>u==='https://api.frankfurter.dev/v1/latest?base=CZK'),asked);
 await pg.selectOption('#ownCurrency','USD');await W();t=await card();ok('another money: the rate from ChatGPT stands in',t.includes('≈ $63')||t.includes('≈ US$63'),t.slice(0,300));ok('and it says whose rate',t.includes(', ChatGPT.'));
 await pg.selectOption('#ownCurrency','UAH');await W();t=await card();ok('no rate: nothing is made up',!t.includes('≈')&&t.includes('No rate found yet'),t.slice(0,200));
 await pg.selectOption('#ownCurrency','CZK');await W();t=await card();ok('the same money is not shown twice',!t.includes('≈')&&t.includes('in the same money'));
 await pg.selectOption('#ownCurrency','GBP');await W();ok('before leaving both are said',await pg.evaluate(()=>{setMeta({date:addDays(dayKey(),1)});render();const r=readyPlan();return !r||/about CZK 1,250 \(£43\)/.test(readyChecks(r).find(c=>c.name==='Tickets').text)}));
 const q=await pg.evaluate(()=>ticketsPrompt(ticketStops(),ticketPeople(),true));ok('the question asks for local money, our rate and the size of a family',q.includes('currency is the money of the country')&&q.includes('worth in GBP today')&&q.includes('The size of a family is different'));
 await pg.screenshot({path:__dirname+'/out/family.png'});await pg.setViewportSize({width:320,height:568});await W();ok('no sideways scroll on a small phone',await pg.evaluate(()=>{const b=ticketsSheet.querySelector('.drop-box');return b.scrollWidth<=b.clientWidth}));
 ok('no page errors',!errs.length,errs);
},{stops:S})})().catch(e=>{console.error(e);process.exit(1)});
