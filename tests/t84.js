// Meals only where there is time, the order of found places, the way back in the panel, and panels in two levels.
const {join}=require('path');const F=process.argv[2]||join(__dirname,'..','index.html');const run=require('./run.js');
const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(c?'':' '+JSON.stringify(x)));if(!c)process.exitCode=1};
const P=(name,lat,m,x={})=>({name,address:name+', Town',lat,lon:14.42,visitMinutes:m,...x});
const S=[P('Old Gate',50.080,120),P('Clock Tower',50.082,120),P('River Museum',50.084,110),P('Light Show',50.0842,60),P('Night Bridge',50.086,60)];
const pl=(id,n,lat,rating,votes,x={})=>({id,displayName:{text:n},formattedAddress:n,location:{latitude:lat,longitude:14.4212},rating,userRatingCount:votes,types:['restaurant'],businessStatus:'OPERATIONAL',regularOpeningHours:{periods:[{open:{day:0,hour:0,minute:0}}]},...x});
(async()=>{await run(F,async(pg,{errs,cx})=>{
 const W=(ms=250)=>pg.waitForTimeout(ms),shot=n=>pg.screenshot({path:__dirname+'/out/'+n+'.png'});pg.setDefaultTimeout(5000);await pg.setViewportSize({width:390,height:844});
 const day=await pg.evaluate(()=>addDays(dayKey(),1));
 const load=async(edit,start='13:00')=>{await pg.evaluate(([S,edit,day,start])=>{closeSheet();closeDrop();localStorage.removeItem('lw-meals-no');planB=null;planCard.innerHTML='';mealCard.innerHTML='';mealShown='';stops=S.map((s,i)=>({...s,...(edit[i]||{})}));localStorage.setItem('lw-stops',JSON.stringify(stops));setMeta({title:'Town',date:day,startTime:start});render();refreshTimes()},[S,edit,day,start]);await W()};
 const meals=()=>pg.evaluate(()=>mealsToday().map(n=>({kind:n.kind,at:timeText(n.at),after:n.after.name,full:n.full,says:mealEffect(n)})));
 // a meal and a place with a set hour right after it
 await load({3:{fixed:true,arrivalTime:'19:20'}});let m=(await meals()).find(x=>x.kind==='Dinner');
 ok('a set hour right after: dinner is not put in front of it',m&&!m.full&&m.after!=='River Museum',m);
 await load({2:{visitMinutes:60},3:{fixed:true,arrivalTime:'20:15'}});m=(await meals()).find(x=>x.kind==='Dinner');ok('an hour free before a set hour is said',m&&m.after==='River Museum'&&m.says==='There is time before Light Show',m);
 await load({2:{fixed:true,arrivalTime:'17:05'},3:{fixed:true,arrivalTime:'19:00'},4:{fixed:true,arrivalTime:'20:05',visitMinutes:120}});m=(await meals()).find(x=>x.kind==='Dinner');
 ok('no free hour at all: said openly',m?.full===true&&m.says.startsWith('No free time'),m);
 await load({});m=(await meals()).find(x=>x.kind==='Dinner');ok('free times: the next stops move, and it says so',m&&!m.full&&/move by about an hour/.test(m.says),m);
 const line=await pg.evaluate(()=>[...document.querySelectorAll('#stops .list-hint')].map(x=>x.innerText.replace(/\s+/g,' ')));ok('the same words in the list',line.some(t=>/Dinner at about .* move by about an hour/.test(t)),line);
 await load({3:{openingHours:'10:00-20:10'}});m=(await meals()).find(x=>x.kind==='Dinner');ok('dinner is not put where the next place would close',m&&m.after!=='River Museum',m);
 // the order of found places
 const order=await pg.evaluate(()=>{const w=(r,n,min,d)=>placeWorth({rating:r,userRatingCount:n},min,d);return{stars:w(4.7,900,4)>w(4.5,900,2),minutes:Math.abs(w(4.5,900,1)-w(4.5,900,3))<.02,far:w(4.7,900,16)<w(4.5,900,2),few:w(5,3,2)<w(4.6,900,2),none:w(0,0,1)<w(4.3,300,3)}});
 ok('4.7 comes before 4.5, although two minutes further',order.stars,order);ok('a minute or two changes nothing',order.minutes,order);ok('a quarter of an hour more is too much for it',order.far,order);ok('5.0 of three people is not the best',order.few,order);ok('without stars it comes after a good one',order.none,order);
 // the panel: a half, the whole, back and away
 await load({});await pg.evaluate(p=>{window.lwSearchPlaces=async()=>({places:p})},[pl('1','Near Inn',50.0843,4.5,900),pl('2','Golden Fork',50.0862,4.7,1400),pl('3','Three Votes',50.0844,5,3),pl('4','Far Star',50.0925,4.8,900),pl('5','Plain Pub',50.0846,4.1,500),pl('6','Corner',50.0847,4.2,80),pl('7','Old Mill',50.0848,4,80),pl('8','Blue Door',50.0849,4,70),pl('9','Garden',50.0851,3.9,80)]);
 const box=()=>pg.evaluate(()=>{const b=sheetBox,r=b.getBoundingClientRect();return{open:!sheet.hidden,h:Math.round(r.height),top:Math.round(r.top),half:b.classList.contains('is-half'),names:[...b.querySelectorAll('.plan-row .name')].map(x=>x.textContent),text:b.innerText.replace(/\s+/g,' '),back:!!b.querySelector('.back-icon')}});
 await pg.evaluate(()=>askMealNow(mealsToday().find(n=>n.kind==='Dinner')));await W(400);await shot('food-1');let b=await box();ok('the first step has no way back',b.open&&!b.back,b);ok('Find at the dinner opens the dinner, not the lunch',b.text.includes('Dinner falls'),b.text);
 await pg.click('#mealCard >> text=Restaurant');await W(400);await shot('food-2');b=await box();
 ok('best first',b.names[0]==='Golden Fork'&&b.names[1]==='Near Inn',b.names);ok('back is an icon in the header, “Something else” is gone',b.back&&!b.text.includes('Something else'),b.text);
 await pg.click('#sheetBox .back-icon');await W();b=await box();ok('it goes back to the kinds of food',!b.back&&b.text.includes('Quick bite'),b.text);
 const cdp=await cx.newCDPSession(pg),pull=async(from,by,steps=6)=>{const t=y=>[{x:195,y}];await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:t(from)});for(let i=1;i<=steps;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:t(from+by*i/steps)});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await W(420)};
 await pg.click('#mealCard >> text=Restaurant');await W();await pg.click('#mealCard >> text=More');await W();await pg.click('#mealCard >> text=More');await W(400);await pg.evaluate(()=>sheetBox.toHalf());await W();await shot('level-half');b=await box();ok('more than fits: half of the screen',b.half&&b.h<=844*.57&&b.h>844*.45,b);
 await pull(b.top+60,-200);await shot('level-full');b=await box();ok('pulled up: the whole height',!b.half&&b.h>500,b);
 await pull(b.top+10,150);b=await box();ok('pulled down: a half again',b.open&&b.half,b);
 await pull(b.top+60,-20);b=await box();ok('a small move changes nothing',b.open&&b.half,b);
 await pg.click('.sheet-grab >> visible=true');await W(400);b=await box();ok('the handle can be tapped too',!b.half&&b.h>500,b);await pg.click('.sheet-grab >> visible=true');await W(400);
 b=await box();await pull(b.top+60,220);b=await box();ok('pulled down from a half: away',!b.open,b);
 for(const [n,open] of [['tools','openTools()'],['day',"openWhen('day')"],['tickets',"openDrop('ticketsSheet');showTickets()"]]){await pg.evaluate(x=>{closeDrop();(0,eval)(x)},open);await W(450);await shot('panel-'+n);const r=await pg.evaluate(()=>{const b=document.querySelector('.drop[open] .drop-box');return b&&{h:b.offsetHeight,sh:b.scrollHeight,half:b.classList.contains('is-half')}});console.log(n,JSON.stringify(r))}
 await pg.evaluate(()=>{closeDrop();openWalkSheet()});await W(400);await shot('panel-walk');await pg.evaluate(()=>closeDrop());
 await pg.setViewportSize({width:1100,height:800});await pg.evaluate(()=>openTools());await W(300);ok('a wide screen keeps one level',await pg.evaluate(()=>{const b=document.querySelector('.drop[open] .drop-box');return !b.style.maxHeight&&!b.classList.contains('is-half')}));
 ok('no page errors',!errs.filter(e=>!e.includes('is not a function')).length,errs);
},{stops:S});process.exit()})();
