// Where to now? It is asked on a pause and after the last stop, not on the plan. A hotel is remembered for the next days.
const {join}=require('path'),run=require('./run.js');const F=process.argv[2]||join(__dirname,'..','index.html');
const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(c?'':' '+JSON.stringify(x)));if(!c)process.exitCode=1};
global.valhalla=()=>({});
const P=(name,lat,lon,day)=>({name,address:name,lat,lon,visitMinutes:30,arrivalTime:'',openingHours:'',notes:'',fixed:false,...(day?{day}:{})});
const S=[P('Alpha',50.086,14.4237),P('Beta',50.088,14.4206),P('Gamma',50.087,14.4208)];
(async()=>{await run(F,async(pg,{errs})=>{const W=(ms=400)=>pg.waitForTimeout(ms);await pg.clock.install({time:new Date('2026-12-28T11:00:00')});
 await pg.evaluate(()=>{window.lwSearchPlaces=async()=>window.noStation?{places:[]}:{places:[{displayName:{text:'Mustek station'},formattedAddress:'x',location:{latitude:50.0835,longitude:14.4240}}]};window.findNearRoute=async t=>t==='Hotel Roma'?{lat:50.081,lon:14.405}:null});
 const st=()=>pg.evaluate(()=>({on:walkOn(),box:document.querySelector('.go-back')?.innerText.replace(/\s+/g,' ')||'',all:visitProgress.innerText.replace(/\s+/g,' '),href:document.getElementById('navigateNext')?.href||'',n:stops.length,end:[1,2,3].map(n=>savedMeta().endAt?.[n]?.name||'-').join(),start:[1,2,3].map(n=>savedMeta().startAt?.[n]?.name||'-').join(),wide:document.documentElement.scrollWidth>innerWidth}));
 const begin=(list=S,days=[])=>pg.evaluate(([S,days])=>{localStorage.setItem('lw-route-meta',JSON.stringify({title:'Prague',date:'2026-12-28',startTime:'11:00'}));localStorage.setItem('lw-finish-mode','last');finishMode='last';stops=S.map(s=>({...s}));setDays(days);if(days.length)showDay(1);save();startWalk();toggleVisited(0);toggleVisited(1)},[list,days]);
 const pause=async()=>{await pg.evaluate(()=>endWalk());await W()},hit=async t=>{await pg.click('.go-back >> text='+t);await W(600)};
 await begin();await W();ok('on the way nothing is asked',(await st()).box==='',await st());
 await pause();let s=await st();ok('paused: where to now, three answers',s.box==='Where do you go now? The start A hotel or flat The nearest station'&&s.all.includes('Continue the walk')&&!s.wide,s);await pg.screenshot({path:__dirname+'/out/go1.png'});
 await hit('The start');s=await st();ok('the way there at once',s.all.includes('Show the way to Alpha')&&s.href.includes('50.086')&&s.box==='',s);
 await pg.click('#visitProgress >> text=Somewhere else');await W();await hit('The nearest station');s=await st();ok('another answer: the station',s.all.includes('Show the way to Station: Mustek'),s);
 await pg.evaluate(()=>startWalk());await W();s=await st();ok('the walk goes on, the finish is remembered',s.on&&await pg.evaluate(()=>backTo()[0]?.name==='Station: Mustek'),s);
 // no station, and an unknown hotel
 await begin();await pause();await pg.evaluate(()=>{noStation=true;foundPlaces.clear()});await hit('The nearest station');s=await st();ok('no station: said, the answers stay',s.box.includes('No station found nearby.')&&s.box.includes('A hotel or flat'),s);
 await hit('A hotel or flat');await pg.fill('#goField','Nowhere Inn');await hit('Find');s=await st();ok('hotel not found: what to write',s.box.includes('Not found. Write the street')&&await pg.inputValue('#goField')==='Nowhere Inn',s);await hit('Not now');ok('and a way out of it',(await st()).box.startsWith('Where do you go now?'));
 await pg.clock.setSystemTime(new Date('2026-12-28T16:00:00'));await pg.evaluate(()=>render());await W();ok('hours later it is not asked any more',(await st()).box==='',await st());await pg.clock.setSystemTime(new Date('2026-12-28T11:20:00'));
 // the end of a day of a trip
 const trip=[...S,P('Delta',50.0866,14.4165,2),P('Echo',50.0876,14.4175,2),P('Fox',50.09,14.41,3)].map((s,i)=>({...s,day:s.day||1}));
 await begin(trip,[1,2,3].map(n=>({n,date:'2026-12-'+(27+n),startTime:'10:00'})));await pg.evaluate(()=>toggleVisited(2));await W();s=await st();ok('after the last stop: back to the start, or somewhere else',s.all.includes('All stops visited')&&s.all.includes('Back to the start')&&s.box==='Or somewhere else? A hotel or flat The nearest station',s);await pg.screenshot({path:__dirname+'/out/go2.png'});
 await hit('A hotel or flat');await pg.screenshot({path:__dirname+'/out/go3.png'});await pg.fill('#goField','Hotel Roma');await hit('Find');s=await st();ok('the way to the hotel at once',s.all.includes('We go back to Hotel Roma')&&s.href.includes('50.081')&&s.box==='',s);
 ok('the next days begin and end there, no stop is added',s.end==='Hotel Roma,Hotel Roma,Hotel Roma'&&s.start==='-,Hotel Roma,Hotel Roma'&&s.n===6,s);
 await pg.evaluate(()=>showDay(2));await W();ok('day 2 starts at the hotel, nothing is asked',await pg.evaluate(()=>dayStart()?.name==='Hotel Roma'&&backTo()[0]?.name==='Hotel Roma'&&howCard.hidden));
 await pg.evaluate(()=>undoLate());await W();s=await st();ok('Undo takes it back for every day',s.end==='-,-,-'&&s.start==='-,-,-',s);
 ok('no page errors',!errs.length,errs);
},{stops:S})})().catch(e=>{console.error(e);process.exit(1)});
