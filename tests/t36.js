const fs=require('fs');const F=require('path').join(__dirname,'..','index.html');
const src=fs.readFileSync(__dirname+'/run.js','utf8').replace("if(url.includes('valhalla')&&global.valhalla){","if(url.includes('valhalla')){const z=await global.vh(url,JSON.parse(q.postData()));return r.fulfill({status:z.status||200,headers:h,contentType:'application/json',body:JSON.stringify(z.body)})}if(0){");
const m={exports:{}};new Function('require','module','__dirname',src)(require,m,__dirname);const run=m.exports;global.realGap=true;
const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(c?'':' '+JSON.stringify(x)));if(!c)process.exitCode=1};
const dist=(a,b)=>Math.hypot((a.lat-b.lat)*111,(a.lon-b.lon)*70);
// behaves like the real server: one question a second, nothing further than 30 km
let log=[],last=0,down=false,inside=0,together=0,busyTimes=0;
global.vh=async(url,b)=>{const now=Date.now(),kind=url.split('/').pop();inside++;together=Math.max(together,inside);await new Promise(r=>setTimeout(r,120));inside--;const gap=now-last;last=now;log.push({kind,gap,n:(b.locations||b.sources).length});
 if(down||busyTimes>0){busyTimes--;return{status:429,body:'<html>429</html>'}}if(gap<1000){log.at(-1).refused=true;return{status:429,body:'<html>429</html>'}}
 if(kind==='route'){const L=b.locations;return{body:{trip:{legs:L.slice(1).map((p,i)=>({shape:'',summary:{time:dist(L[i],p)*720,length:dist(L[i],p)}})),summary:{length:1,time:720}}}}}
 for(const s of b.sources)for(const t of b.targets)if(dist(s,t)>30)return{status:400,body:{error_code:154,error:'Path distance exceeds the max distance limit: 30000 meters'}};
 return{body:{sources_to_targets:b.sources.map(s=>b.targets.map(t=>({distance:dist(s,t),time:dist(s,t)*720})))}}};
const P=(name,lat,lon)=>({name,address:name+' st',lat,lon,visitMinutes:20});
const S=[P('Bargate',50.9025,-1.4042),P('Titanic pub',50.8978,-1.4090),P('SeaCity',50.9080,-1.4080),P('City Wall',50.9005,-1.4060),P('Park',50.9110,-1.4030)];
(async()=>{await run(F,async(pg,{errs})=>{const W=(ms=400)=>pg.waitForTimeout(ms),txt=()=>pg.evaluate(()=>(smartStartResults.textContent+orderHint.textContent).replace(/\s+/g,' '));
 await W(3500);log=[];together=0;
 // the map line is being redrawn at the same moment
 await pg.evaluate(()=>{pairTimes.clear();void route();void route();void findBestOrder()});await W(5200);let t=await txt();
 ok('several questions at once: the order is found',/min less|order is already|about the same/.test(t)&&!t.includes('did not load')&&!t.includes('rough'),t);
 ok('one question at a time, not more than one a second',together===1&&log.every(x=>!x.refused),log);ok('an outdated line is not asked for',log.filter(x=>x.kind==='route').length===1,log);
 log=[];await pg.evaluate(()=>{const p=document.getElementById('startPick');p.selectedIndex=2;p.onchange()});await W(300);ok('another start: at once, without a question',!log.length&&!(await txt()).includes('Comparing'),[log,await txt()]);
 log=[];busyTimes=2;await pg.evaluate(()=>{pairTimes.clear();void findBestOrder()});await W(6500);t=await txt();ok('busy twice, then answers',log.length===3&&!t.includes('rough')&&!t.includes('Comparing'),[log,t]);
 busyTimes=0;down=true;await pg.evaluate(()=>{pairTimes.clear();void findBestOrder()});await W(7500);t=await txt();ok('busy all the time: a rough order, said plainly',/Use this order|already the best/.test(t)&&t.includes('The map server is busy, so these walking times are rough.'),t);await pg.evaluate(()=>{routeOptions.open=true;orderHint.scrollIntoView({block:'center'})});await W(300);await pg.screenshot({path:__dirname+'/out/w1.png'});down=false;
 log=[];await pg.evaluate(()=>{stops.push({name:'Marlow',address:'h',lat:51.81,lon:-.36,visitMinutes:20});save();pairTimes.clear();void findBestOrder()});await W(5500);t=await txt();ok('a place 130 km away does not break it',/Use this order|already the best/.test(t)&&!t.includes('did not load')&&log.filter(x=>x.kind==='sources_to_targets').every(x=>x.n===5),[t,log]);
 await pg.context().setOffline(true);await pg.evaluate(()=>{pairTimes.clear();void findBestOrder()});await W(1500);t=await txt();ok('no connection',/No connection|rough|already the best|Use this order/.test(t)&&!t.includes('Comparing'),t);console.log(t.slice(0,160));
 ok('no page errors',!errs.length,errs)},{stops:S})})().catch(e=>{console.error(e);process.exit(1)});
