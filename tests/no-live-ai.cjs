// No test may ever reach a live AI service. Loaded before every test: by all.mjs, by db.js and by the test files themselves.
// It stops the request at each way out of this process and of the browsers it starts, writes it down, and makes the test fail,
// also when the code under test swallows the error. A stand-in that answers in the place of fetch never gets here. docs/AI_TESTING.md
'use strict';
if (!globalThis.__noLiveAI) {
  const fs = require('node:fs'), path = require('node:path'), http = require('node:http'), https = require('node:https'), http2 = require('node:http2'), net = require('node:net'), tls = require('node:tls'), dns = require('node:dns');
  const AI = /(^|\.)(groq\.com|openrouter\.ai|openai\.com|anthropic\.com|mistral\.ai|together\.xyz|deepinfra\.com|fireworks\.ai|cohere\.com|cohere\.ai|perplexity\.ai|x\.ai|deepseek\.com|huggingface\.co)$|^(generativelanguage|aiplatform|[a-z0-9-]+-aiplatform)\.googleapis\.com$/i;
  // The functions of a real project ask models for us, so they are closed too. Only trial-live.mjs may ask those of the test project, see there.
  const PROJECT = /(^|\.)supabase\.(co|com|in)$/i;
  const file = process.env.LW_AI_GUARD_FILE || path.join(__dirname, 'out', 'live-ai.txt'), seen = new Set();
  const closed = host => AI.test(host) || PROJECT.test(host) && process.env.LW_TEST_PROJECT !== '1';
  const report = (host, how) => {
    process.exitCode = 1;
    if (!seen.has(host + how)) { seen.add(host + how); console.log(`FAIL a live service was asked: ${host} (${how})`); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.appendFileSync(file, `${path.basename(process.argv[1] || 'node')} ${how} ${host}\n`) }
  };
  const stop = (host, how) => { host = String(host || '').toLowerCase().replace(/:\d+$/, '').replace(/\.$/, ''); if (!closed(host)) return; report(host, how); throw Object.assign(new Error('Tests never ask a live AI service: ' + host), { code: 'NO_LIVE_AI' }) };
  const hostOf = a => { for (const x of a) { if (typeof x === 'string') { try { return new URL(x).hostname } catch { if (/^[\w.-]+$/.test(x)) return x } } else if (x instanceof URL) return x.hostname; else if (x && typeof x === 'object' && typeof x !== 'function') { const h = x.servername || x.hostname || x.host; if (h) return h } } return '' };
  const wrap = (o, name, how) => { const real = o[name]; o[name] = function (...a) { stop(hostOf(a.flat()), how); return real.apply(this, a) } };
  const real = globalThis.fetch; globalThis.fetch = async (u, o) => { stop(new URL(typeof u === 'string' || u instanceof URL ? u : u.url).hostname, 'fetch'); return real(u, o) };
  for (const m of [http, https]) { wrap(m, 'request', 'http'); wrap(m, 'get', 'http') } wrap(http2, 'connect', 'http2'); wrap(tls, 'connect', 'tls'); wrap(net, 'connect', 'net'); wrap(net, 'createConnection', 'net'); wrap(net.Socket.prototype, 'connect', 'socket'); wrap(dns, 'lookup', 'dns'); wrap(dns.promises, 'lookup', 'dns');
  // A proxy would look the names up itself, past the rules below, so there is none unless a test asks for it.
  // Browsers: a page that asks is written down even when the test answers in the place of the server, and the names lead nowhere.
  let play = null; try { play = require('playwright-core') } catch {}
  if (play) {
    const launch = play.chromium.launch.bind(play.chromium), names = ['groq.com', 'openrouter.ai', 'openai.com', 'anthropic.com', 'generativelanguage.googleapis.com', 'chatgpt.com', ...(process.env.LW_TEST_PROJECT === '1' ? [] : ['supabase.co'])];
    const watch = c => { c.on('request', r => { let h = ''; try { h = new URL(r.url()).hostname } catch {} if (AI.test(h) && !r.isNavigationRequest()) report(h, 'page') }); return c };
    play.chromium.launch = async (o = {}) => {
      // A test that sends every name to this machine has closed the way itself; two such flags do not add up, the last one wins.
      const args = o.args || [], home = args.some(a => /^--host-resolver-rules=MAP \* 127\.0\.0\.1(:\d+)?$/.test(a)), own = home ? [] : args.filter(a => a.startsWith('--host-resolver-rules=')).map(a => a.slice(22));
      const rules = home ? [] : ['--host-resolver-rules=' + [...names.flatMap(n => [`MAP ${n} ~NOTFOUND`, `MAP *.${n} ~NOTFOUND`]), ...own].join(',')];
      const b = await launch({ ...o, args: [...(home ? args : args.filter(a => !a.startsWith('--host-resolver-rules='))), ...(o.proxy ? [] : ['--no-proxy-server']), ...rules] }), context = b.newContext.bind(b), page = b.newPage.bind(b);
      b.newContext = async x => watch(await context(x)); b.newPage = async x => { const p = await page(x); watch(p.context()); return p }; return b;
    };
  }
  process.on('exit', () => { if (seen.size) process.exitCode = 1 });
  // No key of a provider is of any use in a test, so it is not even there.
  for (const k of ['GROQ_API_KEY', 'OPENROUTER_API_KEY', 'OPENAI_API_KEY', 'ANTHROPIC_API_KEY', 'AI_PROVIDER']) delete process.env[k];
  globalThis.__noLiveAI = { closed, report, stop };
}
module.exports = globalThis.__noLiveAI;
