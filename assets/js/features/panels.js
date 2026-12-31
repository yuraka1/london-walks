// ---- One line at the bottom, options on demand ----
// Nothing stands above the map. What matters right now shows as one line over the tabs; its options
// open in a sheet. Everything that can wait is listed under "Plan the route".
const SHEET_CARDS={plan:'planCard',passed:'passedCard',late:'lateCard',order:'orderCard',rain:'rainCard',meal:'mealCard'};
let sheetOpen=false,sheetKind='',sheetReturn=null;
function sheetNow(){
 const has=id=>!!document.getElementById(id).firstChild;
 return has('planCard')?'plan':has('passedCard')?'passed':has('lateCard')?(lateDone?'done':'late'):startAsk?.state==='show'&&has('orderCard')?'order':has('mealCard')&&(!walkBegun()||!has('rainCard'))?'meal':has('rainCard')?'rain':'';
}
// The tools of the plan and the day of the walk come up in the same way.
let dropFrom=null,whenPart='day'; // 'day' | 'weather' | 'hours'
const openedDrop=()=>document.querySelector('.drop[open]');
function openDrop(id){const drop=document.getElementById(id),was=openedDrop();if(sheetOpen)closeSheet();if(was!==drop){if(was)was.close();else dropFrom=document.activeElement;drop.show()}document.body.classList.add('drop-open');const box=drop.querySelector('.drop-box');box.toHalf?.();box.focus({preventScroll:true});box.scrollTop=0}
// What the server answers is said where the person is: in the sheet while it is open, under the stops otherwise.
function walkTiles(){
 const box=document.getElementById('menuWalk'),next=activeStopsNow()[0],on=walkOn(),put=(text,about,click,id)=>{const b=document.createElement('button'),small=document.createElement('small');b.type='button';b.id=id;small.textContent=about;b.append(text,small);b.onclick=()=>{closeDrop();if(screenNow()!=='route')window.lwShowScreen('route');click()};box.append(b)};box.replaceChildren();
 const add=()=>{if(on)showPlan(true);window.lwShowScreen('route');if(document.getElementById('addPanel').style.display!=='block')toggleAdd()};
 if(on){put('Whole day','All stops and times',openDay,'openPlan');if(next&&canPlan())put('Plans changed','Late, tired, hungry…',openChanged,'plansChanged')}
 if(canPlan()&&stops.length)put('Add a place','It finds its turn',add,'addPlace');
 if(!on&&canPlan()&&stops.length)put('Change plan','Order, times…',openTools,'planTools');
 if(ticketStops().length||filesHere().length)put('Tickets','Codes, passes, prices',openTickets,'ticketsTile');
 if(on&&document.getElementById('suggestionTools').style.display!=='none')put('Add an idea','For any day',()=>{window.lwShowScreen('ideas');document.getElementById('suggestionTitle')?.focus()},'addIdea');
 if(on&&next&&window.lwCanMeet?.())put('Meet here','Call the others',()=>window.lwMeetForm(),'meetHere');
 if(on)put(next?'Pause the walk':'End the walk',next?'Go on later':'Your marks stay',endWalk,'pauseWalk');document.getElementById('pauseWalk')?.classList.toggle('ends',!next);
 window.lwShowSaveState?.();
}
// The man is the walk: his menu is about it, on every screen. Without a walk there is only the menu of the app.
function tapWalk(){if(openedDrop()?.id==='walkSheet')closeDrop();else if(!stops.length)window.lwToggleAccountMenu();else{window.lwToggleAccountMenu(false);openWalkSheet()}}
function openWalkSheet(){walkTiles();document.getElementById('walkSheetName').textContent=screenNow()==='route'?'This walk':walkName()||String(routeMeta().title||'').trim()||'This walk';document.getElementById('walkMore').setAttribute('aria-expanded','true');document.getElementById('cloudEditMode').after(document.getElementById('cloudActionFeedback'));window.lwShowSaveState?.();openDrop('walkSheet');dressMan()}
function closeDrop(){const drop=openedDrop();if(!drop)return;drop.close();document.body.classList.remove('drop-open');if(drop.id==='walkSheet'){document.getElementById('walkMore').setAttribute('aria-expanded','false');dressMan()}if(drop.id==='walkSheet')document.getElementById('saveNote').after(document.getElementById('cloudActionFeedback'));if(drop.id==='whenSheet'){whenForm=null;hoursSaid='';hoursByHand=false;writeCheck(null);showWhen()}dropFrom?.focus?.({preventScroll:true});dropFrom=null}
function openTools(){['smartStartResults','routeExtraResults'].forEach(id=>document.getElementById(id).replaceChildren());showPlanHints();openDrop('routeOptions')}
function openWhen(part){
 whenPart=part;hoursSaid='';const date=routeMeta().date||'',past=!!date&&date<dayKey();
 whenForm=part==='day'?{date:past||!date?addDays(dayKey(),1):date,start:startOfDay(),other:!past&&!!date&&date>addDays(dayKey(),1)}:null;
 showWhen();if(!document.getElementById('whenCard').hidden)openDrop('whenSheet');
}
function openSheet(){closeDrop();sheetReturn=sheetOpen?sheetReturn:document.activeElement;sheetKind=sheetNow();if(!sheetKind)return;sheetOpen=true;updateNotice();const box=document.getElementById('sheetBox');box.toHalf?.();box.focus({preventScroll:true});box.scrollTop=0;}
function closeSheet(){
 if(!sheetOpen)return;sheetOpen=false;mealAsked=false;rainAsked=false;
 if(planB&&document.getElementById('planCard').firstChild)closePlanB();
 updateNotice();sheetReturn?.focus?.({preventScroll:true});sheetReturn=null;
}
function dismissed(){try{const off=JSON.parse(localStorage.getItem('lw-notice-off')||'{}');return off.day===dayKey()?off.keys:[]}catch(e){return []}}
function noticeNow(){
 // A new version can wait: it never interrupts a walk or another question.
 return urgentNotice()||(newVersion&&!walkBegun()&&sheetNow()!=='plan'?{kind:'update',title:'A new version is ready',action:'Update',key:'update|'+newVersion}:null);
}
function urgentNotice(){
 const kind=sheetNow();if(!kind||kind==='plan')return null;
 const card=document.getElementById(SHEET_CARDS[kind==='done'?'late':kind]),title=card.querySelector('b')?.textContent||'';
 if(kind==='done')return {kind,title,action:'Undo',key:''};
 if(kind==='passed')return {kind,title,action:'Answer',key:'passed|'+title};
 if(kind==='late')return {kind,title,action:'Options',key:title};
 if(kind==='order')return {kind,title:startAsk.title,action:'Show',key:'order|'+startAsk.at};
 // Rain and food are worth a line only when they are close; before that they wait in the plan.
 if(kind==='rain')return onTheWalk()&&forecastWet(Date.now(),Date.now()+2*HOUR)>0?{kind,title,action:'Options',key:'rain|'+(routeMeta().title||'')}:null;
 const need=planB?.meal;
 return need&&onWalkScreen()&&need.at-Date.now()<1.5*HOUR?{kind,title:need.kind==='Snack'?'Time for a break at about '+about(need.at):need.kind+' at about '+about(need.at),action:'Find a place',key:'meal|'+mealKey(need)}:null;
}
// What is said about this walk now also stands on its round button. Hidden below, it loses the number and stays in the panel.
function showNews(){
 const found=urgentNotice(),news=found&&found.kind!=='done'?found:null,row=document.getElementById('walkNews');
 row.hidden=!news;document.getElementById('walkCount').hidden=!news||dismissed().includes(news.key);
 row.querySelector('span').textContent=news?.title||'';row.querySelector('b').textContent=news?.action||'';row.onclick=()=>{closeDrop();if(screenNow()!=='route')window.lwShowScreen('route');openSheet()};
 nameMore();
}
function nameMore(){const more=document.getElementById('walkMore'),said=document.getElementById('walkCount').hidden?'':document.querySelector('#walkNews span').textContent+'. ';more.setAttribute('aria-label',(audioNow?(audioRuns()?'Playing: ':'Paused: ')+audioNow.title+'. ':'')+said+(more.classList.contains('unsaved')?'Not saved yet. ':'')+'This walk: save, share and more')}
function updateNotice(){
 if(startAsk?.state==='show'&&startAskOver(startAsk))endStartAsk();
 const kind=sheetNow(),sheet=document.getElementById('sheet'),bar=document.getElementById('notice');
 // The sheet follows its own question to the next step, but never jumps to another subject.
 if(sheetOpen&&kind!==sheetKind){if(kind==='plan')sheetKind=kind;else{sheetOpen=false;mealAsked=false;rainAsked=false;}}
 sheet.hidden=!sheetOpen;document.body.classList.toggle('sheet-open',sheetOpen);
 Object.entries(SHEET_CARDS).forEach(([name,id])=>{document.getElementById(id).hidden=name!==(kind==='done'?'late':kind)});
 showNews();
 const found=sheetOpen?null:noticeNow(),show=!!found&&!dismissed().includes(found.key);
 bar.hidden=!show;document.body.classList.toggle('has-notice',show);
 if(show){
  bar.dataset.kind=found.kind;
  const text=document.getElementById('noticeText');if(text.textContent!==found.title)text.textContent=found.title;
  document.getElementById('noticeAction').textContent=found.action;
  document.getElementById('noticeMain').onclick=found.kind==='done'?undoLate:found.kind==='update'?()=>void refreshApp():openSheet;
  document.getElementById('noticeClose').onclick=()=>{if(found.kind==='done'){lateDone=null;refreshTimes();}else localStorage.setItem('lw-notice-off',JSON.stringify({day:dayKey(),keys:[...dismissed(),found.key]}));updateNotice()};
 }
 showPlanHints();
}
// What the plan could still use: food and rain, each opening the same sheet.
let hintsShown='',mealAsked=false;
function askMealNow(need){localStorage.setItem('lw-meals-no',JSON.stringify(mealsDeclined().filter(k=>k!==mealKey(need))));mealAsked=mealKey(need);mealShown='';document.getElementById('rainCard').innerHTML='';rainShown='';refreshTimes();openSheet()}
function showPlanHints(){
 const meals=mealsToday(),plan=canPlan()&&!onWalkScreen()&&!manyDays();let rain='';
 if(forecast&&rainWanted()&&!manyDays()){
  const from=whereNow()||{point:null,free:clockMs(routeMeta().startTime)||Date.now(),current:null,list:activeStopsNow()},offset=walkOffset(),exposure=rainExposure(from,offset).total;rain=exposure>=20?rainTitle(from,timeline(from),offset):'';
 }
 const name=need=>need.kind==='Snack'?'A break':need.kind,when=need=>'at about '+about(need.at),change=document.getElementById('changePlan');change.hidden=!canPlan()||!stops.some(isAhead);
 const sign=JSON.stringify([meals.map(n=>[n.kind,about(n.at),n.after.name,n.full]),rain]);
 if(sign!==hintsShown){hintsShown=sign;
  document.getElementById('planHints').replaceChildren(...meals.map(need=>{const b=document.createElement('button'),i=document.createElement('i'),t=document.createElement('span'),small=document.createElement('small');b.type='button';b.className='tool';i.textContent=need.kind==='Snack'?'☕':'🍽';i.setAttribute('aria-hidden','true');small.textContent=need.full?mealEffect(need):'At about '+about(need.at)+', near '+need.after.name;t.append(need.kind==='Snack'?'Plan a break':'Plan '+need.kind.toLowerCase(),small);b.append(i,t);b.onclick=()=>askMealNow(need);return b}));
  document.getElementById('rainToolWords').textContent=rain||'Go somewhere dry instead'}
 // In the list the line stands after the stop where it is time to eat. A redraw of the list takes it away, so it is put back.
 const off=mealsDeclined(),want=plan?meals.filter(n=>!off.includes(mealKey(n))&&isAhead(n.after)):[],key=want.map(n=>[n.kind,about(n.at),stops.indexOf(n.after),mealEffect(n)].join()).join(';'),list=document.getElementById('stops');
 if(key===(list.dataset.meals||'')&&list.querySelectorAll('.list-hint').length===want.length)return;list.dataset.meals=key;list.querySelectorAll('.list-hint').forEach(e=>e.remove());
 want.forEach(need=>{const row=timeRows.find(r=>r.s===need.after)?.node.closest('.stop');row?.after(hintRow(name(need)+' '+when(need),mealEffect(need),'Find',()=>askMealNow(need),['No, thanks',()=>{localStorage.setItem('lw-meals-no',JSON.stringify([...mealsDeclined(),mealKey(need)].slice(-40)));planB=null;refreshTimes()}]))});
}

let lwAppActivated=false;
