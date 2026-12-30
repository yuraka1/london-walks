// ---- The planner in the app: the form, the plan, a change in words, what it costs, and saving it after signing in ----
// Only where LW_CONFIG.planner is on. The server chooses and counts (supabase/functions/plan-trip); this file asks and shows.
// The walk on the phone changes only when a good answer is here, and one tap brings the one before back. docs/TRIAL.md
const DEMO_PRICES='Example prices of this trial. Nobody has checked them, and nothing can be bought here.';
const PLAN_LIKES=['History','Views','Museums','Art','Architecture','Parks','For children','Good food','Shops','Quiet places'],PLAN_PACES=[['easy','Easy'],['normal','Normal'],['full','See a lot']];
const planParts=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;if(tag==='button')e.type='button';return e};
const readStore=name=>{try{const v=JSON.parse(localStorage.getItem(name)||'null');return v&&typeof v==='object'?v:null}catch(e){return null}};
let planBusy='',planSaid='',planOpen2=false,planMore=false,planTrouble=false;

// ---- Asking the server: with the account, or with a guest pass that ends by itself ----
let passAsked=null;
function guestPass(){
 const kept=readStore('lw-guest-pass');if(/^[0-9a-f]{64}$/.test(kept?.pass||'')&&Date.parse(kept.ends)>Date.now()+60000)return Promise.resolve(kept.pass);
 return passAsked||=sendPlanner({task:'pass'},{}).then(p=>{localStorage.setItem('lw-guest-pass',JSON.stringify(p));return p.pass}).finally(()=>{passAsked=null});
}
async function sendPlanner(body,who){
 let r;try{r=await fetch(LW_CONFIG.url+'/functions/v1/plan-trip',{method:'POST',headers:{'Content-Type':'application/json','apikey':LW_CONFIG.key,...who},body:JSON.stringify(body),signal:AbortSignal.timeout(90000)})}
 catch(e){throw Object.assign(Error(navigator.onLine===false?'No connection. Your plan is safe. Try again when you are online.':'The planner did not answer. Your plan is safe. Try again.'),{code:'lost'})}
 const data=await r.json().catch(()=>null);if(r.ok&&data)return data;
 throw Object.assign(Error(data?.error||'The planner did not answer. Try again.'),{code:data?.code||'down'});
}
async function askPlanner(body,again=true){
 const session=await window.lwSession?.();
 try{return await sendPlanner(body,session?{'Authorization':'Bearer '+session}:{'x-guest-pass':await guestPass()})}
 catch(e){if(e.code!=='pass'||!again)throw e;localStorage.removeItem('lw-guest-pass');return askPlanner(body,false)}
}
// The same question keeps its number until an answer came, so what was lost on the way is not planned and counted twice.
async function askOnce(body){
 const sign=JSON.stringify(body),before=readStore('lw-plan-sent'),ask=before?.sign===sign&&Date.now()-before.at<10*MIN?before.ask:crypto.randomUUID();
 localStorage.setItem('lw-plan-sent',JSON.stringify({sign,ask,at:Date.now()}));
 try{const data=await askPlanner({...body,ask});localStorage.removeItem('lw-plan-sent');return data}
 catch(e){if(e.code!=='lost'&&e.code!=='busy')localStorage.removeItem('lw-plan-sent');throw e}
}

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
 localStorage.setItem('lw-ticket-group',JSON.stringify(g));showPlanForm();void recountPlan();
}
const planCities=()=>readStore('lw-cities')?.cities||[];
const cityOf=name=>{const n=String(name||'').trim().toLowerCase();return n&&planCities().find(c=>c.name.toLowerCase()===n||n.startsWith(c.name.toLowerCase()+','))||null};
let citiesAsked=false;
async function loadCities(){
 const kept=readStore('lw-cities');if(citiesAsked||kept?.cities?.length&&Date.now()-kept.at<DAY)return;citiesAsked=true;
 try{const {cities}=await askPlanner({task:'cities'});localStorage.setItem('lw-cities',JSON.stringify({at:Date.now(),cities}));showPlanForm()}catch(e){citiesAsked=false}
}
const DAY=24*3600000;
function stepper(name,n,low,high,change){
 const row=planParts('div','ticket-step'),less=planParts('button','secondary','−'),more=planParts('button','secondary','+');less.setAttribute('aria-label','Fewer: '+name);more.setAttribute('aria-label','More: '+name);less.disabled=n<=low;more.disabled=n>=high;less.onclick=()=>change(-1);more.onclick=()=>change(1);
 row.append(planParts('span','',name),less,planParts('b','',String(n)),more);return row;
}
function showPlanForm(){
 const at=id=>document.getElementById(id),home=at('newWalk');let box=at('planForm');void loadCities();
 if(!box){
  box=planParts('div');box.id='planForm';at('tripRequest').before(box);const cities=planParts('div','ask-chips three plan-cities'),go=planParts('button','','Make the plan'),example=planParts('button','link');cities.id='planCities';document.querySelector('#walkAsk .ask-where').after(cities);
  // The way through ChatGPT is not needed here.
  for(const id of ['askNear','askButton','pasteButton','pasteBox','planHelp'])at(id).hidden=true;document.querySelector('label[for=tripRequest]').hidden=true;at('askButton').style.display='none';
  at('tripRequest').placeholder='Anything else? e.g. my son loves trains';at('tripRequest').maxLength=300;at('tripRequest').setAttribute('aria-label','Anything else?');at('tripRequest').addEventListener('input',e=>localStorage.setItem('lw-trip-request',e.target.value));
  go.id='planButton';go.onclick=()=>void makePlan();example.id='planExample';example.onclick=()=>void openExample();at('plannerStatus').after(go,example,planParts('div','note plan-small','The planner is an AI service. Do not write names or addresses here.'+(planCities().some(c=>c.demo)||LW_CONFIG.trial?' This trial knows a few cities, and its prices and opening hours are examples.':'')));
 }
 const f=planForm(),typing=box.contains(document.activeElement)?document.activeElement.id:'',city=cityOf(walkAsk().where),chips=(id,list,on,pick)=>{const row=planParts('div','ask-chips'+(list.length===3?' three':' plan-likes'));if(id)row.id=id;list.forEach(([key,text])=>{const b=planParts('button','',text);b.setAttribute('aria-pressed',String(on(key)));b.onclick=()=>{pick(key);if(id)[...document.querySelectorAll('#'+id+' button')].find(x=>x.textContent===text)?.focus({preventScroll:true})};row.append(b)});return row},part=(name,...inside)=>{const row=planParts('div','ask-row');row.setAttribute('role','group');row.setAttribute('aria-label',name);row.append(planParts('b','',name),...inside);return row};
 const cities=at('planCities'),known=planCities();cities.hidden=!known.length;cities.replaceChildren(...chips('',known.map(c=>[c.name,c.name]),k=>city?.name===k,k=>{setAsk({where:k,near:null})}).children);
 const fields=['planBudget','planFood','planAccess'];if(!fields.includes(typing)){
  const money=planParts('div','plan-money'),sum=planParts('input'),cur=planParts('b');sum.id='planBudget';sum.inputMode='numeric';sum.placeholder='No limit';sum.setAttribute('aria-label','Budget for all of you');sum.value=f.budget||'';sum.onchange=()=>{const n=Math.round(Number(sum.value.replace(/[\s,]/g,'')));setPlanForm({budget:n>0&&n<=1e7?n:0});sum.value=planForm().budget||''};
  // The planner adds up only one kind of money: the one of the city.
  const own=city?.currency||f.currency||'';cur.id='planCurrency';cur.textContent=own;money.append(sum,cur);
  const more=planParts('details','form-more'),name=planParts('summary','','More wishes'),text=(id,label,value,hint)=>{const l=planParts('label','',label),i=planParts('input');l.htmlFor=i.id=id;i.maxLength=200;i.value=value;i.placeholder=hint;i.onchange=()=>setPlanForm({[id==='planFood'?'food':'access']:i.value.trim()});return[l,i]};more.open=planMore;more.ontoggle=()=>{planMore=more.open};
  more.append(name,part('How much to see?',chips('planPace',PLAN_PACES,k=>k===f.pace,k=>setPlanForm({pace:k}))),...text('planFood','Food',f.food,'e.g. vegetarian'),...text('planAccess','What we need',f.access,'e.g. a pushchair, few stairs'));
  box.replaceChildren(part('Who is going?',stepper('Adults',f.adults,1,9,by=>setPeople('adults',by)),stepper('Children',f.children,0,6,by=>setPeople('children',by))),part('Budget for all of you',money),part('What do you like?',chips('planLikes',PLAN_LIKES.map(x=>[x,x]),k=>f.likes.includes(k),k=>setPlanForm({likes:f.likes.includes(k)?f.likes.filter(x=>x!==k):[...f.likes,k]}))),more);
 }
 const go=at('planButton'),example=at('planExample');go.disabled=!!planBusy;go.textContent=planBusy==='plan'?'Making the plan…':stops.length&&readStore('lw-plan')?'Make a new plan':'Make the plan';example.hidden=!city||!!planBusy;example.textContent='Or open an example day in '+(city?.name||'');example.classList.toggle('secondary',planTrouble);example.classList.toggle('link',!planTrouble);
 home.setAttribute('aria-busy',String(!!planBusy));
}
// The form as the planner takes it. The currency goes along only with a sum.
function planAsk(){
 const a=walkAsk(),f=planForm(),city=cityOf(a.where),end=askEnd(a),likes=f.likes.map(x=>x.toLowerCase()),wishes=document.getElementById('tripRequest').value.replace(/\s+/g,' ').trim().slice(0,300),currency=city?.currency||f.currency;
 return {schemaVersion:1,destination:city?.name||a.where.trim(),startDate:a.date,days:a.long==='days'?a.days:1,startTime:a.start,endTime:end>a.start?end:'23:30',group:{adults:f.adults,children:f.children},interests:likes,budget:f.budget&&currency?{amount:f.budget,currency}:null,pace:f.pace,food:f.food,access:f.access,...(wishes?{wishes}:{}),language:guideLang().slice(0,2)};
}
function planWait(what){planBusy=what;planSaid='';showPlanForm();showPlanBox()}
async function makePlan(){
 if(planBusy)return;const ask=planAsk();planTrouble=false;
 if(ask.destination.length<2){plannerMessage('First write where, or tap a city.');document.getElementById('askPlace').focus();return}
 if(!await window.lwMayReplace())return plannerMessage('Nothing changed. Your walk is still open.');
 planWait('plan');plannerMessage('Making your plan. It takes about 10 seconds.');
 try{const {plan}=await askOnce(ask);openPlan(plan,ask);plannerMessage('')}
 catch(e){planTrouble=!!cityOf(ask.destination);plannerMessage(e.code==='no_places'&&planCities().length?'This trial knows only '+names2(planCities().map(c=>c.name))+'.':e.message+(['guest','guests'].includes(e.code)?'':' Your answers are kept.'))}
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
 clearTimeout(recountTimer);const kept=readStore('lw-plan');if(planBusy||document.body.classList.contains('simple'))return;if(!stops.length||!kept&&!cityOf(savedMeta().city)||kept?.sign===planSign()||recountFailed===planSign())return;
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
async function askChange(text){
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
function showPlanBox(){
 if(!LW_CONFIG.planner)return;let box=document.getElementById('planBox');
 if(!box){box=planParts('section','planner');box.id='planBox';box.setAttribute('aria-label','Costs and changes');document.getElementById('changePlan').closest('.section').before(box);box.after(document.getElementById('saveNote'))}
 const kept=readStore('lw-plan'),able=canPlan()&&!!stops.length&&!!(kept||cityOf(savedMeta().city));box.hidden=!able||onWalkScreen()||document.body.classList.contains('simple');if(box.hidden)return;recountSoon();
 const b=kept?.budget,fresh=kept?.sign===planSign(),money=n=>moneyText(n,b.currency),wish=document.getElementById('planChange')?.value??localStorage.getItem('lw-plan-wish')??'',typing=document.activeElement?.id==='planChange';if(planBefore&&planBefore.after!==JSON.stringify(stops))planBefore=null;
 const parts=[];
 if(b?.currency){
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
 const form=planParts('form','plan-change'),field=planParts('input'),go=planParts('button','',planBusy==='change'?'Changing…':'Change');field.id='planChange';field.maxLength=300;field.value=wish;field.placeholder='What to change? e.g. add lunch';field.setAttribute('aria-label','What to change in the plan');field.enterKeyHint='go';field.oninput=()=>localStorage.setItem('lw-plan-wish',field.value);go.type='submit';go.disabled=field.disabled=!!planBusy;form.onsubmit=e=>{e.preventDefault();void askChange(field.value)};form.append(field,go);parts.push(form);
 const said=planParts('div','plan-said',planBusy==='change'?'It takes about 10 seconds. Your plan stays until the new one is here.':planSaid);said.id='planSaid';said.setAttribute('role','status');
 if(planBefore&&!planBusy){const back=planParts('button','link','Undo');back.id='planUndo';back.onclick=undoPlan;said.append(' ',back)}
 parts.push(said);box.replaceChildren(...parts);if(typing&&!planBusy){field.focus({preventScroll:true});field.setSelectionRange(field.value.length,field.value.length)}
}

// ---- Tickets: prices come from the server in the form the app already reads ----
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
function askSignIn(why){
 let box=document.getElementById('signInBox');
 if(!box){box=planParts('dialog');box.id='signInBox';box.setAttribute('aria-labelledby','signInTitle');document.body.append(box)}
 signInDone?.(false);const title=planParts('h2','',why||'Sign in'),said=planParts('p','sign-said'),cancel=planParts('button','secondary','Not now');title.id='signInTitle';said.setAttribute('role','alert');
 return new Promise(done=>{
  const end=ok=>{signInDone=null;box.oncancel=null;if(box.open)box.close();done(ok)};signInDone=end;box.oncancel=e=>{e.preventDefault();end(false)};cancel.onclick=()=>end(false);
  if(!LW_CONFIG.trial){const go=planParts('button','','Continue with Google');go.onclick=()=>void window.lwGoogle();box.replaceChildren(title,planParts('p','','Your plan stays on this phone and is saved when you are back.'),go,said,cancel);box.showModal();return}
  const form=planParts('form'),field=(id,label,type,auto)=>{const l=planParts('label','',label),i=planParts('input');l.htmlFor=i.id=id;i.type=type;i.autocomplete=auto;i.autocapitalize='none';i.spellcheck=false;i.required=true;return[l,i]},[l1,name]=field('signInName','Name','text','username'),[l2,pass]=field('signInPassword','Password','password','new-password'),make=planParts('button','','Make an account'),known=planParts('button','secondary','I have an account');make.type='submit';make.id='signInMake';known.id='signInKnown';name.maxLength=30;pass.maxLength=72;
  const run=async fresh=>{
   said.textContent='';const who=name.value.trim().toLowerCase();if(!/^[a-z0-9][a-z0-9_-]{2,29}$/.test(who)){said.textContent='The name needs 3 to 30 letters or digits, without spaces.';name.focus();return}if(pass.value.length<8){said.textContent='The password needs at least 8 signs.';pass.focus();return}
   for(const b of [make,known,cancel])b.disabled=true;(fresh?make:known).textContent='One moment…';
   try{await window.lwTrialSignIn(who,pass.value,fresh);end(true)}catch(e){said.textContent=e.message;make.textContent='Make an account';known.textContent='I have an account';for(const b of [make,known,cancel])b.disabled=false}
  };
  form.onsubmit=e=>{e.preventDefault();void run(true)};known.onclick=()=>void run(false);form.append(l1,name,l2,pass,make,known);
  box.replaceChildren(title,planParts('p','','This is a trial account: make up a name and a password you use nowhere else. It is deleted after the trial.'),form,said,cancel);box.showModal();
 });
}
if(LW_CONFIG.planner){
 document.documentElement.classList.add('in-app-planner');if(LW_CONFIG.trial)document.documentElement.classList.add('trial');
 // Google places are not a part of the trial, so what needs them is not offered.
 document.getElementById('nearbyOpen').style.display='none';
}
