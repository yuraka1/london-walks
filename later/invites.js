// ---- Private invitations to a trip ----
// Each link works once, for one person, and never by itself: whoever opens it asks, and the organiser says yes. Before signing in the page shows
// only what the organiser allowed. A link is known to this page only until it is left; the server keeps no readable copy. docs/INVITE_SCREENS.md
// kit: what the trips in cloud.js lend: db, call, make, button, who (the form "Who comes with you?"), user, role, name, reload, redraw, leave.
function tripInvites(kit){
 const {db,call,make,button}=kit,day=d=>new Date(d).toLocaleDateString('en-GB',{day:'numeric',month:'long'});
 let ready=false,absent=false,lists={},asked=[],form=null,made=null,place=null,said='',pastOpen=false;
 // Not there yet, or closed again by the way back of docs/RUNBOOK.md.
 const missing=e=>/^(PGRST202|42883|42501)$/.test(e?.code||'')||/does not exist|Could not find the function|permission denied for function/i.test(e?.message||'');
 const words=e=>navigator.onLine===false?'You need a connection for this.':e?.message||String(e);
 // ---- reading ----
 async function load(trips){
  if(absent)return;const mine=await db.rpc('my_requests');if(mine.error){if(missing(mine.error)){absent=true;ready=false;asked=[];lists={}}return}
  ready=true;asked=Array.isArray(mine.data)?mine.data:[];
  const own=trips.filter(t=>t.mine==='in'&&t.status==='open'&&(t.run||(t.crews||[]).some(c=>c.can_invite))),found=await Promise.all(own.map(t=>db.rpc('my_trip_invites',{p_trip:t.id})));
  lists=Object.fromEntries(own.map((t,i)=>[t.id,found[i].error?lists[t.id]||[]:found[i].data||[]]));
 }
 const redraw=(text='')=>{said=text;kit.redraw()};
 const act=run=>async()=>{try{said=await run()||''}catch(e){said=words(e)}await kit.reload()};
 const tick=(text,on,run)=>{const l=make('label','idea-tick'),i=make('input');i.type='checkbox';i.checked=!!on;i.onchange=()=>void run(i.checked,i);l.append(i,make('span','',text));return l};
 // ---- where the trip goes: its town and its time zone. The days of an invitation are counted there, never by the clock of a phone. ----
 const zonesOf=code=>{try{const land=new Intl.Locale('und',{region:code});return [...(land.getTimeZones?.()||land.timeZones||[])]}catch(e){return []}};
 const allZones=()=>{try{return Intl.supportedValuesOf('timeZone')}catch(e){return ['UTC']}};
 const zoneName=z=>z.split('/').pop().replace(/_/g,' '),zoneNow=z=>{try{return zoneName(z)+', now '+new Date().toLocaleTimeString('en-GB',{timeZone:z,hour:'2-digit',minute:'2-digit'})}catch(e){return zoneName(z)}};
 function placePart(t){
  const dated=!!(t.from||t.to),box=make('div','invite-place');
  if(!t.run)return dated&&!t.zone?[make('div','note','The organiser has to say first where the trip goes.')]:[];
  if(place?.trip!==t.id){
   if(t.zone||!dated&&t.city){const line=make('div','note',[t.city,t.zone&&'Times are for '+zoneName(t.zone)+'.'].filter(Boolean).join('. ')),change=button('Change the place','link quiet',async()=>{place={trip:t.id,text:t.city||'',list:null,zones:null,said:''};redraw()});return [line,change]}
   if(!dated)return [button('Add the town of the trip','link',async()=>{place={trip:t.id,text:'',list:null,zones:null,said:''};redraw()})];
   place={trip:t.id,text:t.city||'',list:null,zones:null,said:''};
  }
  const p=place,ask=make('form','how-field'),label=make('label'),input=make('input'),find=make('button','secondary','Find'),list=make('div','idea-options'),told=make('div','note',p.said);
  const keep=async(city,zone)=>{try{await call('set_trip_place',{p_trip:t.id,p_city:city,p_zone:zone});place=null;said=''}catch(e){if(place)place.said=words(e)}await kit.reload()};
  label.htmlFor=input.id='invitePlace';label.append(make('b','','Where does the trip go?'));input.maxLength=80;input.value=p.text;input.placeholder='e.g. Prague';input.oninput=()=>{p.text=input.value};told.setAttribute('role','status');ask.append(input,find);
  ask.onsubmit=async e=>{e.preventDefault();const text=input.value.trim();if(text.length<2)return;p.said='Looking…';p.list=p.zones=null;redraw();try{p.list=await findTowns(text);p.said=p.list.length?'':'“'+text+'” was not found. Check the spelling, or try a bigger town nearby.'}catch(x){p.said='The map does not answer now. Try again in a minute.'}if(place===p)redraw()};
  const choose=(text,about,run)=>{const b=button('','how-option',run),line=make('span','',text);if(about)line.append(make('small','',about));b.append(line);return b};
  if(p.zones){list.append(make('b','','Which time is it in '+p.city+'?'),...(p.zones.length>12?[(()=>{const s=make('select');s.id='inviteZone';s.setAttribute('aria-label','Time zone');s.append(new Option('Choose',''),...p.zones.map(z=>new Option(z.replace(/_/g,' '),z)));s.onchange=()=>{if(s.value)void keep(p.city,s.value)};return s})()]:p.zones.map(z=>choose(zoneNow(z),'',()=>keep(p.city,z)))))}
  else (p.list||[]).forEach(f=>list.append(choose(f.name,f.about,async()=>{const zones=zonesOf(f.cc);if(zones.length===1)return keep(f.name,zones[0]);p.city=f.name;p.zones=zones.length?zones:allZones();redraw()})));
  box.append(label,ask,list,told);if(t.zone||!dated)box.append(button('Cancel','link quiet',async()=>{place=null;redraw()}));return [box];
 }
 // ---- making: several at once, each for one person ----
 const PROBLEM={zone:'Say first where the trip goes.',family_crew:'A family cannot take somebody into its crew. Invite them as a new crew.',too_many:'There are 20 open invitations already. Turn some off first.',over:'The trip is over, so nobody can be invited.',waiting:'Open the trip to friends first.'};
 function makePart(t,crew){
  if((t.from||t.to)&&!t.zone)return [];
  if(made?.trip===t.id){
   const box=make('div','invite-made'),note=make('div','note');note.setAttribute('role','status');box.append(make('b','',made.list.length===1?'The invitation is ready':made.list.length+' invitations are ready'));
   made.list.forEach(i=>{const row=make('div','trip-crew'),name=make('div');name.append(make('span','trip-name',i.label||'Invitation'),...(i.sent?[make('small','','Sent or copied')]:[]));const go=button(navigator.share?'Send':'Copy the link','',async()=>{if(await send(t,i,note)){i.sent=true;go.textContent=navigator.share?'Send again':'Copy again'}});go.setAttribute('aria-label',go.textContent+(i.label?': '+i.label:''));row.append(name,go);box.append(row)});
   box.append(make('div','note','Each link works once, for one person. It can be shown only now. If it gets lost, turn it off and make a new one.'),note,button('Done','secondary',async()=>{made=null;redraw()}));return [box];
  }
  if(form?.crew!==crew.id)return [button('Invite someone','',async()=>{form={crew:crew.id,kind:crew.family?'new':'crew',names:[''],show:false,name:kit.name()};redraw();document.getElementById('inviteName0')?.focus()})];
  const f=form,box=make('div','trip-form'),note=make('div','note',f.said);note.setAttribute('role','status');
  if(crew.family)box.append(make('div','','Each person or family you invite comes as a crew of its own.'));
  else{const row=make('div','row finish-mode');row.setAttribute('role','group');row.setAttribute('aria-label','What the invitation is for');[['crew','Join my crew'],['new','Start a new crew']].forEach(([k,text])=>{const b=make('button','',text);b.type='button';b.setAttribute('aria-pressed',String(f.kind===k));b.onclick=()=>{f.kind=k;redraw()};row.append(b)});box.append(row)}
  f.names.forEach((v,i)=>{const label=make('label'),input=make('input');input.id='inviteName'+i;label.htmlFor=input.id;label.append(make('b','','For whom'+(f.names.length>1?' ('+(i+1)+')':'')),document.createTextNode(' (only you see it)'));input.maxLength=60;input.value=v;input.placeholder='e.g. Anna';input.oninput=()=>{f.names[i]=input.value};box.append(label,input)});
  if(f.names.length<10)box.append(button('＋ Add another','link',async()=>{f.names.push('');redraw();document.getElementById('inviteName'+(f.names.length-1))?.focus()}));
  const seen=make('fieldset','invite-seen');seen.append(make('legend','','What they see before they sign in'));
  if(t.run)[['preview_title','The name of the trip',t.preview_title],...(t.city?[['preview_city','The town',t.preview_city]]:[])].forEach(([key,text,on])=>seen.append(tick(text,on,async(yes,input)=>{t[key]=yes;try{await call('set_trip_preview',{p_trip:t.id,p_title:!!t.preview_title,p_city:!!t.preview_city})}catch(e){t[key]=!yes;input.checked=!yes;note.textContent=words(e)}})));
  seen.append(tick('My name',f.show,yes=>{f.show=yes;redraw()}));
  if(f.show){const label=make('label','','Name to show'),input=make('input');input.id='inviteShown';label.htmlFor=input.id;input.maxLength=60;input.value=f.name;input.oninput=()=>{f.name=input.value};seen.append(label,input)}
  seen.append(make('div','note','Without a tick they see only that somebody invites them to a trip.'));box.append(seen);
  box.append(button(f.names.length>1?'Make '+f.names.length+' invitations':'Make the invitation','',async b=>{
   const shown=f.show?f.name.trim():'';if(f.show&&!shown){f.said='Write the name to show, or take the tick out.';return redraw()}b.textContent='Making…';
   try{const r=await call('make_invites',{p_crew:crew.id,p_kind:f.kind,p_list:f.names.map(n=>({label:n.trim()||null,shown_name:shown||null}))});if(r?.problem){f.said=PROBLEM[r.problem]||'This did not work. Try again.';return redraw()}made={trip:t.id,by:shown,list:r.invites};form=null;said=''}catch(e){f.said=words(e);return redraw()}
   await kit.reload();
  }),note,button('Cancel','link quiet',async()=>{form=null;redraw()}));return [box];
 }
 // The message beside a link says nothing that the page itself would not show without signing in.
 async function send(t,i,note){
  const url=location.origin+location.pathname+'#trip='+i.token,text=(made?.by?made.by+' invites you to ':'You’re invited to ')+(t.preview_title?'“'+t.title+'”':'join a trip')+(t.preview_city&&t.city?', '+t.city:'')+'. The link works once, for you only.';
  if(navigator.share){try{await navigator.share({title:'An invitation',text,url});return true}catch(e){if(e?.name==='AbortError')return false}}
  else if(copyNow(url)){note.textContent='Link copied'+(i.label?' for '+i.label:'')+'.';return true}
  else try{await navigator.clipboard.writeText(url);note.textContent='Link copied'+(i.label?' for '+i.label:'')+'.';return true}catch(e){}
  note.textContent=url;return false;
 }
 // ---- what was made ----
 const STATE={open:i=>'Not used yet. Works until '+day(i.until),pending:i=>i.name+' asks to join',approved:i=>i.name+' is in',declined:i=>i.name+': the answer was no',withdrawn:i=>i.name+' took the request back',closed:i=>i.name+' is not in the trip any more',expired:i=>i.name?i.name+': not answered in time':'Ended, nobody used it',off:()=>'Turned off',used:()=>'Used'};
 function listPart(t){
  const all=lists[t.id]||[];if(!all.length)return [];
  const box=make('div','invite-list'),open=all.filter(i=>i.state==='open'),now=all.filter(i=>i.state==='open'||i.state==='pending'),past=all.filter(i=>!now.includes(i));
  const row=i=>{const line=make('div','trip-crew'),name=make('div'),crew=(t.crews||[]).find(c=>c.id===i.crew);name.append(make('span','trip-name',i.label||i.name||'Invitation'),make('small','',(STATE[i.state]?.(i)||'')+(crew&&!crew.mine?' · from '+crew.name:'')));line.append(name);
   if(i.state==='open'){const off=button('Turn off','link quiet',async()=>{if(confirm('Turn off the invitation'+(i.label?' for '+i.label:'')+'? The link stops working at once.'))await act(async()=>await call('revoke_invite',{p_invite:i.id})?'The invitation is off.':'It was used a moment ago. Say no to the request instead.')()});off.setAttribute('aria-label','Turn off: '+(i.label||'invitation'));line.append(off)}
   else if(i.request&&i.state!=='pending')line.append(button('Hide','link quiet',act(async()=>{await call('hide_request',{p_request:i.request})})));return line};
  if(now.length)box.append(make('b','','Invitations'),...now.map(row));
  if(t.run&&open.length>1)box.append(button('Turn off all '+open.length,'link quiet',async()=>{if(confirm('Turn off all '+open.length+' open invitations of “'+t.title+'”? Requests that were already made stay.'))await act(async()=>{const n=await call('revoke_trip_invites',{p_trip:t.id});return n+(n===1?' invitation is off.':' invitations are off.')})()}));
  if(past.length){const more=make('details','trip-crews');more.append(make('summary','','Earlier invitations ('+past.length+')'),...past.map(row));more.open=pastOpen;more.ontoggle=()=>{if(more.isConnected)pastOpen=more.open};box.append(more)}
  return [box];
 }
 // The captain says who else of the crew may invite. What the captain before had allowed waits for the new one.
 function membersPart(crew){
  const may=(crew.members||[]).filter(m=>m.may);if(!may.length)return [];const box=make('div','invite-members'),waits=may.filter(m=>m.waits);box.append(make('b','','Who else of your crew may invite?'));
  may.forEach(m=>box.append(tick(m.name,m.can_invite,(yes,i)=>{i.disabled=true;void act(async()=>{await call('set_can_invite',{p_crew:crew.id,p_user:m.user_id,p_yes:yes})})()})));
  if(waits.length)box.append(make('div','note','The captain before had allowed: '+waits.map(m=>m.name).join(', ')+'.'),button('Let them go on','secondary',act(async()=>{await call('confirm_invite_delegates',{p_crew:crew.id})})));return [box];
 }
 // All of it, for the card of a trip.
 function box(t){
  const crew=(t.crews||[]).find(c=>c.mine&&c.can_invite),parts=[];if(!ready||t.status!=='open'||!crew&&!t.run)return parts;
  const over=(t.to||t.from)&&(t.to||t.from)<dayKey();if(crew&&!over)parts.push(...placePart(t),...makePart(t,crew));
  parts.push(...listPart(t),...(crew?membersPart(crew):[]));if(said){const line=make('div','note',said);line.id='inviteSaid';line.setAttribute('role','status');parts.push(line)}
  if(parts.length)parts.push(make('div','note','Nobody joins until '+(t.run?'you say':'the organiser says')+' yes.'));return parts;
 }
 // My own requests that came to nothing. Those that wait are cards of their own.
 const ENDED={declined:'Your request wasn’t accepted',closed:'You are not in this trip any more',expired:'Nobody answered in time'};
 const requests=()=>ready?asked.filter(r=>ENDED[r.state]).map(r=>{const line=make('div','trip-crew invite-ended'),name=make('div');name.append(make('span','trip-name',r.title),make('small','',ENDED[r.state]));line.append(name,button('Hide','link quiet',async()=>{try{await call('hide_request',{p_request:r.id})}catch(e){}await kit.reload()}));return line}):[];
 // ---- opening a link ----
 const ANSWER={pending:['You asked to join','The organiser has to say yes. You will see the trip in My walks then.'],approved:['You are in this trip',''],declined:['Your request wasn’t accepted','Ask them if you think it is a mistake. They can send you a new invitation.'],withdrawn:['You took your request back','To come after all, ask for a new invitation.'],closed:['You are not in this trip any more','To come again, ask for a new invitation.'],expired:['Nobody answered in time','Ask the person who sent it for a new invitation.']};
 const REFUSED={gone:'This invitation can’t be used any more. Ask the person who sent it for a new one.',child:'Ask a grown-up in your family to open this link.',family:'Your family cannot come with this invitation. Ask for one for a new crew.',already_in_trip:'You are in this trip already.',name:'Write the name the others will see.',full:'This trip has no room for another crew.'};
 // False: the database knows only the old links, and the page of before takes over.
 async function open(token,root,still,{later,toTrips,signIn}){
  let data=null,error=null;try{({data,error}=await db.rpc('open_invite',{p_token:token}))}catch(e){error=e}
  if(error&&missing(error))return false;if(!still())return true;root.replaceChildren();
  const show=(title,text,...more)=>{const acts=make('div','trip-form');acts.append(...more.filter(e=>e.tagName==='BUTTON'));root.replaceChildren(make('h2','kid-title',title),...(text?[make('p','',text)]:[]),...more.filter(e=>e.tagName!=='BUTTON'),...(acts.firstChild?[acts]:[]))},trip=(text,cls='')=>button(text,cls,async()=>toTrips());
  if(error){show('The invitation did not open','Check the connection and open the link again.',later());return true}
  if(!data){localStorage.removeItem('lw-trip-invite');show('This invitation can’t be used','Ask the person who sent it for a new one.'+(kit.user()?'':' If you have used it already, sign in and look in My walks.'),later());return true}
  const user=kit.user();
  if(!user){const where=[data.title&&'“'+data.title+'”',data.city].filter(Boolean).join(', ');show(data.by?data.by+' invites you to join a trip':'You’ve been invited to join a trip',where,make('div','note','Sign in to see the trip details and decide whether to join. Your own walks stay private.'),button('Sign in to answer','',async()=>signIn(data.title?'“'+data.title+'”':'the trip')),later());return true}
  localStorage.removeItem('lw-trip-invite');
  const state=s=>{const [title,text]=ANSWER[s]||ANSWER.closed;show(title,text,...(data.title?[make('div','note','“'+data.title+'”')]:[]),s==='approved'||s==='pending'?trip(s==='approved'?'Open the trip':'Open My walks'):later())};
  if(data.state){state(data.state);return true}
  if(data.already_in_trip){show('You are in this trip already','“'+data.title+'”. The invitation was not used, so somebody else can still take it.',trip('Open the trip'));return true}
  const facts=make('div','note',[data.city,kit.dates(data.from,data.to)].filter(Boolean).join(' · ')),from=make('p','',data.kind==='crew'?'“'+data.crew+'” wants you in their crew.':'“'+data.crew+'” invites you to join the trip with your own crew.');
  if(!data.grown_up){show(data.title,'',facts,make('p','','Ask a grown-up in your family to open this link. When they join, you will see the trip too.'),later());return true}
  const box=make('div','trip-form'),note=make('div','note');note.setAttribute('role','status');const who=kit.who(data.kind==='crew'?null:kit.role());
  box.append(who.box,button('Ask to join','',async b=>{
   const w=who.get();if(!w.name){note.textContent=REFUSED.name;return}b.textContent='Asking…';
   try{const r=await call('ask_to_join',{p_token:token,p_with_family:data.kind!=='crew'&&w.kind==='family',p_name:w.name});if(!still())return;if(r.problem==='gone')show('This invitation can’t be used','Ask the person who sent it for a new one.',later());else if(r.problem)note.textContent=REFUSED[r.problem]||'This did not work. Try again.';else{void kit.reload();state(r.state)}}catch(e){note.textContent=words(e)}finally{b.textContent='Ask to join'}
  }),make('div','note','The organiser ('+data.organiser+') says yes or no, and sees this name and the name of your account. After a yes you see the plan, the wishes and the names of the crews. Your own walks and tickets stay yours.'),later(),note);
  show(data.title,'',facts,from,box);return true;
 }
 return {load,box,requests,open,ready:()=>ready,typing:()=>!!(form||place),forget:()=>{ready=absent=false;lists={};asked=[];form=made=place=null;said=''}};
}
