// Known places: what the map says about our stops is shared, and offered with one button in "＋ Add" and "Places on the way".
const {join}=require('path'),fs=require('fs');const F=process.argv[2]||join(__dirname,'..','index.html');
const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(c?'':' '+JSON.stringify(x)));if(!c)process.exitCode=1};
const src=fs.readFileSync(__dirname+'/run.js','utf8').replace("if(url.includes('supabase.co')){","if(url.includes('supabase.co')){if(global.dbHook){const z=await global.dbHook(q,url);if(z!==undefined)return r.fulfill({status:z.status||200,headers:h,contentType:'application/json',body:JSON.stringify(z.body)})}");
const m={exports:{}};new Function('require','module','__dirname',src)(require,m,__dirname);const run=m.exports;
global.valhalla=()=>({});
const P=(name,lat,lon)=>({name,address:name,lat,lon,visitMinutes:30,arrivalTime:'',openingHours:'',notes:'',fixed:false});
const S=[P('Alpha',50.086,14.4237),P('Beta',50.088,14.4206),P('Gamma',50.087,14.4208)];
const K=(osm,name,lat,lon,type)=>({osm,name,lat,lon,type});
(async()=>{
 const D=await require('./db.js')(),call=async(f,...a)=>{try{return (await D.q(`select ${f} v`,a.map(x=>typeof x==='object'?JSON.stringify(x):x)))[0].v}catch(e){return 'ERR '+e.message}};
 // the database on its own
 let v=await call('remember_places($1::jsonb)',[K('W1','Old Tower Museum',50.0871,14.4212,'tourism=museum'),K('N2','Quiet Garden',50.0885,14.4215,'leisure=garden'),K('N3','Our Hotel',50.087,14.421,'tourism=hotel'),K('N4','Somebody home',50.087,14.421,'building=house'),K('x','Broken',50,14,'leisure=park'),K('N5','Far Park',50.2,14.42,'leisure=park'),{osm:'N6'},K('N7','No place','abc',14,'leisure=park')]);
 ok('museum, garden and park get in; hotel, home and broken lines do not',v===3,v);
 v=await call('remember_places($1::jsonb)',[K('W1','Changed by a joker',1,1,'tourism=museum')]);ok('a known place cannot be renamed or moved',v===0,v);
 v=await call('known_places($1::jsonb,1500)',[{lat:50.087,lon:14.4208}]);ok('near the point, the nearest first',Array.isArray(v)&&v.map(p=>p.name).join()==='Old Tower Museum,Quiet Garden',v);
 v=await call('known_places($1::jsonb,100)',[{lat:50.087,lon:14.4208}]);ok('the radius counts',v.length===1,v);
 ok('too many points are refused',String(await call('known_places($1::jsonb,100)',Array(26).fill({lat:50,lon:14}))).includes('Invalid points'));
 v=await call('(select count(*) from places)');ok('the table cannot be read directly',String(v).includes('permission denied'),v);
 await D.db.exec('reset role');const cols=(await D.q("select string_agg(column_name,',' order by ordinal_position) c from information_schema.columns where table_name='places' and table_schema='public'"))[0].c;ok('no word of who; of the time only the month',cols==='osm,name,lat,lon,type,visits,minutes,added,used',cols);
 const anon=(await D.q("select has_function_privilege('anon','known_places(jsonb,integer)','execute') a,has_function_privilege('anon','remember_places(jsonb)','execute') b"))[0];ok('not for people who are not signed in',!anon.a&&!anon.b,anon);
 for(let i=0;i<5;i++)await D.q('insert into places(osm,name,lat,lon,type) values($1,$2,$3,$4,$5)',['N9'+i,'Cafe '+'ABCDE'[i],50.0874+i*.0004,14.4225,'amenity=cafe']);await D.db.exec('set role authenticated');
 // the app
 const sent=[];let fail=false;global.dbHook=async(q,url)=>{const t=new URL(url).pathname.split('/').pop();if(q.method()==='OPTIONS'||!['known_places','remember_places'].includes(t))return;const b=JSON.parse(q.postData()||'{}');if(fail)return{status:500,body:{message:'down'}};if(t==='remember_places')sent.push(b);
  const r=t==='known_places'?await call('known_places($1::jsonb,$2)',b.p_points,b.p_radius):await call('remember_places($1::jsonb)',b.p_places);return String(r).startsWith('ERR')?{status:400,body:{message:r}}:{body:r}};
 await run(F,async(pg,{errs})=>{const W=(ms=500)=>pg.waitForTimeout(ms),T=s=>pg.evaluate(s=>document.querySelector(s)?.innerText.replace(/\s+/g,' ').trim()||'',s),names=()=>pg.evaluate(()=>stops.map(s=>s.name).join());
  await pg.evaluate(()=>toggleAdd());await W();let s=await T('#addKnown');
  ok('＋ Add: known places with kind and distance',s.startsWith('Or a known place nearby')&&/Old Tower Museum 🏛️ Museum · \d+ m from Gamma/.test(s)&&!s.includes('Far Park'),s);
  ok('four at first, the rest on demand',await pg.locator('#addKnown .extra-place').count()===4&&s.endsWith('Show all 7'),s);await pg.screenshot({path:__dirname+'/out/known1.png'});
  await pg.click('#addKnown >> text=Show all 7');ok('all of them',await pg.locator('#addKnown .extra-place').count()===7);
  await pg.click('[aria-label="Add Old Tower Museum"]');await W();ok('one tap: in the route, the form closes',(await names()).includes('Old Tower Museum')&&(await names()).split(',').length===4&&await pg.evaluate(()=>getComputedStyle(addPanel).display==='none'),await names());
  ok('its kind is known',await pg.evaluate(()=>kindOf(stops.find(s=>s.name==='Old Tower Museum')))==='museum');
  await pg.evaluate(()=>toggleAdd());await W();ok('it is not offered again',await pg.locator('#addKnown .extra-place').count()===4&&!await pg.locator('[aria-label="Add Old Tower Museum"]').count());await pg.evaluate(()=>toggleAdd());
  await pg.evaluate(()=>undoLate());ok('Undo takes it out',!(await names()).includes('Old Tower Museum'),await names());
  await pg.evaluate(()=>{openTools();return findNearbyPlaces()});await W();s=await T('#routeExtraResults');ok('on the way: known places first, Google on demand',s.startsWith('Known places on the way')&&s.endsWith('Search Google for more')&&!await pg.isVisible('#nearbySearchButton'),s);await pg.screenshot({path:__dirname+'/out/known2.png'});
  await pg.click('text=Search Google for more');ok('the Google search opens',await pg.isVisible('#nearbySearchButton'));
  // learning
  await pg.evaluate(()=>{sharePlace({name:'City Theatre',group:'amenity',type:'theatre',osm:'W77',lat:50.0869,lon:14.422});sharePlace({name:'Grand Hotel',group:'tourism',type:'hotel',osm:'N78',lat:50.08,lon:14.42});sharePlace({name:'Lot',group:'leisure',type:'park',osm:'N79',lat:50.08,lon:14.42},{name:'Parking: Lot'});shareAsked('Letna Park',{properties:{name:'Letna Park',osm_key:'leisure',osm_value:'park',osm_type:'R',osm_id:80},geometry:{coordinates:[14.42,50.096]}});shareAsked('Some street 5',{properties:{name:'Corner cafe',osm_key:'amenity',osm_value:'cafe',osm_type:'N',osm_id:81},geometry:{coordinates:[14.42,50.096]}})});
  fail=true;await pg.evaluate(()=>lwSendPlaces());ok('no connection: they wait on the phone',await pg.evaluate(()=>storedList('lw-to-share').length)===2,await pg.evaluate(()=>localStorage.getItem('lw-to-share')));
  fail=false;await pg.evaluate(()=>lwSendPlaces());const b=sent.at(-1)?.p_places||[];ok('theatre and park are sent, not the hotel, the parking or an address',b.map(p=>p.name).join()==='City Theatre,Letna Park',b);
  ok('only what the map says is sent',b.every(p=>Object.keys(p).sort().join()==='lat,lon,name,osm,type'),b);
  const n=sent.length;await pg.evaluate(()=>{sharePlace({name:'City Theatre',group:'amenity',type:'theatre',osm:'W77',lat:50.0869,lon:14.422});return lwSendPlaces()});ok('nothing is sent twice',sent.length===n);
  await pg.evaluate(()=>findNearbyPlaces());await W();ok('and it is offered from now on',(await pg.evaluate(async()=>(await lwKnownPlaces(walkPoints(),600)).map(p=>p.name))).includes('City Theatre'));
  // stops from before: asked about once
  const asked=await pg.evaluate(async()=>{let n=0;const real=window.fetch,soon=window.setTimeout;window.setTimeout=(f,ms,...a)=>soon(f,ms===1500?0:ms,...a);window.fetch=async(u,...a)=>{if(!String(u).includes('photon'))return real(u,...a);n++;const q=new URL(u).searchParams.get('q');return new Response(JSON.stringify({features:q==='Beta'?[{properties:{name:'Beta',osm_key:'tourism',osm_value:'museum',osm_type:'W',osm_id:900},geometry:{coordinates:[14.4206,50.088]}}]:[]}))};stops.push({name:'Hotel: Roma',address:'x',lat:50.08,lon:14.42});await learnStops();const first=n;await learnStops();stops.pop();window.fetch=real;window.setTimeout=soon;return {first,again:n-first,wait:storedList('lw-to-share').map(p=>p.name)}});
  ok('older stops: each asked about once, not the hotel',asked.first===3&&asked.again===0&&asked.wait.join()==='Beta',asked);
  // the man on the button before the start
  const man=()=>pg.evaluate(()=>{dressMan();const m=document.querySelector('.menu-pin');return{wait:m.classList.contains('waiting'),walk:m.classList.contains('steps'),sign:getComputedStyle(m.querySelector('.pin-start')).display!=='none',moves:m.getAnimations({subtree:true}).some(a=>/^wait-/.test(a.animationName))}});
  let g=await man();ok('before the start he jumps beside the sign',g.wait&&g.sign&&g.moves&&!g.walk,g);
  await pg.evaluate(()=>startWalk());await W();g=await man();ok('on the walk he walks, the sign is gone',!g.wait&&!g.sign&&!g.moves&&g.walk,g);
  await pg.evaluate(()=>{endWalk();stops[0].visited=true;render()});g=await man();ok('a walk that is half done has no Start sign',!g.wait&&!g.sign,g);await pg.evaluate(()=>{stops[0].visited=false;render()});
  fail=true;await pg.evaluate(()=>{openTools();return findNearbyPlaces()});await W();ok('no known places: the Google search at once',await pg.isVisible('#nearbySearchButton')&&await T('#routeExtraResults .known')==='');
  ok('no page errors',!errs.length,errs);
 },{stops:S});
})().catch(e=>{console.error(e);process.exit(1)});
