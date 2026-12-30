// The look of the app, for a comparison before and after moving code: a picture and all computed styles of each screen.
// Usage: node shots.js before; change the code; node shots.js after; node shots.js before after. Not a part of all.mjs.
const {join}=require('path'),fs=require('fs');const [,,a,b]=process.argv,dir=n=>join(__dirname,'out','shots-'+n);
if(b){let bad=0;for(const f of fs.readdirSync(dir(a))){const x=fs.readFileSync(join(dir(a),f)),y=fs.existsSync(join(dir(b),f))?fs.readFileSync(join(dir(b),f)):Buffer.alloc(0);if(x.equals(y))continue;bad++;const l=x.toString().split('\n'),m=y.toString().split('\n'),i=f.endsWith('.txt')?l.findIndex((s,i)=>s!==m[i]):-1;console.log('DIFFERENT '+f+(i>=0?'\n  '+l[i].slice(0,300)+'\n  '+(m[i]||'').slice(0,300):''))}console.log(fs.readdirSync(dir(a)).length+' files, '+bad+' different');process.exit(bad?1:0)}
const run=require('./run.js'),out=dir(a||'now');fs.rmSync(out,{recursive:true,force:true});fs.mkdirSync(out,{recursive:true});
const day=new Date(Date.now()+864e5).toISOString().slice(0,10),P=(name,lat,lon,o)=>({name,address:name+' street',lat,lon,visitMinutes:30,arrivalTime:'',openingHours:'',notes:'A note',fixed:false,...o});
const S=[P('Old Museum',50.086,14.4237,{openingHours:'10:00-18:00'}),P('Long name of a church on the hill',50.088,14.4206,{arrivalTime:'12:30',fixed:true}),P('Garden',50.087,14.4208),P('Tower',50.089,14.4218)];
global.valhalla=()=>({});
const STEPS=[['route',()=>lwShowScreen('route')],['menu',()=>lwToggleAccountMenu(true)],['library',()=>{lwToggleAccountMenu(false);lwShowScreen('library')}],['create',()=>lwShowScreen('create')],['stop',()=>{lwShowScreen('route');document.querySelector('.stop .name').click()}],['change',()=>document.getElementById('openPlan')?.click()],['add',()=>{document.getElementById('sheetClose')?.click();document.getElementById('openAdd')?.click()}],['walk',()=>{document.getElementById('sheetClose')?.click();localStorage.setItem('lw-walk-mode','1');typeof startWalk==='function'&&startWalk()}],['walk-done',()=>{stops[0].visited=true;stops[0].markedAt=new Date().toISOString();save()}]];
(async()=>{await Promise.all([['phone',390,844],['small',320,568],['wide',1280,900]].map(async([size,width,height])=>{
 await run(join(__dirname,'..','index.html'),async(pg,{errs})=>{
  await pg.setViewportSize({width,height});await pg.clock.setFixedTime(new Date(day+'T09:00:00Z'));
  await pg.addStyleTag({content:'*,*:before,*:after{animation:none!important;transition:none!important;caret-color:transparent!important}'});
  for(const [name,step] of STEPS){
   await pg.evaluate(step).catch(e=>console.log(size,name,e.message.split('\n')[0]));await pg.waitForTimeout(700);await pg.evaluate(()=>{scrollTo(0,0);document.activeElement?.blur?.()});await pg.waitForTimeout(100);
   await pg.screenshot({path:join(out,size+'-'+name+'.png')});
   fs.writeFileSync(join(out,size+'-'+name+'.txt'),await pg.evaluate(()=>[...document.querySelectorAll('body,body *:not(script):not(style)')].filter(e=>e.checkVisibility()&&!e.matches('.leaflet-tile')).map(e=>{const s=getComputedStyle(e),r=e.getBoundingClientRect();let h=0;for(const p of [...s].sort()){const t=p+s.getPropertyValue(p);for(let i=0;i<t.length;i++)h=(h*31+t.charCodeAt(i))|0}for(const w of ['::before','::after']){const q=getComputedStyle(e,w);if(q.content!=='none')for(const p of [...q].sort()){const t=p+q.getPropertyValue(p);for(let i=0;i<t.length;i++)h=(h*31+t.charCodeAt(i))|0}}return [e.tagName,e.id,e.getAttribute('class')||'',[r.x,r.y,r.width,r.height].map(Math.round).join(),h,e.childElementCount?'':e.textContent.slice(0,60)].join(' ')}).join('\n')));
  }
  if(errs.length)console.log(size,errs);
 },{stops:S})}));process.exit()})();
