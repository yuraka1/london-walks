(async()=>{
window.lwAuthBootstrapStarted=true;
const db=lwConnect();
window.lwMayShare=()=>!!user&&!offline;
window.lwKnownPlaces=async(points,radius)=>{if(!user||offline)return [];const {data,error}=await db.rpc('known_places',{p_points:points,p_radius:radius});return !error&&Array.isArray(data)?data:[]};
// What could not be sent waits on the phone for the next time.
window.lwSendPlaces=async()=>{
 const list=storedList('lw-to-share');if(!list.length||!user||offline)return;const {error}=await db.rpc('remember_places',{p_places:list});if(error)return;
 const sent=list.map(p=>p.osm);localStorage.setItem('lw-shared',JSON.stringify([...storedList('lw-shared').filter(id=>!sent.includes(id)),...sent].slice(-400)));localStorage.setItem('lw-to-share',JSON.stringify(storedList('lw-to-share').filter(p=>!sent.includes(p.osm))));
};
let visitsBusy=false;
window.lwSendVisits=async()=>{
 if(!user||offline||visitsBusy)return;const {keep,send}=readyVisits();localStorage.setItem('lw-visits',JSON.stringify([...keep,...send]));if(!send.length)return; // what was taken off is forgotten
 visitsBusy=true;let error=null;try{({error}=await db.rpc('record_visits',{p_visits:send.map(v=>({osm:v.osm,minutes:v.minutes}))}))}finally{visitsBusy=false}if(error)return;
 const gone=new Set(send.map(v=>v.key+v.came));localStorage.setItem('lw-visits',JSON.stringify(storedList('lw-visits').filter(v=>!gone.has(v.key+v.came))));
};
window.lwUsualTimes=async()=>{
 const osm=storedMap('lw-osm'),ids=[...new Set(stops.map(s=>osm[placeKey(s)]).filter(Boolean))].slice(0,200);if(!ids.length||!user||offline)return;
 const {data,error}=await db.rpc('usual_times',{p_osm:ids});if(error||!data||typeof data!=='object')return;
 const was=JSON.stringify(ids.map(id=>storedMap('lw-usual')[id]||0)),all={...storedMap('lw-usual')};ids.forEach(id=>{delete all[id];if(Number(data[id])>0)all[id]=Number(data[id])});localStorage.setItem('lw-usual',JSON.stringify(Object.fromEntries(Object.entries(all).slice(-400))));
 if(JSON.stringify(ids.map(id=>all[id]||0))!==was&&!editForm)render();
};
// The key of the signed-in person for the planner, empty for a guest.
// The switch between our server and ChatGPT by hand was turned: what is asked here is drawn again.
window.lwAiChanged=()=>{if(!user||!familyId)return;showTrips();void lwLoadSuggestions()};
window.lwWho=()=>user?.id||'';
window.lwSession=async()=>{if(!user||offline)return '';const {data}=await db.auth.getSession();return data.session?.access_token||''};
const MADE_UP=/@trial\.anywalks\.test$/; // the address behind a made-up name; it is nobody's and is not shown
window.lwSearchPlaces=async(body)=>{
 if(switchedOff('places_search'))throw new Error('Searching for more places is switched off for now.');
 const {data,error}=await db.auth.getSession();
 if(error)throw error;
 if(!data.session?.access_token)throw new Error('Sign in to your family account before searching Google Places.');
 const response=await fetch(SUPABASE_URL+'/functions/v1/nearby-places',{method:'POST',headers:{'Content-Type':'application/json','apikey':SUPABASE_ANON_KEY,'Authorization':'Bearer '+data.session.access_token,...placeHeader()},body:JSON.stringify(body)});
 const result=await response.json().catch(()=>({}));
 if(response.status===403&&/switched off/.test(result.error||''))void loadFlags(true);
 if(!response.ok)throw new Error(result.error||'Google Places request failed ('+response.status+')');
 return result;
};
// The signed-in user remembered on this device. Supabase removes it on sign-out or when the session is rejected.
const AUTH_STORAGE_KEY='sb-'+new URL(SUPABASE_URL).hostname.split('.')[0]+'-auth-token';
function rememberedUser(){try{return JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY)||'null')?.user||null}catch(e){return null}}
let familyChecked=false,offline=false;
let user=null, familyId=null, familyRole=null, cloudRouteId=localStorage.getItem('lw-cloud-route-id')||null;
const el=id=>document.getElementById(id);
function status(t){el('cloudStatus').textContent=t}
function loginStatus(t){if(!window.lwBroken)el('loginStatus').textContent=t}
window.lwToggleAccountMenu=(force)=>{
 const menu=el('accountMenu'),toggle=el('menuToggle');
 const open=typeof force==='boolean'?force:menu.style.display==='none';if(open&&openedDrop()?.id==='walkSheet')closeDrop();
 menu.style.display=open?'grid':'none';document.body.classList.toggle('menu-open',open);if(open)localStorage.setItem('lw-menu-seen','1');showHead();
 toggle.setAttribute('aria-expanded',String(open));
};
document.addEventListener('click',event=>{
 if(!event.target.closest('#accountMenu')&&!event.target.closest('#menuToggle,#headTitle,#walkMore,#toWalks'))window.lwToggleAccountMenu(false);
});
// What the family sees is compared with what is on this device, so the screen can say it plainly.
function routeSign(){
 const text=v=>v==null?'':String(v),meta=savedMeta();
 return JSON.stringify([meta.date||'',clock(meta.startTime),dayPlan.map(d=>[d.n,d.date||'',clock(d.startTime)]),stops.map(x=>[x.name,x.address,Number(x.lat),Number(x.lon),clock(x.arrivalTime),text(x.visitMinutes),text(x.openingHours),text(x.hoursSource),text(x.notes),!!x.visited,x.visited?'':text(x.skip),!!x.fixed,x.fixed?slackOf(x):'',x.day||''])]);
}
function markSaved(sign=routeSign()){localStorage.setItem('lw-saved-sign',JSON.stringify({id:cloudRouteId,sign}));if(sign!=='opened')rememberMarks();}
// Marks travel on their own, so they do not make a route unsaved unless they could not be sent.
function withoutMarks(sign){try{const parts=JSON.parse(sign);parts[3].forEach(s=>{s[9]=s[10]=''});return JSON.stringify(parts)}catch(e){return sign}}
function hasUnsaved(){
 if(!stops.length)return false;if(!cloudRouteId)return true;
 let saved=null;try{saved=JSON.parse(localStorage.getItem('lw-saved-sign')||'null')}catch(e){}
 if(saved?.id===cloudRouteId&&saved.sign==='opened'&&lwAppActivated){markSaved();saved={id:cloudRouteId,sign:routeSign()};}
 const title=el('cloudRouteTitle').value.trim();
 return saved?.id!==cloudRouteId||withoutMarks(saved.sign)!==withoutMarks(routeSign())||(marksFailed&&newMarks().length>0)||(!!title&&title!==(savedMeta().title||''));
}
function openName(){return el('cloudRouteTitle').value.trim()||savedMeta().title||'This route'}
let saving=false;
// With the planner a guest, or somebody without a family yet, may tap Save too: then the app asks to sign in and makes the rest.
const maySaveHere=()=>!!user&&!!familyId||LW_CONFIG.guests&&!offline&&!cloudRouteId;
// On the walk Save stands before Pause.
function showWalkSave(unsaved){
 const pause=document.getElementById('pauseWalk');let b=document.getElementById('walkSave');if(!pause||!maySaveHere()||!stops.length||!mayEdit()){b?.remove();return}
 if(!b){b=document.createElement('button');b.type='button';b.id='walkSave';pause.before(b)}
 const small=document.createElement('small');small.textContent=saving?'One moment':unsaved?'Not saved yet':'Your family sees it';b.replaceChildren(saving?'Saving…':unsaved?'Save the walk':'Saved',small);b.classList.toggle('unsaved',unsaved&&!saving);b.disabled=saving||!unsaved;
 b.onclick=()=>{closeDrop();void window.lwSaveCloud(true)};
}
function showSaveState(){
 document.body.classList.toggle('member',(familyRole||localStorage.getItem('lw-role'))==='member');
 const unsaved=hasUnsaved(),button=el('saveCloudButton');
 el('cloudEditMode').textContent=!stops.length?'This walk is empty.':!cloudRouteId?'Only on this device so far. Save it and your family can open it too.':unsaved?'You have changes your family does not see yet.':'Saved. Your family sees this version.';
 if(familyRole==='member')el('cloudEditMode').textContent='You can look at family walks. The family owner and admins save changes.';
 el('saveNote').hidden=!(unsaved&&maySaveHere()&&stops.length);el('saveNoteText').textContent=cloudRouteId?'Your family does not see your latest changes.':'This route is only on this phone.';
 el('openRoute').hidden=!(maySaveHere()&&stops.length);showPlanBox();el('deleteOpenButton').style.display=cloudRouteId&&mayEdit()?'':'none';
 {const more=el('walkMore'),news=unsaved&&familyRole!=='member';more.classList.toggle('unsaved',news);nameMore();if(!stops.length&&openedDrop()?.id==='walkSheet')closeDrop()}
 button.style.display=unsaved?'':'none';if(!saving)button.textContent=cloudRouteId?'Save changes':familyId?'Save for the family':'Save';
 showShareButton();showWalkSave(unsaved);
 el('copyRouteButton').style.display=cloudRouteId&&stops.length?'':'none';
}
window.lwShowSaveState=showSaveState;
function authUI(){
 window.lwMyName=user?crewName(''):'';showHead();
 el('authStatus').textContent=offline?'No connection. Showing the route saved on this device.':user?'Signed in: '+(user.email||'Google account')+(familyId?'':''):'Sign in with Google to sync routes across devices.';
 el('googleSignIn').style.display=user?'none':'block';
 el('googleSignOut').style.display=user?'block':'none';
 el('familySetup').style.display=user&&!familyId&&familyChecked?'block':'none';
 // The list is there without a saved walk too, or My walks would be an empty page: the walk of this phone stands in it.
 const listed=LW_CONFIG.guests||user&&familyId;el('cloudActions').style.display=listed?'block':'none';el('newRouteButton').style.display=listed?'':'none';el('refreshCloudButton').hidden=!familyId;
 if(cloudRouteId&&!el('cloudRouteTitle').value)el('cloudRouteTitle').value=savedMeta().title||'';
 showSaveState();
 el('familyTools').style.display=user&&familyId?'block':'none';
 el('suggestionTools').style.display=user&&familyId?'block':'none';
 el('inviteControls').style.display=['owner','admin'].includes(familyRole)?'block':'none';
 el('inviteNote').style.display=familyRole==='member'?'block':'none';
 if(LW_CONFIG.guests)showGuest();
 showSimpleView();
 if(!familyId&&screenNow()==='library')window.lwDrawWalks?.();
}
// Without an account the app opens as it is; what belongs to an account says so.
function showGuest(){
 window.lwHomeChanged?.();
 const guest=!user&&!offline;document.body.classList.toggle('guest',guest);
 if(guest)el('authStatus').textContent='No account yet. Your plan is kept on this phone.';else if(user&&MADE_UP.test(user.email||''))el('authStatus').textContent='Signed in: '+crewName('')+(offline?'. No connection.':'');
 el('googleSignIn').textContent='Sign in';el('googleSignIn').onclick=()=>{lwToggleAccountMenu(false);void window.lwSignIn()};
 let card=el('guestWalks');if(!card){card=document.createElement('div');card.id='guestWalks';card.className='planner';const words=document.createElement('p'),go=document.createElement('button');words.textContent='Sign in to keep walks and open them again, here or on another phone.';go.type='button';go.textContent='Sign in';go.onclick=()=>void window.lwSignIn();card.append(words,go);el('screen-library').append(card)}card.hidden=!guest;if(guest)el('newRouteButton').style.display='';
 if(switchedOff('together')){el('familySetup').style.display='none';el('inviteControls').style.display='none';el('inviteNote').style.display=user?'block':'none'}
 el('inviteNote').textContent=switchedOff('together')?'Inviting people is switched off for now.':'Only the family owner and admins can invite people.';
}
async function loadFamily(){
 familyId=null;familyChecked=false;
 if(!user){authUI();return}
 const {data,error}=await db.from('family_members').select('family_id,role').eq('user_id',user.id).order('joined_at',{ascending:false}).limit(1);
 if(error){status('Could not load your family: '+error.message);authUI();return}
 familyChecked=true;
 if(data&&data.length){familyId=data[0].family_id;familyRole=data[0].role;localStorage.setItem('lw-role',familyRole);}else{familyRole=null;localStorage.removeItem('lw-role');}
 authUI();
 if(LW_CONFIG.guests){audioWalk=storiesWalk=toursFor='';audioSoon(stops);showPlanForm()} // what there is to hear is told only to people with an account, so it is asked for again
 await loadTrips();void loadMeets();void lwSendPlaces().then(lwSendVisits).then(lwUsualTimes).then(lwSharedGuides).catch(()=>{});learnSoon();
 if(!familyId&&(!LW_CONFIG.guests||trips.length&&!stops.length))window.lwShowScreen?.(trips.length?'library':'family');
 if(familyId){void loadKid();sendMarksSoon();await refreshCloud();await loadFamilyMembers();}
}
// The planner asks in a window of its own, so the plan stays where it is.
window.lwSignIn=async()=>{if(LW_CONFIG.guests)return askSignIn();return window.lwGoogle()};
// It leaves the page, so where the person was is kept for the way back. The answer is what went wrong, or nothing.
window.lwGoogle=async()=>{
 const button=el('loginGoogle');
 try{
  // A project where Google is not set up answers with a page of code, so it is asked first.
  {let on=null;try{const r=await fetch(SUPABASE_URL+'/auth/v1/settings',{headers:{apikey:SUPABASE_ANON_KEY},signal:AbortSignal.timeout(8000)});if(r.ok)on=(await r.json()).external?.google===true}catch(e){}
   if(on===null)return 'No connection. Try again.';if(!on)return 'Google is not switched on here yet.'+(featureOn('name_sign_in')?' Use a name and a password for now.':'');
  }
  loginStatus('Connecting to Google…');
  if(button)button.disabled=true;
  const redirectTo=LW_CONFIG.page;
  const {data,error}=await db.auth.signInWithOAuth({
   provider:'google',
   options:{redirectTo,skipBrowserRedirect:true,queryParams:{prompt:'select_account'}}
  });
  if(error)throw error;
  if(!data?.url)throw new Error('Google sign-in URL was not returned by Supabase.');
  loginStatus('Opening Google sign-in…');keepWayBack();
  window.location.assign(data.url);
 }catch(error){
  console.error('Google sign-in failed:',error);
  loginStatus('Sign-in failed: '+(error?.message||String(error)));
  if(button)button.disabled=false;
  return 'Signing in with Google did not work. Try again.';
 }
};
// A made-up name and a password, where the switch name_sign_in is on. Resolves when the app knows who it is.
window.lwTrialSignIn=async(name,password,fresh)=>{
 if(fresh){
  let r;try{r=await fetch(SUPABASE_URL+'/functions/v1/trial-account',{method:'POST',headers:{'Content-Type':'application/json','apikey':SUPABASE_ANON_KEY},body:JSON.stringify({name,password})})}catch(e){throw Error('No connection. Try again.')}
  const said=await r.json().catch(()=>({}));if(!r.ok)throw Error(said.error||'The account could not be made. Try again.');
 }
 const {data,error}=await db.auth.signInWithPassword({email:name+'@trial.anywalks.test',password});
 if(error)throw Error(error.status===400?'This name and password do not fit together.':'Signing in did not work. Try again.');
 for(let i=0;i<300&&(user?.id!==data.user.id||applyingSession);i++)await new Promise(next=>setTimeout(next,50));
 if(user?.id!==data.user.id)throw Error('Signing in takes too long. Try again.');
};
window.lwSignOut=async()=>{
 if(LW_CONFIG.guests&&!await window.lwMayReplace())return;
 await dropDevice();
 const {error}=await db.auth.signOut();
 if(!error){['lw-role','lw-kid','lw-simple-view','lw-marks','lw-idea-pick','lw-fit','lw-idea-place','lw-trip-ask','lw-walk-options','lw-ideas-seen','lw-shared-copy','lw-trip-invite','lw-trip-own','lw-from','lw-audio-at','lw-stories','lw-tour-pick'].forEach(k=>localStorage.removeItem(k));kidPlan=null;familyIdeas=null;ideaBox='';pickedIdeas.clear();trips=[];openTrip='';tripForm=false;invites.forget();meets=null;meetForm=null;pushKey=null;pushSaid='';stopMeetWatch();showMeet();el('tripSection').hidden=true;el('tripsBadge').hidden=true;}
 if(error)status('Sign-out error: '+error.message);
 // The next person on this phone is a guest and finds nothing of this account.
 else if(LW_CONFIG.guests){const keep=/^lw-(currency|language|maps-app|menu-seen|guest-pass|flags|legacy-ai)$/;Object.keys(localStorage).map(k=>k.slice(k.startsWith(LW_CONFIG.store)?LW_CONFIG.store.length:0)).filter(k=>k.startsWith('lw-')&&!keep.test(k)).forEach(k=>localStorage.removeItem(k));location.reload()}
};
window.lwCreateFamily=async()=>{
 const name=el('familyName').value.trim();
 if(!name){status('Enter a name for your family.');return}
 el('createFamily').disabled=true;status('Creating your family…');
 const {data,error}=await db.rpc('create_family',{p_name:name});
 el('createFamily').disabled=false;
 if(error){status('Could not create your family: '+error.message);return}
 familyId=data;authUI();status('Done. You can now save routes and invite others.');
 await refreshCloud();
};
// ---- My walks: every walk with its day, the nearest first. A tap opens the plan, Go starts the walk. ----
let walkDays={},walkDone={};
const cloudOpenId=()=>cloudRouteId;window.cloudOpenId=cloudOpenId;
// The days of the walks of several days, and how far the walks of these days have come. Without them the list still opens.
async function loadWalkDays(list){
 walkDays={};walkDone={};const ids=list.map(r=>r.id);if(!ids.length)return;
 try{
  const {data,error}=await db.from('route_days').select('route_id,day_number,travel_date,start_time').in('route_id',ids).order('day_number');if(error)throw error;
  (data||[]).forEach(d=>(walkDays[d.route_id]||=[]).push({date:String(d.travel_date||'').slice(0,10),startTime:String(d.start_time||'').slice(0,5)}));
  const now=list.filter(r=>{const d=walkDays[r.id];return d?.length>1?d.some(x=>x.date===dayKey())||d[0].date<dayKey()&&d.at(-1).date>=dayKey():String(r.travel_date||'').slice(0,10)===dayKey()}).map(r=>r.id);
  if(now.length){const {data:marks,error:me}=await db.from('route_stops').select('route_id,visited,skip_status').in('route_id',now);if(me)throw me;(marks||[]).forEach(m=>{const x=walkDone[m.route_id]||={done:0,all:0};x.all++;if(m.visited)x.done++;else if(m.skip_status==='skipped')x.all--})}
 }catch(e){console.warn('The days of the walks were not loaded:',e)}
}
// Where a walk belongs in the list: on now, today, ahead, without a date, past.
function walkPlace(r){
 const today=dayKey(),open=(r.id||null)===(cloudRouteId||null),meta=open?savedMeta():{},days=(open?hasDays()?dayPlan.map(d=>({date:d.date||'',startTime:clock(d.startTime)})):[]:walkDays[r.id]||[]),many=days.length>1;
 const list=many?days:[{date:String((open?meta.date:r.travel_date)||'').slice(0,10),startTime:clock(open?meta.startTime:String(r.start_time||'').slice(0,5))}];
 let at=list.findIndex(d=>d.date===today);if(at<0)at=list.findIndex(d=>d.date>today);const dated=list.some(d=>d.date),past=dated&&at<0;if(at<0)at=past?list.length-1:0;
 const day=list[at],on=open&&walkOn(),count=open?{done:dayStops().filter(s=>s.visited&&!baseKind(s)).length,all:dayStops().filter(s=>!baseKind(s)&&s.skip!=='skipped').length}:walkDone[r.id],half=on||day.date===today&&count?.done>0&&count.done<count.all,over=past||!on&&day.date===today&&at===list.length-1&&count?.all>0&&count.done>=count.all;
 const when=day.date?(many?dayWords(day.date).replace(/^(Today|Tomorrow|Yesterday)$/,x=>x.toLowerCase()):dayWords(day.date))+(day.startTime&&!past?', from '+day.startTime:''):'No date yet',words=[many&&dated&&!past?at>0||day.date===today?'Day '+(at+1)+' of '+list.length:list.length+' days':'',when].filter(Boolean);
 return {rank:on?0:past?4:!dated?3:day.date===today?1:2,key:day.date+' '+(day.startTime||'99'),n:many?at+1:0,again:half||many&&at>0&&!past,over,text:(on?'The walk is on. ':'')+words.join(', ')+(over&&!past?'. Done':half&&count?'. '+count.done+' of '+count.all+' stops done':'')};
}
const walkRows=()=>{const all=(familyId?familyRoutes:[]).map(r=>({r,p:walkPlace(r)}));if(!cloudRouteId&&stops.length)all.push({r:{id:'',title:openName()==='This route'?walkName2():openName()},p:walkPlace({id:''}),fresh:true});
 all.sort((a,b)=>a.p.rank-b.p.rank||(a.p.rank===4?b.p.key.localeCompare(a.p.key):a.p.rank===3?+!!b.fresh-+!!a.fresh:a.p.key.localeCompare(b.p.key)));return all};
// The same walks for the first screen and the towns, with the trips with friends.
window.lwWalkList=()=>[...walkRows().map(({r,p})=>{const open=(r.id||null)===(cloudRouteId||null);return {id:r.id,title:(r.title==='New walk'?'':r.title)||(open&&savedMeta().city?'A walk in '+townBare(savedMeta().city):'New walk'),city:String((open?savedMeta().city:r.city)||''),rank:p.rank,text:p.text,point:open?stops.find(s=>Number.isFinite(Number(s.lat))):null,open:()=>void openWalk(r)}}),...trips.filter(t=>t.mine==='in'&&t.city&&!(t.to<dayKey())).map(t=>({id:t.id,title:t.title||'A trip',city:t.city,rank:t.from<=dayKey()?1:2,text:'A trip with friends',open:()=>{openTrip=t.id;window.lwShowScreen('library')}}))].sort((a,b)=>a.rank-b.rank);
function drawWalks(){
 const cards=el('familyRouteCards');cards.innerHTML='';const all=walkRows();window.lwHomeChanged?.();
 if(!all.length){const none=document.createElement('div');none.className='note';none.textContent=!familyId&&(offline||user&&!familyChecked)?'Your saved walks are not loaded yet. Check your connection.':'No walks yet. Start with “New walk”.';cards.append(none);return}
 let past=null;
 all.forEach(({r,p,fresh})=>{
  const wrap=document.createElement('div'),card=document.createElement('button'),put=(cls,text)=>{const e=document.createElement('div');e.className=cls;e.textContent=text;card.append(e)};wrap.className='route-card-wrap'+(p.rank<2?' now':'');card.type='button';card.className='route-card'+(fresh||r.id&&r.id===cloudRouteId?' open':'');
  put('route-card-title',r.title||'Untitled');put('route-card-meta',p.text+(fresh?'. Only on this phone':''));card.onclick=()=>openWalk(r);wrap.append(card);
  const may=canPlan()&&!document.body.classList.contains('simple')&&(!familyId||mayEdit());
  if(p.over&&may){const again=document.createElement('button');again.type='button';again.className='route-card-go again';again.textContent='Again';again.setAttribute('aria-label','Walk again: '+(r.title||'Untitled'));again.onclick=()=>openWalk(r,{again:true});wrap.append(again)}
  if(p.rank<4&&p.over&&may)cards.append(wrap);
  else if(p.rank<4){const go=document.createElement('button');go.type='button';go.className='route-card-go';go.textContent=p.again?'Continue':'Go';go.setAttribute('aria-label',go.textContent+': '+(r.title||'Untitled'));go.onclick=()=>openWalk(r,{n:p.n});wrap.append(go);cards.append(wrap)}
  else{if(!past){past=document.createElement('details');const s=document.createElement('summary');past.append(s);cards.append(past)}past.append(wrap);past.firstChild.textContent='Past walks ('+(past.children.length-1)+')'}
 });
}
const walkName2=()=>String(savedMeta().title||'').trim()||'New walk';
// Opens a walk; with go it is started at once, a walk of several days on its day.
async function openWalk(r,go){
 if((r.id||null)===(cloudRouteId||null)){window.lwShowScreen('route');if(go?.again){void walkAgain();return}if(go){if(walkOn()){showPlan(false);return}if(go.n)showDay(go.n);startWalk()}return}
 if(!await window.lwMayReplace())return;
 if(go)localStorage.setItem('lw-go',JSON.stringify({id:r.id,n:go.n,again:go.again,at:Date.now()}));else localStorage.removeItem('lw-go');
 el('cloudRouteSelect').value=r.id;void window.lwLoadCloud();
}
// After the page opened with the walk: Go was pressed, so the walk starts. Otherwise the screen we left.
function comeBack(){
 let go=null;try{go=JSON.parse(localStorage.getItem('lw-go')||'null')}catch(e){}localStorage.removeItem('lw-go');
 if(go?.again&&go.id===cloudRouteId&&Date.now()-go.at<MIN&&stops.length){void walkAgain();return}
 if(go&&go.id===cloudRouteId&&Date.now()-go.at<MIN&&stops.length){if(go.n&&hasDays())showDay(go.n);startWalk();return}
 if(localStorage.getItem('lw-screen')==='library'&&!startsHome()&&familyId&&!onWalkScreen()&&!document.body.classList.contains('simple')&&!document.body.classList.contains('shared'))window.lwShowScreen('library');
}
async function refreshCloud(note=''){
 if(!familyId){status('Your family was not found. Sign out and sign in again.');return}
 if(typeof note!=='string')note='';
 const refresh=el('refreshCloudButton');refresh.disabled=true;refresh.textContent='Refreshing…';
 try{
  const {data,error}=await db.from('routes').select('id,title,city,travel_date,start_time,updated_at,owner_id').eq('family_id',familyId).is('deleted_at',null).order('updated_at',{ascending:false});
  if(error)throw error;
  // The open route may have been deleted here or by another family member.
  familyRoutes=data||[];walksRead=true;
  const openRouteGone=!!cloudRouteId&&!(data||[]).some(r=>r.id===cloudRouteId);
  if(openRouteGone)window.lwDetachCloudRoute(true);
  const goneNote=openRouteGone&&!deleting?' The route you had open is no longer in the library. Its stops are still on this device; saving will create a new route.':'';
  const select=el('cloudRouteSelect');select.innerHTML='';
  const top=el('familyRouteTopSelect');if(top)top.innerHTML='';
  const cards=el('familyRouteCards');cards.innerHTML='';
  if(!data||!data.length){
   select.add(new Option('No cloud routes yet',''));
   if(top)top.add(new Option('No saved routes yet',''));
   walkDays={};walkDone={};drawWalks();
   if(el('familyRouteTopStatus'))el('familyRouteTopStatus').textContent='Your family library is empty.';
   status('');el('cloudActionFeedback').textContent=(note+goneNote).trim();showSaveState();await lwLoadSuggestions();return;
  }
  data.forEach(r=>{const label=r.title+(r.city?' · '+r.city:'');select.add(new Option(label,r.id));if(top)top.add(new Option(label,r.id))});
  await loadWalkDays(data);drawWalks();
  if(cloudRouteId&&data.some(r=>r.id===cloudRouteId)){select.value=cloudRouteId;if(top)top.value=cloudRouteId;}
  if(el('familyRouteTopStatus'))el('familyRouteTopStatus').textContent='Saved routes: '+data.length+'.';
  status('');el('cloudActionFeedback').textContent=(note+goneNote).trim();showSaveState();
  await lwLoadSuggestions();
 }catch(e){status('Could not refresh list: '+(e?.message||e));if(el('familyRouteTopStatus'))el('familyRouteTopStatus').textContent='Error: '+(e?.message||e);el('cloudActionFeedback').textContent='Could not load your routes: '+(e?.message||e);}
 finally{refresh.disabled=false;refresh.textContent='Refresh the list';}
}
window.lwRefreshCloud=()=>refreshCloud();window.lwDrawWalks=()=>{if(familyId?!offline:LW_CONFIG.guests)drawWalks()};
// Soft delete: the route is hidden for the whole family, but its rows stay in the database.
let deleting=false;
window.lwDeleteCloudRoute=async(id,title,button)=>{
 const feedback=el('cloudActionFeedback');
 if(!confirm('Delete “'+title+'” for the whole family? Its stops, day plan and visit history will disappear from the app.'))return;
 if(button){button.disabled=true;button.textContent='Deleting…';}deleting=true;
 try{
  const {error,count}=await db.from('routes').update({deleted_at:new Date().toISOString()},{count:'exact'}).eq('id',id).is('deleted_at',null);
  if(error)throw error;
  const here=id===cloudRouteId;await refreshCloud();if(button){button.disabled=false;button.textContent='Delete this walk'}
  if(here){stops=[];setDays([]);localStorage.setItem('lw-route-meta','{}');save();window.lwShowScreen('library')}
  feedback.textContent=(count?'Deleted: '+title+'. ':'This route had already been deleted. ')+feedback.textContent;
 }catch(e){
  const message='Could not delete route: '+(e?.message||e);status(message);feedback.textContent=message;alert(message);
  if(button){button.disabled=false;button.textContent='Delete this walk'}
 }finally{deleting=false}
};

// Remove and Cancel need functions that may not be in the database yet. The question itself changes nothing.
let peopleReady=false;
async function askPeopleReady(){
 if(peopleReady||!['owner','admin'].includes(familyRole))return;
 const {error}=await db.rpc('cancel_family_invite',{p_invite_id:null});peopleReady=!error;
}
async function loadFamilyMembers(){
 if(!familyId)return;
 void window.lwShowChildren?.({db,familyId,may:mayEdit()});
 await askPeopleReady();
 const box=el('familyMembers');box.textContent='Loading members…';
 const {data:members,error}=await db.from('family_members').select('user_id,role,joined_at').eq('family_id',familyId).order('joined_at');
 if(error){box.textContent='Could not load members: '+error.message;return}
 if(!members?.length){box.textContent='No members yet.';return}
 const ids=members.map(m=>m.user_id);
 const {data:profiles}=await db.from('profiles').select('user_id,email,display_name').in('user_id',ids);
 const byId=Object.fromEntries((profiles||[]).map(p=>[p.user_id,p]));
 box.innerHTML='';
 members.forEach(m=>{
  const p=byId[m.user_id]||{};
  const name=p.display_name||p.email||m.user_id.slice(0,8);
  const canRemove=peopleReady&&m.user_id!==user?.id&&(familyRole==='owner'?m.role!=='owner':familyRole==='admin'&&m.role==='member');
  box.appendChild(personLine(name+' · '+({owner:'Owner',admin:'Admin',member:'Member'}[m.role]||m.role)+(m.user_id===user?.id?' · you':''),canRemove?'Remove':'',b=>removePerson(m.user_id,name,b)));
 });
 await loadWaiting();
}
function personLine(text,action,run){
 const line=document.createElement('div');line.className='person-line';
 const name=document.createElement('span');name.textContent=text;line.append(name);
 if(action){
  const b=document.createElement('button');b.type='button';b.className='link';b.textContent=action;
  b.setAttribute('aria-label',action+': '+text);b.onclick=()=>run(b);line.append(b);
 }
 return line;
}
// People who were invited but have not opened the link yet.
async function loadWaiting(){
 const box=el('familyWaiting');box.innerHTML='';
 if(!['owner','admin'].includes(familyRole))return;
 const {data}=await db.from('family_invites').select('id,email,expires_at').eq('family_id',familyId).is('accepted_at',null).order('created_at');
 const waiting=(data||[]).filter(i=>new Date(i.expires_at)>new Date());
 if(!waiting.length)return;
 const head=document.createElement('b');head.textContent='Invited, not joined yet';box.append(head);
 waiting.forEach(i=>box.append(personLine(i.email+' · until '+new Date(i.expires_at).toLocaleDateString('en-GB',{day:'numeric',month:'short'}),peopleReady?'Cancel':'',b=>cancelInvite(i.id,i.email,b))));
}
async function cancelInvite(id,email,button){
 const out=el('familyToolsStatus');
 if(!confirm('Cancel the invitation for '+email+'? The link will stop working.'))return;
 button.disabled=true;
 const {data,error}=await db.rpc('cancel_family_invite',{p_invite_id:id});
 if(error){out.textContent='Could not cancel the invitation: '+error.message;button.disabled=false;return}
 el('inviteLinkWrap').style.display='none';el('inviteLink').value='';
 await loadFamilyMembers();
 out.textContent=data?'Invitation for '+email+' cancelled.':'This invitation is no longer waiting.';
}
async function removePerson(id,name,button){
 const out=el('familyToolsStatus');
 if(!confirm('Remove '+name+' from the family? They will no longer see the family routes. Routes they made stay with the family.'))return;
 button.disabled=true;
 const {data,error}=await db.rpc('remove_family_member',{p_family_id:familyId,p_user_id:id});
 if(error){out.textContent='Could not remove '+name+': '+error.message;button.disabled=false;return}
 await refreshCloud();await loadFamilyMembers();
 out.textContent=data?name+' is no longer in the family.':name+' had already left the family.';
}
window.lwInviteMember=async()=>{
 const email=el('inviteEmail').value.trim().toLowerCase();
 const role=el('inviteRole').value;
 const out=el('familyToolsStatus');out.textContent='';
 if(!email||!email.includes('@')){out.textContent='Enter a valid email address.';return}
 const {data:token,error}=await db.rpc('create_family_invite',{p_family_id:familyId,p_email:email,p_role:role});
 if(error){out.textContent='Could not create invitation: '+error.message;return}
 const link=new URL(window.location.pathname,window.location.origin);
 link.hash='invite='+token; // the part after # is not sent to any server
 el('inviteLink').value=link.toString();
 el('inviteLinkWrap').style.display='block';
 el('inviteEmail').value='';
 await loadWaiting();
 out.textContent='Invitation for '+email+' created. The link is valid for 7 days and can only be used by this email address.';
};
window.lwCopyInvite=async()=>{
 const value=el('inviteLink').value;
 try{await navigator.clipboard.writeText(value);el('familyToolsStatus').textContent='Link copied. Send it to the invited member.'}
 catch(e){el('inviteLink').focus();el('inviteLink').select();el('familyToolsStatus').textContent='Link selected. Copy it manually.'}
};
// ---- Ideas without a walk ----
// Everyone in the family sees them. A grown-up ticks some and makes one or several walks from them.
let ideaBox='',walksRead=false,familyIdeas=null,ideaVotes=[],ideaPeople={},pickedIdeas=new Set();
function mayEdit(){return ['owner','admin'].includes(familyRole)}
function chooseBox(){
 if(ideaBox==='trip'){if(kidTrip())return 'trip';ideaBox=''}
 if(!familyIdeas){return 'walk'}
 if(ideaBox)return ideaBox;const box=familyRoutes.some(r=>!r.travel_date||String(r.travel_date).slice(0,10)>=dayKey())?'walk':'new';
 if(walksRead)ideaBox=box;return box; // before the walks are read it is only a guess and is not kept
}
window.lwIdeaBox=name=>{ideaBox=name;el('ideaStatus').textContent='';answering=false;showIdeaWalks();void lwLoadSuggestions()};
async function readFamilyIdeas(){
 if(!familyId)return;
 const list=await db.from('family_ideas').select('*').eq('family_id',familyId).order('created_at',{ascending:false});
 if(list.error){if(list.error.code)familyIdeas=null;return} // the table may not be there yet
 const votes=list.data.length?await db.from('family_idea_votes').select('idea_id,user_id').in('idea_id',list.data.map(i=>i.id)):{data:[]};
 const ids=[...new Set([...list.data.map(i=>i.proposed_by),...(votes.data||[]).map(v=>v.user_id)])].filter(Boolean);
 // An idea from a child with a link has the child instead of an account.
 const children=list.data.some(i=>i.child_id)?(await db.from('child_links').select('id,name').eq('family_id',familyId)).data||[]:[];
 const {data:people}=ids.length?await db.from('profiles').select('user_id,email,display_name').in('user_id',ids):{data:[]};
 familyIdeas=list.data;ideaVotes=votes.data||[];ideaPeople=Object.fromEntries([...(people||[]).map(p=>[p.user_id,p.display_name||p.email||'Someone']),...children.map(c=>[c.id,c.name])]);
 const open=new Set(familyIdeas.filter(i=>!ideaWalk(i)).map(i=>i.id));pickedIdeas.forEach(id=>{if(!open.has(id))pickedIdeas.delete(id)});
}
// Ideas that wait for a grown-up: unanswered ones for a walk, and common ones added since the Ideas screen was last open.
let waitingFor={};
async function readWaiting(){
 if(!mayEdit()||!familyId||offline){waitingFor={};showIdeasBadge();return}
 const ids=familyRoutes.map(r=>r.id),{data,error}=ids.length?await db.from('route_suggestions').select('id,route_id,proposed_by').eq('status','pending').in('route_id',ids):{data:[]};
 if(!error){waitingFor={};(data||[]).forEach(i=>{waitingFor[i.route_id]=(waitingFor[i.route_id]||0)+1});}
 showIdeasBadge();
}
function showIdeasBadge(){
 const open=el('screen-ideas').classList.contains('active');if(open&&familyIdeas)localStorage.setItem('lw-ideas-seen',new Date().toISOString());
 const seen=Date.parse(localStorage.getItem('lw-ideas-seen')||'')||0,fresh=mayEdit()?(familyIdeas||[]).filter(i=>!ideaWalk(i)&&i.proposed_by!==user?.id&&Date.parse(i.created_at)>seen).length:0;
 const count=fresh+Object.values(waitingFor).reduce((a,b)=>a+b,0),badge=el('ideasBadge');badge.hidden=!count;badge.textContent=count>9?'9+':String(count);badge.setAttribute('aria-label',count+(count===1?' idea waits':' ideas wait'));
}
setInterval(()=>{if(document.visibilityState==='visible'&&mayEdit()&&!document.body.classList.contains('simple')&&!el('screen-ideas').classList.contains('active'))void readFamilyIdeas().then(readWaiting)},120000);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&mayEdit()&&!document.body.classList.contains('simple'))void readFamilyIdeas().then(readWaiting)});
function ideaWalk(idea){return idea.route_id?familyRoutes.find(r=>r.id===idea.route_id)||null:null}
function showFamilyIdeas(){
 const box=el('suggestionList'),make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e};box.innerHTML='';
 const wants=i=>ideaVotes.filter(v=>v.idea_id===i.id),list=[...(familyIdeas||[])].sort((a,b)=>(ideaWalk(a)?1:0)-(ideaWalk(b)?1:0)||wants(b).length-wants(a).length);
 if(!list.length){box.append(make('div','note','No ideas yet. Any place or wish will do, even “a castle”.'));return}
 list.forEach(idea=>{
  const card=make('div','idea'),top=make('div','idea-top'),walk=ideaWalk(idea),mine=idea.proposed_by===user?.id,also=wants(idea),me=also.some(v=>v.user_id===user?.id);
  if(mayEdit()&&!walk){
   const label=make('label','idea-tick'),tick=make('input');tick.type='checkbox';tick.checked=pickedIdeas.has(idea.id);tick.onchange=()=>{tick.checked?pickedIdeas.add(idea.id):pickedIdeas.delete(idea.id);showMakeWalks()};label.append(tick,make('strong','',idea.title));top.append(label);
  }else top.append(make('strong','',idea.title));
  if(walk)top.append(make('span','idea-badge accepted','In “'+walkName(walk)+'”'));
  const names=also.filter(v=>v.user_id!==user?.id).map(v=>ideaPeople[v.user_id]||'Someone'),others=names.length>2?names.length+' others':names.join(' and '),line=make('div','idea-line');
  line.append(make('span','addr',(mine?'Your idea':'From '+(ideaPeople[idea.proposed_by||idea.child_id]||'your family'))+(others?' · '+others+(names.length===1?' wants it too':' want it too'):'')));
  const link=(text,run)=>{const b=make('button','link',text);b.type='button';b.onclick=()=>{b.disabled=true;void run()};line.append(b);return b};
  if(!walk){
   if(!mine)link(me?'Me too ✓':'Me too',()=>voteIdea(idea.id,!me)).setAttribute('aria-pressed',String(me));
   if(mine||mayEdit())link(mine?'Take it back':'Remove',()=>dropIdea(idea));
  }
  card.append(top,line);box.append(card);
 });
 if(mayEdit()&&list.some(i=>!ideaWalk(i))){const go=make('button');go.type='button';go.id='makeWalks';go.style.width='100%';go.onclick=makeWalks;box.append(go);showMakeWalks();}
}
function showMakeWalks(){const b=el('makeWalks');if(!b)return;b.disabled=!pickedIdeas.size;b.textContent=pickedIdeas.size?'Make walks from '+(pickedIdeas.size===1?'this idea':'these '+pickedIdeas.size+' ideas'):'Tick ideas to make walks'}
async function voteIdea(id,on){
 const {error}=on?await db.from('family_idea_votes').insert({idea_id:id,user_id:user.id}):await db.from('family_idea_votes').delete().eq('idea_id',id).eq('user_id',user.id);
 if(error&&error.code!=='23505')el('ideaStatus').textContent='Could not save it: '+error.message;await lwLoadSuggestions();
}
async function dropIdea(idea){
 if(confirm('Remove “'+idea.title+'” from the ideas?')){const {error}=await db.from('family_ideas').delete().eq('id',idea.id);el('ideaStatus').textContent=error?'Could not remove it: '+error.message:'';}
 await lwLoadSuggestions();
}
function makeWalks(){
 const picked=(familyIdeas||[]).filter(i=>pickedIdeas.has(i.id)).map(i=>({id:i.id,title:i.title}));if(!picked.length)return;
 localStorage.setItem('lw-idea-pick',JSON.stringify(picked));window.lwShowScreen('create');showIdeaPick();el('tripRequest').focus({preventScroll:true});
}
// Puts one of the suggested walks into the library. The route that is open now is not touched.
window.lwSaveWalk=async walk=>{
 if(!user||!familyId)throw Error('Sign in first.');
 const made=await db.rpc('create_family_route',{p_family_id:familyId,p_title:walk.title,p_city:walk.city||null,p_travel_date:walk.date||null,p_start_time:walk.startTime||null,p_travel_mode:'walking'});
 if(made.error)throw made.error;
 const put=await db.rpc('replace_family_route_stops',{p_route_id:made.data,p_stops:walk.stops.map((x,i)=>stopRow(x,i,null))});
 if(put.error){await db.from('routes').update({deleted_at:new Date().toISOString()}).eq('id',made.data);throw put.error;}
 // The walk is saved even when its ideas cannot be marked.
 if(walk.ideas?.length)await db.from('family_ideas').update({route_id:made.data}).in('id',walk.ideas);
 await refreshCloud();return made.data;
};
window.lwOpenWalk=async id=>{if(!await window.lwMayReplace())return;el('cloudRouteSelect').value=id;void window.lwLoadCloud()};
// ---- Simple view: where we are going, one wish, the answers ----
// It opens by itself for members, usually children, and never touches the route kept on this device.
let kidPlan=null,kidLoading=false,kidChoosing=false;
function simpleView(){const own=localStorage.getItem('lw-simple-view');return own?own==='1':(familyRole||localStorage.getItem('lw-role'))==='member'}
window.lwSetSimpleView=on=>{localStorage.setItem('lw-simple-view',on?'1':'0');lwToggleAccountMenu(false);kidChoosing=false;showSimpleView();window.scrollTo(0,0);if(on)void loadKid();else{void lwLoadSuggestions();setTimeout(()=>map.invalidateSize(),60);}};
function showSimpleView(){
 const on=!!user&&simpleView()&&(!!familyId||offline),was=document.body.classList.contains('simple'),button=el('simpleViewButton');
 button.style.display=user&&familyId?'':'none';el('familyButton').style.display=user&&!on?'':'none';button.textContent=on?'Show everything':'Simple view for kids';button.onclick=()=>lwSetSimpleView(!on);
 if(on===was)return;
 document.body.classList.toggle('simple',on);
 // The same form and answers are used in both views.
 if(on){el('kidChoose').append(el('ideaWalks'));el('kidIdeas').append(el('suggestionTools'));showKid();}
 else{el('suggestionTools').insertBefore(el('ideaWalks'),el('suggestionTools').querySelector('label'));el('screen-ideas').append(el('suggestionTools'));}
}
// Walks that are over do not need new ideas; when nothing else is left, all of them stay.
function walksToChoose(){
 if(!document.body.classList.contains('simple'))return familyRoutes;
 const ahead=familyRoutes.filter(r=>!r.travel_date||String(r.travel_date).slice(0,10)>=dayKey()||r.id===kidPlan?.id&&kidPlan.days.some(d=>d.date>=dayKey()));
 return ahead.length?ahead:familyRoutes;
}
async function loadKid(){
 if(kidLoading||!familyId||!document.body.classList.contains('simple'))return;
 kidLoading=true;
 try{
  const list=await db.from('routes').select('id,title,city,travel_date,start_time,updated_at,owner_id').eq('family_id',familyId).is('deleted_at',null).order('updated_at',{ascending:false});
  if(list.error)throw list.error;
  familyRoutes=list.data||[];walksRead=true;chooseIdeaRoute();const id=ideaRoute;
  if(!id){kidPlan=null;localStorage.removeItem('lw-kid');showKid();await lwLoadSuggestions();return}
  const [places,days]=await Promise.all([db.from('route_stops').select('*').eq('route_id',id).order('position'),db.from('route_days').select('id,day_number,travel_date').eq('route_id',id).order('day_number')]);
  if(places.error)throw places.error;
  const rows=days.data?.length>1?days.data:[],links=rows.length?(await db.from('route_day_stops').select('day_id,stop_id,position').in('day_id',rows.map(d=>d.id))).data||[]:[];
  const route=familyRoutes.find(r=>r.id===id);
  const plan={id,title:walkName(route),date:String(route.travel_date||'').slice(0,10),days:rows.map((d,i)=>({n:i+1,date:String(d.travel_date||'').slice(0,10)})),
   stops:(places.data||[]).map(s=>({name:s.name,address:s.address,lat:s.latitude,lon:s.longitude,time:clock(s.arrival_time),fixed:!!s.time_fixed,minutes:s.visit_minutes,notes:s.notes||'',...(s.place_kind?{kind:s.place_kind}:{}),visited:!!s.visited,skip:s.skip_status||'',day:rows.length?Math.max(0,rows.findIndex(d=>d.id===links.find(l=>l.stop_id===s.id)?.day_id))+1:0}))};
  if(id!==ideaRoute)return;
  kidPlan=plan;localStorage.setItem('lw-kid',JSON.stringify(plan));await syncGuides(id,plan.stops);showKid();await lwLoadSuggestions();
 }catch(e){console.warn('The walk was not loaded:',e);showKid('No connection. This is the walk as you last saw it.');}
 finally{kidLoading=false;if(kidPlan&&ideaRoute&&kidPlan.id!==ideaRoute)void loadKid();}
}
function kidDay(plan){
 if(!plan.days.length)return null;
 return plan.days.find(d=>d.date===dayKey())||plan.days.find(d=>plan.stops.some(s=>s.day===d.n&&!s.visited&&s.skip!=='skipped'))||plan.days[plan.days.length-1];
}
function showKid(trouble=''){
 const root=el('kidWalk'),make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e};
 if(!kidPlan){try{kidPlan=JSON.parse(localStorage.getItem('lw-kid')||'null')}catch(e){}}
 const plan=kidPlan;root.innerHTML='';el('kidIdeas').hidden=offline||(!plan&&!familyIdeas&&!kidTrip());el('kidChoose').hidden=!kidChoosing;
 if(trouble||offline)root.append(make('div','note',plan?'No connection. This is the walk as you last saw it.':'No connection. Open the app again when you are online.'));
 if(!plan){if(!trouble&&!offline)root.append(make('h2','kid-title',familyRoutes.length||!familyId?'Looking for your walk…':'No walk yet'),...(familyRoutes.length||!familyId?[]:[make('div','note',familyIdeas?'Say where you would like to go, and a walk can be made from your ideas.':'Ask a grown-up to plan one and save it.')]));return}
 const day=kidDay(plan),list=plan.stops.filter(s=>!day||s.day===day.n),left=list.filter(s=>!s.visited&&s.skip!=='skipped'),next=left[0],date=day?.date||plan.date;
 const head=make('div','kid-head'),name=make('div');name.append(make('h2','kid-title',plan.title),make('div','note',[day?'Day '+day.n:'',date===dayKey()?'Today':date?new Date(date+'T12:00:00').toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long'}):''].filter(Boolean).join(' · ')));head.append(name);
 if(walksToChoose().length>1){const other=make('button','link',kidChoosing?'Close':'Other walks');other.type='button';other.onclick=()=>{kidChoosing=!kidChoosing;showKid()};head.append(other);}
 root.append(head);
 if(next){
  const card=make('div','kid-next');card.append(make('div','',list.some(s=>s.visited)?'Next we go to':'First we go to'),make('strong','',next.name));
  const facts=[next.time?(next.fixed?'Be there by ':'At about ')+next.time:'',next.minutes?'Stay about '+(next.minutes>=60?Math.floor(next.minutes/60)+' h'+(next.minutes%60?' '+next.minutes%60+' min':''):next.minutes+' min'):''].filter(Boolean).join(' · ');
  if(facts)card.append(make('div','',facts));
  const note=noteBlock(next.notes);if(note)card.append(note);
  if(next.lat!=null&&next.lon!=null){const way=externalLink(make('a','button','Show the way'),directionsUrl([next]));card.append(way);}
  if(guideOf(next)||audioAt(next).length){const look=make('button','walk-done',guideOf(next)?'What to see here':'Listen here');look.type='button';look.onclick=()=>openGuide(next);card.append(look)}
  root.append(card);
 }else if(list.length)root.append(make('div','kid-next','All done. What a walk!'));
 if(lwCanMeet()){const meet=make('button','secondary','Meet here');meet.type='button';meet.style.cssText='width:100%;margin-top:10px';meet.onclick=()=>lwMeetForm();root.append(meet)}
 const rows=make('ol','kid-stops');let number=0;
 list.forEach(s=>{number++;if(s===next||s.skip==='skipped'&&!s.visited)return;const row=make('li',s.visited?'done':''),mark=make('span','num',s.visited?'✓':String(number)),text=make('span','',[kindText(s).split(' ')[0],s.name].filter(Boolean).join(' '));mark.setAttribute('aria-hidden','true');row.append(mark,text);if(s.visited)row.append(make('span','sr','visited'));else if(s.time)row.append(make('span','note',s.time));rows.append(row);});
 if(rows.firstChild)root.append(rows);audioSoon(plan.stops);
}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')void loadKid()});
setInterval(()=>{if(document.visibilityState==='visible')void loadKid()},60000);
// ---- Marks reach the family without Save ----
// Only "visited", when, and "skipped" of stops that are already saved. Everything else still waits for Save.
let marksTimer=null,marksBusy=false,marksFailed=false;
function markOf(s){return s.visited?'visited':s.skip||''}
function knownMarks(){try{const known=JSON.parse(localStorage.getItem('lw-marks')||'null');return known?.id===cloudRouteId?known.marks:null}catch(e){return null}}
function rememberMarks(marks=Object.fromEntries(stops.filter(s=>s.id).map(s=>[s.id,markOf(s)]))){localStorage.setItem('lw-marks',JSON.stringify({id:cloudRouteId,marks}))}
function newMarks(known=knownMarks()){return known?stops.filter(s=>s.id&&s.id in known&&known[s.id]!==markOf(s)):[]}
function sendMarksSoon(){clearTimeout(marksTimer);if(cloudRouteId&&familyId)marksTimer=setTimeout(()=>void sendMarks(),1200)}
async function sendMarks(){
 if(marksBusy||saving||!cloudRouteId||!familyId||offline||!mayEdit())return;
 marksBusy=true;const id=cloudRouteId;
 try{
  let known=knownMarks();
  if(!known){
   const {data,error}=await db.from('route_stops').select('id,visited,skip_status').eq('route_id',id);if(error)throw error;
   known=Object.fromEntries((data||[]).map(r=>[r.id,r.visited?'visited':r.skip_status||'']));
   // First time on this device: marks made by somebody else are not taken away.
   stops.forEach(s=>{if(s.id in known&&!markOf(s))known[s.id]=''});
  }
  for(const s of newMarks(known)){
   const mark=markOf(s),{error}=await db.from('route_stops').update({visited:mark==='visited',skip_status:mark==='visited'?null:mark||null,...(mark!=='visited'?{actual_arrival_at:null,actual_departure_at:null}:{...(s.actualArrivalAt?{actual_arrival_at:s.actualArrivalAt}:{}),...(s.actualDepartureAt?{actual_departure_at:s.actualDepartureAt}:{})})}).eq('id',s.id).eq('route_id',id);
   if(error)throw error;
   if(cloudRouteId!==id)return;
   known[s.id]=mark;
  }
  if(cloudRouteId===id)rememberMarks(known);
  if(marksFailed){marksFailed=false;showSaveState();}
 }catch(e){if(cloudRouteId===id){marksFailed=true;showSaveState();}}
 finally{marksBusy=false;if(!marksFailed&&newMarks().length)sendMarksSoon();}
}
window.lwSendMarksSoon=sendMarksSoon;window.lwMarksLeft=async()=>{if(!cloudRouteId||!familyId||!mayEdit())return 0;if(newMarks().length)await sendMarks();return newMarks().length};window.lwLoadKid=loadKid;
window.addEventListener('online',sendMarksSoon);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')sendMarksSoon()});
// ---- Share a walk with people outside the family ----
let shareLink=null,shareFor='',shareBusy=false;
const HOME_PLACE=/(^|[\s,(-])(my|our) |\b(home|hotel|airbnb|hostel|flat|apartments?)\b|дом(?![а-яё])|отель|квартира/i;
function shareUrl(token){return location.origin+location.pathname+'#walk='+token}
function showShareButton(){
 const on=!!cloudRouteId&&!!familyId&&mayEdit()&&stops.length>0;el('shareButton').style.display=on?'':'none';
 if(!on||shareFor&&shareFor!==cloudRouteId)el('sharePanel').hidden=true;
}
window.lwCanShare=()=>!!cloudRouteId&&!!familyId&&mayEdit();
window.lwShareWalk=async()=>{
 const panel=el('sharePanel'),id=cloudRouteId;if(!panel.hidden){panel.hidden=true;return}
 if(!id)return;shareFor=id;panel.hidden=false;panel.textContent='Loading…';
 const [link,places,route]=await Promise.all([db.from('route_shares').select('*').eq('route_id',id),db.from('route_stops').select('id,name,address,skip_status').eq('route_id',id).order('position'),db.from('routes').select('title').eq('id',id).single()]);
 if(cloudRouteId!==id)return;
 if(link.error||places.error||route.error){panel.textContent='Could not open sharing: '+(link.error||places.error||route.error).message;return}
 shareLink=link.data?.[0]||null;showSharePanel(route.data.title,places.data||[]);
};
function showSharePanel(title,places,said=''){
 const panel=el('sharePanel'),make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e},id=cloudRouteId;panel.innerHTML='';
 const shared=shareLink?.content?.stops||null,was=s=>shared.some(x=>x.name===s.name&&x.address===s.address);
 const label=make('label'),bold=make('b','','Say a few words'),note=make('input');label.htmlFor=note.id='shareNote';label.append(bold);note.maxLength=200;note.placeholder='e.g. We loved this one';note.value=shareLink?.content?.note||'';
 // Who it is from is said only when somebody wants it. An older database does not know the name, and then it is not offered.
 const named=make('label','idea-tick'),tick=make('input'),whoBox=make('div'),whoLabel=make('label','','Name to show'),who=make('input');tick.type='checkbox';tick.id='shareNamed';tick.checked=!!shareLink?.shown_name;who.id='shareName';whoLabel.htmlFor=who.id;who.maxLength=60;who.value=shareLink?.shown_name||crewName(false);whoBox.hidden=!tick.checked;tick.onchange=()=>{whoBox.hidden=!tick.checked};named.append(tick,make('span','','Say who it is from'));whoBox.append(whoLabel,who);
 panel.append(make('strong','','Share “'+title+'”'),label,note,make('div','','People with the link see these places. Untick your home or hotel.'));
 const list=make('div','share-places');places.forEach(s=>{const row=make('label','idea-tick'),tick=make('input');tick.type='checkbox';tick.value=s.id;tick.checked=shared?was(s):!HOME_PLACE.test(s.name)&&s.skip_status!=='skipped';row.append(tick,make('span','',s.name));list.append(row)});panel.append(list);if(invites.ready())panel.append(named,whoBox);
 panel.append(make('div','note',(invites.ready()?'They never see dates, times, your notes or GPS, and no name unless you tick it.':'They never see dates, times, your notes, names or GPS.')+(hasUnsaved()?' Your latest changes are not saved yet, so they are not in the link.':'')));
 if(shareLink?.left_out)panel.append(make('div','note share-left','One or more places are only for people who have access to them. They are not in the link.'));
 const until=new Date(shareLink?.expires_at||NaN);if(!isNaN(until))panel.append(make('div','note',until>new Date()?'The link works until '+until.toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'})+'.'+(invites.ready()?'':' Updating it adds a year.'):'The link has ended. Update it to get a new one.'));
 const status=make('div','note',said);status.setAttribute('role','status');
 const publish=async()=>{
  const chosen=[...list.querySelectorAll('input:checked')].map(x=>x.value);if(!chosen.length){status.textContent='Tick at least one place.';return false}
  const {data,error}=await db.rpc('share_route',{p_route_id:id,p_stop_ids:chosen,p_note:note.value.trim(),...(invites.ready()?{p_name:tick.checked&&who.value.trim()||null}:{})});
  if(error){status.textContent='Could not make the link: '+error.message;return false}
  const {data:row}=await db.from('route_shares').select('*').eq('route_id',id);
  shareLink={content:{note:note.value.trim(),stops:places.filter(s=>chosen.includes(s.id)).map(s=>({name:s.name,address:s.address}))},...row?.[0],token:data};return true;
 };
 const press=(b,run)=>async()=>{if(shareBusy)return;shareBusy=true;b.disabled=true;try{await run()}finally{shareBusy=false;b.disabled=false}};
 const main=make('button','',shareLink?'Update the link':'Make the link');main.type='button';main.onclick=press(main,async()=>{const fresh=!shareLink;if(await publish()){showSharePanel(title,places,fresh?'The link is ready.':'The link shows the new version.');}});
 if(shareLink){
  const send=make('button','',navigator.share?'Send the link':'Copy the link');send.type='button';send.onclick=()=>void sendShareLink(title,status);
  const off=make('button','link','Turn off the link');off.type='button';off.onclick=press(off,async()=>{if(!confirm('Turn off the link? Nobody will be able to open it, and a new link will be different.'))return;const {error}=await db.from('route_shares').delete().eq('route_id',id);if(error){status.textContent='Could not turn it off: '+error.message;return}shareLink=null;showSharePanel(title,places,'The link is off.');});
  const fresh=make('button','link','Make a new link');fresh.type='button';fresh.onclick=press(fresh,async()=>{if(!confirm('Make a new link? The one you sent before stops working.'))return;const {data,error}=await db.rpc('new_share_link',{p_route:id});if(error||!data){status.textContent='Could not make a new link: '+(error?.message||'the link is gone')+'.';return}const {data:row}=await db.from('route_shares').select('*').eq('route_id',id);shareLink={...shareLink,...row?.[0],token:data};showSharePanel(title,places,'The old link is off. Send the new one.')});
  main.className='secondary';panel.append(send,main,...(invites.ready()?[fresh]:[]),off);
 }else panel.append(main);
 panel.append(status);
}
async function sendShareLink(title,status){
 const url=shareUrl(shareLink.token),name=shareLink.content.title||title,text=[name,shareLink.content.note].filter(Boolean).join(': ');
 if(navigator.share){try{await navigator.share({title:name,text,url})}catch(e){if(e?.name!=='AbortError')status.textContent=url}return}
 if(copyNow(url)){status.textContent='Link copied.';return}
 try{await navigator.clipboard.writeText(url);status.textContent='Link copied.'}catch(e){status.textContent=url}
}
// ---- Opening a shared walk: no sign-in, nothing on this device changes ----
let sharedWalk=null,sharedMap=null,sharedLayer=null;
function sharedToken(){return location.hash.match(/^#walk=([0-9a-f]{32})$/)?.[1]||''}
// The top of a shared page is the one of the app: the man on his pin, the name in glass, and the map under them.
function sharedHead(name,about=''){
 if(!el('sharedMark').firstChild){const man=el('walkMore').querySelector('.menu-pin').cloneNode(true);man.setAttribute('class','menu-pin');el('sharedMark').append(man)}
 el('sharedName').querySelector('b').textContent=name||'Any Walks';el('sharedName').querySelector('small').textContent=about;
}
async function openShared(){
 const token=sharedToken(),root=el('sharedWalk');document.body.classList.toggle('shared',!!token);if(!token)return;
 sharedWalk=null;sharedHead();el('sharedMap').hidden=true;root.textContent='Opening the walk…';el('sharedPlaces').innerHTML='';
 const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e};
 const leave=()=>{const b=make('button','link','Open Any Walks');b.type='button';b.onclick=closeShared;return b};
 let data=null,error=null;try{({data,error}=await db.rpc('open_shared_walk',{p_token:token}))}catch(e){error=e}
 if(sharedToken()!==token)return;root.innerHTML='';
 if(error||!data){root.append(make('h2','kid-title',error?'The walk did not open':'This link does not work any more'),make('div','note',error?'Check the connection and open the link again.':'It was turned off or has ended. Ask the person who sent it for a new one.'),leave());return}
 sharedWalk=data;const places=(data.stops||[]).filter(s=>s?.name);
 sharedHead(data.title,[data.city,places.length+(places.length===1?' place':' places')].filter(Boolean).join(' · '));
 if(data.by)root.append(make('p','shared-by','From '+data.by));if(data.note)root.append(make('p','shared-note','“'+data.note+'”'));
 const box=el('sharedPlaces'),list=make('ol','kid-stops');
 places.forEach((s,i)=>{const row=make('li'),mark=make('span','num',String(i+1)),text=make('span');mark.setAttribute('aria-hidden','true');text.append(make('span','',s.name));if(s.address&&s.address!==s.name)text.append(make('span','addr',s.address));row.append(mark,text);list.append(row)});
 const keep=make('button','','Save a copy'),said=make('div','note');keep.type='button';said.setAttribute('role','status');keep.onclick=()=>void keepShared(keep,said);
 box.append(list,keep,said);
 const points=places.filter(s=>Number.isFinite(s.lat)&&Number.isFinite(s.lon));
 if(points.length){const way=externalLink(make('a','button plain','Open in '+mapsAppName()),directionsUrl(points));box.append(way);}
 if(points.length)void drawShared(points,token);
}
async function drawShared(points,token){
 const holder=el('sharedMap');holder.hidden=false;
 if(!sharedMap){sharedMap=L.map(holder,{scrollWheelZoom:false});void drawMap(sharedMap);sharedLayer=L.layerGroup().addTo(sharedMap);}
 sharedMap.invalidateSize();sharedLayer.clearLayers();
 points.forEach((s,i)=>L.marker([s.lat,s.lon],{icon:L.divIcon({className:'shared-pin',html:String(i+1),iconSize:[30,30]}),title:s.name}).addTo(sharedLayer));
 const bounds=L.latLngBounds(points.map(s=>[s.lat,s.lon])).pad(.18);points.length>1?sharedMap.fitBounds(bounds,{paddingTopLeft:[10,Math.max(100,document.querySelector('.shared-top').offsetHeight)],paddingBottomRight:[10,10]}):sharedMap.setView([points[0].lat,points[0].lon],15);
 if(points.length<2)return;
 try{
  const trip=(await askWalkServer('route',{locations:points.map(s=>({lat:s.lat,lon:s.lon})),costing:'pedestrian',units:'kilometers',shape_format:'polyline6'},{stale:()=>sharedToken()!==token}))?.trip;if(sharedToken()!==token||!trip?.legs)return;
  L.polyline(trip.legs.flatMap(leg=>decodePolyline6(leg.shape)),{color:'#14684E',weight:7,opacity:.9}).addTo(sharedLayer);
  const root=el('sharedWalk');root.querySelector('.shared-way')?.remove();const way=document.createElement('div');way.className='shared-way';way.textContent=trip.summary.length.toFixed(1)+' km, about '+Math.round(trip.summary.time/60)+' min on foot';root.prepend(way);
 }catch(e){}
}
function closeShared(){history.replaceState({},'',location.origin+location.pathname);document.body.classList.remove('shared');window.scrollTo(0,0);window.dispatchEvent(new Event('resize'));if(lwAppActivated)setTimeout(()=>map.invalidateSize(),60);}
function sharedCopy(data){return {title:String(data.title||'Shared walk').slice(0,160),city:String(data.city||''),stops:(data.stops||[]).filter(s=>s?.name&&Number.isFinite(s.lat)&&Number.isFinite(s.lon)).map(s=>({name:String(s.name),address:String(s.address||s.name),lat:s.lat,lon:s.lon,arrivalTime:'',visitMinutes:Number(s.minutes)||'',openingHours:'',hoursSource:'',notes:'',fixed:false,slack:10}))}}
async function keepShared(button,said){
 const copy=sharedCopy(sharedWalk);if(!copy.stops.length){said.textContent='These places have no position on the map, so they cannot be copied.';return}
 if(!user&&LW_CONFIG.guests){closeShared();await openCopy(copy);return}
 if(!user){localStorage.setItem('lw-shared-copy',JSON.stringify(copy));closeShared();loginStatus('Sign in to keep your copy of “'+copy.title+'”.');return}
 if(familyId&&mayEdit()){
  button.disabled=true;button.textContent='Saving…';
  try{const id=await window.lwSaveWalk({...copy,ideas:[]});button.hidden=true;said.textContent='Saved in My walks. ';const open=document.createElement('button');open.type='button';open.className='link';open.textContent='Open it';open.onclick=()=>{closeShared();window.lwOpenWalk(id)};said.append(open);}
  catch(e){button.disabled=false;button.textContent='Save a copy';said.textContent='Could not save it: '+(e?.message||e);}
  return;
 }
 closeShared();openCopy(copy);
}
// Without a family the copy opens on this phone; it can be saved once there is a family.
async function openCopy(copy){
 if(!await window.lwMayReplace())return;
 localStorage.removeItem('lw-extras');localStorage.setItem('lw-previous-stops',JSON.stringify(stops));window.lwDetachCloudRoute();setDays([]);stops=copy.stops;
 localStorage.setItem('lw-route-meta',JSON.stringify({title:copy.title,city:copy.city,date:'',startTime:''}));el('cloudRouteTitle').value=copy.title;save();window.lwShowScreen('route');
 routeActionMessage('Your copy of “'+copy.title+'” is open on this phone.');
}
async function pickUpCopy(){
 let copy=null;try{copy=JSON.parse(localStorage.getItem('lw-shared-copy')||'null')}catch(e){}
 if(!copy?.stops?.length||!user||offline)return;localStorage.removeItem('lw-shared-copy');
 if(familyId&&mayEdit()){try{await window.lwSaveWalk({...copy,ideas:[]});window.lwShowScreen('library');el('cloudActionFeedback').textContent='Saved: your copy of “'+copy.title+'”.';return}catch(e){}}
 openCopy(copy);
}
window.addEventListener('hashchange',()=>{if(sharedToken()||(document.body.classList.contains('shared')&&!tripToken()))void openShared()});
if(sharedToken())void openShared();
// ---- Trips with friends: crews and invitations ----
let trips=[],openTrip='',tripForm=false,tripBusy=false,tripSaid='';
const tripMake=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e};
function tripButton(text,cls,run){const b=tripMake('button',cls,text);b.type='button';b.onclick=async()=>{if(tripBusy)return;tripBusy=true;b.disabled=true;try{await run(b)}finally{tripBusy=false;b.disabled=false}};return b}
function tripDates(from,to){
 const day=(d,o)=>new Date(d+'T12:00:00').toLocaleDateString('en-GB',o),short={day:'numeric',month:'short'};
 return !from?to?'until '+day(to,short):'':!to||to===from?day(from,{weekday:'short',...short}):day(from,short)+' – '+day(to,short);
}
function crewName(family){const mine=ideaPeople[user?.id]||user?.user_metadata?.full_name||user?.user_metadata?.name||(user?.email||'').split('@')[0]||'';const first=mine.split(/[\s@]/)[0];return first?first+(family?'’s family':''):''}
async function callTrip(name,args){const {data,error}=await db.rpc(name,args);if(error)throw error;return data}
// Private invitations wait in later/invites.js for the review of their database. Without that file nothing of them is offered and nothing is asked.
const invites=typeof tripInvites!=='function'?{load:async()=>{},box:()=>[],requests:()=>[],open:async()=>false,ready:()=>false,typing:()=>false,forget:()=>{}}:tripInvites({db,call:callTrip,make:tripMake,button:tripButton,dates:tripDates,who:role=>whoComes(role,null,role===null),user:()=>user,role:()=>familyRole,name:()=>crewName(!!familyId),reload:()=>loadTrips(),redraw:()=>showTrips()});
// A switch was turned while the app is open: what belongs to it comes or goes without a new start.
window.lwSwitched=()=>{if(user&&!familyChecked)return;authUI();void loadTrips()};
async function loadTrips(){
 if(switchedOff('together')){trips=[];return} // trips with friends need invitations
 if(!user||offline)return;
 const {data,error}=await db.rpc('my_trips');
 if(error){if(error.code)el('tripSection').hidden=true;return} // the functions may not be there yet; without a connection the trips stay as last seen
 el('tripSection').hidden=false;
 const wishes=await db.rpc('my_trip_wishes');if(wishBusy)return; // an answer is on its way, the next reading brings it
 await invites.load(Array.isArray(data)?data:[]);const groups=await db.rpc('my_crew_people'),plans=await db.rpc('my_trip_plans'),gone=await db.rpc('my_trip_away'),ends=await db.rpc('my_trip_ends'),old=trips;if(wishBusy)return;
 trips=(data||[]).map(t=>t.mine!=='in'||wishes.error?.code?t:{...t,wishes:wishes.error?old.find(x=>x.id===t.id)?.wishes:(wishes.data||[]).filter(w=>w.trip===t.id)}).map(t=>t.mine!=='in'||plans.error?.code?t:{...t,plan:plans.error?old.find(x=>x.id===t.id)?.plan:(plans.data||[]).find(p=>p.trip===t.id),...(gone.error?.code?{}:{away:gone.error?old.find(x=>x.id===t.id)?.away:(gone.data||[]).filter(a=>a.trip===t.id)})});if(!trips.some(t=>t.id===openTrip))openTrip='';
 if(!groups.error&&Array.isArray(groups.data))trips.forEach(t=>(t.crews||[]).forEach(c=>{const g=groups.data.find(g=>g.crew===c.id);c.people=g?.people||null;c.known=Number(g?.known)||0}));else trips.forEach(t=>(t.crews||[]).forEach(c=>{const o=old.find(o=>o.id===t.id)?.crews?.find(o=>o.id===c.id);c.people=o?.people||null;c.known=o?.known||0}));
 trips.forEach(t=>{const list=Array.isArray(ends.data)&&!ends.error?ends.data.filter(e=>e.trip===t.id):ends.error&&!ends.error.code?old.find(x=>x.id===t.id)?.ends:null;if(list)t.ends=list}); // without the function nothing is offered
 // With a trip coming up the section goes first; without one the family routes do.
 const library=el('screen-library'),section=el('tripSection'),first=trips.some(t=>!(t.to||t.from)||(t.to||t.from)>=dayKey());
 if(first?library.firstElementChild!==section:library.lastElementChild!==section)first?library.prepend(section):library.append(section);
 showTrips();
}
// The crews of the trip that this walk belongs to: who they are, and whether they go to a given stop.
window.lwTicketCrews=()=>{const t=trips.find(t=>t.id===savedMeta().trip?.id&&t.mine==='in');if(!t)return[];const mine=tripCrew(t)?.id,stop=s=>commonStops(t).find(c=>c.id===s.tripStop);return crewsIn(t).map(c=>({id:c.id,name:c.name,mine:c.id===mine,speak:c.speak,known:Math.min(9,c.known||0),...(c.id===mine&&c.people?{group:groupOf(c.people)}:{}),...(Array.isArray(c.people)?{people:c.people}:c.id!==mine&&c.known?{people:[{type:'adult',count:Math.min(9,c.known)}],guess:true}:{people:null}),goes:s=>{if(c.id===mine)return true;const at=stop(s);return !s.tripOwn&&!(at?.without||[]).includes(c.id)&&!(at?.time&&(t.away||[]).some(a=>a.crew===c.id&&a.whole&&a.day===at.day&&at.time>=a.from&&at.time<a.to))}}))};
// Where a crew goes after its last stop of a day, as it stands on this phone. The car and the hotel are said without a name.
const endWords=e=>e.kind==='car'?'to the car':e.kind==='hotel'?'to the hotel':e.kind==='train'?'to the train'+(e.place?', '+e.place:''):'to '+(e.place||'another place');
function ownEnd(n){
 const view=dayView;dayView=hasDays()?n:0;try{const end=dayEnds()[0];if(!end)return null;const kind=baseKind(end);return kind==='car'||kind==='hotel'?{kind,place:''}:{kind:kind==='station'?'train':'place',place:end.name.replace(/^station\s*:\s*/i,'').slice(0,120)}}finally{dayView=view}
}
const sameEnd=(a,b)=>!!a&&!!b&&a.kind===b.kind&&(a.place||'')===(b.place||'');
// Who goes where after the last common stop: for the walk screen.
window.lwPartWays=()=>{const t=trips.find(t=>t.id===savedMeta().trip?.id&&t.mine==='in');if(!t?.ends)return[];const mine=tripCrew(t)?.id,n=dayView||1;return t.ends.filter(e=>e.day===n&&e.crew!==mine).map(e=>({name:crewsIn(t).find(c=>c.id===e.crew)?.name,words:endWords(e)})).filter(e=>e.name)};
function endsPart(t){
 const crew=tripCrew(t),others=crewsIn(t).filter(c=>c.id!==crew?.id);if(!t.ends||!crew||!others.length)return[];
 const box=tripMake('div','trip-ends'),list=tripMake('ul'),day=planDay||1,said=t.ends.filter(e=>e.day===day),mine=said.find(e=>e.crew===crew.id),open=savedMeta().trip?.id===t.id,now=open?ownEnd(day):null,row=(name,words)=>{const li=tripMake('li');li.append(tripMake('b','',name),tripMake('span','',words));list.append(li);return li};
 box.append(tripMake('b','','After the last stop'));
 const us=row('We',open?now?'go '+endWords(now):'finish at the last stop':mine?'go '+endWords(mine):'have not chosen yet');
 others.forEach(c=>{const e=said.find(e=>e.crew===c.id);if(e)row(c.name,'goes '+endWords(e))});box.append(list);
 if(!document.body.classList.contains('simple')){
  const choose=tripButton(now||mine?'Change where we finish':'Choose where we finish','secondary',async()=>{if(!open){await openTripPlan(t);if(savedMeta().trip?.id!==t.id)return}else window.lwShowScreen('route');if(hasDays())showDay(day);if(onWalkScreen())showPlan(true);openHow({step:'finish'})});choose.classList.add('trip-end-choose');us.append(choose);
  const tell=async e=>{try{await callTrip('say_trip_end',{p_trip:t.id,p_day:day,p_kind:e?.kind||'',p_place:e?.place||''});planSaid=e?'The others see that you go '+endWords(e)+'.':'The others do not see where you go any more.'}catch(x){planSaid=x.message||String(x)}await loadTrips()};
  if(crew.speak){
   if(now&&!sameEnd(now,mine))box.append(tripButton((mine?'Tell the others the new one: we go ':'Tell the others: we go ')+endWords(now),'link',()=>tell(now)));
   if(mine)box.append(tripMake('div','note','The others see: “'+endWords(mine)+'”.'),tripButton('Stop showing it','link quiet',()=>tell(null)));
   else box.append(tripMake('div','note',now?.kind==='car'||now?.kind==='hotel'?'Until then only you see it. The name and the address are never sent.':'Until you tell them, only you see it.'));
  }
 }
 return[box];
}
window.lwTellCrew=async people=>{const t=trips.find(t=>t.id===savedMeta().trip?.id),crew=t&&tripCrew(t);if(!crew)return;const {data,error}=await db.rpc('say_crew_people',{p_trip:t.id,p_people:people&&people.map(({type,count})=>({type,count}))});if(error){routeActionMessage('This was not sent. Try again when there is a connection.');return}crew.people=data||null};
function tripAsks(t){return (t.run&&t.status==='waiting'?1:0)+(t.crews||[]).reduce((n,c)=>n+(t.run&&c.status==='asking'?1:0)+(c.asking||[]).length,0)}
function tripCrew(t){return (t.crews||[]).find(c=>c.mine&&c.status==='in')}
function wishesWaiting(t){const crew=tripCrew(t);return crew?.speak?(t.wishes||[]).filter(w=>!w.votes[crew.id]).length:0}
function showTrips(){
 const typing=document.activeElement?.id==='tripWish',caret=typing?document.activeElement.selectionStart:0;
 const root=el('tripList'),count=trips.reduce((n,t)=>n+tripAsks(t)+wishesWaiting(t),0),badge=el('tripsBadge');root.innerHTML='';
 badge.hidden=!count;badge.textContent=count>9?'9+':String(count);badge.setAttribute('aria-label',count+(count===1?' answer needed':' answers needed'));
 el('newTripButton').hidden=tripForm;if(tripForm)root.append(newTripForm());
 if(!trips.length&&!tripForm)root.append(tripMake('div','note','Plan together with friends: every family or person comes as a crew.'));
 root.append(...invites.requests());trips.forEach(t=>{
  const open=t.id===openTrip,card=tripMake('div','trip-card'+(open?' open':'')),head=tripMake('button','trip-head'),words=tripMake('span'),asks=tripAsks(t);head.type='button';head.setAttribute('aria-expanded',String(open));
  const here=(t.crews||[]).filter(c=>c.status==='in').length;
  words.append(tripMake('strong','',t.title),tripMake('small','',[tripDates(t.from,t.to),t.mine==='asking'?'You asked to join':here+(here===1?' crew':' crews')].filter(Boolean).join(' · ')));
  if(asks)words.append(tripMake('span','idea-new',asks===1?'1 answer needed':asks+' answers needed'));
  const waiting=wishesWaiting(t);if(waiting)words.append(tripMake('span','idea-new',waiting===1?'1 wish waits for your answer':waiting+' wishes wait for your answer'));
  head.append(words,tripMake('span','trip-arrow',open?'⌄':'›'));head.onclick=()=>{openTrip=open?'':t.id;tripSaid='';wishOrder=[];wishDraft='';crewsOpen=null;planDay=0;planOpen1='';planSaid='';ownForm=null;awayForm=null;showTrips()};card.append(head);
  if(open)card.append(tripBody(t));root.append(card);
 });
 const field=document.getElementById('tripWish');if(typing&&field){field.focus({preventScroll:true});field.setSelectionRange(caret,caret)}
 if(document.body.classList.contains('simple'))showIdeaWalks();
 showTripBar();
}
// Who is going, said by every crew for itself. Asked until it is said, because tickets for all are counted from it.
let crewForm=null;
function crewPeople(t,crew){
 const box=tripMake('div','trip-people'),form=crewForm?.crew===crew.id?crewForm:crewForm={crew:crew.id,group:crew.people?groupOf(crew.people):ticketGroup()},g=form.group,step=(name,n,minus,plus,max=9)=>{const row=tripMake('div','ticket-step'),less=tripButton('−','secondary',()=>{minus();showTrips()}),more=tripButton('+','secondary',()=>{plus();showTrips()});less.setAttribute('aria-label','Fewer: '+name);more.setAttribute('aria-label','More: '+name);less.disabled=!n;more.disabled=n>=max;row.append(tripMake('span','',name),less,tripMake('b','',String(n)),more);return row};
 box.append(tripMake('strong','','Who of your crew is going?'),step('Adults',g.adult,()=>g.adult--,()=>g.adult++));[['student','Students'],['senior','Over 65']].forEach(([k,name])=>{if(g[k])box.append(step(name,g[k],()=>g[k]--,()=>g[k]++))});box.append(step('Children',g.child.length,()=>g.child.pop(),()=>g.child.push(10),6));
 if(g.child.length){const ages=tripMake('div','ticket-ages');g.child.forEach((age,i)=>{const l=tripMake('label','','Age '),s=tripMake('select');s.setAttribute('aria-label','Age of child '+(i+1));for(let a=0;a<18;a++){const o=tripMake('option','',a?String(a):'under 1');o.value=a;o.selected=a===age;s.append(o)}s.onchange=()=>{g.child[i]=Number(s.value)};l.append(s);ages.append(l)});box.append(ages)}
 const people=ticketPeople(g),save=tripButton('Save','',async()=>{save.disabled=true;const {data,error}=await db.rpc('say_crew_people',{p_trip:t.id,p_people:people});if(error)form.said='This was not saved. Try again when there is a connection.';else{crew.people=data;localStorage.setItem('lw-ticket-group',JSON.stringify({...ticketGroup(),...g}));crewForm=null}showTrips()});save.disabled=!people.length;
 box.append(save,tripMake('div','note',form.said||'It is for the tickets. The other crews see only the numbers and ages.'));return box;
}
const groupOf=people=>({adult:0,student:0,senior:0,...Object.fromEntries(people.filter(p=>!/^child /.test(p.type)).map(p=>[p.type,p.count])),child:people.filter(p=>/^child /.test(p.type)).flatMap(p=>Array(p.count).fill(Number(p.type.slice(6)))).slice(0,6)});
function tripBody(t){
 const box=tripMake('div','trip-body'),said=tripMake('div','note',tripSaid);said.id='tripSaid';said.setAttribute('role','status');
 const run=(name,args,done='')=>async()=>{try{await callTrip(name,args);tripSaid=done}catch(e){tripSaid=e.message||String(e)}await loadTrips()};
 const leave=(text,question,name)=>tripButton(text,'link quiet',async()=>{if(confirm(question))await run(name,{p_trip:t.id})()});
 if(t.mine==='asking'){box.append(tripMake('div','','The organiser has to say yes. Then you will see the crews here.'),leave('Take back my request','Take back your request to join “'+t.title+'”?','leave_trip'),said);return box}
 if(t.status==='waiting')box.append(tripMake('div','',t.run?'Your family wants this trip. Say yes, and friends can be invited.':'A grown-up in your family has to say yes. Then friends can be invited.'),...(t.run?[tripButton('Yes, open it to friends','',run('approve_trip',{p_trip:t.id},'Now you can invite crews.'))]:[]));
 if(t.plan)box.append(planBox(t));
 if(t.wishes)box.append(wishBox(t));
 const us=tripCrew(t);if(us?.speak&&us.known&&crewsIn(t).length>1&&(!us.people||crewForm?.crew===us.id))box.append(crewPeople(t,us));
 const crews=tripMake('details','trip-crews'),here=(t.crews||[]).filter(c=>c.status==='in').length,list=tripMake('div');crews.append(tripMake('summary','','Crews and invitations'));
 crews.open=!t.wishes||(crewsOpen??(here<2||tripAsks(t)>0||!!tripSaid));crews.ontoggle=()=>{if(crews.isConnected)crewsOpen=crews.open};
 (t.crews||[]).forEach(c=>{
  const line=tripMake('div','trip-crew'),who=tripMake('div');who.append(tripMake('span','trip-name',c.name));
  const facts=[c.mine?'Your crew':'',c.organiser?'Organiser':c.invited_by?'Invited by '+c.invited_by:''];
  if(c.status==='asking'){who.append(tripMake('small','','Asks to join'+(c.who&&c.who!==c.name?' · '+c.who:'')+(c.invited_by?' · invited by '+c.invited_by:'')));line.append(who);const row=tripMake('div','row');row.append(tripButton('Yes','',run('answer_trip_crew',{p_crew:c.id,p_yes:true},c.name+' is in.')),tripButton('No','secondary',run('answer_trip_crew',{p_crew:c.id,p_yes:false})));line.append(row);}
  else{if(c.people)facts.push(groupWords(c.people));else if(c.known&&here>1&&!c.mine)facts.push('Not said yet who is going');if(facts.some(Boolean))who.append(tripMake('small','',facts.filter(Boolean).join(' · ')));line.append(who);if(c.mine&&c.speak&&c.people)line.append(tripButton('Change','link quiet',()=>{crewForm={crew:c.id,group:groupOf(c.people)};showTrips();document.querySelector('.trip-people')?.scrollIntoView({block:'center'})}));if(t.run&&!c.organiser)line.append(tripButton('Remove','link quiet',async()=>{if(confirm('Remove “'+c.name+'” from “'+t.title+'”? They will not see the trip any more.'))await run('remove_trip_crew',{p_crew:c.id})()}));}
  list.append(line);
  (c.asking||[]).forEach(p=>{const ask=tripMake('div','trip-crew'),name=tripMake('div');name.append(tripMake('span','trip-name',p.name),tripMake('small','','Wants to be in '+(c.mine?'your crew':'“'+c.name+'”')));const row=tripMake('div','row');row.append(tripButton('Yes','',run('answer_trip_person',{p_crew:c.id,p_user:p.user_id,p_yes:true},p.name+' is in.')),tripButton('No','secondary',run('answer_trip_person',{p_crew:c.id,p_user:p.user_id,p_yes:false})));ask.append(name,row);list.append(ask)});
 });
 const inside=tripMake('div','trip-body');inside.style.padding='0';inside.append(list);crews.append(inside);box.append(crews);
 inside.append(...invites.box(t));
 // A database that does not know private invitations yet still has the one link of a crew for everybody.
 const own=!invites.ready()&&(t.crews||[]).find(c=>c.token);
 if(own){
  inside.append(tripButton('Invite a crew','',async()=>{await sendTripLink(t,own,said)}),tripMake('div','note',t.needs_ok?t.run?'Nobody joins until you say yes.':'The organiser says yes to every new crew.':'Anyone with the link joins at once.'));
  if(t.run){const label=tripMake('label','idea-tick'),tick=tripMake('input');tick.type='checkbox';tick.checked=t.needs_ok;tick.onchange=()=>void run('update_trip',{p_trip:t.id,p_title:t.title,p_from:t.from,p_to:t.to,p_needs_ok:tick.checked})();label.append(tick,tripMake('span','','Ask me before a crew joins'));inside.append(label);}
  inside.append(tripButton('Make a new link','link quiet',async()=>{if(confirm('Make a new link? The old one will stop working. Crews that are in stay.'))await run('new_trip_link',{p_crew:own.id},'The old link is off. Send the new one.')()}));
 }
 const crew=(t.crews||[]).find(c=>c.mine);
 if(t.can_delete)inside.append(leave('Delete the trip','Delete “'+t.title+'” for all crews? This cannot be undone.','delete_trip'));
 else if(crew?.speak&&!crew.organiser)inside.append(leave('Leave the trip','Leave “'+t.title+'”?'+(crew.family?' Your whole family leaves.':''),'leave_trip'));
 box.append(said);return box;
}
// ---- Wishes of the crews: everybody writes, one answer per crew ----
let wishBusy=0,wishDraft='',wishOrder=[],wishSaid='',crewsOpen=null;
const WISH_ANSWERS=[['yes','Yes'],['either','Don’t mind'],['no','No']];
function wishVotes(t,w){
 const crews=(t.crews||[]).filter(c=>c.status==='in'),mine=tripCrew(t),name=c=>c.id===mine?.id?'your crew':c.name,by=a=>crews.filter(c=>(w.votes[c.id]||'')===a),rows=[];
 if(!w.shown)return [w.votes[mine?.id]==='no'?'Only your crew sees this.':mine?.speak?'Only your crew sees this until you answer.':'A grown-up in your crew answers first.'];
 if(crews.length<2)return [];
 if(by('yes').length===crews.length)return ['Yes: everyone'];
 [...WISH_ANSWERS,['','No answer yet']].forEach(([a,text])=>{const list=by(a);if(list.length)rows.push(text+': '+list.map(name).join(', '))});return rows;
}
// The order stays while the trip is open, so nothing jumps away from under the finger: first what waits for an answer, then what most crews want.
function wishList(t){
 const crew=tripCrew(t),score=w=>(crew?.speak&&!w.votes[crew.id]?1000:0)+Object.values(w.votes).filter(v=>v==='yes').length,known=new Map(wishOrder.map((id,i)=>[id,i]));
 const list=[...t.wishes].sort((a,b)=>known.size?(known.get(a.id)??-1)-(known.get(b.id)??-1):score(b)-score(a));wishOrder=list.map(w=>w.id);return list;
}
async function sayWish(t,w,answer){
 const crew=tripCrew(t),before=w.votes[crew.id],shown=w.shown;if(before===answer)return;
 w.votes[crew.id]=answer;if(w.crew===crew.id&&answer!=='no')w.shown=true;wishBusy++;wishSaid='';showTrips();
 const {error}=await db.rpc('vote_trip_wish',{p_wish:w.id,p_answer:answer});wishBusy--;
 if(error){if(before)w.votes[crew.id]=before;else delete w.votes[crew.id];w.shown=shown;wishSaid='Your answer was not saved: '+error.message;showTrips();}
 if(!wishBusy)await loadTrips();
}
async function addWish(t,title){
 const {data,error}=await db.rpc('add_trip_wish',{p_trip:t.id,p_title:title});
 if(error)throw error;wishOrder=wishOrder.filter(id=>id!==data);await loadTrips();
}
async function dropWish(t,w,said){
 const others=Object.entries(w.votes).filter(([id,a])=>id!==tripCrew(t)?.id&&a==='yes').length;
 if(!confirm((w.own||w.crew===tripCrew(t)?.id?'Take back “':'Remove “')+w.title+'”?'+(others?' '+(others===1?'One more crew wants':others+' more crews want')+' it.':'')))return;
 const {error}=await db.rpc('drop_trip_wish',{p_wish:w.id});said(error?'Could not remove it: '+error.message:'');await loadTrips();
}
function wishCard(t,w){
 const crew=tripCrew(t),own=w.crew===crew?.id,from=(t.crews||[]).find(c=>c.id===w.crew),card=tripMake('div','wish'),answer=w.votes[crew?.id];
 card.append(tripMake('strong','',w.title),tripMake('small','',own?(w.own?'Your wish':'From '+(w.by||'your crew')+(w.by?', your crew':'')):'From '+(from?.name||'a crew')));
 if(crew?.speak){const row=tripMake('div','wish-answers');row.setAttribute('role','group');row.setAttribute('aria-label',w.title);
  WISH_ANSWERS.forEach(([a,text])=>{const b=tripMake('button','secondary',text);b.type='button';b.setAttribute('aria-pressed',String(answer===a));b.onclick=()=>void sayWish(t,w,a);row.append(b)});card.append(row);}
 const placed=(t.plan?.stops||[]).find(s=>s.wishes.includes(w.id));if(placed)card.append(tripMake('div','wish-in','In the plan: '+(tripDays(t)>1?'Day '+placed.day:placed.name)+(placed.time?', '+placed.time:'')));
 const votes=tripMake('div','wish-votes');wishVotes(t,w).forEach(x=>votes.append(tripMake('div','',x)));if(votes.firstChild)card.append(votes);
 if(w.own||own&&crew?.speak||t.run){const drop=tripMake('button','link quiet',own?'Take it back':'Remove');drop.type='button';drop.onclick=()=>void dropWish(t,w,x=>{wishSaid=x});card.append(drop);}
 return card;
}
function wishBox(t){
 const box=tripMake('div','wishes'),form=tripMake('form','how-field'),label=tripMake('label'),input=tripMake('input'),add=tripMake('button','','Add'),said=tripMake('div','note',wishSaid);
 label.htmlFor=input.id='tripWish';label.innerHTML='<b>What would your crew like to do?</b>';input.maxLength=120;input.value=wishDraft;input.placeholder='e.g. a surf lesson';input.oninput=()=>{wishDraft=input.value};said.setAttribute('role','status');form.append(input,add);
 form.onsubmit=async e=>{e.preventDefault();const title=input.value.trim();if(!title||add.disabled)return;add.disabled=true;
  try{wishDraft='';wishSaid='';await addWish(t,title)}catch(error){wishDraft=title;wishSaid=error.message||String(error);showTrips()}};
 box.append(label,form,said);const list=wishList(t);if(!list.length)box.append(tripMake('div','note','No wishes yet. Any place or wish will do. Every crew then says yes, don’t mind or no.'));
 list.forEach(w=>box.append(wishCard(t,w)));return box;
}
// ---- The plan of a trip: one for all crews, made by the organiser. A crew adds places of its own, which only it can see. ----
let planDay=0,planOpen1='',planSaid='',planBusy=false,planByHand=false,ownForm=null;
const tripDayDate=(t,n)=>t.from?new Date(Date.parse(t.from+'T12:00:00Z')+(n-1)*86400000).toISOString().slice(0,10):'';
function tripDays(t){const n=t.from&&t.to?Math.round((Date.parse(t.to)-Date.parse(t.from))/86400000)+1:1;return Math.min(31,Math.max(1,n,...(t.plan?.stops||[]).map(s=>s.day)))}
const commonStops=t=>(t.plan?.stops||[]).filter(s=>!s.own),crewsIn=t=>(t.crews||[]).filter(c=>c.status==='in');
// Places of the crew stand among the common ones by their time; without a time they close the day.
function planOfDay(t,day){
 const list=commonStops(t).filter(s=>s.day===day);(t.plan?.stops||[]).filter(s=>s.own&&s.day===day).sort((a,b)=>(a.time||'99')<(b.time||'99')?-1:1).forEach(s=>{const at=s.time?list.findIndex(x=>x.time&&x.time>s.time):-1;at<0?list.push(s):list.splice(at,0,s)});return list;
}
const wantedWishes=t=>(t.wishes||[]).filter(w=>w.shown&&Object.values(w.votes).includes('yes')&&!commonStops(t).some(s=>s.wishes.includes(w.id))).slice(0,40);
// ---- Splitting up: a crew decides for itself, everybody meets again at the next common stop ----
let awayForm=null;
const crewLabel=(t,a)=>{const crew=(t.crews||[]).find(c=>c.id===a.crew),mine=a.crew===tripCrew(t)?.id;return mine?a.whole?'Your crew':a.mine?'You':a.by||'One of your crew':(crew?.name||'A crew')+(a.whole?'':', one person')};
const awayOfDay=(t,day)=>(t.away||[]).filter(a=>a.day===day);
const awayFrom=t=>(t.away||[]).filter(a=>a.crew===tripCrew(t)?.id&&(a.whole||a.mine));
// Is this common stop at the very time when I am somewhere else?
const whileAway=(t,s)=>!s.own&&!!s.time&&awayFrom(t).some(a=>a.day===s.day&&s.time>=a.from&&s.time<a.to);
const hhmm=n=>String(Math.floor(n/60)%24).padStart(2,'0')+':'+String(Math.round(n)%60).padStart(2,'0'),minuteOf=v=>Number(v.slice(0,2))*60+Number(v.slice(3,5));
// When to leave the own place for the next common stop, counted on this phone only.
function backInTime(t,a){
 const mine=tripCrew(t)?.id,next=commonStops(t).filter(s=>s.day===a.day&&s.time&&s.time>=a.to&&!(s.without||[]).includes(mine)).sort((x,y)=>x.time<y.time?-1:1)[0];if(!next)return null;if(a.lat==null)return {next};
 const foot=footMinutes(a,next),ride=foot>TOO_FAR,minutes=ride?rideGuess(a,next):foot,leave=Math.floor((minuteOf(next.time)-minutes-5)/5)*5,late=Math.ceil((minuteOf(a.to)+minutes-minuteOf(next.time))/5)*5;
 return {next,ride,leave:hhmm(Math.max(0,leave)),late:late>=5?late:0,there:hhmm(minuteOf(next.time)+Math.max(0,late))};
}
function awayRow(t,a){
 const mine=a.crew===tripCrew(t)?.id,row=tripMake('div','plan-row away'+(mine?' own':'')),words=tripMake('span'),who=crewLabel(t,a),until='until '+a.to+(a.back?', back with us at '+a.back:'');row.append(tripMake('time','',a.from),words);
 words.append(tripMake('strong','',mine&&(a.whole||a.mine)?a.place||'Somewhere else':who+': split '+until));
 if(!mine||!(a.whole||a.mine)){if(a.place)words.append(tripMake('small','',a.place));return row}
 words.append(tripMake('small','',who+' '+until),tripMake('small','',a.shown?'The others see where you are.':a.only_me?'Nobody else sees the place.':'The others see only “Split '+until+'”.'));
 const back=backInTime(t,a);
 if(back?.late&&!a.back){words.append(tripMake('small','late','About '+back.late+' min late for '+back.next.name+' ('+back.next.time+').'));if(a.edit)words.append(tripButton('Tell the others: there at '+back.there,'secondary',async()=>{try{await callTrip('say_trip_back',{p_away:a.id,p_at:back.there});planSaid='The others see that you will be there at '+back.there+'.'}catch(e){planSaid=e.message||String(e)}await loadTrips()}))}
 else if(back?.leave&&!back.late)words.append(tripMake('small','leave','Leave by '+(back.leave>a.to?back.leave:a.to)+(back.ride?', by car or bus,':'')+' to be at '+back.next.name+' at '+back.next.time+'.'));
 if(a.edit)words.append(tripButton('Take it out','link quiet',async()=>{try{await callTrip('drop_trip_away',{p_away:a.id});planSaid=''}catch(e){planSaid=e.message||String(e)}await loadTrips()}));return row;
}
function awayBox(t){
 const f=awayForm,box=tripMake('div','fit'),form=tripMake('form','how-field'),label=tripMake('label'),input=tripMake('input'),find=tripMake('button','secondary','Find'),list=tripMake('div','idea-options'),times=tripMake('div','away-times'),said=tripMake('div','note',f.said),cancel=tripMake('button','link','Cancel'),save=tripMake('button','','Save');cancel.type=save.type='button';cancel.onclick=()=>{awayForm=null;showTrips()};said.setAttribute('role','status');
 const who=tripMake('div','away-who');[['whole','Our whole crew'],['me','Just me']].forEach(([k,text])=>{const b=tripMake('button','secondary',text);b.type='button';b.setAttribute('aria-pressed',String((f.whole?'whole':'me')===k));b.onclick=()=>{f.whole=k==='whole';if(f.whole)f.only_me=false;showTrips()};who.append(b)});
 const time=(text,key)=>{const l=tripMake('label','own-time'),i=tripMake('input');i.type='time';i.value=f[key];i.id='away-'+key;i.onchange=()=>{f[key]=i.value};l.append(tripMake('span','',text),i);return l};times.append(time(tripDays(t)>1?'Day '+planDay+', from':'From','from'),time('Until','to'));
 label.htmlFor=input.id='awayPlace';label.textContent='Where (optional)';input.maxLength=160;input.value=f.text;input.placeholder='Name or address';input.oninput=()=>{f.text=input.value;f.spot=null};form.append(input,find);
 form.onsubmit=async e=>{e.preventDefault();const text=input.value.trim();if(!text)return;f.said='Looking near your plan…';f.list=null;showTrips();const near=(planOfDay(t,planDay).length?planOfDay(t,planDay):t.plan.stops).map(s=>({latitude:s.lat,longitude:s.lon})),{list:found}=await searchIdea(text,near,'');if(awayForm!==f)return;f.list=found;f.said=found.length?'':'Nothing found on the map. You can save it as it is, but then nobody counts the way back.';showTrips()};
 (f.list||[]).forEach(p=>{const b=tripMake('button','how-option'),words=tripMake('span','',p.name);b.type='button';words.append(tripMake('small','',p.address));b.append(words);b.onclick=()=>{f.spot=p;f.text=p.name;f.list=null;f.said='';showTrips()};list.append(b)});
 const tick=(text,key,on)=>{const l=tripMake('label','idea-tick'),i=tripMake('input');i.type='checkbox';i.checked=f[key];i.onchange=()=>{f[key]=i.checked;if(i.checked)f[key==='shown'?'only_me':'shown']=false;showTrips()};l.append(i,tripMake('span','',text));return l};
 save.onclick=async()=>{const from=document.getElementById('away-from').value,to=document.getElementById('away-to').value;f.from=from;f.to=to;if(!from||!to){f.said='Say from when until when.';showTrips();return}if(to<=from){f.said='The end is before the start.';showTrips();return}
  save.disabled=true;try{await callTrip('add_trip_away',{p_trip:t.id,p_away:{whole:f.whole,day:planDay,from,to,place:f.text.trim(),...(f.spot?{lat:f.spot.lat,lon:f.spot.lon}:{}),only_me:f.only_me,shown:f.shown}});awayForm=null;planSaid=f.shown?'Saved. The others see where you are.':'Saved. The others see only “Split until '+to+'”.'}catch(e){f.said=e.message||String(e)}await loadTrips()};
 box.append(tripMake('b','','I have to be somewhere'),who,times,label,form,list);if(f.text.trim())box.append(tick('Show the others where','shown'),...(f.whole?[]:[tick('Not even my crew sees the place','only_me')]));box.append(said,save,cancel);return box;
}
// Not everybody goes: the organiser chooses what happens with the stop.
function splitChoices(t,s){
 const box=tripMake('div','split'),crews=crewsIn(t),no=stayAway(t,s.wishes),away=(s.without||[]).filter(id=>crews.some(c=>c.id===id)),common=commonStops(t),names=ids=>crews.filter(c=>ids.includes(c.id)).map(c=>c.id===tripCrew(t)?.id?'your crew':c.name).join(', '),others=no.length?no:away;
 const same=commonStops(t).filter(x=>x.id!==s.id&&x.day===s.day&&x.time&&s.time&&Math.abs(minuteOf(x.time)-minuteOf(s.time))<=60&&!others.every(id=>(x.without||[]).includes(id)))[0],meet=common.filter(x=>x.day===s.day&&x.time&&s.time&&x.time>s.time&&!(x.without||[]).length&&x.id!==same?.id)[0];
 const put=(change,said)=>async()=>{await putTripPlan(t,change(common),said)};
 const option=(title,sub,on,run)=>{const b=tripButton('','how-option',run),words=tripMake('span','',title);if(sub)words.append(tripMake('small','',sub));b.append(words);b.setAttribute('aria-pressed',String(on));return b};
 const cap=x=>x?x[0].toUpperCase()+x.slice(1):x;box.append(tripMake('b','','Not everyone wants this. What do we do?'));
 box.append(option('Split up, then meet',cap(names(others))+(same?' can go to '+same.name:' '+(others.length===1?'has':'have')+' free time')+(meet?'. Together again at '+meet.time+', '+meet.name:'')+'.',!!away.length,put(list=>list.map(x=>x.id===s.id?{...x,without:others}:x),'The crews split up at “'+s.name+'”.')));
 box.append(option('Everyone goes','',!away.length,put(list=>list.map(x=>x.id===s.id?{...x,without:[]}:x),'Everyone goes to “'+s.name+'”.')));
 if(tripDays(t)>1){const row=tripMake('div','split-days');row.append(tripMake('span','','Another day:'));for(let n=1;n<=tripDays(t);n++)if(n!==s.day)row.append(tripButton('Day '+n,'secondary',put(list=>{const rest=list.filter(x=>x.id!==s.id),at=rest.findIndex(x=>x.day>n||x.day===n&&s.time&&x.time&&x.time>s.time),moved={...s,day:n};at<0?rest.push(moved):rest.splice(at,0,moved);return rest},'“'+s.name+'” is on Day '+n+' now.')));box.append(row);}
 box.append(option('Leave it out','The wish stays in the list.',false,put(list=>list.filter(x=>x.id!==s.id),'“'+s.name+'” is out of the plan.')));return box;
}
function readTripAsk(){try{const f=JSON.parse(localStorage.getItem('lw-trip-ask')||'null');if(f&&Date.now()-f.at<86400000)return f;if(f)localStorage.removeItem('lw-trip-ask')}catch(e){}return null}
function writeTripAsk(f){if(f)localStorage.setItem('lw-trip-ask',JSON.stringify(f));else localStorage.removeItem('lw-trip-ask');planSaid='';planByHand=false;showTrips()}
const saidPlain=e=>{const t=e?.message||String(e);return !manualAI()&&/ChatGPT|opy the question/.test(t)?'Nothing that fits was found. Try again.':t};
const withGPT=()=>manualAI()?' with ChatGPT':'';
const crewLetter=i=>i<26?String.fromCharCode(65+i):'A'+String.fromCharCode(39+i);
// Crews are letters, people are not mentioned at all.
function tripPlanPrompt(t,wishes,list){
 const crews=crewsIn(t),letter=new Map(crews.map((c,i)=>[c.id,crewLetter(i)])),days=tripDays(t),say=(w,a)=>crews.filter(c=>(w.votes[c.id]||'')===a).map(c=>letter.get(c.id)).join(', ');
 const line=(s,i)=>(i+1)+'. '+JSON.stringify({name:s.name,lat:Number(Number(s.lat).toFixed(4)),lon:Number(Number(s.lon).toFixed(4)),arrivalTime:s.time||undefined,visitMinutes:s.minutes||undefined,fixedTime:s.fixed||undefined});
 return `Several groups of friends (${crews.map(c=>letter.get(c.id)).join(', ')}) travel together: “${t.title}”. ${list.length?'Here is our plan. Keep every stop of it and fit our new wishes in.':'Make one plan for all of us from our wishes.'}
Today is ${dayKey()}. Do not ask me questions.

Days:
${Array.from({length:days},(_,i)=>i+1).map(n=>'Day '+n+(tripDayDate(t,n)?', '+tripDayDate(t,n):'')+(list.length?'\n'+(list.map((s,i)=>({s,i})).filter(({s})=>s.day===n).map(({s,i})=>line(s,i)).join('\n')||'(empty)'):'')).join('\n')}

${crews.flatMap(c=>(t.away||[]).filter(a=>a.crew===c.id&&a.whole).map(a=>'Group '+letter.get(c.id)+' is away on day '+a.day+' from '+a.from+' to '+a.to+'.')).join('\n')}
Wishes and what each group says about them:
${wishes.map((w,i)=>(i+1)+'. '+w.title+' — '+[['yes','yes'],['either','do not mind'],['no','do not go'],['','no answer']].map(([a,text])=>say(w,a)&&text+': '+say(w,a)).filter(Boolean).join('; ')).join('\n')}

Reply with ONE JSON code block and nothing else: no introduction, no explanation, no pictures, no maps, no tables, no links, no citations.

{"stops":[${list.length?'{"keep":1,"day":1,"arrivalTime":"10:30"},':''}{"wish":[1],"day":1,"name":"Name","address":"Full address, city, country","lat":0.0,"lon":0.0,"arrivalTime":"12:00","visitMinutes":45,"openingHours":"Opening hours for this date","notes":"What to see first, ticket. One or two short sentences"}],"left":[{"wish":2,"why":"Why it does not fit, in a few words"}]}

Rules: ${list.length?'put every stop of our plan in stops exactly once, by its number in keep, on the same day as now. You may change the order and the times inside a day, but never a time marked fixedTime. ':''}The wishes may be in any language and with spelling mistakes: read them as they were meant. Try to fit every wish: turn it into a real place, open on that date. One place may cover several wishes; a wish that holds several things, like “a theatre and a toy shop”, becomes a stop for each of them, all with the number of that wish. ${list.length?'When a stop of our plan already covers a wish, add the number of the wish to that stop, like {"keep":3,"wish":[2]}. ':''}One day is one area, so that nobody travels back and forth; places far from each other go to different days. Put wishes that only some groups go to next to something the others want or can do at the same time, close by. Put a wish in left only when it really does not fit, and say why. ${list.length?'Add nothing that we did not wish for.':'Besides the wishes you may add one lunch place for each full day, close to the way, marked "lunch":true. Add nothing else.'} Use real distances and travel times, leave time to eat and to rest, and check opening hours; if you could not check them, say so in notes and never invent details. kind is what the place is: museum, castle, church, show, food, shop, park, outside, fun or sight. Every new stop has lat and lon. List the stops day by day in the order we visit them.`}
// The same through our server: groups are letters there too, and nobody is named.
async function askTripPlan(t,wishes,list){
 if(planBusy)return;const crews=crewsIn(t).slice(0,40),letter=new Map(crews.map((c,i)=>[c.id,crewLetter(i)])),some=wishes.slice(0,30),who=(w,a)=>crews.filter(c=>(w.votes[c.id]||'')===a).map(c=>letter.get(c.id)),ask={...readTripAsk(),wishes:some.map(w=>({id:w.id,title:w.title})),keys:list.map(s=>s.id)};planBusy=true;planSaid='It takes up to half a minute.';showTrips();
 try{
  const answer=await askAI('trip',{title:String(t.title||'').slice(0,120),groups:crews.length,days:Array.from({length:tripDays(t)},(_,i)=>({n:i+1,date:tripDayDate(t,i+1)||'',start:''})),stops:list.map(s=>({name:s.name.slice(0,200),lat:Number(Number(s.lat).toFixed(4)),lon:Number(Number(s.lon).toFixed(4)),day:s.day||1,at:clock(s.time)||'',minutes:Math.min(1440,Number(s.minutes)||0),fixed:!!s.fixed})),
   away:(t.away||[]).filter(a=>a.whole&&letter.has(a.crew)).map(a=>({group:letter.get(a.crew),day:a.day,from:clock(a.from)||'',to:clock(a.to)||''})),wishes:some.map(w=>({title:w.title.replace(/\s+/g,' ').slice(0,300),yes:who(w,'yes'),either:who(w,'either'),no:who(w,'no')}))});
  planBusy=false;localStorage.setItem('lw-trip-ask',JSON.stringify({...ask,at:Date.now()}));await takeTripPlan(t,asPasted(answer));planByHand=false;
 }catch(e){planBusy=false;planSaid=e.message;showTrips()}
}
async function takeTripPlan(t,text){
 const ask=readTripAsk();if(!ask||planBusy)return;const field=document.getElementById('tripPlanText');if(field)field.value=text;planBusy=true;planSaid='Checking the places on the map…';showTrips();
 try{
  if(!ask.keys)throw Error('First copy the question and send it to ChatGPT.');
  const data=readPlan(text),list=data.stops||[],days=tripDays(t),wish=p=>[...new Set([].concat(p.wish??[]).map(n=>Number(n)-1))].filter(n=>ask.wishes[n]);
  if(list.some(p=>p.name==='Name'))throw Error('This is the question, not the answer. In ChatGPT tap Copy on the answer, then come back.');
  if(!list.some(p=>p.keep||wish(p).length))throw Error('This answer is about something else. Copy the question again and send it to ChatGPT.');
  const old=commonStops(t),fresh=list.filter(p=>!p.keep&&p.name&&(wish(p).length||p.lunch===true&&!old.length)),{ready,lost}=await placesFrom(fresh,''),done=new Set(),answer={order:[],covered:[],left:[]};await exactPlaces(ready.map(x=>x.stop),'');
  const found=new Map(ready.map(x=>[x.p,x.stop])),known=[...old,...ready.map(x=>x.stop)];
  list.forEach(p=>{
   const wishes=wish(p).filter(n=>!done.has(n));
   if(p.keep){const id=ask.keys[Number(p.keep)-1],s=old.find(x=>x.id===id);if(!s)return;answer.order.push({id,time:clock(p.arrivalTime),wishes});wishes.forEach(n=>{done.add(n);answer.covered.push({wish:n,name:s.name})});return}
   const stop=found.get(p);if(!stop||!wishes.length&&p.lunch!==true)return;
   const same=old.find(s=>sameSpot(s,stop));wishes.forEach(n=>done.add(n));if(same){const row=answer.order.find(o=>o.id===same.id);row?row.wishes.push(...wishes):answer.order.push({id:same.id,time:'',wishes});wishes.forEach(n=>answer.covered.push({wish:n,name:same.name}));return}
   const others=known.filter(s=>s!==stop),away=others.length?Math.min(...others.map(s=>metres(s,stop))):0;
   if(away>150000){wishes.forEach(n=>answer.left.push({wish:n,why:stop.name+' is '+Math.round(away/1000)+' km from everything else'}));return}
   const day=Number(p.day)>=1&&Number(p.day)<=days?Math.floor(Number(p.day)):1;
   answer.order.push({wishes,time:clock(p.arrivalTime),stop:{day,name:stop.name.slice(0,200),address:String(stop.address||'').slice(0,400),lat:stop.lat,lon:stop.lon,minutes:Math.min(1440,Math.max(0,Math.round(Number(p.visitMinutes)||0)))||null,notes:[stop.notes,stop.openingHours&&'Open: '+stop.openingHours].filter(Boolean).join(' ').slice(0,1500),fixed:false,lunch:!wishes.length}});
  });
  (Array.isArray(data.left)?data.left:[]).forEach(l=>{const why=plain(l?.why).slice(0,200);wish(l||{}).forEach(n=>{if(!done.has(n)){done.add(n);answer.left.push({wish:n,why})}})});
  ask.wishes.forEach((_,n)=>{if(!done.has(n)&&!answer.left.some(l=>l.wish===n))answer.left.push({wish:n,why:fresh.some(p=>wish(p).includes(n)&&lost.includes(plain(p.name)))?'the place was not found on the map':''})});
  planBusy=false;writeTripAsk({...ask,answer});document.getElementById('tripPlanNew')?.scrollIntoView({block:'start'});
 }catch(e){planBusy=false;planByHand=manualAI();planSaid=saidPlain(e);showTrips();const box=document.getElementById('tripPlanText');if(box&&!box.value)box.value=text}
}
// Who stays away from a stop: crews that said "no" to every wish it answers.
function stayAway(t,ids){const list=(t.wishes||[]).filter(w=>ids.includes(w.id));return list.length?crewsIn(t).filter(c=>list.every(w=>w.votes[c.id]==='no')).map(c=>c.id):[]}
function newTripPlan(t,ask){
 const old=commonStops(t),used=new Set(),out=[],ids=x=>x.map(n=>ask.wishes[n]?.id).filter(id=>(t.wishes||[]).some(w=>w.id===id));
 for(let day=1;day<=tripDays(t);day++){
  const own=old.filter(s=>s.day===day),list=[];
  ask.answer.order.forEach(o=>{
   if(o.stop){if(o.stop.day!==day)return;const wishes=ids(o.wishes);if(o.wishes.length&&!wishes.length)return;list.push({s:{...o.stop,time:o.time||'',wishes,without:stayAway(t,wishes)},isNew:true});return}
   const s=own.find(x=>x.id===o.id&&!used.has(x.id));if(s){used.add(s.id);list.push({s:{...s,time:s.fixed||!o.time?s.time:o.time,wishes:[...new Set([...s.wishes,...ids(o.wishes||[])])]}})}
  });
  own.forEach((s,i)=>{if(used.has(s.id))return;used.add(s.id);const at=i?list.findIndex(x=>x.s.id===own[i-1].id)+1:0;list.splice(at,0,{s})});out.push(...list);
 }
 return out;
}
async function putTripPlan(t,list,said){
 planBusy=true;planSaid='Saving for all crews…';showTrips();
 try{await callTrip('save_trip_plan',{p_trip:t.id,p_rev:t.plan.rev,p_stops:list.map(({id,day,name,address,lat,lon,time,minutes,notes,fixed,without,wishes})=>({...(id?{id}:{}),day,name,address,lat,lon,time:time||'',minutes:minutes||'',notes,fixed:!!fixed,without:without||[],wishes:wishes||[]}))});planBusy=false;planSaid=said;await loadTrips();return true}
 catch(e){planBusy=false;planSaid=e?.message||String(e);await loadTrips();showTrips();return false}
}
function planRow(t,s,isNew=false,onOpen=null){
 const crews=crewsIn(t),mine=tripCrew(t),away=(s.without||[]).map(id=>crews.find(c=>c.id===id)).filter(Boolean),skip=away.some(c=>c.id===mine?.id),row=tripMake(onOpen?'button':'div','plan-row'+(s.own?' own':'')+(skip?' skip':'')+(isNew?' new':'')),words=tripMake('span');
 words.append(tripMake('strong','',s.name));const who=s.own?'Only your crew sees this':away.length?(skip?'Without your crew'+(away.length>1?' and '+away.filter(c=>c.id!==mine?.id).map(c=>c.name).join(', '):''):'Not going: '+away.map(c=>c.name).join(', ')):crews.length>1?'Everyone':'';
 const wish=isNew&&(t.wishes||[]).filter(w=>s.wishes.includes(w.id)).map(w=>'“'+w.title+'”').join(', ');words.append(...[wish&&'For '+wish,s.lunch&&'Lunch',who].filter(Boolean).map(x=>tripMake('small','',x)));
 row.append(tripMake('time','',s.time||'·'),words);if(onOpen){row.type='button';row.setAttribute('aria-expanded',String(planOpen1===s.id));row.onclick=onOpen}return row;
}
function planBox(t){
 const box=tripMake('div','trip-plan'),common=commonStops(t),all=t.plan.stops,days=tripDays(t),wanted=wantedWishes(t),ask=readTripAsk(),mine=ask&&ask.trip===t.id&&t.run?ask:null,said=tripMake('div','note',planSaid);said.setAttribute('role','status');
 if(t.plan.left_out)box.append(tripMake('div','note plan-left','One or more places are only for people who have access to them, so not every crew sees them.'));
 if(mine){box.append(askBox(t,mine));return box}
 if(all.length){
  const today=dayKey(),now=Array.from({length:days},(_,i)=>i+1).find(n=>tripDayDate(t,n)===today);if(!planDay||planDay>days)planDay=now||1;
  box.append(tripMake('b','','The plan'));
  if(days>1){const tabs=tripMake('div','plan-days');for(let n=1;n<=days;n++){const b=tripMake('button','secondary','Day '+n),date=tripDayDate(t,n);b.type='button';b.setAttribute('aria-pressed',String(n===planDay));if(date)b.append(tripMake('small','',new Date(date+'T12:00:00').toLocaleDateString('en-GB',{weekday:'short',day:'numeric'})));b.onclick=()=>{planDay=n;planOpen1='';ownForm=null;awayForm=null;showTrips()};tabs.append(b)}box.append(tabs);}
  const list=tripMake('div','plan-list'),rows=planOfDay(t,planDay),gone=awayOfDay(t,planDay).sort((a,b)=>a.from<b.from?-1:1);let split=false;if(!rows.length&&!gone.length)list.append(tripMake('div','note','Nothing is planned for this day yet.'));
  rows.forEach(s=>{while(gone.length&&s.time&&gone[0].from<=s.time)list.append(awayRow(t,gone.shift()));
   if(!s.own&&crewsIn(t).length>1){const parts=(s.without||[]).some(id=>crewsIn(t).some(c=>c.id===id));if(parts!==split){split=parts;list.append(tripMake('div','plan-split'+(parts?'':' meet'),parts?'We split up':'We meet again'))}}
   list.append(planRow(t,s,false,()=>{planOpen1=planOpen1===s.id?'':s.id;showTrips()}));if(planOpen1!==s.id)return;
   const more=tripMake('div','plan-more'),way=tripMake('a','link','Show the way');externalLink(way,directionsUrl([s]));if(s.notes)more.append(tripMake('div','',s.notes));if(s.address&&s.address!==s.name)more.append(tripMake('div','note',s.address));more.append(way);
   if(s.own&&tripCrew(t)?.speak)more.append(tripButton('Take it out','link quiet',async()=>{try{await callTrip('drop_own_trip_stop',{p_stop:s.id});planSaid=''}catch(e){planSaid=e.message||String(e)}await loadTrips()}));
   if(!s.own&&t.away&&tripCrew(t)?.speak&&crewsIn(t).length>1){const out=(s.without||[]).includes(tripCrew(t).id);more.append(tripButton(out?'Our crew goes too':'Our crew does not go','link',async()=>{try{await callTrip('go_to_trip_stop',{p_stop:s.id,p_go:out});planSaid=out?'Your crew goes to “'+s.name+'”.':'The others see that your crew does not go to “'+s.name+'”.'}catch(e){planSaid=e.message||String(e)}await loadTrips()}))}
   if(!s.own&&t.run&&t.away&&((s.without||[]).length||stayAway(t,s.wishes).length))more.append(splitChoices(t,s));
   else if(!s.own&&t.run)more.append(tripButton('Take it out','link quiet',async()=>{if(confirm('Take “'+s.name+'” out of the plan for all crews?'+(s.wishes.length?' The wish stays in the list.':'')))await putTripPlan(t,common.filter(x=>x.id!==s.id),'“'+s.name+'” is out of the plan.')}));list.append(more)});
  gone.forEach(a=>list.append(awayRow(t,a)));box.append(list,...(rows.length?endsPart(t):[]));
  if(!document.body.classList.contains('simple')){box.append(tripButton('Open as my route','secondary',async()=>openTripPlan(t)));if(tripCrew(t)?.speak)box.append(ownForm?ownBox(t):awayForm?awayBox(t):tripButton('＋ Add a place just for us','link',async()=>{ownForm={text:'',list:null,said:'',time:''};showTrips();document.getElementById('ownPlace')?.focus()}),...(t.away&&!ownForm&&!awayForm?[tripButton('I have to be somewhere','link',async()=>{awayForm={whole:true,text:'',spot:null,list:null,from:'',to:'',only_me:false,shown:false,said:''};planSaid='';showTrips()})]:[]));}
 }
 if(anyAI()&&t.run&&wanted.length&&(t.status==='open'||!all.length))box.append(tripButton(common.length?wanted.length===1?'Fit 1 new wish in'+withGPT():'Fit '+wanted.length+' new wishes in'+withGPT():'Make the plan from '+(wanted.length===1?'1 wish':wanted.length===2?'both wishes':'all '+wanted.length+' wishes'),'',async()=>{planSaid='';writeTripAsk({trip:t.id,at:Date.now()})}));
 else if(!all.length&&!t.run&&(t.wishes||[]).length)box.append(tripMake('div','note','The organiser makes the plan from the wishes. It will be here for everybody.'));
 box.append(said);return box;
}
function askBox(t,ask){
 const box=tripMake('div','fit'),said=tripMake('div','note',planSaid),cancel=tripMake('button','link',ask.answer?'Change nothing':'Cancel'),wishes=wantedWishes(t),common=commonStops(t),silent=crewsIn(t).filter(c=>wishes.some(w=>!w.votes[c.id])),old=document.getElementById('tripPlanText')?.value||'';box.id='tripPlanNew';said.setAttribute('role','status');cancel.type='button';cancel.onclick=()=>writeTripAsk(null);
 if(!ask.answer){
  const go=tripMake('a','button'+(ask.copied?' secondary':''),'1. Copy and open ChatGPT'),paste=tripMake('button',ask.copied?'':'secondary','2. Paste the answer');externalLink(go,'https://chatgpt.com/');paste.type='button';
  go.onclick=e=>{const text=tripPlanPrompt(t,wishes,common),next={...ask,wishes:wishes.map(w=>({id:w.id,title:w.title})),keys:common.map(s=>s.id),copied:true};localStorage.setItem('lw-trip-ask',JSON.stringify(next));
   if(copyNow(text)){planSaid='The question is copied. Paste it in ChatGPT and send it.';setTimeout(showTrips,300);return}
   e.preventDefault();navigator.clipboard?.writeText(text).then(()=>{planSaid='The question is copied. Open ChatGPT and paste it.';showTrips()}).catch(()=>{planSaid='Could not copy the question. Tap the button again.';showTrips()})};
  paste.disabled=planBusy;paste.onclick=async()=>{let text='';try{text=await navigator.clipboard.readText()}catch(e){planByHand=true;planSaid='Paste the answer into the field.';showTrips();return}
   if(!text.trim()){planSaid='Nothing is copied yet. In ChatGPT tap Copy on the answer, then come back.';showTrips();return}await takeTripPlan(t,text)};
  const ours=tripMake('button','',planBusy?'Making the plan…':common.length?'Fit them in':'Make the plan');ours.type='button';ours.id='tripPlanAsk';ours.disabled=planBusy;ours.onclick=()=>void askTripPlan(t,wishes,common);
  box.append(tripMake('b','',common.length?'New wishes into the plan':'One plan for all crews'),tripMake('div','note',(common.length?'The '+common.length+(common.length===1?' stop':' stops')+' of the plan stay. ':'')+'You see it before the others do.'+(silent.length?' Not everybody has answered yet: '+silent.map(c=>c.name).join(', ')+'.':'')),...(manualAI()?[go,paste]:[ours]));
  if(manualAI()&&planByHand){const field=tripMake('textarea'),use=tripMake('button','','Use this answer');field.id='tripPlanText';field.rows=4;field.value=old;field.setAttribute('aria-label','Answer from ChatGPT');field.placeholder='Paste the answer here';use.type='button';use.disabled=planBusy;use.onclick=()=>void takeTripPlan(t,field.value);box.append(field,use);}
  box.append(said,...(manualAI()?[chatHelp()]:[]),cancel);return box;
 }
 const list=newTripPlan(t,ask),fresh=list.filter(x=>x.isNew),title=n=>ask.wishes[n]?.title||'';
 box.append(tripMake('b','',fresh.length===1?'1 new place':fresh.length?fresh.length+' new places':'No new places'));if(common.length)box.append(tripMake('div','note','All '+common.length+' stops of the plan stay.'));
 for(let day=1;day<=tripDays(t);day++){const rows=list.filter(x=>x.s.day===day);if(!rows.length)continue;if(tripDays(t)>1)box.append(tripMake('b','','Day '+day));const days=tripMake('div','plan-list');rows.forEach(x=>days.append(planRow(t,x.s,x.isNew)));box.append(days)}
 const lines=[...ask.answer.covered.map(c=>'“'+title(c.wish)+'” is already there: '+c.name),...ask.answer.left.map(l=>'“'+title(l.wish)+'” did not fit'+(l.why?': '+l.why:''))];if(lines.length){const ul=tripMake('ul');lines.forEach(x=>{const li=tripMake('li','',x);li.style.display='list-item';ul.append(li)});box.append(ul)}
 if(fresh.length||ask.answer.covered.length){const put=tripMake('button','','Show it to all crews');put.type='button';put.id='tripPlanPut';put.disabled=planBusy;put.onclick=async()=>{if(planBusy)return;if(await putTripPlan(t,newTripPlan(t,ask).map(x=>x.s),'All crews see the plan now.')){const words=planSaid;planDay=0;writeTripAsk(null);planSaid=words;showTrips()}};box.append(put);}
 box.append(said,cancel);return box;
}
function ownBox(t){
 const box=tripMake('div','fit'),form=tripMake('form','how-field'),label=tripMake('label'),input=tripMake('input'),find=tripMake('button','secondary','Find'),time=tripMake('input'),timeRow=tripMake('label','own-time'),list=tripMake('div','idea-options'),said=tripMake('div','note',ownForm.said),cancel=tripMake('button','link','Cancel');cancel.type='button';
 label.htmlFor=input.id='ownPlace';label.innerHTML='<b>A place just for your crew</b>';input.maxLength=160;input.value=ownForm.text;input.placeholder='Name or address';input.oninput=()=>{ownForm.text=input.value};time.type='time';time.value=ownForm.time;time.onchange=()=>{ownForm.time=time.value};timeRow.append(tripMake('span','',(tripDays(t)>1?'Day '+planDay+', time':'Time')+' (optional)'),time);said.setAttribute('role','status');cancel.onclick=()=>{ownForm=null;showTrips()};form.append(input,find);
 form.onsubmit=async e=>{e.preventDefault();const text=input.value.trim(),mine=ownForm;if(!text)return;mine.said='Looking near your plan…';mine.list=null;showTrips();const near=(planOfDay(t,planDay).length?planOfDay(t,planDay):t.plan.stops).map(s=>({latitude:s.lat,longitude:s.lon})),{list:found,trouble}=await searchIdea(text,near,'');if(ownForm!==mine)return;mine.list=found;mine.said=found.length?'':(trouble?trouble.replace(/\.?$/,'.')+' ':'')+'Nothing found. Write the name of the place, or its address.';showTrips()};
 (ownForm.list||[]).forEach(p=>{const words=tripMake('span','',p.name);words.append(tripMake('small','',p.address));const b=tripButton('','how-option',async()=>{try{await callTrip('add_own_trip_stop',{p_trip:t.id,p_stop:{name:p.name,address:p.address,lat:p.lat,lon:p.lon,day:planDay,time:ownForm.time||''}});ownForm=null;planSaid='“'+p.name+'” is added. Only your crew sees it.'}catch(e){ownForm.said=e.message||String(e)}await loadTrips()});b.append(words);list.append(b)});
 box.append(label,form,timeRow,list,said,cancel);return box;
}
function dayWithAway(t,n){
 const list=planOfDay(t,n);awayFrom(t).filter(a=>a.day===n&&a.lat!=null).forEach(a=>{const at=list.findIndex(x=>x.time&&x.time>=a.from),s={id:'away-'+a.id,own:true,day:n,name:a.place||'Somewhere else',address:'',lat:a.lat,lon:a.lon,time:a.from,minutes:minuteOf(a.to)-minuteOf(a.from),notes:'',fixed:true,without:[],wishes:[]};at<0?list.push(s):list.splice(at,0,s)});return list;
}
// ---- The plan as a route on this phone: map, walk, times. The organiser can save it back for everybody. ----
// The car, the station or the hotel that a crew put into its own walk, and where it finishes, are no part of the common plan.
const ownBase=s=>!s.tripStop&&!s.tripOwn&&!!baseKind(s);
const OWN_DAYS=['endAt','startAt','how','finish','train'];
function keepTripOwn(){
 const meta=savedMeta(),id=meta.trip?.id;if(!id)return;const own={days:dayPlan.length,sleep:meta.sleep,noBase:meta.noBase,noWay:meta.noWay,...Object.fromEntries(OWN_DAYS.map(k=>[k,meta[k]])),bases:stops.flatMap((s,i)=>ownBase(s)?[{stop:s,first:!stops.slice(0,i).some(x=>(x.day||0)===(s.day||0)&&!ownBase(x))}]:[])};
 const all=savedTripOwn();if(JSON.stringify(all[id])===JSON.stringify(own))return;delete all[id];localStorage.setItem('lw-trip-own',JSON.stringify(Object.fromEntries([...Object.entries(all),[id,own]].slice(-8))));
}
function savedTripOwn(){try{return JSON.parse(localStorage.getItem('lw-trip-own')||'{}')||{}}catch(e){return {}}}
// A trip of one day has no days on the phone (0); with a second day the first one becomes 1.
function putTripOwn(own,list){
 if(!own)return {list,meta:{}};const days=dayPlan.length,dayOf=n=>!days?(n<=1?0:-1):Number(n)||1,fits=n=>dayOf(n)>=0&&dayOf(n)<=days,meta={};
 OWN_DAYS.forEach(k=>{const kept=Object.entries(own[k]||{}).filter(([n])=>fits(Number(n))).map(([n,v])=>[dayOf(Number(n)),v]);if(kept.length)meta[k]=Object.fromEntries(kept)});
 if(own.noWay)meta.noWay=true;if(own.sleep)meta.sleep=own.sleep;if(own.noBase?.length)meta.noBase=[...new Set(own.noBase.filter(fits).map(dayOf))];
 (own.bases||[]).filter(b=>fits(b.stop.day||0)&&list.some(s=>(s.day||1)===(dayOf(b.stop.day||0)||1))).forEach(({stop,first})=>{const n=dayOf(stop.day||0)||1,s={...stop,day:n},at=first?list.findIndex(x=>x.day===n):list.findLastIndex(x=>x.day===n)+1;list.splice(at,0,s)});
 return {list,meta};
}
const tripRouteSign=()=>JSON.stringify(stops.filter(s=>!ownBase(s)).map(s=>[s.name,s.day||1,clock(s.arrivalTime),s.visitMinutes||'',s.notes||'',!!s.fixed]));
// The common plan says when we meet at the first stop; from the own car or hotel we leave as much earlier as the way takes.
function leaveInTime(){
 const view=dayView;(hasDays()?dayPlan.map(d=>d.n):[0]).forEach(n=>{dayView=n;const list=activeStopsNow(),base=pointOf('startAt',n)||(ownBase(list[0]||{})?list[0]:null),first=list.find(s=>!baseKind(s)),at=clockMs(first?.arrivalTime);if(!base||!Number.isFinite(at))return;
  const start=timeText(Math.floor((at-wayTime(base,first)*MIN)/(5*MIN))*5*MIN);if(base.arrivalTime)base.arrivalTime=start;if(n){dayPlan=dayPlan.map(d=>d.n===n?{...d,startTime:start}:d);localStorage.setItem('lw-days',JSON.stringify(dayPlan))}else setMeta({startTime:start})});dayView=view;
}
async function openTripPlan(t){
 keepTripOwn();const own=savedTripOwn()[t.id],link=savedMeta().trip,same=link?.id===t.id,mine=tripCrew(t)?.id;if(!(same&&link.sign===tripRouteSign())&&!await lwMayReplace())return;
 const done=new Map(same?stops.filter(s=>s.tripStop&&(s.visited||s.skip)).map(s=>[s.tripStop,s]):[]),days=tripDays(t),list=[];
 for(let n=1;n<=days;n++)dayWithAway(t,n).forEach(s=>{if((s.without||[]).includes(mine)||whileAway(t,s))return;const was=done.get(s.id);list.push({name:s.name,address:s.address||s.name,lat:s.lat,lon:s.lon,arrivalTime:s.time||'',visitMinutes:s.minutes||'',openingHours:'',hoursSource:'',notes:s.notes||'',fixed:!!s.fixed,slack:10,day:n,tripStop:s.id,...(s.own?{tripOwn:true}:{}),...(was?{visited:was.visited,skip:was.skip,markedAt:was.markedAt,actualArrivalAt:was.actualArrivalAt,actualDepartureAt:was.actualDepartureAt}:{})})});
 localStorage.removeItem('lw-extras');localStorage.setItem('lw-previous-stops',JSON.stringify(stops));window.lwDetachCloudRoute();setDays([]);stops=list;
 const first=n=>list.find(s=>s.day===n)?.arrivalTime||'10:00';if(days>1)setDays(Array.from({length:days},(_,i)=>({n:i+1,date:tripDayDate(t,i+1),startTime:first(i+1)})));
 const mineToo=putTripOwn(own,list);stops=mineToo.list;
 localStorage.setItem('lw-route-meta',JSON.stringify({...mineToo.meta,title:t.title,city:'',date:tripDayDate(t,1),startTime:first(1),trip:{id:t.id,rev:t.plan.rev,had:list.filter(s=>!s.tripOwn&&s.tripStop).map(s=>s.tripStop)}}));leaveInTime();el('cloudRouteTitle').value=t.title;save();setMeta({trip:{...savedMeta().trip,sign:tripRouteSign()}});window.lwShowScreen('route');showTripBar();void lwSyncGuides();
}
function showTripBar(){
 keepTripOwn();
 const bar=el('tripBar'),link=savedMeta().trip,t=link&&trips.find(x=>x.id===link.id);newer=t?.plan&&t.plan.rev>link.rev;bar.innerHTML='';const changed=!!link&&link.sign!==tripRouteSign();bar.hidden=!t?.plan||!newer&&(!changed||onWalkScreen());if(bar.hidden)return; // only news and unsaved changes
 const words=tripMake('div','',newer?'The plan of “'+t.title+'” has changed.':changed?t.run?'Your changes are only on this phone.':'Your changes are only on this phone. The plan of the trip stays as it is.':'');bar.append(words);
 if(newer)bar.append(tripButton('Open the new plan',changed?'secondary':'',async()=>openTripPlan(t)));else if(changed&&t.run)bar.append(tripButton('Save for all crews','',async()=>saveTripRoute(t)));if(planSaid&&changed&&t.run)bar.append(tripMake('div','note',planSaid));
}
window.lwTripBar=showTripBar;
// ---- Meet here: one spot, an arrow, a distance and a few words. The position of the others is never sent anywhere. ----
let meets=null,meetForm=null,meetSaid='',meetBusy=false,meetWatch=null,meetHere=null,meetHeading=null,meetSeen='',meetRead=0;
const tripsNow=()=>trips.filter(t=>t.mine==='in'&&t.status==='open'&&crewsIn(t).length>1&&(!t.from||dayKey()>=t.from)&&(!(t.to||t.from)||dayKey()<=(t.to||t.from)));
window.lwCanMeet=()=>!!user&&!offline&&meets!==null&&!meets.length&&!meetForm&&(!!familyId||tripsNow().length>0);
async function loadMeets(){
 if(!user||offline)return;meetRead=Date.now();const {data,error}=await db.rpc('my_meets');if(error){if(error.code&&meets!==null){meets=null;showMeet()}return} // the functions may not be there yet
 const first=meets===null;meets=data||[];const now=meets[0];if(now&&!now.mine&&now.id!==meetSeen){meetSeen=now.id;meetSaid='';meetForm=null;stopMeetWatch();navigator.vibrate?.([200,100,200]);if(!first)window.scrollTo(0,0)}
 if(!now){stopMeetWatch();if(pushOn)navigator.serviceWorker?.getRegistration().then(x=>x?.getNotifications({tag:'meet'})).then(list=>list?.forEach(n=>n.close())).catch(()=>{})}
 showMeet();if(first)void startPush();
}
window.lwLoadMeets=loadMeets;
function stopMeetWatch(){if(meetWatch!==null){navigator.geolocation.clearWatch(meetWatch);meetWatch=null}window.removeEventListener('deviceorientation',readCompass);window.removeEventListener('deviceorientationabsolute',readCompass);meetHere=null;meetHeading=null}
function readCompass(e){const turn=screen.orientation?.angle||0,h=Number.isFinite(e.webkitCompassHeading)?e.webkitCompassHeading:e.absolute&&Number.isFinite(e.alpha)?360-e.alpha:null;if(h===null)return;meetHeading=(h+turn+360)%360;turnArrow()}
const bearing=(a,b)=>{const k=Math.PI/180,y=Math.sin((b.lon-a.lon)*k)*Math.cos(b.lat*k),x=Math.cos(a.lat*k)*Math.sin(b.lat*k)-Math.sin(a.lat*k)*Math.cos(b.lat*k)*Math.cos((b.lon-a.lon)*k);return (Math.atan2(y,x)/k+360)%360};
const SIDES=['north','north-east','east','south-east','south','south-west','west','north-west'];
function turnArrow(){
 const now=meets?.[0],arrow=document.getElementById('meetArrow'),far=document.getElementById('meetFar'),tip=document.getElementById('meetTip');if(!arrow||!now||now.lat==null)return;
 if(!meetHere){arrow.hidden=true;far.textContent='Looking for you…';tip.textContent='';return}
 const m=metres(meetHere,now),side=bearing(meetHere,now),blur=Math.max(meetHere.accuracy||0,now.accuracy||0),close=m<=Math.max(15,Math.min(blur,40));
 arrow.hidden=close||meetHeading===null;arrow.style.transform='rotate('+Math.round(side-(meetHeading||0))+'deg)';
 far.textContent=close?'You are very close':m<1000?'About '+(m<100?Math.max(10,Math.round(m/10)*10):Math.round(m/50)*50)+' m':'About '+(m/1000).toFixed(1)+' km';
 tip.textContent=close?'Look around'+(now.hint?': '+now.hint:'')+'.':meetHeading===null?'It is to the '+SIDES[Math.round(side/45)%8]+' of you.':'Turn until the arrow points up.'+(blur>40?' It can be wrong by '+Math.round(blur/10)*10+' m here.':'');
}
async function findMeet(){
 meetSaid='';if(!navigator.geolocation){meetSaid='This phone does not say where it is. Use the map or the words.';showMeet();return}
 stopMeetWatch();
 // The phone may ask about the compass, on iPhone only right after a tap. Without it the side is told in words.
 const compass=()=>{window.addEventListener('ondeviceorientationabsolute' in window?'deviceorientationabsolute':'deviceorientation',readCompass)};
 try{if(typeof DeviceOrientationEvent!=='undefined'&&DeviceOrientationEvent.requestPermission){DeviceOrientationEvent.requestPermission(true).then(x=>{if(x==='granted')compass()}).catch(()=>{})}else compass()}catch(e){}
 meetWatch=navigator.geolocation.watchPosition(p=>{meetHere={lat:p.coords.latitude,lon:p.coords.longitude,accuracy:p.coords.accuracy};turnArrow()},()=>{if(meetHere)return;stopMeetWatch();meetSaid='Could not get your location. Allow it in the settings of the phone, or open the map.';showMeet()},{enableHighAccuracy:true,timeout:20000,maximumAge:3000});showMeet();
}
// ---- A message on the phone when somebody calls, also with the app closed. Each person turns it on for the own phone. ----
let pushKey=null,pushOn=false,pushSaid='',pushTold=null,pushBusy=false;
const canPush=()=>'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
// On an iPhone messages come only to an app opened from the Home Screen.
const needsHome=()=>!canPush()&&/iPhone|iPad/.test(navigator.userAgent)&&!navigator.standalone;
async function askPush(body){
 const {data}=await db.auth.getSession();if(!data.session)throw Error('Sign in first.');
 const answer=await fetch(SUPABASE_URL+'/functions/v1/meet-push',{method:'POST',headers:{'Content-Type':'application/json','apikey':SUPABASE_ANON_KEY,'Authorization':'Bearer '+data.session.access_token},body:JSON.stringify(body)}),result=await answer.json().catch(()=>({}));
 if(!answer.ok)throw Error(result.error||'The server did not answer.');return result;
}
const keyBytes=k=>Uint8Array.from(atob(k.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
async function keepDevice(){
 const reg=await navigator.serviceWorker.ready,want=keyBytes(pushKey);let sub=await reg.pushManager.getSubscription();
 const has=sub?.options?.applicationServerKey;if(sub&&has&&new Uint8Array(has).join()!==want.join()){await sub.unsubscribe();sub=null}
 sub=sub||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:want});const {endpoint,keys}=sub.toJSON();
 await callTrip('save_push_device',{p_endpoint:endpoint,p_p256dh:keys.p256dh,p_auth:keys.auth});localStorage.setItem('lw-push','on');pushOn=true;
}
async function startPush(){
 if(!user||offline||meets===null||pushKey)return;try{pushKey=(await askPush({ask:'key'})).key||null}catch(e){return} // the function may not be there yet
 if(pushKey&&canPush()&&Notification.permission==='granted'&&localStorage.getItem('lw-push')==='on')try{await keepDevice()}catch(e){}
 showPush();refreshTimes();
}
async function turnOnPush(){
 if(pushBusy)return;pushBusy=true;pushSaid='';
 try{
  const answer=await Notification.requestPermission(); // has to be the first thing after the tap
  if(answer!=='granted')pushSaid=answer==='denied'?'Messages are blocked for this app. Allow them in the settings of the phone.':'';
  else{pushSaid='One moment…';showPush();await keepDevice();pushSaid='Messages are on for this phone.'}
 }catch(e){pushSaid='Could not turn it on: '+(e?.message||e)+'.'}
 pushBusy=false;showPush();
}
async function dropDevice(){
 localStorage.removeItem('lw-remind');void db.rpc('drop_leave_reminder',{}).then(()=>{},()=>{});pushOn=false;localStorage.removeItem('lw-push');if(!canPush())return;
 try{const sub=await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();if(sub){await db.rpc('drop_push_device',{p_endpoint:sub.endpoint});await sub.unsubscribe()}}catch(e){}
}
// The reminder before the walk goes to the same phones. The time and the words are kept only until it is sent.
window.lwRemind={
 state:()=>!user||offline||!pushKey?'':!canPush()?needsHome()?'home':'':Notification.permission==='denied'?'blocked':'ready',
 async set(x){
  if(Notification.permission!=='granted'){const answer=await Notification.requestPermission();if(answer!=='granted')throw Error(answer==='denied'?'Messages are blocked for this app. Allow them in the settings of the phone.':'The phone did not allow messages.')}
  if(!pushOn){await keepDevice();showPush()}
  await callTrip('save_leave_reminder',{p_at:new Date(x.at).toISOString(),p_title:x.title,p_body:x.body});
 },
 async clear(){await callTrip('drop_leave_reminder',{})}
};
function showPush(){
 const card=el('pushCard'),button=el('pushButton'),ready=!!user&&!offline&&!!pushKey,calling=!!meetForm||!!meets?.[0]?.mine,blocked=canPush()&&Notification.permission==='denied',on=pushOn&&!blocked;
 button.style.display=ready&&(canPush()||needsHome())?'block':'none';button.textContent=on?'Turn off messages about meeting':'Messages about meeting';
 button.onclick=async()=>{lwToggleAccountMenu(false);if(on){await dropDevice();pushSaid='Messages are off for this phone.'}else{localStorage.removeItem('lw-push');pushSaid=blocked?'Messages are blocked for this app. Allow them in the settings of the phone.':''}pushAsked=true;showPush();window.scrollTo(0,0)};
 const place=calling||document.body.classList.contains('simple')||onWalkScreen()||tripsNow().length>0,later=localStorage.getItem('lw-push')==='later';
 card.innerHTML='';card.hidden=!(ready&&(pushSaid||pushAsked&&!on||!on&&!blocked&&!later&&(canPush()?place:needsHome()&&calling)));if(card.hidden)return;
 const make=tripMake,link=(text,run)=>{const b=make('button','link',text);b.type='button';b.onclick=run;return b},close=()=>{pushSaid='';pushAsked=false;if(!pushOn)localStorage.setItem('lw-push','later');showPush()};
 if(pushSaid&&(on||blocked||!pushAsked&&later)||pushSaid&&!canPush()||pushSaid.startsWith('Messages are off')){card.append(make('div','',pushSaid),link('OK',close));return}
 card.append(make('strong','','Hear it when someone calls “Meet here”'));
 if(canPush()){const go=make('button','','Turn on messages');go.type='button';go.disabled=pushBusy;go.onclick=()=>void turnOnPush();card.append(make('div','','A message comes even when the app is closed.'),go)}
 else card.append(make('div','','On an iPhone it works from the Home Screen: tap Share, then “Add to Home Screen”. Open the app from there and turn it on.'));
 if(pushSaid)card.append(make('div','note',pushSaid));card.append(link('Not now',close));
}
let pushAsked=false;
if('serviceWorker' in navigator)navigator.serviceWorker.addEventListener('message',e=>{if(e.data==='meet')void loadMeets()});
async function sayMeet(name,args){if(meetBusy)return;meetBusy=true;showMeet();try{await callTrip(name,args);meetSaid='';if(args.p_state==='lost')void askPush({meet:args.p_meet,kind:'lost'}).catch(()=>{})}catch(e){meetSaid=e.message||String(e)}meetBusy=false;await loadMeets();showMeet()}
window.lwMeetForm=()=>{const list=tripsNow();meetForm={hint:'',trip:familyId?'':list[0]?.id||''};meetSaid='';showMeet();window.scrollTo(0,0)};
async function callMeet(){
 const f=meetForm;if(!f||meetBusy)return;f.hint=el('meetHint').value.trim();meetBusy=true;meetSaid='Finding your spot…';showMeet();
 const spot=await new Promise(done=>{if(!navigator.geolocation)return done(null);navigator.geolocation.getCurrentPosition(p=>done(p.coords),()=>done(null),{enableHighAccuracy:true,timeout:12000,maximumAge:5000})});
 if(!spot&&!f.hint){meetBusy=false;meetSaid='Your phone does not say where you are. Write in a few words what is next to you.';showMeet();el('meetHint')?.focus();return}
 try{const id=await callTrip('call_meet',{p_trip:f.trip||null,p_lat:spot?.latitude??null,p_lon:spot?.longitude??null,p_accuracy:spot?Math.round(spot.accuracy):null,p_hint:f.hint});meetForm=null;meetSaid='';if(pushKey)void askPush({meet:id,kind:'call'}).then(x=>{pushTold={id,n:x.sent||0};showMeet()}).catch(()=>{})}catch(e){meetSaid=e.message||String(e)}
 meetBusy=false;await loadMeets();showMeet();
}
// The button “Meet here” is on the walk card, so the card is drawn again when it comes or goes.
let meetCould=false;
function showMeet(){
 drawMeet();showPush();const can=lwCanMeet();if(can===meetCould)return;meetCould=can;if(document.body.classList.contains('simple'))showKid();else{showProgress();refreshTimes()}
}
function drawMeet(){
 const bar=el('meetBar'),now=meets?.[0],make=tripMake,button=(text,cls,run)=>{const b=make('button',cls,text);b.type='button';b.disabled=meetBusy;b.onclick=run;return b},typed=document.getElementById('meetHint')?.value;
 if(!meetForm&&!now){bar.hidden=true;bar.innerHTML='';return}
 if(typed!==undefined&&meetForm)meetForm.hint=typed;const typing=document.activeElement?.id==='meetHint';bar.innerHTML='';bar.hidden=false;const said=make('div','note',meetSaid);said.setAttribute('role','status');
 if(meetForm){
  const f=meetForm,list=tripsNow(),label=make('label','','What is next to you?'),input=make('input');label.htmlFor=input.id='meetHint';input.maxLength=80;input.value=f.hint;input.placeholder='e.g. the big whale, left side';input.oninput=()=>{f.hint=input.value};
  bar.append(make('strong','','Meet here'),make('div','','Everyone sees the way to the spot where you stand now.'));
  if(list.length&&(familyId||list.length>1)){const who=make('div','away-who');[...(familyId?[['','My family']]:[]),...list.map(t=>[t.id,list.length>1?t.title:'All crews'])].forEach(([id,text])=>{const b=button(text,'secondary',()=>{f.trip=id;showMeet()});b.setAttribute('aria-pressed',String(f.trip===id));who.append(b)});bar.append(who);}
  bar.append(label,input,button(meetBusy?'One moment…':'Call everyone here','',()=>void callMeet()),said,button('Cancel','link',()=>{meetForm=null;meetSaid='';showMeet()}));if(typing)input.focus({preventScroll:true});return;
 }
 const ago=Math.floor(now.ago/60),when=ago<1?'just now':ago+' min ago',people=make('ul','meet-people'),person=(mark,name,text)=>{const li=make('li'),m=make('span','num',mark);m.setAttribute('aria-hidden','true');li.append(m,make('span','',name),make('span','note',text));people.append(li)};
 now.answers.forEach(a=>person(a.state==='here'?'✓':'?',a.name,a.state==='here'?'is here':'cannot find it'));
 if(now.mine){
  (now.silent||[]).forEach(n=>person('·',n,'no answer yet'));bar.append(make('strong','','You called everyone here'));if(now.hint)bar.append(make('div','meet-hint',now.hint));
  bar.append(make('div','','Stay at this spot until all have come.'));if(people.firstChild)bar.append(people);bar.append(make('div','note',(pushTold?.id===now.id&&pushTold.n?'A message went to '+pushTold.n+(pushTold.n===1?' phone':' phones')+'. The others see it when the app is open.':'They see it when the app is open.')+' If somebody does not answer, call them.'),said,button('Everyone is here','',()=>void sayMeet('end_meet',{p_meet:now.id})));return;
 }
 bar.append(make('strong','',(now.by||'Someone')+': meet here'));if(now.hint)bar.append(make('div','meet-hint',now.hint));
 if(now.answer==='here'){stopMeetWatch();bar.append(make('div','','You are there. Stay at this spot.'))}
 else{
  if(now.lat!=null){
   if(meetWatch!==null){const arrow=make('div'),far=make('div'),tip=make('div');arrow.id='meetArrow';arrow.innerHTML='<svg viewBox="0 0 100 100" width="104" height="104"><path d="M50 6 90 52H66V94H34V52H10Z" fill="currentColor"/></svg>';arrow.setAttribute('aria-hidden','true');far.id='meetFar';tip.id='meetTip';far.setAttribute('role','status');bar.append(arrow,far,tip)}
   else bar.append(button('Show me the way','',()=>void findMeet()));
  }
  bar.append(button('I’m here',meetWatch!==null||now.lat==null?'':'secondary',()=>void sayMeet('answer_meet',{p_meet:now.id,p_state:'here'})));
  const row=make('div','meet-links');row.append(now.answer==='lost'?make('span','note',(now.by||'They')+' can see that you cannot find it.'):button('I can’t find it','link',()=>void sayMeet('answer_meet',{p_meet:now.id,p_state:'lost'})));if(now.lat!=null){const map=externalLink(make('a','link','Open the map'),directionsUrl([{lat:now.lat,lon:now.lon,name:'Meeting point'}]));row.append(map)}bar.append(row);
 }
 bar.append(make('div','note','Called '+when+'.'),said);if(now.can_end)bar.append(button('End it for everyone','link',()=>{if(confirm('End the meeting for everyone?'))void sayMeet('end_meet',{p_meet:now.id})}));turnArrow();
}
setInterval(()=>{if(document.visibilityState!=='visible'||!user||offline||meetBusy)return;const active=!!meets?.length,out=active||document.body.classList.contains('simple')||onWalkScreen()||tripsNow().length>0;if(Date.now()-meetRead>=(active?10000:out?30000:180000))void loadMeets()},5000);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')void loadMeets();else if(meetWatch!==null){stopMeetWatch();showMeet()}});
async function saveTripRoute(t){
 const link=savedMeta().trip,old=new Map(commonStops(t).map(s=>[s.id,s])),mine=stops.filter(s=>!s.tripOwn&&!ownBase(s));if(mine.some(s=>!Number.isFinite(Number(s.lat))||!Number.isFinite(Number(s.lon)))){planSaid='One of the stops has no place on the map.';showTripBar();return}
 const list=mine.map(s=>{const was=old.get(s.tripStop);return {...(was?{id:was.id,without:was.without,wishes:was.wishes}:{without:[],wishes:[]}),day:s.day||1,name:s.name,address:s.address||'',lat:Number(s.lat),lon:Number(s.lon),time:clock(s.arrivalTime)||'',minutes:Number(s.visitMinutes)||null,notes:s.notes||'',fixed:!!s.fixed}});
 // Stops this crew does not go to were not in the route, so they are put back at their time.
 commonStops(t).filter(s=>!link.had.includes(s.id)).forEach(s=>{const at=list.findIndex(x=>x.day>s.day||x.day===s.day&&s.time&&x.time&&x.time>s.time);at<0?list.push(s):list.splice(at,0,s)});
 if(!await putTripPlan({...t,plan:{...t.plan,rev:link.rev}},list,'')){showTripBar();return}
 const now=trips.find(x=>x.id===t.id),left=[...commonStops(now)];stops.forEach(s=>{if(s.tripOwn||ownBase(s))return;const i=left.findIndex(x=>x.name===String(s.name).trim().slice(0,200)&&x.day===(s.day||1));s.tripStop=i<0?undefined:left.splice(i,1)[0].id});
 setMeta({trip:{id:t.id,rev:now.plan.rev,had:stops.filter(s=>!s.tripOwn&&s.tripStop).map(s=>s.tripStop)}});save();setMeta({trip:{...savedMeta().trip,sign:tripRouteSign()}});showTripBar();routeActionMessage('All crews see the new plan now.');void lwSyncGuides();
}
// Children write their wishes in the simple view, for the next trip.
function kidTrip(){return document.body.classList.contains('simple')?trips.filter(t=>t.wishes&&(!(t.to||t.from)||(t.to||t.from)>=dayKey())).sort((a,b)=>(a.from||'9')<(b.from||'9')?-1:1)[0]||null:null}
async function sendKidWish(){
 const t=kidTrip(),title=el('suggestionTitle').value.trim();if(!title){el('ideaStatus').textContent='Write your wish first.';return}
 el('ideaSend').disabled=true;try{await addWish(t,title);el('suggestionTitle').value='';el('ideaStatus').textContent='Sent. A grown-up in your crew answers first.'}catch(e){el('ideaStatus').textContent=e.message||String(e)}
 el('ideaSend').disabled=false;await lwLoadSuggestions();
}
function showKidWishes(){
 const t=kidTrip(),box=el('suggestionList');box.innerHTML='';if(!t)return;if(!t.wishes.length)box.append(tripMake('div','note','No wishes yet.'));wishList(t).forEach(w=>box.append(wishCard(t,w)));
}
async function sendTripLink(t,crew,said){
 const url=location.origin+location.pathname+'#trip='+crew.token,text=crew.name+' invites you to “'+t.title+'”';
 if(navigator.share){try{await navigator.share({title:t.title,text,url})}catch(e){if(e?.name!=='AbortError')said.textContent=url}return}
 if(copyNow(url)){said.textContent='Link copied. Send it to one crew or to all of them.';return}
 try{await navigator.clipboard.writeText(url);said.textContent='Link copied. Send it to one crew or to all of them.'}catch(e){said.textContent=url}
}
// "Just me" or "My family", with a name the others will see.
function whoComes(role,change,alone=false){
 const box=tripMake('div','who-comes'),family=!!familyId&&!alone,member=role==='member',label=tripMake('label','','The others will see'),name=tripMake('input');let kind=family?'family':'me';
 name.id='crewName';name.maxLength=60;name.value=crewName(family);label.htmlFor='crewName';label.innerHTML='<b>The others will see</b>';
 if(family&&!member){const row=tripMake('div','row finish-mode'),mine=tripMake('button','','My family'),me=tripMake('button','','Just me');row.setAttribute('role','group');row.setAttribute('aria-label','Who comes with you?');[mine,me].forEach(b=>b.type='button');
  const paint=()=>{mine.setAttribute('aria-pressed',String(kind==='family'));me.setAttribute('aria-pressed',String(kind==='me'))},pick=k=>()=>{const own=name.value.trim()!==crewName(kind==='family');kind=k;if(!own)name.value=crewName(k==='family');paint();change?.(k)};mine.onclick=pick('family');me.onclick=pick('me');paint();row.append(mine,me);box.append(tripMake('b','','Who comes with you?'),row);}
 box.append(label,name);return {box,get:()=>({kind,name:name.value.trim()}),hide:on=>{label.hidden=name.hidden=on}};
}
function newTripForm(){
 const form=tripMake('div','trip-form'),title=tripMake('input'),label=tripMake('label'),days=tripMake('div','row'),from=tripMake('input'),to=tripMake('input'),said=tripMake('div','note'),who=whoComes(familyRole);
 label.innerHTML='<b>Name of the trip</b>';title.id='tripTitle';label.htmlFor='tripTitle';title.maxLength=80;title.placeholder='e.g. Cornwall in May';said.setAttribute('role','status');
 [[from,'First day'],[to,'Last day']].forEach(([input,text],i)=>{const cell=tripMake('div'),name=tripMake('label','',text);input.type='date';input.id=i?'tripTo':'tripFrom';name.htmlFor=input.id;cell.append(name,input);days.append(cell)});
 form.append(label,title,days,who.box,tripButton('Create the trip','',async()=>{
  const w=who.get();if(!title.value.trim()){said.textContent='Give the trip a name.';title.focus();return}if(!w.name){said.textContent='Write the name the others will see.';return}
  if(from.value&&to.value&&to.value<from.value){said.textContent='The last day is before the first day.';return}
  try{openTrip=await callTrip('create_trip',{p_title:title.value.trim(),p_from:from.value||null,p_to:to.value||null,p_with_family:w.kind==='family',p_crew:w.name});tripForm=false;tripSaid=familyRole==='member'?'':'The trip is ready. Invite the first crew.';await loadTrips()}catch(e){said.textContent='Could not create it: '+(e.message||e)}
 }),tripButton('Cancel','link quiet',async()=>{tripForm=false;showTrips()}),said);return form;
}
window.lwNewTrip=()=>{tripForm=true;showTrips();document.getElementById('tripTitle')?.focus({preventScroll:true})};
// ---- Opening an invitation ----
function tripToken(){return location.hash.match(/^#trip=([0-9a-f]{32})$/)?.[1]||''}
async function openTripInvite(){
 const token=tripToken(),root=el('sharedWalk');document.body.classList.toggle('shared',!!token);if(!token)return;
 sharedHead();el('sharedMap').hidden=true;el('sharedPlaces').innerHTML='';root.textContent='Opening the invitation…';
 // Somebody who is signed in is recognised first; applySession calls this again.
 if(!user){let known=null;try{known=(await db.auth.getSession()).data.session}catch(e){}if(known&&!user)return;}
 const signInFor=async title=>{localStorage.setItem('lw-trip-invite',token);closeShared();loginStatus('Sign in to join '+title+'.');if(LW_CONFIG.guests)void askSignIn('Sign in to answer','Sign in to join '+title+'. The invitation waits for you.')};
 if(await invites.open(token,root,()=>tripToken()===token,{later:()=>tripButton(user?'Not now':'Open Any Walks','link quiet',async()=>{localStorage.removeItem('lw-trip-invite');closeShared()}),toTrips:()=>{localStorage.removeItem('lw-trip-invite');closeShared();window.lwShowScreen('library');void loadTrips()},signIn:signInFor}))return;
 let data=null,error=null;try{({data,error}=await db.rpc('open_trip_invite',{p_token:token}))}catch(e){error=e}
 if(tripToken()!==token)return;root.innerHTML='';
 const later=()=>tripButton(user?'Not now':'Open Any Walks','link quiet',async()=>{localStorage.removeItem('lw-trip-invite');closeShared()});
 if(error||!data){root.append(tripMake('h2','kid-title',error?'The invitation did not open':'This invitation is turned off'),tripMake('div','note',error?'Check the connection and open the link again.':'Ask the person who sent it for a new one.'),later());return}
 const box=tripMake('div','trip-form');root.append(tripMake('div','',data.invited_by+' invites you to'),tripMake('h2','kid-title',data.title),tripMake('div','note',tripDates(data.from,data.to)),box);
 const toTrip=()=>{localStorage.removeItem('lw-trip-invite');openTrip=data.trip_id||'';closeShared();window.lwShowScreen('library');void loadTrips()};
 if(!user){box.append(tripMake('div','','Sign in with Google to answer. Your family routes stay private.'),tripButton('Sign in to join','',async()=>{localStorage.setItem('lw-trip-invite',token);closeShared();loginStatus('Sign in to join “'+data.title+'”.');if(LW_CONFIG.guests)void askSignIn('Sign in to join','Sign in to join “'+data.title+'”. The invitation waits for you.')}),later());return}
 localStorage.removeItem('lw-trip-invite');
 if(data.mine){box.append(tripMake('div','',data.mine==='in'?'You are in this trip.':'You asked to join. The organiser has not answered yet.'),tripButton('Open the trip','',async()=>toTrip()));return}
 if(data.role==='member'){box.append(tripMake('div','','Ask a grown-up in your family to open this link. When they join, you will see the trip too.'),later());return}
 const who=whoComes(data.role),said=tripMake('div','note');said.setAttribute('role','status');let crew='';
 box.append(who.box);
 if(data.crews?.length){const label=tripMake('label'),pick=tripMake('select');label.innerHTML='<b>Or join friends who are in</b>';pick.id='joinCrew';label.htmlFor='joinCrew';pick.append(new Option('No, we are a new crew',''),...data.crews.map(c=>new Option(c.name,c.id)));pick.onchange=()=>{crew=pick.value;who.box.hidden=!!crew};box.append(label,pick);}
 box.append(tripButton(data.needs_ok?'Ask to join':'Join the trip','',async()=>{
  const w=who.get();if(!crew&&!w.name){said.textContent='Write the name the others will see.';return}
  try{const state=await callTrip('join_trip',{p_token:token,p_kind:crew?'join':w.kind,p_name:w.name,p_crew:crew||null});tripSaid=state==='in'?'You are in. Welcome!':'Your request is sent.';toTrip()}catch(e){said.textContent=e.message||String(e)}
 }),tripMake('div','note','The other crews see only this name and the plan of the trip.'),later(),said);
}
async function pickUpTrip(){
 const token=localStorage.getItem('lw-trip-invite');if(!token||!user||offline)return;
 if(/^[0-9a-f]{32}$/.test(token)){history.replaceState({},'',location.origin+location.pathname+'#trip='+token);await openTripInvite();}else localStorage.removeItem('lw-trip-invite');
}
window.addEventListener('hashchange',()=>{if(tripToken())void openTripInvite()});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&!tripForm&&!tripBusy&&!invites.typing())void loadTrips()});
setInterval(()=>{if(document.visibilityState==='visible'&&!tripForm&&!ownForm&&!awayForm&&!tripBusy&&!invites.typing()&&!document.body.classList.contains('shared'))void loadTrips()},120000);
window.lwLoadTrips=loadTrips;window.closeShared=closeShared;
if(tripToken())void openTripInvite();
// An idea always belongs to one walk, and the walk is named before and after sending.
let familyRoutes=[],ideaRoute='',ideaStops={};
function walkName(r){return r.title||'Untitled'}
function chooseIdeaRoute(){
 const walks=walksToChoose();if(walks.some(r=>r.id===ideaRoute))return;
 const today=dayKey(),next=walks.filter(r=>r.travel_date&&r.travel_date>=today).sort((a,b)=>a.travel_date<b.travel_date?-1:1)[0];
 ideaRoute=(walks.find(r=>r.id===cloudRouteId)||next||walks[0])?.id||'';
}
let walksOpen=false;
function showIdeaWalks(){
 const fresh=chooseBox()==='new',waiting=(familyIdeas||[]).filter(i=>!ideaWalk(i)).length;
 const trip=kidTrip(),forTrip=chooseBox()==='trip';el('boxTrip').hidden=!trip;if(trip)el('boxTrip').textContent='Trip “'+trip.title+'”';el('boxTrip').setAttribute('aria-pressed',String(forTrip));
 el('ideaBoxes').hidden=!familyIdeas&&!trip;el('boxWalk').setAttribute('aria-pressed',String(!fresh&&!forTrip));el('boxNew').setAttribute('aria-pressed',String(fresh));const named=document.body.classList.contains('simple')&&familyRoutes.find(r=>r.id===ideaRoute);el('boxWalk').textContent=named?'For “'+walkName(named)+'”':'For a walk';el('boxNew').textContent='Somewhere new'+(waiting?' · '+waiting:'');
 el('ideaLabel').textContent=fresh?'Where would you like to go?':'What else would be fun?';el('suggestionTitle').placeholder=fresh?'e.g. a castle':'e.g. an anime shop';el('ideaWalks').hidden=fresh;
 if(forTrip){el('ideaLabel').textContent='What would you like to do there?';el('suggestionTitle').placeholder='e.g. a surf lesson';el('ideaWalks').hidden=true;for(const x of [el('ideaSend'),el('suggestionTitle'),document.querySelector('label[for=suggestionTitle]')])x.hidden=false;el('ideaSend').textContent='Send the wish';return}
 if(fresh){for(const x of [el('ideaSend'),el('suggestionTitle'),document.querySelector('label[for=suggestionTitle]')])x.hidden=false;el('ideaSend').textContent=document.body.classList.contains('simple')?'Add the idea':'Add';return}
 const box=el('ideaWalks'),route=familyRoutes.find(r=>r.id===ideaRoute);box.innerHTML='';
 for(const x of [el('ideaSend'),el('suggestionTitle'),document.querySelector('label[for=suggestionTitle]')])x.hidden=!route;
 el('ideaSend').textContent=route&&document.body.classList.contains('simple')?'Send for “'+walkName(route)+'”':'Add';
 if(!route){const note=document.createElement('div');note.className='note';note.style.margin='4px 0';note.textContent='There is no saved walk yet. Ask a grown-up to save one.';box.appendChild(note);return}
 const label=document.createElement('div');label.className='note';label.style.margin='0 0 2px';const kid=document.body.classList.contains('simple'),all=walksToChoose(),open=kid||walksOpen||all.length<2;label.textContent='Which walk is it for?';if(!kid&&open&&all.length>1)box.appendChild(label);
 (open?all:all.filter(r=>r.id===ideaRoute)).forEach(r=>{
  const b=document.createElement('button'),small=document.createElement('small');b.type='button';b.className='idea-walk';b.textContent=walkName(r);b.setAttribute('aria-pressed',String(r.id===ideaRoute));
  small.textContent=[r.travel_date?new Date(String(r.travel_date).slice(0,10)+'T12:00:00').toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long'}):'',r.id===ideaRoute&&ideaStops[r.id]?ideaStops[r.id]:''].filter(Boolean).join(' · ');
  if(small.textContent)b.appendChild(small);if(waitingFor[r.id]){const n=document.createElement('span');n.className='idea-new';n.textContent=waitingFor[r.id]===1?'1 idea waits for an answer':waitingFor[r.id]+' ideas wait for an answer';b.append(document.createElement('br'),n);}b.onclick=()=>{walksOpen=!kid&&!open;if(!open){showIdeaWalks();return}ideaRoute=r.id;el('ideaStatus').textContent='';showIdeaWalks();if(document.body.classList.contains('simple')){kidChoosing=false;void loadKid();}else void lwLoadSuggestions();};box.appendChild(b);
 });
 if(!open){const more=document.createElement('button');more.type='button';more.className='link';const others=Object.entries(waitingFor).reduce((sum,[id,n])=>sum+(id===ideaRoute?0:n),0);more.textContent='Choose another walk'+(others?' · '+others+(others===1?' idea waits':' ideas wait'):'');more.onclick=()=>{walksOpen=true;showIdeaWalks()};box.appendChild(more);}
}
window.lwSubmitSuggestion=async()=>{
 if(chooseBox()==='trip'){await sendKidWish();return}
 if(chooseBox()==='new'){
  const title=el('suggestionTitle').value.trim();if(!title){el('ideaStatus').textContent='Write your idea first.';return}
  el('ideaSend').disabled=true;const {error}=await db.from('family_ideas').insert({family_id:familyId,proposed_by:user.id,title});el('ideaSend').disabled=false;
  if(error){el('ideaStatus').textContent='Could not add it: '+error.message;return}
  el('suggestionTitle').value='';el('ideaStatus').textContent='Added. Your family can see it.';await lwLoadSuggestions();return;
 }
 const route=familyRoutes.find(r=>r.id===ideaRoute),title=el('suggestionTitle').value.trim(),say=t=>{el('ideaStatus').textContent=t};
 if(!route){say('Choose a walk first.');return}
 if(!title){say('Write your idea first.');return}
 el('ideaSend').disabled=true;
 const {error}=await db.from('route_suggestions').insert({route_id:route.id,proposed_by:user.id,title});
 el('ideaSend').disabled=false;
 if(error){say('Could not send it: '+error.message);return}
 el('suggestionTitle').value='';say('Sent for “'+walkName(route)+'”. The answer will show up here.');
 await lwLoadSuggestions();
};
// ---- All the wishes at once: ChatGPT fits them into the plan, the app looks after what is already there ----
// The plan is never taken from the answer. It only says the order, the times and the new places.
let openIdeas=[],fitSaid='',fitBusy=false,fitByHand=false;
function readFit(){try{const f=JSON.parse(localStorage.getItem('lw-fit')||'null');if(f&&Date.now()-f.at<86400000)return f;if(f)localStorage.removeItem('lw-fit')}catch(e){}return null}
function writeFit(f){if(f)localStorage.setItem('lw-fit',JSON.stringify(f));else localStorage.removeItem('lw-fit');fitSaid='';fitByHand=false;showFit()}
const fitKey=s=>[s.name,s.address,s.day||''].join('|'),fitStops=()=>stops.filter(s=>!s.visited&&!s.skip);
function showFit(){
 const root=el('fitCard'),fit=readFit(),make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;if(tag==='button')e.type='button';return e};
 const old=document.getElementById('fitText')?.value||'';root.innerHTML='';if(!mayEdit()||chooseBox()!=='walk'||!ideaRoute||document.body.classList.contains('simple'))return;
 const mine=fit&&fit.routeId===ideaRoute&&cloudRouteId===ideaRoute&&!fit.opening?fit:null;
 if(!mine){
  if(!openIdeas.length||!anyAI())return;
  const go=make('button',openIdeas.length===1?'secondary':'',(openIdeas.length===1?'Find places for this idea':openIdeas.length===2?'Fit both ideas in':'Fit all '+openIdeas.length+' ideas in')+withGPT());go.id='fitAll';go.style.cssText='width:100%;margin-top:12px';go.onclick=()=>void startFit();root.append(go);if(fitSaid)root.append(make('div','note',fitSaid));return;
 }
 const box=make('div','fit'),said=make('div','note',fitSaid),cancel=make('button','link',mine.answer?'Change nothing':'Cancel');said.setAttribute('role','status');cancel.onclick=()=>writeFit(null);
 if(!mine.answer){
  const ask=make('a','button','1. Copy and open ChatGPT'),paste=make('button',mine.copied?'':'secondary','2. Paste the answer');externalLink(ask,'https://chatgpt.com/');if(mine.copied)ask.classList.add('secondary');
  ask.onclick=e=>{
   const list=fitStops(),ideas=openIdeas.length&&!mine.only?openIdeas:mine.ideas;if(!list.length){e.preventDefault();fitSaid='There are no stops ahead in this walk.';showFit();return}
   const text=fitPrompt(list,ideas);localStorage.setItem('lw-fit',JSON.stringify({...mine,ideas,keys:list.map(fitKey),copied:true}));
   if(copyNow(text)){fitSaid='The question is copied. Paste it in ChatGPT and send it.';setTimeout(showFit,300);return}
   e.preventDefault();navigator.clipboard?.writeText(text).then(()=>{fitSaid='The question is copied. Open ChatGPT and paste it.';showFit()}).catch(()=>{fitSaid='Could not copy the question. Tap the button again.';showFit()});
  };
  const ours=make('button','',fitBusy?'Looking for places…':'Find places');ours.id='fitAsk';ours.disabled=fitBusy;ours.onclick=()=>void askFit(mine);
  paste.disabled=fitBusy;paste.onclick=async()=>{let text='';try{text=await navigator.clipboard.readText()}catch(e){fitByHand=true;fitSaid='Paste the answer into the field.';showFit();return}
   if(!text.trim()){fitSaid='Nothing is copied yet. In ChatGPT tap Copy on the answer, then come back.';showFit();return}await takeFit(text)};
  const some=mine.only||!openIdeas.length?mine.ideas:openIdeas;
  box.append(make('b','',some.length>1?(some.length===2?'Both':'All '+some.length)+' ideas into “'+openName()+'”':'Places for “'+(some[0]?.title||'the idea')+'”'),make('div','note','Your '+fitStops().length+' stops stay. You choose from the options before anything changes.'),...(manualAI()?[ask,paste]:[ours]));
  if(manualAI()&&fitByHand){const field=make('textarea'),use=make('button','','Use this answer');field.id='fitText';field.rows=4;field.value=old;field.setAttribute('aria-label','Answer from ChatGPT');field.placeholder='Paste the answer here';use.disabled=fitBusy;use.onclick=()=>void takeFit(field.value);box.append(field,use);}
  box.append(said,...(manualAI()?[chatHelp()]:[]),cancel);root.append(box);return;
 }
 const plan=fitPlan(mine),title=n=>mine.ideas[n]?.title||'',fresh=plan.list.filter(x=>x.wishes),names=x=>x.wishes.map(title).filter(Boolean).join(', ');
 box.append(make('b','',fresh.length?fresh.length===1?'1 new place':fresh.length+' new places':'No new places'),make('div','note','All your '+(plan.list.length-fresh.length)+' stops stay.'));
 plan.days.forEach(d=>{
  const list=make('ol');if(d.n)box.append(make('b','','Day '+d.n));
  d.list.forEach(x=>{const row=make('li',x.wishes?'new':''),text=make('div','',x.s.name),idea=x.wishes?names(x):'';if(idea&&idea.toLowerCase()!==x.s.name.toLowerCase())text.append(make('small','','For “'+idea+'”'+(x.o.what?': '+x.o.what:'')));if(x.wishes&&x.s.notes)text.append(make('small','fit-why',shortNote(x.s.notes).short));if(x.wishes)text.append(fitOptions(mine,x.o,make));row.append(make('time','',x.time||'·'),text);list.append(row)});box.append(list);
 });
 const lines=[...mine.answer.covered.map(c=>'“'+title(c.wish)+'” is already there: '+c.name),...mine.answer.left.map(l=>'“'+title(l.wish)+'” did not fit'+(l.why?': '+l.why:''))];
 if(lines.length){const list=make('ul');lines.forEach(t=>list.append(make('li','',t)));list.querySelectorAll('li').forEach(li=>li.style.display='list-item');box.append(list);}
 if(fresh.length||mine.answer.covered.length){const put=make('button','',fresh.length?'Put '+(fresh.length===1?'it':'them')+' in the route':'Tell the family');put.id='fitPut';put.disabled=fitBusy;put.onclick=()=>void putFit();box.append(put);}
 box.append(said,cancel);root.append(box);
}
// Under a new place: the others for the same wish. A choice is kept, so it survives a closed app.
let fitOpen='';
function fitOptions(fit,o,make){
 const box=make('div'),key=o.stop.name+'|'+o.wishes.join(),others=o.options||[],more=make('button','link',others.length?'Other options ('+others.length+')':'Not this one');more.setAttribute('aria-expanded',String(fitOpen===key));
 const keep=()=>{const y=window.scrollY;writeFit(fit);window.scrollTo(0,y)},out=()=>{fitOpen='';const at=fit.answer.order.indexOf(o);if(at<0)return;fit.answer.order.splice(at,1);o.wishes.forEach(n=>{if(!fit.answer.order.some(x=>x.wishes?.includes(n))&&!fit.answer.covered.some(c=>c.wish===n))fit.answer.left.push({wish:n,why:'you left it out'})});keep()};
 more.onclick=()=>{if(!others.length){out();return}fitOpen=fitOpen===key?'':key;const y=window.scrollY;showFit();window.scrollTo(0,y)};box.append(more);
 if(fitOpen===key&&others.length){others.forEach((p,i)=>{const b=make('button','how-option'),t=make('span','',p.stop.name);if(p.why)t.append(make('small','',p.why));b.append(t);b.onclick=()=>{others[i]={stop:o.stop,why:o.why||shortNote(o.stop.notes||'').short};o.stop={...p.stop,arrivalTime:o.stop.arrivalTime};o.why=p.why;delete o.indoors;delete o.meal;fitOpen='';keep()};box.append(b)});const none=make('button','link','None of these');none.onclick=out;box.append(none)}
 return box;
}
async function startFit(only=null){
 const routeId=ideaRoute,route=familyRoutes.find(x=>x.id===routeId),fit={routeId,ideas:only||openIdeas,...(only?{only:true}:{}),at:Date.now()};if(!route||fitBusy)return;
 try{
  const other=cloudRouteId!==routeId;
  if(other&&!await lwMayReplace()){fitSaid='Save the route that is open first.';showFit();return}
  if(other||(!hasUnsaved()&&!await sameAsSaved(routeId))){
   localStorage.setItem('lw-fit',JSON.stringify({...fit,opening:true}));el('cloudRouteSelect').value=routeId;if(await lwLoadCloud())return;localStorage.removeItem('lw-fit');throw Error('the walk did not open');
  }
  writeFit(fit);
 }catch(e){fitSaid='Could not start: '+(e?.message||e)+'.';showFit()}
}
// Back in the app, from ChatGPT or after the walk was opened: straight to the same question.
function resumeFit(){
 const fit=readFit();if(!fit||!mayEdit())return;if(fit.routeId!==cloudRouteId){localStorage.removeItem('lw-fit');return}
 if(fit.opening){delete fit.opening;localStorage.setItem('lw-fit',JSON.stringify(fit))}
 ideaBox='walk';ideaRoute=fit.routeId;window.lwShowScreen('ideas');void lwLoadSuggestions();
}
// The same through our server. Homes and hotels go out without a name and only roughly on the map.
async function askFit(fit){
 if(fitBusy)return;const list=fitStops().slice(0,60),ideas=(openIdeas.length&&!fit.only?openIdeas:fit.ideas).slice(0,20);if(!list.length){fitSaid='There are no stops ahead in this walk.';showFit();return}
 const days=hasDays()?dayPlan.filter(d=>list.some(s=>s.day===d.n)):[{n:1,date:savedMeta().date,startTime:savedMeta().startTime}],ask={...fit,ideas,keys:list.map(fitKey)};localStorage.setItem('lw-fit',JSON.stringify(ask));fitBusy=true;fitSaid='It takes up to half a minute.';showFit();
 try{
  const answer=await askAI('fit',{city:String(savedMeta().city||'').slice(0,120),now:onTheWalk()&&walkBegun()?hourText(Date.now()):'',days:days.map(d=>({n:d.n,date:String(d.date||'').slice(0,10),start:clock(d.startTime)||''})),stops:list.map(s=>({...hiddenHome(s),day:hasDays()?s.day:1,at:clock(s.arrivalTime)||'',minutes:Math.min(1440,Number(s.visitMinutes)||0),fixed:!!hasSetTime(s)})),wishes:ideas.map(w=>w.title.replace(/\s+/g,' ').trim().slice(0,300)),tickets:ticketFacts().slice(0,2000)});
  fitBusy=false;await takeFit(asPasted(answer));fitByHand=false;
 }catch(e){fitBusy=false;fitSaid=e.message;showFit()}
}
async function takeFit(text){
 const fit=readFit();if(!fit||fitBusy)return;const field=document.getElementById('fitText');if(field)field.value=text;
 fitBusy=true;fitSaid='Checking the places on the map…';showFit();
 try{
  if(!fit.keys)throw Error('First copy the question and send it to ChatGPT.');
  const data=readPlan(text),list=data.stops||[],now=stops,open=fitStops(),wish=p=>[...new Set([].concat(p.wish??[]).map(n=>Number(n)-1))].filter(n=>fit.ideas[n]);
  if(list.some(p=>p.name==='Name'))throw Error('This is the question, not the answer. In ChatGPT tap Copy on the answer, then come back.');
  if(!list.some(p=>p.keep||wish(p).length))throw Error('This answer is about something else. Copy the question again and send it to ChatGPT.');
  const answer={order:[],covered:[],left:[]},done=new Set(),fresh=list.filter(p=>!p.keep&&wish(p).length&&p.name),{ready,lost}=await placesFrom(fresh,savedMeta().city||'');await exactPlaces(ready.map(x=>x.stop),savedMeta().city||'');
  const found=new Map(ready.map(x=>[x.p,x.stop])),parts={},near0=open.filter(s=>Number.isFinite(Number(s.lat)));
  // The options are real places too: looked up on the map, not far away, and not the same as the first choice.
  const options=new Map();for(const {p,stop} of ready){const {ready:some}=await placesFrom((Array.isArray(p.options)?p.options:[]).slice(0,3),savedMeta().city||'');options.set(p,some.filter(x=>!sameSpot(x.stop,stop)&&(!near0.length||Math.min(...near0.map(s=>metres(s,x.stop)))<40000)).map(x=>({stop:x.stop,why:plain(x.p.why).slice(0,160)})))}
  await exactPlaces([...options.values()].flat().map(x=>x.stop),savedMeta().city||'');
  list.forEach(p=>{
   // Several places for one wish are taken only when each is for another part of it.
   const what=plain(p.what).slice(0,80),wishes=wish(p).filter(n=>p.keep?!answer.covered.some(c=>c.wish===n):!done.has(n)||what&&(parts[n]||[]).length<4&&!(parts[n]||[]).includes(what.toLowerCase()));if(!p.keep)wishes.forEach(n=>(parts[n]??=[]).push(what.toLowerCase()));
   if(p.keep){const key=fit.keys[Number(p.keep)-1];if(!key)return;answer.order.push({key,time:clock(p.arrivalTime),best:p.best});const s=open.find(x=>fitKey(x)===key);if(s)wishes.forEach(n=>{done.add(n);answer.covered.push({wish:n,name:s.name})});return}
   const stop=found.get(p);if(!stop||!wishes.length)return;
   const near=open.filter(s=>Number.isFinite(Number(s.lat))),same=near.find(s=>sameSpot(s,stop));wishes.forEach(n=>done.add(n));
   if(same){wishes.forEach(n=>answer.covered.push({wish:n,name:same.name}));return}
   const away=near.length?Math.min(...near.map(s=>metres(s,stop))):0;
   if(away>40000){wishes.forEach(n=>answer.left.push({wish:n,why:stop.name+' is '+Math.round(away/1000)+' km from your route'}));return}
   const day=hasDays()?dayPlan.some(d=>d.n===Number(p.day))?Number(p.day):near.reduce((a,b)=>!a||metres(stop,b)<metres(stop,a)?b:a,null)?.day||1:0;
   answer.order.push({stop:{...stop,fixed:false},day,wishes,time:clock(p.arrivalTime),indoors:p.indoors,meal:p.meal,best:p.best,...(what?{what}:{}),...(options.get(p)?.length?{options:options.get(p)}:{})});
  });
  (Array.isArray(data.left)?data.left:[]).forEach(l=>{const why=plain(l?.why).slice(0,200);wish(l||{}).forEach(n=>{if(!done.has(n)){done.add(n);answer.left.push({wish:n,why})}})});
  fit.ideas.forEach((_,n)=>{if(!done.has(n))answer.left.push({wish:n,why:lost.length&&fresh.some(p=>wish(p).includes(n)&&lost.includes(plain(p.name)))?'the place was not found on the map':''})});
  if(now!==stops&&!fitStops().length)throw Error('The route has changed. Copy the question again.');
  fitBusy=false;writeFit({...fit,answer});el('fitCard').scrollIntoView({block:'start'});window.scrollBy(0,-12);
 }catch(e){fitBusy=false;fitByHand=manualAI();fitSaid=saidPlain(e);showFit();const box=document.getElementById('fitText');if(box&&!box.value)box.value=text}
}
// The new order day by day. A stop the answer forgot goes back next to its old neighbour; visited and skipped ones keep their place at the start.
function fitPlan(fit){
 const open=fitStops(),used=new Set(),days=(hasDays()?dayPlan.map(d=>d.n):[0]).map(n=>{
  const own=open.filter(s=>!n||s.day===n),list=[];
  fit.answer.order.forEach(o=>{
   if(o.stop){if(!n||o.day===n)list.push({s:{...o.stop,...(n?{day:n}:{})},wishes:o.wishes,time:o.time,o});return}
   const s=own.find(x=>fitKey(x)===o.key&&!used.has(x));if(s){used.add(s);list.push({s,o,time:hasSetTime(s)||!o.time?clock(s.arrivalTime):o.time})}
  });
  own.forEach((s,i)=>{if(used.has(s))return;used.add(s);const at=i?list.findIndex(x=>x.s===own[i-1])+1:0;list.splice(at,0,{s,time:clock(s.arrivalTime)})});
  // The car, the station and the hotel stay first, and so does the place where we are now.
  const first=own[0];if(first&&(baseKind(first)||first.actualArrivalAt)){const at=list.findIndex(x=>x.s===first);list.unshift(...list.splice(at,1))}
  return {n,list};
 }).filter(d=>d.list.length);
 return {days,list:days.flatMap(d=>d.list)};
}
async function putFit(){
 const fit=readFit();if(!fit?.answer||fitBusy||cloudRouteId!==fit.routeId)return;fitBusy=true;fitSaid='Adding them to the route…';showFit();
 try{
  const dirty=hasUnsaved(),plan=fitPlan(fit),fresh=plan.list.filter(x=>x.wishes),from=x=>x.wishes.map(n=>fit.ideas[n]).map(i=>'Idea from '+i.from+(i.title.toLowerCase()!==x.s.name.toLowerCase()?': '+i.title:'')).join('. ');
  const over=stops.filter(s=>s.visited||s.skip),before=stops.length;
  if(fresh.length)changeWithUndo(()=>{
   plan.list.forEach(x=>{rememberBest(x.s,x.o?.best);if(x.wishes){x.s.arrivalTime=x.time||'';x.s.notes=[from(x)+'.',x.s.notes].filter(Boolean).join(' ');if(typeof x.o.indoors==='boolean')rememberPlace(x.s,x.o.indoors);if(typeof x.o.meal==='boolean')rememberMeal(x.s,x.o.meal)}else if(x.time&&!hasSetTime(x.s))x.s.arrivalTime=x.time});
   const next=[...over,...plan.list.map(x=>x.s)];if(next.length!==before+fresh.length)throw Error('a stop would be lost, so nothing was changed');
   stops=next;sortIntoDays();tidyTimes(hasDays()?dayPlan.map(d=>d.n):[]);
  },fresh.length===1?fresh[0].s.name+' is added':fresh.length+' places are added',finishText());
  if(!dirty&&fresh.length)await lwSaveCloud(true);
  const where=[...fresh.flatMap(x=>x.wishes.map(n=>({n,p:{name:x.s.name,address:x.s.address,lat:x.s.lat,lon:x.s.lon,...(x.s.day?{day:x.s.day}:{})}}))),...fit.answer.covered.map(c=>({n:c.wish,p:{name:c.name}}))],bad=[];
  for(const n of new Set(where.map(x=>x.n))){const {error}=await db.from('route_suggestions').update({status:'accepted',reviewed_by:user.id,reviewed_at:new Date().toISOString(),suggested_stops:where.filter(x=>x.n===n).map(x=>x.p)}).eq('id',fit.ideas[n].id);if(error)bad.push(fit.ideas[n].title)}
  const left=fit.answer.left.length;fitBusy=false;writeFit(null);await lwLoadSuggestions();
  el('ideaStatus').textContent=(fresh.length?fresh.length===1?'1 new place is in the route. ':fresh.length+' new places are in the route. ':'')+(hasUnsaved()?'Save the route so that your family sees it.':'Your family sees it.')+(left?left===1?' One idea still waits for your answer.':' '+left+' ideas still wait for your answer.':'')+(bad.length?' The answer was not saved for: '+bad.join(', ')+'.':'');
 }catch(e){fitBusy=false;fitSaid='Could not add them: '+(e?.message||e)+'.';showFit()}
}
window.lwLoadSuggestions=async()=>{
 await readFamilyIdeas();await readWaiting();chooseIdeaRoute();showIdeaWalks();
 if(chooseBox()==='trip'){showKidWishes();return}
 if(chooseBox()==='new'){showFit();if(document.body.classList.contains('simple'))showKid();showFamilyIdeas();return}
 const routeId=ideaRoute,box=el('suggestionList');
 if(!routeId){box.textContent='';openIdeas=[];showFit();return}
 if(ideaStops[routeId]==null)db.from('route_stops').select('name').eq('route_id',routeId).order('position').then(({data})=>{const list=(data||[]).map(x=>x.name);ideaStops[routeId]=list.length?list.slice(0,4).join(', ')+(list.length>4?' and '+(list.length-4)+' more':''):'';if(ideaRoute===routeId)showIdeaWalks()});
 const {data:items,error}=await db.from('route_suggestions').select('*').eq('route_id',routeId).order('created_at',{ascending:false});
 if(ideaRoute!==routeId)return; // another walk was chosen meanwhile
 if(error){box.textContent='Could not load the ideas: '+error.message;return}
 const {data:inRoute}=await db.from('route_stops').select('name,address').eq('route_id',routeId),there=[...(inRoute||[]),...(cloudRouteId===routeId?stops:[])];if(ideaRoute!==routeId)return;
 const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e};
 if(!items?.length){openIdeas=[];showFit();box.innerHTML='';box.appendChild(make('div','note','No ideas for this walk yet.'));return}
 const ids=[...new Set(items.flatMap(x=>[x.proposed_by,x.reviewed_by]).filter(Boolean))];
 const {data:profiles}=await db.from('profiles').select('user_id,email,display_name').in('user_id',ids);
 if(ideaRoute!==routeId||answering||chooseBox()!=='walk')return; // an answer is being written
 const byId=Object.fromEntries((profiles||[]).map(p=>[p.user_id,p]));
 // An idea counts as placed only while its place is really in the route: it may have been taken out, or added by hand.
 const placeOf=item=>{const p=Array.isArray(item.suggested_stops)?item.suggested_stops[0]:null;return p?.name?there.find(s=>s.name===p.name||p.address&&s.address===p.address)||null:item.status==='accepted'&&there.find(s=>samePlaceName(s.name,item.title||''))||null},nameOf=id=>byId[id]?.display_name||byId[id]?.email||'your family';
 openIdeas=items.filter(i=>i.status==='pending'||i.status==='accepted'&&!placeOf(i)).slice(0,20).reverse().map(i=>({id:i.id,title:i.title||'Idea',from:nameOf(i.proposed_by)}));if(!fitBusy&&!document.getElementById('fitText')?.value)showFit();
 box.innerHTML='';
 items.forEach(item=>{
  const card=make('div','idea'),top=make('div','idea-top'),who=byId[item.proposed_by],placed=placeOf(item),from=who?.display_name||who?.email||'your family';
  top.append(make('strong','',item.title||'Idea'),make('span','idea-badge '+item.status,{pending:'Thinking about it',accepted:placed?'We are going!':'Yes! Choosing the place',rejected:'Not this time',withdrawn:'Taken back'}[item.status]||item.status));
  card.append(top);if(item.message)card.append(make('div','',item.message));
  if(item.reply)card.append(make('div','idea-reply',(item.reviewed_by===user?.id?'You':byId[item.reviewed_by]?.display_name||'Answer')+': '+item.reply));
  card.append(make('div','addr',item.proposed_by===user?.id?'Your idea':'From '+(who?.display_name||who?.email||'your family')));
  if(['owner','admin'].includes(familyRole)&&item.status==='pending'){
   const actions=make('div','row'),yes=make('button','','Yes, let\'s go'),no=make('button','secondary','Not this time');actions.style.marginTop='10px';
   yes.type=no.type='button';yes.onclick=()=>choosePlace(item,from,actions);no.onclick=()=>'reply' in item?askReason(item,actions):lwReviewSuggestion(item.id,'rejected');actions.append(yes,no);card.append(actions);
  }
  if(item.status==='accepted'&&placed?.name)card.append(make('div','idea-reply','In the route: '+placed.name));
  else if(item.status==='accepted'&&!placed&&['owner','admin'].includes(familyRole)){const actions=make('div'),put=make('button','','Put it in the route');put.type='button';put.style.cssText='width:100%;margin-top:10px';put.onclick=()=>choosePlace(item,from,actions);actions.append(put);card.append(actions);}
  box.append(card);
 });
};
// "Yes" means a place in the route: it is looked for near the walk, put on the nearest day and saved for the family.
async function searchIdea(text,near,city){
 const at=near.find(s=>!s.visited)||near[0],away=p=>Math.min(...near.map(s=>haversine(s.latitude,s.longitude,p.lat,p.lon)));let list=[],trouble='';
 if(at)try{const data=await lwSearchPlaces({points:[{latitude:at.latitude,longitude:at.longitude}],radius:2000,includedTypes:[],customQuery:text});list=(data.places||[]).map(p=>({name:p.displayName?.text||'',address:p.formattedAddress||'',lat:Number(p.location?.latitude),lon:Number(p.location?.longitude),google:true}))}catch(e){trouble=e.message||String(e)}
 if(!list.length)try{const p=await findOnMap(text+(city?', '+city:''));if(p)list=[{name:text,address:text,...p}]}catch(e){}
 return {trouble,list:list.filter(p=>p.name&&Number.isFinite(p.lat)&&Number.isFinite(p.lon)).map(p=>({...p,away:near.length?away(p):0})).filter(p=>p.away<40000).sort((a,b)=>a.away-b.away).slice(0,4)};
}
// Is the copy on this phone the one the family has? Marks travel on their own and are not compared.
async function sameAsSaved(routeId){
 const {data,error}=await db.from('route_stops').select('name,address,arrival_time,notes').eq('route_id',routeId);if(error)throw error;
 const line=(...x)=>x.map(v=>String(v||'').trim()).join('|');
 return data.map(x=>line(x.name,x.address,clock(x.arrival_time),x.notes)).sort().join('\n')===stops.map(x=>line(x.name,x.address,clock(x.arrivalTime),x.notes)).sort().join('\n');
}
async function placeIdea(item,p,from){
 const dirty=hasUnsaved(),open=stops.filter(s=>!s.visited),day=hasDays()?(open.length?open:stops).reduce((a,b)=>!a||metres(p,b)<metres(p,a)?b:a,null)?.day||1:0;
 addExtra({...p,day,why:'Idea from '+from+(item.title&&item.title.toLowerCase()!==p.name.toLowerCase()?': '+item.title:'')});
 if(!dirty)await lwSaveCloud(true);
 const {error}=await db.from('route_suggestions').update({status:'accepted',reviewed_by:user.id,reviewed_at:new Date().toISOString(),suggested_stops:[{name:p.name,address:p.address,lat:p.lat,lon:p.lon,...(day?{day}:{})}]}).eq('id',item.id);
 answering=false;const text='“'+p.name+'” is in “'+openName()+'”'+(day?', Day '+day:'')+'. '+(hasUnsaved()?'Save the route so that your family sees it.':'Your family sees it.')+(error?' The answer to the idea was not saved: '+error.message:'');
 await lwLoadSuggestions();el('ideaStatus').textContent=text;return text;
}
async function finishIdea(){
 let wait=null;try{wait=JSON.parse(localStorage.getItem('lw-idea-place')||'null')}catch(e){}
 if(!wait||!lwAppActivated||!user)return;localStorage.removeItem('lw-idea-place');
 if(wait.routeId!==cloudRouteId||Date.now()-wait.at>5*60000||!['owner','admin'].includes(familyRole))return;
 try{routeActionMessage(await placeIdea(wait.item,wait.place,wait.from))}catch(e){routeActionMessage('Could not add the idea: '+(e?.message||e)+'.')}
}
async function choosePlace(item,from,actions){
 answering=true;const routeId=item.route_id,route=familyRoutes.find(r=>r.id===routeId),make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e};
 const box=make('div','idea-place'),list=make('div','idea-options'),said=make('div','note','Looking near your walk…'),form=make('form','how-field'),input=make('input'),find=make('button','secondary','Find'),later=make('button','link','Say yes, choose the place later'),back=make('button','link','Back');
 input.value=item.title||'';input.setAttribute('aria-label','Place to look for');find.type='submit';later.type=back.type='button';said.setAttribute('role','status');form.append(input,find);box.append(make('b','','Which place?'),list,said,form);const askAi=make('button','link','Not clear, or several things? Get '+(manualAI()?'options from ChatGPT':'more options'));askAi.type='button';askAi.onclick=()=>{answering=false;void startFit([{id:item.id,title:item.title||'Idea',from}]);void lwLoadSuggestions();el('fitCard').scrollIntoView({block:'center'})};if(anyAI())box.append(askAi);if(item.status==='pending')box.append(later);box.append(back);actions.replaceWith(box);
 const close=()=>{answering=false;void lwLoadSuggestions()};back.onclick=close;later.onclick=()=>{answering=false;void lwReviewSuggestion(item.id,'accepted')};
 const {data}=await db.from('route_stops').select('name,latitude,longitude,visited').eq('route_id',routeId).order('position'),near=(data||[]).filter(s=>s.latitude!=null&&s.longitude!=null);
 const look=async text=>{
  find.disabled=true;said.textContent='Looking near your walk…';list.innerHTML='';const {list:found,trouble}=await searchIdea(text,near,route?.city||'');find.disabled=false;
  said.textContent=found.length?'':(trouble?trouble.replace(/\.?$/,'.')+' ':'')+'Nothing found. Write the name of the place, or its address.';
  found.forEach(p=>{const b=make('button','how-option'),t=make('span','',p.name);b.type='button';t.append(make('small','',[near.length?p.away<950?'About '+Math.max(1,Math.round(p.away*1.3/75))+' min on foot from your walk':'About '+(p.away/1000).toFixed(1)+' km from your walk':'',p.address].filter(Boolean).join(' · ')));b.append(t);b.onclick=()=>void put(p);list.append(b)});
 };
 const put=async p=>{
  box.querySelectorAll('button').forEach(b=>b.disabled=true);said.textContent='Adding it to the route…';
  try{
   p=await ownPlace(p);
   const other=cloudRouteId!==routeId;
   if(other&&!await lwMayReplace()){box.querySelectorAll('button').forEach(b=>b.disabled=false);said.textContent='Not added. Save the route that is open first.';return}
   // Another walk, or an older copy of this one, is opened first. Opening restarts the app, so the choice waits for it.
   if(other||(!hasUnsaved()&&!await sameAsSaved(routeId))){
    localStorage.setItem('lw-idea-place',JSON.stringify({routeId,item:{id:item.id,title:item.title},place:p,from,at:Date.now()}));el('cloudRouteSelect').value=routeId;
    const opened=await lwLoadCloud();if(opened)return;localStorage.removeItem('lw-idea-place');throw Error('the walk did not open');
   }
   await placeIdea(item,p,from);
  }catch(e){answering=false;el('ideaStatus').textContent='Could not add it: '+(e?.message||e)+'.';await lwLoadSuggestions()}
 };
 form.onsubmit=e=>{e.preventDefault();const text=input.value.trim();if(text)void look(text)};
 await look(item.title||'');
}
// A short reason is kinder than a plain no, but it is never required.
let answering=false;
function askReason(item,actions){
 answering=true;
 const box=document.createElement('div'),label=document.createElement('label'),input=document.createElement('input'),row=document.createElement('div'),send=document.createElement('button'),back=document.createElement('button');
 box.style.marginTop='10px';input.id='ideaReason';input.maxLength=200;input.placeholder='e.g. It closes before we get there';label.htmlFor='ideaReason';label.innerHTML='<b>Say why, if you like</b>';row.className='row';row.style.marginTop='7px';
 send.type=back.type='button';send.textContent='Send the answer';back.textContent='Back';back.className='secondary';
 send.onclick=()=>{send.disabled=true;answering=false;void lwReviewSuggestion(item.id,'rejected',input.value.trim())};back.onclick=()=>{answering=false;box.replaceWith(actions)};
 row.append(send,back);box.append(label,input,row);actions.replaceWith(box);input.focus({preventScroll:true});
}
window.lwReviewSuggestion=async(id,statusValue,reply='')=>{
 const {error}=await db.from('route_suggestions').update({...(reply?{reply}:{}),status:statusValue,reviewed_by:user.id,reviewed_at:new Date().toISOString()}).eq('id',id);
 if(error){el('ideaStatus').textContent='Could not save the answer: '+error.message;await lwLoadSuggestions();return}
 el('ideaStatus').textContent=statusValue==='accepted'?'Yes is sent. The idea is not in the route yet: tap “Put it in the route” when you know the place.':'';
 await lwLoadSuggestions();
};

// Match local stops to the rows already saved for this route. Ids from another route or
// deleted rows are dropped; stops saved without a reload are matched by name and address.
async function resolveStopIds(routeId,list){
 const {data,error}=await db.from('route_stops').select('id,name,address').eq('route_id',routeId).order('position');
 if(error)throw error;
 const free=new Map((data||[]).map(row=>[row.id,row])),clean=v=>String(v||'').trim();
 const ids=list.map(x=>x.id&&free.delete(x.id)?x.id:null);
 list.forEach((x,i)=>{
  if(ids[i])return;
  for(const [id,row] of free){if(clean(row.name)===clean(x.name)&&clean(row.address)===clean(x.address)){ids[i]=id;free.delete(id);break;}}
 });
 return ids;
}
function storeStopIds(saved,ids){
 saved.forEach((x,i)=>{const current=stops[i];if(current&&ids[i]&&current.name===x.name&&current.address===x.address)current.id=ids[i];});
 localStorage.setItem('lw-stops',JSON.stringify(stops));
}
function stopRow(x,i,id){return {id,position:i,name:x.name,address:x.address,latitude:Number.isFinite(Number(x.lat))?Number(x.lat):null,longitude:Number.isFinite(Number(x.lon))?Number(x.lon):null,arrival_time:x.arrivalTime||null,visit_minutes:x.visitMinutes?Number(x.visitMinutes):null,opening_hours:x.openingHours||null,hours_source:x.hoursSource||null,notes:x.notes||null,...(x.kind?{place_kind:x.kind}:{}),visited:!!x.visited,skip_status:x.visited?'':x.skip||'',time_fixed:!!x.fixed,late_ok_minutes:Number.isFinite(Number(x.slack??10))?Number(x.slack??10):10,actual_arrival_at:x.actualArrivalAt||null,actual_departure_at:x.actualDepartureAt||null}}
// The kind of a place is kept beside the stop. Without the new column in the database it stays on this phone.
async function saveKinds(routeId,list){
 try{
  const {data,error}=await db.from('route_stops').select('id,position,place_kind').eq('route_id',routeId);if(error)return;
  for(const row of data||[]){const kind=list[row.position]?.kind||null;if((row.place_kind||null)!==kind)await db.from('route_stops').update({place_kind:kind}).eq('id',row.id).eq('route_id',routeId)}
 }catch(e){console.warn('Kinds of places were not saved:',e)}
}
// A walk that is not in the list yet, with the planner. The number of this save is kept until it is done: tapped twice, or sent again
// after the connection was lost, it still makes one walk. Nobody has to write anything again after signing in.
let savingFirst=null;
function saveFirst(){return savingFirst||=saveFirstNow().finally(()=>{savingFirst=null})}
async function saveFirstNow(){
 if(!stops.length||!user&&!await askSignIn('Sign in to save'))return;
 const feedback=el('cloudActionFeedback'),button=el('saveCloudButton'),say=t=>{feedback.textContent=t;status(t);if(document.getElementById('screen-route').classList.contains('active')&&t)routeActionMessage(t)};
 try{
  const meta=savedMeta(),title=(el('cloudRouteTitle').value||meta.title||meta.city||'My walk').trim().slice(0,160),list=stops.map(s=>({...s})),sign=routeSign(),key=localStorage.getItem('lw-save-key')||crypto.randomUUID(),plan=readStore('lw-plan');
  localStorage.setItem('lw-save-key',key);saving=true;button.disabled=true;button.textContent='Saving…';showWalkSave(true);
  const days=hasDays()?dayPlan.map(d=>({day_number:d.n,travel_date:d.date||null,title:d.title||'Day '+d.n,start_time:clock(d.startTime)||'10:00',end_time:'18:00',time_budget_minutes:d.budget||480,positions:list.flatMap((s,i)=>s.day===d.n?[i]:[])})):[];
  const {data,error}=await db.rpc('save_walk_once',{p_key:key,p_title:title,p_city:meta.city||null,p_date:meta.date||null,p_start:clock(meta.startTime)||null,p_stops:list.map((s,i)=>stopRow(s,i,null)),p_days:days,p_plan:plan?.ask?{ask:plan.ask}:null});
  if(error)throw error;
  cloudRouteId=data.route;localStorage.setItem('lw-cloud-route-id',data.route);localStorage.removeItem('lw-save-key');el('cloudRouteTitle').value=title;
  try{storeStopIds(list,await resolveStopIds(data.route,list))}catch(e){console.warn('Stop ids will be matched on the next save:',e)}
  localStorage.setItem('lw-route-meta',JSON.stringify({...savedMeta(),title}));
  // Sent once more after a change: the walk in the list is the one of before, so what is new is still shown as not saved.
  if(!data.again)markSaved(sign);await loadFamily();
  if(data.again)await window.lwSaveCloud(true);else say('Saved: '+title+'.');
 }catch(e){say('Could not save: '+(e?.message||e)+'. Your walk is still on this phone.')}
 finally{saving=false;button.disabled=false;showSaveState()}
}
window.lwSaveCloud=async(quiet=false)=>{
 if(LW_CONFIG.guests&&!cloudRouteId)return saveFirst();
 const button=el('saveCloudButton'), feedback=el('cloudActionFeedback');
 const stage=t=>{feedback.textContent=t;status(t);};
 try{
  stage('');
  if(!user||!familyId)throw new Error('sign in first');
  const stops=JSON.parse(localStorage.getItem('lw-stops')||'[]');
  if(!stops.length)throw new Error('this route has no stops yet');
  const meta=JSON.parse(localStorage.getItem('lw-route-meta')||'{}');
  const title=(el('cloudRouteTitle').value||meta.title||meta.city||'My route').trim();
  if(!title)throw new Error('Enter a route name.');
  el('cloudRouteTitle').value=title;saving=true;button.disabled=true;button.textContent='Saving…';
  const payload={owner_id:user.id,family_id:familyId,title,city:meta.city||null,travel_date:meta.date||null,start_time:meta.startTime||null,travel_mode:meta.travelMode||'walking',visibility:'family'};
  let routeId=cloudRouteId;
  if(routeId){
   if(!quiet&&!confirm('Save your changes to “'+title+'”? Everyone in your family will see them.')){stage('Not saved.');return;}
   const {owner_id,family_id,...editable}=payload;
   const upd=await db.from('routes').update(editable).eq('id',routeId);if(upd.error)throw upd.error;
   /* Existing stops are replaced atomically by the authorised RPC below. */
  }else{
   const ins=await db.rpc('create_family_route',{p_family_id:familyId,p_title:payload.title,p_city:payload.city,p_travel_date:payload.travel_date,p_start_time:payload.start_time,p_travel_mode:payload.travel_mode});if(ins.error)throw ins.error;routeId=ins.data;
  }
  const sign=routeSign();
  // Stop IDs and actual visit timestamps are preserved by the incremental upsert RPC.
  const stopIds=await resolveStopIds(routeId,stops);
  const rows=stops.map((x,i)=>stopRow(x,i,stopIds[i]));
  const inserted=await db.rpc('replace_family_route_stops',{p_route_id:routeId,p_stops:rows});if(inserted.error)throw inserted.error;
  cloudRouteId=routeId;localStorage.setItem('lw-cloud-route-id',routeId);
  await saveKinds(routeId,stops);
  try{storeStopIds(stops,await resolveStopIds(routeId,stops));}catch(e){console.warn('Stop ids will be matched on the next save:',e);}
  let daysNote='';
  if(hasDays()||localStorage.getItem('lw-days-cleared')===routeId){try{await window.lwPersistDayPlan(daysForCloud());localStorage.removeItem('lw-days-cleared');}catch(e){daysNote=' The split into days was not saved: '+(e?.message||e)+'.';}}
  {const plan=readStore('lw-plan');if(plan?.ask){const {error}=await db.from('route_plans').upsert({route_id:routeId,data:{ask:plan.ask},updated_at:new Date().toISOString()});if(error)console.warn('The answers to the form were not saved:',error)}}
  localStorage.setItem('lw-route-meta',JSON.stringify({...savedMeta(),title}));markSaved(sign);
  void syncGuides();await refreshCloud('Saved: '+title+'.'+daysNote);if(document.getElementById('screen-route').classList.contains('active'))routeActionMessage('Saved: '+title+'.'+daysNote);
 }catch(err){const message='Could not save: '+(err?.message||String(err))+'.';status(message);feedback.textContent=message;}
 finally{saving=false;button.disabled=false;showSaveState();}
};
// ---- Guides go with the walk: made by one, read by the whole family. Ticks stay on each phone ----
let guidesBusy=false;
window.lwUnsavedWalk=()=>!!familyId&&!cloudRouteId;
// A guide in our language does not give way to one in another.
const otherWords=(mine,g)=>mine.lang===guideLang()&&!!g.lang&&g.lang!==mine.lang;
async function syncGuides(routeId=cloudRouteId,list=stops){
 if(!user||offline||!routeId||guidesBusy)return;guidesBusy=true;
 try{
  const {data,error}=await db.from('route_guides').select('place,guide').eq('route_id',routeId);if(error||!Array.isArray(data))return;
  const all=allGuides(),there=new Map();let fresh=false;
  data.forEach(row=>{const g=row?.guide&&shapeGuide(row.guide,String(row.place).split('|')[0]);if(!g?.rooms.length||!g.id)return;there.set(row.place,g);const mine=all[row.place];if(mine&&(mine.id===g.id||(mine.at||0)>g.at||otherWords(mine,g)))return;all[row.place]=g;fresh=true});
  if(fresh){localStorage.setItem('lw-guides',JSON.stringify(all));if(guideStop&&!guideAgain){showGuide();void checkGuide(guideStop)}else if(!guideStop&&!document.body.classList.contains('simple'))render()}
  if(!mayEdit())return;
  for(const key of new Set(list.map(placeKey))){
   const mine=all[key],theirs=there.get(key);if(!mine?.id||theirs&&(theirs.at>=mine.at||mine.shared&&otherWords(theirs,mine)))continue;
   const guide={...bareGuide(mine),...(mine.from?{from:mine.from}:{})};
   const saved=await db.rpc('save_route_guide',{p_route_id:routeId,p_place:key,p_guide:guide});if(saved.error)throw saved.error;
  }
 }catch(e){console.warn('The guide was not shared:',e)}finally{guidesBusy=false}
}
// The common stops of a trip: the first crew that makes a guide makes it for everybody. A guide of our own stays ours.
let tripSees=new Set(),tripGuidesBusy=false;
window.lwTripSees=key=>tripSees.has(key);
function bareGuide(g){const {seen,checked,from,own,due,...rest}=g;return {...rest,rooms:g.rooms.map(r=>({...r,items:r.items.map(({look,seen,...i})=>i)}))}}
async function syncTripGuides(){
 const id=savedMeta().trip?.id;if(!id||!user||offline||tripGuidesBusy)return;tripGuidesBusy=true;
 try{
  const {data,error}=await db.rpc('my_trip_guides',{p_trip:id});if(error||!Array.isArray(data)||savedMeta().trip?.id!==id)return;
  const all=allGuides(),there=new Map(),ours=new Set(),was=tripSees.size;let fresh=false;
  data.forEach(row=>{const g=row?.guide&&shapeGuide({...row.guide,from:row.mine?'':row.crew||'Another crew'},String(row.place).split('|')[0]);if(!g?.rooms.length||!g.id)return;there.set(row.place,{at:g.at,mine:!!row.mine});if(row.mine)ours.add(row.place);
   const mine=all[row.place];if(mine&&(mine.id===g.id||!mine.from&&!mine.shared&&!row.mine||(mine.at||0)>=g.at||otherWords(mine,g)))return;all[row.place]=g;fresh=true});
  if(fresh)localStorage.setItem('lw-guides',JSON.stringify(all));
  if(!trips.some(t=>t.id===id))await loadTrips();const trip=trips.find(t=>t.id===id);
  if(trip&&tripCrew(trip)?.speak)for(const s of stops.filter(s=>s.tripStop&&!s.tripOwn)){
   const key=placeKey(s),mine=all[key],other=there.get(key);if(!mine?.id||mine.from||mine.shared||ours.has(key)&&other.at>=mine.at||other&&!other.mine)continue;
   const saved=await db.rpc('save_trip_guide',{p_trip:id,p_place:key,p_guide:bareGuide(mine)});if(saved.error)console.warn('The guide was not shared with the trip:',saved.error);else if(saved.data)ours.add(key);
  }
  tripSees=ours;
  if(fresh||ours.size!==was){if(guideStop&&!guideAgain){const y=window.scrollY;showGuide();window.scrollTo(0,y);if(fresh)void checkGuide(guideStop)}else if(!guideStop)render()}
 }catch(e){console.warn('The guides of the trip were not read:',e)}finally{tripGuidesBusy=false}
}
// Audio of the places of the walk, and the addresses of files for an hour. The server decides what is published.
let noAudio=false;
window.lwAudioHere=async places=>{if(!featureOn('audio'))return [];if(!user||offline||noAudio)return null;const {data,error}=await db.rpc('audio_here',{p_places:places});if(error?.code==='PGRST202')noAudio=true;return error||!Array.isArray(data)?null:data};
// What guides made: open for guests too. null is no answer, and then it is asked again later.
const noTours=new Set(),askTours=async(name,args)=>{if(!featureOn('guide_discovery'))return /near|here|recommended/.test(name)?[]:null;if(offline||noTours.has(name))return null;try{const {data,error}=await db.rpc(name,args);if(error?.code==='PGRST202')noTours.add(name);return error?null:data}catch(e){return null}};
window.lwTours=async(city,near)=>{const list=await askTours('guide_tours_near',{p_city:city,p_lat:near?.lat??null,p_lon:near?.lon??null});return Array.isArray(list)?list:null};
window.lwTour=id=>askTours('guide_tour',{p_tour:id});
window.lwGuideProfile=id=>askTours('guide_profile',{p_creator:id});
window.lwGuideStory=id=>askTours('guide_story',{p_content:id});
window.lwGuideArea=(city,lang,near)=>askTours('guide_area',{p_city:city,p_lang:lang,p_lat:near?.lat??null,p_lon:near?.lon??null});
window.lwRecommended=async places=>{const list=await askTours('guide_recommended',{p_places:places});return Array.isArray(list)?list:null};
window.lwSignedIn=()=>!!user;
// A place for later goes to the ideas of the family. Empty when it is kept, otherwise what is wrong.
window.lwKeepIdea=async title=>{
 if(offline)return 'You need a connection for this.';if(!user)return 'Sign in first.';
 if(!familyId&&LW_CONFIG.guests){const {error}=await db.rpc('create_family',{p_name:'My walks'});if(!error)await loadFamily()} // as with the first walk that is saved
 if(!familyId)return 'Make your family in the menu first.';
 const {error}=await db.from('family_ideas').insert({family_id:familyId,proposed_by:user.id,title:title.slice(0,120)});if(error)return 'It could not be saved. Try again.';void window.lwLoadSuggestions?.();return '';
};
window.lwStories=async places=>{const list=await askTours('guide_here',{p_places:places});return Array.isArray(list)?list:null};
// The sound itself, for this page only. The storage asks the rule of the database each time.
window.lwAudioFile=async file=>{if(!user||offline||!featureOn('audio'))return '';try{const {data,error}=await db.storage.from('audio').download(file,{},{cache:'no-store'});return error||!data?'':URL.createObjectURL(data)}catch(e){return ''}};
window.lwShowKid=()=>showKid();
window.lwSyncGuides=async()=>{void window.lwSyncTickets();await syncTripGuides();await syncGuides();await window.lwSharedGuides()};
// ---- Guides of everybody: one for a place in each language. The first who needs it makes it, the others just read ----
// Only the number of the place on the map and the language go out, and the plain text of a guide made here.
let sharedBusy=false,sharedAgain=false;const sharedAsked=new Map();
window.lwSharedGuides=async()=>{
 if(!user||offline||document.body.classList.contains('simple'))return;if(sharedBusy){sharedAgain=true;return}sharedBusy=true;
 try{
  await window.lwSendPlaces();const osm=storedMap('lw-osm'),idOf=s=>osm[placeKey(s)]||'',lang=guideLang(),places=stops.filter(s=>idOf(s)&&!baseKind(s)&&!isMeal(s));
  const month=dayKey().slice(0,7),counted=storedMap('lw-counted'),add=[...new Set(places.map(idOf))].filter(id=>counted[id]!==month).slice(0,60);
  if(add.length){const {error}=await db.rpc('count_places',{p_osm:add});if(!error)add.forEach(id=>keepIn('lw-counted',id,month))}
  for(const key of storedList('lw-guides-to-share')){
   const g=allGuides()[key],id=osm[key],drop=()=>localStorage.setItem('lw-guides-to-share',JSON.stringify(storedList('lw-guides-to-share').filter(k=>k!==key)));if(!g||!g.own){drop();continue}if(!id)continue;
   const {error}=await db.rpc('share_place_guide',{p_osm:id,p_lang:g.lang||lang,p_guide:plainGuide(g)});if(error&&!error.code)break;drop();
  }
  const ask=[...new Set(places.filter(s=>wantsGuide(s)||guideOf(s).shared).map(idOf))].filter(id=>!(Date.now()-sharedAsked.get(id+lang)<HOUR));let came=0,fresh=false;
  for(let i=0;i<ask.length;i+=25){
   const ids=ask.slice(i,i+25),{data,error}=await db.rpc('place_guides_for',{p_osm:ids,p_lang:lang});if(error||!Array.isArray(data))break;ids.forEach(id=>sharedAsked.set(id+lang,Date.now()));
   for(const row of data)for(const s of places.filter(s=>idOf(s)===row.osm)){
    // An own guide is always newer than a shared one, so its time is counted from a small number.
    const mine=guideOf(s),day=Date.parse(row.made),g=row.guide&&day&&{...shapeGuide({...row.guide,id:row.osm+row.lang+Math.round(day/86400000).toString(36),lang:row.lang,shared:true,made:row.made,visit:'2000-01-01',at:Math.round(day/1000)},s.name),due:!!row.due};if(!g?.rooms.length)continue;
    if(mine?.id===g.id){if(!!mine.due!==g.due&&!storedList('lw-doubted').includes(g.id)){keepGuide(s,{...mine,due:g.due});fresh=true}continue}
    if(mine&&(mine.own||mine.lang===lang&&(g.lang!==lang||!mine.shared)||!mine.lang||!mine.shared&&g.lang!==lang))continue;
    const seen=new Set((mine?.rooms||[]).flatMap(r=>r.items).filter(x=>x.seen).map(x=>x.name));g.rooms.forEach(r=>r.items.forEach(x=>{x.seen=seen.has(x.name)}));keepGuide(s,g);fresh=true;if(!mine)came++;
   }
  }
  if(!fresh)return;if(came){guidesSaid=(came===1?'1 guide is ready':came+' guides are ready')+', made by visitors before you.';guidesNews=guidesNow()}
  if(guideStop){if(!guideAgain){const y=window.scrollY;showGuide();window.scrollTo(0,y);void checkGuide(guideStop)}}else if(!editForm)render();
  void syncGuides();
 }catch(e){console.warn('The guides of other visitors were not read:',e)}finally{sharedBusy=false;if(sharedAgain){sharedAgain=false;void window.lwSharedGuides()}}
};
window.lwDoubtGuide=async s=>{
 const g=guideOf(s),id=storedMap('lw-osm')[placeKey(s)];if(!g?.shared||!id||!user||offline)return false;
 try{const {error}=await db.rpc('doubt_place_guide',{p_osm:id,p_lang:g.lang});return !error}catch(e){return false}
};
// ---- Tickets go with the walk too, but only to those who may see them. The phone keeps a copy, so the code opens without a connection ----
window.lwWalkIds=()=>({route:cloudRouteId,trip:savedMeta().trip?.id||null});
let ticketsBusy=false,ticketsNext=false;
const b64=blob=>new Promise((done,fail)=>{const r=new FileReader();r.onload=()=>done(String(r.result).split(',')[1]||'');r.onerror=()=>fail(r.error);r.readAsDataURL(blob)});
// The size stays the same, because the places of the codes are counted in its dots.
async function smallPicture(blob){if(blob.size<950000&&blob.type==='image/jpeg')return b64(blob);const i=await pictureOf(blob),c=canvasOf(i.naturalWidth,i.naturalHeight);c.getContext('2d').drawImage(i,0,0);for(const q of[.8,.6,.4]){const less=await new Promise(done=>c.toBlob(done,'image/jpeg',q));if(less&&less.size<1000000)return b64(less)}throw Error('The picture is too large.')}
const refused=e=>!!e?.code&&!/^(5|08|57|53)/.test(e.code)&&e.code!=='PGRST301'&&e.code!=='PGRST202'; // said no, not simply out of reach
window.lwSyncTickets=async()=>{
 if(!user||offline||!navigator.onLine)return;if(ticketsBusy){ticketsNext=true;return}ticketsBusy=true;const me=user.id;
 try{
  await ticketsLoaded;
  for(const id of readList('lw-tickets-gone')){const {error}=await db.rpc('drop_walk_ticket',{p_id:id});if(error&&!refused(error))throw error;localStorage.setItem('lw-tickets-gone',JSON.stringify(readList('lw-tickets-gone').filter(x=>x!==id)))}
  const at=window.lwWalkIds();
  for(const f of ticketFiles.filter(f=>f.owner===me&&f.cloud&&f.mine!==false)){
   const same=f.trip?f.trip===at.trip:f.route&&f.route===at.route,soon=addDays(dayKey(),7),goal=same?ticketUntil():null,until=goal&&goal>soon?goal:f.until||null;
   if(f.send){const {data,error}=await db.rpc('add_walk_ticket',{p_id:f.cloud,p_place:f.for,p_name:f.name.slice(0,200),p_city:(f.city||'').slice(0,120),p_codes:f.codes.map(({x,y,w,h})=>({x:Math.round(x),y:Math.round(y),w:Math.round(w),h:Math.round(h)})),p_marks:f.marks||{},p_picture:await smallPicture(f.blob),p_seen:f.seen,p_route:f.route||null,p_trip:f.trip||null,p_until:until});
    if(error){if(!refused(error))throw error;console.warn('The ticket stays on this phone:',error);delete f.send;f.cloud='';f.seen='me'}else{delete f.send;delete f.todo;delete f.move;f.seen=data||f.seen;f.until=until}await putTicketFile(f)}
   else if(f.move||until&&until!==f.until){const {data,error}=await db.rpc('set_walk_ticket',{p_id:f.cloud,p_seen:f.seen,p_route:f.route||null,p_trip:f.trip||null,p_until:until});if(error&&!refused(error))throw error;delete f.move;f.until=until;if(!error)f.seen=data||f.seen;await putTicketFile(f)}
  }
  for(const f of ticketFiles.filter(f=>f.owner===me&&f.cloud&&f.todo))for(const [i,t] of Object.entries(f.todo)){
   const {error}=await db.rpc('mark_walk_ticket',{p_id:f.cloud,p_code:Number(i),p_who:'who' in t?t.who||'':null,p_used:'used' in t?!!t.used:null});if(error&&!refused(error))throw error;if(f.todo?.[i]===t){delete f.todo[i];if(!Object.keys(f.todo).length)delete f.todo}await putTicketFile(f)}
  const {data,error}=await db.rpc('my_walk_tickets',{p_route:at.trip?null:at.route,p_trip:at.trip});if(error||!Array.isArray(data)||user?.id!==me)return;
  let fresh=false;const there=new Set(data.map(t=>t.id)),gone=readList('lw-tickets-gone');
  for(const f of ticketFiles.filter(f=>f.owner===me&&f.cloud&&!f.send&&!there.has(f.cloud)&&(f.mine!==false||(at.trip?f.trip===at.trip:!!at.route&&f.route===at.route)))){await ticketStore('readwrite',s=>s.delete(f.id));ticketFiles=ticketFiles.filter(x=>x!==f);fresh=true}
  for(const t of data){
   if(gone.includes(t.id))continue;let f=ticketFiles.find(f=>f.cloud===t.id&&f.owner===me);
   if(!f){const pic=await db.rpc('walk_ticket_picture',{p_id:t.id});if(pic.error||typeof pic.data!=='string')continue;const raw=atob(pic.data),bytes=Uint8Array.from(raw,c=>c.charCodeAt(0));
    f={id:'c'+t.id,cloud:t.id,at:Number(t.at)||Date.now(),owner:me,mine:!!t.mine,for:String(t.place),name:plain(t.name).slice(0,200),city:plain(t.city||''),blob:new Blob([bytes],{type:'image/jpeg'}),codes:(Array.isArray(t.codes)?t.codes:[]).filter(c=>['x','y','w','h'].every(k=>Number.isFinite(c?.[k]))&&c.w>0&&c.h>0)};
    const set=ticketsOf();if(set?.places[f.for]&&!set.paid?.[f.for]&&!t.mine){set.paid={...set.paid,[f.for]:true};localStorage.setItem('lw-tickets',JSON.stringify(set))}fresh=true}
   const marks=t.marks&&typeof t.marks==='object'?t.marks:{};for(const [i,todo] of Object.entries(f.todo||{}))marks[i]={...marks[i],...('who' in todo?{who:todo.who}:{}),...('used' in todo?{used:todo.used?f.marks?.[i]?.used||Date.now():0}:{})};
   const next={...f,seen:f.move?f.seen:t.seen,trip:t.trip||null,route:t.route||null,until:t.until,marks};if(JSON.stringify([f.seen,f.trip,f.route,f.marks])!==JSON.stringify([next.seen,next.trip,next.route,next.marks]))fresh=true;await putTicketFile(next);
  }
  if(fresh){ticketFiles.sort((a,b)=>a.at-b.at);const sheet=document.getElementById('codeSheet');if(sheet.open)sheet.tell?.();if(openedDrop()?.id==='ticketsSheet'&&!ticketDraft&&!ticketsHave&&!document.activeElement?.matches?.('#ticketsCard input,#ticketsCard textarea,#ticketsCard select'))showTickets();render();showReady()}
 }catch(e){console.warn('The tickets were not brought up to date:',e)}finally{ticketsBusy=false;if(ticketsNext){ticketsNext=false;void window.lwSyncTickets()}}
};
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')void window.lwSyncTickets()});window.addEventListener('online',()=>setTimeout(()=>void window.lwSyncTickets(),1500));
window.lwLoadCloud=async()=>{
 const id=el('cloudRouteSelect').value;
 if(!id){status('Select a route from the list.');return}
 status('Loading route…');
 const [{data:route,error:re},{data:stops,error:se}]=await Promise.all([
  db.from('routes').select('id,title,city,travel_date,start_time,travel_mode').eq('id',id).single(),
  db.from('route_stops').select('*').eq('route_id',id).order('position')
 ]);
 if(re||se){status('Loading error: '+(re||se).message);return}
 const next=stops.map(s=>({id:s.id,name:s.name,address:s.address,lat:s.latitude,lon:s.longitude,arrivalTime:s.arrival_time||'',visitMinutes:s.visit_minutes||'',openingHours:s.opening_hours||'',hoursSource:s.hours_source||'',notes:s.notes||'',...(s.place_kind?{kind:s.place_kind}:{}),visited:!!s.visited,skip:s.visited?'':s.skip_status||'',fixed:!!s.time_fixed,slack:s.late_ok_minutes??10,actualArrivalAt:s.actual_arrival_at||'',actualDepartureAt:s.actual_departure_at||''}));
 // The split into days is optional: the route still opens when it cannot be read.
 let days=[];
 try{
  const {data:rows,error}=await db.from('route_days').select('id,day_number,travel_date,start_time,time_budget_minutes').eq('route_id',id).order('day_number');if(error)throw error;
  if(rows?.length>1){
   const {data:links,error:le}=await db.from('route_day_stops').select('day_id,stop_id,position').in('day_id',rows.map(d=>d.id)).order('position');if(le)throw le;
   days=rows.map((d,i)=>({n:i+1,id:d.id,date:String(d.travel_date||'').slice(0,10),startTime:String(d.start_time||'10:00').slice(0,5),budget:d.time_budget_minutes||480}));
   next.forEach(s=>{const link=(links||[]).find(l=>l.stop_id===s.id);s.day=link?days.find(d=>d.id===link.day_id).n:1;});
   next.sort((a,b)=>a.day-b.day);days.forEach(d=>delete d.id);
  }
 }catch(e){console.warn('Days were not loaded:',e);days=[];next.forEach(s=>{delete s.day});}
 if(days.length)localStorage.setItem('lw-days',JSON.stringify(days));else localStorage.removeItem('lw-days');
 localStorage.removeItem('lw-day-view');localStorage.removeItem('lw-days-cleared');
 localStorage.removeItem('lw-extras');localStorage.setItem('lw-previous-stops',localStorage.getItem('lw-stops')||'[]');
 localStorage.setItem('lw-stops',JSON.stringify(next));
 localStorage.setItem('lw-route-meta',JSON.stringify({title:route.title,city:route.city||'',date:String(route.travel_date||'').slice(0,10),startTime:route.start_time||'',travelMode:route.travel_mode||'walking'}));
 {['lw-plan','lw-plan-wish','lw-save-key'].forEach(k=>localStorage.removeItem(k));const {data}=await db.from('route_plans').select('data').eq('route_id',id).maybeSingle();if(data?.data?.ask){localStorage.setItem('lw-plan',JSON.stringify({ask:data.data.ask}));const g=data.data.ask.v===2&&data.data.ask.group;if(g&&!localStorage.getItem('lw-ticket-group'))localStorage.setItem('lw-ticket-group',JSON.stringify(g))}}
 cloudRouteId=id;localStorage.setItem('lw-cloud-route-id',id);localStorage.setItem('lw-screen','route');
 el('cloudRouteTitle').value=route.title||'';
 markSaved('opened');
 location.reload();return true;
};
// Before another walk takes its place: save, do not save, or stay. True when the other one may be opened.
window.lwMayReplace=async()=>{
 if(!hasUnsaved())return true;const box=el('askSave');if(box.open)return false;
 const able=!!user&&!!familyId&&mayEdit()||LW_CONFIG.guests&&maySaveHere(),yes=el('askSaveYes'),no=el('askSaveNo'),cancel=el('askSaveCancel'),said=el('askSaveSaid');
 el('askSaveTitle').textContent=able?'Save “'+openName()+'” first?':'Leave “'+openName()+'”?';
 el('askSaveText').textContent=able?cloudRouteId?'It has changes that are not saved.':user?'It is only on this phone so far.':'It is only on this phone, and a phone keeps one walk. To keep it, sign in and save it. Otherwise the new one takes its place.':'It has changes that cannot be saved'+(user&&familyId?': only the family owner and admins save.':' until you sign in.');
 yes.hidden=!able;no.textContent=able?'Don’t save':'Leave without saving';said.textContent='';yes.textContent='Save';[yes,no,cancel].forEach(b=>b.disabled=false);
 return new Promise(done=>{
  const end=answer=>{box.onclose=null;if(box.open)box.close();done(answer)};/* the browser tells of the last closing a little later, when this question may already be open */box.onclose=()=>{if(!box.open)end(false)};box.oncancel=e=>{if(yes.disabled)e.preventDefault()};
  no.onclick=()=>end(true);cancel.onclick=()=>end(false);
  yes.onclick=async()=>{[yes,no,cancel].forEach(b=>b.disabled=true);yes.textContent='Saving…';await window.lwSaveCloud(true);if(!hasUnsaved())return end(true);
   said.textContent=el('cloudActionFeedback').textContent||'Could not save it. Check your connection.';yes.textContent='Try again';[yes,no,cancel].forEach(b=>b.disabled=false)};
  box.showModal();
 });
};
window.lwDetachCloudRoute=(keepPlan=false)=>{
 if(!keepPlan)['lw-plan','lw-plan-wish'].forEach(k=>localStorage.removeItem(k));localStorage.removeItem('lw-save-key');
 cloudRouteId=null;localStorage.removeItem('lw-cloud-route-id');
 el('cloudRouteTitle').value='';
 showSaveState();
};
// An empty route. The previous one stays in the list, and a last copy stays on this device.
window.lwNewRoute=async()=>{
 if(!await window.lwMayReplace())return;
 localStorage.removeItem('lw-extras');localStorage.setItem('lw-previous-stops',JSON.stringify(stops));localStorage.setItem('lw-route-meta','{}');
 stops=[];setDays([]);window.lwDetachCloudRoute();save();el('cloudActionFeedback').textContent='';
 startOwn=false;window.lwShowScreen('route');return true;
};
window.lwCopyRoute=async()=>{
 const id=cloudRouteId,title=openName();if(!id)return;localStorage.removeItem('lw-save-key');
 cloudRouteId=null;localStorage.removeItem('lw-cloud-route-id');el('cloudRouteTitle').value=title+' (copy)';
 await window.lwSaveCloud();
 // Not saved: the original stays open.
 if(!cloudRouteId){cloudRouteId=id;localStorage.setItem('lw-cloud-route-id',id);el('cloudRouteTitle').value=title;showSaveState();}
};
let applyingSession=false;
// Opens the app with the locally saved route when the session cannot be checked.
function openOffline(){
 offline=true;user=rememberedUser();
 document.body.classList.add('authenticated');
 el('loginGoogle').disabled=true;
 window.lwActivateApp();authUI();
 status('No connection. Your saved routes will load when you are back online.');
 if(tripToken())void openTripInvite();
}
// The money belongs to the account, so another phone knows it too. A new account takes it from the phone it signed up on.
let moneySent='';
// The language of the guides belongs to the account too, once it was chosen.
window.lwKeepLanguage=async chosen=>{
 if(!user)return;if(chosen)localStorage.setItem('lw-language-new',user.id);
 const theirs=user.user_metadata?.guide_language,own=localStorage.getItem('lw-language'),of=localStorage.getItem('lw-language-of');
 if(localStorage.getItem('lw-language-new')!==user.id){if(LANGUAGES.includes(theirs))localStorage.setItem('lw-language',theirs);else if(of&&of!==user.id)localStorage.removeItem('lw-language');localStorage.setItem('lw-language-of',user.id);if(localStorage.getItem('lw-language')!==own)languageChanged();return}
 localStorage.setItem('lw-language-of',user.id);if(!navigator.onLine||!own)return;
 try{const {error}=await db.auth.updateUser({data:{guide_language:own}});if(error)throw error;if(localStorage.getItem('lw-language')===own)localStorage.removeItem('lw-language-new')}catch(e){/* next time */}
};
window.lwKeepCurrency=async chosen=>{
 if(!user)return;if(chosen)localStorage.setItem('lw-currency-new',user.id);
 const good=v=>/^[A-Z]{3}$/.test(v||''),theirs=user.user_metadata?.home_currency,before=localStorage.getItem('lw-currency'),of=localStorage.getItem('lw-currency-of'),fresh=localStorage.getItem('lw-currency-new')===user.id;
 if(!fresh&&good(theirs))localStorage.setItem('lw-currency',theirs);else if(!fresh&&of&&of!==user.id)localStorage.removeItem('lw-currency');
 localStorage.setItem('lw-currency-of',user.id);const own=homeCurrency();if(own!==before)moneyChanged();if(!own||own===theirs){if(own===theirs)localStorage.removeItem('lw-currency-new');return}
 if(!navigator.onLine||moneySent===user.id+own)return;moneySent=user.id+own;
 try{const {error}=await db.auth.updateUser({data:{home_currency:own}});if(error)throw error;if(localStorage.getItem('lw-currency')===own)localStorage.removeItem('lw-currency-new')}catch(e){moneySent=''}
};
async function applySession(session){
 if(applyingSession)return;
 // No session, but the user is still remembered: the check failed, the user did not sign out.
 if(!session&&rememberedUser()){openOffline();return}
 offline=false;
 applyingSession=true;
 let inviteError='';
 try{
  user=session?.user||null;
  if(user&&inviteToken&&!window.lwInviteConsumed){
   window.lwInviteConsumed=true;
   const {data:joined,error:joinError}=await db.rpc('accept_family_invite',{p_token:inviteToken});
   if(joinError)inviteError='Could not accept invitation: '+joinError.message;
   else familyId=joined;
   // Keep the token only when the server was not reached, so it can be retried.
   if(!joinError||joinError.code){localStorage.removeItem('lw-pending-invite');history.replaceState({},'',window.location.origin+window.location.pathname);}
  }
  document.body.classList.toggle('authenticated',!!user||LW_CONFIG.guests);
  el('loginGoogle').disabled=!!user;
  if(user){
   loginStatus('Signed in. Loading the app…');countAccount(user);
   window.lwActivateApp();void window.lwKeepCurrency();void window.lwKeepLanguage();
   await loadFamily();
   comeBack();goWayBack();
   // Google took the page away in the middle of a save: it goes on by itself.
   {const at=Number(localStorage.getItem('lw-save-after'));localStorage.removeItem('lw-save-after');if(at&&Date.now()-at<30*MIN&&stops.length&&!cloudRouteId)void saveFirst()}
   loginStatus('Signed in.');void loadFlags();
   if(inviteError)alert(inviteError);
   await pickUpCopy();await pickUpTrip();await finishIdea();resumeFit();if(!document.body.classList.contains('simple')){resumeGuide();resumeTickets();void lwSyncGuides()}
  }else{
   familyId=null;familyRole=null;
   if(LW_CONFIG.guests){document.body.classList.add('authenticated');window.lwActivateApp()}
   authUI();void loadFlags();
   if(LW_CONFIG.guests&&inviteToken&&!window.lwInviteConsumed)void askSignIn('You are invited to a family','Sign in with the Google account the invitation was sent to.');
   loginStatus(inviteToken&&!window.lwInviteConsumed?'You have a family invitation. Sign in with the Google account it was sent to.':'Sign in with Google to use Any Walks.');
  }
 }catch(error){
  console.error('Session setup failed:',error);
  if(user){
   document.body.classList.add('authenticated');
   window.lwActivateApp();
   loginStatus('Signed in, but data could not be loaded: '+(error?.message||String(error)));
  }else{
   loginStatus('Could not finish signing in: '+(error?.message||String(error)));
  }
 }finally{
  applyingSession=false;
  if(user&&tripToken())void openTripInvite();
 }
}
window.addEventListener('online',async()=>{
 const {data}=await db.auth.getSession();
 if(data.session)await applySession(data.session);
});
db.auth.onAuthStateChange((_event,session)=>{
 if(_event==='USER_UPDATED'){if(session?.user&&session.user.id===user?.id)user=session.user;return} // only our own money setting changes the user
 setTimeout(()=>{
  void applySession(session);
 },0);
});




window.lwPersistDayPlan=async(days)=>{
 if(!user||!cloudRouteId)throw new Error('Save the walk first.');
 const stopIds=await resolveStopIds(cloudRouteId,stops);
 if(days.some(day=>day.stopIndexes.some(idx=>!stopIds[idx])))throw new Error('Save your route changes first, then save the plan.');
 const payload=days.map(day=>({
  day_number:day.dayNumber,travel_date:day.date||null,title:day.title||('Day '+day.dayNumber),
  start_time:day.startTime||'10:00',end_time:day.endTime||'18:00',time_budget_minutes:day.timeBudgetMinutes||480,
  stops:day.stopIndexes.map((idx,position)=>({stop_id:stopIds[idx],position,planned_arrival:day.arrivals?.[position]||null,status:'planned'}))
 }));
 const {data,error}=await db.rpc('replace_route_day_plan',{p_route_id:cloudRouteId,p_days:payload});
 if(error)throw error;
 return data===true;
};
// Google returns to a fixed URL without the invitation, so keep the token until it is used. Links sent before 127 have it after ?invite=.
const hashInvite=()=>location.hash.match(/^#invite=([\w-]+)$/)?.[1]||'';
const urlInvite=hashInvite()||new URLSearchParams(window.location.search).get('invite');
if(urlInvite){localStorage.setItem('lw-pending-invite',urlInvite);history.replaceState({},'',location.origin+location.pathname);}
window.addEventListener('hashchange',()=>{if(hashInvite())location.reload()});
const inviteToken=urlInvite||localStorage.getItem('lw-pending-invite');
if(!navigator.onLine&&rememberedUser())openOffline();
let authResult;
try{
 authResult=await Promise.race([
  db.auth.getSession(),
  new Promise((_,reject)=>setTimeout(()=>reject(new Error('Google sign-in check timed out. Check your connection and refresh the page.')),12000))
 ]);
}catch(authError){
 if(rememberedUser()){openOffline();return;}
 if(LW_CONFIG.guests){await applySession(null);return}
 loginStatus('Could not check sign-in: '+authError.message);
 const signIn=el('googleSignIn');if(signIn)signIn.style.display='block';
 const button=el('loginGoogle');if(button)button.disabled=false;
 throw authError;
}
const {data:{session},error:sessionError}=authResult;
if(sessionError)loginStatus('Could not check session: '+sessionError.message);
await applySession(session);
})().catch(error=>{console.error("Startup failed:",error);const s=document.getElementById("loginStatus");if(s)s.textContent="Could not start sign-in: "+(error?.message||error);const b=document.getElementById("loginGoogle");if(b)b.disabled=false;});
