// ---- A guide for one place: a museum, a castle, a cathedral ----
// ChatGPT writes it, so every line shows where it comes from. Objects of the V&A and the Science Museum
// are looked up in the museum's own catalogue: what is in store is not worth walking to.
let guideStop=null,guideBusy=false,guideSaid='',guideAgain=false,guideBase=false;
function allGuides(){try{return JSON.parse(localStorage.getItem('lw-guides')||'{}')||{}}catch(e){return {}}}
function guideOf(s){return s?allGuides()[placeKey(s)]||null:null}
function keepGuide(s,guide){const all=allGuides();if(guide)all[placeKey(s)]=guide;else delete all[placeKey(s)];localStorage.setItem('lw-guides',JSON.stringify(all))}
// Making one is for those who change the walk; reading it is for everybody.
function mayGuide(s){return !!guideOf(s)||anyAI()&&!demoPlan()&&canPlan()&&!document.body.classList.contains('simple')&&!baseKind(s)&&!isMeal(s)}
function guideLang(){
 const own=localStorage.getItem('lw-language');if(LANGUAGES.includes(own))return own;const said=(navigator.language||'').toLowerCase().split(/[-_]/)[0],phone={no:'nb',nn:'nb',iw:'he',in:'id'}[said]||said;if(phone!=='en'&&LANGUAGES.includes(phone))return phone;
 const text=stops.map(s=>s.name+' '+(s.notes||'')).join(' '),cyrillic=(text.match(/[а-яёіїєґ]/gi)||[]).length;return cyrillic>(text.match(/[a-z]/gi)||[]).length*.5?/[іїєґ]/i.test(text)?'uk':'ru':'en';
}
// None yet, or only one in another language.
const wantsGuide=s=>{const g=guideOf(s);return !g||!!g.lang&&g.lang!==guideLang()};
// A guide made here is for the visitors after us too: it waits on the phone until it can be sent.
function passGuide(s){const key=placeKey(s);localStorage.setItem('lw-guides-to-share',JSON.stringify([...storedList('lw-guides-to-share').filter(k=>k!==key),key].slice(-30)));void window.lwSharedGuides?.()}
const FOR_ALL='Write for any visitor: do not mention us, our names, our family or our plans.';
const visitDate=s=>hasDays()&&dayPlan.find(d=>d.n===s.day)?.date||savedMeta().date||dayKey();
function guidePrompt(s,minutes,kids,base){
 const date=visitDate(s),lang=langName(guideLang());
 return `${base?'Check and correct a guide':'Write a guide'} for one place: ${s.name}, ${s.address}.
We visit on ${date}${clock(s.arrivalTime)?' at about '+clock(s.arrivalTime):''} and have ${stayText(minutes)}.${kids?' Children come with us.':''}

Reply with ONE JSON code block and nothing else: no introduction, no explanation, no pictures, no maps, no tables.

{"place":"Official name","language":"${guideLang()}","today":[{"text":"What is special on this date: an exhibition, an event, a late opening","source":"https://..."}],"closed":[{"text":"Rooms or parts closed on this date","source":"https://..."}],"rooms":[{"room":"Room name and number","floor":"Level","items":[{"name":"Name as in the museum's catalogue","number":"Museum number","why":"Why look at it, one or two short sentences","kids":"A small task for children","source":"https://..."}]}],"practical":[{"what":"Toilets","text":"Where they are","source":"https://..."}]}

Sources: search the official website of the place and its online catalogue. Give every line the exact page you used in source. If you have no page for it, leave source empty; if you are not sure of a room or a museum number, leave it empty. Never guess and never invent an object, a room or an event.
A square, a street, a bridge, a church or a park has no rooms: use its parts instead, such as houses, statues, corners and views, and leave number and floor empty.
Write all texts in ${lang}, in your own words, and do not copy sentences from the website. ${FOR_ALL}
${base?`This guide was made on ${base.made}${base.lang&&base.lang!==guideLang()?', in '+langName(base.lang):''}. Look at every line of it again on the web: keep what is right, correct what has changed, take out what is gone, and add only what is new and important. Give back the whole guide in ${lang}, not only the changes.
${JSON.stringify(plainGuide(base))}`:`Choose 5 to 8 things worth the time we have, in the order of walking through the rooms, starting at the main entrance, without going back. ${kids?'Pick things children enjoy and give each a small task: find, count, compare.':'Leave kids empty.'}`}
In practical give toilets, a café, tickets and anything to book.`;
}
// ---- One question for the guides of all stops that have none yet ----
const GUIDES_AT_ONCE=10;
let guidesSaid='',guidesByHand=false,guidesNews='',guidesBusy2=false;
const guidesNow=()=>stops.length+'|'+withoutGuide().length;
const readGuidesAsk=()=>{try{const a=JSON.parse(localStorage.getItem('lw-guides-ask')||'null');return a&&Date.now()-a.at<86400000?a:null}catch(e){return null}},writeGuidesAsk=a=>{guidesSaid='';guidesByHand=false;if(a)localStorage.setItem('lw-guides-ask',JSON.stringify(a));else localStorage.removeItem('lw-guides-ask');showGuides()};
const withoutGuide=()=>stops.filter(s=>inDay(s)&&!s.visited&&!s.skip&&mayGuide(s)&&wantsGuide(s));
function guidesPrompt(list,kids){return `Write short guides for the places we visit${savedMeta().city?' in '+savedMeta().city:''}.${kids?' Children come with us.':''}

${list.map((s,i)=>(i+1)+'. '+JSON.stringify({name:s.name,address:s.address,date:visitDate(s),arrivalTime:clock(s.arrivalTime)||undefined,visitMinutes:Number(s.visitMinutes)||undefined})).join('\n')}

Reply with ONE JSON code block and nothing else: no introduction, no explanation, no pictures, no maps, no tables.

{"guides":[{"stop":1,"place":"Official name","language":"${guideLang()}","today":[{"text":"What is special on this date","source":"https://..."}],"closed":[{"text":"What is closed on this date","source":"https://..."}],"rooms":[{"room":"Room, or part of the place","floor":"","items":[{"name":"Name of the thing","number":"","why":"Why look at it, one short sentence","kids":"A small task for children","source":"https://..."}]}],"practical":[{"what":"Tickets","text":"Only what we have to know","source":"https://..."}]}]}

One guide for every place, by its number in stop. In each guide 3 to 5 things worth the time we have there, in the order of walking. A square, a street, a bridge, a church or a park has no rooms: use its parts, such as houses, statues, corners and views. ${kids?'Give each thing a small task for children: find, count, compare.':'Leave kids empty.'} Leave today, closed and practical empty when there is nothing important.
Search the official websites and give every line the exact page you used in source; leave source empty when you have none. Never guess and never invent a thing, a room or an event.
Write all texts in ${langName(guideLang())}, in your own words, and do not copy sentences from the websites. ${FOR_ALL}`}
function takeGuides(text){
 const ask=readGuidesAsk(),say=t=>{guidesSaid=t;showGuides()};if(!ask?.keys)return say('First copy the question and send it to ChatGPT.');
 if(/One guide for every place, by its number in stop/.test(text))return say('This is the question, not the answer. In ChatGPT tap Copy on the answer, then come back.');
 const data=readJson(text,d=>Array.isArray(d?.guides)&&d.guides.some(g=>g?.rooms?.length));if(!data){guidesByHand=true;return say(!manualAI()?'Nothing was found that we could check. Try again later.':/"guides"/.test(text)?'The answer is cut off or damaged. Ask ChatGPT to send the whole JSON again.':'There are no guides in this text. In ChatGPT tap Copy on the answer, then come back.')}
 let made=0;data.guides.forEach(g=>{const s=stops.find(x=>placeKey(x)===ask.keys[Number(g?.stop)-1]);if(!s||!wantsGuide(s))return;const guide=ownGuide(g,s);if(!guide.rooms.length)return;keepGuide(s,guide);passGuide(s);made++});
 if(!made)return say(manualAI()?'This answer is about other places. Copy the question again and send it to ChatGPT.':'Nothing was found that we could check. Try again later.');
 writeGuidesAsk(null);const left=withoutGuide().length;guidesSaid=(made===1?'1 guide is ready.':made+' guides are ready.')+' Tap “What to see” at a stop.'+(left?' '+(left===1?'1 stop is':left+' stops are')+' still without one.':'');guidesNews=guidesNow();render();void window.lwSyncGuides?.();
}
// The same question to our server.
const guidePlace=(s,minutes)=>({name:s.name.slice(0,200),address:String(s.address||'').slice(0,400),date:visitDate(s)||'',at:clock(s.arrivalTime)||'',minutes:Math.min(1440,Math.max(0,Math.round(minutes??(Number(s.visitMinutes)||0))))});
function guidesInApp(root,box,make,list,kids,tick,said,cancel){
 const go=make('button','',guidesBusy2?'Writing…':list.length===1?'Make the guide':'Make the guides');go.id='guidesAsk';go.disabled=guidesBusy2;if(guidesBusy2)said.textContent='It takes about a minute. You can go on meanwhile.';
 go.onclick=async()=>{
  if(guidesBusy2)return;const now=withoutGuide().slice(0,GUIDES_AT_ONCE),ask={at:Date.now(),keys:now.map(placeKey)};if(!now.length)return;localStorage.setItem('lw-guides-ask',JSON.stringify(ask));guidesBusy2=true;guidesSaid='';showGuides();
  try{const answer=await askAI('guides',{city:String(savedMeta().city||'').slice(0,120),kids:tick.checked,places:now.map(s=>guidePlace(s))});guidesBusy2=false;localStorage.setItem('lw-guides-ask',JSON.stringify(ask));takeGuides(asPasted(answer))}
  catch(e){guidesBusy2=false;guidesSaid=e.message;showGuides()}
 };
 box.append(make('b','','What to see at the stops'),make('div','note','A short guide for each: '+list.map(s=>s.name).join(', ')+'. Visitors after you can read them too: only the text about the place, nothing about you.'),kids,go,said,...(guidesBusy2?[]:[cancel]));root.append(box);
}
function showGuides(){
 const root=document.getElementById('guidesCard'),make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;if(tag==='button')e.type='button';return e},old=document.getElementById('guidesText')?.value||'';root.innerHTML='';
 const all=withoutGuide(),list=all.slice(0,GUIDES_AT_ONCE),ask=readGuidesAsk();if(!ask&&guidesSaid&&guidesNews!==guidesNow())guidesSaid='';root.hidden=!anyAI()||onWalkScreen()||!canPlan()||!all.length&&!guidesSaid;if(root.hidden)return;
 if(!ask){if(all.length){const go=make('button','secondary',all.length===1?'Make a guide for 1 stop':'Make guides for '+(all.length>list.length?'the first '+list.length:'the '+list.length)+' stops');go.id='makeGuides';go.onclick=()=>writeGuidesAsk({at:Date.now()});root.append(go)}if(guidesSaid){const n=make('div','note',guidesSaid);n.setAttribute('role','status');root.append(n)}return}
 const box=make('div','fit'),copy=make('a','button'+(ask.copied?' secondary':''),'1. Copy and open ChatGPT'),paste=make('button',ask.copied?'':'secondary','2. Paste the answer'),said=make('div','note',guidesSaid),cancel=make('button','link','Cancel'),kids=make('label','idea-tick'),tick=make('input');
 tick.type='checkbox';tick.checked=localStorage.getItem('lw-guide-kids')!=='0';tick.onchange=()=>localStorage.setItem('lw-guide-kids',tick.checked?'1':'0');kids.append(tick,make('span','','Children come with us'));said.setAttribute('role','status');externalLink(copy,'https://chatgpt.com/');
 copy.onclick=e=>{const now=withoutGuide().slice(0,GUIDES_AT_ONCE),text=guidesPrompt(now,tick.checked),said='The question is copied. Paste it in ChatGPT and send it.';localStorage.setItem('lw-guides-ask',JSON.stringify({at:Date.now(),keys:now.map(placeKey),copied:true}));
  if(copyNow(text)){guidesSaid=said;setTimeout(showGuides,300);return}e.preventDefault();navigator.clipboard?.writeText(text).then(()=>{guidesSaid=said;showGuides()}).catch(()=>{guidesSaid='Could not copy the question. Tap the button again.';showGuides()})};
 paste.onclick=async()=>{let text='';try{text=await navigator.clipboard.readText()}catch(e){guidesByHand=true;guidesSaid='Paste the answer into the field.';showGuides();return}if(!text.trim()){guidesSaid='Nothing is copied yet. In ChatGPT tap Copy on the answer, then come back.';showGuides();return}takeGuides(text)};
 cancel.onclick=()=>writeGuidesAsk(null);if(!manualAI()){guidesInApp(root,box,make,list,kids,tick,said,cancel);return}box.append(make('b','','What to see at the stops'),make('div','note','A short guide for each: '+list.map(s=>s.name).join(', ')+'. Visitors after you can read them too: only the text about the place, nothing about you.'),kids,copy,paste);
 if(guidesByHand){const field=make('textarea'),use=make('button','','Use this answer');field.id='guidesText';field.rows=4;field.value=old;field.placeholder='Paste the answer here';field.setAttribute('aria-label','Answer from ChatGPT');use.onclick=()=>takeGuides(field.value);box.append(field,use)}
 box.append(said,chatHelp(),cancel);root.append(box);
}
function guideLink(url){try{const u=new URL(String(url||'').replace(/^\[[^\]]*\]\((.*)\)$/,'$1'));return u.protocol==='https:'?u:null}catch(e){return null}}
// Just made on this phone. ChatGPT itself says which language it wrote in.
const ownGuide=(data,s)=>({...shapeGuide({...data,from:'',shared:false,lang:wrote(data,guideLang())},s.name),own:true,id:Math.random().toString(36).slice(2,10),at:Date.now(),made:dayKey(),visit:visitDate(s)});
function readGuide(text,s){
 const data=readJson(text,d=>Array.isArray(d?.rooms)&&d.rooms.some(r=>r?.items?.length));
 if(!data)throw Error(/"rooms"/.test(text)?'The answer is cut off or damaged. Ask ChatGPT to send the whole JSON again.':'There is no guide in this text. In ChatGPT tap Copy on the answer, then come back.');
 if(data.place==='Official name')throw Error('This is the question, not the answer. In ChatGPT tap Copy on the answer, then come back.');
 return ownGuide(data,s);
}
