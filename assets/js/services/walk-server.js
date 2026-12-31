// ---- The free server that knows the paths. It takes one question a second from each user, so the app asks one at a time
// and asks again when the server is busy. stale(): nobody needs the answer any more, so it is not asked at all. ----
let walkQueue=Promise.resolve(),walkAsked=0;
const pause=ms=>new Promise(done=>setTimeout(done,ms));
function askWalkServer(path,body,{signal,stale}={}){
 const ask=async()=>{
  for(let tries=0;;tries++){
   const wait=walkAsked+1100-Date.now();if(wait>0&&walkAsked)await pause(Math.min(wait,1100));
   if(signal?.aborted)throw new DOMException('Stopped','AbortError');if(stale?.())return null;
   walkAsked=Date.now();let r=null,lost=null;const late=new AbortController(),timer=setTimeout(()=>late.abort(),15000),stop=()=>late.abort();signal?.addEventListener('abort',stop,{once:true});
   try{r=await fetch('https://valhalla1.openstreetmap.de/'+path,{method:'POST',signal:late.signal,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});if(r.ok)return await r.json()}
   catch(e){if(signal?.aborted)throw e;lost=e}
   finally{clearTimeout(timer);signal?.removeEventListener('abort',stop);walkAsked=Date.now()}
   const busy=lost?navigator.onLine!==false&&lost.name!=='AbortError':r.status===429||r.status>=500;
   if(!busy||tries>=2)throw lost||Object.assign(Error('The walking times did not load.'),{status:r.status});
   await pause(1500*(tries+1));
  }
 };
 const answer=walkQueue.then(ask,ask);walkQueue=answer.catch(()=>{});return answer;
}
// Minutes on foot between all of them; a ride planned earlier counts with its own time.
// The server refuses the whole question when two places are more than 30 km apart, so far ones are left out and guessed.
async function footTimes(nodes){
 const places=nodes.map(s=>({lat:Number(s.lat),lon:Number(s.lon)}));
 if(places.some(p=>!Number.isFinite(p.lat)||!Number.isFinite(p.lon)))throw Error('One of the stops has no place on the map.');
 const near=places.map(a=>places.filter(b=>metres(a,b)<=12000)).reduce((a,b)=>b.length>a.length?b:a),missing=near.some(a=>near.some(b=>a!==b&&!pairTimes.has(pairKey(a,b))));let rough=false;
 if(missing&&near.length>1)try{
  const matrix=(await askWalkServer('sources_to_targets',{sources:near,targets:near,costing:'pedestrian',units:'kilometers'})).sources_to_targets;if(!Array.isArray(matrix))throw Error('no times');
  near.forEach((a,i)=>near.forEach((b,k)=>{const t=matrix[i]?.[k]?.time;pairTimes.set(pairKey(a,b),t!=null&&Number.isFinite(Number(t))?Number(t)/60:NaN)}));
 }catch(e){if(navigator.onLine===false)throw e;rough=true}
 const minutes=(a,b)=>{if(a===b)return 0;const ride=rideOf(nodes[a],nodes[b]);if(ride)return ride.minutes;const known=pairTimes.get(pairKey(places[a],places[b]));return known===undefined?footMinutes(nodes[a],nodes[b]):known};
 const way=nodes.map((_,a)=>nodes.map((_,b)=>minutes(a,b)));
 if(way.some(row=>row.some(Number.isNaN)))throw Error('Some of these stops cannot be reached on foot from each other.');
 way.rough=rough;return way;
}
function solveOrder(task,way){
 const {active,end,from,start,first,free,round}=task,nodes=orderNodes(task),n=active.length,startAt=start?n:-1,endAt=end?nodes.indexOf(end):-1,pinned=first?active.indexOf(first):-1;
 // One more stop at the end of a partial walk. A minute late counts as much as 500 min of walking, a closed door as 45.
 // More than an hour of waiting in one piece counts half as much again: nobody wants an empty afternoon.
 const date=(hasDays()?dayPlan.find(d=>d.n===active[0].day)?.date:savedMeta().date)||'',opened=new Date(free),since=opened.getHours()*60+opened.getMinutes(),prime=active.map(s=>hasSetTime(s)?null:bestTime(s,date));
 // An hour when a place costs more counts up to 30 min of walking: a pass that is over, or cheaper hours missed.
 if(!('tickets' in task))task.tickets=ticketClock(active,date);const costs=new Map(),costAt=(i,min)=>{if(!task.tickets?.[i])return null;const m=Math.round(min),key=i*10000+m;if(!costs.has(key))costs.set(key,task.tickets[i](free+(task.shift||0)+m*MIN));return costs.get(key)};
 const doors=new Map(),shutAt=(i,min)=>{const m=Math.round(min),key=i*10000+m;if(!doors.has(key))doors.set(key,hoursTrouble(active[i],free+m*MIN,date)?1:0);return doors.get(key)};
 // The set times still ahead: free time before one of them can be spent on waiting for the best hour of a place.
 const setMin=active.map(s=>hasSetTime(s)&&s.lateOff!==dayKey()?(clockMs(s.arrivalTime)-free)/MIN:null);
 const waits=(w,i,eta,stay)=>{
  const wait=prime[i]?prime[i].from-since-eta:0;if(!(wait>0&&wait<=BEST_WAIT))return 0;let next=-1;setMin.forEach((t,k)=>{if(t!==null&&!(w.seen&2**k)&&(next<0||t<setMin[next]))next=k});
  return next>=0&&eta+wait+stay+way[i][next]<=setMin[next]&&!shutAt(i,eta+wait)?wait:0;
 };
 // The main stops of a tour stay in the order they have now: a story goes on from one to the next.
 const chain=active.map(s=>toldNeeded(s));
 const step=(w,i)=>{
  const s=active[i],leg=w.at<0?0:way[w.at][i],eta=w.time+leg,set=setMin[i],stay=from?.current===s?0:stayMinutes(s),begin=set===null?eta+(from?.current===s?0:waits(w,i,eta,stay)):Math.max(eta,set);
  // A meal more than 45 min away from its hour counts a little, so that lunch is not at ten.
  const meal=set===null&&isMeal(s)?mealHour(s,since+begin)-since:NaN,missed=prime[i]?Math.max(0,prime[i].from-since-begin,since+begin-prime[i].to):0,off=(Number.isFinite(meal)?Math.max(0,Math.abs(begin-meal)-45):0)+Math.min(missed,180);
  const ticket=costAt(i,begin);
  return {at:i,pay:w.pay+(ticket?ticket.share*60:0),money:w.money+(ticket?.money||0),off:w.off+off,time:begin+stay,walk:w.walk+leg,wait:w.wait+begin-eta,hole:w.hole+Math.max(0,begin-eta-60)*.5,seen:w.seen|2**i,late:w.late+(set===null?0:Math.max(0,eta-set-slackOf(s))),shut:w.shut+shutAt(i,begin),good:w.good+(prime[i]&&!missed?1:0),tour:chain[i]?i:w.tour,torn:w.torn+(chain[i]&&i<w.tour?1:0)};
 };
 const close=(w,home)=>home<0?w:{...w,walk:w.walk+way[w.at][home]},cost=w=>w.walk*2+w.wait+w.off*.5+w.shut*90+w.late*1000+w.hole+w.pay+w.torn*1e6,begin={at:startAt,tour:-1,torn:0,pay:0,money:0,hole:0,seen:0,off:0,time:0,walk:0,wait:0,late:0,shut:0,good:0};
 const score=order=>close(order.reduce(step,begin),round?order[0]:endAt),now=active.map((_,i)=>i),current=score(now);
 const base=pinned>0?[pinned,...now.filter(i=>i!==pinned)]:now;
 let best={order:base,...score(base)};
 const offer=order=>{const w=score(order);if(cost(w)<cost(best)-.01)best={order,...w}};
 const rest=now.filter(i=>i!==pinned),head=pinned<0?[]:[pinned];
 if(rest.length<=8){
  const go=(order,left,w)=>{if(cost(w)>=cost(best))return;if(!left.length){offer(order);return}left.forEach(i=>go([...order,i],left.filter(x=>x!==i),step(w,i)))};
  go(head,rest,head.reduce(step,begin));
 }else{
  // Too many orders to try them all: improve several good ones by moving stops and turning stretches around.
  const improve=order=>{for(let better=true;better;){better=false;
   for(let a=head.length;a<n;a++)for(let b=head.length;b<n;b++){if(a===b)continue;
    const moved=[...order];moved.splice(b,0,...moved.splice(a,1));const turned=a<b?[...order.slice(0,a),...order.slice(a,b+1).reverse(),...order.slice(b+1)]:moved;
    for(const next of [moved,turned])if(cost(score(next))<cost(score(order))-.01){order=next;better=true;}
   }}offer(order)};
  improve(base);
  rest.forEach(i=>{const order=[...head,i],left=new Set(rest.filter(x=>x!==i));while(left.size){const last=order[order.length-1],next=[...left].reduce((x,y)=>way[last][y]<way[last][x]?y:x);order.push(next);left.delete(next);}improve(order)});
 }
 return {best,current,round,cost};
}
// The best order for the stops still ahead, from two stops up. Set times come first, then walking and waiting.
// During a walk it starts from where the person is; before it any stop may be first, unless keepFirst is asked for.
// startAt: a stop the person chose to start from; without it every stop is tried as the start.
async function findBestOrder(chosen=null,root=document.getElementById('smartStartResults')){
 if(chosen===true)chosen=activeStopsNow()[0]||null;
 // In the list itself the new order stands in place of the stops; only the sheet of a walk has a card of its own.
 const active=activeStopsNow(),inSheet=root.id==='orderCard',say=t=>{if(!inSheet)endTrial();root.textContent=t};
 if(manyDays()){say('Choose one day first.');return}
 if(active.length<2){say(active.length?'Only one stop left, so there is nothing to reorder.':'Add at least two stops first.');return}
 const task=orderTask(chosen),{end,morning,begun,from,start,parked,free}=task;
 const endNow=()=>dayEnds()[0]||loopEnd(),guessed=()=>{const e=document.createElement('div');e.className='note';e.textContent='The map server is busy, so these walking times are rough. The order can still be used, or try again later.';return e};
 const same=inSheet?null:trial;if(same)same.note.textContent='Comparing walking times…';else say('Comparing walking times…');
 try{
  const way=await footTimes(orderNodes(task));if(same&&trial!==same)return;
  if(!sameActiveStops(active)||(end||null)!==(endNow()||null)){say('The stops have changed. Try again.');return}
  const {best,current,round,cost}=solveOrder(task,way);
  const foot=m=>{const v=Math.max(1,Math.round(m));return 'about '+(v>=60?Math.floor(v/60)+' h '+(v%60?v%60+' min':''):v+' min').trim()},lateWords=best.late>0?' You would still be late for a set time.':'';
  const startName=active[best.order[0]].name,startChoice=now=>{
   if(start&&start!==morning||from?.current||parked)return[];
   const label=document.createElement('label'),pick=document.createElement('select');label.textContent=start?'First stop':'Start at';label.htmlFor=pick.id='startPick';
   active.forEach((s,i)=>pick.add(new Option(s.name,i,false,s===now)));pick.onchange=()=>void findBestOrder(active[Number(pick.value)],inSheet?root:document.getElementById('orderHint'));return [label,pick];
  };
  if(best.order[0]===0&&best.late>current.late-1&&cost(best)-best.late*1000>cost(current)-current.late*1000-2){const before=active.map(s=>s.arrivalTime);const tidied=tidyTimes([dayView]);if(tidied){const after=active.map(s=>s.arrivalTime);active.forEach((s,i)=>{s.arrivalTime=before[i]});changeWithUndo(()=>active.forEach((s,i)=>{s.arrivalTime=after[i]}),'The planned times now follow the order','The order itself is already the best.')}say((start&&start!==morning||from?.current||parked?'':'“'+startName+'” is the best '+(start?'first stop':'start')+'. ')+'Your order is already the best: '+foot(current.walk)+' on the way.'+(tidied?' Planned times now follow it.':'')+lateWords);if(way.rough)root.append(guessed());root.append(...startChoice(active[0]));return}
  const order=best.order.map(i=>active[i]),change=()=>{stops=[...stops.filter(s=>!isAhead(s)),...order];sortIntoDays();tidyTimes([dayView])};
  const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e},card=make('div','order-card');
  const less=Math.round(current.walk-best.walk),title=best.late<current.late-1?'This order fits your set times':best.shut<current.shut?'More places are open when you come':best.money<current.money-.5?'Tickets cost about '+ticketMoney(current.money-best.money)+' less':best.good>current.good?'More places at their best time':best.hole<current.hole-15?'Less empty time in the day':less>=1?'About '+less+' min less on the way':less<=-1?'About '+-less+' min more on the way than now':best.off<current.off-1?'Meals are closer to their time':best.wait<current.wait-1?'Less waiting on the way':'About the same way, another start';
  const plan=order.filter(s=>!hasSetTime(s)&&clock(s.arrivalTime)),out=plan.find((s,i)=>i<plan.length-1&&clockMs(s.arrivalTime)>clockMs(plan[i+1].arrivalTime)),about='On the way '+foot(best.walk)+(Math.abs(less)>=1?', now '+foot(current.walk):'')+'.'+(end?' You come back to “'+(round?order[0]:end).name+'”.':'')+(best.money>current.money+.5?' Tickets cost about '+ticketMoney(best.money-current.money)+' more.':'')+lateWords;
  if(!inSheet){if(root.id!=='orderHint')root.replaceChildren();showTrial({active,order,at:tryOn(change),out,title:'New order: '+(t=>t[0].toLowerCase()+t.slice(1))(title.replace('This order fits','Fits').replace(/ on the way( than now)?$/,'')),about:about+(way.rough?' '+guessed().textContent:''),choice:startChoice(order[0]),use:['Use this order',()=>changeWithUndo(change,'Stops are in the new order',finishText())],keep:['Keep mine',()=>keepOrder(active)]});return}
  root.innerHTML='';card.append(...startChoice(order[0]),make('b','',title),make('div','note',about));
  const list=make('ol');order.forEach(s=>list.appendChild(make('li','',s.name+(hasSetTime(s)?' · be there by '+clock(s.arrivalTime):''))));card.appendChild(list);
  if(way.rough)card.appendChild(guessed());
  // Times that came with the plan are not promises, but moving one deserves a word.
  if(out)card.appendChild(make('div','note','“'+out.name+'” was planned for '+clock(out.arrivalTime)+'. If you must be there then, tick “Be here at a set time” first.'));
  const use=make('button','','Use this order');use.type='button';
  use.onclick=()=>{
   if(!sameActiveStops(active)){say('The stops have changed. Try again.');return}
   root.innerHTML='';changeWithUndo(change,'Stops are in the new order',finishText());
  };
  card.appendChild(use);
  root.appendChild(card);
 }catch(e){say(e instanceof TypeError?'No connection. Try again when you are online.':e.message||String(e))}
}
