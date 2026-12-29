// My walks: the nearest walk first, Go starts it, a walk of several days on its day, New walk is a page of its own.
const fs=require('fs');const F=process.argv[2]||require('path').join(__dirname,'..','index.html');
const src=fs.readFileSync(__dirname+'/t17.js','utf8');
// The same local database as in t17, up to its first question to the page.
const head=src.slice(src.indexOf('const src='),src.indexOf('const S=[[')),hook=src.slice(src.indexOf(' global.dbHook='),src.indexOf(' const id2='));
const make=new Function('require','__dirname','process','F','fs','body',head.replace("process.argv[2]","F")+';return {run,ok}');const {run,ok}=make(require,__dirname,process,F,fs);
(async()=>{const D=await require('./db.js')(),errsDb=[];new Function('D','errsDb','URL',hook)(D,errsDb,URL);
 const at=[['Harbour',50.2125],['Tate',50.2147],['Beach',50.2155],['Island',50.2178],['Chapel',50.2181],['Station',50.2089]].map(([name,latitude],i)=>({position:i,name,address:name,latitude,longitude:-5.48}));
 const add=async(title,date,start,list=at.slice(0,3))=>{const id=await D.mk(title);await D.rep(id,list);await D.q('update routes set travel_date=$2,start_time=$3 where id=$1',[id,date,start]);return id};
 await add('Old streets','2026-11-02','10:00');await add('Kew Gardens',null,null);await add('Bath','2027-01-09','09:30');await add('St Ives','2026-12-30','10:00');
 const trip=await add('Cornwall','2026-12-28','10:00',at);const ids=(await D.q('select id from route_stops where route_id=$1 order by position',[trip])).map(x=>x.id);
 for(let n=1;n<=3;n++){const d=(await D.q('insert into route_days(route_id,day_number,travel_date,start_time) values($1,$2,$3,$4) returning id',[trip,n,'2026-12-'+(27+n),'10:00']))[0].id;for(const k of [0,1])await D.q('insert into route_day_stops(day_id,stop_id,position) values($1,$2,$3)',[d,ids[(n-1)*2+k],k])}
 await D.q('update route_stops set visited=true where id=$1',[ids[0]]);
 await run(F,async(pg,{errs})=>{const W=(ms=400)=>pg.waitForTimeout(ms);await pg.clock.setFixedTime(new Date('2026-12-29T09:20:00'));await pg.evaluate(()=>{stops=[];localStorage.setItem('lw-menu-seen','1');save()});await pg.reload();await W(2600);
  const ui=()=>pg.evaluate(()=>({cards:[...document.querySelectorAll('#familyRouteCards>.route-card-wrap')].map(c=>[...c.querySelectorAll('.route-card>div,.route-card-go')].map(x=>x.textContent).join(' | ')),past:document.querySelector('#familyRouteCards summary')?.textContent||'',now:document.querySelectorAll('.route-card-wrap.now').length,active:document.querySelector('.lw-screen.active').id,walk:onWalkScreen(),day:dayN(),next:stops.find(isAhead)?.name||'',wide:document.documentElement.scrollWidth>innerWidth}));
  const lib=async()=>{await pg.evaluate(()=>lwShowScreen('library'));await W(500)};
  await lib();let u=await ui();ok('the nearest first: today, tomorrow, later, without a date',JSON.stringify(u.cards)===JSON.stringify(['Cornwall | Day 2 of 3, today, from 10:00. 1 of 6 stops done | Continue','St Ives | Tomorrow, from 10:00 | Go','Bath | Sat 9 Jan, from 09:30 | Go','Kew Gardens | No date yet | Go']),u.cards);
  ok('past walks are folded away',u.past==='Past walks (1)',u.past);ok('only the walk of today stands out',u.now===1&&!u.wide,u);
  ok('every button is big enough',await pg.evaluate(()=>[...document.querySelectorAll('#familyRouteCards button')].filter(b=>b.checkVisibility()).every(b=>b.offsetHeight>=44)));await pg.screenshot({path:__dirname+'/out/walks.png'});
  // a tap opens the plan, and back
  await pg.click('.route-card:has-text("St Ives")');await W(3000);u=await ui();ok('a tap opens the plan, nothing is started',u.active==='screen-route'&&!u.walk&&u.next==='Harbour',u);ok('what belongs to the walk is on its page',await pg.evaluate(()=>openRoute.checkVisibility()&&cloudRouteTitle.value==='St Ives'&&deleteOpenButton.checkVisibility()&&openRoute.closest('.lw-screen').id==='screen-route'));
  await pg.evaluate(()=>scrollTo(0,0));await W();await pg.screenshot({path:__dirname+'/out/walks-plan.png'});await pg.click('#toWalks');await W(600);ok('one tap back to the list',(await ui()).active==='screen-library');
  await pg.reload();await W(2800);u=await ui();ok('opened again: the screen we left',u.active==='screen-library',u);
  ok('the start button stands out',await pg.evaluate(()=>{lwShowScreen('route');const b=document.getElementById('startWalk'),c=getComputedStyle(b);return b.offsetHeight>=60&&c.backgroundColor==='rgb(255, 138, 31)'&&parseFloat(c.fontSize)>=20&&b.offsetWidth<=innerWidth}));await lib();
  // Go
  await pg.click('.route-card-wrap:has-text("Cornwall") .route-card-go');await W(3200);u=await ui();ok('Continue: the walk of today at once, on day 2',u.walk&&u.active==='screen-route'&&u.day===2&&u.next==='Beach',u);
  await pg.click('#menuToggle');await W();ok('on the walk the menu has a place for an idea',await pg.evaluate(()=>[...menuWalk.children].map(b=>b.firstChild.nodeValue).join()).then(t=>t.includes('Add an idea')&&t.endsWith('Pause the walk')));await pg.click('#addIdea');await W(500);
  ok('the field for the idea is ready, the walk waits',await pg.evaluate(()=>document.activeElement.id==='suggestionTitle'&&walkBar.checkVisibility()));await pg.click('#backToWalk');await W();ok('and back to the walk',(await ui()).walk);
  const top=()=>pg.evaluate(()=>[headTitle.children[0].textContent,toWalks.checkVisibility()?toWalks.textContent:''].join('|'));
  await pg.evaluate(()=>lwShowScreen('ideas'));await W();ok('Ideas: the page says its name and has a way back',await top()==='Ideas|‹ The walk',await top());ok('the walk is named once',await pg.evaluate(()=>document.getElementById('screen-ideas').innerText.split('Cornwall').length===2));await pg.evaluate(()=>scrollTo(0,0));await W();await pg.screenshot({path:__dirname+'/out/walks-ideas.png'});
  await pg.click('#toWalks');await W();ok('closed without an idea, on the walk again',(await ui()).walk);
  await pg.evaluate(()=>lwShowScreen('family'));await W();ok('the family page too',await top()==='My family|‹ The walk',await top());await pg.click('#menuToggle');await W();ok('your name is in the open menu',!/My family/.test(await top()),await top());await pg.keyboard.press('Escape');
  await lib();ok('the list is named and is the last stop of the way back',await top()==='My walks|',await top());await pg.evaluate(()=>lwShowScreen('ideas'));await W();ok('opened from the list: back to the list',await top()==='Ideas|‹ My walks',await top());await pg.click('#toWalks');await W();
  await lib();u=await ui();ok('the walk that is on stands first',u.cards[0].startsWith('Cornwall | The walk is on. Day 2 of 3, today')&&u.cards[0].endsWith('| Continue'),u.cards[0]);await pg.click('.route-card-wrap:has-text("Cornwall") .route-card-go');await W();ok('Continue goes back to it without loading',(await ui()).walk);
  // New walk
  await lib();await pg.click('#newRouteButton');await W();u=await ui();ok('New walk is its own page, the open walk stays',u.active==='screen-create'&&await pg.evaluate(()=>newWalk.checkVisibility()&&stops.length===6&&toWalks.checkVisibility()),u);await pg.evaluate(()=>scrollTo(0,0));await W();await pg.screenshot({path:__dirname+'/out/walks-new.png'});
  await pg.click('#toWalks');await W();ok('back from it to the list',(await ui()).active==='screen-library');
  ok('no field is under 16px: an iPhone would enlarge the page',await pg.evaluate(()=>![...document.querySelectorAll('input:not([type=checkbox]):not([type=radio]),textarea,select')].some(e=>parseFloat(getComputedStyle(e).fontSize)<16)),await pg.evaluate(()=>[...document.querySelectorAll('input:not([type=checkbox]):not([type=radio]),textarea,select')].filter(e=>parseFloat(getComputedStyle(e).fontSize)<16).map(e=>e.id+' '+e.className+' '+getComputedStyle(e).fontSize)));
  ok('no database errors',!errsDb.length,errsDb);ok('no page errors',!errs.length,errs);
 })})().catch(e=>{console.error(e);process.exit(1)})
