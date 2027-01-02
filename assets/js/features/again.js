// ---- The same walk once more ----
// A walk that is over becomes a new one: the same places in the same order, nothing visited yet, no date and nothing that was true only for
// that day (set times, opening hours). It is a walk of its own: changing it changes nothing of the one before, which stays in My walks.
const AGAIN_KEPT=['name','address','lat','lon','arrivalTime','visitMinutes','notes','kind','slack','day'];
const againName=title=>(String(title||'').replace(/ \(again\)$/,'').trim()||'My walk').slice(0,150)+' (again)';
const freshStop=s=>({arrivalTime:'',visitMinutes:'',notes:'',slack:10,...Object.fromEntries(AGAIN_KEPT.filter(k=>s[k]!==undefined&&s[k]!==null).map(k=>[k,s[k]])),openingHours:'',hoursSource:'',fixed:false});
// The notes come along, because most of them are about the place. A booking, a meeting or a name in them may belong to the old day, and only
// a person can tell: so it is said, and each can be read and taken out. Who recommended a place is not a note of ours and stays.
const ownNote=s=>noteParts(s.notes).note;
let notesOpen=false;
function showOldNotes(){
 const root=document.getElementById('oldNotes'),list=savedMeta().oldNotes&&canPlan()&&!onWalkScreen()?stops.filter(ownNote):[],sign=list.length?JSON.stringify([notesOpen,list.map(s=>[s.name,s.notes])]):'';
 if(root.dataset.sign===sign)return;root.dataset.sign=sign;root.replaceChildren();if(!list.length)return;
 const done=()=>{notesOpen=false;const {oldNotes,...rest}=savedMeta();localStorage.setItem('lw-route-meta',JSON.stringify(rest));showOldNotes()},row=hintRow('Your notes came along',list.length===1?'1 note is from the walk before. Does it still fit?':list.length+' notes are from the walk before. Do they still fit?',notesOpen?'Done':'Read them',notesOpen?done:()=>{notesOpen=true;showOldNotes()},notesOpen?null:['Keep all notes',done]);
 root.append(row);if(!notesOpen)return;
 const box=document.createElement('div'),tip=document.createElement('div');box.className='old-notes';tip.className='note';tip.textContent='Look for bookings, meeting points and names that belong to the other day.';box.append(tip);
 list.forEach(s=>{const line=document.createElement('div'),text=document.createElement('div'),name=document.createElement('b'),words=document.createElement('p'),out=document.createElement('button');line.className='old-note';name.textContent=s.name;words.textContent=ownNote(s);text.append(name,words);out.type='button';out.className='secondary';out.textContent='Take out';out.setAttribute('aria-label','Take out the note of '+s.name);
  out.onclick=()=>changeWithUndo(()=>{const {from}=noteParts(s.notes);s.notes=from?from+'.':''},'The note of '+s.name+' is out','');line.append(text,out);box.append(line)});
 root.append(box);
}
// How they come and where the day ends belong to the plan. The place the phone was at, and the train of that day, do not.
function keptWays(was){const from=was.startAt||{},kept={};['endAt','finish','noBase','noWay','sleep'].forEach(k=>{if(was[k]!==undefined)kept[k]=was[k]});const how=Object.fromEntries(Object.entries(was.how||{}).filter(([n])=>!from[n]));return Object.keys(how).length?{...kept,how}:kept}
let againBusy=false;
async function walkAgain(){
 if(againBusy||!stops.length||!canPlan())return false;againBusy=true;
 try{
  // What was visited goes to the saved walk by itself, but only while that walk is the open one.
  if(await window.lwMarksLeft?.()){routeActionMessage('What you visited is not saved yet. Try again when there is a connection.');return false}
  if(window.lwMayReplace&&!await window.lwMayReplace())return false;
  const was=savedMeta(),ask=readStore('lw-plan')?.ask||{},field=document.getElementById('cloudRouteTitle'),title=againName(field?.value||was.title||was.city),list=stops.map(freshStop),days=hasDays()?dayPlan.map(d=>({...d,date:'',startTime:clock(d.startTime)||'10:00'})):[],start=days[0]?.startTime||clock(ask.start)||clock(was.startTime)||'10:00';
  localStorage.removeItem('lw-extras');localStorage.setItem('lw-previous-stops',JSON.stringify(stops));window.lwDetachCloudRoute?.(true);
  late=null;lateDone=null;goAsk=null;planOpen=false;peek=null;openStop=null;stops=list;localStorage.setItem('lw-route-meta',JSON.stringify({title,city:was.city||'',date:'',startTime:start,...(was.travelMode?{travelMode:was.travelMode}:{}),...keptWays(was),...(list.some(ownNote)?{oldNotes:true}:{})}));setDays(days);
  if(field)field.value=title;
  // The times of that day may have run late. They are counted from the start again.
  if(!hasDays()&&stops.some(s=>clock(s.arrivalTime))){const plan=planTimes(start);if(!plan.over)useTimes(plan)}
  save();window.lwShowScreen('route');openWhen('day');routeActionMessage('A new walk with the same places. Choose the day.');return true;
 }finally{againBusy=false}
}
// What the walk was, once it is over: the day, from when to when by the marks, and how many places. No distance: what was really walked is not known.
function walkSummary(){
 const seen=stops.filter(s=>s.visited&&!baseKind(s)),skipped=stops.filter(s=>!s.visited&&s.skip==='skipped').length,at=seen.flatMap(s=>[s.actualArrivalAt,s.actualDepartureAt]).map(x=>Date.parse(x||'')).filter(Number.isFinite).sort((a,b)=>a-b),from=at[0],to=at.at(-1),one=at.length&&dayKey(new Date(from))===dayKey(new Date(to));
 const when=!at.length?'':one?dayWords(dayKey(new Date(from)))+(to-from>=5*MIN?', '+timeText(from)+' to '+timeText(to):''):dayWords(dayKey(new Date(from)))+' to '+dayWords(dayKey(new Date(to))).replace(/^(Today|Tomorrow|Yesterday)$/,x=>x.toLowerCase());
 return [when,seen.length+(seen.length===1?' place seen':' places seen')+(skipped?', '+skipped+' skipped':'')].filter(Boolean).join('. ')+'.';
}
// ---- Another place instead of this one ----
// The search is the one for a new stop. The place found takes the turn, the day, the time and the length of the one that goes; Undo brings
// that one back.
let insteadOf=null;
const replacing=()=>insteadOf&&stops.includes(insteadOf)?insteadOf:null;
function replaceStop(s){const panel=document.getElementById('addPanel');if(panel.style.display==='block')toggleAdd();openStop=null;editForm=null;render();insteadOf=s;toggleAdd()}
function putInstead(old,stop){
 const {name}=old,was=clock(old.arrivalTime);let fresh;changeWithUndo(()=>{const i=stops.indexOf(old);if(i<0)return;stops.splice(i,1,fresh={...stop,arrivalTime:old.arrivalTime||'',visitMinutes:old.visitMinutes||stop.visitMinutes||'',fixed:!!old.fixed,slack:old.slack??10,...(old.day?{day:old.day}:{})});
  // The new place keeps the time of the old one where one can be there by then. Only when the way is too long it is worked out like every other.
  const before=stops.slice(0,i).filter(s=>(s.day||0)===(fresh.day||0)&&!s.skip).at(-1),ready=before&&clock(before.arrivalTime)?clockMs(before.arrivalTime)+(stayMinutes(before)+walkMinutes(before,fresh))*MIN:0,hold=!fresh.fixed&&clockMs(fresh.arrivalTime)>=ready;
  if(hold)fresh.fixed=true;retimeDay(old.day||0);if(hold)fresh.fixed=false;const at=clock(fresh.arrivalTime);if(was&&at&&at!==was)routeActionMessage(stop.name+' is too far away to be there at '+was+'. The time is '+at+' now.')},stop.name+' instead of '+name,finishText());
}
