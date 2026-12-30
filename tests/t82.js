// Guides that everybody reads: one for a place in each language, refreshed by the next reader, in the language of the reader.
const {join}=require('path'),fs=require('fs');const F=process.argv[2]||join(__dirname,'..','index.html');
const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(c?'':' '+JSON.stringify(x)));if(!c)process.exitCode=1};
const src=fs.readFileSync(process.env.RUN||__dirname+'/run.js','utf8').replace("if(url.includes('supabase.co')){","if(url.includes('supabase.co')){if(global.dbHook){const z=await global.dbHook(q,url);if(z!==undefined)return r.fulfill({status:z.status||200,headers:h,contentType:'application/json',body:JSON.stringify(z.body)})}");
const m={exports:{}};new Function('require','module','__dirname',src)(require,m,__dirname);const run=m.exports;
global.valhalla=()=>({});
const P=(name,lat,lon)=>({name,address:name.toLowerCase()+' street',lat,lon,visitMinutes:30,arrivalTime:'',openingHours:'',notes:'',fixed:false,kind:'museum'});
const S=[P('Alpha',50.086,14.4237),P('Beta',50.088,14.4206),P('Gamma',50.087,14.4208)];
const K=(osm,name)=>({osm,name,lat:50.08,lon:14.42,type:'tourism=museum'});
const I=(name,o={})=>({name,number:'',why:'Why '+name,kids:'Count '+name,source:'https://museum.example/'+encodeURIComponent(name),...o});
const G=(names,o={})=>({place:'Alpha Museum',rooms:[{room:'Hall 1',floor:'Level 0',items:names.map(n=>I(n))}],practical:[{what:'Toilets',text:'By the entrance',source:''}],...o});
(async()=>{
 const D=await require('./db.js')(),call=async(f,...a)=>{try{return (await D.q(`select ${f} v`,a.map(x=>typeof x==='object'&&x?JSON.stringify(x):x)))[0].v}catch(e){return 'ERR '+e.message}};
 const root=async q=>{await D.db.exec('reset role');try{return (await D.db.query(q)).rows}finally{await D.db.exec('set role authenticated')}};
 const share=(osm,lang,g)=>call('share_place_guide($1,$2,$3::jsonb)',osm,lang,g),read=(lang,...ids)=>call('place_guides_for($1::jsonb,$2)',ids,lang),age=(osm,days,lang='en')=>root(`update place_guides set made=current_date-${days} where osm='${osm}' and lang='${lang}'`);
 // the database on its own
 await call('remember_places($1::jsonb)',[K('W1','Alpha'),K('W2','Beta'),K('W3','Gamma')]);
 ok('db: the first guide is kept',await share('W1','en',G(['Lion','Clock','Tiger'],{from:'Smith family',visit:'2026-12-31',today:[{text:'x'}],notes:'our hotel'}))==='new');
 let v=await read('en','W1','W2');ok('db: everybody reads it',v.length===1&&v[0].lang==='en'&&v[0].due===false&&v[0].guide.rooms[0].items.length===3,v);
 ok('db: only the text about the place is kept',!/Smith|visit|today|hotel|seen/.test(JSON.stringify(v))&&Object.keys(v[0].guide).sort().join()==='place,practical,rooms',v[0].guide);
 const cols=(await root("select string_agg(column_name,',' order by ordinal_position) c from information_schema.columns where table_name='place_guides'"))[0].c;ok('db: no word of who',cols==='osm,lang,guide,made,other,doubts',cols);
 ok('db: a home or a hotel has no guide',await share('N77','en',G(['Sofa']))==='unknown place');
 ok('db: without links it is not taken',await share('W2','en',G([],{rooms:[{room:'A',items:[I('x',{source:'javascript:alert(1)'})]}]}))==='no links');
 ok('db: nonsense is refused',/Invalid guide/.test(await share('W2','en',{rooms:'x'}))&&/Invalid language/.test(await share('W2','EN-us',G(['a'])))&&/Invalid guide/.test(await share('W2','en',[1])));
 ok('db: a young guide stays',await share('W1','en',G(['Lion','Other']))==='fresh');
 await age('W1',31);v=await read('en','W1');ok('db: after a month it is due',v[0].due===true);
 ok('db: a very different answer waits',await share('W1','en',G(['Car','Boat','Plane']))==='waiting'&&(await read('en','W1'))[0].guide.rooms[0].items[0].name==='Lion');
 ok('db: the same answer twice is one opinion',await share('W1','en',G(['Car','Boat','Plane']))==='waiting');
 ok('db: an answer like the old one takes its place',await share('W1','en',G(['Lion','New clock','Bear']))==='updated');v=await read('en','W1');ok('db: young again',v[0].due===false&&v[0].guide.rooms[0].items[1].name==='New clock',v);
 await age('W1',40);await share('W1','en',G(['Car','Boat','Plane']));ok('db: a second opinion like the waiting one wins',await share('W1','en',G(['Car','Boat','Train']))==='updated');
 await age('W1',8);ok('db: a place seldom added: a week is not old',(await read('en','W1'))[0].due===false);for(let i=0;i<10;i++)await call('count_places($1::jsonb)',['W1','W99']);ok('db: a place often added: a week is old',(await read('en','W1'))[0].due===true);
 v=(await root("select added,used::text u,extract(day from used) d from places where osm='W1'"))[0];ok('db: the counter knows only the number and the month',v.added===10&&Number(v.d)===1,v);
 await root("update places set used=current_date-200 where osm='W1'");await age('W1',190);ok('db: nobody for half a year: left alone',(await read('en','W1'))[0].due===false);await call('count_places($1::jsonb)',['W1']);ok('db: added again: it comes back',(await read('en','W1'))[0].due===true);
 await share('W1','de',G(['Löwe']));ok('db: own language first',(await read('de','W1'))[0].lang==='de');ok('db: no guide in it: English',(await read('fr','W1'))[0].lang==='en');await share('W2','de',G(['Uhr']));ok('db: no English: any other',(await read('fr','W2'))[0].lang==='de');
 await call('doubt_place_guide($1,$2)','W2','de');ok('db: one doubt: a new look is offered',(await read('de','W2'))[0].due===true);await call('doubt_place_guide($1,$2)','W2','de');await call('doubt_place_guide($1,$2)','W2','de');ok('db: three doubts: not shown',(await read('de','W2')).length===0);ok('db: and any good answer replaces it',await share('W2','de',G(['Glocke']))==='updated'&&(await read('de','W2')).length===1);
 ok('db: the table is closed',/permission denied/.test(await call('(select count(*) from place_guides)'))&&/permission denied/.test(await call('guide_due(current_date,0,0,null)')));
 await D.db.exec('reset role');const anon=(await D.q("select bool_or(has_function_privilege('anon',p.oid,'execute')) a from pg_proc p where proname in ('count_places','place_guides_for','share_place_guide','doubt_place_guide','plain_guide','guides_alike','guide_due')"))[0];await D.db.exec('set role authenticated');ok('db: not for people who are not signed in',!anon.a,anon);
 if(process.env.DB_ONLY)return;

 await root('delete from place_guides');await root("update places set added=0,used=null");await share('W1','en',G(['Lion','Clock','Tiger']));await share('W2','de',G(['Uhr','Turm'],{place:'Beta Haus'}));
 const calls=[];let fail=false,slow=0;global.dbHook=async(q,url)=>{const t=new URL(url).pathname.split('/').pop();if(q.method()==='OPTIONS')return;if(url.includes('/rpc/')&&/my_|members|people/.test(t))return{body:[]};if(!['remember_places','count_places','place_guides_for','share_place_guide','doubt_place_guide'].includes(t))return;const b=JSON.parse(q.postData()||'{}');calls.push([t,b]);if(fail)return{status:503,body:{message:'down'}};
  const k=Object.keys(b),r=await call(t+'('+k.map((x,i)=>x+'=>$'+(i+1)+(typeof b[x]==='object'?'::jsonb':'')).join()+')',...k.map(x=>b[x]));return String(r).startsWith('ERR')?{status:400,body:{code:'P0001',message:r}}:{body:r}};
 await run(F,async(pg,{errs,cx})=>{const W=(ms=400)=>pg.waitForTimeout(ms),T=s=>pg.evaluate(s=>document.querySelector(s)?.innerText.replace(/\s+/g,' ').trim()||'',s);await cx.grantPermissions(['clipboard-read','clipboard-write'],{origin:'https://yuraka1.github.io'});
  const answer=async o=>{await pg.evaluate(t=>{navigator.clipboard.readText=async()=>t},JSON.stringify(o));await pg.click('#guideBody >> text=2. Paste the answer',{timeout:3000});await W(900)},question=async()=>{await pg.evaluate(()=>{window.__q='';const c=document.execCommand;document.execCommand=function(){window.__q=document.activeElement.value;return true};guideAsk.addEventListener('click',e=>e.preventDefault())});await pg.click('#guideAsk');await W(200);return pg.evaluate(()=>__q)};
  await pg.evaluate(()=>{localStorage.setItem('lw-route-meta',JSON.stringify({title:'Prague',city:'Prague',date:dayKey(),startTime:'10:00'}));lwShowScreen('route');render()});await W();
  ok('nothing is known yet: guides for 3 stops',(await T('#makeGuides'))==='Make guides for the 3 stops',await T('#guidesCard'));
  await pg.evaluate(()=>{keepIn('lw-osm',placeKey(stops[0]),'W1');keepIn('lw-osm',placeKey(stops[1]),'W2');return lwSharedGuides()});await W(600);
  let s=await T('#guidesCard');ok('they come by themselves; the one in another language can still be made',s.startsWith('Make guides for the 2 stops')&&s.includes('2 guides are ready, made by visitors before you.'),s);
  await pg.evaluate(()=>guidesCard.scrollIntoView({block:'center'}));await pg.screenshot({path:__dirname+'/out/g1.png'});
  await pg.evaluate(()=>lwSharedGuides());await W();ok('a place is counted once a month from one phone',calls.filter(c=>c[0]==='count_places').length===1&&(await root("select added from places where osm='W1'"))[0].added===1,calls.map(c=>c[0]));ok('and not asked about all the time',calls.filter(c=>c[0]==='place_guides_for').length===1);
  ok('only numbers of places and the language go out',JSON.stringify(calls.find(c=>c[0]==='place_guides_for')[1])==='{"p_osm":["W1","W2"],"p_lang":"en"}');
  await pg.evaluate(()=>openGuide(stops[0]));await W();s=await T('#guideBody');ok('the shared guide on the screen',/Another visitor made this guide on /.test(s)&&s.includes('Lion')&&s.includes('Count Lion')&&s.includes('Make our own guide')&&s.includes('Something is wrong here')&&!s.includes('may be out of date'),s);
  ok('exhibitions of the day are asked with the hours',s.includes('For exhibitions and closed rooms on your day')===(await pg.evaluate(()=>guideOf(stops[0]).visit!==visitDate(stops[0])&&dayOpen())),s);
  await pg.screenshot({path:__dirname+'/out/g2.png'});
  await pg.evaluate(()=>{localStorage.setItem('lw-guide-kids','0');showGuide()});ok('no children: no tasks for them',!(await T('#guideBody')).includes('Count Lion'));await pg.evaluate(()=>{localStorage.removeItem('lw-guide-kids');showGuide()});
  await pg.click('.guide-item input');await W(200);
  // another language
  await pg.evaluate(()=>{closeGuide();openGuide(stops[1])});await W();s=await T('#guideBody');ok('in another language: read it, or make it in ours',s.includes('This guide is in German.')&&(await T('#guideRenew'))==='Make it in English'&&s.includes('Turm'),s);await pg.screenshot({path:__dirname+'/out/g3.png'});
  await pg.click('#guideRenew');await W(200);s=await T('#guideBody');ok('a short form',s.startsWith('ChatGPT looks at every line of this guide again and writes it in English.')&&!s.includes('How long do you have'),s);
  let q=await question();ok('the question carries the guide we have',q.startsWith('Check and correct a guide for one place: Beta')&&q.includes(', in German. Look at every line')&&q.includes('"name":"Turm"')&&q.includes('Write all texts in English')&&q.includes('do not mention us')&&!/"seen"|"shared"/.test(q),q);
  await answer({...G(['Clock of Beta','Tower'],{place:'Beta House',from:'Smith family'}),language:'en',today:[{text:'Late opening',source:''}]});s=await T('#guideBody');ok('now in our language',s.includes('Clock of Beta')&&!s.includes('This guide is in'),s);await W(600);
  let v=await read('en','W2');ok('and the next visitor has it',v[0]?.lang==='en'&&v[0].guide.rooms[0].items[1].name==='Tower'&&!/Smith|Late opening/.test(JSON.stringify(v)),v);ok('the German one is still there',(await read('de','W2'))[0].lang==='de');
  // out of date
  await age('W1',31);await pg.evaluate(()=>{closeGuide();location.reload()});await pg.waitForTimeout(3500);await pg.evaluate(()=>lwSharedGuides());await W(500);await pg.evaluate(()=>openGuide(stops[0]));await W();s=await T('#guideBody');ok('after a month the next visitor is asked to look',s.includes('This guide may be out of date.')&&(await T('#guideRenew'))==='Check it with ChatGPT',s);ok('our ticks stay',s.includes('1 of 3 seen'),s);
  await pg.screenshot({path:__dirname+'/out/g4.png'});await pg.click('#guideRenew');await W(200);q=await question();
  await pg.reload();await pg.waitForTimeout(3500);ok('the phone closed the app at ChatGPT: the same short form',(await T('#guideBody')).startsWith('ChatGPT looks at every line'));
  fail=true;await answer({...G(['Lion','Clock','Bear']),language:'en'});ok('no connection: ours is here, and waits for the others',(await T('#guideBody')).includes('Bear')&&await pg.evaluate(()=>storedList('lw-guides-to-share').length)===1);fail=false;await pg.evaluate(()=>lwSharedGuides());await W(500);
  v=await read('en','W1');ok('sent later, and it takes the place of the old one',v[0].guide.rooms[0].items[2].name==='Bear'&&!v[0].due&&await pg.evaluate(()=>!storedList('lw-guides-to-share').length),v);
  // a place the map does not know: a home or a hotel
  await pg.evaluate(()=>{closeGuide();openGuide(stops[2])});await W();s=await T('#guideBody');ok('it says who can read it',s.includes('Visitors after you can read this guide too: only the text about the place, nothing about you.'),s);await answer(G(['Sofa']));ok('a place the map does not know is never sent',!calls.some(c=>JSON.stringify(c).includes('Sofa')));
  await pg.evaluate(()=>closeGuide());
  // what is only true on the day comes with the opening hours
  q=await pg.evaluate(()=>hoursPrompt(activeStopsNow(),dayKey()));ok('the question about hours also asks what is on that day',/For places 1, 2, 3 also look for what is only true on that date/.test(q),q);
  await pg.evaluate(()=>{writeCheck({date:addDays(dayKey(),1),keys:activeStopsNow().map(hoursKey)});takeHours(JSON.stringify({hours:[{stop:1,state:'open',open:'10:00',close:'17:00',today:[{text:'Night of lamps',source:'https://a.example/n'}],shut:[{text:'Hall 2'}]}]}))});await W();ok('and it stands in the guide',await pg.evaluate(()=>{const g=guideOf(stops[0]);return g.today[0].text==='Night of lamps'&&g.closed[0].text==='Hall 2'&&g.visit===addDays(dayKey(),1)}));
  // the language is chosen in the menu
  await pg.evaluate(()=>lwToggleAccountMenu(true));await W();s=await T('#moneyChoice');ok('the menu: guides in our language, by its own name',s.includes('Guides in')&&await pg.evaluate(()=>menuLanguage.selectedOptions[0].text==='English'&&[...menuLanguage.options].some(o=>o.text==='Русский')&&[...menuLanguage.options].some(o=>o.text==='Deutsch')),s);await pg.screenshot({path:__dirname+'/out/g5.png'});
  await pg.selectOption('#menuLanguage','de');await W(900);ok('it goes to the account',(await pg.evaluate(()=>localStorage.getItem('lw-language-new')))===null&&await pg.evaluate(()=>guidePrompt(stops[0],60,true).includes('Write all texts in German')));
  ok('a guide made here is not thrown away for another language',await pg.evaluate(()=>guideOf(stops[1]).own&&guideOf(stops[1]).lang==='en'));
  await pg.evaluate(()=>{localStorage.removeItem('lw-language');localStorage.removeItem('lw-guides')});await pg.reload();await pg.waitForTimeout(3500);ok('a new phone gets the language from the account',await pg.evaluate(()=>guideLang())==='de');await pg.evaluate(()=>lwSharedGuides());await W(500);ok('and its guides',await pg.evaluate(()=>guideOf(stops[1])?.lang)==='de'&&await pg.evaluate(()=>guideOf(stops[0])?.lang)==='en');
  await pg.evaluate(()=>openGuide(stops[1]));await W();await pg.click('#guideWrong');await W(500);s=await T('#guideBody');ok('something is wrong: thanks, and a look can be taken at once',s.includes('Thank you. The next visitor will be asked to check it.')&&(await T('#guideRenew'))==='Check it with ChatGPT'&&(await root("select doubts from place_guides where osm='W2' and lang='de'"))[0].doubts===1,s);
  const lang=async(l,names)=>pg.evaluate(([l,names])=>{localStorage.removeItem('lw-language');Object.defineProperty(navigator,'language',{value:l,configurable:true});const was=stops;stops=names.map(name=>({name}));const r=guideLang();stops=was;return r},[l,names]);
  ok('the phone says the language, or else the plan',await lang('fr-CA',['Louvre'])==='fr'&&await lang('en-GB',['Карлов мост'])==='ru'&&await lang('en-GB',['Київська площа, міст'])==='uk'&&await lang('no',['x'])==='nb'&&await lang('tlh',['x'])==='en');
  await pg.setViewportSize({width:320,height:568});ok('small phone: nothing sticks out',await pg.evaluate(()=>document.documentElement.scrollWidth<=320));
  ok('no page errors',!errs.length,errs);
 },{stops:S});
})().catch(e=>{console.error(e);process.exit(1)});
