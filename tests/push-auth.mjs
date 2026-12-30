// Who may ask the function meet-push for what: a stranger, a signed-in person, the clock of the database.
// The whole function runs here against a stand-in; the job of the clock runs in the local database.
import {createRequire} from 'node:module';import {readFileSync} from 'node:fs';
const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(c?'':' '+JSON.stringify(x)));if(!c)process.exitCode=1};
const CLOCK='c10c'.repeat(16),ME='22222222-2222-4222-8222-222222222222',OTHER='33333333-3333-4333-8333-333333333333',MEET='11111111-1111-4111-8111-111111111111';
const env={SUPABASE_URL:'http://db',SUPABASE_ANON_KEY:'anon-key',SUPABASE_SERVICE_ROLE_KEY:'service-key',MEET_PUSH_SCHEDULER_SECRET:CLOCK};
let handler=null,calls=[],due=[],fail='';const logs=[];console.error=(...a)=>logs.push(a.join(' '));globalThis.Deno={serve:f=>{handler=f},env:{get:k=>env[k]}};
const J=(b,s=200)=>new Response(b===null?null:JSON.stringify(b),{status:s});
const {makeKeys}=await import('../supabase/functions/meet-push/webpush.ts'),stored=await makeKeys();
globalThis.fetch=async(u,o={})=>{u=String(u);calls.push({u,svc:o.headers?.apikey==='service-key',b:o.body});if(fail&&u.includes(fail))throw new TypeError('failed http://db/secret-address');
 if(u==='http://db/auth/v1/user')return o.headers.Authorization==='Bearer good'?J({id:ME}):o.headers.Authorization==='Bearer odd'?J({id:'x'}):J({msg:'bad jwt'},401);
 if(u.includes('/push_keys'))return J([stored]);if(u.includes('/rpc/take_leave_reminders')){const x=due;due=[];return J(x)}if(u.includes('/rpc/push_for_meet'))return J([]);return J(null,201)};
await import('../supabase/functions/meet-push/index.ts');
const ask=async(body,h={},o={})=>{calls=[];const r=await handler(new Request('http://f',{method:'POST',headers:{'Content-Type':'application/json',...h},body:typeof body==='string'||body instanceof ReadableStream?body:JSON.stringify(body),duplex:'half',...o})),text=await r.text();return{status:r.status,text,privileged:calls.some(c=>c.svc),calls,cors:r.headers.get('access-control-allow-headers')}};
const good={Authorization:'Bearer good'},clock={'x-scheduler-secret':CLOCK},no=(r,s=401)=>r.status===s&&!r.privileged;
// ---- the hole: anybody could send what is due ----
let r=await ask({kind:'due'});ok('a stranger cannot send what is due, and nothing is taken',no(r)&&!r.calls.length,r);
for(const [n,h] of [['a wrong secret',{'x-scheduler-secret':'0'.repeat(64)}],['an empty secret',{'x-scheduler-secret':''}],['only the beginning of it',{'x-scheduler-secret':CLOCK.slice(0,63)}],['the secret and more',{'x-scheduler-secret':CLOCK+'0'}],['another case',{'x-scheduler-secret':CLOCK.toUpperCase()}],['a signed-in person',good],['the public key of the app',{apikey:'anon-key',Authorization:'Bearer anon-key'}],['the secret in another header',{Authorization:'Bearer '+CLOCK}]]){r=await ask({kind:'due'},h);ok('due with '+n+': refused',no(r)&&!r.calls.length,r)}
r=await ask({kind:'due',secret:CLOCK,'x-scheduler-secret':CLOCK});ok('the secret in the body counts for nothing',no(r,400),r);
for(const [n,v] of [['missing',undefined],['empty',''],['too short','short']]){env.MEET_PUSH_SCHEDULER_SECRET=v;r=await ask({kind:'due'},{'x-scheduler-secret':v||'x'});ok('the secret of the function is '+n+': closed, not open',no(r),r)}
ok('and the log says why',logs.some(l=>l.includes('MEET_PUSH_SCHEDULER_SECRET is missing or too short')),logs);env.MEET_PUSH_SCHEDULER_SECRET=CLOCK;
// ---- the clock ----
const {createECDH}=await import('node:crypto'),e=createECDH('prime256v1');e.generateKeys();const phone={p256dh:e.getPublicKey().toString('base64url'),auth:Buffer.alloc(16,7).toString('base64url')};
due=[{endpoint:'https://web.push.apple.com/one',...phone,title:'Time to go',body:''}];r=await ask({kind:'due'},clock);ok('the clock with its secret: sent',r.status===200&&r.text==='{"sent":1}'&&r.calls.filter(c=>c.u.includes('take_leave_reminders')).length===1&&!r.calls.some(c=>c.u.includes('/auth/')),r);
r=await ask({kind:'due'},clock);ok('the same request again sends nothing twice',r.status===200&&r.text==='{"sent":0}'&&!r.calls.some(c=>c.u.includes('push.apple')),r);
// ---- people ----
for(const b of [{ask:'key'},{kind:'call',meet:MEET},{kind:'lost',meet:MEET}])for(const [n,h] of [['no session',{}],['a bad session',{Authorization:'Bearer bad'}],['not a bearer',{Authorization:'Basic good'}],['a session without a person',{Authorization:'Bearer odd'}],['only the secret of the clock',clock]]){r=await ask(b,h);ok((b.ask||b.kind)+' with '+n+': refused',no(r),r)}
r=await ask({ask:'key'},good);ok('a signed-in person gets the public key, and only that',r.status===200&&r.text===JSON.stringify({key:stored.public_key})&&!r.text.includes(stored.private_key.d),r);
for(const kind of ['call','lost']){r=await ask({kind,meet:MEET},good);const b=JSON.parse(r.calls.find(c=>c.u.includes('push_for_meet'))?.b||'{}');ok(kind+' goes out in the name of the session',r.status===200&&b.p_user===ME&&b.p_meet===MEET&&b.p_kind===kind&&!r.calls.some(c=>c.u.includes('take_leave')),r)}
r=await ask({kind:'call',meet:MEET,user:OTHER},good);ok('a person named in the request is refused',no(r,400)&&!r.calls.length,r);
r=await ask({ask:'key'},{...good,'Content-Type':'application/json; charset=utf-8'});ok('JSON with its alphabet named is JSON',r.status===200,r);
// ---- broken requests, before anything is asked of the database ----
for(const [n,b] of [['not JSON','{'],['nothing',''],['a list',[{kind:'due'}]],['null','null'],['a word','"due"'],['an unknown kind',{kind:'spam',meet:MEET}],['two requests in one',{ask:'key',kind:'due'}],['due with more',{kind:'due',meet:MEET}],['due in a list',{kind:['due']}],['no meeting point',{kind:'call'}],['a wrong one',{kind:'call',meet:'-'.repeat(36)}],['one that is not text',{kind:'call',meet:{a:1}}],['another key',{ask:'private_key'}]]){r=await ask(b,{...good,...clock});ok('broken: '+n,no(r,400)&&!r.calls.length,r)}
r=await ask({kind:'due'},{...clock,'Content-Type':'text/plain'});ok('not sent as JSON: refused',no(r,415)&&!r.calls.length,r);
r=await ask({kind:'due',x:'a'.repeat(5000)},clock);ok('too long: refused',no(r,413)&&!r.calls.length,r);
let read=0;const endless=new ReadableStream({pull(c){read++;c.enqueue(new Uint8Array(512).fill(32))}});r=await ask(endless,clock);ok('endless, with no length said: reading stops',no(r,413)&&read<10,[r,read]);
r=await ask(new ReadableStream({start(c){c.enqueue(new Uint8Array([0xff,0xfe]));c.close()}}),clock);ok('not text: refused',no(r,400),r);
for(const method of ['GET','PUT','DELETE']){calls=[];const x=await handler(new Request('http://f',{method,headers:clock}));ok(method+': refused',x.status===405&&!calls.length)}
const pre=await handler(new Request('http://f',{method:'OPTIONS'}));ok('a web page may not even send the secret',pre.status===200&&!/scheduler/i.test(pre.headers.get('access-control-allow-headers')),pre.headers.get('access-control-allow-headers'));
// ---- nothing is said that should not be ----
fail='take_leave';r=await ask({kind:'due'},clock);fail='';ok('trouble inside: a general answer',r.status===500&&r.text==='{"error":"The phones could not be told."}',r);
ok('no secret and no address in the log',!logs.some(l=>l.includes(CLOCK)||l.includes('service-key')||l.includes('secret-address')),logs);
// ---- the job of the clock, with a stand-in for the clock, the Vault and the sender ----
const D=await createRequire(import.meta.url)('./db.js')(),sql=readFileSync(new URL('../supabase/migrations/20261231090000_push_scheduler_secret.sql',import.meta.url),'utf8'),q=async s=>(await D.db.query(s)).rows,run=async()=>{try{await D.db.exec(sql);return ''}catch(e){return e.message}};await D.db.exec('reset role');
ok('without a clock the migration does nothing',await run()==='');
await D.db.exec(`create schema cron;create schema net;create schema vault;create table cron.job(jobname text primary key,schedule text,command text);create table vault.decrypted_secrets(name text primary key,decrypted_secret text);create table net.sent(url text,headers jsonb,body jsonb);
 create function cron.schedule(a text,b text,c text) returns bigint language sql as $$insert into cron.job values(a,b,c) on conflict(jobname) do update set schedule=excluded.schedule,command=excluded.command;select 1::bigint$$;
 create function net.http_post(url text,body jsonb default '{}',params jsonb default '{}',headers jsonb default '{}',timeout_milliseconds integer default 5000) returns bigint language sql as $$insert into net.sent values(url,headers,body);select 1::bigint$$;
 insert into cron.job values('leave-reminders','* * * * *','old');`);
const job=async()=>(await q("select * from cron.job where jobname='leave-reminders'"))[0];
ok('no secret in the Vault: it stops, and the old job stays',/meet_push_scheduler_secret/.test(await run())&&(await job()).command==='old');await D.db.exec("insert into vault.decrypted_secrets values('meet_push_scheduler_secret','short')");ok('a short one: the same',/32 characters/.test(await run())&&(await job()).command==='old');
await D.db.exec(`update vault.decrypted_secrets set decrypted_secret='${CLOCK}'`);ok('with the secret the job is replaced',await run()==='');const j=await job();ok('still once a minute, and the secret is not in the job',j.schedule==='* * * * *'&&!j.command.includes(CLOCK)&&(await q('select count(*)::int n from cron.job'))[0].n===1,j);ok('it can be run again',await run()==='');
await D.db.exec(j.command);ok('nothing due: nobody is asked',!(await q('select * from net.sent')).length);
await D.db.exec("insert into leave_reminders(user_id,at,title) select id,now()+interval '1 hour','x' from auth.users limit 1");await D.db.exec(j.command);ok('not before its time',!(await q('select * from net.sent')).length);
await D.db.exec("update leave_reminders set at=now()-interval '1 minute'");await D.db.exec(j.command);const s=(await q('select * from net.sent'))[0];ok('due: one request, with the secret in its header',s?.headers['x-scheduler-secret']===CLOCK&&s.headers['Content-Type']==='application/json'&&JSON.stringify(s.body)==='{"kind":"due"}'&&s.url.endsWith('/functions/v1/meet-push'),s);
due=[];r=await ask(s.body,s.headers);ok('and the function takes exactly this request',r.status===200&&r.calls.some(c=>c.u.includes('take_leave_reminders')),r);
await D.db.exec("delete from vault.decrypted_secrets;delete from net.sent");await D.db.exec(j.command);ok('the secret is gone: no request without it',!(await q('select * from net.sent')).length);
