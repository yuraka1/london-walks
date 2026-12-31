// ---- Tickets: what to buy for the places of this walk and what not ----
let ticketsAgain=false,ticketsHave=false,ticketsSaid='',ticketsByHand=false;
// At first as many adults as our crew has in the app, or two.
function ticketGroup(){let g={};try{g=JSON.parse(localStorage.getItem('lw-ticket-group')||'null')||(window.lwTicketCrews?.()||[]).find(c=>c.mine)?.group||{}}catch(e){}const n=(v,d)=>Number.isInteger(v)&&v>=0&&v<=9?v:d;return{adult:n(g.adult,(window.lwTicketCrews?.()||[]).find(c=>c.mine)?.known||2),student:n(g.student,0),senior:n(g.senior,0),child:(Array.isArray(g.child)?g.child:[]).filter(a=>Number.isInteger(a)&&a>=0&&a<18).slice(0,6),ride:g.ride!==false}}
function ticketPeople(g=ticketGroup()){
 const list=['adult','student','senior'].filter(k=>g[k]).map(k=>({type:k,count:g[k]}));
 [...g.child].sort((a,b)=>a-b).forEach(age=>{const type='child '+age,same=list.find(p=>p.type===type);if(same)same.count++;else list.push({type,count:1})});return list;
}
const ticketStops=()=>stops.filter(s=>!s.visited&&!s.skip&&!baseKind(s)&&!isMeal(s)).slice(0,20);
function ticketSets(){try{const l=JSON.parse(localStorage.getItem('lw-tickets')||'[]');return Array.isArray(l)?l:[]}catch(e){return []}}
function ticketsOf(){const keys=ticketStops().map(placeKey);return ticketSets().map(t=>[keys.filter(k=>t.places?.[k]).length,t]).filter(([n])=>n&&n>=keys.length/3).sort((a,b)=>b[0]-a[0]||b[1].at-a[1].at)[0]?.[1]||null}
const readTicketsAsk=()=>{try{const a=JSON.parse(localStorage.getItem('lw-tickets-ask')||'null');return a&&Date.now()-a.at<86400000?a:null}catch(e){return null}};
function ticketsPrompt(list,people,ride,trips=wayTrips()){return `Find what tickets cost for the places we visit${savedMeta().city?' in '+savedMeta().city:''}, and every city pass, combined ticket and discount we could use. Only facts and prices: we work out ourselves what is worth buying.

We are, in this order: ${people.map((p,i)=>(i+1)+') '+(/^child /.test(p.type)?'a child aged '+p.type.slice(6):p.type==='senior'?'a person over 65':p.type==='student'?'a student with a card':'an adult')).join(', ')}.

${list.map((s,i)=>(i+1)+'. '+JSON.stringify({name:s.name,address:s.address,date:visitDate(s),arrivalTime:clock(s.arrivalTime)||undefined})).join('\n')}${wayQuestion(trips,homeFrom())}

Reply with ONE JSON code block and nothing else: no introduction, no explanation, no tables.

{"tickets":{"currency":"ABC","rate":${homeCurrency()?`{"to":"${homeCurrency()}","value":0.0}`:"null"},"places":[{"place":1,"name":"","offers":[{"name":"Online","prices":[${people.map((_,i)=>i?'7.5':'15').join(',')}],"family":[{"price":35,"adults":2,"children":3,"childUpTo":15}],"best":true,"why":"Why we should take this one","buy":"https://...","source":"https://..."},{"name":"At the door","prices":[${people.map((_,i)=>i?'9':'18').join(',')}],"family":[],"best":false,"why":"","buy":"","source":"https://..."}],"check":"","cheaper":[{"date":"YYYY-MM-DD","from":"09:00","to":"10:00","prices":[${people.map(()=>'5').join(',')}],"why":"Why it is cheaper then"}],"note":"Only what we must know: book ahead, what the ticket covers"}],"passes":[{"name":"Official name of the pass or combined ticket","covers":[1,2],"partly":[{"place":3,"percent":20}],"transport":true,"options":[{"length":48,"unit":"hours","prices":[${people.map(()=>'50').join(',')}],"family":[]}],"note":"","buy":"https://...","source":"https://..."}],"transport":[{"name":"24 hours","length":24,"unit":"hours","prices":[${people.map(()=>'8').join(',')}],"family":[],"source":"https://..."}]${trips.length?wayShape(people):''},"discounts":[{"text":"Voucher, free day or reduction, who gets it and how","source":"https://..."}]}}

How to fill it in:
- One entry in places for every place, by its number. When one of our entries is really two or more places with a ticket each, give one entry for each of them, all with that number, and put its own name into name; otherwise name stays empty.
- offers: every way to buy the normal visit on that date, each with its own prices: online in advance, at the door on the day, and any other that is on sale there. Keep them apart, and never mix prices of two of them in one offer. prices has one number for each of us, in our order: 0 when it is free, null when you did not find the price. Never guess a price. Only one offer when there is only one.
- best is true for the one offer you recommend to us, and why says it in one short sentence. Online is usually right, when it is not dearer: the ticket is sure and the time is ours.
- family: every family or group ticket on sale, for places, passes and transport alike: its price, how many adults and how many children it lets in at most, and up to which age somebody counts as a child. For a ticket for a group of any age put the number of people in adults and 0 in children. The size of a family is different in every country and place: take it from the rules of that very ticket, and when it allows several sizes, like 2 adults with 2 children or 1 adult with 4, give one entry for each. Leave the list empty when there is none.
- cheaper: other hours or dates between ${ticketDates(list).join(' and ')} when it costs less or nothing. Leave date empty when it is so every day, and from and to empty when it is so all day.
- passes: the official city pass, other city cards and combined tickets that cover at least one of our places. unit is "hours" from the first use, "days" for calendar days, or "visits" when we choose that many places. covers only when the entry is fully included; partly for a reduction in percent. Give every length on sale.
- transport: ${ride?'tickets for all public transport of the city together, metro, trams and buses, for a day and longer, valid in all the fare zones where our places are.':'leave it empty.'}
${trips.length?wayRules(homeFrom()):''}${hasBought(ticketsOf())&&ticketsOf().have?.length?'- We already have: '+ticketsOf().have.map(h=>h.p.name+' ('+lengthWords(h.o)+')').join(', ')+'. Give them too, with exactly these names and with all they cover.\n':''}- buy is the official website of the place or the pass, never a reseller. source is the exact page with the price.
- Before you answer, read your own numbers once more as a strict second reader, against the pages you took them from: the right money, the right date, each number in the right offer and for the right person, one ticket or two, and nothing strange, like a child who pays more than an adult. Correct what is wrong. When something still looks strange or is not sure, say it in check of that place in one short sentence; otherwise check stays empty.
- currency is the money people pay with at these places, as a three-letter code. Websites often show a visitor from abroad other money: take the local price, do not convert it. All amounts are plain numbers in it.${homeCurrency()?` rate.value is how much one unit of it is worth in ${homeCurrency()} today; null when you do not know.`:''} Write texts in ${langName(guideLang())}, short.`}
function ticketDates(list){const d=[...new Set(list.map(visitDate))].sort();return d.length>1?[d[0],d.at(-1)]:[d[0]||dayKey()]}
function otherCrews(){return (window.lwTicketCrews?.()||[]).filter(c=>!c.mine)}
function otherTypes(people){return [...new Set(otherCrews().flatMap(c=>(c.people||[]).map(p=>p.type)))].filter(t=>!people.some(p=>p.type===t)).slice(0,10)}
// Every crew for itself, or all of us at one ticket office: which is cheaper.
function crewSums(set){
 const others=otherCrews();if(!others.length)return null;const quiet=others.filter(c=>!c.people?.length),known=others.filter(c=>c.people?.length),types=[...set.people.map(p=>p.type),...(set.more||[])],lost=known.filter(c=>c.people.some(p=>!types.includes(p.type))),count=known.filter(c=>!lost.includes(c));if(!count.length)return{quiet,lost,crews:[],save:0};
 const keys=ticketStops().map(placeKey),off=c=>{const away=new Set(ticketStops().filter(s=>!c.goes(s)).map(placeKey));return away.size?k=>away.has(k):null},own=ticketSums(set);
 const crews=[{name:'You',mine:true,sum:own.best.sum,r:own},...count.map(c=>{const skip=off(c),r=ticketSums(setFor(set,c.people.map(p=>({...p,other:true,off:skip}))));return{name:c.name,sum:r.best.sum,r,miss:ticketStops().filter(s=>!c.goes(s)).map(s=>s.name)}})];
 // People of one kind who go to the same places are counted as one line.
 const rode=wayCity(set),bought=hasBought(set)||rode.length>0,all=set.people.map(p=>({...p,...(rode.length?{rode}:{})}));count.forEach(c=>{const skip=off(c),sign=skip?keys.filter(skip).join():'';c.people.forEach(p=>{const same=all.find(a=>a.type===p.type&&(a.sign||'')===sign&&!!a.other===bought);if(same)same.count+=p.count;else all.push({...p,sign,off:skip,other:bought})})});
 const merged=setFor(set,all),joint=ticketSums(merged),apart=crews.reduce((a,c)=>a+c.sum,0),save=Math.max(0,apart-joint.best.sum);
 return{quiet,lost,crews,apart,joint,merged,together:apart-save,save:save>.5?save:0};
}
let ticketsWith='';
let buyOpen=new Set();
const stopNumber=s=>stops.filter(x=>!baseKind(x)&&(!hasDays()||x.day===s.day)).indexOf(s)+1;
// From a ticket to its place on the route.
function stopOnRoute(s){closeDrop();window.lwShowScreen('route');if(hasDays()&&dayView&&s.day!==dayView)showDay(s.day);setTimeout(()=>{const row=[...document.querySelectorAll('#stops .stop')].find(r=>r.querySelector('.name')?.textContent===s.name);if(!row)return;row.scrollIntoView({block:'center'});row.classList.add('found');setTimeout(()=>row.classList.remove('found'),1800)},80)}
// The same for one place, on the plan and on the way. Counted once for the same plan and the same prices.
let buyMemo={sign:'',list:[]};
function toBuyAt(s){
 const set=ticketsOf();if(!set||s.visited||s.skip||baseKind(s))return null;const sign=JSON.stringify([ticketSign(),stops.map(s=>[placeKey(s),s.arrivalTime,s.day,s.visited,s.skip]),savedMeta().date,savedMeta().startTime]);
 if(buyMemo.sign!==sign){let list=[];try{list=buyList(set,ticketSums(set))}catch(e){console.warn('Tickets were not counted:',e)}buyMemo={sign,list}}
 return buyMemo.list.find(b=>b.key===placeKey(s))||null;
}
const buyWords=b=>(b.lines.length?b.lines.map(shortWords).join(', '):'With the pass')+': '+(b.unknown?b.cost?'over '+ticketMoney(b.cost):'price not found':ticketMoney(b.cost))+(b.tickets?.length===1&&b.tickets[0].offers.length>1&&b.tickets[0].offers[b.tickets[0].pick].name?', '+b.tickets[0].offers[b.tickets[0].pick].name.replace(/^./,c=>c.toLowerCase()):'')+(b.check?', check it':'');
// The official seller. Without a link of one, a search for it.
function buyLink(b,make){
 if(ticketsOf()?.demo&&b.pass)return make('span'); // an example of a pass: there is nothing to look for
 if(b.tickets?.length>1){const more=make('button','button buy-go','Buy');more.type='button';more.setAttribute('aria-label',b.tickets.length+' tickets for '+b.name);(more.firstElementChild||more).append(' '+b.tickets.length+' ›');more.onclick=()=>openTickets(b.key);return more}
 const u=guideLink(b.buy)||guideLink(b.source),a=make('a','button buy-go',guideLink(b.buy)?'Buy':u?'Prices':'Find');a.setAttribute('aria-label',(guideLink(b.buy)?'Buy tickets for '+b.name+' on '+shopName(b.buy):u?'Prices for '+b.name+' on '+shopName(b.source):'Find where to buy tickets for '+b.name));(a.firstElementChild||a).append(' ↗');externalLink(a,u?u.href:'https://www.google.com/search?q='+encodeURIComponent(b.name+' '+(savedMeta().city||'')+' official tickets'));return a;
}
function pickOffer(key,ticket,offer){const set=ticketsOf(),info=set?.places[key];if(!info?.tickets?.[ticket]?.offers[offer])return;info.tickets[ticket].pick=offer;choose(info);set.rev=(set.rev||0)+1;keepTickets(set)}
function takeTickets(text){
 const ask=readTicketsAsk(),say=t=>{ticketsSaid=t;showTickets()};if(!ask?.keys)return say('First copy the question and send it to ChatGPT.');
 if(/Only facts and prices: we work out ourselves|Another assistant has answered the question below/.test(text))return say('This is the question, not the answer. In ChatGPT tap Copy on the answer, then come back.');
 const data=readJson(text,d=>Array.isArray(d?.tickets?.places)&&d.tickets.places.length>0);if(!data){ticketsByHand=true;return say(!manualAI()?'No prices were found. Try again later.':/"tickets"/.test(text)?'The answer is cut off or damaged. Ask ChatGPT to send the whole JSON again.':'There are no prices in this text. In ChatGPT tap Copy on the answer, then come back.')}
 const set=shapeTickets(data,ask);if(!set.currency||!Object.values(set.places).some(p=>p.prices.some(x=>x!==null)))return say(manualAI()?'There are no prices in this answer. Ask ChatGPT to search the official websites again.':'No prices were found on the official sites. Try again later.');
 const raw=JSON.stringify({tickets:data.tickets});if(ask.question&&raw.length<60000){set.raw=raw;set.question=ask.question;set.ask={keys:ask.keys,people:ask.people,more:ask.more,ride:ask.ride,...(ask.way?{way:ask.way}:{})}}if(ask.check)set.checked=true;
 const same=t=>Object.keys(t.places||{}).filter(k=>set.places[k]).length>=Object.keys(set.places).length/2;carryBought(set,ticketSets().find(same));localStorage.setItem('lw-tickets',JSON.stringify([set,...ticketSets().filter(t=>!same(t))].slice(0,6)));
 localStorage.removeItem('lw-tickets-ask');ticketsAgain=false;ticketsCheck=false;ticketsByHand=false;say('');render();showReady();
}
const passEnd=(o,from)=>o.unit==='hours'?from+o.length*HOUR:o.unit==='days'?Date.parse(addDays(dayOfMs(from),o.length)+'T00:00:00'):Infinity;
function passStart(h){if(h.from)return h.from;const been=stops.filter(s=>s.visited&&h.p.covers.includes(placeKey(s))).map(s=>new Date(s.actualArrivalAt||0).getTime()).filter(t=>t>0&&passEnd(h.o,t)>Date.now());return been.length?Math.min(...been):null}
const passLeft=h=>h.o.unit==='visits'?Math.max(0,h.o.length-stops.filter(s=>s.visited&&h.p.covers.includes(placeKey(s))).length):h.o.length;
function keepTickets(set){localStorage.setItem('lw-tickets',JSON.stringify(ticketSets().map(t=>t.at===set.at?set:t)));showTickets();showReady();render()}
// For the questions about the plan: what is paid for, until when it is valid, and when a place costs less.
function ticketFacts(){
 const set=ticketsOf();if(!set)return '';const names=keys=>stops.filter(s=>keys.includes(placeKey(s))).map(s=>s.name).join(', '),lines=[];
 (set.have||[]).forEach(h=>{const from=passStart(h),to=names(h.p.covers);if(from&&passEnd(h.o,from)<Date.now())return;lines.push('We already have '+passName(h.p,h.o)+(from?', used since '+localStamp(from).replace('T',' ')+(Number.isFinite(passEnd(h.o,from))?', valid until '+localStamp(passEnd(h.o,from)).replace('T',' '):''):', not used yet')+(to?'. It covers: '+to+'. Visit them while it is valid':'')+'.')});
 const paid=names(Object.keys(set.paid||{}));if(paid)lines.push('We already have tickets for: '+paid+'.');
 ticketStops().forEach(s=>(set.paid?.[placeKey(s)]?[]:set.places[placeKey(s)]?.cheaper||[]).slice(0,2).forEach(c=>{if(c.from||c.to||c.date)lines.push(s.name+' costs less '+[c.date?'on '+c.date:'',c.from?'from '+c.from:'',c.to?'until '+c.to:''].filter(Boolean).join(' ')+'.')}));
 return lines.length?'\nTickets: '+lines.join(' ')+' Use this when the order and the times allow it.\n':'';
}
// What a place costs all of us at a given hour: null when the hour makes no difference.
function ticketClock(list,date){
 const set=ticketsOf();if(!set||!date)return null;const r=ticketSums(set),fixed=(set.have||[]).map(h=>({h,from:passStart(h)})).filter(x=>x.from).map(x=>({...x,until:passEnd(x.h.o,x.from)})),day=Date.parse(date+'T00:00:00');let top=0; // the dearest of these places: a small ticket weighs little next to a big one
 const all=list.map(s=>{const key=placeKey(s),row=r.best.rows.find(w=>!w.x.ride&&w.x.key===key),info=set.places[key];if(!row||!info||set.paid?.[key])return null;const k=r.items.indexOf(row.x);
  const price=ms=>{let some=0;const pay=set.people.map((who,i)=>{
    if(r.best.takes[i].some(u=>!u.fixed&&u.inside[k]))return undefined;
    const cost=[info.prices[i],...info.cheaper.filter(c=>fitsCheaper(c,{date,at:ms,time:true})).map(c=>c.prices[i])].filter(v=>v!==null),off=Math.max(0,...fixed.filter(f=>f.h.who.includes(who.type)&&ms>=f.from&&ms<f.until).map(f=>passPart(f.h.p,{key}))),one=cost.length?Math.min(...cost):null;
    if(!off)return one;some+=(one||0)*(1-off)*who.count;return undefined});return some+groupCost(set.people,pay,familyTickets(info)).sum};
  const hours=Array.from({length:33},(_,i)=>price(day+(360+i*30)*MIN)),low=Math.min(...hours),high=Math.max(...hours);if(high-low<.005)return null;top=Math.max(top,high);return ms=>{const d=new Date(ms),money=price(day+(d.getHours()*60+d.getMinutes())*MIN);return{money,share:Math.min(1,Math.max(0,money-low)/top)}}});
 return all.some(Boolean)?all:null;
}
const ticketMoney=v=>moneyText(v,ticketsOf()?.currency||'EUR'),ticketSign=()=>{const t=ticketsOf();return t?JSON.stringify([t.at,t.rev||0,t.have?.map(h=>[productKey(h.p,h.o),h.from,h.who]),t.paid,...(t.way?[t.way.had,t.way.pick]:[])]):''};
// Tickets of one day, for the check before leaving.
function ticketsOn(date){
 const set=ticketsOf();if(!set)return null;const r=ticketSums(set),rows=r.best.rows.filter(w=>w.x.date===date),buy=r.buy.filter(b=>dayOfMs(b.from)===date),places=rows.filter(w=>!w.x.ride&&w.price>.005),here=ticketStops().filter(s=>visitDate(s)===date);
 const have=(set.have||[]).filter(h=>{const from=passStart(h);return from?from<Date.parse(date+'T23:59:59')&&passEnd(h.o,from)>Date.parse(date+'T00:00:00'):r.best.takes.some(t=>t.some(u=>u.have===h&&rows.some(w=>u.save[r.items.indexOf(w.x)]>0||u.inside[r.items.indexOf(w.x)])))});
 const way=wayState(set),go=way.chosen?wayBuy(set,way.chosen).filter(b=>[...b.dates].sort()[0]===date):[];
 return{need:[...go.filter(b=>!b.had).map(b=>b.name),...buy.map(b=>passName(b.p,b.o)),...places.map(w=>w.x.name+(w.covered.some(Boolean)?' for '+groupWords(set.people.filter((_,i)=>!w.covered[i])):''))],cost:go.filter(b=>!b.had).reduce((a,b)=>a+b.cost,0)+buy.reduce((a,b)=>a+b.cost,0)+rows.reduce((a,w)=>a+w.price,0),have:[...go.filter(b=>b.had).map(b=>({name:b.name,until:null})),...have.map(h=>({name:passName(h.p,h.o),until:passStart(h)?passEnd(h.o,passStart(h)):null}))],paid:here.filter(s=>set.paid?.[placeKey(s)]).map(s=>s.name),unknown:[...go.filter(b=>!b.had&&b.unknown).map(b=>b.name),...rows.filter(w=>!w.x.ride&&w.unknown).map(w=>w.x.name),...r.missing.filter(s=>visitDate(s)===date).map(s=>s.name)]};
}
// When each place is visited. A stop without a time comes an hour and a half after the one before.
function ticketVisits(set){
 let last=0;return ticketStops().map(s=>{const date=visitDate(s),own=clock(s.arrivalTime);let at=Date.parse(date+'T'+(own||clock(dayPlan.find(d=>d.n===s.day)?.startTime||savedMeta().startTime)||'10:00')+':00');if(!own&&last&&new Date(last).toDateString()===new Date(at).toDateString()&&last>=at)at=last+90*MIN;last=at;return{key:placeKey(s),name:s.name,date,at,time:!!own,info:set.places[placeKey(s)]||null}});
}
// inWay: days when the ticket for the way there covers the city too. Nobody pays for these rides again.
function ticketSums(set,inWay=wayCity(set)){
 const visits=ticketVisits(set).filter(v=>v.info),people=set.people.map(p=>p.other||p.rode||!inWay.length?p:{...p,rode:inWay}),rides=set.ride&&set.transport.length?[...new Set(visits.map(v=>v.date))].filter(date=>!people.every(p=>p.rode?.includes(date))).map(date=>{const at=visits.filter(v=>v.date===date).map(v=>v.at);return{date,ride:true,at:Math.min(...at),end:Math.max(...at)}}):[],items=[...visits,...rides];
 const goes=(i,x)=>!(x.ride&&people[i].rode?.includes(x.date))&&(!people[i].off||(x.ride?visits.some(v=>v.date===x.date&&!people[i].off(v.key)):!people[i].off(x.key))),paidFor=(i,x)=>!x.ride&&!!set.paid?.[x.key]&&!people[i].other;
 const products=[...set.passes,...(rides.length?set.transport:[])].flatMap(p=>p.options.map(o=>({p,o})));
 // A day of rides counts as covered only when the ticket lasts to the last place of that day.
 // One person: the price of every item, and what each pass saves when it is first used at a given place.
 const one=i=>{
  const prices=items.map(x=>{if(x.ride){const day=set.transport.flatMap(t=>t.options).filter(o=>o.prices[i]!==null&&(o.unit==='days'?o.length===1:o.unit==='hours'&&o.length<=24)).map(o=>o.prices[i]);return day.length?Math.min(...day):null}
   const all=[x.info.prices[i],...x.info.cheaper.filter(c=>fitsCheaper(c,x)).map(c=>c.prices[i])].filter(v=>v!==null);return all.length?Math.min(...all):null});
  items.forEach((x,k)=>{if(paidFor(i,x)||!goes(i,x))prices[k]=0});
  const uses=({p,o,have})=>{const cost=have?0:o.prices[i];if(cost===null&&!familyTickets(o).length)return [];const fixed=have?passStart(have):null,count=have?passLeft(have):o.length;
   const part=x=>passPart(p,x),starts=fixed?[fixed]:o.unit==='visits'?[0]:[...new Set(items.filter(x=>part(x)).map(x=>x.at))];
   return starts.map(from=>{const until=passEnd(o,from),within=x=>x.at>=from&&(x.end||x.at)<until,save=items.map((x,k)=>within(x)&&part(x)?(prices[k]||0)*part(x):0),inside=items.map(x=>within(x)&&part(x)===1&&goes(i,x));
    if(o.unit==='visits'){const best=save.map((v,k)=>[v,k]).filter(([v])=>v).sort((a,b)=>b[0]-a[0]).slice(0,count).map(([,k])=>k);save.forEach((v,k)=>{if(!best.includes(k)){save[k]=0;inside[k]=false}})}
    return{p,o,have,fixed:!!fixed,cost:cost??Infinity,from,until,save,inside,gain:save.reduce((a,b)=>a+b,0)-(cost??1e9)}})};
  const known=prices.map(v=>v||0),all=products.flatMap(uses),mine=(people[i].other?[]:set.have||[]).filter(h=>h.who.includes(people[i].type)).map(h=>uses({p:h.p,o:h.o,have:h}).sort((a,b)=>b.gain-a.gain||b.inside.filter(Boolean).length-a.inside.filter(Boolean).length)[0]).filter(Boolean);
  // What is there already is used first; anything new has to pay off on top of it.
  const start=known.map((_,n)=>Math.max(0,...mine.map(u=>u.save[n])));let useful=all.map(u=>({...u,gain:known.reduce((a,v,n)=>a+Math.max(0,u.save[n]-start[n]),0)-u.cost})).filter(u=>u.gain>.005).sort((a,b)=>b.gain-a.gain);
  useful=useful.filter((u,k)=>!useful.some((w,j)=>j!==k&&w.cost<=u.cost&&w.save.every((v,n)=>v>=u.save[n])&&(w.cost<u.cost||w.save.some((v,n)=>v>u.save[n])||j<k))).slice(0,14);
  let best={sum:known.reduce((a,v,n)=>a+v-start[n],0),take:mine};
  (function pick(k,cost,save,take){const sum=cost+known.reduce((a,v,n)=>a+Math.max(0,v-save[n]),0);if(sum<best.sum-.005)best={sum,take};if(k>=useful.length||cost>=best.sum)return;for(let j=k;j<useful.length;j++){const u=useful[j];pick(j+1,cost+u.cost,save.map((v,n)=>Math.max(v,u.save[n])),[...take,u])}})(0,0,start,mine);
  return{prices,known,best,all,mine};
 };
 const each=people.map((_,i)=>one(i)),rideFamilies=set.transport.flatMap(t=>t.options).filter(o=>o.unit==='days'?o.length===1:o.unit==='hours'&&o.length<=24).flatMap(familyTickets);
 const left=(takes,k)=>each.map((e,i)=>Math.max(0,e.known[k]-Math.max(0,...takes[i].map(u=>u.save[k]))));
 // The same pass for several of us is one line, and may be a family one.
 const lines=takes=>{const list=[];takes.forEach((t,i)=>t.filter(u=>!u.have).forEach(u=>{let b=list.find(b=>b.p===u.p&&b.o===u.o&&b.from===u.from);if(!b)list.push(b={...u,who:[],pay:people.map(()=>undefined)});b.who.push(people[i]);b.pay[i]=u.cost}));list.forEach(b=>{const g=groupCost(people,b.pay,familyTickets(b.o));b.cost=g.missing?Infinity:g.sum;b.family=g.family;b.single=g.single});return list};
 const count=takes=>{let sum=0;const rows=items.map((x,k)=>{const now=left(takes,k),out=people.map((_,i)=>!goes(i,x)),covered=takes.map((t,i)=>out[i]||paidFor(i,x)||t.some(u=>u.inside[k])),owned=takes.map((t,i)=>out[i]||paidFor(i,x)||t.some(u=>u.have&&u.inside[k])),part=takes.map(t=>t.some(u=>u.save[k]>0)),pay=people.map((_,i)=>covered[i]||part[i]?undefined:each[i].prices[k]),g=groupCost(people,pay,x.ride?rideFamilies:familyTickets(x.info)),price=g.sum+now.reduce((a,v,i)=>a+(part[i]&&!covered[i]?v*people[i].count:0),0);sum+=price;return{x,price,covered,owned,pay,out,family:g.family,single:g.single,unknown:g.missing>0}});const buy=lines(takes);return{sum:sum+buy.reduce((a,b)=>a+b.cost,0),rows,takes,buy}};
 const none=count(each.map(e=>e.mine));let best=none;const offer=takes=>{const c=count(takes);if(c.sum<best.sum-.005)best=c;return c};
 // Not everybody has to take the pass that is best alone: a family ticket for the others may be cheaper.
 if(people.length<=6)for(let m=1;m<2**people.length;m++)offer(each.map((e,i)=>m&2**i?e.best.take:e.mine));else offer(each.map(e=>e.best.take));
 // One product for all of us from the same hour, on top of what is taken already.
 const together=(p,o,on)=>{let top=null;for(const from of new Set(each.flatMap(e=>e.all.filter(u=>u.p===p&&u.o===o).map(u=>u.from)))){const c=count(each.map((e,i)=>{const u=e.all.find(u=>u.p===p&&u.o===o&&u.from===from);return u?[...on[i],u]:on[i]}));if(!top||c.sum<top.sum-.005)top=c}return top};
 const shared=products.filter(({o})=>familyTickets(o).length),mine=each.map(e=>e.mine);for(let n=0;n<2;n++){const was=best;shared.forEach(({p,o})=>[mine,was.takes].forEach(on=>{const c=together(p,o,on);if(c&&c.sum<best.sum-.005)best=c}));if(best===was)break}
 const buy=best.buy;
 // Every pass on its own, for all who can have it, against the best way.
 const others=set.passes.flatMap(p=>p.options.map(o=>{const c=together(p,o,mine);return c&&Number.isFinite(c.sum)?{p,o,more:c.sum-best.sum,used:best.takes.some(t=>t.some(u=>u.p.name===p.name&&u.o.length===o.length&&u.o.unit===o.unit))}:null})).filter(x=>x&&!x.used&&x.more>.005).sort((a,b)=>a.more-b.more);
 // A place just after the end of a pass, or cheaper at another hour.
 const tips=[],running=[...buy,...(set.have||[]).map(h=>({...h,fixed:passStart(h)})).filter(h=>h.fixed).map(h=>({p:h.p,o:h.o,until:passEnd(h.o,h.fixed)}))];running.filter(b=>b.o.unit==='hours').forEach(b=>visits.forEach((v,k)=>{if(b.p.covers.includes(v.key)&&v.at>=b.until&&v.at<b.until+4*HOUR&&best.rows[k].price>0)tips.push({save:best.rows[k].price,text:v.name+': the pass ends at '+hourText(b.until)+'. Come before that, and it is in the pass.'})}));
 visits.forEach((v,k)=>{if(best.rows[k].price<=0)return;v.info.cheaper.filter(c=>!fitsCheaper(c,v)&&(!c.date||visits.some(x=>x.date===c.date))).forEach(c=>{const pay=best.rows[k].pay,save=groupCost(people,pay,familyTickets(v.info)).sum-groupCost(people,pay.map((one,i)=>one===undefined||c.prices[i]===null?one:Math.min(one??Infinity,c.prices[i])),familyTickets(v.info)).sum;if(save>.005)tips.push({save,text:v.name+': '+[c.date&&c.date!==v.date?dayWords(c.date):'',c.from&&c.to?c.from+'–'+c.to:c.from?'from '+c.from:c.to?'before '+c.to:''].filter(Boolean).join(', ')+(c.why?'. '+c.why.replace(/\.$/,''):'')+'.'})})});
 return{visits,items,none,best,buy,others,tips:tips.sort((a,b)=>b.save-a.save).slice(0,4),saved:none.sum-best.sum,missing:ticketStops().filter(s=>!set.places[placeKey(s)])};
}
// The country of this phone: its clock first, then its language, which is often just English of the USA. Empty when neither says it.
function phoneLand(){
 try{const zone=Intl.DateTimeFormat().resolvedOptions().timeZone,of=land=>{const l=new Intl.Locale('und-'+land);return l.getTimeZones?.()||l.timeZones||[]},land=zone&&Object.keys(MONEY).find(l=>of(l).includes(zone));if(land)return land}catch(e){}
 return (navigator.languages||[navigator.language]).map(l=>{try{return new Intl.Locale(l).region}catch(e){return ''}}).find(l=>MONEY[l])||'';
}
// Guessed once, when the app is first opened: abroad the clock changes, our own money does not. It is shown before the prices are asked, and can be changed there.
function homeCurrency(){
 let own=localStorage.getItem('lw-currency');if(/^[A-Z]{3}$/.test(own||''))return own;
 own=MONEY[phoneLand()]||'';if(own)localStorage.setItem('lw-currency',own);return own;
}
// Rates of the European Central Bank, once a day. Only the code of the money goes out. The rate from ChatGPT stands in where the bank has none.
let ratesAsked='';
function rateFor(set){
 const to=homeCurrency();if(!to||!set?.currency||to===set.currency)return null;let bank=null;try{bank=JSON.parse(localStorage.getItem('lw-rates')||'null')}catch(e){}
 if(bank?.base===set.currency&&Number(bank.rates?.[to])>0)return{to,value:bank.rates[to],date:bank.date,from:'European Central Bank'};
 return set.rate?.to===to&&set.rate.value>0?{...set.rate,date:set.made,from:aiName()}:null;
}
async function askRates(base){
 let bank=null;try{bank=JSON.parse(localStorage.getItem('lw-rates')||'null')}catch(e){}if(!base||!homeCurrency()||base===homeCurrency()||ratesAsked===base+dayKey()||bank?.base===base&&Date.now()-bank.at<20*HOUR)return;ratesAsked=base+dayKey();
 try{const res=await fetch('https://api.frankfurter.dev/v1/latest?base='+encodeURIComponent(base),{signal:AbortSignal.timeout?.(8000)});if(!res.ok)return;const d=await res.json();if(d?.base!==base||!d.rates)return;localStorage.setItem('lw-rates',JSON.stringify({base,at:Date.now(),date:/^\d{4}-\d\d-\d\d$/.test(d.date)?d.date:dayKey(),rates:d.rates}));if(openedDrop()?.id==='ticketsSheet'&&ticketsOf()&&!ticketDraft&&!ticketsHave&&!ticketsAgain)showTickets();showReady();showPlanBox()}catch(e){ratesAsked=''}
}
const ownMoney=(v,set=ticketsOf())=>{const rate=rateFor(set);return rate&&v>0?'≈ '+moneyText(v*rate.value>=10?Math.round(v*rate.value):v*rate.value,rate.to):''};
// One setting for the whole app: it stands in the menu, and belongs to the account.
function showMoney(){const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e},label=make('label','','Your currency '),pick=currencyPick(make,()=>{});pick.id='menuCurrency';label.append(pick);
 const speak=make('label','','Guides in '),tongue=make('select'),own=guideLang(),nameOf=c=>{try{const n=new Intl.DisplayNames([c],{type:'language'}).of(c);return n.charAt(0).toUpperCase()+n.slice(1)}catch(e){return langName(c)}};tongue.id='menuLanguage';
 LANGUAGES.map(c=>[c,nameOf(c)]).sort((a,b)=>a[1].localeCompare(b[1])).forEach(([c,n])=>tongue.add(new Option(n,c,false,c===own)));tongue.onchange=()=>{localStorage.setItem('lw-language',tongue.value);void window.lwKeepLanguage?.(true);languageChanged()};speak.append(tongue);moneyChoice.replaceChildren(label,speak,...manualSwitch(make),...countLinks(make))}
function languageChanged(){showMoney();showGuides();if(guideStop&&!guideAgain)showGuide();void window.lwSharedGuides?.()}
function moneyChanged(){ratesAsked='';showMoney();const set=ticketsOf();if(set)void askRates(set.currency);if(openedDrop()?.id==='ticketsSheet'&&!ticketDraft&&!ticketsHave)showTickets();showReady()}
function currencyPick(make,then){
 const pick=make('select'),home=homeCurrency(),names=(()=>{try{return new Intl.DisplayNames('en',{type:'currency'})}catch(e){return null}})();pick.id='ownCurrency';if(!home){pick.add(new Option('Choose','',true,true));pick.options[0].disabled=true}
 [...new Set([...(home?[home]:[]),...Object.values(MONEY)])].map(c=>({c,name:names?.of(c)||c})).sort((a,b)=>a.name.localeCompare(b.name)).forEach(({c,name})=>pick.add(new Option(name===c?c:name+', '+c,c,false,c===home)));pick.onchange=()=>{localStorage.setItem('lw-currency',pick.value);void window.lwKeepCurrency?.(true);moneyChanged();then()};return pick;
}
function currencyLine(make,set){
 const box=make('div','ticket-money'),label=make('label','','Also show in '),home=homeCurrency(),rate=rateFor(set);let bank=null;try{bank=JSON.parse(localStorage.getItem('lw-rates')||'null')}catch(e){}
 label.append(currencyPick(make,()=>{}));
 box.append(label,make('small','',!home?'Choose your currency to see both prices.':home===set.currency?'Prices here are in the same currency.':rate?'Rate of '+new Date(rate.date+'T12:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'long'})+', '+rate.from+'. Your bank may take a little more.':bank?.base===set.currency?'The bank has no rate for it. '+(manualAI()?'Ask for prices again, and ChatGPT looks it up.':'Prices are shown in the local money only.'):'No rate found yet. It needs a connection.'));return box;
}
function openTickets(key){void window.lwSyncTickets?.();ticketsSaid='';codeSaid='';if(!ticketDraft?.busy)ticketDraft=null;ticketsHave=false;ticketsByHand=false;ticketsCheck=false;ticketsAgain=manualAI()&&!!readTicketsAsk()&&!!ticketsOf();showTickets();openDrop('ticketsSheet');if(typeof key==='string'){buyOpen=new Set([key]);showTickets()}if(typeof key==='string')[...document.querySelectorAll('#ticketsCard .buy-card')].find(c=>c.dataset.key===key)?.scrollIntoView({block:'center'})}
function crewPart(root,make,set,joint,mode,money){
 if(!joint)return;const box=make('div','ticket-crews'),line=t=>box.append(make('div','note',t)),names=l=>names2(l.map(c=>c.name)),mine=(window.lwTicketCrews?.()||[]).find(c=>c.mine),told=mine?.people;
 if(joint.crews.length>1){
  box.append(make('b','','Who buys together?'));const two=make('div','crew-ways'),way=(key,title,sum,text)=>{const b=make('button','secondary');b.append(make('b','',title),make('strong','',money(sum)),...text.map(t=>make('small','',t)));b.setAttribute('aria-pressed',String(mode===key));b.onclick=()=>{ticketsWith=key;showTickets()};two.append(b)},each=share=>joint.crews.map(c=>c.name+' '+money(c.sum*share));
  if(joint.save){way('own','Each crew for itself',joint.apart,each(1));way('all','All crews together',joint.together,['You save '+money(joint.save),...each(joint.together/joint.apart)]);box.append(two)}
  else line('Each crew for itself: '+each(1).join(', ')+'. Buying together is not cheaper here.');
  joint.crews.filter(c=>c.miss?.length).forEach(c=>line(c.name+' '+(c.miss.length>3?'does not go to '+c.miss.length+' of these places':'does not go to '+names2(c.miss))+', so it is not counted there.'));
 }
 const guess=otherCrews().filter(c=>c.guess&&joint.crews.some(j=>j.name===c.name));if(guess.length)line(guess.map(c=>c.name+' is counted as '+groupWords(c.people)).join(', ')+': that is how many of them have the app. When they say who is going, children count too.');
 if(joint.lost.length){line('To count '+names(joint.lost)+' too, ask for prices again: '+'they have people of other ages.')}
 if(joint.quiet.length)line(names(joint.quiet)+(joint.quiet.length>1?' have':' has')+' not said yet how many they are.');
 if(mine?.speak){const now=JSON.stringify(sortPeople(set.people)),same=told&&JSON.stringify(sortPeople(told))===now,b=make('button','link',told?same?'Stop showing our group to the other crews':'Tell the other crews that our group has changed':'Tell the other crews who we are: '+groupWords(set.people));b.onclick=async()=>{b.disabled=true;await window.lwTellCrew(same?null:set.people);showTickets()};box.append(b,make('div','note','They see only these numbers and ages, no names.'))}
 root.append(box);
}
function resumeTickets(){const ask=readTicketsAsk();if(manualAI()&&ask?.copied&&Date.now()-ask.at<3*HOUR&&ask.keys.some(k=>ticketStops().some(s=>placeKey(s)===k))&&!document.body.classList.contains('simple'))openTickets()}
function showTickets(){
 const root=document.getElementById('ticketsCard'),old=document.getElementById('ticketsText')?.value||'',make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;if(tag==='button')e.type='button';return e},set=ticketsOf();root.replaceChildren();
 if(!ticketStops().length&&!filesHere().length){root.append(make('div','note','No places to visit are left on this walk.'));return}
 if(!ticketsHave&&ticketDraft){ticketShelf(root,make);return}
 if(!set||ticketsAgain){if(!set){ticketShelf(root,make);root.append(make('h3','ticket-part','What to buy'))}ticketForm(root,make,old,set);return}
 if(ticketsHave){ticketHaveForm(root,make,set);return}
 void askRates(set.currency);const both=(node,v)=>{const own=ownMoney(v,set);if(own)node.append(make('small','own-money',own));return node};
 const joint=crewSums(set),mode=joint?.save?ticketsWith||'all':'own',jointly=mode==='all',shown=jointly?joint.merged:set,any=hasBought(set),r=jointly?joint.joint:ticketSums(set),money=v=>moneyText(v,set.currency),site=(url,text)=>{const u=guideLink(url),a=make(u?'a':'span','guide-source',u?(text||u.hostname.replace(/^www\./,''))+' ↗':'No source');if(u)externalLink(a,u.href);return a};
 const ask=()=>{ticketsCheck=false;if(readTicketsAsk()?.check)localStorage.removeItem('lw-tickets-ask');ticketsAgain=true;showTickets()},head=make('div','ticket-group'),change=make('button','link','Change');head.append(make('span','',groupWords(set.people)),change);change.onclick=ask;root.append(head);
 if(set.made!==dayKey()){const old=make('div','ticket-old'),again=make('button','link','Check again');old.append(make('span','','Prices are from '+new Date(set.made+'T12:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'long'})+'. They may have changed.'),again);again.onclick=ask;root.append(old)}
 const doubt=[...new Set(r.best.rows.filter(w=>!w.x.ride&&!w.owned.every(Boolean)&&w.x.info.check).map(w=>w.x.name))];
 crewPart(root,make,set,joint,mode,money);
 const passes=r.buy.filter(b=>b.p.covers.length||b.p.partly.length),sum=make('div','ticket-sum');
 sum.append(make('b','',doubt.length?'Check the prices first':passes.length?'Take '+[...new Set(passes.map(b=>b.p.name))].join(' and '):any?r.best.sum<.005?'Everything is bought':'Buy the rest one by one':set.passes.length?'A pass does not pay off here':jointly?'Buy these tickets together':'Buy tickets one by one'),make('span','ticket-total',r.best.sum<.005?any?'Nothing more to pay':'Free':'About '+money(r.best.sum)+(any?' still to pay':' in all')),...(ownMoney(r.best.sum,set)?[make('span','ticket-total',ownMoney(r.best.sum,set))]:[]),make('span','',doubt.length?aiName()+' is not sure about '+names2(doubt)+', so the best choice can still change.':passes.length?'You save about '+money(r.saved)+' against single tickets.':any?'What you have is not counted again.':r.others.length?'You would pay about '+money(r.others[0].more)+' more with '+r.others[0].p.name+(shown.people.reduce((a,p)=>a+p.count,0)>1?' for everyone.':'.'):jointly?'All crews pay less this way.':'Single tickets are the cheapest way.'));{const w=set.way?wayState(set).chosen:null;if(w&&!w.missing&&!w.gaps&&w.sum>.005&&!jointly)sum.append(make('span','ticket-total','With the way there and back: about '+money(r.best.sum+w.sum)))}if(!joint?.save||passes.length||any||doubt.length)root.append(sum);
 if(manualAI()&&set.raw&&r.best.sum>.005){const look=make('button',doubt.length?'':'secondary',set.checked?'Check again with ChatGPT':'Check with ChatGPT');look.id='ticketsCheck';look.onclick=()=>{ticketsCheck=true;ticketsAgain=true;ticketsSaid='';showTickets();document.querySelector('#ticketsSheet .drop-box').scrollTop=0};root.append(look,make('div','note',set.checked?'These prices were checked a second time.':'A second look finds wrong prices before you pay.'))}
 const got=make('div','ticket-got'),edit=make('button',any?'link':'secondary',any?'Change':'We have some tickets already');edit.id='ticketsHave';edit.onclick=()=>{ticketsHave=true;showTickets()};
 if(any){const list=[...(set.have||[]).map(h=>{const from=passStart(h),end=from?passEnd(h.o,from):null,who=h.who.length<set.people.length?' for '+groupWords(set.people.filter(p=>h.who.includes(p.type))):'';return passName(h.p,h.o)+who+(end?end<Date.now()?', over':Number.isFinite(end)?', until '+dayWords(dayOfMs(end))+' '+hourText(end):'':', not used yet')}),...ticketStops().filter(s=>set.paid?.[placeKey(s)]).map(s=>s.name)],words=make('span');words.append(make('b','','You have'),...list.map(t=>make('small','',t)));got.append(words,edit);root.append(got)}
 const mineFirst=!!filesHere().length||ticketDraft;if(mineFirst)ticketShelf(root,make);
 wayPart(root,make,set,money,ask);
 const list=buyList(shown,r);if(list.length)root.append(make('h3','buy-title',jointly?'Buy this for all crews':'Buy this'));let day='';const many=new Set(r.visits.map(v=>v.date)).size>1;
 // Two lines each: the number of the stop leads to it on the route, the words open the prices, and Buy leads to the seller.
 list.forEach(b=>{const id=b.key||b.name,s=b.key&&stops.find(s=>placeKey(s)===b.key),box=make('div','buy-card'),pin=make(s?'button':'span','buy-pin',s?String(stopNumber(s)):''),words=make('button','buy-words'),more=make('div','buy-more');if(b.key)box.dataset.key=b.key;
  if(s){pin.setAttribute('aria-label','Show '+b.name+' on the route');pin.onclick=()=>stopOnRoute(s)}else{pin.classList.add('pass');pin.setAttribute('aria-hidden','true')}
  words.append(make('b','',b.name),make('span','',buyWords(b)));words.setAttribute('aria-expanded',String(buyOpen.has(id)));more.hidden=!buyOpen.has(id);words.onclick=()=>{more.hidden=!more.hidden;more.hidden?buyOpen.delete(id):buyOpen.add(id);words.setAttribute('aria-expanded',String(!more.hidden))};
  const rows=make('ul','buy-lines');b.lines.forEach(l=>{const li=make('li');li.append(make('span','',lineWords(l)),make('span','',l.each===null?'price not found':!l.each?'free':money(l.each)+(l.count>1?' each':'')));rows.append(li)});if(b.lines.length)more.append(rows);
  if(b.check)more.append(make('span','buy-check',b.check));
  if(b.tickets&&(b.tickets.length>1||b.tickets[0]?.offers.length>1))b.tickets.forEach((t,n)=>{
   const now=t.offers[t.pick],box=make('div','buy-ticket'),head=make('div','buy-part'),offers=make('div','buy-offers');
   if(b.tickets.length>1){head.append(make('b','',t.name||b.name),buyLink({name:t.name||b.name,buy:now.buy,source:now.source},make));box.append(head)}
   t.offers.forEach((o,i)=>{const pick=make('button','');pick.append(make('span','',o.name||'Ticket'),make('strong','',o.cost===null?'no price':o.cost?money(o.cost):'free'),...(o.best&&t.offers.length>1?[make('small','','Recommended')]:[]));pick.setAttribute('aria-pressed',String(i===t.pick));pick.onclick=()=>pickOffer(b.key,n,i);offers.append(pick)});
   box.append(offers);if(now.why)box.append(make('span','note',now.why));more.append(box)});
  const own=b.unknown?'':ownMoney(b.cost,set);more.append(make('span','',(b.unknown?b.cost?'Over '+money(b.cost)+' in all':'Price not found':money(b.cost)+' in all')+(own?', '+own:'')+'.'));
  if(b.date)more.append(make('span','',dayWords(b.date)+(b.at?', '+hourText(b.at):'')+'.'));if(b.reduced)more.append(make('span','note',(b.lines.length?'The rest of you':'All of you')+' pay less with the pass: show it at the ticket office.'));
  if(b.pass&&(b.pass.o.unit==='hours'||b.pass.o.unit==='days')){const low=w=>w.replace(/^(Today|Tomorrow)$/,x=>x.toLowerCase()),p=b.pass;more.append(make('span','','Start it '+low(dayWords(dayOfMs(p.from)))+(p.o.unit==='hours'?' at about '+hourText(p.from)+'. It ends '+low(dayWords(dayOfMs(p.until)))+' at '+hourText(p.until)+'.':'.')))}
  const note=[b.inPass,b.why,b.pass?b.pass.p.note:b.note].filter(Boolean).map(t=>t.replace(/\.$/,'')).join('. ');if(note)more.append(make('span','note',note+(note.endsWith('…')?'':'.')));
  if(!b.ride){const mine=make('button','secondary','We have it');mine.onclick=()=>{if(b.pass){const p=[...set.passes,...set.transport].find(p=>p.name===b.pass.p.name&&p.options.some(o=>productKey(p,o)===productKey(b.pass.p,b.pass.o)))||b.pass.p,types=set.people.map(p=>p.type),who=b.pass.who.filter(w=>!w.other).map(w=>w.type).filter(t=>types.includes(t));setHave(set,p,p.options.find(o=>productKey(p,o)===productKey(b.pass.p,b.pass.o))||b.pass.o,who.length?who:types)}else set.paid={...set.paid,[b.key]:true};keepTickets(set)};more.append(mine)}
  box.append(pin,words);if(!b.ride||guideLink(b.source)){const go=buyLink(b,make);if(b.tickets?.length>1)go.onclick=()=>words.click();box.append(go)}box.append(more);root.append(box)});
 if(!any)root.append(edit);if(!mineFirst)ticketShelf(root,make);
 if(r.tips.length){const box=make('div','ticket-tips');box.append(make('h3','','Cheaper like this'));r.tips.forEach(t=>{const row=make('div','ticket-row');row.append(make('span','',t.text),make('strong','','−'+money(t.save)));box.append(row)});root.append(box)}
 const rest=make('div','ticket-places');rest.append(make('h3','','Nothing to buy here'));
 r.best.rows.filter(row=>!row.x.ride&&!list.some(b=>b.key===row.x.key)).forEach(row=>{const v=row.x;if(many&&v.date!==day)rest.append(make('div','ticket-day',dayWords(day=v.date)));const line=make('div','ticket-row'),name=make('span','',v.name),small=make('small'),all=row.covered.every(Boolean),some=row.covered.some(Boolean);
  const cheap=v.info.cheaper.find(c=>fitsCheaper(c,v)&&!all);small.textContent=[some&&!all?'In the pass for '+groupWords(shown.people.filter((_,i)=>row.covered[i])):'',row.family.map(familyWords).filter((t,i,all)=>all.indexOf(t)===i).map(t=>row.family.length>1?row.family.filter(f=>familyWords(f)===t).length+' × '+t[0].toLowerCase()+t.slice(1):t).join('. '),cheap?.why||'',v.info.note].filter(Boolean).map(t=>t.replace(/\.$/,'')).join('. ');name.append(small);if(!all&&(v.info.buy||v.info.source))name.append(site(v.info.buy||v.info.source));
  line.append(name,both(make('strong',all?'in-pass':'',all?row.owned.every(Boolean)?'You have it':'In the pass':row.unknown?row.price?'over '+money(row.price):'Price not found':row.price?money(row.price):'Free'),all?0:row.price));rest.append(line)});
 const ridesCost=r.best.rows.filter(row=>row.x.ride).reduce((a,x)=>a+x.price,0);if(!ridesCost&&r.items.some(x=>x.ride)&&!r.buy.some(b=>!b.p.covers.length&&!b.p.partly.length)){const line=make('div','ticket-row');line.append(make('span','','City transport'),both(make('strong',ridesCost?'':'in-pass',ridesCost?money(ridesCost):r.best.rows.filter(w=>w.x.ride).every(w=>w.owned.every(Boolean))?'You have it':'In the pass'),ridesCost));rest.append(line)}if(rest.children.length>1)root.append(rest);
 if(r.others.length||r.saved>.5){const box=make('div','ticket-other');box.append(make('h3','','Not worth it for you'));if(r.saved>.5){const row=make('div','ticket-row');row.append(make('span','','Every ticket on its own'),make('strong','','+'+money(r.saved)));box.append(row)}r.others.slice(0,5).forEach(x=>{const row=make('div','ticket-row');row.append(make('span','',x.p.name+', '+lengthWords(x.o)),make('strong','','+'+money(x.more)));box.append(row)});root.append(box)}
 if(set.discounts.length){const box=make('div','ticket-other');box.append(make('h3','','Discounts and vouchers'));set.discounts.forEach(d=>{const row=make('div','ticket-text',d.text+' ');if(d.source)row.append(site(d.source));box.append(row)});root.append(box)}
 if(r.missing.length)root.append(make('div','note','Not checked yet: '+r.missing.map(s=>s.name).join(', ')+'.'));
 const unknown=r.best.rows.filter(x=>!x.x.ride&&x.unknown);if(unknown.length)root.append(make('div','note','Not in the sum, no price found: '+unknown.map(x=>x.x.name).join(', ')+'.'));
 const again=make('button','secondary','Ask for prices again');again.onclick=ask;root.append(currencyLine(make,set),make('div','note',set.demo?DEMO_PRICES:aiName()+' found these prices on '+new Date(set.made+'T12:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'long'})+'. They can be wrong: check them on the official site before you pay.'),anyAI()?again:'');
}
// One list to tick: passes, tickets for city transport and places. When a pass began is asked only for what is ticked.
function ticketHaveForm(root,make,set){
 const tick=(text,on,change)=>{const l=make('label','idea-tick'),i=make('input');i.type='checkbox';i.checked=on;i.onchange=()=>change(i.checked);l.append(i,make('span','',text));return l},types=set.people.map(p=>p.type),part=name=>root.append(make('h3','',name));
 const products=[...set.passes,...set.transport].flatMap(p=>p.options.map(o=>({p,o})));(set.have||[]).forEach(h=>{if(!products.some(x=>productKey(x.p,x.o)===productKey(h.p,h.o)))products.unshift(h)});
 root.append(make('div','note','Tick what you have. It is not counted again on any day.'));
 if(products.length)part('Passes');products.forEach(({p,o})=>{const mine=(set.have||[]).find(h=>productKey(h.p,h.o)===productKey(p,o)),row=make('div','ticket-tick');row.append(tick(passName(p,o),!!mine,on=>{setHave(set,p,o,on?types:[]);keepTickets(set)}));
  if(mine){const more=make('div','ticket-mine');if(types.length>1)set.people.forEach(who=>more.append(tick(groupWords([who]),mine.who.includes(who.type),on=>{setHave(set,p,o,on?types.filter(t=>t===who.type||mine.who.includes(t)):mine.who.filter(t=>t!==who.type));keepTickets(set)})));
   const from=make('label','','First used'),time=make('input'),start=passStart(mine);time.type='datetime-local';time.value=start?localStamp(start):'';time.onchange=()=>{const ms=Date.parse(time.value);mine.from=Number.isFinite(ms)?ms:null;keepTickets(set)};from.append(time);more.append(from,make('div','note','Leave it empty when it is not used yet.'));row.append(more)}root.append(row)});
 part('Tickets for places');ticketStops().filter(s=>(p=>p&&(p.prices.some(v=>v!==0)||familyTickets(p).length))(set.places[placeKey(s)])).forEach(s=>{const key=placeKey(s),row=make('div','ticket-tick');row.append(tick(s.name,!!set.paid?.[key],on=>{set.paid={...set.paid};if(on)set.paid[key]=true;else delete set.paid[key];keepTickets(set)}));root.append(row)});
 const done=make('button','','Done');done.id='ticketsDone';done.onclick=()=>{ticketsHave=false;showTickets();document.querySelector('#ticketsSheet .drop-box').scrollTop=0};root.append(done);
}
let ticketsCheck=false;
function ticketForm(root,make,old,set){
 const g=ticketGroup(),keep=()=>{localStorage.setItem('lw-ticket-group',JSON.stringify(g));const a=readTicketsAsk();if(a)localStorage.removeItem('lw-tickets-ask');ticketsSaid='';showTickets()},list=ticketStops(),people=ticketPeople(g),ask=readTicketsAsk(),again=manualAI()&&set?.raw&&(ticketsCheck||ask?.check)?set:null,asked=!!ask?.copied&&!!ask.check===!!again;
 const step=(name,n,minus,plus,max=9)=>{const row=make('div','ticket-step'),less=make('button','secondary','−'),more=make('button','secondary','+');less.setAttribute('aria-label','Fewer: '+name);more.setAttribute('aria-label','More: '+name);less.disabled=!n;more.disabled=n>=max;less.onclick=()=>{minus();keep()};more.onclick=()=>{plus();keep()};row.append(make('span','',name),less,make('b','',String(n)),more);return row};
 if(again)root.append(make('h3','','Check with ChatGPT'),make('div','note','ChatGPT looks at all these prices again and corrects them. Start a new chat for it: then it does not simply agree with itself.'));
 else{root.append(make('div','note','What to buy for your '+list.length+(list.length===1?' place':' places')+', and what not: single tickets, passes, free hours and discounts.'),make('h4','','Who is going?'));
 [['adult','Adults'],['student','Students'],['senior','Over 65']].forEach(([k,name])=>root.append(step(name,g[k],()=>g[k]--,()=>g[k]++)));root.append(step('Children',g.child.length,()=>g.child.pop(),()=>g.child.push(10),6));
 if(g.child.length){const ages=make('div','ticket-ages');g.child.forEach((age,i)=>{const l=make('label','','Age '),s=make('select');s.setAttribute('aria-label','Age of child '+(i+1));for(let a=0;a<18;a++){const o=make('option','',a?String(a):'under 1');o.value=a;o.selected=a===age;s.append(o)}s.onchange=()=>{g.child[i]=Number(s.value);keep()};l.append(s);ages.append(l)});root.append(ages)}
 const ride=make('label','idea-tick'),tick=make('input');tick.type='checkbox';tick.checked=g.ride;tick.onchange=()=>{g.ride=tick.checked;keep()};ride.append(tick,make('span','','We use city transport'));root.append(ride);
 if(wayDays().some(d=>!d.car&&!d.here)){const want=make('label','idea-tick'),on=make('input');on.type='checkbox';on.checked=!savedMeta().noWay;on.onchange=()=>{setMeta({noWay:on.checked?undefined:true});keep();showTrain()};want.append(on,make('span','','Tickets to get there and back'));root.append(want);if(on.checked)root.append(fromPart(make));if(on.checked&&wayFarHome())root.append(make('div','note','That is too far for one day. Say where you stay.'))}
 if(!homeCurrency()){const own=make('div','ticket-money'),ownLabel=make('label','','Your currency ');ownLabel.append(currencyPick(make,keep));own.append(ownLabel,make('small','','Prices are shown in the local currency and in yours.'));root.append(own)}}
 if(!manualAI()){(demoPlan()?ticketsInApp:pricesInApp)(root,make,list,people,g,set);return}
 const copy=make('a','button'+(asked?' secondary':''),'1. Copy and open ChatGPT'),paste=make('button',asked?'':'secondary','2. Paste the answer'),said=make('div','note',ticketsSaid);copy.id='ticketsCopy';paste.id='ticketsPaste';said.setAttribute('role','status');externalLink(copy,'https://chatgpt.com/');
 copy.onclick=e=>{if(!again&&!people.length){e.preventDefault();ticketsSaid='Add at least one person.';showTickets();return}const more=otherTypes(people),trips=wayTrips(),text=again?checkPrompt(again):ticketsPrompt(list,[...people,...more.map(type=>({type,count:1}))],g.ride),done='The question is copied. Paste it in ChatGPT and send it.';localStorage.setItem('lw-tickets-ask',JSON.stringify(again?{...again.ask,question:again.question,at:Date.now(),check:true,copied:true}:{at:Date.now(),question:text,keys:list.map(placeKey),people,more,ride:g.ride,...(trips.length?{way:{from:homeFrom(),trips:trips.map(t=>({to:{name:wayPlace(t.out.to),lat:t.out.to.lat,lon:t.out.to.lon},back:{name:wayPlace(t.back.from),lat:t.back.from.lat,lon:t.back.from.lon}}))}}:{}),copied:true}));
  if(copyNow(text)){ticketsSaid=done;setTimeout(showTickets,300);return}e.preventDefault();navigator.clipboard?.writeText(text).then(()=>{ticketsSaid=done;showTickets()}).catch(()=>{ticketsSaid='Could not copy the question. Tap the button again.';showTickets()})};
 paste.onclick=async()=>{let text='';try{text=await navigator.clipboard.readText()}catch(e){ticketsByHand=true;ticketsSaid='Paste the answer into the field.';showTickets();return}if(!text.trim()){ticketsSaid='Nothing is copied yet. In ChatGPT tap Copy on the answer, then come back.';showTickets();return}takeTickets(text)};
 root.append(copy,paste);if(ticketsByHand){const field=make('textarea'),use=make('button','','Use this answer');field.id='ticketsText';field.rows=4;field.value=old;field.placeholder='Paste the answer here';field.setAttribute('aria-label','Answer from ChatGPT');use.onclick=()=>takeTickets(field.value);root.append(field,use)}
 root.append(said,chatHelp());if(set){const back=make('button','link','Back to the tickets');back.onclick=()=>{localStorage.removeItem('lw-tickets-ask');ticketsAgain=false;ticketsCheck=false;ticketsSaid='';showTickets()};root.append(back)}
}
// ---- The tickets themselves: a photo, a screenshot or a PDF, kept on this phone only. ----
// The code is found once, when a ticket is added, and then shown large from the picture itself, also without a connection.
let ticketFiles=[],ticketDraft=null,codeSaid='',codeLock=null;
const ticketBase=()=>new Promise((done,fail)=>{const ask=indexedDB.open('any-walks-tickets'+(LW_CONFIG.store&&'-trial'),1);ask.onupgradeneeded=()=>ask.result.createObjectStore('files',{keyPath:'id'});ask.onsuccess=()=>done(ask.result);ask.onerror=()=>fail(ask.error)});
async function ticketStore(mode,work){const db=await ticketBase();try{return await new Promise((done,fail)=>{const t=db.transaction('files',mode),ask=work(t.objectStore('files'));t.oncomplete=()=>done(ask?.result);t.onerror=t.onabort=()=>fail(t.error||Error('The phone could not keep it.'))})}finally{db.close()}}
// Another account on the same phone does not see these tickets.
function ticketOwner(){try{return JSON.parse(localStorage.getItem('sb-'+new URL(LW_CONFIG.url).hostname.split('.')[0]+'-auth-token'))?.user?.id||''}catch(e){return ''}}
async function loadTicketFiles(){try{ticketFiles=(await ticketStore('readonly',s=>s.getAll())||[]).sort((a,b)=>a.at-b.at)}catch(e){ticketFiles=[]}if(ticketFiles.length){render();showReady()}}
const ticketsLoaded=new Promise(done=>addEventListener('load',()=>void loadTicketFiles().then(done)));
// Who sees a ticket: on a trip our crew or all crews, on a saved walk everyone who walks it. A place of our own is never shown to the other crews.
function ticketScope(key){const at=window.lwWalkIds?.()||{},s=stops.find(s=>placeKey(s)===key);return{trip:at.trip||null,route:at.trip?null:at.route||null,choices:at.trip?s?.tripOwn?['crew','me']:['crew','all','me']:at.route?['all','me']:['me']}}
const ticketUntil=()=>savedMeta().date?addDays(ticketDates(stops.filter(s=>!baseKind(s))).at(-1),7):null;
async function putTicketFile(f){await ticketStore('readwrite',s=>s.put(f));const i=ticketFiles.findIndex(x=>x.id===f.id);if(i<0)ticketFiles.push(f);else ticketFiles[i]=f}
// A mark is made here at once and goes to the others when there is a connection.
async function markTicket(f,i,change){const was=f.marks?.[i]||{},now={...was};if('who' in change){delete now.who;if(change.who)now.who=change.who}if('used' in change){delete now.used;if(change.used)now.used=Date.now()}f.marks={...f.marks,[i]:now};if(f.cloud)f.todo={...f.todo,[i]:{...f.todo?.[i],...change}};try{await putTicketFile(f)}catch(e){}void window.lwSyncTickets?.()}
const myTicketFiles=()=>{const me=ticketOwner();return ticketFiles.filter(f=>!f.owner||f.owner===me)};
// A ticket is for one place, for a pass, or for the whole trip.
function filesFor(s){
 if(!s||baseKind(s))return [];const key=placeKey(s),mine=myTicketFiles();if(!mine.length)return [];const set=ticketsOf(),passes=[...(set?.have||[]),...(set?.passes||[]).flatMap(p=>p.options.map(o=>({p,o})))].filter(h=>h.p.covers.includes(key)||h.p.partly.some(x=>x.key===key)).map(h=>'pass|'+productKey(h.p,h.o));
 return [...mine.filter(f=>f.for===key),...mine.filter(f=>passes.includes(f.for)||tripFile(f))];
}
const tripFile=f=>f.for==='all'&&(!f.city||f.city===(savedMeta().city||''));
function filesHere(){const keys=stops.map(placeKey),set=ticketsOf(),passes=set?[...(set.have||[]),...[...set.passes,...set.transport].flatMap(p=>p.options.map(o=>({p,o})))].map(h=>'pass|'+productKey(h.p,h.o)):[];return myTicketFiles().filter(f=>tripFile(f)||keys.includes(f.for)||passes.includes(f.for))}
// Gives a function that finds every code on a picture: where it is and what it says.
let codeReader=null;
const readCodes=()=>codeReader||=(async()=>{
 const sorry=()=>Error('Adding a ticket needs a connection. Showing it does not.');if(!window.ZXingWASM)await new Promise((done,fail)=>{const e=document.createElement('script');e.src='lib/zxing.js';e.onload=done;e.onerror=()=>{e.remove();fail(sorry())};document.head.append(e)});
 const got=await fetch('lib/zxing.wasm').catch(()=>null);if(!got?.ok)throw sorry();ZXingWASM.prepareZXingModule({overrides:{wasmBinary:await got.arrayBuffer()}});
 return picture=>ZXingWASM.readBarcodes(picture,{formats:['QRCode','MicroQRCode','Aztec','DataMatrix','PDF417','Code128'],tryHarder:true,maxNumberOfSymbols:12});
})().catch(e=>{codeReader=null;throw e});
const canvasOf=(w,h)=>{const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));return c},blobOf=(c,type='image/jpeg')=>new Promise((done,fail)=>c.toBlob(b=>b?done(b):fail(Error('This picture could not be opened.')),type,.92));
const pictureOf=blob=>new Promise((done,fail)=>{const url=URL.createObjectURL(blob),i=new Image();i.onload=()=>{done(i);setTimeout(()=>URL.revokeObjectURL(url),30000)};i.onerror=()=>{URL.revokeObjectURL(url);fail(Error('This picture could not be opened.'))};i.src=url});
async function findCodes(canvas){
 const read=await readCodes();await pause(0);const list=await read(canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height)),found=list.filter(c=>c.isValid!==false&&c.position).map(({position:l})=>{
  const p=[l.topLeft,l.topRight,l.bottomLeft,l.bottomRight],x=Math.min(...p.map(q=>q.x)),w=Math.max(...p.map(q=>q.x))-x;let y=Math.min(...p.map(q=>q.y)),h=Math.max(...p.map(q=>q.y))-y;
  // Of a code made of lines sometimes only one line is given.
  if(h<w*.25){y-=(w*.25-h)/2;h=w*.25}y=Math.max(0,y);return{x,y,w,h:Math.min(h,canvas.height-y)}}).filter(c=>c.w>8&&c.h>8);
 return found.sort((a,b)=>Math.abs(a.y-b.y)>Math.min(a.h,b.h)/2?a.y-b.y:a.x-b.x);
}
async function readTicketPicture(file){const i=await pictureOf(file),k=Math.min(1,2200/Math.max(i.naturalWidth,i.naturalHeight)),c=canvasOf(i.naturalWidth*k,i.naturalHeight*k),g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(i,0,0,c.width,c.height);return [{blob:await blobOf(c),codes:await findCodes(c)}]}
// A PDF becomes pictures of its pages: only those with a code, or the first ones when no page has any.
async function readTicketPdf(file){
 let lib;try{lib=await import(new URL('lib/pdf.js',document.baseURI).href)}catch(e){throw Error('Adding a PDF needs a connection. Showing a ticket does not.')}
 lib.GlobalWorkerOptions.workerSrc=new URL('lib/pdf.worker.js',document.baseURI).href;const task=lib.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false,useSystemFonts:true,enableXfa:false}),pages=[];
 try{const doc=await task.promise;for(let n=1;n<=Math.min(doc.numPages,12);n++){const page=await doc.getPage(n),one=page.getViewport({scale:1}),view=page.getViewport({scale:Math.min(4,1500/Math.max(1,one.width),2600/Math.max(1,one.height))}),c=canvasOf(view.width,view.height);await page.render({canvasContext:c.getContext('2d',{willReadFrequently:true}),viewport:view,background:'#fff'}).promise;pages.push({blob:await blobOf(c),codes:await findCodes(c)})}}
 catch(e){throw Error(e?.name==='PasswordException'?'This PDF has a password. Take a screenshot of the ticket instead.':'This PDF could not be opened. Take a screenshot of the ticket instead.')}finally{void task.destroy()}
 const with_=pages.filter(p=>p.codes.length);return with_.length?with_:pages.slice(0,3);
}
async function takeTicketFiles(list,to=''){
 const files=[...list].slice(0,10);if(!files.length||ticketDraft?.busy)return;codeSaid='';ticketDraft={busy:true,pages:[]};showTickets();const bad=[];
 for(const f of files){try{const pdf=f.type==='application/pdf'||/\.pdf$/i.test(f.name);ticketDraft.pages.push(...await(pdf?readTicketPdf(f):readTicketPicture(f)))}catch(e){bad.push(e?.message||'This file could not be opened.')}}
 const pages=ticketDraft.pages;codeSaid=[...new Set(bad)].join(' ');ticketDraft=pages.length?{pages}:null;if(ticketDraft&&to){await keepTicketFiles(to);return}showTickets();
}
async function keepTicketFiles(to){
 const pages=ticketDraft?.pages||[],at=Date.now(),scope=ticketScope(to.key),seen=scope.choices.includes(ticketDraft?.seen)?ticketDraft.seen:scope.choices[0],rows=pages.map((p,i)=>({cloud:crypto.randomUUID?.()||'',send:true,seen,trip:scope.trip,route:scope.route,until:ticketUntil(),marks:{},id:at.toString(36)+i+Math.random().toString(36).slice(2,7),at:at+i,owner:ticketOwner(),for:to.key,name:to.name,city:savedMeta().city||'',blob:p.blob,codes:p.codes}));
 try{await ticketStore('readwrite',s=>{rows.forEach(r=>s.put(r))});void navigator.storage?.persist?.()}catch(e){codeSaid='The phone could not keep it: there may be no room left.';showTickets();return}
 ticketFiles.push(...rows);ticketDraft=null;void window.lwSyncTickets?.();const set=ticketsOf();
 // Whoever has the ticket has paid for it.
 if(set&&to.pass)setHave(set,to.pass.p,to.pass.o,(set.have||[]).find(h=>productKey(h.p,h.o)===productKey(to.pass.p,to.pass.o))?.who||set.people.map(p=>p.type));else if(set?.places[to.key])set.paid={...set.paid,[to.key]:true};
 if(set)keepTickets(set);else{showTickets();showReady();render()}
}
const readList=key=>{try{const l=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(l)?l:[]}catch(e){return []}};
async function dropTicketFile(id){const f=ticketFiles.find(x=>x.id===id);if(f?.cloud&&f.mine!==false)localStorage.setItem('lw-tickets-gone',JSON.stringify([...readList('lw-tickets-gone'),f.cloud]));try{await ticketStore('readwrite',s=>s.delete(id))}catch(e){return false}ticketFiles=ticketFiles.filter(f=>f.id!==id);showTickets();showReady();render();void window.lwSyncTickets?.();return true}
// The part of the sheet about the tickets we hold in our hands.
function ticketShelf(root,make){
 const box=make('div','ticket-shelf'),files=filesHere(),names=[...new Set(files.map(f=>f.for))],pick=make('label','button secondary ticket-add'),input=make('input');
 if(ticketDraft?.busy){const wait=make('div','note','Looking for the codes…');wait.setAttribute('role','status');box.append(make('h3','','Your tickets'),wait);root.append(box);return true}
 if(ticketDraft){
  const n=codeCount(ticketDraft.pages),none=ticketDraft.pages.every(p=>!p.codes.length),set=ticketsOf(),list=make('div','ticket-for'),put=(name,to)=>{const b=make('button','how-option');b.append(make('span','',name));b.onclick=()=>void keepTicketFiles({name,...to});list.append(b)},cancel=make('button','link','Cancel');
  const first=[...(set?.have||[]),...(set?.passes||[]).flatMap(p=>p.options.map(o=>({p,o})))].filter((h,i,all)=>all.findIndex(x=>productKey(x.p,x.o)===productKey(h.p,h.o))===i);
  ticketStops().forEach(s=>put(s.name,{key:placeKey(s)}));first.forEach(h=>put(passName(h.p,h.o),{key:'pass|'+productKey(h.p,h.o),pass:h}));if(!first.length)put('A pass for the whole trip',{key:'all'});
  cancel.onclick=()=>{ticketDraft=null;codeSaid='';showTickets()};
  const scope=ticketScope(''),who=make('div','ticket-who');if(!scope.choices.includes(ticketDraft.seen))ticketDraft.seen=scope.choices[0];if(scope.choices.length>1){who.setAttribute('role','group');who.setAttribute('aria-label','Who sees it');scope.choices.forEach(c=>{const b=make('button','secondary',seenWords(c,scope.trip));b.setAttribute('aria-pressed',String(ticketDraft.seen===c));b.onclick=()=>{ticketDraft.seen=c;showTickets()};who.append(b)})}
  box.append(make('h3','','What is this ticket for?'),make('div','note',none?'No code found, so the whole ticket will be shown.':n===1?'1 code found.':n+' codes found.'));if(codeSaid)box.append(make('div','note',codeSaid));if(scope.choices.length>1)box.append(make('b','','Who sees it?'),who,make('b','','It is for'));else box.append(make('div','note','Only you will see it. To show it to the others, save this walk first.'));box.append(list,cancel);root.append(box);return true;
 }
 box.append(make('h3','','Your tickets'));names.forEach(key=>{const own=files.filter(f=>f.for===key),n=codeCount(own),b=make('button','ticket-open'),words=make('span','',own[0].name);words.append(make('small','',own.some(f=>f.codes.length)?(n===1?'1 code':n+' codes'):n===1?'1 picture':n+' pictures'));const used=own.reduce((a,f)=>a+Object.values(f.marks||{}).filter(m=>m.used).length,0),kinds=[...new Set(own.map(f=>f.mine===false?'shared with you':f.cloud?seenWords(f.seen,f.trip):'only on this phone'))];words.lastChild.append((used?', '+used+' used':'')+'. '+kinds.map((k,i)=>i?k.toLowerCase():k[0].toUpperCase()+k.slice(1)).join(', '));b.append(words,make('b','','Show'));b.onclick=()=>openCodes(own,own[0].name);box.append(b)});
 input.type='file';input.multiple=true;input.accept='image/*,application/pdf';input.id='ticketFile';input.onchange=()=>{const list=[...input.files];input.value='';void takeTicketFiles(list)};pick.append(make('span','',names.length?'Add another ticket':'Add a ticket'),input);box.append(pick);
 const said=make('div','note',codeSaid||(names.length?'':'A photo, a screenshot or a PDF. At the entrance the code opens large, also without a connection.'));said.setAttribute('role','status');if(said.textContent)box.append(said);
 if(names.length)box.append(make('div','note',files.some(f=>f.cloud)?'Kept in your account too, and deleted a week after the walk. Keep the original.':'Kept only on this phone. Keep the original too.'));root.append(box);return false;
}
// ---- The codes on the whole screen, one beside the other ----
function openCodes(files,name){
 const sheet=document.getElementById('codeSheet'),row=document.getElementById('codeRow'),count=document.getElementById('codeCount'),make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;if(tag==='button')e.type='button';return e},slides=files.flatMap(f=>(f.codes.length?f.codes:[null]).map((code,n)=>({f,code,n})));void window.lwSyncTickets?.();if(!slides.length)return;
 document.getElementById('codeName').textContent=name;row.replaceChildren();let at=0;
 slides.forEach(({f,code,n},i)=>{const slide=make('div','code-slide'),mark=()=>ticketFiles.find(x=>x.id===f.id)?.marks?.[n]||{},state=make('div','code-used'),whose=make('input','code-whose'),use=make('button','secondary'),tell=()=>{const m=mark();state.hidden=!m.used;state.textContent=m.used?'Used at '+hourText(m.used):'';use.textContent=m.used?'Not used yet':'Mark as used';if(document.activeElement!==whose)whose.value=m.who||''},frame=make('div','code-frame'+(code?'':' whole'));if(slides.length>1&&files.some(x=>x.for!==files[0].for))slide.append(make('div','code-of',f.name));const tools=make('div','code-tools');whose.placeholder='Whose ticket?';whose.maxLength=40;whose.setAttribute('aria-label','Whose ticket '+(i+1)+' is');whose.onchange=()=>void markTicket(ticketFiles.find(x=>x.id===f.id)||f,n,{who:whose.value.trim()}).then(tell);whose.onkeydown=e=>{if(e.key==='Enter')whose.blur()};use.onclick=()=>void markTicket(ticketFiles.find(x=>x.id===f.id)||f,n,{used:!mark().used}).then(tell);tools.append(whose,use);tell();slide.tell=tell;slide.append(state,frame,tools);row.append(slide);
  void pictureOf(f.blob).then(pic=>{   if(!code){frame.append(pic);pic.alt='Ticket for '+f.name;return}
   // White all around: a scanner needs it. What stands next to the code on the ticket stays out.
   const side=Math.max(code.w,code.h),rim=side*.09,scale=Math.max(1,Math.round(1000/side)),c=canvasOf((code.w+rim*2)*scale,(code.h+rim*2)*scale),g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.imageSmoothingEnabled=false;const edge=side*.015,x=Math.max(0,code.x-edge),y=Math.max(0,code.y-edge),w=Math.min(pic.naturalWidth-x,code.w+edge*2),h=Math.min(pic.naturalHeight-y,code.h+edge*2);g.drawImage(pic,x,y,w,h,(rim-(code.x-x))*scale,(rim-(code.y-y))*scale,w*scale,h*scale);
   c.setAttribute('role','img');c.setAttribute('aria-label','Code '+(i+1)+' for '+f.name);frame.append(c);const more=make('button','link','Whole ticket');more.onclick=()=>{const whole=frame.classList.toggle('whole');frame.replaceChildren(whole?pic:c);pic.alt='Ticket for '+f.name;more.textContent=whole?'Only the code':'Whole ticket'};slide.append(more);
  }).catch(()=>frame.append(make('div','note','This picture could not be opened.')));
 });
 const back=document.getElementById('codeBack'),next=document.getElementById('codeNext'),put=()=>{count.textContent=slides.length>1?(at+1)+' of '+slides.length:'';back.hidden=next.hidden=slides.length<2;back.disabled=!at;next.disabled=at===slides.length-1;const f=ticketFiles.find(x=>x.id===slides[at].f.id)||slides[at].f,may=f.mine!==false,seen=document.getElementById('codeSeen'),scope=ticketScope(f.for);document.getElementById('codeDelete').hidden=!may;seen.disabled=!may;seen.textContent=!may?'Shared with you':(f.cloud?seenWords(f.seen,f.trip):'Only on this phone')+(scope.choices.length>1||f.seen!=='me'&&f.cloud?'. Change':'')},go=n=>{at=Math.max(0,Math.min(slides.length-1,n));row.scrollTo({left:at*row.clientWidth,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});put()};
 back.onclick=()=>go(at-1);next.onclick=()=>go(at+1);row.onscroll=()=>{const n=Math.round(row.scrollLeft/Math.max(1,row.clientWidth));if(n!==at&&n>=0&&n<slides.length){at=n;put()}};
 document.getElementById('codeSeen').onclick=()=>{const f=ticketFiles.find(x=>x.id===slides[at].f.id)||slides[at].f,scope=ticketScope(f.for),i=f.cloud?scope.choices.indexOf(f.seen):-1;if(f.mine===false||scope.choices.length<2&&(!f.cloud||f.seen==='me'))return;if(!f.cloud){f.cloud=crypto.randomUUID?.()||'';f.send=true;f.marks=f.marks||{}}else f.move=true;f.seen=scope.choices[(i+1)%scope.choices.length];f.trip=scope.trip;f.route=scope.route;f.until=ticketUntil();void putTicketFile(f).then(()=>{put();void window.lwSyncTickets?.()})};
 sheet.tell=()=>{[...row.children].forEach(s=>s.tell?.());put()};
 document.getElementById('codeDelete').onclick=async()=>{const f=slides[at].f,n=slides.filter(s=>s.f===f).length;if(!confirm(n>1?'Delete this ticket with its '+n+' codes'+(f.cloud&&f.seen!=='me'?' for everyone?':'?'):f.cloud&&f.seen!=='me'?'Delete this ticket for everyone?':'Delete this ticket?'))return;if(await dropTicketFile(f.id)){const left=files.filter(x=>x!==f);if(left.length)openCodes(left,name);else sheet.close()}};
 if(!sheet.open)sheet.showModal();const first=slides.findIndex(s=>!s.f.marks?.[s.n]?.used);at=Math.max(0,first);row.scrollLeft=at*row.clientWidth;put();sheet.onclose=()=>{row.replaceChildren();void codeLock?.release?.();codeLock=null};void navigator.wakeLock?.request('screen').then(l=>{if(sheet.open){void codeLock?.release?.();codeLock=l}else void l.release()}).catch(()=>{});
}
