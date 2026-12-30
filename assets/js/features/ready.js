// ---- Before the walk: when to leave, what is checked, what to take. It opens by itself when the time comes close. ----
let readyOpen=false,readyWhere='',remindSaid='',remindBusy=false;
const LEAVE={hotel:'Leave the hotel at',car:'Be at the car park at',station:'Be at the station at'};
// The day of this plan as it stands: only for today and tomorrow, and only before the walk.
function readyPlan(){
 const list=activeStopsNow(),date=routeMeta().date||'',today=dayKey();if(manyDays()||walkOn()||walkBegun()||walkEnded()||date!==today&&date!==addDays(today,1))return null;
 const first=list.find(s=>!baseKind(s));if(!first)return null;const base=dayStart()||(baseKind(list[0])?list[0]:null),start=startOfDay(),plan=planTimes(start,list),offset=date===today?0:86400000,row=plan.rows.find(r=>r.s===first);
 return {date,today:date===today,list,first,base,plan,offset,there:row.time+offset,leave:(base?clockMs(start):row.time)+offset};
}
const readyHead=r=>r.base?LEAVE[baseKind(r.base)]||'Leave '+r.base.name+' at':'Be at the first stop at';
function readyByItself(){const r=readyPlan();if(r?.today&&localStorage.getItem('lw-ready-left')!==r.date&&readCheck()?.date!==r.date&&Date.now()>r.leave-4*HOUR&&Date.now()<r.leave+2*HOUR&&!sheetOpen&&!openedDrop()&&!whenForm&&!editForm&&(!how||how.auto))readyOpen=true}
function openReady(on){if(on)closeDrop();
 readyOpen=on;if(!on)localStorage.setItem('lw-ready-left',dayKey()); // the phone may close the app while something is looked up: the plan is not covered then
 remindSaid='';showReady();window.scrollTo(0,0);if(!on){walkMapKey='';setTimeout(fitMap,60)}
}
// What can go wrong, one line each: a tick, or a sign with one thing to do about it.
function readyChecks(r){
 const rows=[],add=(state,name,text,action)=>rows.push({state,name,text,action}),places=r.list.filter(s=>!baseKind(s)),plan=canPlan(),toPlan=part=>{openReady(false);openWhen(part)};
 const w=dayWeather();if(!w)add('wait','Weather','No forecast yet.');else add(w.bad?'look':'ok','Weather',w.text+(w.walk?' '+w.walk:'')+(w.later?' '+laterWords(w):w.outside.length?' Outside then: '+names(w.outside)+'.':''),w.later?['Start at '+w.later.start,()=>{startLater(w);showReady()}]:w.bad&&plan?['Options',()=>{openReady(false);if(w.rain&&w.near)void checkRain();else openPlanB(w.outside[0]||null)}]:null);
 const shut=r.plan.rows.filter(x=>!baseKind(x.s)).map(x=>[x.s,hoursTrouble(x.s,x.time,r.date)]).filter(x=>x[1]),left=places.filter(s=>!checkedFor(s,r.date)),unsure=places.filter(s=>checkedFor(s,r.date)?.text==='not confirmed'),holiday=left.length?holidayText(r.date,places):'';
 if(shut.length)add('look','Opening hours',shut.slice(0,2).map(([s,why])=>s.name+': '+why.replace(/^[COL]/,x=>x.toLowerCase())+'.').join(' ')+(shut.length>2?' And '+(shut.length-2)+' more.':''),plan?['Change',()=>toPlan('day')]:null);
 else if(left.length&&LW_CONFIG.planner)add('wait','Opening hours',LW_CONFIG.trial?'Examples of this trial. Look at the site of the place.':'Not checked for this day.');
 else if(left.length)add('look','Opening hours',(holiday||'Not checked for this day.'),plan?['Check',()=>{toPlan('hours');if(readCheck()?.date!==r.date)writeCheck({date:r.date});showWhen()}]:null);
 else if(unsure.length)add('look','Opening hours','Not confirmed: '+names(unsure)+'.');else add('ok','Opening hours','All places are open when you get there.');
 const late=r.plan.rows.filter(x=>x.late),set=places.filter(hasSetTime);
 if(late.length)add('look','Set times','You would get to '+late[0].s.name+' at about '+timeText(late[0].time)+', '+long5(late[0].late)+' late.',plan?['Change',()=>toPlan('day')]:null);else if(set.length)add('ok','Set times','There is enough time to get to '+names(set)+'.');
 const tickets=ticketsOn(r.date),paidKinds=places.filter(s=>['museum','castle','show','fun'].includes(kindOf(s)));
 const codes=[...new Set(filesHere().filter(f=>f.for==='all'||f.for.startsWith('pass|')||places.some(s=>placeKey(s)===f.for)).map(f=>f.name))],onPhone=codes.length?' Codes on this phone: '+names2(codes)+'.':'';
 if(tickets){const have=[...tickets.have.map(h=>h.name+(Number.isFinite(h.until??NaN)?' until '+(dayOfMs(h.until)===r.date?'':dayWords(dayOfMs(h.until))+' ')+hourText(h.until):'')),...tickets.paid],more=tickets.unknown.length?' No price for '+names2(tickets.unknown)+'.':'',got=have.length?'You have: '+have.join('; ')+'.':'';
  if(tickets.need.length)add('look','Tickets',(got?got+' ':'')+'To buy: '+tickets.need.slice(0,3).join('; ')+(tickets.need.length>3?' and '+(tickets.need.length-3)+' more':'')+', about '+ticketMoney(tickets.cost)+(ownMoney(tickets.cost)?' ('+ownMoney(tickets.cost).slice(2)+')':'')+'.'+more+onPhone,['Buy',()=>openTickets()]);else if(have.length||more||paidKinds.length||onPhone)add(more?'look':'ok','Tickets',((got||(more?'':'Nothing to buy for this day.'))+more+onPhone).trim(),more?['Tickets',()=>openTickets()]:null)}
 else if(onPhone)add('ok','Tickets',onPhone.trim());
 else if(paidKinds.length)add('wait','Tickets','Prices and passes are not checked.',['Check',()=>openTickets()]);
 if(r.plan.over)add('look','The end of the day','The last stop would be after midnight.',plan?['Change',()=>toPlan('day')]:null);
 if(readyWhere==='granted')add('ok','Location','On. While the app is open it marks the places you visit.');
 else if(readyWhere==='denied')add('look','Location','Off for this app. Turn it on in the settings of the phone, or tap “We are here” yourself.');
 else if(readyWhere==='prompt')add('look','Location','With it the app marks the places you visit.',['Allow',()=>navigator.geolocation.getCurrentPosition(()=>{readyWhere='granted';showReady()},()=>{askWhere()},{timeout:15000,maximumAge:60000})]);
 if(navigator.serviceWorker?.controller)add('ok','Without a connection','The plan opens. The map needs a connection.');
 return rows;
}
const names2=list=>list.length>2?list.slice(0,2).join(', ')+' and '+(list.length-2)+' more':list.join(' and ');
function askWhere(){if(!navigator.geolocation||!navigator.permissions?.query)return;navigator.permissions.query({name:'geolocation'}).then(p=>{const put=()=>{if(readyWhere!==p.state){readyWhere=p.state;showReady()}};p.onchange=put;put()}).catch(()=>{})}
function readyThings(r){
 const w=dayWeather(),out=[];if(w?.snow)out.push(['snow','Warm, dry shoes']);else if(w?.rain)out.push(['rain','Umbrellas']);
 const got=ticketsOn(r.date);got?.have.forEach(h=>out.push(['p|'+h.name,h.name]));got?.paid.slice(0,4).forEach(name=>out.push(['t|'+name,'Tickets: '+name+(r.list.some(s=>s.name===name&&hasSetTime(s))?', '+clock(r.list.find(s=>s.name===name).arrivalTime):'')]));
 r.list.filter(s=>!got?.paid.includes(s.name)&&hasSetTime(s)&&['show','museum','castle','fun'].includes(kindOf(s))).slice(0,3).forEach(s=>out.push(['t|'+s.name,'Tickets: '+s.name+', '+clock(s.arrivalTime)]));
 if(Number.isFinite(w?.low)&&w.low<=6)out.push(['cold','Warm hats and gloves, down to '+w.low+'°C']);if(Number.isFinite(w?.high)&&w.high>=24)out.push(['hot','Water and sun cream, up to '+w.high+'°C']);
 out.push(['phone',r.plan.end-clockMs(startOfDay())>=5*HOUR?'Charged phone and a power bank':'Charged phone']);return out;
}
function readTaken(date){try{const x=JSON.parse(localStorage.getItem('lw-take')||'{}');return x.date===date?x.on:[]}catch(e){return []}}
function showReady(){
 const root=document.getElementById('readyCard'),r=readyOpen?readyPlan():null,body=document.body.classList,on=!!r;if(readyOpen&&!r)readyOpen=false;
 if(body.contains('getting-ready')!==on){body.toggle('getting-ready',on);if(on){askWhere();measureScreen()}}if(!on){root.replaceChildren();return}
 const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;if(tag==='button')e.type='button';return e},page=make('div'),city=savedMeta().city||'';
 const head=make('div','ready-head'),wait=Math.round((r.leave-Date.now())/MIN),way=r.base?Math.max(1,Math.round(wayTime(r.base,r.first))):0,day=r.today?'today':'tomorrow',title=readyHead(r);
 head.append(make('span','',(city?city+', '+day:day[0].toUpperCase()+day.slice(1))+'. '+title),make('h1','',timeText(r.leave)),
  make('p','',[r.today?wait>0?'In '+inTime(wait)+'.':wait>-2?'That is now.':inTime(-wait)+' ago. The times are counted again when you start.':'',r.base?'First '+r.first.name+', '+(isGap(r.base,r.first)?'a ride of about ':'about ')+way+' min'+(isGap(r.base,r.first)?'':' on foot')+'.':r.first.name+'.'].filter(Boolean).join(' ')));page.append(head);
 // Where to be and when: what is only worked out says "about", a set time does not.
 const times=make('ul','ready-list ready-times'),line=(time,text)=>{const li=make('li');li.append(make('b','',time),make('span','',text));times.append(li)};
 if(r.base&&!hasSetTime(r.first))line('~'+about(r.there),r.first.name);r.list.filter(s=>hasSetTime(s)&&!baseKind(s)).slice(0,4).forEach(s=>line(clock(s.arrivalTime),s.name+', be there by then'));if(!r.plan.over)line('~'+about(r.plan.end),'Finish');page.append(make('h2','','Where to be'),times);
 const remind=remindBlock(r,make),putRemind=()=>{if(remind)page.append(make('h2','','Remind us before '+timeText(r.leave)),remind)};if(!r.today)putRemind();
 const checks=readyChecks(r),look=checks.filter(c=>c.state==='look').length,list=make('ul','ready-list');
 checks.forEach(c=>{const li=make('li'),mark=make('i','ready-mark'+(c.state==='ok'?'':' '+c.state),c.state==='ok'?'':c.state==='look'?'!':'…'),words=make('span');mark.setAttribute('role','img');mark.setAttribute('aria-label',c.state==='ok'?'Fine':c.state==='look'?'Look at this':'Not known yet');if(c.state==='ok')mark.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 12.5l5 5L20 7"/></svg>';words.append(make('b','',c.name+'. '),c.text);li.append(mark,words);if(c.action){const b=make('button','ready-act',c.action[0]);b.id='ready-'+c.name.replace(/\W+/g,'-');b.onclick=c.action[1];li.append(b)}list.append(li)});
 page.append(make('h2','',look?look===1?'Checked: 1 thing to look at':'Checked: '+look+' things to look at':'Checked: ready to go'),list);
 const taken=readTaken(r.date),take=make('div','ready-take');readyThings(r).forEach(([key,text],i)=>{const label=make('label'),tick=make('input');tick.type='checkbox';tick.id='take'+i;tick.checked=taken.includes(key);tick.onchange=()=>{const now=readTaken(r.date).filter(k=>k!==key);if(tick.checked)now.push(key);localStorage.setItem('lw-take',JSON.stringify({date:r.date,on:now}));showReady()};label.append(tick,make('span','',text));take.append(label)});page.append(make('h2','','Take with you'),take);
 if(r.today)putRemind();
 const foot=make('div','ready-foot'),two=make('div'),leave=make('button','main','We are leaving'),plan=make('button',r.today?'':'main','Open the plan');leave.id='weLeave';leave.onclick=()=>{readyOpen=false;void clearReminder();startWalk()};plan.id='readyPlan';plan.onclick=()=>openReady(false);if(r.today)two.append(leave);two.append(plan);foot.append(two);page.append(foot);
 // Drawn again only when something is different, so nothing moves under a finger.
 const sign=page.innerHTML+[...page.querySelectorAll('input')].map(x=>+x.checked);if(root.dataset.sign===sign&&root.firstChild)return;const focused=document.activeElement?.closest?.('#readyCard')&&document.activeElement.id;root.dataset.sign=sign;root.replaceChildren(page);if(focused)document.getElementById(focused)?.focus({preventScroll:true});
}
// ---- "Time to go": a message before leaving, also when the app is closed. One for each person. ----
const readReminder=()=>{try{return JSON.parse(localStorage.getItem('lw-remind')||'null')}catch(e){return null}};
const reminderFor=(r,before)=>({at:r.leave-before*MIN,before,n:dayN(),date:r.date,route:savedMeta().title||'',title:readyHead(r).replace('the first stop',r.first.name)+' '+timeText(r.leave),body:r.base?'First '+r.first.name+', there at about '+about(r.there)+'.':'Open to see what is checked and what to take.'});
function remindBlock(r,make){
 const can=window.lwRemind?.state()||'';if(!can)return null;const box=make('div','ready-remind'),row=make('div'),on=readReminder(),mine=on&&on.date===r.date&&on.n===dayN()&&on.route===(savedMeta().title||'')?on:null,choices=[[15,'15 min'],[30,'30 min'],[60,'1 hour']].filter(([n])=>r.leave-n*MIN>Date.now()+MIN);
 if(can==='home'){box.append(row,make('p','','On an iPhone it works from the Home Screen: tap Share, then “Add to Home Screen”.'));return box}
 if(!choices.length&&!remindSaid)return null;
 choices.forEach(([n,text])=>{const b=make('button','',text),same=mine?.before===n;b.id='remind'+n;b.disabled=remindBusy;b.setAttribute('aria-pressed',String(same));b.setAttribute('aria-label',text+' before');b.onclick=()=>void(same?clearReminder(true):setReminder(n));row.append(b)});
 const said=make('p','',remindSaid||(mine?'A message comes at '+timeText(mine.at)+', even when the app is closed.':can==='blocked'?'Messages are blocked for this app. Allow them in the settings of the phone.':'A message comes even when the app is closed.'));said.setAttribute('role','status');box.append(row,said);return box;
}
async function setReminder(before){
 const r=readyPlan();if(!r||remindBusy)return;const x=reminderFor(r,before);remindBusy=true;remindSaid='';
 try{const saving=window.lwRemind.set(x);showReady();await saving;localStorage.setItem('lw-remind',JSON.stringify(x))}catch(e){remindSaid='The reminder is not on. '+(e?.message||e)} // the question of the phone has to come right after the tap
 remindBusy=false;showReady();
}
async function clearReminder(told){
 if(!readReminder()||remindBusy)return;remindBusy=true;remindSaid='';
 try{await window.lwRemind.clear();localStorage.removeItem('lw-remind')}catch(e){if(told)remindSaid='Could not turn it off. Try again when there is a connection.'}
 remindBusy=false;showReady();
}
// The plan was changed: the message moves with it. Another route or another day on the screen leaves it alone.
let remindTry=0;
async function keepReminder(){
 const on=readReminder();if(!on||remindBusy||Date.now()<remindTry)return;if(on.at<=Date.now()){localStorage.removeItem('lw-remind');return}
 if(!window.lwRemind?.state()||on.route!==(savedMeta().title||'')||(on.n?!hasDays():hasDays()))return;
 const date=on.n?dayPlan.find(d=>d.n===on.n)?.date||'':savedMeta().date||'';let want=null;
 if(on.n===dayN()&&!manyDays()){if(walkOn()||walkBegun()||walkEnded()||!activeStopsNow().length||!date)return void clearReminder();const r=readyPlan();if(r)want=reminderFor(r,on.before)}
 if(!want){if(date===on.date)return;if(!date)return void clearReminder();want={...on,date,at:on.at+Date.parse(date)-Date.parse(on.date)}}
 if(want.at===on.at&&want.title===on.title&&want.body===on.body)return;if(want.at<=Date.now()+MIN)return void clearReminder();
 remindBusy=true;try{await window.lwRemind.set(want);localStorage.setItem('lw-remind',JSON.stringify(want))}catch(e){remindTry=Date.now()+2*MIN}remindBusy=false;showReady();
}

// The form for one stop. The same node is kept while the list is redrawn, so typed text is not lost.
function stopForm(s){
 if(editForm?.stop===s)return editForm.node;
 const form=document.createElement('form');form.className='stop-edit';form.noValidate=true;
 const field=(label,type,value,props={})=>{const l=document.createElement('label'),input=document.createElement('input');l.textContent=label;input.type=type;input.value=value??'';Object.assign(input,props);l.appendChild(input);l.input=input;return l};
 const name=field('Name','text',s.name),address=field('Address','text',s.address);
 const toggle=document.createElement('label'),fixed=document.createElement('input');toggle.className='set-time';toggle.append('Be here at a set time',fixed);fixed.type='checkbox';fixed.checked=!!s.fixed;
 const time=field('','time',clock(s.arrivalTime)),stay=field('Stay for, min','number',s.visitMinutes,{min:0,max:1440,inputMode:'numeric',placeholder:String(usualOf(s)||DEFAULT_STAY)});
 const caption=document.createTextNode('');time.prepend(caption);
 const row=document.createElement('div');row.className='row';row.append(time,stay);
 let slack=slackOf(s);
 const slackBox=document.createElement('div'),slackLabel=document.createElement('div'),choices=document.createElement('div');
 slackLabel.className='note';slackLabel.style.margin='2px 0 6px';slackLabel.textContent='How late is still fine?';choices.className='row finish-mode';choices.setAttribute('role','group');choices.setAttribute('aria-label','How late is still fine?');
 [[0,'Not at all'],[10,'10 min'],[30,'30 min']].forEach(([value,label])=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.setAttribute('aria-pressed',String(slack===value));b.onclick=()=>{slack=value;[...choices.children].forEach(x=>x.setAttribute('aria-pressed',String(x===b)))};choices.appendChild(b)});
 slackBox.append(slackLabel,choices);
 const notes=document.createElement('label'),area=document.createElement('textarea');notes.textContent='Notes';area.rows=2;area.value=s.notes||'';notes.appendChild(area);
 const error=document.createElement('div');error.className='form-error';error.setAttribute('role','alert');
 const buttons=document.createElement('div'),ok=document.createElement('button'),cancel=document.createElement('button');buttons.className='row';ok.type='submit';ok.textContent='Save';cancel.type='button';cancel.className='secondary';cancel.textContent='Cancel';cancel.onclick=()=>{editForm=null;render()};buttons.append(ok,cancel);
 const show=()=>{caption.textContent=fixed.checked?'Arrive by':'Planned arrival';slackBox.style.display=fixed.checked?'':'none';};
 fixed.onchange=show;show();
 // Whoever writes a time means it: it becomes a set time, and the tick can be taken off again.
 time.input.addEventListener('input',()=>{if(!fixed.checked&&clock(time.input.value)&&clock(time.input.value)!==clock(s.arrivalTime)){fixed.checked=true;show()}});
form.oninput=()=>{error.textContent=''};
 const dayField=document.createElement('label'),daySelect=document.createElement('select');dayField.textContent='Day';dayPlan.forEach(d=>daySelect.add(new Option(dayName(d,true),d.n,false,d.n===s.day)));dayField.appendChild(daySelect);
 const kindField=document.createElement('label'),kindSelect=document.createElement('select');kindField.textContent='Kind of place';{const guess=kindRow(guessKind({...s,kind:''}));kindSelect.add(new Option('Guess from the name'+(guess?': '+guess[2]:''),''));KINDS.forEach(k=>kindSelect.add(new Option(k[1]+' '+k[2],k[0],false,k[0]===s.kind)))}kindField.appendChild(kindSelect);
 form.append(name,address,...(baseKind(s)?[]:[kindField]),...(hasDays()?[dayField]:[]),toggle,row,slackBox,notes,error,buttons);
 form.onsubmit=async event=>{
  event.preventDefault();error.textContent='';
  const newName=name.input.value.trim(),newAddress=address.input.value.trim(),newTime=time.input.value;
  if(!newName||!newAddress){error.textContent='Enter a name and an address.';return}
  if(fixed.checked&&!clock(newTime)){error.textContent='Enter the time you need to be here.';time.input.focus();return}
  let coords=null;
  if(newAddress!==s.address){
   ok.disabled=true;ok.textContent='Finding the address…';
   coords=await findNearRoute(newAddress);
   ok.disabled=false;ok.textContent='Save';
   if(!coords){error.textContent='Could not find this address. Nothing has been changed.';return}
  }
  if(!stops.includes(s)){editForm=null;render();return}
  const oldTime=clock(s.arrivalTime),oldStay=stayMinutes(s),oldDay=s.day||0;
  const apply=()=>{
  s.name=newName;s.address=newAddress;if(coords){s.lat=coords.lat;s.lon=coords.lon}
  if(!baseKind(s)&&kindSelect.value!==(s.kind||'')){if(kindSelect.value)s.kind=kindSelect.value;else delete s.kind;const places=knownPlaces();delete places[placeKey(s)];localStorage.setItem('lw-places',JSON.stringify(places))}
  // Text that is not a clock time (older imports) is kept unless a time replaces it.
  if(newTime||oldTime)s.arrivalTime=newTime;
  s.visitMinutes=stay.input.value.trim()&&Number(stay.input.value)>=0?Math.round(Number(stay.input.value)):'';
  s.fixed=fixed.checked;s.slack=slack;if(hasDays()&&Number(daySelect.value)!==s.day){s.day=Number(daySelect.value);s.skip='';}s.notes=area.value.trim();s.lateOff='';s.lateAccepted=null;
  };
  // A time written by hand stays: the stop goes where the time fits, and the others follow.
  if(clock(newTime)&&(newTime!==oldTime||fixed.checked&&!s.fixed||hasDays()&&Number(daySelect.value)!==s.day)){
   const moved=settleTime(s,()=>{apply();editForm=null;openStop=null});if((s.day||0)!==oldDay)retimeDay(oldDay);
   if(!moved)routeActionMessage('Saved: '+s.name+'.'+(s.fixed?' Be here by '+clock(s.arrivalTime)+'.':''));return;
  }
  apply();
  if(newTime!==oldTime)tidyTimes([s.day||0]);else if(stayMinutes(s)!==oldStay||coords||(s.day||0)!==oldDay){retimeDay(s.day||0);if((s.day||0)!==oldDay)retimeDay(oldDay)}
  editForm=null;openStop=null;lateDone=null;save();
  routeActionMessage('Saved: '+s.name+'.'+(s.fixed?' Be here by '+clock(s.arrivalTime)+'.':''));
 };
 editForm={stop:s,node:form};return form;
}
function editStop(i){if(onWalkScreen())planOpen=true;const s=stops[i];if(!s)return;openStop=s;stopForm(s);render();}
