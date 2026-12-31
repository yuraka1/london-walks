// ---- The planner in the app: the form, the plan, a change in words, what it costs, and saving it after signing in ----
// Everything is asked through services/ask-ai.js. With the old way by hand switched on, the form and the card on the plan give way to it.
// The walk on the phone changes only when a good answer is here, and one tap brings the one before back. docs/AI_TASKS.md
// The trial also has example days of a few cities, made by supabase/functions/plan-trip: those have prices of their own (docs/TRIAL.md).
const DEMO_PRICES='Example prices of this trial. Nobody has checked them, and nothing can be bought here.';
const PLAN_LIKES=['History','Views','Museums','Art','Architecture','Parks','For children','Good food','Shops','Quiet places'],PLAN_PACES=[['easy','Easy'],['normal','Normal'],['full','See a lot']];
const planParts=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;if(tag==='button')e.type='button';return e};
let planBusy='',planSaid='',planOpen2=false,planMore=false,planTrouble=false;
// An example day, not a plan of our own: its answers were kept in the form of plan-trip.
const demoPlan=()=>{const k=LW_CONFIG.trial&&!manualAI()&&readStore('lw-plan');return !!k?.ask&&k.ask.v!==2};
const askPlanner=body=>askServer('plan-trip',body);
// Where they sleep goes out without its name and only roughly.
const hiddenHome=s=>baseKind(s)==='hotel'?{name:'The place where we sleep',lat:Number(Number(s.lat).toFixed(2)),lon:Number(Number(s.lon).toFixed(2))}:{name:s.name.replace(/\s+/g,' ').trim().slice(0,200)||'A stop',lat:Number(Number(s.lat).toFixed(4)),lon:Number(Number(s.lon).toFixed(4))};

// ---- The form: who, for how much, what they like. Kept on the phone, also through signing in. ----
function planForm(){
 const f=readStore('lw-plan-form')||{},g=ticketGroup(),n=(v,low,high,or)=>Number.isInteger(v)&&v>=low&&v<=high?v:or;
 return {adults:Math.max(1,Math.min(9,g.adult+g.student+g.senior)),children:g.child.length,budget:n(f.budget,1,1e7,0),currency:/^[A-Z]{3}$/.test(f.currency)?f.currency:'',likes:(Array.isArray(f.likes)?f.likes:[]).filter(x=>PLAN_LIKES.includes(x)),pace:PLAN_PACES.some(([k])=>k===f.pace)?f.pace:'normal',food:String(f.food||'').slice(0,200),access:String(f.access||'').slice(0,200)};
}
function setPlanForm(change){const {adults,children,...f}=planForm();localStorage.setItem('lw-plan-form',JSON.stringify({...f,...change}));showPlanForm()}
// The same people as in the tickets: there they get ages, here only how many they are.
function setPeople(kind,by){
 const g=ticketGroup();
 if(kind==='children')by>0?g.child.push(10):g.child.pop();
 else if(by>0)g.adult++;else if(g.adult)g.adult--;else if(g.senior)g.senior--;else if(g.student)g.student--;
 peopleChanged(g);
}
// Who goes is kept with the walk too, so a phone that does not know it yet counts for the same people.
function peopleChanged(g){localStorage.setItem('lw-ticket-group',JSON.stringify(g));const k=readStore('lw-plan');if(k?.ask?.v===2)localStorage.setItem('lw-plan',JSON.stringify({...k,ask:{...k.ask,group:g}}));refitTickets();showPlanForm();if(demoPlan())void recountPlan();else showPlanBox()}
// Prices we already have for these kinds of people are counted for the new number of them; for another age they are asked again.
function refitTickets(){const set=ticketsOf(),people=ticketPeople();if(!set||set.way||!people.length||JSON.stringify(set.people)===JSON.stringify(people))return;const next=setFor(set,people);if(next)localStorage.setItem('lw-tickets',JSON.stringify(ticketSets().map(t=>t.at===set.at?next:t)))}
const planCities=()=>LW_CONFIG.trial&&readStore('lw-cities')?.cities||[];
const cityOf=name=>{const n=String(name||'').trim().toLowerCase();return n&&planCities().find(c=>c.name.toLowerCase()===n||n.startsWith(c.name.toLowerCase()+','))||null};
let citiesAsked=false;
async function loadCities(){
 const kept=readStore('lw-cities');if(!LW_CONFIG.trial||citiesAsked||!featureOn('ai_planner')||kept?.cities?.length&&Date.now()-kept.at<DAY)return;citiesAsked=true;
 try{const {cities}=await askPlanner({task:'cities'});localStorage.setItem('lw-cities',JSON.stringify({at:Date.now(),cities}));showPlanForm()}catch(e){citiesAsked=false}
}
const DAY=24*3600000;
function stepper(name,n,low,high,change){
 const row=planParts('div','ticket-step'),less=planParts('button','secondary','−'),more=planParts('button','secondary','+');less.setAttribute('aria-label','Fewer: '+name);more.setAttribute('aria-label','More: '+name);less.disabled=n<=low;more.disabled=n>=high;less.onclick=()=>change(-1);more.onclick=()=>change(1);
 row.append(planParts('span','',name),less,planParts('b','',String(n)),more);return row;
}
const PLAN_SMALL='The plan is made by AI and can be wrong: check what matters. Do not write names or home addresses here.';
function showPlanForm(){
 const at=id=>document.getElementById(id),home=at('newWalk'),inApp=!manualAI(),ideas=!!ideaPick().length,wish=at('tripRequest');let box=at('planForm');if(inApp)void loadCities();
 if(!box){
  if(!inApp)return;box=planParts('div');box.id='planForm';wish.before(box);const cities=planParts('div','ask-chips three plan-cities'),go=planParts('button','','Make the plan'),example=planParts('button','link'),tours=planParts('div','plan-tours'),small=planParts('div','note plan-small',PLAN_SMALL);cities.id='planCities';tours.id='planTours';tours.setAttribute('role','group');tours.setAttribute('aria-label','Tours by guides');document.querySelector('#walkAsk .ask-where').after(cities,tours);small.id='planSmall';
  wish.addEventListener('input',e=>{if(!manualAI())localStorage.setItem('lw-trip-request',e.target.value)});
  go.id='planButton';go.onclick=()=>{if(featureOn('ai_planner'))void(ideaPick().length?ideasInApp():makePlan());else{window.lwShowScreen('route');startMyself()}};example.id='planExample';example.onclick=()=>void openExample();at('plannerStatus').after(go,example,small);
 }
 // The way through ChatGPT and this one are never on the screen together.
 for(const id of ['askButton','pasteButton','planHelp'])at(id).hidden=inApp;if(inApp)at('pasteBox').hidden=true;at('askButton').style.display=inApp?'none':'';for(const id of ['planCities','planForm','planButton','planExample','planSmall'])at(id).hidden=!inApp;showTours();if(inApp&&!ideas)toursSoon();
 document.querySelector('label[for=tripRequest]').hidden=inApp&&!ideas;if(!inApp){wish.hidden=false;home.classList.remove('by-hand','no-guides');wish.removeAttribute('maxlength');wish.removeAttribute('aria-label');home.removeAttribute('aria-busy');return}
 wish.maxLength=ideas?500:300;if(ideas)wish.removeAttribute('aria-label');else{wish.placeholder='Anything else? e.g. my son loves trains';wish.setAttribute('aria-label','Anything else?')}box.hidden=ideas;
 const f=planForm(),typing=box.contains(document.activeElement)?document.activeElement.id:'',city=cityOf(walkAsk().where),chips=(id,list,on,pick)=>{const row=planParts('div','ask-chips'+(list.length===3?' three':' plan-likes'));if(id)row.id=id;list.forEach(([key,text])=>{const b=planParts('button','',text);b.setAttribute('aria-pressed',String(on(key)));b.onclick=()=>{pick(key);if(id)[...document.querySelectorAll('#'+id+' button')].find(x=>x.textContent===text)?.focus({preventScroll:true})};row.append(b)});return row},part=(name,...inside)=>{const row=planParts('div','ask-row');row.setAttribute('role','group');row.setAttribute('aria-label',name);row.append(planParts('b','',name),...inside);return row};
 const cities=at('planCities'),known=planCities();cities.hidden=!known.length;cities.replaceChildren(...chips('',known.map(c=>[c.name,c.name]),k=>city?.name===k,k=>{setAsk({where:k,near:null})}).children);
 const fields=['planBudget','planFood','planAccess'];if(!fields.includes(typing)){
  const money=planParts('div','plan-money'),sum=planParts('input'),cur=planParts('b');sum.id='planBudget';sum.inputMode='numeric';sum.placeholder='No limit';sum.setAttribute('aria-label','Budget for all of you');sum.value=f.budget||'';sum.onchange=()=>{const n=Math.round(Number(sum.value.replace(/[\s,]/g,'')));setPlanForm({budget:n>0&&n<=1e7?n:0});sum.value=planForm().budget||''};
  const own=planCurrency();cur.id='planCurrency';cur.textContent=own;money.append(sum,own?cur:currencyPick(planParts,showPlanForm));
  const ages=planParts('div','ticket-ages'),g=ticketGroup();g.child.forEach((age,i)=>{const l=planParts('label','','Age '),s=planParts('select');s.setAttribute('aria-label','Age of child '+(i+1));for(let a=0;a<18;a++)s.add(new Option(a?String(a):'under 1',a,false,a===age));s.onchange=()=>{g.child[i]=Number(s.value);peopleChanged(g)};l.append(s);ages.append(l)});
  const more=planParts('details','form-more'),name=planParts('summary','','More wishes'),text=(id,label,value,hint)=>{const l=planParts('label','',label),i=planParts('input');l.htmlFor=i.id=id;i.maxLength=200;i.value=value;i.placeholder=hint;i.onchange=()=>setPlanForm({[id==='planFood'?'food':'access']:i.value.trim()});return[l,i]};more.open=planMore;more.ontoggle=()=>{planMore=more.open};
  more.append(name,part('How much to see?',chips('planPace',PLAN_PACES,k=>k===f.pace,k=>setPlanForm({pace:k}))),...text('planFood','Food',f.food,'e.g. vegetarian'),...text('planAccess','What we need',f.access,'e.g. a pushchair, few stairs'));
  box.replaceChildren(part('Who is going?',stepper('Adults',f.adults,1,9,by=>setPeople('adults',by)),stepper('Children',f.children,0,6,by=>setPeople('children',by)),...(g.child.length?[ages]:[])),part('Budget for all of you',money),part('What do you like?',chips('planLikes',PLAN_LIKES.map(x=>[x,x]),k=>f.likes.includes(k),k=>setPlanForm({likes:f.likes.includes(k)?f.likes.filter(x=>x!==k):[...f.likes,k]}))),more);
 }
 const go=at('planButton'),example=at('planExample');go.disabled=!!planBusy;go.textContent=ideas?planBusy?'Making walks…':'Make walks':planBusy==='plan'?'Making the plan…':stops.length&&readStore('lw-plan')?'Make a new plan':'Make the plan';example.hidden=ideas||!city||!!planBusy;example.textContent='Or open an example day in '+(city?.name||'');example.classList.toggle('secondary',planTrouble);example.classList.toggle('link',!planTrouble);
 home.setAttribute('aria-busy',String(!!planBusy));
 // The planner is switched off: the form only finds what guides have there, and the places are added by hand. Not yet known: nothing is said.
 const on=featureOn('ai_planner'),small=at('planSmall');wish.hidden=!on;small.textContent=on?PLAN_SMALL:readStore('lw-flags')?'Planning by AI is switched off for now. Your walks are here as always.':flagsLost?'Planning by AI cannot be reached right now. Your walks are here as always.':'';
 if(!on){box.hidden=true;document.querySelector('label[for=tripRequest]').hidden=example.hidden=true;go.textContent='Add places myself';go.hidden=!readStore('lw-flags')&&!flagsLost||stops.length>0||!!home.closest('#startForm')}
 home.classList.toggle('by-hand',!on);home.classList.toggle('no-guides',!on&&!featureOn('guide_discovery'));
}
// Our own money, for the budget; prices of other money are compared by the rate of the day.
const planCurrency=()=>planForm().currency||homeCurrency();
const planEnd=a=>{const end=askEnd(a);return end>a.start?end:'23:30'};
// The form as our server takes it: ages, not names; where somebody is, only to about a hundred metres here and a kilometre there.
function routeAsk(){
 const a=walkAsk(),f=planForm(),g=ticketGroup(),currency=planCurrency(),likes=document.getElementById('tripRequest').value.replace(/\s+/g,' ').trim().slice(0,300),near=a.near&&!a.where.trim()?{lat:Number(a.near.lat),lon:Number(a.near.lon)}:null;
 return {where:a.where.trim().slice(0,120),...(near?{near}:{}),date:a.date,days:a.long==='days'?a.days:1,start:a.start,end:planEnd(a),likes,group:{adults:f.adults,children:g.child},interests:f.likes.map(x=>x.toLowerCase()),pace:f.pace,food:f.food,access:f.access,budget:f.budget&&currency?{amount:f.budget,currency}:null,...(tourPick()&&toursList.some(t=>t.id===tourPick().id)?{tour:tourPick().id}:{})};
}
// The same for an example day.
function planAsk(){
 const a=walkAsk(),f=planForm(),city=cityOf(a.where),end=askEnd(a),likes=f.likes.map(x=>x.toLowerCase()),wishes=document.getElementById('tripRequest').value.replace(/\s+/g,' ').trim().slice(0,300),currency=city?.currency||'';
 return {schemaVersion:1,destination:city?.name||a.where.trim(),startDate:a.date,days:a.long==='days'?a.days:1,startTime:a.start,endTime:end>a.start?end:'23:30',group:{adults:f.adults,children:f.children},interests:likes,budget:f.budget&&currency&&currency===planCurrency()?{amount:f.budget,currency}:null,pace:f.pace,food:f.food,access:f.access,...(wishes?{wishes}:{}),language:guideLang().slice(0,2)};
}
function planWait(what){planBusy=what;planSaid='';showPlanForm();showPlanBox()}
async function makePlan(){
 if(planBusy)return;const ask=routeAsk();planTrouble=false;
 if(!ask.near&&ask.where.length<2){plannerMessage('First write where.');document.getElementById('askPlace').focus();return}
 if(ask.near&&nearOld(walkAsk().near))return findAsk('Found you. Now tap “Make the plan” again.');
 if(!await window.lwMayReplace())return plannerMessage('Nothing changed. Your walk is still open.');
 planWait('plan');plannerMessage('Making your plan. It takes up to half a minute.');
 try{
  const answer=await askAI('route',ask);planBefore=null;planOpen2=false;planSaid='';
  toldStart();if(await takeRoute(answer,true)){const guide=takeTold(answer),{start,end,food,access,pace,interests,budget}=ask;localStorage.setItem('lw-plan',JSON.stringify({ask:{v:2,group:ticketGroup(),start,end,food,access,pace,interests,budget,...(guide?{guide}:{}),made:madeOf(stops)}}));plannerMessage('');save();showPlanBox()}
 }catch(e){planTrouble=!!cityOf(ask.where);plannerMessage(e.message+(['guest','guests','you'].includes(e.code)?'':' Your answers are kept.'))}
 finally{planWait('')}
}
async function openExample(){
 if(planBusy)return;const ask=planAsk();if(!await window.lwMayReplace())return;planWait('example');
 try{const {plan}=await askPlanner({...ask,ask:crypto.randomUUID(),task:'example'});openPlan(plan,{...ask,days:1});planTrouble=false;plannerMessage('')}catch(e){plannerMessage(e.message)}finally{planWait('')}
}

// ---- From the plan of the server to the stops of the app, and back ----
const samePoint=(s,p)=>Math.abs(Number(s.lat)-p.lat)<1e-5&&Math.abs(Number(s.lon)-p.lng)<1e-5;
const statusWords={demo:'Example, not checked',estimated:'Estimate',unverified:'Not checked',verified:'Checked'};
// Prices and their labels stay beside the stops, so the list, the menu of a stop and the sums speak of the same.
const planFacts=plan=>plan.days.flatMap(d=>d.stops).map(s=>({lat:s.coordinates.lat,lng:s.coordinates.lng,cost:s.estimatedCost?.amount??null,currency:s.estimatedCost?.currency||'',status:s.status,hours:s.hours}));
function planStop(s,day,old){
 const hours=s.open?s.open.join('–'):s.hours==='closed'?'closed':'',said=hours&&hours+(s.status==='demo'?' (example hours)':'');
 const stop=old?{...old,visitMinutes:s.durationMinutes,arrivalTime:hasSetTime(old)||old.visited?old.arrivalTime:s.startTime,openingHours:said||old.openingHours||''}:{name:s.name,address:s.address||s.name,lat:s.coordinates.lat,lon:s.coordinates.lng,arrivalTime:s.startTime,visitMinutes:s.durationMinutes,openingHours:said,hoursSource:/^https:\/\//.test(s.source?.url||'')?s.source.url:'',notes:s.notes||'',...(kindRow(s.sort)?{kind:s.sort}:{}),fixed:false,slack:10};
 if(day)stop.day=day;else delete stop.day;if(!old&&s.kind==='restaurant')rememberMeal(stop,true);return stop;
}
function keepPlan(ask,plan){localStorage.setItem('lw-plan',JSON.stringify({ask,budget:plan.budget,facts:planFacts(plan),demo:plan.demo,sign:planSign()}))}
function putPlan(plan,ask,old=[]){
 setTimeout(fitMap,120); // all the places are seen at once, also while the walking route is still loading
 const many=plan.days.length>1,left=[...old],take=s=>{const i=left.findIndex(x=>samePoint(x,s.coordinates));return i<0?null:left.splice(i,1)[0]};
 stops=plan.days.flatMap((d,i)=>d.stops.map(s=>planStop(s,many?i+1:0,take(s))));
 // What was skipped is not in the answer and stays in the list.
 left.filter(s=>s.skip&&!s.visited).forEach(s=>stops.push(s));
 setDays(many?plan.days.map((d,i)=>({n:i+1,date:d.date||'',startTime:d.startTime})):[]);
 setMeta({date:plan.days[0].date||ask.startDate||'',startTime:plan.days[0].startTime});
}
function openPlan(plan,ask){
 const city=plan.destination.name,title=plan.days.length>1?city+', '+plan.days.length+' days':String(plan.days[0].title||'').replace(/^day 1\s*[:.–-]\s*/i,'')||city;
 localStorage.setItem('lw-previous-stops',JSON.stringify(stops));localStorage.removeItem('lw-extras');window.lwDetachCloudRoute();
 localStorage.setItem('lw-route-meta',JSON.stringify({title,city}));putPlan(plan,ask);planBefore=null;planOpen2=false;planSaid='';keepPlan({...ask,destination:city},plan);save();
 window.lwShowScreen('route');routeActionMessage('Your plan is ready: '+title+', '+stops.length+(stops.length===1?' stop':' stops')+'.');
}
// What the planner is asked about: the walk as it stands now, also when it was opened from the list or changed by hand.
function planNow(){
 const kept=readStore('lw-plan'),meta=savedMeta(),city=kept?.ask?.destination||cityOf(meta.city)?.name;if(!city||!stops.length)return null;
 const f=planForm(),days=hasDays()?dayPlan:[{n:0,date:meta.date||'',startTime:clock(meta.startTime)}],ask={...(kept?.ask||{schemaVersion:1,destination:city,endTime:'20:00',interests:f.likes.map(x=>x.toLowerCase()),budget:null,pace:f.pace,food:f.food,access:f.access,language:guideLang().slice(0,2)})};delete ask.ask;
 const lists=days.map(d=>stops.filter(s=>(!d.n||s.day===d.n)&&(s.visited||!s.skip))),begin=(d,i)=>clock(d.startTime)||clock(lists[i][0]?.arrivalTime)||'10:00',starts=days.map(begin);
 if(days.length>7||lists.some(l=>l.length>30))return null;const late=starts.reduce((a,b)=>a>b?a:b),least=[ask.endTime,'21:00'].sort()[1],end=least>late?least:'23:59'; // what they ask for now may make the day longer than the form said
 // Where they sleep goes out without its name.
 return {...ask,days:days.length,startDate:days[0].date||'',startTime:starts[0]<end?starts[0]:'10:00',endTime:end,group:{adults:f.adults,children:f.children},starts,walk:lists.map(l=>l.map(s=>({name:baseKind(s)==='hotel'?'Hotel':s.name.slice(0,200),lat:Number(s.lat),lon:Number(s.lon),minutes:Math.min(1440,Math.round(baseKind(s)?0:stayMinutes(s))),...(hasSetTime(s)&&!s.visited?{at:clock(s.arrivalTime)}:{}),...(s.visited?{done:true}:{})})))};
}
// ---- What it costs is counted again after every change: a stop taken out, moved, added, or other people ----
const planSign=()=>JSON.stringify([stops.filter(s=>!s.skip||s.visited).map(s=>[s.name,Number(s.lat).toFixed(4),Number(s.lon).toFixed(4),s.day||0]),planForm().adults,planForm().children,savedMeta().date||'']);
let recountTimer=0,recountFailed='';
function recountSoon(){
 clearTimeout(recountTimer);if(!demoPlan())return;const kept=readStore('lw-plan');if(planBusy||document.body.classList.contains('simple'))return;if(!stops.length||!kept&&!cityOf(savedMeta().city)||kept?.sign===planSign()||recountFailed===planSign())return;
 recountTimer=setTimeout(()=>void recountPlan(),900);
}
async function recountPlan(){
 const now=planNow();if(!now||planBusy)return;const sign=planSign();
 try{
  const {walk,starts,...ask}=now,{plan}=await askPlanner({task:'count',...now,ask:crypto.randomUUID()});if(sign!==planSign()||planBusy)return;
  const kept=readStore('lw-plan');keepPlan(kept?.ask||ask,plan);recountFailed='';showPlanBox();
 }catch(e){recountFailed=sign;showPlanBox()}
}
const planFact=s=>{const f=readStore('lw-plan')?.facts?.find(f=>samePoint(s,f));return f?(f.cost===null?'No price known.':f.cost?'About '+moneyText(f.cost,f.currency)+' for all of you.':'Free.')+' '+(statusWords[f.status]||statusWords.unverified)+'.':''};

// ---- The card on the plan: the sum, a change in words, the tickets ----
let planBefore=null;
function planSnapshot(){return {stops:JSON.stringify(stops),days:JSON.stringify(dayPlan),meta:localStorage.getItem('lw-route-meta')||'{}',plan:localStorage.getItem('lw-plan')}}
// The whole walk goes out with numbers, and comes back as numbers with new times, and new places between them. What was visited, where they
// sleep and what is skipped stays whatever the answer says; a new place is looked up on the map like every other.
async function changeInWords(text){
 text=text.replace(/\s+/g,' ').trim().slice(0,300);if(planBusy)return;if(text.length<2)return document.getElementById('planChange')?.focus();
 const list=stops.filter(s=>s.visited||!s.skip),meta=savedMeta(),kept=readStore('lw-plan')?.ask||{},f=planForm(),g=ticketGroup(),before=planSnapshot(),was=JSON.stringify(stops),day=s=>hasDays()?dayPlan.some(d=>d.n===s.day)?s.day:dayPlan[0].n:1;
 if(list.length>60||dayPlan.length>14){planSaid='This plan is too long to change in words. Change it by hand.';showPlanBox();return}
 planWait('change');
 try{
  const answer=await askAI('change',{city:String(meta.city||'').slice(0,120),request:text,now:onTheWalk()&&walkBegun()?hourText(Date.now()):'',days:(hasDays()?dayPlan:[{n:1,date:meta.date,startTime:meta.startTime}]).map(d=>({n:d.n,date:String(d.date||'').slice(0,10),start:clock(d.startTime)||''})),end:clock(kept.end)||'',
   stops:list.map(s=>({...hiddenHome(s),day:day(s),at:clock(s.arrivalTime)||'',minutes:Math.min(1440,Math.max(0,Math.round(Number(s.visitMinutes)||0))),fixed:!!hasSetTime(s),done:!!s.visited,base:!!baseKind(s),meal:!!isMeal(s),needed:toldNeeded(s)&&!s.visited,least:toldLeast(s)})),group:{adults:f.adults,children:g.child},food:f.food||String(kept.food||''),access:f.access||String(kept.access||''),pace:f.pace,tickets:ticketFacts().slice(0,2000)});
  planSaid='Checking the places on the map…';showPlanBox();const {ready,lost}=await placesFrom(answer.stops.filter(p=>!p.keep),plain(meta.city)),found=new Map(ready.map(x=>[x.p,x.stop]));await exactPlaces(ready.map(x=>x.stop),plain(meta.city));plannerMessage('');
  if(JSON.stringify(stops)!==was)throw Error('The walk has changed meanwhile, so the answer was not used. Try again.');
  const used=new Set(),next=[],moved=[],times=[],added=[];
  for(const p of answer.stops){
   const old=p.keep?list[p.keep-1]:null,to=dayPlan.some(d=>d.n===p.day)?p.day:0;
   if(old){if(used.has(old))continue;used.add(old);const s={...old};if(!old.visited){const at=clock(p.arrivalTime);if(at){if(Math.abs(minutesOf(at)-minutesOf(clock(old.arrivalTime)||at))>=10&&!baseKind(old))times.push(old.name+' at '+at);s.arrivalTime=at}if(!baseKind(old)){if(p.visitMinutes>0)s.visitMinutes=p.visitMinutes;s.fixed=p.fixedTime===true&&!!at}if(to&&old.day!==to){moved.push(old.name+' to day '+to);s.day=to}}next.push(s);continue}
   const s=found.get(p);if(!s)continue;if(to)s.day=to;rememberPlace(s,p.indoors===true);rememberMeal(s,p.meal===true);rememberBest(s,p.best);next.push(s);added.push(s);
  }
  const out=list.filter(s=>!used.has(s)&&!s.visited),order=JSON.stringify(next.filter(s=>!added.includes(s)).map(placeKey))!==JSON.stringify(list.filter(s=>used.has(s)||s.visited).map(placeKey));
  list.filter(s=>s.visited&&!used.has(s)).forEach(s=>next.unshift(s));stops.filter(s=>!list.includes(s)).forEach(s=>next.push(s));
  const facts=[answer.held?.length?names2(answer.held)+(answer.held.length===1?' stays: it is a main stop':' stay: they are main stops')+' of the tour. You can take '+(answer.held.length===1?'it':'them')+' out by hand.':'',answer.order?'The main stops of the tour keep their order.':'',added.length?'Added: '+added.map(s=>s.name).join(', ')+'.':'',out.length?'Taken out: '+out.map(s=>s.name).join(', ')+'.':'',moved.length?'Moved: '+moved.join(', ')+'.':'',order&&!moved.length?'Another order.':'',times.length?'New times: '+times.slice(0,3).join(', ')+(times.length>3?' and '+(times.length-3)+' more':'')+'.':'',lost.length?'Not found on the map: '+lost.join(', ')+'.':'',unsureWords(added).trim()].filter(Boolean),changed=added.length||out.length||moved.length||order||JSON.stringify(next)!==was;
  planSaid=[plain(answer.reply),...facts].filter(Boolean).join(' ')||'Nothing had to change.';localStorage.removeItem('lw-plan-wish');{const field=document.getElementById('planChange');if(field)field.value=''}
  planBusy='';if(changed){stops=next;sortIntoDays();rememberMade(added);planBefore={...before,after:JSON.stringify(stops)};save()}else planBefore=null;
 }catch(e){planSaid=e.message+' Your plan is as it was.'}
 finally{planWait2()}
}
async function askChange(text){
 if(!demoPlan())return changeInWords(text);
 const now=planNow();if(!now||planBusy)return;if(text.trim().length<2)return document.getElementById('planChange')?.focus();
 const before=planSnapshot(),sign=planSign();planWait('change');planSaid='';showPlanBox();
 try{
  const {plan}=await askOnce({task:'change',...now,request:text.trim().slice(0,300)});
  if(sign!==planSign())throw Error('The walk has changed meanwhile, so the answer was not used. Try again.');
  const {walk,starts,...ask}=now,c=plan.changes||{},facts=[c.added?.length?'Added: '+c.added.join(', ')+'.':'',c.removed?.length?'Taken out: '+c.removed.join(', ')+'.':'',c.order?'Another order.':'',...(c.times||[]).map(t=>t+'.')].filter(Boolean);
  if(facts.length){putPlan(plan,ask,stops);keepPlan(readStore('lw-plan')?.ask||ask,plan);planBefore={...before,after:JSON.stringify(stops)}}else planBefore=null;
  planSaid=[plan.reply,...facts].filter(Boolean).join(' ');localStorage.removeItem('lw-plan-wish');{const field=document.getElementById('planChange');if(field)field.value=''}planBusy='';if(facts.length)save();
 }catch(e){planSaid=e.message+' Your plan is as it was.'}
 finally{planWait2()}
}
function planWait2(){const said=planSaid;planWait('');planSaid=said;showPlanBox()}
function undoPlan(){
 if(!planBefore)return;const b=planBefore;planBefore=null;stops=JSON.parse(b.stops);localStorage.setItem('lw-route-meta',b.meta);const days=JSON.parse(b.days);setDays(days);if(b.plan)localStorage.setItem('lw-plan',b.plan);planSaid='Your plan is as it was before.';save();showPlanBox();
}
// What the plan costs, from prices somebody found on the official pages: tickets and rides, worked out on the phone as in the tickets.
// Nothing is guessed: what has no price is named and not in the sum, and food is not in it at all.
function planCosts(){
 const set=ticketsOf();if(!set||set.demo)return{set:null,left:ticketStops()};
 const r=ticketSums(set),way=set.way?wayState(set).chosen:null,sum=r.best.sum+(way&&!way.missing&&!way.gaps?way.sum:0),unknown=r.best.rows.filter(x=>!x.x.ride&&x.unknown).map(x=>x.x.name);
 return{set,sum,unknown,left:r.missing,people:set.people.reduce((n,p)=>n+p.count,0),same:JSON.stringify(set.people)===JSON.stringify(ticketPeople()),way:!!way};
}
function setBudget(amount){const kept=readStore('lw-plan'),n=Math.round(Number(amount));localStorage.setItem('lw-plan',JSON.stringify({...kept,ask:{...(kept?.ask||{v:2}),budget:n>0&&n<=1e7?{amount:n,currency:kept?.ask?.budget?.currency||planCurrency()||planCosts().set?.currency||'EUR'}:null}}));showPlanBox()}
function costParts(kept){
 const c=planCosts(),limit=kept?.ask?.budget||null,parts=[],check=text=>{if(!featureOn('ai_planner'))return '';const b=planParts('button','secondary',pricesBusy?'Looking for prices…':text);b.id='planPrices';b.disabled=pricesBusy;b.onclick=()=>void askPrices();return b},wait=()=>planParts('div','note',pricesBusy?'It takes up to two minutes. You can go on meanwhile.':pricesSaid);
 if(!c.set){if(!c.left.length||!featureOn('ai_planner'))return parts;const row=planParts('div','plan-prices');row.append(planParts('span','',limit?'Your budget is '+moneyText(limit.amount,limit.currency)+'. Prices are not checked yet.':'Prices are not checked yet.'),check('Check prices'));parts.push(row);if(pricesBusy||pricesSaid)parts.push(wait());return parts}
 void askRates(c.set.currency);const money=n=>moneyText(n,c.set.currency),sum=planParts('button','plan-sum'),words=planParts('span'),rate=limit&&(limit.currency===c.set.currency?1:rateFor(c.set)?.to===limit.currency?rateFor(c.set).value:0),mine=n=>moneyText(Math.round(n),limit.currency),part=c.unknown.length||c.left.length;
 words.append(planParts('b','',(part?'At least ':'About ')+money(c.sum)+(c.people>1?' for '+c.people:'')),planParts('small','','Tickets'+(c.set.ride?' and city transport':'')+(c.way?', and the way there':'')+'. Food is not in it.'));
 if(limit){const over=rate?c.sum*rate-limit.amount:0;words.append(planParts('small',over>0?'plan-over':'',!rate?'Your budget: '+mine(limit.amount):over>0?mine(over)+' over your budget':mine(-over)+' left of your budget of '+mine(limit.amount)))}
 sum.id='planSum';sum.append(words,planParts('i','','›'));sum.setAttribute('aria-expanded',String(planOpen2));sum.onclick=()=>{planOpen2=!planOpen2;showPlanBox()};parts.push(sum);
 if(!c.same)parts.push(planParts('div','note','These prices are for '+groupWords(c.set.people)+'.'),check('Check prices for all of you'));
 else if(c.left.length)parts.push(planParts('div','note','No prices yet for '+names2(c.left.map(s=>s.name))+'.'),check('Check '+(c.left.length===1?'it':'them')));
 if(pricesBusy||pricesSaid)parts.push(wait());
 if(planOpen2){
  const lines=planParts('div','plan-lines'),field=planParts('div','plan-money'),label=planParts('label','','Budget'),input=planParts('input'),row=planParts('div','row'),tickets=planParts('button','secondary','Tickets'),again=planParts('button','secondary','New plan');
  if(c.unknown.length)lines.append(planParts('div','note','No price found for '+names2(c.unknown)+'.'));label.htmlFor=input.id='planLimit';input.inputMode='numeric';input.placeholder='No limit';input.value=limit?.amount||'';input.onchange=()=>setBudget(input.value.replace(/[\s,]/g,''));field.append(label,input,planParts('b','',limit?.currency||planCurrency()||c.set.currency));
  tickets.id='planTickets';tickets.onclick=()=>openTickets();again.id='planAgain';again.onclick=()=>window.lwShowScreen('create');row.append(tickets,again);lines.append(field,row);parts.push(lines);
 }
 return parts;
}
function showPlanBox(){
 let box=document.getElementById('planBox');if(!box&&manualAI())return;
 if(!box){box=planParts('section','planner');box.id='planBox';box.setAttribute('aria-label','Costs and changes');document.getElementById('changePlan').closest('.section').before(box);box.after(document.getElementById('saveNote'))}
 const kept=readStore('lw-plan'),able=!manualAI()&&canPlan()&&!!stops.length;box.hidden=!able||onWalkScreen()||document.body.classList.contains('simple');if(box.hidden)return;recountSoon();
 const b=kept?.budget,fresh=kept?.sign===planSign(),money=n=>moneyText(n,b.currency),wish=document.getElementById('planChange')?.value??localStorage.getItem('lw-plan-wish')??'',typing=document.activeElement?.id==='planChange';if(planBefore&&planBefore.after!==JSON.stringify(stops))planBefore=null;
 const parts=[];
 if(!demoPlan())parts.push(...tourParts(),...costParts(kept));
 else if(b?.currency){
  const sum=planParts('button','plan-sum'),words=planParts('span'),lines=planParts('div','plan-lines');words.append(planParts('b','',(b.withoutPrice?'At least ':'About ')+money(b.estimatedTotal)+(b.people>1?' for '+b.people:'')),planParts('small','',(b.people>1?money(b.perPerson)+' each. ':'')+(kept.demo?'Example prices':'Estimate')));
  if(b.limit!==null&&b.limit!==undefined){const over=b.estimatedTotal>b.limit;words.append(planParts('small',over?'plan-over':'',over?money(b.estimatedTotal-b.limit)+' over your budget':money(b.limit-b.estimatedTotal)+' left of your budget'))}
  sum.id='planSum';sum.append(words,planParts('i','','›'));sum.setAttribute('aria-expanded',String(planOpen2));sum.onclick=()=>{planOpen2=!planOpen2;showPlanBox()};parts.push(sum);
  if(!fresh)parts.push(planParts('div','note',recountFailed===planSign()?'The costs are from before your last change.':'Counting again…'));
  if(planOpen2){
   Object.entries(b.categories||{}).forEach(([k,v])=>{const row=planParts('div','ticket-row');row.append(planParts('span','',{tickets:'Tickets',food:'Food',transport:'City transport'}[k]||k),planParts('strong','',money(v)));lines.append(row)});
   if(b.withoutPrice)lines.append(planParts('div','note',b.withoutPrice===1?'One price is not known and not in the sum.':b.withoutPrice+' prices are not known and not in the sum.'));
   lines.append(planParts('div','note',(kept.demo?DEMO_PRICES+' ':'')+'Walking times and distances are estimates.'));
   const tickets=planParts('button','secondary','Tickets'),again=planParts('button','secondary','Change our answers');tickets.id='planTickets';tickets.onclick=()=>openTickets();again.id='planAgain';again.onclick=()=>window.lwShowScreen('create');const row=planParts('div','row');row.append(tickets,again);lines.append(row);parts.push(lines);
  }
 }else if(recountFailed!==planSign())parts.push(planParts('div','note','Counting the costs…'));
 const form=planParts('form','plan-change'),field=planParts('input'),go=planParts('button','',planBusy==='change'?'Changing…':'Change');field.id='planChange';field.maxLength=300;field.value=wish;field.placeholder='Change: e.g. add lunch';field.setAttribute('aria-label','What to change in the plan');field.enterKeyHint='go';field.oninput=()=>localStorage.setItem('lw-plan-wish',field.value);go.type='submit';go.disabled=field.disabled=!!planBusy;form.onsubmit=e=>{e.preventDefault();void askChange(field.value)};form.append(field,go);if(featureOn('ai_planner'))parts.push(form);else if(!parts.length&&!planBefore){box.hidden=true;return}
 const said=planParts('div','plan-said',planBusy==='change'?planSaid||'It takes about 10 seconds. Your plan stays until the new one is here.':planSaid);said.id='planSaid';said.setAttribute('role','status');
 if(planBefore&&!planBusy){const back=planParts('button','link','Undo');back.id='planUndo';back.onclick=undoPlan;said.append(' ',back)}
 parts.push(said);if(practiceNote())parts.push(planParts('div','note plan-practice',practiceNote()));box.replaceChildren(...parts);if(typing&&!planBusy){field.focus({preventScroll:true});field.setSelectionRange(field.value.length,field.value.length)}
}

// ---- Tickets: prices come from our server in the form the app already reads ----
// When only new places have no price, only they are asked about, and what is known stays.
let pricesBusy=false,pricesSaid='';
const pricesShown=()=>{showPlanBox();if(openedDrop()?.id==='ticketsSheet'&&!ticketDraft&&!ticketsHave)showTickets()};
async function askPrices(all=false){
 const g=ticketGroup(),people=ticketPeople(g),every=ticketStops(),set=ticketsOf(),known=!all&&set&&!set.demo&&JSON.stringify(set.people)===JSON.stringify(people)?set:null,left=known?every.filter(s=>!known.places[placeKey(s)]):[],part=left.length>0&&left.length<every.length,list=part?left:every;
 if(pricesBusy||!list.length)return;if(!people.length){pricesSaid='Add at least one person.';pricesShown();return}
 const more=part?known.more||[]:otherTypes(people),trips=part?[]:wayTrips(),home=trips.length?homeFrom():null,ask={at:Date.now(),keys:list.map(placeKey),people,more,ride:part?known.ride:g.ride,...(home?{way:{from:home,trips:trips.map(t=>({to:{name:wayPlace(t.out.to),lat:t.out.to.lat,lon:t.out.to.lon},back:{name:wayPlace(t.back.from),lat:t.back.from.lat,lon:t.back.from.lon}}))}}:{})};
 pricesBusy=true;pricesSaid='';pricesShown();
 try{
  const answer=await askAI('prices',{city:String(savedMeta().city||'').slice(0,120),ride:!part&&!!g.ride,people:[...people.map(p=>p.type),...more].slice(0,16),places:list.map(s=>({name:s.name.slice(0,200),address:String(s.address||'').slice(0,400),date:visitDate(s)||'',at:clock(s.arrivalTime)||''})),have:(set?.have||[]).slice(0,12).map(h=>(h.p.name+' ('+lengthWords(h.o)+')').slice(0,120)),
   ...(home?{way:{home:homeWords(home).slice(0,160),station:!!home.station,trips:trips.map(t=>({there:t.out.date,arriveBy:clock(t.out.at)||'',to:wayPlace(t.out.to).slice(0,200),address:String(t.out.to.address||'').slice(0,400),back:t.back.date,leaveAbout:clock(t.back.at)||'',backFrom:wayPlace(t.back.from).slice(0,200)}))}}:{})});
  pricesBusy=false;const made=shapeTickets(answer,ask),now=part&&ticketSets().find(t=>t.at===known.at);
  if(now&&made.currency===now.currency){
   if(!Object.values(made.places).some(p=>p.prices.some(x=>x!==null)))throw Error('No prices were found for '+names2(list.map(s=>s.name))+'.');
   made.passes.forEach(p=>{const same=now.passes.find(x=>x.name===p.name);if(!same)now.passes.push(p);else{same.covers=[...new Set([...same.covers,...p.covers])];same.partly=[...same.partly,...p.partly.filter(x=>!same.partly.some(y=>y.key===x.key))]}});
   Object.assign(now.places,made.places);now.discounts=[...now.discounts,...made.discounts.filter(d=>!now.discounts.some(x=>x.text===d.text))].slice(0,12);now.rev=(now.rev||0)+1;keepTickets(now);
  }else if(part){pricesSaid='These places are paid in another money. Ask for all prices again.'}
  else{localStorage.setItem('lw-tickets-ask',JSON.stringify(ask));takeTickets(asPasted(answer));localStorage.removeItem('lw-tickets-ask');pricesSaid=ticketsSaid;ticketsSaid=''}
 }catch(e){pricesBusy=false;pricesSaid=e.message}
 pricesShown();
}
function pricesInApp(root,make,list,people,g,set){
 if(!featureOn('ai_planner')){root.append(make('div','note','Looking for prices is switched off for now.'));return}
 const go=make('button','',pricesBusy?'Looking for prices…':set?'Check prices again':'Find tickets and prices'),said=make('div','note',pricesBusy?'It takes up to two minutes. You can close this and go on.':pricesSaid||ticketsSaid);go.id='ticketsAsk';go.disabled=pricesBusy;said.setAttribute('role','status');go.onclick=()=>void askPrices(true);
 root.append(go,said,make('div','note','We look at the official sites. Every price has its link, and what was not found is said.'));if(set&&!pricesBusy){const back=make('button','link','Back to the tickets');back.onclick=()=>{ticketsAgain=false;ticketsSaid='';pricesSaid='';showTickets()};root.append(back)}
}
let ticketsBusyHere=false;
function ticketsInApp(root,make,list,people,g,set){
 const go=make('button','',ticketsBusyHere?'One moment…':'Show tickets and prices'),said=make('div','note',ticketsSaid);go.id='ticketsAsk';go.disabled=ticketsBusyHere;said.setAttribute('role','status');
 go.onclick=async()=>{
  if(!people.length){ticketsSaid='Add at least one person.';showTickets();return}const city=readStore('lw-plan')?.ask?.destination||savedMeta().city||'';ticketsBusyHere=true;ticketsSaid='';showTickets();
  try{
   const data=await askPlanner({task:'tickets',destination:String(city).slice(0,100),people,places:list.map(s=>({name:s.name.slice(0,200),lat:Number(s.lat),lon:Number(s.lon)}))}),ask={at:Date.now(),keys:list.map(placeKey),people,more:[],ride:g.ride},made=shapeTickets(data,ask);made.demo=!!data.demo;
   // The sum on the plan has city transport only where a way is too long to walk, and the tickets say the same.
   const kinds=readStore('lw-plan')?.budget?.categories;if(kinds&&!kinds.transport)made.transport=[];
   if(!made.currency||!Object.keys(made.places).length&&!made.transport.length)throw Error('There are no ticket prices for these places.');
   const same=t=>Object.keys(t.places||{}).some(k=>made.places[k]);carryBought(made,ticketSets().find(same));localStorage.setItem('lw-tickets',JSON.stringify([made,...ticketSets().filter(t=>!same(t))].slice(0,6)));ticketsAgain=false;ticketsBusyHere=false;ticketsSaid='';showTickets();render();
  }catch(e){ticketsBusyHere=false;ticketsSaid=e.code==='no_places'?'There are no example prices for this city.':e.message;showTickets()}
 };
 root.append(go,said,make('div','note',DEMO_PRICES));if(set){const back=make('button','link','Back to the tickets');back.onclick=()=>{ticketsAgain=false;ticketsSaid='';showTickets()};root.append(back)}
}

// ---- Signing in when it is needed: to save. The plan and the answers stay on the phone all the time. ----
// One question at a time; the answer is true when somebody is signed in.
let signInDone=null;
function askSignIn(why,text,trouble=''){
 let box=document.getElementById('signInBox');
 if(!box){box=planParts('dialog');box.id='signInBox';box.setAttribute('aria-labelledby','signInTitle');document.body.append(box)}
 signInDone?.(false);const title=planParts('h2','',why||'Sign in'),said=planParts('p','sign-said'),cancel=planParts('button','secondary','Not now');title.id='signInTitle';said.setAttribute('role','alert');
 return new Promise(done=>{
  const end=ok=>{signInDone=null;if(!ok)localStorage.removeItem('lw-save-after');box.oncancel=null;if(box.open)box.close();done(ok)};signInDone=end;box.oncancel=e=>{e.preventDefault();end(false)};cancel.onclick=()=>end(false);
  const saving=why==='Sign in to save',go=planParts('button','','Continue with Google'),busy=on=>box.querySelectorAll('button').forEach(b=>b.disabled=on);go.id='signInGoogle';if(trouble)said.textContent=trouble;
  go.onclick=async()=>{said.textContent='';if(saving)localStorage.setItem('lw-save-after',String(Date.now()));busy(true);go.textContent='One moment…';const wrong=await window.lwGoogle();if(!wrong)return;localStorage.removeItem('lw-save-after');said.textContent=wrong;go.textContent='Continue with Google';busy(false)};
  // Back from Google with the button of the browser: the page is the one that was left.
  window.addEventListener('pageshow',e=>{if(e.persisted){go.textContent='Continue with Google';busy(false)}},{once:true});
  if(!LW_CONFIG.trial){box.replaceChildren(title,planParts('p','',text||(saving?'Your plan stays on this phone and is saved when you are back.':'With an account your walks are kept, on every phone you use.')),said,go,cancel);box.showModal();return}
  const form=planParts('form'),field=(id,label,type,auto)=>{const l=planParts('label','',label),i=planParts('input');l.htmlFor=i.id=id;i.type=type;i.autocomplete=auto;i.autocapitalize='none';i.spellcheck=false;i.required=true;return[l,i]},[l1,name]=field('signInName','Name','text','username'),[l2,pass]=field('signInPassword','Password','password','new-password'),make=planParts('button','','Make an account'),known=planParts('button','secondary','I have an account');make.type='submit';make.id='signInMake';known.id='signInKnown';name.maxLength=30;pass.maxLength=72;
  const run=async fresh=>{
   said.textContent='';const who=name.value.trim().toLowerCase();if(!/^[a-z0-9][a-z0-9_-]{2,29}$/.test(who)){said.textContent='The name needs 3 to 30 letters or digits, without spaces.';name.focus();return}if(pass.value.length<8){said.textContent='The password needs at least 8 signs.';pass.focus();return}
   for(const b of [make,known,cancel])b.disabled=true;(fresh?make:known).textContent='One moment…';
   try{await window.lwTrialSignIn(who,pass.value,fresh);end(true)}catch(e){said.textContent=e.message;make.textContent='Make an account';known.textContent='I have an account';for(const b of [make,known,cancel])b.disabled=false}
  };
  form.onsubmit=e=>{e.preventDefault();void run(true)};known.onclick=()=>void run(false);form.append(l1,name,l2,pass,make,known);
  box.replaceChildren(title,said,go,planParts('p','sign-about','The trial gets your name and email address from Google.'),planParts('p','sign-or','Or a trial account: make up a name and a password you use nowhere else. It is deleted after the trial.'),form,cancel);box.showModal();
 });
}
if(LW_CONFIG.trial){
 document.documentElement.classList.add('trial');
 // Google places are not a part of the trial, so what needs them is not offered.
 document.getElementById('nearbyOpen').style.display='none';
}
