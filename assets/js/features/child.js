// ---- The page of a child with its own phone: child.html#<link> ----
// What it may show is decided by the server with every question (20270116100000_child_links.sql, 20270117100000_story_ages.sql). Here it is only drawn. docs/CHILD_LINKS.md
(()=>{
 const el=id=>document.getElementById(id),make=(tag,cls='',text='')=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e};
 const KEEP='lw-child',stored=()=>{try{return JSON.parse(localStorage.getItem(KEEP)||'null')}catch(e){return null}},keep=value=>{try{localStorage.setItem(KEEP,JSON.stringify(value))}catch(e){}};
 const mine=()=>location.hash.match(/^#([0-9a-f]{32})$/)?.[1]||'';
 let link=mine()||stored()?.link||'',seen=stored()?.link===link?stored().seen:null,chosen=stored()?.chosen||null,turn=0,drawn='';
 // The address keeps the link: a page put on the Home Screen of an iPhone has a memory of its own and knows only its address.
 if(link&&!mine())history.replaceState(null,'','#'+link);
 const ask=async(name,body)=>{const r=await fetch(LW_CONFIG.url+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:LW_CONFIG.key,'content-type':'application/json'},body:JSON.stringify(body)}),data=await r.json().catch(()=>null);if(!r.ok)throw Object.assign(Error(data?.message||'It didn’t work. Try again.'),{told:r.status===400});return data};
 const today=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
 const dayWords=d=>!d?'':d===today()?'Today':new Date(d+'T12:00:00').toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long'});
 const BASES={stay:'Where you’re staying',car:'The car'},nameOf=s=>s.base?BASES[s.base]:s.name;
 const stay=n=>n>=60?Math.floor(n/60)+' h'+(n%60?' '+n%60+' min':''):n+' min';

 function stories(s){
  return (s.stories||[]).map(x=>{const box=make('details'),head=make('summary','',(x.file?'Listen: ':'Read: ')+x.title);box.append(head);
   if(x.body){box.append(make('p','',x.body),make('p','soft','By '+x.by));return box}
   const said=make('p','soft','');box.append(said);let asked=false;
   box.addEventListener('toggle',async()=>{if(!box.open||asked)return;asked=true;said.textContent='Loading…';
    try{const r=await fetch(LW_CONFIG.url+'/storage/v1/object/authenticated/audio/'+x.file,{headers:{apikey:LW_CONFIG.key,'x-child':link},cache:'no-store'});if(!r.ok)throw Error();const play=make('audio');play.controls=true;play.src=URL.createObjectURL(await r.blob());play.setAttribute('aria-label',x.title);said.textContent='By '+x.by;said.before(play)}
    catch(e){asked=false;said.textContent='This story won’t play right now. Close it and try again.'}});return box});
 }
 function mapsLink(s){const a=make('a','way','Show the way');a.href='https://www.google.com/maps/dir/?api=1&travelmode=walking&destination='+encodeURIComponent(s.lat+','+s.lon);a.target='_blank';a.rel='noopener noreferrer';return a}
 function draw(trouble=''){
  const same=JSON.stringify([seen,trouble,today(),chosen]);if(same===drawn)return;drawn=same; // what is open or playing is not disturbed
  const walk=seen?.walk,root=el('walk'),row=seen?.walks.find(w=>w.id===walk?.id);root.replaceChildren();el('ideaPart').hidden=el('about').hidden=!seen;
  if(trouble)root.append(make('p','soft',trouble));if(!seen)return;
  const day=walk?.days.length?walk.days.find(d=>d.date===today())||walk.days.find(d=>walk.stops.some(s=>s.day===d.n&&!s.visited&&!s.skipped))||walk.days.at(-1):null;
  el('hello').textContent=row?row.title:'Hi '+seen.name+'!';el('when').textContent=row?[day?'Day '+day.n:'',dayWords(day?day.date:row.date)].filter(Boolean).join(', '):'No walk yet. Add an idea, and your family can plan one.';
  const walks=el('walks');walks.hidden=seen.walks.length<2;walks.replaceChildren(...seen.walks.map(w=>{const b=make('button','',w.title);b.type='button';b.setAttribute('aria-pressed',String(w.id===walk?.id));b.onclick=()=>{chosen=w.id;void load()};return b}));
  if(walk){
   const list=walk.stops.filter(s=>!day||s.day===day.n).filter(s=>!s.skipped||s.visited),next=list.find(s=>!s.visited);
   if(next){const card=make('div','next');card.append(make('span','',list.some(s=>s.visited)?'Next we go to':'First we go to'),make('strong','',nameOf(next)));const facts=[next.time?(next.fixed?'Be there by ':'At about ')+next.time:'',next.minutes&&!next.base?'You can spend about '+stay(next.minutes)+' here':''].filter(Boolean).join('. ');if(facts)card.append(make('span','',facts));card.append(...stories(next));if(next.lat!=null&&next.lon!=null)card.append(mapsLink(next));root.append(card)}
   else if(list.length){const card=make('div','next');card.append(make('strong','','All done. What a walk!'));root.append(card)}
   const rows=make('ol','stops');list.forEach(s=>{if(s===next)return;const li=make('li',s.visited?'done':''),line=make('div','row');line.append(make('span','',nameOf(s)),make('span','',s.visited?'Been there ✓':s.time));li.append(line,...stories(s));rows.append(li)});if(rows.firstChild)root.append(rows);
  }
  el('ideas').replaceChildren(...seen.ideas.map(i=>{const li=make('li');li.append(make('span','',i.title));if(i.used)li.append(make('b','','Added to a walk ✓'));else{const back=make('button','plain','Remove my idea');back.type='button';back.setAttribute('aria-label','Remove my idea: '+i.title);back.onclick=()=>void drop(i,back);li.append(back)}return li}));
 }
 function gone(){seen=null;drawn='';try{localStorage.removeItem(KEEP)}catch(e){}el('hello').textContent='This link doesn’t work any more';el('when').textContent='Ask a grown-up in your family for a new one.';el('walks').hidden=true;draw()}
 async function load(){
  if(!link)return gone();const now=++turn;
  try{const data=await ask('open_child_link',{p_token:link,p_route:chosen});if(now!==turn)return;if(!data)return gone();seen=data;keep({link,seen,chosen});draw()}
  catch(e){if(now!==turn)return;if(!seen)el('hello').textContent='We can’t load your walk right now.';draw(seen?'We can’t load your walk right now. This is the walk as you last saw it.':'Open this page again when you’re online.')}
 }
 async function drop(i,button){button.disabled=true;try{await ask('drop_child_idea',{p_token:link,p_idea:i.id});await load()}catch(e){button.disabled=false;el('ideaSaid').textContent='That didn’t work. Try again when you’re online.'}}
 el('ideaForm').onsubmit=async e=>{e.preventDefault();const field=el('idea'),title=field.value.trim(),said=el('ideaSaid');if(!title)return field.focus();el('send').disabled=true;said.textContent='';
  try{await ask('add_child_idea',{p_token:link,p_title:title});field.value='';said.textContent='Your family can see it now.';await load()}catch(x){said.textContent=x.told?x.message:'Not sent. Try again when you’re online.'}finally{el('send').disabled=false}};
 el('forget').onclick=()=>{if(!confirm('Remove this walk from this phone? You’ll need a new link to see it again.'))return;turn++;link='';seen=null;chosen=null;try{localStorage.removeItem(KEEP)}catch(e){}history.replaceState(null,'',location.pathname);drawn='';el('hello').textContent='It’s off this phone';el('when').textContent='Ask a grown-up for a link if you want it back.';el('walks').hidden=true;draw()};
 addEventListener('hashchange',()=>{if(mine()&&mine()!==link){link=mine();seen=null;chosen=null;drawn='';void load()}});
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&link)void load()});setInterval(()=>{if(document.visibilityState==='visible'&&link)void load()},60000);
 if(seen)draw();void load();
 // The page is kept for when there is no connection on the way.
 if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
})();
