// The page of the trial, from the first look without an account to a saved walk that is opened again and taken away.
// The page is the one scripts/build_trial.mjs makes. The planner is the real function with a stand-in for the models, the database is built from
// supabase/ with the demo data, and only the sign-in and the way to the tables are imitated. Run: node --experimental-strip-types planner-page.mjs
import { createRequire } from 'node:module';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { buildTrial, TRIAL } from '../scripts/build_trial.mjs';
const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : ' ' + JSON.stringify(x)?.slice(0, 1500))); if (!c) process.exitCode = 1 };
const need = createRequire(import.meta.url), { chromium } = need('playwright-core'), out = fileURLToPath(new URL('out/trial/', import.meta.url)), root = fileURLToPath(new URL('..', import.meta.url));

// ---- what is built ----
buildTrial(out);
const walk = d => readdirSync(d).flatMap(f => statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]), files = walk(out).filter(f => /\.(js|html|css|webmanifest)$/.test(f) && !f.includes('/lib/'));
ok('the trial never names the live project', !files.some(f => readFileSync(f, 'utf8').includes('mvszvfehmexshvolvwnk')));
ok('no key of a provider or of the server is in it', !files.some(f => /gsk_|sk-or-|service_role|sb_secret_/.test(readFileSync(f, 'utf8'))));
const config = readFileSync(join(root, 'assets/js/app/config.js'), 'utf8');
ok('in the live app the planner and the trial are off', /planner:false/.test(config) && /trial:false/.test(config) && /store:''/.test(config));
ok('the trial has a store of its own and is kept from search engines', readFileSync(join(out, 'sw.js'), 'utf8').includes("'any-walks-trial-v") && readFileSync(join(out, 'index.html'), 'utf8').includes('noindex'));
let refused = ''; try { buildTrial(root) } catch (e) { refused = e.message } ok('it is never built over the app itself', /app itself/.test(refused));

// ---- the server ----
const D = await need('./db.js')(), file = f => readFileSync(new URL('../supabase/trial/' + f, import.meta.url), 'utf8');
await D.db.exec(`reset role;create or replace function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('t.u',true),'')::uuid$$;`); await D.db.exec(file('schema.sql')); await D.db.exec(file('seed.sql')); await D.db.exec(file('audio.sql'));
let line = Promise.resolve(); // one question after the other: the database here has one connection
const root1 = async (s, p) => { await D.db.exec('reset role'); return (await D.db.query(s, p)).rows };
const as = (who, s, p) => line = line.catch(() => { }).then(async () => { await D.db.exec(`reset role;select set_config('t.u','${who || ''}',false);set role ${who ? 'authenticated' : 'anon'}`); try { return (await D.db.query(s, p)).rows } finally { await D.db.exec('reset role') } });
const service = (s, p) => line = line.catch(() => { }).then(() => root1(s, p));
const real = globalThis.fetch, env = { SUPABASE_URL: 'http://db', SUPABASE_ANON_KEY: TRIAL.key, SUPABASE_SERVICE_ROLE_KEY: 'service-key', AI_PROVIDER: 'mock' }, J = (b, s = 200) => new Response(JSON.stringify(b), { status: s });
let handler; globalThis.Deno = { serve: f => { handler = f }, env: { get: k => env[k] } };
const people = new Map(), b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url'), exp = Math.floor(Date.now() / 1000) + 48 * 3600;
const session = p => { const user = { id: p.id, aud: 'authenticated', role: 'authenticated', email: p.email, app_metadata: {}, user_metadata: { full_name: p.name, home_currency: 'EUR' }, created_at: '2026-01-01T00:00:00Z' }; return { access_token: b64({ alg: 'HS256', typ: 'JWT' }) + '.' + b64({ sub: p.id, exp, email: p.email, role: 'authenticated' }) + '.sign', token_type: 'bearer', expires_in: 172800, expires_at: exp, refresh_token: 'r', user } };
const whoIs = bearer => { try { return JSON.parse(Buffer.from(String(bearer).split('.')[1], 'base64url')).sub || '' } catch { return '' } };
const args = b => { const k = Object.keys(b || {}); return [k.map((x, i) => `${x}=>$${i + 1}`).join(), k.map(x => b[x] && typeof b[x] === 'object' && !Array.isArray(b[x]) || x === 'p_stops' || x === 'p_days' ? JSON.stringify(b[x]) : b[x])] };
globalThis.fetch = async (u, o = {}) => {
  u = String(u); if (!u.startsWith('http://db')) return real(u, o);
  if (u.endsWith('/auth/v1/user')) { const id = whoIs(o.headers.Authorization); return id ? J({ id }) : J({}, 401) }
  const [names, values] = args(JSON.parse(o.body)); return J((await service(`select public.${u.split('/').pop()}(${names}) v`, values.map(v => v)))[0].v);
};
await import('../supabase/functions/plan-trip/index.ts');
let trouble = '', saves = 0, loseAnswer = false, holdSave = 0; const asked = [], outside = [];
async function answer(q) {
  const url = new URL(q.url()), path = url.pathname, body = q.postData() ? JSON.parse(q.postData()) : null, me = whoIs(q.headers().authorization); asked.push(q.method() + ' ' + path + (body?.task ? ' ' + body.task : ''));
  if (path === '/functions/v1/plan-trip') {
    if (trouble && (!body.task || body.task === 'change')) return trouble === 'lost' ? null : { status: 503, body: { error: 'The planner is busy. Try again in a minute.', code: 'down' } };
    const r = await handler(new Request('http://f', { method: 'POST', headers: { ...q.headers(), 'cf-connecting-ip': '203.0.113.7' }, body: q.postData() })); return { status: r.status, body: await r.json() };
  }
  if (path === '/functions/v1/trial-account') { if (people.has(body.name)) return { status: 409, body: { error: 'This name is taken. Sign in with it, or choose another.' } }; const p = { id: crypto.randomUUID(), name: body.name, email: body.name + '@trial.anywalks.test', password: body.password }; people.set(body.name, p); await service('insert into auth.users values($1,$2)', [p.id, p.email]); return { body: { ok: true } } }
  if (path === '/auth/v1/token') { const p = [...people.values()].find(p => p.email === body.email && p.password === body.password); return p ? { body: session(p) } : { status: 400, body: { error_code: 'invalid_credentials', msg: 'Invalid login credentials' } } }
  if (path === '/auth/v1/user') { const p = [...people.values()].find(p => p.id === me); return p ? { body: session(p).user } : { status: 401, body: {} } }
  if (path.startsWith('/auth/')) return { status: 204, body: null };
  try {
    if (path.startsWith('/rest/v1/rpc/')) {
      const name = path.split('/').pop(), [names, values] = args(body); if (name === 'save_walk_once') { saves++; if (holdSave) await new Promise(r => setTimeout(r, holdSave)) }
      const rows = await as(me, `select * from public.${name}(${names}) v`, values), one = rows.length === 1 && 'v' in rows[0] && Object.keys(rows[0]).length === 1; if (name === 'save_walk_once' && loseAnswer) { loseAnswer = false; return null } return { body: one ? rows[0].v : rows };
    }
    if (path.startsWith('/rest/v1/')) {
      const table = path.split('/').pop(), where = [], values = []; let order = '', limit = '';
      for (const [k, v] of url.searchParams) {
        if (k === 'order') order = ' order by ' + v.split(',').map(x => x.replace('.', ' ').replace('.nullslast', ' nulls last')).join();
        else if (k === 'limit') limit = ' limit ' + Number(v);
        else if (/^eq\./.test(v)) { values.push(v.slice(3)); where.push(`${k}::text=$${values.length}`) } else if (/^in\./.test(v)) { values.push(v.slice(4, -1).split(',')); where.push(`${k}::text=any($${values.length})`) }
      }
      const cond = where.length ? ' where ' + where.join(' and ') : '', plain = v => v && typeof v === 'object' ? JSON.stringify(v) : v;
      if (q.method() === 'GET') { const rows = await as(me, `select * from public.${table}${cond}${order}${limit}`, values); return { body: /vnd.pgrst.object/.test(q.headers().accept || '') ? rows[0] ?? null : JSON.parse(JSON.stringify(rows)) } }
      if (q.method() === 'DELETE') { await as(me, `delete from public.${table}${cond}`, values); return { status: 204, body: null } }
      const k = Object.keys(body); if (q.method() === 'PATCH') { await as(me, `update public.${table} set ${k.map((x, i) => `${x}=$${values.length + i + 1}`)}${cond}`, [...values, ...k.map(x => plain(body[x]))]); return { status: 204, body: null } }
      const key = url.searchParams.get('on_conflict') || (table === 'route_plans' ? 'route_id' : ''); await as(me, `insert into public.${table}(${k}) values(${k.map((_, i) => '$' + (i + 1))})${key ? ` on conflict(${key}) do update set ${k.map(x => `${x}=excluded.${x}`)}` : ''}`, k.map(x => plain(body[x]))); return { status: 201, body: null };
    }
  } catch (e) { return { status: 400, body: { message: e.message, code: e.code || '' } } }
  return { status: 404, body: {} };
}

// ---- the phone ----
const B = 'https://yuraka1.github.io/any-walks-trial/', type = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', webmanifest: 'application/json' }, errs = [];
const br = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const phone = async (query = '') => {
  const cx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await cx.route('**/*', async r => {
    const q = r.request(), u = q.url(), h = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
    if (u.startsWith(B)) { const p = u.split(/[?#]/)[0].slice(B.length) || 'index.html'; return existsSync(out + p) ? r.fulfill({ contentType: type[p.split('.').pop()] || 'application/octet-stream', body: readFileSync(out + p) }) : r.fulfill({ status: 404, body: '' }) }
    if (u.startsWith(TRIAL.url)) { if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: h }); const a = await answer(q); return a ? r.fulfill({ status: a.status || 200, headers: h, contentType: 'application/json', body: a.body === null && a.status === 204 ? '' : JSON.stringify(a.body) }) : r.abort() }
    if (/^(data|blob):/.test(u)) return r.continue(); outside.push(u); return r.abort();
  });
  const pg = await cx.newPage(); pg.setDefaultTimeout(15000); pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => d.accept()); await pg.goto(B + query); return pg;
};
const until = (pg, f, a) => pg.waitForFunction(f, a, { timeout: 15000 }), names = pg => pg.evaluate(() => stops.map(s => s.name)), store = (pg, k) => pg.evaluate(k => JSON.parse(localStorage.getItem(k) || 'null'), k), counted = pg => until(pg, () => !planBusy && JSON.parse(localStorage.getItem('lw-plan') || '{}').sign === planSign());
const see = pg => pg.evaluate(() => document.body.innerText), change = async (pg, text) => { await pg.fill('#planChange', text); await pg.click('.plan-change button'); await until(pg, () => !planBusy && planSaid) };

try {
  let pg = await phone(); await pg.waitForSelector('#planCities button');
  ok('without an account the form is open at once', await pg.isVisible('#planButton') && await pg.isHidden('#loginScreen'));
  ok('the way through ChatGPT is not offered', !/chatgpt|copy and open/i.test(await see(pg)) && await pg.isHidden('#pasteButton'));
  ok('it says what is sent to the AI service and that the data is an example', /AI service/.test(await see(pg)) && /examples/.test(await see(pg)));
  ok('nothing is wider than the phone', await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await pg.click('#planButton'); ok('without a place it asks for one', /where/.test(await pg.innerText('#plannerStatus')));
  // ---- the form ----
  await pg.click('#planCities button:has-text("Prague")'); await pg.click('#planForm button[aria-label="More: Children"]'); await pg.fill('#planBudget', '9000'); await pg.press('#planBudget', 'Tab'); await pg.click('#planLikes button:has-text("Views")'); await pg.click('#walkAsk button:has-text("Whole day")'); await pg.fill('#tripRequest', 'my son loves trains');
  trouble = '503'; await pg.click('#planButton'); await until(pg, () => !planBusy && document.getElementById('plannerStatus').textContent);
  ok('the planner is down: a plain word, no walk, and an example day instead', /busy/.test(await pg.innerText('#plannerStatus')) && !(await names(pg)).length && await pg.isVisible('#planExample'));
  await pg.reload(); await pg.waitForSelector('#planCities button[aria-pressed=true]'); trouble = '';
  ok('the answers are still there after opening the app again', await pg.inputValue('#askPlace') === 'Prague' && await pg.inputValue('#planBudget') === '9000' && await pg.inputValue('#tripRequest') === 'my son loves trains' && await pg.getAttribute('#planLikes button:has-text("Views")', 'aria-pressed') === 'true');
  await pg.click('#planButton'); await until(pg, () => stops.length > 1); await pg.waitForTimeout(700); let list = await names(pg);
  ok('the form becomes a walk in the app', list.length > 2 && await pg.isVisible('#screen-route'), list);
  ok('every stop has a time, a length and a place', await pg.evaluate(() => stops.every(s => /^\d\d:\d\d$/.test(s.arrivalTime) && s.visitMinutes > 0 && Number.isFinite(s.lat))));
  let onMap = await pg.evaluate(() => { const m = []; map.eachLayer(l => { if (l.getLatLng) m.push(l.getLatLng()) }); return [m.length, m.every(x => map.getBounds().contains(x))] });
  ok('and all of them are on the map', onMap[0] === list.length && onMap[1], onMap);
  ok('hours and prices are called examples', (await pg.evaluate(() => stops.every(s => !s.openingHours || /example/.test(s.openingHours)))) && /Example prices/.test(await pg.innerText('#planBox')));
  await pg.click('#planSum'); const sums = await pg.evaluate(() => { const p = readStore('lw-plan'), b = p.budget; return [b.estimatedTotal, Object.values(b.categories).reduce((a, x) => a + x, 0), p.facts.reduce((a, f) => a + f.cost, 0) + (b.categories.transport || 0), b.people, b.limit] });
  ok('the sum is the sum of its parts and of the stops, for three people within 9000', sums[0] > 0 && Math.abs(sums[0] - sums[1]) < .02 && Math.abs(sums[0] - sums[2]) < .02 && sums[3] === 3 && sums[4] === 9000, sums);
  // ---- changes ----
  await pg.evaluate(() => { stops[0].notes = 'my own note'; save() }); await change(pg, 'one stop less');
  let now = await names(pg); ok('a change in words changes the walk and says what it did', now.length === list.length - 1 && /Taken out: /.test(await pg.innerText('#planSaid')) && await pg.evaluate(() => stops[0].notes) === 'my own note', [list, now]);
  await pg.click('#planUndo'); await pg.waitForTimeout(200); ok('Undo brings everything back', JSON.stringify(await names(pg)) === JSON.stringify(list));
  for (const t of ['503', 'lost']) { trouble = t; await change(pg, 'one stop less'); ok('the planner ' + (t === 'lost' ? 'does not answer' : 'is down') + ': the plan and the wish stay', JSON.stringify(await names(pg)) === JSON.stringify(list) && /as it was/.test(await pg.innerText('#planSaid')) && await pg.inputValue('#planChange') === 'one stop less') } trouble = '';
  await counted(pg); const total = (await store(pg, 'lw-plan')).budget.estimatedTotal; await pg.evaluate(() => { const i = stops.findIndex(s => planFacts2(s) > 0); stops.splice(i < 0 ? 0 : i, 1); save(); function planFacts2(s) { return readStore('lw-plan').facts.find(f => samePoint(s, f))?.cost || 0 } }); await counted(pg);
  ok('a stop taken out by hand: the sum is counted again', (await store(pg, 'lw-plan')).budget.estimatedTotal < total, total); list = await names(pg);
  // ---- tickets ----
  await pg.evaluate(() => openTickets()); await pg.click('#ticketsAsk'); await until(pg, () => ticketSets().length); await pg.waitForTimeout(300); const panel = await see(pg);
  ok('tickets are shown for the same people, as examples', await pg.evaluate(() => ticketSets()[0].demo) && /Example prices/.test(panel) && !/ChatGPT/.test(panel));
  ok('nothing can be paid', !/checkout|pay now|credit card|subscribe/i.test(panel)); await pg.evaluate(() => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); lwShowScreen('route') });
  // ---- saving: after signing in, once ----
  const form = await pg.evaluate(() => localStorage.getItem('lw-plan-form')); await pg.click('#saveNote .link'); await pg.waitForSelector('#signInBox[open]'); await pg.click('#signInBox button:has-text("Not now")'); ok('"Not now": nothing is lost and nothing is sent', JSON.stringify(await names(pg)) === JSON.stringify(list) && !saves);
  await pg.click('#saveNote .link'); await pg.fill('#signInName', 'An'); await pg.fill('#signInPassword', 'short'); await pg.click('#signInMake'); ok('a name or a password that is too short is explained', /3 to 30/.test(await pg.innerText('.sign-said')));
  await pg.fill('#signInName', 'Anna-1'); await pg.fill('#signInPassword', 'walks-and-parks'); loseAnswer = true; await pg.click('#signInMake'); await until(pg, () => /Could not save/.test(document.getElementById('cloudActionFeedback').textContent));
  ok('the answer to the save is lost: the walk stays on the phone', JSON.stringify(await names(pg)) === JSON.stringify(list) && !await store(pg, 'lw-cloud-route-id').catch(() => 'x'));
  holdSave = 400; await pg.evaluate(() => { void lwSaveCloud(); void lwSaveCloud() }); await until(pg, () => localStorage.getItem('lw-cloud-route-id')); await pg.waitForTimeout(1200); holdSave = 0;
  const saved = await service('select id,title,(select count(*)::int from route_stops s where s.route_id=r.id) n from routes r'); ok('saved again, tapped twice: one walk with all its stops', saved.length === 1 && saved[0].n === list.length, [saved, saves]);
  ok('the walk, its plan and the form are as before signing in', JSON.stringify(await names(pg)) === JSON.stringify(list) && await pg.evaluate(() => localStorage.getItem('lw-plan-form')) === form && await pg.isVisible('#planBox') && await pg.isHidden('#saveNote'));
  await until(pg, () => audioFound.size); ok('the demo sound of a place is there after signing in', await pg.evaluate(() => [...audioFound.values()].flat().every(r => /^Demo: /.test(r.title) && r.by === 'Demo voice')));
  // ---- change, save, open again ----
  await change(pg, 'one stop less'); now = await names(pg); ok('changed after saving: it says that this is not saved yet', now.length === list.length - 1 && await pg.isVisible('#saveNote')); await pg.click('#saveNote .link'); await until(pg, () => document.getElementById('saveNote').hidden);
  ok('saved into the same walk', (await service('select (select count(*)::int from route_stops s where s.route_id=r.id) n from routes r')).map(r => r.n).join() === String(now.length));
  const id = await pg.evaluate(() => localStorage.getItem('lw-cloud-route-id')), token = (await as(people.get('anna-1').id, "select share_route($1,(select array_agg(id) from route_stops where route_id=$1),'x') v", [id]))[0].v;
  await pg.evaluate(() => lwSignOut()); await pg.waitForSelector('#planCities button', { state: 'attached' }); await until(pg, () => document.body.classList.contains('guest')); ok('signed out: nothing of the walk stays on the phone', !(await names(pg)).length && !await store(pg, 'lw-plan') && !await store(pg, 'lw-plan-form'));
  await pg.evaluate(() => lwShowScreen('library')); await pg.click('#guestWalks button'); await pg.fill('#signInName', 'anna-1'); await pg.fill('#signInPassword', 'not-the-password'); await pg.click('#signInKnown'); await until(pg, () => document.querySelector('.sign-said').textContent); ok('a wrong password says no more than that', /do not fit/.test(await pg.innerText('.sign-said')));
  await pg.fill('#signInPassword', 'walks-and-parks'); await pg.click('#signInKnown'); await pg.waitForSelector('.route-card-title'); await pg.click('.route-card-title'); await until(pg, () => stops.length); await counted(pg);
  ok('signed in again, the walk opens with its stops, its people and its sum', JSON.stringify(await names(pg)) === JSON.stringify(now) && (await store(pg, 'lw-plan')).ask.group.children === 1 && /9,000|left of your budget/.test(await pg.innerText('#planBox')), [await names(pg), await pg.innerText('#planBox')]);
  // ---- somebody with the link ----
  let g = await phone('#walk=' + token); await g.waitForSelector('#sharedPlaces button'); const shown = await see(g); ok('the link shows the places and nothing of the plan or the money', shown.includes(now[0]) && !/budget|CZK|anna/i.test(shown), shown);
  await g.click('#sharedPlaces button:has-text("Save a copy")'); await until(g, () => stops.length); ok('a copy opens without an account and is not the walk of the other', !await g.evaluate(() => localStorage.getItem('lw-cloud-route-id')) && (await names(g)).length === now.length); await g.context().close();
  await as(people.get('anna-1').id, 'delete from route_shares'); for (const [w, t] of [['a link that was taken back', token], ['a made-up link', '0'.repeat(32)]]) { g = await phone('#walk=' + t); await until(g, () => /turned off/.test(document.getElementById('sharedWalk').textContent)); ok(w + ' opens nothing', !(await see(g)).includes(now[0])); await g.context().close() }
  // ---- two apps on one site ----
  const kept = await pg.evaluate(() => Object.keys(localStorage)); ok('everything it keeps on the phone has its own name, away from the live app', kept.length > 3 && kept.filter(k => /^(lw|sb)-/.test(k)).length === 0, kept);
  ok('the live project was never asked', !outside.some(u => /supabase\.co/.test(u)) && !outside.some(u => /groq|openrouter|openai|chatgpt/.test(u)), outside); ok('no errors on the page', !errs.length, errs);
} catch (e) { ok('the test came to its end', false, e.message + e.stack.split('\n').slice(1, 5)) }
await br.close(); process.exit();
