const fs=require('fs');const F=require('path').join(__dirname,'..','index.html');
let src=fs.readFileSync(__dirname+'/run.js','utf8').replace("pg.on('dialog',d=>d.accept())","pg.on('dialog',d=>{(global.dlg=global.dlg||[]).push(d.message());d.accept()})")
 .replace("if(url.includes('valhalla')&&global.valhalla){","if(url.includes('valhalla')){const z=await global.vh(url,JSON.parse(q.postData()));if(!z)return r.fulfill({status:500,headers:h,body:'{}'});return r.fulfill({headers:h,contentType:'application/json',body:JSON.stringify(z)})}if(url.includes('photon'))return r.fulfill({headers:h,contentType:'application/json',body:JSON.stringify({features:[{geometry:{coordinates:global.geo}}]})});if(0){");
const m={exports:{}};new Function('require','module','__dirname',src)(require,m,__dirname);const run=m.exports;
const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(c?'':' '+JSON.stringify(x)));if(!c)process.exitCode=1};
const enc=pts=>{let o='',pa=0,pb=0;const e=v=>{v=v<0?~(v<<1):v<<1;let s='';while(v>=32){s+=String.fromCharCode((32|(v&31))+63);v>>=5}return s+String.fromCharCode(v+63)};for(const [a,b] of pts){const x=Math.round(a*1e6),y=Math.round(b*1e6);o+=e(x-pa)+e(y-pb);pa=x;pb=y}return o};
const dist=(a,b)=>Math.hypot((a.lat-b.lat)*111,(a.lon-b.lon)*69);
let last=null,fail=false,delay=()=>0,matrixHook=null;
global.vh=async(url,b)=>{await new Promise(r=>setTimeout(r,delay()));if(fail)return null;
 if(url.endsWith('/route')){last=b.locations;const L=b.locations;let len=0;const legs=L.slice(1).map((p,i)=>{len+=dist(L[i],p);return{shape:enc([[L[i].lat,L[i].lon],[p.lat,p.lon]])}});return{trip:{legs,summary:{length:len,time:len*720}}}}
 if(url.endsWith('/sources_to_targets')){if(matrixHook)await matrixHook();return{sources_to_targets:b.sources.map(s=>b.targets.map(t=>({distance:dist(s,t),time:dist(s,t)*720})))}}
 if(url.endsWith('/optimized_route')){if(matrixHook)await matrixHook();const L=b.locations,mid=L.map((_,i)=>i).slice(1,-1);let best=null,bd=1e9;const perm=(a,rest)=>{if(!rest.length){const o=[0,...a,L.length-1];let d=0;for(let i=1;i<o.length;i++)d+=dist(L[o[i-1]],L[o[i]]);if(d<bd){bd=d;best=o}}rest.forEach((x,i)=>perm([...a,x],rest.filter((_,j)=>j!==i)))};perm([],mid);return{trip:{locations:best.map(i=>({lat:+L[i].lat.toFixed(6),lon:L[i].lon,original_index:i}))}}}};
const P=(name,x)=>({name,address:name.toLowerCase()+' st',lat:51.5+x[0]/100,lon:-0.12+x[1]/100});
const S=[P('A',[0,0]),P('B',[0,3]),P('C',[0,1]),P('D',[0,2])];
const st=pg=>pg.evaluate(()=>({names:stops.map(s=>s.name+(s.visited?'*':'')).join(''),lines:[...document.querySelectorAll('.leaflet-overlay-pane path')].length,pts:line?line.getLatLngs().length:0,ends:line?[line.getLatLngs()[0],line.getLatLngs().at(-1)].map(p=>p.lng.toFixed(2)).join():'',dur:duration.textContent,dist:distance.textContent,msg:routeActionStatus.textContent,prog:visitProgress.textContent,smart:smartStartResults.textContent+(t=>t?t.querySelector('.try-head').textContent+' '+[...t.querySelectorAll('.try-row .name')].map(x=>x.textContent).join('')+' '+[...t.querySelectorAll('.try-row .info')].map(x=>x.innerText.replace(/\s+/g,' ')).join('; ')+t.querySelector('.try-foot').textContent:'')(orderHint.querySelector('.try-out'))}));
const locs=s=>last.map(l=>(s||S).find(p=>Math.abs(p.lon-l.lon)<1e-9&&Math.abs(p.lat-l.lat)<1e-9)?.name||'?').join('');
const W=(pg,ms=250)=>pg.waitForTimeout(ms);
(async()=>{await run(F,async(pg,{errs})=>{await W(pg,600);let s=await st(pg);
 ok('open walk: one line A-B-C-D',s.lines===1&&locs()==='ABCD'&&s.pts===4,s);
 await pg.evaluate(()=>openHow({step:'finish'}));await pg.click('.how-option:has-text("Back where you start")');await W(pg);if(await pg.evaluate(()=>!howCard.hidden&&howCard.textContent.includes('Keep my order')))await pg.click('text=Keep my order of stops');await W(pg);s=await st(pg);ok('loop: one line back to A',s.lines===1&&locs()==='ABCDA'&&s.dur.includes('returns to A')&&s.ends.split(',')[0]===s.ends.split(',')[1],s);
 await pg.screenshot({path:__dirname+'/out/finish.png',clip:{x:0,y:480,width:390,height:364}});
 await pg.reload();await W(pg,2500);s=await st(pg);ok('setting survives reload',locs()==='ABCDA'&&await pg.evaluate(()=>{openHow({step:'finish'});const on=document.querySelector('.how-option[aria-pressed=true]').textContent;openHow(null);return on}).then(x=>x.startsWith('Back where you start')),s);
 await pg.evaluate(()=>toggleVisited(0));await W(pg);ok('visited start excluded, still the loop end',locs()==='BCDA'&&(await st(pg)).lines===1,locs());
 let u=new URL(await pg.evaluate(()=>openMapsButton.href)).searchParams;const G=await pg.evaluate(()=>stops.map(s=>s.lat+','+s.lon));ok('Google Maps loop',u.get('origin')===G[1]&&u.get('destination')===G[0]&&u.get('waypoints')===G[2]+'|'+G[3],[...u]);
 for(const i of [1,2,3])await pg.evaluate(i=>toggleVisited(i),i);await W(pg);s=await st(pg);ok('all visited: no line, head back to start',s.lines===0&&/We go back to\s*A/.test(s.prog),s);
 await pg.evaluate(()=>{stops.forEach(s=>s.visited=false);setFinishMode('last')});await W(pg);ok('back to open walk',locs()==='ABCD',locs());
 await pg.evaluate(()=>move(3,-1));await W(pg);s=await st(pg);ok('reorder uses the current list',locs()==='ABDC'&&s.lines===1&&s.msg.includes('finishes at “C”'),s);await pg.evaluate(()=>move(3,-1));await W(pg);
 await pg.evaluate(()=>{stops[1].visited=true;save()});await W(pg);ok('visited in the middle excluded',locs()==='ACD',locs());await pg.evaluate(()=>{stops[1].visited=false;save()});
 const best=async k=>{await pg.evaluate(k=>{routeOptions.open=true;return findBestOrder(k)},k);await W(pg)},use=async()=>{await pg.click('.try-foot button:has-text("Use this order")');await W(pg)};
 const minutes=t=>{const m=t.match(/On the way about (?:(\d+) h ?)?(?:(\d+) min)?/);return (+(m[1]||0))*60+ +(m[2]||0)};
 await best();s=await st(pg);ok('shorter order is offered, nothing changes yet',s.names==='ABCD'&&s.smart.includes('min less')&&s.smart.includes('ACDB'),s.smart);
 ok('time matches distance (12 min per km)',Math.abs(minutes(s.smart)-3*.69*12)<=1,s.smart);
 await use();s=await st(pg);ok('applied on tap',s.names==='ACDB'&&locs()==='ACDB'&&s.smart==='',s);
 await pg.click('#noticeMain');await W(pg);s=await st(pg);ok('and can be taken back',s.names==='ABCD',s);
 await pg.evaluate(()=>setFinishMode('loop'));await best();s=await st(pg);ok('round walk: starts and ends at A',s.smart.includes('already the best')||/come back to “A”/.test(s.smart),s.smart);
 await pg.evaluate(()=>setFinishMode('last'));s=await st(pg);ok('changing the finish clears old advice',s.smart==='',s.smart);
 // three stops, as on the phone; and two
 await pg.evaluate(x=>{stops=[x[2],x[0],x[1]];save()},S);await best();s=await st(pg);ok('three stops are enough',s.smart.includes('min less')&&/ACB|BCA/.test(s.smart),s.smart);
 ok('may keep the first stop',await pg.evaluate(()=>startPick.selectedIndex>0&&[...startPick.options].some(o=>o.textContent==='C')));await best(true);s=await st(pg);ok('kept first: C stays',/already the best|C(AB|BA)/.test(s.smart),s.smart);
 await pg.evaluate(x=>{stops=[x[0],x[1]];save()},S);await best();s=await st(pg);ok('two stops: no refusal',s.smart.includes('already the best'),s.smart);
 await pg.evaluate(x=>{stops=[x[0]];save()},S);await best();s=await st(pg);ok('one stop: plain words',s.smart.includes('Only one stop left'),s.smart);
 // a set time wins over the shorter way
 await pg.evaluate(x=>{localStorage.setItem('lw-route-meta',JSON.stringify({startTime:'10:00'}));stops=[{...x[0],visitMinutes:60},{...x[2],visitMinutes:60,fixed:true,arrivalTime:'19:20',slack:0},{...x[1],visitMinutes:60}];save()},S);await best();s=await st(pg);ok('evening booking stays last',s.smart.includes('Less waiting')||/B.*C Be here by 19:20/.test(s.smart),s.smart);await use();s=await st(pg);ok('party at 19:20 is after the others',s.names.endsWith('C'),s.names);
 await pg.evaluate(x=>{stops=[{...x[1],visitMinutes:60},{...x[3],visitMinutes:60},{...x[0],visitMinutes:30,fixed:true,arrivalTime:'10:00',slack:5}];save()},S);await best();s=await st(pg);ok('early booking comes first',s.smart.includes('fits your set times')&&/A Be here by 10:00/.test(s.smart),s.smart);await use();ok('A first',(await st(pg)).names[0]==='A');
 await pg.evaluate(x=>{localStorage.removeItem('lw-route-meta');stops=[x[0],{...x[1],arrivalTime:'19:20'},{...x[2],arrivalTime:'20:10'}];save()},S);await best();s=await st(pg);ok('a planned time that moves is mentioned',!/Use this order/.test(s.smart)||!/20:10/.test(s.smart)||s.smart.includes('planned to be here at 20:10'),s.smart);
 // on the way: starts from the last visited stop
 await pg.evaluate(x=>{stops=[{...x[1],visited:true,markedAt:new Date().toISOString()},x[0],x[2],x[3]].map(s=>({...s}));save()},S);await best();s=await st(pg);ok('during the walk: from where you are',/DCA/.test(s.smart)&&!/Start at|First stop/.test(s.smart),s.smart);
 await pg.evaluate(()=>removeStop(1));await W(pg);s=await st(pg);ok('another list: the old advice is gone, a deleted stop cannot come back',s.names==='B*CD'&&!s.smart,s);
 await pg.evaluate(x=>{stops=x;save()},S);
 await pg.evaluate(()=>pairTimes.clear());matrixHook=()=>pg.evaluate(()=>removeStop(1));await best();matrixHook=null;s=await st(pg);ok('edit during the calculation is kept',s.names==='ACD'&&s.smart.includes('changed'),s);
 // many stops: quick and never worse
 {let q=11;const rn=n=>(q=(q*16807)%2147483647)%n;await pg.evaluate(x=>{stops=x;save()},[...Array(14)].map((_,i)=>P(String.fromCharCode(65+i),[rn(40)/10,rn(40)/10])));const t=Date.now();await best();s=await st(pg);ok('14 stops: under 3 s, all kept',Date.now()-t<3000&&/min less/.test(s.smart),[Date.now()-t,s.smart]);await use();ok('nothing lost',(await st(pg)).names.split('').sort().join('')==='ABCDEFGHIJKLMN');}
 // two stops at one place
 await pg.evaluate(x=>{stops=[...x,{...x[1],name:'E'}];save();},S);await best();if((await st(pg)).smart.includes('Use this'))await use();s=await st(pg);ok('two stops at one place both survive',[...s.names].sort().join('')==='ABCDE',s);
 // adding
 const add=async(n,lon)=>{global.geo=[-0.12+lon/100,51.5];await pg.evaluate(async n=>{placeName.value=n;placeAddress.value=n;addPanel.style.display='block';await addStop()},n);await W(pg)};
 await pg.evaluate(x=>{stops=[x[0],x[2],x[1]];setFinishMode('last');save()},S);await add('X',2);s=await st(pg);ok('new stop joins the line, not a branch',s.names==='ACXB'&&s.lines===1&&last.length===4,s);
 await pg.evaluate(x=>{stops=[x[0],x[2],x[1]];setFinishMode('loop');save()},S);await add('Y',-1);s=await st(pg);ok('loop: start stays the start',s.names[0]==='A'&&s.names.length===4&&last.length===5,s);
 fail=true;await pg.evaluate(()=>recalculateRoute());s=await st(pg);ok('service failure is reported, no stale line',s.lines===0&&s.msg.includes('Could not'),s);fail=false;
 await pg.evaluate(()=>{stops=[];save()});s=await st(pg);ok('empty route text',s.dist==='No stops yet'&&s.prog.includes('Add your first stop'),s);
 // random edits with out-of-order answers
 let seed=7;const rnd=n=>(seed=(seed*16807)%2147483647)%n;delay=()=>rnd(120);let bad=null;const all=[...S,P('G',[1,1]),P('H',[1,3])];
 for(let k=0;k<40&&!bad;k++){await pg.evaluate(x=>{stops=x;save()},all.map(x=>({...x})));
  const ops=[...Array(8)].map(()=>[rnd(5),rnd(6),rnd(2)]);
  await pg.evaluate(async ops=>{for(const [o,i,d] of ops){if(o<2)move(i,d?1:-1);else if(o===2)toggleVisited(i);else if(o===3&&stops.length>2)removeStop(i%stops.length);else setFinishMode(d?'loop':'last');await new Promise(r=>setTimeout(r,i*8))}},ops);await W(pg,200);await pg.waitForFunction(()=>distance.textContent!=='Calculating route…',null,{timeout:8000}).catch(()=>{});
  const z=await pg.evaluate(()=>{const a=stops.filter(s=>!s.visited&&!s.skip),start=stops.find(s=>s.visited)||a[0],e=[...a];if(finishMode==='loop'&&a.some(s=>s!==start))e.push(start);return{want:a.length&&e.length>1?e.map(s=>s.lat.toFixed(4)+s.lon.toFixed(4)).join():'',got:line?line.getLatLngs().map(p=>p.lat.toFixed(4)+p.lng.toFixed(4)).join():'',n:document.querySelectorAll('.leaflet-overlay-pane path').length}});
  if(z.want!==z.got||z.n!==(z.want?1:0))bad={k,ops,z}}
 ok('40 random edit series: always one line matching the list',!bad,bad);ok('no page errors',!errs.length,errs);
},{stops:S})})().catch(e=>{console.error(e);process.exit(1)})
