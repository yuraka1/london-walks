// Runs every test and prints one line for each. Usage: node all.mjs [number ...]
// Each test opens index.html in Chrome with a local database instead of the real one.
import {spawn,execFileSync} from 'node:child_process';import {readdirSync,writeFileSync,mkdirSync,rmSync,existsSync,readFileSync} from 'node:fs';import {fileURLToPath} from 'node:url';import os from 'node:os';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));mkdirSync('out',{recursive:true});
// No test may ask a live AI service (no-live-ai.cjs, docs/AI_TESTING.md). An attempt is written into this file, and then the whole run has failed.
const asked='out/live-ai.txt';rmSync(asked,{force:true});
if(process.env.CI&&['GROQ_API_KEY','OPENROUTER_API_KEY','AI_PROVIDER'].some(k=>process.env[k])){console.log('FAIL this run was given a key or a setting of an AI provider. Tests need none.');process.exit(1)}
// A throwaway certificate for the two tests that serve the page over https on this computer.
execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-keyout','out/k.pem','-out','out/c.pem','-days','2','-subj','/CN=localhost'],{stdio:'ignore'});
const wanted=process.argv.slice(2).map(n=>'t'+n+'.js'),files=readdirSync('.').filter(f=>/^t\d+\.js$/.test(f)).sort((a,b)=>a.slice(1,-3)-b.slice(1,-3)).filter(f=>!wanted.length||wanted.includes(f));
if(!wanted.length)files.push('count.mjs','count-page.mjs','push.mjs','push-auth.mjs','access.mjs','closed.mjs','invites.mjs','invites-page.mjs','menu.mjs','journeys.mjs','race.mjs','account-delete.mjs','live-order.mjs','rollback.mjs','nearby.mjs','ai-guard.mjs','tours.mjs', 'guides.mjs','guides-page.mjs','dark-page.mjs','earnings.mjs','earnings-page.mjs','tours-ai.mjs','tours-page.mjs','home-page.mjs','site.mjs','site-page.mjs','google-page.mjs','plan-trip.mjs','ai-task.mjs','trial.mjs','planner-page.mjs','ask-page.mjs','audio.mjs','creators-release.mjs','flags.mjs','settings.mjs','flags-page.mjs','one-code.mjs','child.mjs','child-page.mjs','admin.mjs','admin-page.mjs');
// These two listen on the same port, so they go alone at the end.
// The page of before on the database after the whole way back: sharing, links to a trip, votes, splitting up, "Meet here", the guide.
if(!wanted.length)files.push(...[26,27,35,37,39,41,46].map(n=>'t'+n+'.js back'));
const alone=['t9.js','t22.js'],queue=files.filter(f=>!alone.includes(f)),failed=[];let passed=0;
const run=file=>new Promise(done=>{
 const p=spawn(process.execPath,['--require','./no-live-ai.cjs',...(file.endsWith('.mjs')?['--experimental-strip-types']:[]),file.split(' ')[0]],{env:{...process.env,LW_DB:file.split(' ')[1]||''}});let out='';const add=d=>out+=d;p.stdout.on('data',add);p.stderr.on('data',add);
 const stop=setTimeout(()=>{out+='\nFAIL stopped after 5 minutes';p.kill('SIGKILL')},300000);
 p.on('close',code=>{clearTimeout(stop);writeFileSync('out/'+file.replace(' ','-')+'.txt',out);const good=(out.match(/^PASS/gm)||[]).length,bad=(out.match(/^FAIL.*/gm)||[]);passed+=good;if(!code&&!good&&/^SKIP/m.test(out)){console.log('– '+file+': '+out.match(/^SKIP (.*)/m)[1]+', skipped');return done()}
  const broken=code||bad.length||!good;
  console.log((broken?'✗ ':'✓ ')+file+': '+good+' passed'+(bad.length?', '+bad.length+' failed':'')+(code&&!bad.length?', stopped with an error':''));if(broken){failed.push(file);console.log((bad.length?bad.join('\n'):out.slice(-1500)).slice(0,4000))}done()});
});
const width=Number(process.env.JOBS)||Math.max(1,Math.min(3,os.cpus().length-1||1));
await Promise.all(Array.from({length:width},async()=>{for(let f;f=queue.shift();)await run(f)}));
for(const f of files.filter(f=>alone.includes(f)))await run(f);
console.log(`\n${passed} checks passed in ${files.length} runs`+(failed.length?', problems in: '+failed.join(', '):''));process.exitCode=failed.length?1:0;
if(existsSync(asked)){console.log('\nFAIL a live AI service was asked. Nothing went out, but the test has to use the stand-in:\n'+readFileSync(asked,'utf8'));process.exitCode=1}else console.log('No live AI service was asked.');
