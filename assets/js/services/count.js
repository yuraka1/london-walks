// ---- Counting visits: how many come, how far they get, where they leave. The same file for the app and for the public site. docs/COUNTING.md ----
// Everybody says only what happened: step, page, click, town. Where it goes is one entry of WAYS, so another service is another entry and nothing else changes.
// Before an answer to the question one is added to a total, and nothing is kept on the phone. After Yes the phone has a random number. After No nothing is sent.
// Where the owner can try another text on numbers.html. Way a is always what stands in the page. docs/COUNTING.md#experiments-ab
// On the site the place is marked data-try="home-lead"; in the app the text is asked for: lwCounting.words('app-lead','…').
// Something other than a text is built in the code, if(lwCounting.way('app-order')==='b')…, and its entry says in other: what is different.
const LW_PLACES={
 'home-title':{what:'Site, first page: the headline',on:'site',now:'Make every trip count.'},
 'home-lead':{what:'Site, first page: words under the headline',on:'site',now:'Find places to visit, plan a city walk and check practical information for your day out.'},
 'home-button':{what:'Site, first page: the big button',on:'site',now:'Plan your trip'},
 'app-title':{what:'App, first screen: the headline',on:'app',now:'Your trip starts here.'},
 'app-lead':{what:'App, first screen: words under the headline',on:'app',now:'Discover more, plan smarter and make every day count.'}
};
const lwCounting=(()=>{
 // send: the list and the number of the phone, or null. It answers 'ok', 'lost' (no connection, try later) or 'no' (refused, let it go). tries: the experiments that run.
 const WAYS={
  supabase:({url,key,here})=>{
   const ask=(name,body)=>fetch(url+'/rest/v1/rpc/'+name,{method:'POST',keepalive:true,headers:{'Content-Type':'application/json',apikey:key},body:JSON.stringify(body)});
   return {send:(items,visitor)=>ask('count_note',{p_items:items,p_visitor:visitor}).then(r=>r.ok?'ok':r.status>=500?'lost':'no',()=>'lost'),forget:visitor=>ask('count_forget',{p_visitor:visitor}).then(r=>r.ok,()=>false),
    tries:()=>ask('count_tries',{}).then(r=>r.ok?r.json():[]),
    here:async()=>await here?.()??await ask('count_here',{}).then(r=>r.ok?r.json():false)}; // the card of the app knows it already
  }
 };
 const KEEP='aw-count',HALF_YEAR=180*86400000,ID=/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
 let set={},way=null,done=[],wait=[],timer=0,busy=false,current='',quiet=false,box=null;
 const kept=()=>{try{const v=JSON.parse(localStorage.getItem(KEEP)||'null');return v&&typeof v.yes==='boolean'&&Date.now()-v.at<HALF_YEAR?v:null}catch(e){return null}};
 const keep=v=>{try{localStorage.setItem(KEEP,JSON.stringify(v))}catch(e){}};
 const refused=()=>navigator.globalPrivacyControl===true||kept()?.yes===false,visitor=()=>{const v=kept();return v?.yes&&ID.test(v.id)?v.id:null};
 function note(item){
  if(!way||refused())return;item.d=new Date().toISOString().slice(0,10);if(done.length<200)done.push(item);
  if(item.k==='town'&&!visitor())return;wait.push(item);if(wait.length>200)wait.shift();clearTimeout(timer);timer=setTimeout(send,1200);
 }
 async function send(leaving=false){
  if(!way||!wait.length||busy&&!leaving)return;const who=visitor(),items=wait.splice(0,50);busy=true;let said='lost';
  try{said=navigator.onLine===false?'lost':await way.send(items,who)}catch(e){}busy=false;
  if(refused())return;if(said==='lost')wait.unshift(...items);store();if(said!=='lost'&&wait.length)void send();
 }
 // Out in the street there is often no connection. What waits is kept only by a phone that said Yes.
 function store(){const v=kept();if(v?.yes&&(wait.length||v.wait?.length))keep({...v,wait:wait.slice(-200)})}
 function choose(yes){
  const old=visitor();hide();
  if(!yes){clearTimeout(timer);wait=[];done=[];keep({yes:false,at:Date.now(),...(old?{forget:old}:{})});if(old)void forget();return}
  if(!old){keep({yes:true,id:crypto.randomUUID(),at:Date.now()});wait=[...done.filter(x=>!wait.includes(x)).map(x=>({...x,again:true})),...wait]}
  note({k:'step',n:'agreed'});void askTries();
 }
 async function forget(){const v=kept();if(v?.forget&&way&&await way.forget(v.forget)&&kept()?.forget===v.forget)keep({yes:false,at:v.at})}
 // ---- the question ----
 const make=(tag,text='',cls='')=>{const e=document.createElement(tag);if(cls)e.className=cls;e.textContent=text;return e};
 function hide(){box?.remove();box=null;document.body.style.removeProperty('padding-bottom')}
 function show(){
  if(box||!way)return;const answer=kept();box=make('section');box.id='countBox';box.setAttribute('aria-label','What we count');
  const look=make('style',`#countBox{position:fixed;z-index:1540;left:10px;right:10px;bottom:calc(10px + env(safe-area-inset-bottom));max-width:520px;max-height:80vh;overflow:auto;margin:0 auto;padding:16px;border-radius:16px;background:#fff;color:#12262b;box-shadow:0 10px 40px #0006;font-size:16px;line-height:1.4;text-align:left}
#countBox h2{margin:0 0 4px;font-size:18px;line-height:1.25;color:inherit}#countBox p{margin:0 0 8px;font-size:16px}#countBox summary{display:flex;align-items:center;min-height:44px;color:#14684e;font-weight:600;cursor:pointer;text-decoration:underline;list-style:none}#countBox summary::-webkit-details-marker{display:none}#countBox ul{margin:0 0 12px;padding:0 0 0 20px;list-style:disc}#countBox li{padding:2px 0}
#countBox div{display:grid;grid-template-columns:1fr 1fr;gap:10px}#countBox button{min-height:48px;margin:0;padding:6px 12px;border:1px solid #14684e;border-radius:12px;background:#fff;color:#14684e;font-family:inherit;font-size:16px;font-weight:700;line-height:1.2;cursor:pointer}#countBox button:focus-visible,#countBox summary:focus-visible{outline:3px solid #14684e;outline-offset:2px}`);
  const more=make('details'),list=make('ul'),two=make('div'),yes=make('button','Yes, count my visit'),no=make('button','No, thanks');yes.type=no.type='button';yes.id='countYes';no.id='countNo';yes.onclick=()=>choose(true);no.onclick=()=>choose(false);
  ['Counted: pages and screens, buttons, and if a walk is made, started and finished. With Yes also the town you choose, but no places of a walk.','With Yes this phone keeps a random ID for half a year, and may see one of two versions of a page. What is linked to the ID is deleted after 90 days; daily totals stay.','With No nothing is counted, and what was kept about this phone is deleted.','Until you answer we only add one to totals of the day, and keep nothing about your visit on this phone.'].forEach(t=>list.append(make('li',t)));
  more.append(make('summary','What exactly?'),list);two.append(no,yes);
  box.append(look,make('h2','Help us improve Any Walks'),make('p','May we count which pages and buttons people use, and where they stop? If you say Yes, we use a random ID to understand journeys for up to 90 days. We do not collect your name, email, precise location, walk details or anything you write for this counting. We do not use it for advertising.'),make('p','You can say No, and you can change your choice later in “What we count”.'+(answer?' Your answer now: '+(answer.yes?'Yes.':'No.'):'')),more,two);
  document.body.append(box);document.body.style.paddingBottom=box.offsetHeight+20+'px';
 }
 // Asked once, where it is not in the way; the page says when. Where nothing is counted (switched off, or not in this country) nobody is asked.
 let here=null;
 function ask(){
  const may=way&&!kept()&&navigator.globalPrivacyControl!==true&&(set.mayAsk?set.mayAsk():true);if(!may){if(box&&!box.dataset.wanted)hide();return}
  if(here||!way.here)return show();if(here===null){here=false;way.here().then(yes=>{here=yes===true;if(here)ask()},()=>{here=null})}
 }
 // ---- where somebody comes from ----
 const name=text=>String(text||'').toLowerCase().replace(/[^a-z0-9:/._-]+/g,'-').replace(/^[^a-z0-9]+/,'').slice(0,60);
 function before(){
  const from=document.referrer;let host='';try{host=new URL(from).hostname.replace(/^www\./,'')}catch(e){}
  if(set.site&&from.startsWith(set.site))return {own:true,page:name('site/'+from.slice(set.site.length).split(/[?#]/)[0])};
  if(set.app&&from.startsWith(set.app)||/(^|\.)(accounts\.google\.com|supabase\.co)$/.test(host))return {own:true};
  const mark=name(new URLSearchParams(location.search).get('utm_source')),home=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
  return {source:mark||name(host)||(home?'home-screen':'direct')};
 }
 // ---- experiments ----
 // Which way a person gets follows from the number of the phone, so it stays the same and nothing more has to be kept.
 function pick(name,id){let h=2166136261;for(const c of name+id)h=Math.imul(h^c.charCodeAt(0),16777619);h^=h>>>15;h=Math.imul(h,2246822507);h^=h>>>13;return (h>>>0)%2?'b':'a'}
 // What runs is asked for in the background and used from the next page on: a text that changes before one's eyes is worse than one visit less.
 let runs=[],shown={},look='';
 async function askTries(){const v=kept();if(!visitor()||v.tries&&Date.now()-v.tries.at<600000)return;try{const list=await way.tries(),now=kept();if(Array.isArray(list)&&now?.yes)keep({...now,tries:{at:Date.now(),list}})}catch(e){}}
 const runOf=place=>Object.hasOwn(LW_PLACES,place)?runs.find(t=>t?.place===place):undefined;
 function tryWay(place){
  const t=runOf(place);if(!t)return 'a';if(place===look)return 'b';if(shown[place])return shown[place];
  const id=way&&!refused()?visitor():null;if(!id)return 'a';const name=place+'-'+t.id;shown[place]=pick(name,id);note({k:'try',n:name+':'+shown[place]});return shown[place];
 }
 const words=(place,usual)=>tryWay(place)==='b'&&typeof runOf(place).text==='string'?runOf(place).text:usual;
 // The owner looks at the other text by a link, without being counted.
 async function lookAt(place){try{runs=await way.tries()||[];if(runOf(place)){look=place;set.again?.()}}catch(e){}}
 return {
  WAYS,pick,words,way:tryWay,
  start(o){
   set=o||{};way=WAYS[set.way]?.(set)||null;if(!way)return false;
   const came=before(),how=performance.getEntriesByType('navigation')[0]?.type,v=kept();quiet=how==='reload';current='';runs=v?.yes&&Array.isArray(v.tries?.list)?v.tries.list:[];shown={};look='';set.from=came.page||'';
   if(v?.yes&&Array.isArray(v.wait)&&v.wait.length){wait=v.wait.filter(x=>x&&typeof x==='object');keep({...v,wait:[]});timer=setTimeout(send,1200)}if(v?.forget)void forget();
   // The first page of the site, or the app: a reload or the way back is not another visit.
   if(how!=='reload'&&how!=='back_forward'){if(set.what==='app'&&!(came.own&&!came.page)||!came.own)note({k:'step',n:set.what});if(came.source)note({k:'source',n:came.source})}
   const wish=new URLSearchParams(location.search).get('try');if(wish)void lookAt(wish);else void askTries();
   addEventListener('pagehide',()=>{void send(true);store()});document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')void send(true)});addEventListener('online',()=>void send());
   document.addEventListener('click',e=>{const el=e.target.closest?.('a,button,summary');if(!el||el.closest('#countBox'))return;const n=name(set.nameOf?.(el));if(!n)return;note({k:'click',n,f:current});if(el.href)void send(true)},true); // a link takes the page away
   return true;
  },
  step:n=>note({k:'step',n}),
  page(n){n=name(n);if(!way||n===current)return;const f=current||set.from;current=n;if(quiet){quiet=false}else note({k:'page',n,...(f?{f}:{})});ask()},
  town:n=>note({k:'town',n:String(n).slice(0,60)}),
  ask,choose,answer:()=>kept()?.yes??null,on:()=>!!way,
  open(){hide();show();if(box){box.dataset.wanted='1';box.querySelector('button').focus()}}
 };
})();
// On the public site the file starts by itself, with what stands in its own tag.
{const own=document.currentScript?.dataset;if(own?.page!==undefined){
 // A link is named by where it stands and where it leads, never by its words.
 const place=el=>el.closest('header.bar')?'top':el.closest('footer')?'foot':'main',nameOf=el=>{
  if(el.tagName==='SUMMARY')return place(el)+':menu';if(el.tagName==='BUTTON')return place(el)+':'+(el.id||el.form?.querySelector('input')?.id||'button');
  const to=el.href||'';if(to.startsWith(own.app)){const q=new URL(to).searchParams;return place(el)+':open-app'+(q.get('walk')?'/'+q.get('walk'):q.get('town')?'/'+q.get('town'):'')}
  return place(el)+':'+(to.startsWith(own.site)?to.slice(own.site.length).split(/[?#]/)[0]||'home':new URL(to,location.href).hostname)};
 const again=()=>{for(const e of document.querySelectorAll('[data-try]'))e.textContent=lwCounting.words(e.dataset.try,e.textContent)};
 // The card with the switches that the app keeps on this phone. The site only reads it: before an answer it keeps nothing here.
 const here=()=>{try{const f=JSON.parse(localStorage.getItem(own.card)),old=Date.now()-f.card.at;return old>=0&&old<3600000?f.counting?.on:undefined}catch(e){}};
 if(lwCounting.start({...own,what:'site',nameOf,again,here})){lwCounting.page('site/'+own.page);again();for(const b of document.querySelectorAll('[data-count-choice]'))b.onclick=()=>lwCounting.open()}
}}
