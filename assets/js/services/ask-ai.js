// ---- Everything the app asks an AI: through our server, or by hand in ChatGPT where that old way is switched on ----
// The page never talks to an AI service and has no key of one. It sends fields to supabase/functions/ai-task, and a checked answer comes back
// in the same form that used to be copied from ChatGPT, so the code that reads it is one for both ways. docs/AI_TASKS.md
const readStore=name=>{try{const v=JSON.parse(localStorage.getItem(name)||'null');return v&&typeof v==='object'?v:null}catch(e){return null}};

// What is switched on for the person who asks. docs/FEATURE_FLAGS.md has all the names.
// The page only hides; the server refuses by itself. Without a word from the server everything of these is off.
const featureOn=name=>readStore('lw-flags')?.[name]?.on===true;
// What everybody had before there were switches: places_search and together. It goes only when the server says so.
const switchedOff=name=>readStore('lw-flags')?.[name]?.on===false;
// The old way, legacy_manual_ai, is for admins. The server says who may see it and how it stands at first; here it is only turned for this phone.
// It asks nothing of the server afterwards, so no refusal would follow. That is why its answer counts only while this page is open and is never
// read from the memory of the phone. Nobody can be kept from writing to ChatGPT by themselves; this is only about what the app offers.
// Where the planner is off, the old way is the only one for who may see it, and there is nothing to choose.
let manualSaid=null;const manualFlag=()=>({see:manualSaid?.see===true,on:manualSaid?.see===true&&manualSaid.on===true});
function manualAI(){const f=manualFlag(),own=localStorage.getItem('lw-legacy-ai');return f.see&&(!featureOn('ai_planner')||own==='1'||own!=='0'&&f.on)}
const anyAI=()=>manualAI()||featureOn('ai_planner');
const aiName=()=>manualAI()?'ChatGPT':'AI';
let flagsAsked=0,flagsFor=null,flagsLost=false,placeTicket='',flagsHere,flagsCame=new Promise(done=>{flagsHere=done});
// A switch may be for some countries only. The network tells the country to the database and not to our functions, so they get what the database signed.
const placeHeader=()=>placeTicket?{'x-place':placeTicket}:{};
// The answer is one card, kept in lw-flags with whose it is and since when. For an hour it is not asked for again, also not at a new start. It only
// decides what is shown: who may do something is asked in the database when it is done. Who may see the old way (more) asks at every start.
async function loadFlags(force=false){
 const who=window.lwWho?.()||'',other=flagsFor!==who,card=readStore('lw-flags')?.card,old=Date.now()-card?.at;
 if(!force&&!other&&Date.now()-flagsAsked<HOUR)return;
 if(card?.who===who&&/^[\w.]*$/.test(card.place||''))placeTicket=card.place||'';
 if(!force&&card?.who===who&&!card.more&&old>=0&&old<HOUR){flagsFor=who;flagsAsked=card.at;manualSaid={see:false,on:false};flagsLost=false;flagsHere();return flagsChanged()}
 flagsAsked=Date.now();flagsFor=who;
 try{
  const session=await window.lwSession?.(),r=await fetch(LW_CONFIG.url+'/rest/v1/rpc/app_flags',{method:'POST',headers:{'Content-Type':'application/json','apikey':LW_CONFIG.key,...(session?{'Authorization':'Bearer '+session}:{})},body:'{}',signal:AbortSignal.timeout(10000)}),flags=r.ok?await r.json():null;
  if(flagsFor!==who)return; // somebody signed in or out in between, and asked for themselves
  if(typeof flags?.legacy_manual_ai!=='object')throw Error('No switches');
  flagsLost=false;placeTicket=typeof flags.place==='string'?flags.place:'';const {legacy_manual_ai:said,place,...rest}=flags,turned=JSON.stringify(manualSaid)!==JSON.stringify(said),{card:_,...before}=readStore('lw-flags')||{};manualSaid=said;
  localStorage.setItem('lw-flags',JSON.stringify({...rest,card:{who,at:Date.now(),place:placeTicket,...(said.see?{more:true}:{})}}));flagsHere();if(turned||JSON.stringify(before)!==JSON.stringify(rest))flagsChanged();else showMoney();
 }catch(e){if(flagsFor!==who)return;flagsAsked=0;if((force||other)&&manualSaid){manualSaid=null;flagsChanged()}if(!flagsLost&&!readStore('lw-flags')){flagsLost=true;showPlanForm()}} // no connection: what was known stays, but the old way goes where somebody else may have signed in
}
// Tours, stories and sound are asked for again: what is switched off comes back empty and goes from the screen.
function flagsChanged(){audioWalk=storiesWalk=picksWalk=toursFor='';if(!featureOn('audio')&&audioNow){audioStop();audioMini()}aiModeChanged();showPlanForm();placeAsk();audioSoon(stops);showSwitched();void window.lwShowChildren?.()}
function showSwitched(){document.getElementById('nearbyOpen').style.display=switchedOff('places_search')?'none':'';const root=document.documentElement,alone=switchedOff('together');if(root.classList.contains('alone')===alone)return;root.classList.toggle('alone',alone);window.lwSwitched?.()}
function setManualAI(on){localStorage.setItem('lw-legacy-ai',on?'1':'0');aiModeChanged()}
// Every place that has two ways is drawn again. What was asked or typed stays.
function aiModeChanged(){
 document.documentElement.classList.toggle('in-app-ai',!manualAI());showMoney();showIdeaPick();showAskSteps();showPlanBox();showGuides();showHoursHint();
 if(guideStop)showGuide();if(openedDrop()?.id==='ticketsSheet')showTickets();if(openedDrop()?.id==='whenSheet')showWhen();if(lwAppActivated)render();if(screenOn('town')&&townView?.what==='town')drawTownView();window.lwAiChanged?.();
}
function manualSwitch(make){
 if(!manualFlag().see||!featureOn('ai_planner'))return [];const label=make('label','manual-ai'),tick=make('input'),words=make('span','','Use ChatGPT by hand');tick.type='checkbox';tick.id='manualAI';tick.checked=manualAI();tick.onchange=()=>setManualAI(tick.checked);
 words.append(make('small','','The old way: copy the question, paste the answer.'));label.append(tick,words);return[label];
}

// ---- One question: with the account, or with a guest pass that ends by itself ----
let passAsked=null;
function guestPass(){
 const kept=readStore('lw-guest-pass');if(/^[0-9a-f]{64}$/.test(kept?.pass||'')&&Date.parse(kept.ends)>Date.now()+60000)return Promise.resolve(kept.pass);
 return passAsked||=sendServer('ai-task',{task:'pass'},{}).then(p=>{localStorage.setItem('lw-guest-pass',JSON.stringify({pass:p.pass,ends:p.ends}));setPractice(p);return p.pass}).finally(()=>{passAsked=null});
}
async function sendServer(name,body,who){
 let r;try{r=await fetch(LW_CONFIG.url+'/functions/v1/'+name,{method:'POST',headers:{'Content-Type':'application/json','apikey':LW_CONFIG.key,...placeHeader(),...who},body:JSON.stringify(body),signal:AbortSignal.timeout(135000)})}
 catch(e){throw Object.assign(Error(navigator.onLine===false?'No connection. Your plan is safe. Try again when you are online.':'The planner did not answer. Your plan is safe. Try again.'),{code:'lost'})}
 const data=await r.json().catch(()=>null);if(r.ok&&data)return data;
 throw Object.assign(Error(data?.error||'The planner did not answer. Try again.'),{code:data?.code||'down'});
}
async function askServer(name,body,again=true){
 if(!featureOn('ai_planner'))throw Object.assign(Error('This is switched off for now.'),{code:'off'});
 const session=await window.lwSession?.();
 try{return await sendServer(name,body,session?{'Authorization':'Bearer '+session}:{'x-guest-pass':await guestPass()})}
 catch(e){if(e.code!=='pass'||!again)throw e;localStorage.removeItem('lw-guest-pass');return askServer(name,body,false)}
}
const seenAgain=()=>document.visibilityState==='visible'?Promise.resolve():new Promise(done=>document.addEventListener('visibilitychange',done,{once:true}));
// The same question keeps its number until an answer came. A phone that was locked or lost its connection asks once more and gets
// the answer that is ready by then: it is not worked out and counted twice.
async function askAI(task,fields){
 const body={v:1,task,language:guideLang().slice(0,2),today:dayKey(),...fields},sign=JSON.stringify(body),sent=readStore('lw-ai-sent'),same=sent?.sign===sign&&Date.now()-sent.at<10*MIN,ask=same?sent.ask:crypto.randomUUID(),done=()=>localStorage.removeItem('lw-ai-sent');
 localStorage.setItem('lw-ai-sent',JSON.stringify({sign,ask,at:Date.now()}));let again=same,lost=0,until=Date.now()+170000;
 for(;;)try{const data=await askServer('ai-task',{...body,ask});done();setPractice(data);return data.answer}
 catch(e){
  if(e.code!=='lost'&&e.code!=='busy'){done();if(e.code==='off')void loadFlags(true);throw e}
  if(e.code==='busy'&&!again){done();throw e}
  if(document.visibilityState!=='visible'){await seenAgain();until=Math.max(until,Date.now()+60000);lost=0}
  if(e.code==='lost'&&(navigator.onLine===false||++lost>2)||Date.now()>until)throw e;
  again=true;await new Promise(next=>setTimeout(next,e.code==='busy'?4000:1500));
 }
}
// The server says when its stand-in answered and no AI was asked: then the screen says so too. docs/AI_TESTING.md
function setPractice(data){data?.practice===true?localStorage.setItem('lw-practice','1'):localStorage.removeItem('lw-practice')}
const practiceNote=()=>!manualAI()&&localStorage.getItem('lw-practice')==='1'?'Practice mode: made without AI.':'';
// What comes back is read by the same code as an answer that was pasted.
const asPasted=answer=>JSON.stringify(answer);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')void loadFlags()});
window.addEventListener('online',()=>{if(!readStore('lw-flags'))void loadFlags(true)});
