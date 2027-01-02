// ---- What the app tells the counter: which screen is open, and how far a walk has got. docs/COUNTING.md ----
// It looks at what is there each time a screen is drawn, so the code of the walk knows nothing about counting.
let stepsWere=null,townWas='',screenTimer=0;
// While the app opens, or between two screens, others are there for a moment. Only one that stays is counted.
function countScreen(){
 if(document.body.classList.contains('simple'))return;const open=document.querySelector('.lw-screen.active')?.id.slice(7);if(!open)return;
 lwCounting.page('app/'+(document.body.classList.contains('shared')?'shared':open==='town'?'town/'+(townView?.what||'find'):open==='route'?onWalkScreen()?'walk':stops.length?'plan':'new':open==='create'?'new':open));
}
function countSteps(){
 if(!lwCounting.on()||!lwAppActivated||document.body.classList.contains('simple'))return; // the view for children is not counted
 clearTimeout(screenTimer);screenTimer=setTimeout(countScreen,300);
 const places=stops.filter(s=>!baseKind(s)),on=walkOn(),half=halfWalked(),left=dayStops().some(isAhead),now={plan:places.length>1,on,half,done:on&&!left&&dayStops().some(s=>s.visited),stopped:walkEnded()&&left},was=stepsWere;stepsWere=now;
 // Only a town found on the map: what somebody wrote by themselves stays here.
 const town=readAsk().town?.name?.split(',')[0]||'';if(was&&town&&town!==townWas)lwCounting.town(town);townWas=town;
 if(!was)return; // what was there when the app opened is not news
 if(now.plan&&!was.plan&&!cloudOpenId())lwCounting.step('plan');
 if(on&&!was.on&&!was.half)lwCounting.step('start');
 if(now.done&&!was.done)lwCounting.step('done');
 if(now.stopped&&was.on)lwCounting.step('stopped');
}
// A new account, not somebody who signs in again.
let accountCounted=false;
function countAccount(user){if(!accountCounted&&Date.now()-Date.parse(user?.created_at)<3600000){accountCounted=true;lwCounting.step('account')}}
// In the menu: to change the answer, and the page for those who run Any Walks. The server decides what it gives; admins are those who may see the old way with ChatGPT.
function countLinks(make){
 const admin=[];if(manualFlag().see){const a=make('a','link','Admin');a.id='adminPage';a.href='admin.html';admin.push(a)}
 const box=make('div','count-links');if(!lwCounting.on()){if(!admin.length)return [];box.append(...admin);return [box]}const choice=make('button','link','What we count');choice.type='button';choice.id='countChoice';choice.onclick=()=>{window.lwToggleAccountMenu(false);lwCounting.open()};
 box.append(choice,...admin);return [box];
}
if(LW_CONFIG.count)lwCounting.start({...LW_CONFIG.count,url:LW_CONFIG.url,key:LW_CONFIG.key,what:'app',app:LW_CONFIG.page,mayAsk:()=>screenOn('home'),here:()=>flagsCame.then(()=>readStore('lw-flags')?.counting?.on),again:()=>{if(screenOn('home'))showHome()},
 // Buttons are named in the code; one without a name, or with something of a walk in it, is not counted.
 nameOf:el=>/^[A-Za-z]{3,40}$/.test(el.id)?el.id.replace(/[A-Z]/g,c=>'-'+c.toLowerCase()):''});
