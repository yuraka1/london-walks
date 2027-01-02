// ---- Days of a longer trip ----
// Every stop belongs to a day; the Route screen shows one day at a time, or all of them.
let dayPlan=[];
try{const list=JSON.parse(localStorage.getItem('lw-days')||'[]');if(Array.isArray(list))dayPlan=list.filter(d=>d&&typeof d==='object')}catch(e){}
let dayView=Number(localStorage.getItem('lw-day-view'))||0;
function hasDays(){return dayPlan.length>1}
function inDay(s){return !hasDays()||!dayView||s.day===dayView}
function dayStops(){return stops.filter(inDay)}
function dayInfo(){return hasDays()&&dayView?dayPlan.find(d=>d.n===dayView)||null:null}
// Today when the trip has dates, otherwise the day that was open, otherwise the first unfinished one.
function chooseDay(){
 if(!hasDays()){dayView=0;return}
 const now=new Date(),key=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'-'+String(now.getDate()).padStart(2,'0'),today=dayPlan.find(d=>d.date===key),open=dayPlan.find(d=>stops.some(s=>s.day===d.n&&!s.visited&&!s.skip));
 if(today)dayView=today.n;else if(!dayPlan.some(d=>d.n===dayView))dayView=(open||dayPlan[0]).n;
}
function setDays(days){
 dayPlan=days.length>1?days:[];
 if(dayPlan.length)localStorage.setItem('lw-days',JSON.stringify(dayPlan));else{localStorage.removeItem('lw-days');stops.forEach(s=>{delete s.day});}
 dayView=0;chooseDay();localStorage.setItem('lw-day-view',String(dayView));
}
function showDay(n){dayView=n;how=null;localStorage.setItem('lw-day-view',String(n));openStop=null;editForm=null;if(planB)closePlanB();render();route();}
// ---- Moving stops between days ----
// A stretch nobody walks. It is a ride between two parts of the day, unless a ride is planned there already.
const isGap=(a,b)=>!rideOf(a,b)&&footMinutes(a,b)>TOO_FAR;
// ---- The day of the walk and its start: every time of the plan is counted from them ----
let whenForm=null;
const wayTime=(a,b)=>isGap(a,b)?rideGuess(a,b):walkMinutes(a,b),addDays=(date,n)=>new Date(Date.parse(date+'T12:00:00Z')+n*86400000).toISOString().slice(0,10);
function dayWords(date,long=false){const today=dayKey();return date===today?'Today':date===addDays(today,1)?'Tomorrow':date===addDays(today,-1)?'Yesterday':new Date(date+'T12:00:00').toLocaleDateString('en-GB',long?{weekday:'long',day:'numeric',month:'long'}:{weekday:'short',day:'numeric',month:'short'})}
// Where the day begins on the clock: at the car, the station or the hotel, or else at the first stop.
function startOfDay(){
 const list=activeStopsNow(),first=list.find(s=>!baseKind(s)),known=clock(first?.arrivalTime),start=clock(routeMeta().startTime);
 return dayStart()||baseKind(list[0])?start||known||'10:00':known||start||'10:00';
}
function bestBegin(list,i,time,date){
 const s=list[i],best=!hasSetTime(s)&&!baseKind(s)&&bestTime(s,date),wait=best?best.from-dayMin(time):0;if(!(wait>0&&wait<=BEST_WAIT)||hoursTrouble(s,time+wait*MIN,date))return time;
 let t=time+(wait+stayMinutes(s))*MIN,before=s;
 for(const next of list.slice(i+1)){t+=wayTime(before,next)*MIN;if(hasSetTime(next))return t<=clockMs(next.arrivalTime)?time+wait*MIN:time;if(hoursTrouble(next,t,date))return time;t+=stayMinutes(next)*MIN;before=next}
 return time;
}
// Works out every stop from the start: the way there, the stay, set times as they are, a meal at its hour when it is near.
function planTimes(start,list=activeStopsNow()){
 let time=clockMs(start),before=dayStart(),end=0;const rows=[],midnight=clockMs('00:00')+86400000;
 const date=(hasDays()?dayPlan.find(d=>d.n===list[0]?.day)?.date:savedMeta().date)||'';
 for(const [i,s] of list.entries()){
  if(before)time+=wayTime(before,s)*MIN;const set=clockMs(s.arrivalTime),fixed=hasSetTime(s),late=fixed?Math.round((time-set)/MIN)-slackOf(s):0;
  if(fixed)time=Math.max(time,set);else{if(isMeal(s)&&set>time&&set-time<=60*MIN)time=set;time=bestBegin(list,i,time,date);time=Math.ceil(time/(5*MIN))*5*MIN}
  rows.push({s,time,late:late>0?late+slackOf(s):0});time+=stayMinutes(s)*MIN;before=s;
 }
 const homes=manyDays()?[]:backTo();homes.forEach(h=>{if(before){time+=wayTime(before,h)*MIN;before=h}});end=time;return {rows,end,over:rows.some(x=>x.time>=midnight)};
}
function useTimes({rows}){let changed=false;rows.forEach(({s,time})=>{if(hasSetTime(s)||baseKind(s)||clock(s.arrivalTime)===timeText(time))return;s.arrivalTime=timeText(time);changed=true});return changed}
// After a stop came, went or got another length. On the way the live times take over, and a plan without times stays without them.
function retimeDay(n=dayN()){
 if(hasDays()&&n!==dayView)return tidyTimes([n]);const list=activeStopsNow();if(walkBegun()||!list.some(s=>clock(s.arrivalTime)))return false;
 const plan=planTimes(startOfDay());return plan.over?false:useTimes(plan);
}
// A stop with a time goes where that time fits: the others keep their order, and the place with the least waiting,
// walking and being late is taken. Nothing moves when the present place is about as good.
function placeByTime(s,start){
 const n=hasDays()?s.day||0:0,seen=!manyDays()&&(!n||n===dayView),set=clockMs(s.arrivalTime),live=seen&&walkBegun()?whereNow():null,list=live?live.list:stops.filter(x=>(!n||x.day===n)&&!x.visited&&!x.skip);
 if(!Number.isFinite(set)||baseKind(s)||!list.includes(s)||list.length<2)return null;
 const rest=list.filter(x=>x!==s),point=live?live.point:seen?dayStart():null,homes=seen?backTo():[],date=(n?dayPlan.find(d=>d.n===n)?.date:savedMeta().date)||'',midnight=clockMs('00:00')+86400000;
 const cost=order=>{
  let time=live?live.free:clockMs(start),before=point,sum=0;if(!live&&!point&&order[0]===s)time=Math.min(time,set);
  for(const x of order){
   if(before){const way=wayTime(before,x);time+=way*MIN;sum+=way}const own=clockMs(x.arrivalTime);
   if(x===s||hasSetTime(x)){if(time>own+slackOf(x)*MIN)sum+=(time-own)/MIN*20;else if(time<own){sum+=(own-time)/MIN;time=own}}
   else if(isMeal(x)&&Number.isFinite(own))sum+=Math.abs(time-own)/MIN*.3;
   if(hoursTrouble(x,time,date))sum+=60;if(time>midnight)sum+=1000;time+=stayMinutes(x)*MIN;before=x;
  }
  homes.forEach(h=>{if(before)sum+=wayTime(before,h);before=h});return sum;
 };
 const at=k=>[...rest.slice(0,k),s,...rest.slice(k)],first=baseKind(rest[0])?1:0,last=rest.length-(rest.length>1&&baseKind(rest.at(-1))?1:0);let best=null;
 for(let k=first;k<=last;k++){const c=cost(at(k));if(!best||c<best.c-.01)best={k,c}}
 if(!best||best.k===list.indexOf(s)||cost(list)<=best.c+10)return null;
 stops.splice(stops.indexOf(s),1);const next=rest[best.k],previous=rest[best.k-1];stops.splice(next?stops.indexOf(next):stops.indexOf(previous)+1,0,s);return {after:previous?.name||''};
}
// Saves a time given by hand. If the stop has to move for it, that is said, and one tap takes both back.
function settleTime(s,change,title=''){
 const n0=startOfDay();let moved=null;
 changeWithUndo(()=>{
  change();const fixed=s.fixed,n=hasDays()?s.day||0:0,seen=!manyDays()&&(!n||n===dayView),start=seen?n0:clock(dayPlan.find(d=>d.n===n)?.startTime)||'10:00';
  // While the plan is counted, a time written by hand holds like a set one.
  s.fixed=true;moved=placeByTime(s,start);const list=seen?activeStopsNow():[];
  if(moved&&seen&&!walkBegun()&&list.some(x=>x!==s&&clock(x.arrivalTime))){const plan=planTimes(list[0]===s&&clockMs(s.arrivalTime)<clockMs(start)?clock(s.arrivalTime):start);if(plan.over)tidyTimes([n]);else useTimes(plan)}else tidyTimes([n]);
  s.fixed=fixed;
 },'','');
 if(moved){lateDone.title=s.name+(moved.after?' is now after '+moved.after:' is now the first stop');lateDone.note='So that you are there '+(s.fixed?'by ':'at about ')+clock(s.arrivalTime)+'.';lateDone.after=JSON.stringify(stops)}else if(title){lateDone.title=title;lateDone.after=JSON.stringify(stops)}else lateDone=null;
 refreshTimes();return moved;
}
const oldMarks=()=>{const date=routeMeta().date;return date?dayStops().filter(s=>(s.visited||s.skip)&&(!s.markedAt||dayKey(new Date(s.markedAt))<date)):[]};
// The day, the start and all times change together and can be undone together. The other days of a trip move along.
// keep: a walk that is continued keeps its marks, and only its own day moves. A paused walk keeps them for any new day.
function setWhen(date,start,note='',first=null,keep=false){
 const day=dayInfo(),was=routeMeta().date||'',marks=keep||walkPaused(),plan0=JSON.stringify(dayPlan);
 changeWithUndo(()=>{
  first?.();if(day){const move=was&&date?Math.round((Date.parse(date)-Date.parse(was))/86400000):0;if(move&&!keep)dayPlan.forEach(d=>{if(d.date)d.date=addDays(d.date,move)});day.date=date;day.startTime=start;localStorage.setItem('lw-days',JSON.stringify(dayPlan));if(dayPlan[0]?.date)setMeta({date:dayPlan[0].date})}
  else setMeta({date,startTime:start});
  setMeta({started:undefined});
  if(date!==was)dayStops().forEach(s=>{if(s.markedAt&&dayKey(new Date(s.markedAt))>=date)return;if(!marks&&(s.visited||s.skip)){s.visited=false;s.skip='';s.markedAt='';s.actualArrivalAt='';s.actualDepartureAt=''}s.lateOff='';s.lateAccepted=null});
  const plan=planTimes(start);if(!plan.over)useTimes(plan); // past midnight the written times stay, the live ones count anyway
 },(date?dayWords(date)+', from ':'From ')+start,note||'All times are worked out again. Set times stay.');
 lateDone.days=plan0;whenForm=null;closeDrop();showWhen();
}
// ---- Opening hours as people write them: only a clear text gives an answer, anything else gives none ----
// What is wrong with coming at this time, in a few words, or nothing.
function hoursTrouble(s,ms,date){
 const h=openHours(s.openingHours,date);if(!h)return '';if(h.closed)return h.why?'Closed on this day: '+h.why:h.named?'Closed on '+new Date(date+'T12:00:00').toLocaleDateString('en-GB',{weekday:'long'})+'s':'Closed on this day';if(!Number.isFinite(ms))return '';
 const d=new Date(ms),at=d.getHours()*60+d.getMinutes(),hm=n=>String(Math.floor(n/60)%24).padStart(2,'0')+':'+String(n%60).padStart(2,'0');if(h.close>=1440&&at+1440<h.close||h.open===0&&h.close===1440)return '';
 if(at<h.open-5)return 'Opens at '+hm(h.open);if(at>=h.close)return 'Closed by then: it closes at '+hm(h.close);if(h.last!==null&&at>h.last)return 'Last entry is at '+hm(h.last);return at+Math.min(stayMinutes(s),180)>h.close+10?'Closes at '+hm(h.close):'';
}
// Bank holidays of England and Wales, worked out, for walks in that area only.
function holidayText(date,list){
 if(!date||!list.length||!list.every(s=>{const a=Number(s.lat),o=Number(s.lon);return a>49.9&&a<55&&o>-5.8&&o<(a<51.1?1.45:1.8)}))return '';
 const y=Number(date.slice(0,4)),md=date.slice(5),iso=(m,d)=>new Date(Date.UTC(y,m-1,d)).toISOString().slice(0,10),wd=x=>new Date(x+'T12:00:00Z').getUTCDay();
 if(md==='12-25')return 'It is Christmas Day. Most places are closed.';
 const a=y%19,b=Math.floor(y/100),c=y%100,h=(19*a+b-Math.floor(b/4)-Math.floor((b-Math.floor((b+8)/25)+1)/3)+15)%30,l=(32+2*(b%4)+2*Math.floor(c/4)-h-c%4)%7,m=Math.floor((a+11*h+22*l)/451),n=h+l-7*m+114,easter=iso(Math.floor(n/31),n%31+1);
 const first=mo=>{let d=1;while(wd(iso(mo,d))!==1)d++;return iso(mo,d)},lastMon=mo=>{let d=31;while(wd(iso(mo,d))!==1)d--;return iso(mo,d)},days=[addDays(easter,-2),addDays(easter,1),first(5),lastMon(5),lastMon(8),iso(1,1),iso(12,25),iso(12,26)];
 [iso(1,1),iso(12,25),iso(12,26)].forEach(d=>{if(wd(d)%6)return;let x=d;while(!(wd(x)%6)||days.includes(x))x=addDays(x,1);days.push(x)});
 return days.includes(date)?'It is a bank holiday. Some places may be closed or close earlier.':date===easter?'It is Easter Sunday. Some places may be closed.':md==='12-24'||md==='12-31'?'Many places close earlier on this day.':'';
}
// ---- What may be closed on the day of the walk: asked for all stops at once, with holidays and one-off closures ----
let hoursSaid='',hoursByHand=false,hoursBusy=false;
const hoursKey=s=>[s.name,Number(s.lat).toFixed(4),Number(s.lon).toFixed(4)].join('|'),readCheck=()=>{try{return JSON.parse(localStorage.getItem('lw-hours')||'null')}catch(e){return null}},writeCheck=x=>{if(x)localStorage.setItem('lw-hours',JSON.stringify(x));else{localStorage.removeItem('lw-hours');hoursByHand=false}};
function hoursPrompt(list,date){const guided=list.flatMap((s,i)=>guideOf(s)?[i+1]:[]);return `Check which of these places are open on ${new Date(date+'T12:00:00').toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}${savedMeta().city?' in '+savedMeta().city:''}. Today is ${dayKey()}. Do not ask me questions.

${list.map((s,i)=>(i+1)+'. '+JSON.stringify({name:s.name,lat:Number(Number(s.lat).toFixed(4)),lon:Number(Number(s.lon).toFixed(4)),weArrive:clock(s.arrivalTime)||undefined})).join('\n')}

Search the web, the official site of each place first. Look at the hours for exactly this date: public holidays, season, repairs, private events, matches and other one-off closures. Never guess: if you cannot confirm it, use "unknown".

Reply with ONE JSON code block and nothing else: no introduction, no explanation, no links outside the block, no citations.

{"hours":[{"stop":1,"state":"open","open":"10:00","close":"17:00","lastEntry":"16:30","why":"","source":"https://...","best":{"from":"16:00","to":"16:45","sun":"sunset","why":"Lights on the river"}},{"stop":2,"state":"closed","why":"bank holiday"},{"stop":3,"state":"always"},{"stop":4,"state":"unknown"}]}

${guided.length?`For ${guided.length===1?'place':'places'} ${guided.join(', ')} also look for what is only true on that date, and add "today":[{"text":"An exhibition, an event or a late opening","source":"https://..."}] and "shut":[{"text":"A hall or a part that is closed","source":"https://..."}] to the entry, with texts in ${langName(guideLang())}. Leave them out when there is nothing.

`:''}One entry for every place, by its number. "always" is for streets, parks and views that are never shut. "why" is only for closed, in at most six words. "lastEntry" only if there is one. ${BEST_RULE}`}
function takeHours(text){
 const check=readCheck();if(!check)return;const list=activeStopsNow(),data=readJson(text,d=>Array.isArray(d?.hours));
 const say=t=>{hoursSaid=t;showWhen()};
 if(/One entry for every place, by its number/.test(text))return say('This is the question, not the answer. In ChatGPT tap Copy on the answer, then come back.');
 if(!data)return say(manualAI()?'This answer has no opening hours in it. Copy the question again and send it to ChatGPT.':'No opening hours were found. Try again later.');
 const found=[];data.hours.forEach(h=>{
  const s=list.find(x=>hoursKey(x)===check.keys?.[Number(h?.stop)-1]);if(!s)return;rememberBest(s,h.best);const open=clock(h.open),close=clock(h.close),last=clock(h.lastEntry),why=plain(h.why).replace(/[()·\n]/g,' ').replace(/\s+/g,' ').trim().slice(0,60);
  const words=h.state==='closed'?'closed'+(why?' ('+why+')':''):h.state==='always'?'open all day':h.state==='open'&&open&&close?open+'–'+close+(last?' (last entry '+last+')':''):'not confirmed';found.push([s,words,/^https:\/\/[^\s"<>]+$/.test(h.source||'')?String(h.source).slice(0,400):'']);
  const guide=guideOf(s),today=guideLines(h.today),closed=guideLines(h.shut);if(guide&&(today.length||closed.length||guide.visit!==check.date))keepGuide(s,{...guide,today,closed,visit:check.date}); // what is special that day
 });
 if(!found.length)return say(manualAI()?'This answer is about other places. Copy the question again and send it to ChatGPT.':'The walk has changed meanwhile. Check once more.');
 writeCheck(null);hoursSaid='';
 changeWithUndo(()=>found.forEach(([s,words,source])=>{const usual=datedHours(s.openingHours)?.usual??s.openingHours??'';s.openingHours=dayLabel(check.date)+': '+words+(usual?' · Usually: '+usual:'');if(source)s.hoursSource=source}),'Opening hours are checked for '+dayWords(check.date).replace(/^[TY]/,x=>x.toLowerCase()),'See the marks under the stops.');
}
// The same question to our server: one tap, and the answer is read as a pasted one.
function hoursInApp(list,date,make){
 const box=make('div','fit when-fill'),go=make('button','',hoursBusy?'Looking at the sites…':'Check now'),said=make('div','note',hoursBusy?'It takes up to a minute. You can go on meanwhile.':hoursSaid),cancel=make('button','link','Cancel');box.style.margin='0';go.id='hoursAsk';go.disabled=hoursBusy;said.setAttribute('role','status');cancel.onclick=()=>{hoursSaid='';writeCheck(null);showWhen()};
 go.onclick=async()=>{
  if(hoursBusy)return;const some=list.slice(0,30),ask={date,keys:some.map(hoursKey)};writeCheck(ask);hoursBusy=true;hoursSaid='';showWhen();
  try{const answer=await askAI('hours',{city:String(savedMeta().city||'').slice(0,120),date,places:some.map(s=>({name:s.name.slice(0,200),address:String(s.address||'').slice(0,400),at:clock(s.arrivalTime)||'',guide:!!guideOf(s)}))});hoursBusy=false;writeCheck(ask);takeHours(asPasted(answer))}
  catch(e){hoursBusy=false;hoursSaid=e.message;showWhen()}
 };
 box.append(make('b','','What is open '+(dayWords(date)==='Today'||dayWords(date)==='Tomorrow'?dayWords(date).toLowerCase():'on '+dayWords(date))+'?'),make('div','note','We look at the site of '+(list.length===1?'the place':'all '+list.length+' places')+', with holidays and one-off closures. Your plan stays as it is.'),go,said,...(hoursBusy?[]:[cancel]));return box;
}
function showHours(root,list,date,make){
 const holiday=holidayText(date,list),trouble=list.map(s=>[s,hoursTrouble(s,clockMs(s.arrivalTime),date)]).filter(x=>x[1]),left=list.filter(s=>!checkedFor(s,date)),unsure=list.filter(s=>checkedFor(s,date)?.text==='not confirmed'),notes=make('div','when-hours');
 let check=readCheck();if(check&&check.date!==date){writeCheck(null);check=null;hoursSaid=''}
 if(holiday&&left.length)notes.append(make('div','when-warn',holiday));
 trouble.slice(0,4).forEach(([s,why])=>notes.append(make('div','when-warn',s.name+': '+why.replace(/^[COL]/,x=>x.toLowerCase())+'.')));if(trouble.length>4)notes.append(make('div','when-warn','And '+(trouble.length-4)+' more in the list.'));
 if(unsure.length)notes.append(make('div','note','Could not be confirmed: '+names(unsure)+'. Look at the site or call.'));
 if(!left.length&&!trouble.length&&!unsure.length)notes.append(make('div','note','Everything is open when you get there.'));if(notes.childNodes.length)root.append(notes);
 if(demoPlan()||!anyAI())return; // hours come with the example
 if(!check){const go=make('button',left.length?'secondary when-fill':'link',left.length?'Check what may be closed':'Check opening hours again');go.id='checkHours';go.onclick=()=>{hoursSaid='';writeCheck({date});showWhen()};root.append(go);return}
 if(!manualAI()){root.append(hoursInApp(list,date,make));return}
 const box=make('div','fit when-fill'),ask=make('a','button'+(check.copied?' secondary':''),'1. Copy and open ChatGPT'),paste=make('button',check.copied?'':'secondary','2. Paste the answer'),said=make('div','note',hoursSaid),cancel=make('button','link','Cancel');box.style.margin='0';said.setAttribute('role','status');externalLink(ask,'https://chatgpt.com/');
 ask.onclick=e=>{const text=hoursPrompt(list,date);writeCheck({date,keys:list.map(hoursKey),copied:true});if(copyNow(text)){hoursSaid='The question is copied. Paste it in ChatGPT and send it.';setTimeout(showWhen,300);return}e.preventDefault();navigator.clipboard?.writeText(text).then(()=>{hoursSaid='The question is copied. Open ChatGPT and paste it.';showWhen()}).catch(()=>{hoursSaid='Could not copy the question. Tap the button again.';showWhen()})};
 paste.onclick=async()=>{let text='';try{text=await navigator.clipboard.readText()}catch(e){hoursByHand=true;hoursSaid='Paste the answer into the field.';showWhen();return}if(!text.trim()){hoursSaid='Nothing is copied yet. In ChatGPT tap Copy on the answer, then come back.';showWhen();return}takeHours(text)};
 cancel.onclick=()=>{hoursSaid='';writeCheck(null);showWhen()};
 box.append(make('b','','What is open '+(dayWords(date)==='Today'||dayWords(date)==='Tomorrow'?dayWords(date).toLowerCase():'on '+dayWords(date))+'?'),make('div','note','ChatGPT looks at all '+list.length+' stops, with holidays and one-off closures. Your plan stays as it is.'),ask,paste);
 if(hoursByHand){const field=make('textarea'),use=make('button','','Use this answer');field.id='hoursText';field.rows=4;field.placeholder='Paste the answer here';field.setAttribute('aria-label','Answer from ChatGPT');use.onclick=()=>takeHours(field.value);box.append(field,use)}
 box.append(said,chatHelp(),cancel);root.append(box);
}
function showWhen(){
 // What is being typed or pasted by hand is not thrown away by a redraw.
 const typed=document.getElementById('hoursText')?.value||'';drawWhen();const field=document.getElementById('hoursText');if(field&&typed)field.value=typed;
}
// The day can be changed until the walk has begun.
const dayOpen=()=>!onWalkScreen()&&!walkBegun()&&!manyDays()&&canPlan()&&(activeStopsNow().some(s=>!baseKind(s))||oldMarks().length>0);
// One line above "Start the walk": from when to when.
function showDayLine(){
 const root=document.getElementById('dayLine');if(!root)return;root.replaceChildren();document.querySelectorAll('.day-line-more').forEach(e=>e.remove());if(!dayOpen())return;
 const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;if(tag==='button')e.type='button';return e},list=activeStopsNow().filter(s=>!baseKind(s)),date=routeMeta().date||'',start=startOfDay(),past=!!date&&date<dayKey();
 const timed=list.filter(s=>clock(s.arrivalTime)),empty=timed.length&&timed.length<list.length?list.length-timed.length:0,last=timed.length&&!empty?planTimes(start):null,more=(text,click)=>{const b=make('button','secondary day-line-more',text);b.onclick=click;root.after(b)};
 const words=make('span','',past?'This plan was for '+(date===addDays(dayKey(),-1)?'yesterday':dayWords(date,true)):(date?dayWords(date)+', ':'')+(date||timed.length?(date?'':'From ')+start+(last&&!last.over?' to about '+about(last.end):''):'When do you go?'));
 if(empty&&!past)words.append(make('small','',empty===1?'1 stop has no time yet':empty+' stops have no time yet'));
 const change=make('button',past?'secondary':'link',past?'Choose a new day':date?'Change':'Choose the day');change.id='changeDay';if(date&&!past)change.setAttribute('aria-label','Change the day');change.onclick=()=>openWhen('day');root.append(words,change);
 if(!past&&date===dayKey()&&oldMarks().length&&!walkOn()&&!halfWalked())more('Take off the old marks',()=>changeWithUndo(()=>oldMarks().forEach(s=>{s.visited=false;s.skip='';s.markedAt='';s.actualArrivalAt='';s.actualDepartureAt=''}),'The walk starts from the beginning',finishText()));
 if(empty&&date&&!past)more('Work out the times',()=>setWhen(date,start));
}
function hintRow(text,about,action,click,no){
 const row=document.createElement('div'),words=document.createElement('span'),go=document.createElement('button');row.className='list-hint';words.textContent=text;if(about){const small=document.createElement('small');small.textContent=about;words.append(small)}go.type='button';go.textContent=action;go.onclick=click;row.append(words,go);
 if(no){const b=document.createElement('button');b.type='button';b.className='hint-no';b.textContent='×';b.setAttribute('aria-label',no[0]);b.onclick=no[1];row.append(b)}return row;
}
// Not looked up yet: a quiet line above the stops. What is closed or not confirmed is written under the stop itself.
function showHoursHint(){
 const root=document.getElementById('hoursHint'),date=routeMeta().date||'',list=activeStopsNow().filter(s=>!baseKind(s)),left=anyAI()&&!demoPlan()&&dayOpen()&&date>=dayKey()?list.filter(s=>!checkedFor(s,date)):[],text=left.length?holidayText(date,list)||'':'',sign=left.length?text+'|1':'';
 document.getElementById('hoursTool').hidden=!anyAI()||demoPlan()||!(dayOpen()&&date>=dayKey()&&list.length);if(root.dataset.sign===sign)return;root.dataset.sign=sign;root.replaceChildren();if(!left.length)return;
 const row=hintRow('Opening hours are not checked',text,'Check',()=>{openWhen('hours');writeCheck({date});showWhen()});row.classList.add('quiet');root.append(row);
}
let skyPill=null;
function showSky(){
 const w=dayOpen()?dayWeather():null;if(!w){skyPill?.remove();skyPill=null;return}
 if(!skyPill){skyPill=L.control({position:'bottomright'});skyPill.onAdd=()=>{const b=document.createElement('button');b.type='button';b.id='skyPill';L.DomEvent.disableClickPropagation(b);b.onclick=()=>openWhen('weather');return b};skyPill.addTo(map)}
 const b=skyPill.getContainer(),kind=w.snow?'snow':w.rain?'rain':w.windy?'wind':w.sky,text=[{snow:'Snow',rain:'Rain',wind:'Windy'}[kind],Number.isFinite(w.low)?w.low===w.high?w.low+'°':w.low+' to '+w.high+'°':''].filter(Boolean).join(', '),sign=kind+text+w.text;
 if(b.dataset.sign===sign)return;b.dataset.sign=sign;b.className='leaflet-control sky-pill'+(w.bad?' bad':'');b.innerHTML='<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">'+SKY_ICONS[kind]+'</svg>';b.append(text);b.setAttribute('aria-label','Weather: '+w.text);
}
function drawWhen(){
 const root=document.getElementById('whenCard'),list=activeStopsNow().filter(s=>!baseKind(s)),make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;if(tag==='button')e.type='button';return e},focused=document.activeElement?.id;
 root.innerHTML='';showDayLine();showOldNotes();showHoursHint();showSky();root.hidden=!dayOpen()||!list.length;if(root.hidden){whenForm=null;if(openedDrop()?.id==='whenSheet')closeDrop();return}
 const date=routeMeta().date||'',start=startOfDay(),past=!!date&&date<dayKey();
 if(!whenForm){
  if(whenPart==='day'||!date||past||!list.length){root.hidden=true;return}
  root.append(make('h2','',whenPart==='hours'?'Opening hours':dayWords(date)+(savedMeta().city?' in '+savedMeta().city:'')));
  if(whenPart==='hours')showHours(root,list,date,make);else showWeather(root,make);
  return;
 }
 const f=whenForm,today=dayKey(),pick=make('div','when-days'),plan=clock(f.start)?planTimes(f.start):null,box=make('div','when-form');
 [['Today',today],['Tomorrow',addDays(today,1)],['Another day','']].forEach(([text,d])=>{const b=make('button','secondary',text),on=d?!f.other&&f.date===d:f.other;b.setAttribute('aria-pressed',String(on));b.onclick=()=>{f.other=!d;if(d){f.date=d;if(d===today&&clockMs(f.start)<Date.now()){const n=Math.ceil((Date.now()+5*MIN)/(15*MIN))*15*MIN;if(dayKey(new Date(n))===today)f.start=timeText(n)}}showWhen()};pick.append(b)});
 root.append(make('h2','','When do you go?'));box.append(pick);
 if(f.other){const day=make('input');day.type='date';day.id='whenDate';day.min=today;day.value=f.date;day.setAttribute('aria-label','Day of the walk');day.onchange=()=>{f.date=day.value;showWhen()};box.append(day)}
 const row=make('label','own-time'),time=make('input');time.type='time';time.id='whenStart';time.value=f.start;time.onchange=()=>{f.start=time.value;showWhen()};row.append(make('span','',dayStart()||baseKind(activeStopsNow()[0])?'Start at':'At the first stop at'),time);box.append(row);
 const notes=[];if(plan&&f.date){
  plan.rows.filter(x=>x.late).forEach(x=>notes.push('You would get to '+x.s.name+' at about '+timeText(x.time)+', but you must be there by '+clock(x.s.arrivalTime)+'.'));
  plan.rows.forEach(x=>{const why=hoursTrouble(x.s,x.time,f.date);if(why)notes.push(x.s.name+' at '+timeText(x.time)+': '+why.replace(/^C/,'c').replace(/^O/,'o').replace(/^L/,'l')+'.')});
  const holiday=holidayText(f.date,list);if(holiday)notes.push(holiday);
  if(date&&f.date!==date&&list.some(s=>s.openingHours&&!checkedFor(s,f.date)))notes.push('The opening hours were found for '+dayWords(date,true).replace(/^[TY]/,x=>x.toLowerCase())+'. Check them for the new day.');
 }
 const ok=make('button','','Work out the times');ok.disabled=!plan||!f.date||f.date<today||plan.over;ok.onclick=()=>setWhen(f.date,f.start);
 box.append(make('div','note',!plan?'Choose a start time.':plan.over?'Too late to start: the last stop would be after midnight.':'First stop at about '+timeText((plan.rows.find(x=>!baseKind(x.s))||plan.rows[0])?.time)+', finish about '+about(plan.end)+'.'));
 if(notes.length){const ul=make('ul','when-notes');notes.slice(0,5).forEach(n=>ul.append(make('li','',n)));box.append(ul)}
 const no=make('button','link','Cancel');no.onclick=closeDrop;box.append(ok,no);root.append(box);if(focused==='whenStart'||focused==='whenDate')document.getElementById(focused)?.focus({preventScroll:true});
}
// Times in the list: the plan before the walk, the real expectation on the way.
let timeRows=[];
function liveTimes(){if(!walkOn()||!onTheWalk())return null;const from=whereNow();return from&&from.free?new Map(timeline(from).map(r=>[r.stop,r.eta])):null}
function liveText(s,eta){const plan=clock(s.arrivalTime);return Number.isFinite(eta)&&(!plan||Math.abs(eta-clockMs(plan))>=10*MIN)?'About '+about(eta)+(plan?', planned '+plan:''):''}
// How the walk goes against its plan, and when it ends if nothing changes. Waiting longer at a stop moves it on by itself.
function paceText(){
 const from=walkOn()&&onTheWalk()&&walkBegun()?whereNow():null;if(!from)return '';const rows=timeline(from),last=rows.at(-1);let time=last?last.leave:from.current?from.free:NaN,before=last?.stop||from.current;
 if(!Number.isFinite(time)||!before)return '';backTo().forEach(h=>{time+=wayTime(before,h)*MIN;before=h});
 const next=rows.find(r=>clock(r.stop.arrivalTime)&&!baseKind(r.stop)&&!hasSetTime(r.stop)),off=next?Math.round((next.eta-clockMs(next.stop.arrivalTime))/(5*MIN))*5:0,long=n=>n<60?n+' min':Math.floor(n/60)+' h'+(n%60?' '+n%60+' min':'');
 return (off>=10?'About '+long(off)+' behind the plan. ':off<=-10?'About '+long(-off)+' ahead of the plan. ':'')+'Finish about '+about(time)+'.'+windText();
}
function showRowTimes(){
 const pace=document.getElementById('paceLine');if(pace){let text=paceText();if(document.getElementById('walkFacts'))text=text.replace(/^About [^.]*? the plan\. /,''); // the sign says it already
  if(pace.textContent!==text)pace.textContent=text}
 const live=liveTimes();timeRows.forEach(({s,node,warn,view,address})=>{const eta=live?.get(s),now=isAhead(s)?liveText(s,eta):'',plan=s.arrivalTime&&!hasSetTime(s)?clock(s.arrivalTime)||s.arrivalTime:'',text=[s.visited&&visitWords(s)?visitWords(s):now&&!hasSetTime(s)?now:plan,kindText(s),address].filter(Boolean).join(' · ');if(node.textContent!==text)node.textContent=text;
  const day=hasDays()?dayPlan.find(d=>d.n===s.day)?.date:savedMeta().date,why=isAhead(s)?hoursTrouble(s,Number.isFinite(eta)?eta:clockMs(s.arrivalTime),day||''):'';const doubt=!why&&isAhead(s)&&day&&checkedFor(s,day)?.text==='not confirmed'?'Opening hours are not confirmed. Look at the site or call.':'';if(warn.textContent!==(why||doubt)){warn.textContent=why||doubt;warn.classList.toggle('soft',!why)}const seen=why?'':viewWords(s,live);if(view.textContent!==seen)view.textContent=seen});
}
// After stops change places the planned times of those days follow, but only when they no longer fit one after another.
// Set times never move, and a meal is not moved to an earlier hour.
function tidyTimes(days=[]){
 let changed=false;
 (hasDays()?days:[0]).forEach(n=>{
  const list=stops.filter(s=>(!n||s.day===n)&&!s.visited&&!s.skip),known=list.map(s=>clockMs(s.arrivalTime)).filter(Number.isFinite),way=(a,b)=>isGap(a,b)?rideGuess(a,b):walkMinutes(a,b);
  if(!known.length||list.every((s,i)=>{const a=list[i-1],from=clockMs(a?.arrivalTime),to=clockMs(s.arrivalTime);return !Number.isFinite(from)||!Number.isFinite(to)||to>=from+(stayMinutes(a)+way(a,s)-10)*MIN})&&known.every((t,i)=>!i||t>=known[i-1]))return;
  const plan=[],date=(n?dayPlan.find(d=>d.n===n)?.date:savedMeta().date)||'';let time=Math.min(...known),before=null;
  for(const [i,s] of list.entries()){
   const set=clockMs(s.arrivalTime);if(before&&!(baseKind(before)&&plan.every(([x])=>baseKind(x))))time+=way(before,s)*MIN;
   if(Number.isFinite(set)&&(hasSetTime(s)||isMeal(s)))time=Math.max(time,set);
   if(!hasSetTime(s))time=Math.ceil(bestBegin(list,i,time,date)/(5*MIN))*5*MIN;
   plan.push([s,time]);time+=stayMinutes(s)*MIN;before=s;
  }
  if(time>=clockMs('23:59'))return;
  plan.forEach(([s,t])=>{if(!hasSetTime(s)&&clock(s.arrivalTime)&&clock(s.arrivalTime)!==timeText(t)){s.arrivalTime=timeText(t);changed=true;}});
 });
 return changed;
}
function moveToDay(group,n){
 const list=stops.filter(x=>x.day===n&&!group.includes(x)),twice=group.length>1?group.filter(s=>list.some(x=>sameSpot(x,s))):[],moved=group.filter(s=>!twice.includes(s));
 const was=new Map(group.map(s=>[s,s.day])),close=moved.filter(isMeal).map(s=>[s,list.find(x=>isMeal(x)&&Math.abs(clockMs(x.arrivalTime)-clockMs(s.arrivalTime))<2*HOUR)]).find(p=>p[1]);
 changeWithUndo(()=>{
  // Dinner stays at the end of the day; the rest goes where the walk gets longer by the least.
  moved.forEach(s=>{const at=isMeal(s)&&clock(s.arrivalTime)?Math.max(list.reduce((k,x,i)=>x.visited||clock(x.arrivalTime)&&clock(x.arrivalTime)<=clock(s.arrivalTime)?i+1:k,0),0):bestSpot(list,[s]);s.day=n;s.skip='';list.splice(at,0,s)});
  openStop=null;stops=[...stops.filter(x=>!group.includes(x)&&x.day!==n),...list];sortIntoDays();tidyTimes([...new Set([...group.map(s=>was.get(s)),n])]);
 },(moved.length?moved.map(s=>s.name).join(' and ')+(moved.length>1?' are':' is')+' now on ':'Nothing to repeat on ')+dayName(dayPlan.find(d=>d.n===n)),(twice.length?twice.map(s=>s.name).join(' and ')+(twice.length>1?' were':' was')+' already there. ':'')+'Planned times are worked out again. '+(close?'Two meals are close together now: '+close[1].name+' and '+close[0].name+'. ':'')+'Check opening hours for that day.');
}
// What can leave a day so that a long ride goes away: the places on one side of it that have neighbours on another day.
function gapMoves(a,b){
 const list=activeStopsNow().filter(s=>s.day===a.day),at=list.indexOf(b),cut=k=>k>0&&isGap(list[k-1],list[k]);if(!hasDays()||at<1)return[];
 let from=at-1,to=at+1;while(from>0&&!cut(from))from--;while(to<list.length&&!cut(to))to++;
 return [list.slice(at,to),list.slice(from,at)].filter(g=>!g.some(s=>s.fixed||baseKind(s))&&g.length<list.length).map(group=>({group,days:dayPlan.filter(d=>d.n!==a.day).map(d=>({d,near:Math.min(...stops.filter(s=>s.day===d.n&&s.skip!=='skipped').map(x=>Math.min(...group.map(s=>metres(s,x)))))})).filter(x=>x.near<=3000).sort((x,y)=>x.near-y.near)})).filter(x=>x.days.length).sort((x,y)=>x.group.length-y.group.length).slice(0,1);
}
function showGapMoves(a,b){
 const key=legKey(a,b),node=document.createElement('div'),move=gapMoves(a,b)[0];node.className='leg-answer';if(!move)return;
 const names=move.group.map(s=>s.name),text=document.createElement('div'),row=document.createElement('div');row.className='row';row.style.cssText='flex-wrap:wrap;margin:8px 0 0';
 text.textContent='Move '+(names.length>2?names.slice(0,-1).join(', ')+' and '+names[names.length-1]:names.join(' and '))+' to a day when you are nearby anyway:';node.append(text);
 move.days.forEach(({d})=>{const x=document.createElement('button');x.type='button';x.className='secondary';x.textContent=dayName(d);x.onclick=()=>{legAnswer=null;moveToDay(move.group,d.n)};row.append(x)});
 const twice=move.group.filter(s=>move.days.some(({d})=>stops.some(x=>x.day===d.n&&sameSpot(x,s)))),meal=move.group.filter(isMeal);
 const note=[twice.length&&twice.map(s=>s.name).join(' and ')+(twice.length>1?' are':' is')+' already in the plan on another day and will not be repeated there.',meal.length&&'Then plan another meal for this day: '+meal.map(s=>s.name).join(' and ')+' moves too.'].filter(Boolean).join(' ');
 if(note){const p=document.createElement('div');p.className='note';p.style.margin='8px 0 0';p.textContent=note;node.append(row,p);}else node.append(row);
 const close=document.createElement('button');close.type='button';close.className='link';close.textContent='Leave as it is';close.onclick=()=>{legAnswer=null;showLegs()};node.append(close);
 legAnswer={key,node};showLegs();
}
// Moves places that lie close together as one group, only when that saves at least 2 km. Set times, meals and visited places
// stay on their day, and no day gets longer than ten hours, dinner included.
function planNearby(){
 const days=new Map(dayPlan.map(d=>[d.n,stops.filter(s=>s.day===d.n)])),before=[...days.values()].reduce((n,l)=>n+pathOf(l),0),moved=new Map();
 const stays=s=>s.visited||s.fixed||isMeal(s)||!!baseKind(s),load=list=>list.reduce((n,s)=>n+stayMinutes(s),0)+spread(list,m=>m*1.3/75>TOO_FAR?40:m*1.3/75);
 const limit=n=>Math.max(dayPlan.find(d=>d.n===n)?.budget||600,600);
 for(let step=0;step<20;step++){
  let best=null;
  days.forEach((list,from)=>{
   const groups=[];list.forEach(s=>{const near=groups.filter(g=>g.some(x=>metres(x,s)<=1500));const joined=[...near.flat(),s];near.forEach(g=>groups.splice(groups.indexOf(g),1));groups.push(joined)});
   groups.filter(g=>g.length<list.length&&!g.some(stays)).forEach(group=>{const g=list.filter(s=>group.includes(s)),rest=list.filter(s=>!group.includes(s));
    days.forEach((target,to)=>{if(to===from)return;const at=bestSpot(target,g),next=[...target.slice(0,at),...g,...target.slice(at)],gain=spread(list)-spread(rest)-(spread(next)-spread(target));
     if(gain>=2000&&gain>(best?.gain||0)&&load(next)<=Math.max(limit(to),load(target)))best={gain,from,to,rest,next,g};});});
  });
  if(!best)break;
  days.set(best.from,best.rest);days.set(best.to,best.next);best.g.forEach(s=>moved.set(s,best.to));
 }
 const list=[...moved].filter(([s,n])=>s.day!==n);
 return {days,list,saved:before-[...days.values()].reduce((n,l)=>n+pathOf(l),0)};
}
function groupNearby(){
 const root=document.getElementById('smartStartResults'),plan=planNearby();root.innerHTML='';
 if(!plan.list.length){root.textContent='Places close together are already on the same day.'+(document.querySelector('.leg.gap button')?' This day still has a ride: tap “Move to another day” next to it.':'');return}
 const card=document.createElement('div'),title=document.createElement('b'),list=document.createElement('ul'),note=document.createElement('div'),row=document.createElement('div'),yes=document.createElement('button'),no=document.createElement('button');
 card.className='order-card';title.textContent=plan.saved>=1000?'About '+Math.round(plan.saved/1000)+' km less on the way':'Nearby places on the same day';list.style.cssText='margin:0;padding-left:20px;line-height:1.5';
 plan.list.forEach(([s,n])=>{const li=document.createElement('li');li.textContent=s.name+': Day '+s.day+' → Day '+n;list.append(li)});
 note.className='note';note.textContent='Meals and set times stay where they are. Check opening hours for the new day.';row.className='row';yes.type=no.type='button';yes.textContent='Move them';no.textContent='Leave as it is';no.className='secondary';
 no.onclick=()=>{root.innerHTML=''};yes.onclick=()=>{root.innerHTML='';const fresh=planNearby();if(!fresh.list.length)return;changeWithUndo(()=>{fresh.days.forEach((l,n)=>l.forEach(s=>{s.day=n}));stops=[...fresh.days.values()].flat();tidyTimes([...fresh.days.keys()])},'Nearby places are on the same day now',fresh.saved>=1000?'About '+Math.round(fresh.saved/1000)+' km less on the way.':'')};
 row.append(yes,no);card.append(title,list,note,row);root.append(card);
}
// New stops join the open day. Within a day the order stays as it is.
function sortIntoDays(){
 if(!hasDays())return;
 stops.forEach((s,i)=>{if(!dayPlan.some(d=>d.n===s.day))s.day=dayView||stops[i-1]?.day||1});
 stops=[...stops].sort((a,b)=>a.day-b.day);
}
function neighbour(i,d){let j=i+d;while(stops[j]&&!(inDay(stops[j])&&stops[j].day===stops[i].day))j+=d;return stops[j]?j:-1}
function renderDays(){
 // Only a route that is already here can be split; ChatGPT splits a new one by itself.
 const planner=document.getElementById('lwTripPlanner');if(planner){planner.hidden=stops.length<2;document.getElementById('lwTripPlannerName').textContent=hasDays()?'Change the days':'Split into days';}
 const bar=document.getElementById('dayBar');bar.innerHTML='';if(!hasDays())return;
 let pressed=null;
 [...dayPlan,null].forEach(d=>{const b=document.createElement('button'),list=d?stops.filter(s=>s.day===d.n):stops,left=list.filter(s=>!s.visited&&!s.skip&&!baseKind(s)).length;b.type='button';b.textContent=d?dayName(d):'All days';
  const small=document.createElement('small');small.textContent=list.length&&!left?'done ✓':left===1?'1 stop left':left+' stops left';b.appendChild(small);
  const on=dayView===(d?d.n:0);b.setAttribute('aria-pressed',String(on));if(on)pressed=b;b.onclick=()=>showDay(d?d.n:0);bar.appendChild(b)});
 if(pressed)bar.scrollLeft=pressed.offsetLeft-bar.offsetLeft-40;
}
function daysForCloud(){return dayPlan.map(d=>({dayNumber:d.n,date:d.date||'',title:'Day '+d.n,startTime:d.startTime||'10:00',timeBudgetMinutes:d.budget||480,stopIndexes:stops.map((s,i)=>s.day===d.n?i:-1).filter(i=>i>=0)}))}
// A stop is still ahead unless it was visited, skipped, or passed without an answer yet ('unsure').
function isAhead(s){return !s.visited&&!s.skip&&inDay(s)}
function activeStopsNow(){return stops.filter(isAhead)}
// The walk starts at the first visited stop, or at the first stop ahead when nothing is visited yet.
function walkStart(){const on=wentOn(),day=on?dayKey(new Date(on.at)):'';return stops.find(s=>s.visited&&inDay(s)&&!(day&&s.markedAt&&dayKey(new Date(s.markedAt))<day))||stops.find(isAhead)||null}
