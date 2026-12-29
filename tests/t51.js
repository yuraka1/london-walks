// The map: OpenFreeMap, and the plain one when it does not come. Places found through Google leave only a name and a point from OpenStreetMap.
const fs=require('fs');const F=require('path').join(__dirname,'..','index.html');
const src=fs.readFileSync(__dirname+'/run.js','utf8').replace("return r.abort()});","if(global.outside){const x=await global.outside(url);if(x)return r.fulfill({headers:h,contentType:'application/json',body:JSON.stringify(x)})}return r.abort()});");
if(!src.includes('global.outside'))throw Error('run.js changed');
const m={exports:{}};new Function('require','module','__dirname',src)(require,m,__dirname);const run=m.exports;
const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(c?'':' '+JSON.stringify(x)));if(!c)process.exitCode=1};
const S=[{name:'Start',address:'Start',lat:51.5,lon:-.1,visitMinutes:30},{name:'Finish',address:'Finish',lat:51.51,lon:-.1,visitMinutes:30}];
const G=(name,lat,lon)=>({id:'gid-'+name,displayName:{text:name},formattedAddress:'SECRET STREET 5',location:{latitude:lat,longitude:lon},rating:4.6,userRatingCount:900,regularOpeningHours:{weekdayDescriptions:['Monday: 9:00 AM – 5:00 PM'],periods:[0,1,2,3,4,5,6].map(day=>({open:{day,hour:0,minute:0},close:{day,hour:23,minute:59}}))}});
const osm=(name,lat,lon,key='amenity')=>({properties:{name,osm_key:key,osm_value:'x'},geometry:{coordinates:[lon,lat]}});
const STYLE={version:8,sources:{},layers:[{id:'ground',type:'background',paint:{'background-color':'#dde6e0'}}]};
(async()=>{
 let photon=()=>null,nominatim=()=>null;const asked=[];
 global.outside=url=>{if(url.includes('openfreemap.org/styles/'))return STYLE;if(url.includes('photon.komoot.io')){asked.push(url);return photon(url)}if(url.includes('nominatim'))return nominatim(url);return null};
 await run(F,async(pg,{errs})=>{const W=(ms=500)=>pg.waitForTimeout(ms);await W(1500);
  const look=()=>pg.evaluate(()=>({gl:document.querySelectorAll('#map .leaflet-gl-layer canvas').length,plain:document.querySelectorAll('#map .leaflet-tile-container').length,credit:document.querySelector('#map .leaflet-control-attribution').textContent,zoom:map.getMaxZoom()}));
  let s=await look();ok('the map is drawn by OpenFreeMap, with its credit',s.gl===1&&!s.plain&&s.credit==='© OpenMapTiles © OpenStreetMap'&&await pg.evaluate(()=>{const c=document.querySelector('#map .leaflet-control-attribution');return c.offsetHeight<22&&c.querySelectorAll('a').length===2})&&s.zoom===19,s);
  ok('it fills the whole map and follows it',await pg.evaluate(async()=>{map.setView([51.52,-.12],15,{animate:false});await new Promise(r=>setTimeout(r,200));let gl;map.eachLayer(l=>{if(l.getMaplibreMap)gl=l.getMaplibreMap()});const c=gl.getCenter(),a=gl.getContainer().getBoundingClientRect(),b=map.getContainer().getBoundingClientRect();return Math.abs(c.lat-51.52)<1e-4&&Math.abs(c.lng+.12)<1e-4&&Math.abs(gl.getZoom()-14)<1e-6&&a.width>=b.width&&a.height>=b.height}));
  // along the route
  const search=async list=>{await pg.evaluate(l=>{openTools();window.lwSearchPlaces=async()=>({places:l});findNearbyPlaces()},list);await pg.click('#nearbySearchButton');await W();await pg.click('#nearbyResults button:has-text("Add to route")');await W(700)};
  const added=()=>pg.evaluate(()=>stops.find(s=>!['Start','Finish'].includes(s.name))),all=()=>pg.evaluate(()=>JSON.stringify({...localStorage}));
  await pg.evaluate(()=>{document.getElementById('routeOptions').open=true});
  photon=url=>url.includes('/reverse')?null:{features:[osm('Tea Room Hotel',51.5051,-.1001),osm('Tea Room',51.5080,-.1),osm('Tea Room',51.5052,-.1002)]};
  await search([G('Tea Room',51.505,-.1)]);let a=await added();ok('along the way: its name, and the nearest point of that name from OpenStreetMap',a?.name==='Tea Room'&&a.address==='Tea Room'&&a.lat===51.5052&&a.lon===-.1002,a);
  ok('nothing else from Google is kept',!/SECRET|gid-|googlePlace|Monday: 9|4\.6/.test(await all()));ok('no second look is planned',await pg.evaluate(()=>localStorage.getItem('lw-compare'))!=='1');
  await pg.evaluate(()=>removeStop(stops.findIndex(s=>s.name==='Tea Room')));photon=url=>url.includes('/reverse')?{features:[osm('Number 7',51.5053,-.1003)]}:{features:[]};
  await search([G('Unknown Bar',51.505,-.1)]);a=await added();ok('unknown there: the nearest thing on the map, under the name that was chosen',a?.name==='Unknown Bar'&&a.lat===51.5053,a);
  await pg.evaluate(()=>removeStop(stops.findIndex(s=>s.name==='Unknown Bar')));photon=()=>null;nominatim=url=>url.includes('/search')?[{name:'Quiet Bar',category:'amenity',type:'bar',lat:'51.5054',lon:'-0.1004'}]:null;
  await search([G('Quiet Bar',51.505,-.1)]);a=await added();ok('the first search is silent: the second one is asked',a?.name==='Quiet Bar'&&a.lat===51.5054&&a.lon===-.1004,a);await pg.evaluate(()=>removeStop(stops.findIndex(s=>s.name==='Quiet Bar')));nominatim=()=>null;
  await search([G('Silent Bar',51.505,-.1)]);a=await added();ok('no answer: it is added all the same and looked up later',a?.name==='Silent Bar'&&await pg.evaluate(()=>localStorage.getItem('lw-compare'))==='1',a);await pg.evaluate(()=>removeStop(stops.findIndex(s=>s.name==='Silent Bar')));
  // plan B, and arriving there
  photon=url=>url.includes('/reverse')?null:{features:[osm('City Gallery',51.5031,-.1004,'tourism')]};
  await pg.evaluate(l=>{localStorage.removeItem('lw-compare');window.lwSearchPlaces=async()=>({places:l});openPlanB()},[G('City Gallery',51.503,-.1)]);await W();await pg.click('#planCard .plan-grid button');await W();await pg.click('#planCard .plan-row button');await W(700);a=await added();
  ok('plan B: the same',a?.name==='City Gallery'&&a.lat===51.5031&&!/SECRET|gid-|Monday: 9/.test(await all()),a);
  ok('the app sees that we have arrived',await pg.evaluate(()=>{startWalk();const s=stops.find(isAhead);notePosition({lat:51.503,lon:-.1,accuracy:10});return s.name==='City Gallery'&&isHere(s)}));
  // parking
  photon=url=>url.includes('/reverse')?null:{features:[osm('Bridge Car Park',51.4991,-.1009)]};
  await pg.evaluate(l=>{endWalk();stops=stops.filter(s=>['Start','Finish'].includes(s.name));save();window.lwSearchPlaces=async b=>({places:b.customQuery?[]:l});void findBases('car')},[G('Bridge Car Park',51.499,-.101)]);await W();await pg.click('#howCard button:has-text("Plan it this way")');await W(1200);a=await pg.evaluate(()=>stops.find(s=>/Car Park/.test(s.name)));
  ok('parking: the same',a?.lat===51.4991&&a.address==='Bridge Car Park'&&!/SECRET|gid-/.test(await all()),a);
  ok('every search came to OpenStreetMap',asked.length>=5);ok('no errors',!errs.length,errs)},{stops:S});
 // OpenFreeMap does not answer
 global.outside=()=>null;
 await run(F,async(pg,{errs})=>{await pg.waitForTimeout(2500);const s=await pg.evaluate(()=>({gl:document.querySelectorAll('#map .leaflet-gl-layer').length,plain:document.querySelectorAll('#map .leaflet-tile-container').length,credit:document.querySelector('#map .leaflet-control-attribution').textContent}));ok('no answer: the plain map takes its place',!s.gl&&s.plain>0&&s.credit.includes('© OpenStreetMap')&&!s.credit.includes('OpenFreeMap'),s);await pg.evaluate(()=>{map.setZoom(12);map.invalidateSize()});await pg.waitForTimeout(600);ok('and nothing breaks',!errs.length,errs)},{stops:S});
})().catch(e=>{console.log('FAIL '+e.stack);process.exitCode=1});
