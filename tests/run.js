const {chromium}=require('playwright-core');const fs=require('fs');
const B='https://yuraka1.github.io/london-walks/';
const uid='11111111-1111-4111-8111-111111111111',fam='22222222-2222-4222-8222-222222222222';
const u={id:uid,aud:'authenticated',role:'authenticated',email:'test@example.com',app_metadata:{},user_metadata:{},created_at:'2026-01-01T00:00:00Z'};
const b=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const exp=Math.floor(Date.now()/1000)+48*3600;
const jwt=b({alg:'HS256',typ:'JWT'})+'.'+b({sub:uid,exp,email:u.email,role:'authenticated'})+'.'+Buffer.from('test').toString('base64url');
const ON={on:true},MANUAL={legacy_manual_ai:{see:true,on:true},ai_planner:ON,guide_discovery:ON,audio:ON,creator_earnings:{on:false}};
module.exports=async(file,fn,{signedIn='hash',stops=[],query=''}={})=>{
 const br=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',args:['--no-sandbox']});
 // No service worker here: in Chrome 159 a reload under Playwright now and then hangs with one (13 of 60 runs of t15 with it, 0 of 60 without).
 // The real one is tested in t9 and t22, over https.
 const cx=await br.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});const errs=[],reqs=[];
 await cx.addInitScript(s=>{if(!localStorage.getItem('lw-stops'))localStorage.setItem('lw-stops',JSON.stringify(s))},stops);
 await cx.addInitScript(f=>{if(!localStorage.getItem('lw-flags'))localStorage.setItem('lw-flags',JSON.stringify(f))},global.aiFlags||MANUAL);
 await cx.route('**/*',async r=>{const q=r.request(),url=q.url();
  if(url.startsWith(B)){const p=new URL(url).pathname.replace('/london-walks/','');if(p===''||p==='index.html')return r.fulfill({contentType:'text/html',body:fs.readFileSync(file)});
   if(/^(lib|assets)\//.test(p))return r.fulfill({contentType:p.endsWith('.js')?'text/javascript':p.endsWith('.css')?'text/css':'image/png',body:p.endsWith('walk-server.js')&&!global.realGap?fs.readFileSync(require('path').join(__dirname,'..')+'/'+p,'utf8').replace('walkAsked+1100','walkAsked+0').replace('pause(1500*','pause(30*'):fs.readFileSync(require('path').join(__dirname,'..')+'/'+p)});return r.fulfill({contentType:p.endsWith('.js')?'text/javascript':'application/json',body:p==='sw.js'?'':'{}'})}
  const h={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'};
  // These tests are about the old way with ChatGPT by hand, which stands behind a switch: here it is on. The way through the server: ask-page.mjs.
  if(url.includes('/rpc/app_flags'))return r.fulfill({headers:h,contentType:'application/json',body:JSON.stringify(global.aiFlags||MANUAL)});
  if(url.includes('/functions/v1/meet-push')&&!global.pushHere)return r.fulfill({status:404,headers:h,contentType:'application/json',body:'{}'});
  if(url.includes('supabase.co')){reqs.push({m:q.method(),url:url.replace(/https:\/\/[^/]+/,''),body:q.postData()});if(q.method()==='OPTIONS')return r.fulfill({status:204,headers:h});
   let d=[];if(url.includes('/auth/v1/user')){if(q.method()==='PUT')u.user_metadata={...u.user_metadata,...JSON.parse(q.postData()).data};d=u}else if(url.includes('family_members'))d=[{family_id:fam,role:'owner',user_id:uid,joined_at:'2026-01-01'}];
   else if(url.includes('create_family_route'))d='33333333-3333-4333-8333-333333333333';else if(url.includes('/rpc/'))d=1;
   return r.fulfill({headers:h,contentType:'application/json',body:JSON.stringify(d)})}
  if(url.includes('valhalla')&&global.valhalla){return r.fulfill({headers:h,contentType:'application/json',body:JSON.stringify(global.valhalla(url,JSON.parse(q.postData()||'{}')))})}
  return r.abort()});
 const pg=await cx.newPage();pg.on('pageerror',e=>errs.push(e.message));pg.on('dialog',d=>d.accept());
 // The question before another walk opens is answered like a dialog: accept leaves without saving, dismiss stays.
 if(!global.askByHand){await pg.exposeFunction('__askSave',text=>new Promise(done=>pg.emit('dialog',{message:()=>text,accept:()=>done(global.askStay?'askSaveCancel':'askSaveNo'),dismiss:()=>done('askSaveCancel')})));
  await pg.addInitScript(()=>addEventListener('DOMContentLoaded',()=>{const box=document.getElementById('askSave');if(box)new MutationObserver(()=>{if(box.open)void __askSave(askSaveTitle.textContent+' '+askSaveText.textContent).then(id=>document.getElementById(id).click())}).observe(box,{attributes:true,attributeFilter:['open']})}))}
 const hash=signedIn?`#access_token=${jwt}&expires_at=${exp}&expires_in=3600&refresh_token=t&token_type=bearer`:'';
 await pg.goto(B+query+hash);await pg.waitForTimeout(2500);
 const out=await fn(pg,{errs,reqs,cx});await br.close();return out};
