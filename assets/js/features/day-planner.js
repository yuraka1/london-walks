(function(){
 function init(){
 const css=document.createElement('style');css.textContent='#lwTripPlanner{margin:0;border-radius:12px}#lwTripPlanner[hidden]{display:none}#lwTripDays .planner{margin:10px 0}#lwTripDays ol{padding-left:22px}#lwTripDays li{margin:6px 0}.lw-trip-meta{font-size:12px;color:var(--muted);margin-top:5px}';document.head.appendChild(css);
 const host=document.querySelector('#screen-create .planner');
 if(!host||document.getElementById('lwTripPlanner'))return;
 const box=document.createElement('details');box.id='lwTripPlanner';box.className='more';
 box.innerHTML='<summary><span id="lwTripPlannerName">Split into days</span></summary><div class="more-body"><p class="note" style="margin:0">The app groups nearby stops and fills each day. You see the plan first.</p><div class="row"><div><label for="lwTripDayCount">Days</label><input id="lwTripDayCount" type="number" min="1" max="14" value="2"></div><div><label for="lwTripHours">Hours per day</label><input id="lwTripHours" type="number" min="2" max="12" value="7"></div></div><div class="row"><div><label for="lwTripStart">Day starts</label><input id="lwTripStart" type="time" value="10:00"></div><div><label for="lwTripDate">First day date</label><input id="lwTripDate" type="date"></div></div><button id="lwMakeDays" type="button" style="width:100%">Distribute places across days</button><div id="lwTripFeedback" class="note" aria-live="polite"></div><div id="lwTripDays"></div><button id="lwUseDays" type="button" style="display:none;width:100%;margin-top:8px">Use this plan</button><button id="lwSaveDays" type="button" class="secondary" style="display:none;width:100%;margin-top:8px">Save the days for the family</button></div>';
 document.querySelector('#routeOptions .more-body').append(box);renderDays();
 let plan=[];
 const $=id=>document.getElementById(id);
 const distance=(a,b)=>{const R=6371,p=Math.PI/180,d1=(b.lat-a.lat)*p,d2=(b.lon-a.lon)*p;return 2*R*Math.asin(Math.sqrt(Math.sin(d1/2)**2+Math.cos(a.lat*p)*Math.cos(b.lat*p)*Math.sin(d2/2)**2));};
 function makePlan(){
  const places=stops.map((s,i)=>({...s,_i:i,_s:s})).filter(s=>!s.visited);
  if(!places.length){$('lwTripFeedback').textContent='Add stops to the main list first.';return}
  const count=Math.max(1,Math.min(14,Number($('lwTripDayCount').value)||1)),hours=Math.max(2,Math.min(12,Number($('lwTripHours').value)||7));
  const start=$('lwTripStart').value||'10:00',date=$('lwTripDate').value||'';
  const groups=Array.from({length:Math.min(count,places.length)},()=>[]);
  // Seed geographically separated groups, then assign each remaining place to the nearest group with spare capacity.
  const seeds=[places[0]];
  while(seeds.length<groups.length){let best=null,bestD=-1;for(const p of places){if(seeds.includes(p))continue;const d=Math.min(...seeds.map(x=>distance(p,x)));if(d>bestD){best=p;bestD=d;}}seeds.push(best);}
  seeds.forEach((p,i)=>groups[i].push(p));
  const capacity=Math.ceil(places.length/groups.length);
  // A tour is told in an order: then the days take the stops as they stand in the list.
  const told=places.some(p=>toldNeeded(p._s));if(told)groups.forEach((g,i)=>g.splice(0,g.length,...places.slice(i*capacity,(i+1)*capacity)));else
  for(const p of places){if(seeds.includes(p))continue;let best=0,score=Infinity;groups.forEach((g,i)=>{if(g.length>=capacity)return;const d=Math.min(...g.map(x=>distance(p,x)));const adjusted=d+g.length*.35;if(adjusted<score){score=adjusted;best=i;}});groups[best].push(p);}
  plan=groups.map((g,i)=>{
   const ordered=told?g.splice(0):[g.shift()];while(g.length){let bi=0,bd=Infinity;g.forEach((p,j)=>{const d=distance(ordered[ordered.length-1],p);if(d<bd){bd=d;bi=j;}});ordered.push(g.splice(bi,1)[0]);}
   const stopIndexes=ordered.map(p=>p._i),walkKm=ordered.slice(1).reduce((n,p,j)=>n+distance(ordered[j],p),0);
   const visits=ordered.reduce((n,p)=>n+(Number(p.visitMinutes)||45),0),walkMin=walkKm/4.5*60,total=visits+walkMin;
   return {dayNumber:i+1,date:date?new Date(new Date(date+'T12:00:00').getTime()+i*86400000).toISOString().slice(0,10):'',title:'Day '+(i+1),startTime:start,endTime:'',timeBudgetMinutes:hours*60,stopIndexes,places:ordered,walkKm,visits,walkMin,total};
  });
  showDays();
 }
 // Times of one day, with the food it needs. Straight-line walking time, as in the estimate above.
 function dayRows(day){let time=clockMs(day.startTime),previous=null;const start=time;const rows=day.places.map(p=>{const eta=time+(previous?walkMinutes(previous,p)*MIN:0);time=eta+(Number(p.visitMinutes)||45)*MIN;previous=p;return {stop:p,eta,begin:eta,leave:time}});return mealNeeds(rows,{start})}
 function addToDay(day,after,place){
  if(hasDays()&&dayPlan.some(d=>d.n===day.dayNumber))place.day=day.dayNumber;
  day.places.splice(day.places.indexOf(after)+1,0,{...place,_i:0,_s:place});
  plan.forEach(d=>{d.walkKm=d.places.slice(1).reduce((n,p,j)=>n+distance(d.places[j],p),0);d.visits=d.places.reduce((n,p)=>n+(Number(p.visitMinutes)||45),0);d.walkMin=d.walkKm/4.5*60;});
  save();sync();
 }
 // The route may have been edited since the plan was made.
 function sync(){plan.forEach(d=>{d.places=d.places.filter(p=>stops.includes(p._s));d.places.forEach(p=>{p._i=stops.indexOf(p._s)});d.stopIndexes=d.places.map(p=>p._i)})}
 function usePlan(){
  sync();plan=plan.filter(d=>d.places.length);localStorage.setItem('lw-previous-stops',JSON.stringify(stops));
  const planned=plan.flatMap(d=>d.places.map(p=>p._s)),others=stops.filter(s=>!planned.includes(s));
  plan.forEach((d,i)=>d.places.forEach(p=>{p._s.day=i+1}));
  others.forEach(s=>{if(!(s.day<=plan.length))s.day=1});stops=[...others,...planned];
  const id=localStorage.getItem('lw-cloud-route-id');if(plan.length<2&&id)localStorage.setItem('lw-days-cleared',id);
  setDays(plan.map((d,i)=>({n:i+1,date:d.date||'',startTime:d.startTime||'10:00',budget:d.timeBudgetMinutes})));
  save();window.lwShowScreen('route');
  routeActionMessage(plan.length>1?'The route is split into '+plan.length+' days. Switch days above the map. Save the walk to share it.':'The route is one day again.');
 }
 function showDays(){
  const root=$('lwTripDays');root.innerHTML='';
  plan.forEach(day=>{
   const card=document.createElement('div');card.className='planner';
   const needs=dayRows(day);day.total=day.visits+day.walkMin+needs.reduce((n,x)=>n+(x.kind==='Snack'?30:60),0);
   const meals=document.createElement('div');meals.className='day-meal';
   const h=document.createElement('b');h.textContent=day.title+(day.date?' · '+day.date:'');
   const meta=document.createElement('div');meta.className='lw-trip-meta';meta.textContent=day.places.length+' places · '+day.walkKm.toFixed(1)+' km between stops · '+Math.round(day.visits)+' min at places · approx. '+(day.total/60).toFixed(1)+' h total'+(needs.length?' with food':'');
   const list=document.createElement('ol');day.places.forEach(p=>{const li=document.createElement('li');li.textContent=p.name+' · '+(isMeal(p)?'Food':p.priority==='must'?'Must-see':p.priority==='optional'?'If time allows':'Would like to visit');list.appendChild(li);
    needs.filter(x=>x.after===p).forEach(x=>{const item=document.createElement('li'),find=document.createElement('button');item.className='meal-item';item.textContent=x.kind+' at about '+about(x.at)+' ';find.type='button';find.className='link';find.textContent='Find a place';
     find.onclick=()=>{const arrive=day.date?Date.parse(day.date+'T'+timeText(x.at)+':00'):x.at;meals.innerHTML='';openMeal({...x,after:stops[p._i]},meals,place=>{addToDay(day,p,place);const keep=meals;showDays();const card=root.children[plan.indexOf(day)];card.insertBefore(keep,card.querySelector('.day-meal'));},arrive);};
     item.appendChild(find);list.appendChild(item);});});
   const warn=document.createElement('div');warn.className='lw-trip-meta';warn.textContent=day.total>day.timeBudgetMinutes?'Warning: this day exceeds the time limit. Reduce the list or increase the available time.':'The estimate fits the time limit. Opening hours still need to be checked for the selected date.';
   card.append(h,meta,list,meals,warn);root.append(card);
  });
  sync();$('lwSaveDays').style.display=$('lwUseDays').style.display='block';$('lwTripFeedback').textContent='Draft plan ready. Stops are grouped by geography and estimated visit duration; opening hours have not been checked by AI.';
 }
 $('lwMakeDays').addEventListener('click',makePlan);$('lwUseDays').addEventListener('click',usePlan);
 $('lwSaveDays').addEventListener('click',async()=>{const b=$('lwSaveDays');b.disabled=true;b.textContent='Saving…';try{if(!window.lwPersistDayPlan)throw Error('Cloud module is not ready yet.');sync();await window.lwPersistDayPlan(plan);$('lwTripFeedback').textContent='Days saved. Your family can see them.';}catch(e){$('lwTripFeedback').textContent='Could not save: '+(e.message||e);}finally{b.disabled=false;b.textContent='Save the days for the family';}});
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
