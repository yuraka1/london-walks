// The guard itself: whatever way a test takes to a live AI service, it is stopped, written down and the test fails, also when the error is swallowed.
// Nothing here leaves this computer: the guard stands before every way out. docs/AI_TESTING.md
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync, readdirSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : ' ' + JSON.stringify(x)?.slice(0, 1200))); if (!c) process.exitCode = 1 };
const here = fileURLToPath(new URL('.', import.meta.url)), file = here + 'out/guard-test.txt', read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8'); mkdirSync(here + 'out', { recursive: true });
const attempt = code => { rmSync(file, { force: true }); const r = spawnSync(process.execPath, ['--require', './no-live-ai.cjs', '--experimental-strip-types', '--input-type=module', '-e', code], { cwd: here, encoding: 'utf8', timeout: 60000, env: { ...process.env, LW_AI_GUARD_FILE: file, LW_TEST_PROJECT: '', GROQ_API_KEY: 'k', OPENROUTER_API_KEY: 'k', AI_PROVIDER: 'live', NODE_NO_WARNINGS: '1' } }); return { code: r.status, out: r.stdout + r.stderr, file: existsSync(file) ? readFileSync(file, 'utf8') : '' } };
const caught = r => r.code === 1 && /^FAIL a live service was asked/m.test(r.out) && r.file.trim().length > 0;
const ways = {
  'fetch, with the error swallowed': "await fetch('https://api.groq.com/openai/v1/models').catch(()=>{})",
  'fetch with a Request': "await fetch(new Request('https://openrouter.ai/api/v1/chat/completions',{method:'POST',body:'{}'})).catch(()=>{});process.exit(0)",
  'https.request': "import https from 'node:https';try{https.request({hostname:'api.openai.com',path:'/'})}catch{}",
  'https.get': "import https from 'node:https';try{https.get('https://generativelanguage.googleapis.com/x')}catch{}",
  'a socket': "import tls from 'node:tls';try{tls.connect({host:'api.groq.com',port:443,servername:'api.groq.com'})}catch{}",
  'the functions of a real project': "await fetch('https://mvszvfehmexshvolvwnk.supabase.co/functions/v1/ai-task',{method:'POST'}).catch(()=>{})",
  'the real adapter, switched to live': "import {chooseProviders} from '../supabase/functions/_shared/provider.ts';const e={AI_PROVIDER:'live',GROQ_API_KEY:'k'};await chooseProviders(n=>e[n])[0].say([{role:'user',content:'x'}],{name:'x',schema:{}},1000).catch(()=>{})",
};
for (const [name, code] of Object.entries(ways)) { const r = attempt(code); ok('stopped, written down, failed: ' + name, caught(r), r) }
let r = attempt("import {createRequire} from 'node:module';const {chromium}=createRequire(process.cwd()+'/x.js')('playwright-core');const b=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',args:['--no-sandbox']}),p=await b.newPage();await p.route('**/*',r=>r.fulfill({body:'{}'}));await p.goto('http://localhost:1/');await p.evaluate(()=>fetch('https://openrouter.ai/api/v1/models').catch(()=>{}));await b.close();process.exit()"); ok('and from a page, even when the test plays the server', caught(r), r);
r = attempt("console.log(await fetch('data:text/plain,hello').then(r=>r.text()),process.env.GROQ_API_KEY,process.env.AI_PROVIDER)"); ok('everything else goes on, and the keys are gone', r.code === 0 && /hello undefined undefined/.test(r.out) && !r.file, r);
// The stand-in is what answers when nobody has said anything, with or without keys.
const { chooseProviders, isLive } = await import('../supabase/functions/_shared/provider.ts'), { mock } = await import('../supabase/functions/ai-task/mock.ts'), who = env => chooseProviders(n => env[n], null, undefined, mock).map(p => p.name).join(), keys = { GROQ_API_KEY: 'k', OPENROUTER_API_KEY: 'k' };
ok('keys alone switch nothing on', who({}) === 'mock' && who(keys) === 'mock' && ['', 'mock', 'groq', 'true', 'openrouter'].every(v => who({ ...keys, AI_PROVIDER: v }) === 'mock') && !isLive(() => undefined), who(keys));
ok('only the word live does, and only where there is a key', who({ ...keys, AI_PROVIDER: 'live' }) === 'groq,openrouter' && who({ AI_PROVIDER: 'live' }) === '', who({ ...keys, AI_PROVIDER: 'live' }));
ok('the adapters of both providers are kept', /api\.groq\.com/.test(read('supabase/functions/_shared/provider.ts')) && /openrouter\.ai/.test(read('supabase/functions/_shared/provider.ts')));
// Every run has the guard, and the daily run has no key and no live test in it.
const all = read('tests/all.mjs'), flows = readdirSync(new URL('../.github/workflows/', import.meta.url)).map(f => read('.github/workflows/' + f)).join('\n');
ok('every test is started with the guard, and an attempt fails the whole run', /'--require','\.\/no-live-ai\.cjs'/.test(all) && /live-ai\.txt/.test(all) && !/trial-live/.test(all)); ok('the workflows know no key of a provider and never start the test with the real project', !/GROQ|OPENROUTER|AI_PROVIDER|trial-live|LW_TEST_PROJECT/.test(flows), flows.match(/.*(GROQ|OPENROUTER|AI_PROVIDER|trial-live|LW_TEST_PROJECT).*/g));
r = spawnSync(process.execPath, ['--experimental-strip-types', 'trial-live.mjs'], { cwd: here, encoding: 'utf8', timeout: 60000, env: { ...process.env, CI: '1' } }); ok('the test of the test project refuses to run in CI', r.status === 1 && /never runs in CI/.test(r.stdout), r.stdout);
r = attempt("import {createRequire} from 'node:module';import http from 'node:http';let n=0;const s=http.createServer().on('connect',(q,k)=>{n++;k.end()});await new Promise(k=>s.listen(0,k));process.env.HTTPS_PROXY=process.env.https_proxy='http://127.0.0.1:'+s.address().port;const {chromium}=createRequire(process.cwd()+'/x.js')('playwright-core');const b=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',args:['--no-sandbox']}),p=await b.newPage();await p.goto('https://chatgpt.com').catch(()=>{});await b.close();console.log('through the proxy: '+n);process.exit()"); ok('a browser does not go around the rules through a proxy', /through the proxy: 0/.test(r.out), r);
execFileSync('true'); rmSync(file, { force: true });
