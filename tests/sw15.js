// Real service worker, real https origins served locally.
const https=require('https'),fs=require('fs');const {chromium}=require('playwright-core');
const R=require('path').join(__dirname,'..')+'/',nm=__dirname+'/node_modules/';let mode='up',hits=[],sbMode='up';
const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(c?'':' '+JSON.stringify(x)));if(!c)process.exitCode=1};
const uid='11111111-1111-4111-8111-111111111111',u={id:uid,aud:'authenticated',role:'authenticated',email:'test@example.com',app_metadata:{},user_metadata:{},created_at:'2026-01-01T00:00:00Z'};
const b=o=>Buffer.from(JSON.stringify(o)).toString('base64url');const token=exp=>b({alg:'HS256',typ:'JWT'})+'.'+b({sub:uid,exp,role:'authenticated'})+'.'+b('x');
const T={js:'text/javascript',html:'text/html',css:'text/css',png:'image/png',webmanifest:'application/json'};
https.createServer({key:fs.readFileSync(__dirname+'/out/k.pem'),cert:fs.readFileSync(__dirname+'/out/c.pem')},async(q,s)=>{const h=q.headers.host.split(':')[0],p=q.url.split('?')[0];hits.push(h+p);
 if(mode==='down')return q.socket.destroy();
 const send=(c,t,d)=>{s.writeHead(c,{'content-type':t,'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*','cache-control':'no-store'});s.end(d)};
 const file=f=>fs.existsSync(f)?send(200,T[f.split('.').pop()]||'text/plain',fs.readFileSync(f)):send(404,'text/plain','');
 if(h==='yuraka1.github.io'){if(mode==='slow'&&!p.endsWith('.js'))await new Promise(r=>setTimeout(r,15000));const f=p.replace('/london-walks/','');if(f==='sw.js'&&process.env.SWKIND==='empty')return send(200,'text/javascript','');return file(R+(f||'index.html'))}
 if(h==='unpkg.com')return file(nm+'leaflet/dist/'+p.split('/dist/')[1]);if(h==='cdn.jsdelivr.net')return file(nm+'@supabase/supabase-js/dist/umd/supabase.js');
 if(h.endsWith('supabase.co')){if(q.method==='OPTIONS')return send(200,'text/plain','');if(sbMode==='rejected'&&p.includes('/token'))return send(400,'application/json',JSON.stringify({code:'refresh_token_not_found',error_code:'refresh_token_not_found',msg:'Invalid Refresh Token'}));
  const e=Math.floor(Date.now()/1000)+3600;let d=[];if(p.includes('/token'))d={access_token:token(e),expires_at:e,expires_in:3600,refresh_token:'r2',token_type:'bearer',user:u};else if(p.includes('/user'))d=u;else if(p.includes('family_members'))d=[{family_id:'f',role:'owner',user_id:uid}];return send(200,'application/json',JSON.stringify(d))}
 send(404,'text/plain','')}).listen(8443);
const U='https://yuraka1.github.io/london-walks/';const S=[{name:'<img src=x onerror="window.__x=1">',address:'<b>addr</b>',notes:'<script>1</script>',lat:51.5138,lon:-.0984},{name:'Two',address:'two',lat:51.51,lon:-.12}];
(async()=>{const br=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',args:['--no-sandbox','--no-proxy-server','--ignore-certificate-errors','--host-resolver-rules=MAP * 127.0.0.1:8443']});
 const ctx=async()=>{const c=await br.newContext({viewport:{width:390,height:844},ignoreHTTPSErrors:true});return c};
 const st=pg=>pg.evaluate(()=>({auth:document.body.classList.contains('authenticated'),status:document.getElementById('authStatus').textContent,login:document.getElementById('loginStatus').textContent,stops:document.querySelectorAll('.stop').length,markers:document.querySelectorAll('.leaflet-marker-icon').length,setup:document.getElementById('familySetup').style.display,add:typeof map,fam:document.getElementById('cloudActions').style.display}));

 const exp=Math.floor(Date.now()/1000)+3600*40,sess=pg=>pg.evaluate(([s,st])=>{localStorage.setItem('sb-mvszvfehmexshvolvwnk-auth-token',s);localStorage.setItem('lw-stops',st)},[JSON.stringify({access_token:token(exp),expires_at:exp,expires_in:3600,refresh_token:'r',token_type:'bearer',user:u}),JSON.stringify([0,1,2,3].map(i=>({name:'P'+i,address:'p'+i,lat:51.51,lon:-.1-i*.01})))]);
 const secs=Number(process.env.SECS||100),end=Date.now()+secs*1000;let good=0,hang=0,lost=0,slow=0,gaps=[];
 await Promise.all(Array.from({length:Number(process.env.PAGES||6)},async()=>{const c=await ctx(),pg=await c.newPage();await pg.goto(U);await sess(pg);await pg.reload();
  while(Date.now()<end){const gap=5500+Math.random()*3500;await pg.waitForTimeout(gap);const t=Date.now();
   try{await pg.reload({timeout:14000});good++;if(Date.now()-t>4500)slow++}catch(e){hang++;gaps.push(Math.round(gap));try{await pg.goto(U+'?again=1',{timeout:14000})}catch(x){lost++;break}}}}));
 console.log('SW '+process.env.SWKIND+' good '+good+' hang '+hang+' slow '+slow+' lost '+lost+' gaps '+gaps.join(','));process.exit(0);
})().catch(e=>{console.log('SW error '+e.message.slice(0,300));process.exit(1)});
