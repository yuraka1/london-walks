// The server and the phone of the page tests: the database is built from supabase/ with the demo data, the questions go to the real functions
// with a stand-in for the models, and only the sign-in and the way to the tables are imitated. No answer comes from the internet.
// Used by planner-page.mjs (the trial) and ask-page.mjs (the app itself).
import './no-live-ai.cjs';
import { createRequire } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
export const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : ' ' + JSON.stringify(x)?.slice(0, 1500))); if (!c) process.exitCode = 1 };
const need = createRequire(import.meta.url), { chromium } = need('playwright-core');
// site: {base, dir, url, key} - where the page stands, the folder it is read from, and the project it asks.
export async function appServer(site) {
const TRIAL = site, out = site.dir;
// What a test turns: form - the app opens with the form of a new walk instead of the first screen, for the tests of what is behind it (home-page.mjs has the way there); trouble '503' or 'lost' for a plan or a change, the save, places the map does not know.
const S = { trouble: '', saves: 0, loseAnswer: false, holdSave: 0, lostNames: [], google: 0, googleOn: false, form: false, world: null, mapDown: false, mapAsked: [], country: '', sent: null, invites: false };
// The towns and the places the stand-in for the open map knows. Real names, a few of them; the numbers are how well known the map says a place is.
const TOWNS = [['Prague', 'Czechia', 'CZ', 50.0875, 14.4213], ['Rome', 'Italy', 'IT', 41.8933, 12.4829], ['York', 'United Kingdom', 'GB', 53.9591, -1.0815], ['York', 'United States', 'US', 39.9626, -76.7277]];
const PLACES = [['Prague Castle', 'historic=castle', .57, 50.0909, 14.4005], ['Old Town City Hall', 'tourism=attraction', .41, 50.087, 14.4207], ['flamingos', 'tourism=attraction', 0, 50.1165, 14.411], ['', 'tourism=attraction', 0, 50.0871, 14.4209], ['National Technical Museum', 'tourism=museum', .39, 50.0973, 14.425], ['Letná Park', 'leisure=park', .2, 50.096, 14.42], ['Café Golem', 'amenity=cafe', 0, 50.0886, 14.4176], ['Colosseum', 'tourism=attraction', .6, 41.8902, 12.4922]];
// The real map gives 50 answers at most, and not the best known ones: around the middle of Prague it knows sixty small things.
for (let i = 0; i < 60; i++) PLACES.unshift(['Small thing ' + i, 'tourism=attraction', 0, 50.0875 + .03 * Math.cos(i / 9.55), 14.4213 + .045 * Math.sin(i / 9.55)]);
// ---- the server ----
const D = await need('./db.js')(), file = f => readFileSync(new URL('../supabase/trial/' + f, import.meta.url), 'utf8');
await D.db.exec(`reset role;create or replace function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('t.u',true),'')::uuid$$;`); await D.db.exec(file('schema.sql')); await D.db.exec(file('seed.sql')); await D.db.exec(file('audio.sql')); await D.db.exec(file('tours.sql')); await D.db.exec(file('guides.sql')); await D.db.exec(file('earnings.sql')); await D.db.exec(file('earnings-demo.sql'));
let line = Promise.resolve(); // one question after the other: the database here has one connection
const root1 = async (s, p) => { await D.db.exec('reset role'); return (await D.db.query(s, p)).rows };
const as = (who, s, p) => line = line.catch(() => { }).then(async () => { await D.db.exec(`reset role;select set_config('t.u','${who || ''}',false),set_config('request.headers','${S.country ? JSON.stringify({ 'cf-ipcountry': S.country }) : ''}',false);set role ${who ? 'authenticated' : 'anon'}`); try { return (await D.db.query(s, p)).rows } finally { await D.db.exec('reset role') } });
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
await import('../supabase/functions/plan-trip/index.ts'); const planTrip = handler; await import('../supabase/functions/ai-task/index.ts'); const aiTask = handler;
// The tests of the pages are about what the functions do, for guests too, so everything is open here but the old way, which only admins can have. Who gets what: flags.mjs, flags-page.mjs.
const say = o => line = line.catch(() => { }).then(() => need('./db.js').say(D, o)); await say({ ...need('./db.js').ON, legacy_manual_ai: 'admins', ...(site.base.includes('any-walks-trial') ? { name_sign_in: 'everyone', example_days: 'everyone', places_search: '', together: '' } : { name_sign_in: '', example_days: '', places_search: 'everyone', together: 'everyone' }) }); await D.db.exec(`update planner_settings set data=data||'{"guest_looks":20,"person_looks":40,"person_day":200}'`);
const asked = [], outside = [], bodies = [];
async function answer(q) {
  const url = new URL(q.url()), path = url.pathname, body = q.postData() ? JSON.parse(q.postData()) : null, me = whoIs(q.headers().authorization); asked.push(q.method() + ' ' + path + (body?.task ? ' ' + body.task : ''));
  if (path === '/functions/v1/plan-trip' || path === '/functions/v1/ai-task') {
    if (body.task && body.task !== 'pass') bodies.push(body); S.sent?.push(q.headers()['x-place'] || '');
    if (S.trouble && /^(route|change)$/.test(body.task)) return S.trouble === 'lost' ? null : { status: 503, body: { error: 'The planner is busy. Try again in a minute.', code: 'down' } };
    const r = await (path.endsWith('ai-task') ? aiTask : planTrip)(new Request('http://f', { method: 'POST', headers: { ...q.headers(), 'cf-connecting-ip': '203.0.113.7' }, body: q.postData() })); return { status: r.status, body: await r.json() };
  }
  if (path === '/functions/v1/trial-account') { if (people.has(body.name)) return { status: 409, body: { error: 'This name is taken. Sign in with it, or choose another.' } }; const p = { id: crypto.randomUUID(), name: body.name, email: body.name + '@trial.anywalks.test', password: body.password }; people.set(body.name, p); await service('insert into auth.users values($1,$2)', [p.id, p.email]); return { body: { ok: true } } }
  if (path === '/auth/v1/token') { const p = [...people.values()].find(p => p.email === body.email && p.password === body.password); return p ? { body: session(p) } : { status: 400, body: { error_code: 'invalid_credentials', msg: 'Invalid login credentials' } } }
  if (path === '/auth/v1/user') { const p = [...people.values()].find(p => p.id === me); return p ? { body: session(p).user } : { status: 401, body: {} } }
  if (path === '/auth/v1/settings') return S.googleOn === 'lost' ? null : { body: { external: { google: !!S.googleOn, email: true } } };
  if (path === '/auth/v1/authorize') { S.google++; return S.googleOn ? { status: 200, body: { page: 'of Google' } } : { status: 204, body: null } }
  if (path.startsWith('/auth/')) return { status: 204, body: null };
  if (path.startsWith('/storage/v1/object/authenticated/audio/') && q.headers()['x-child']) { await line.catch(() => { }); const r = await (line = line.then(async () => { await D.db.exec(`reset role; select set_config('request.headers','${JSON.stringify({ 'x-child': q.headers()['x-child'].replace(/\W/g, '') })}',false); set role anon`); try { return (await D.db.query('select child_may_fetch($1) v', [decodeURIComponent(path.split('/audio/')[1])])).rows } finally { await D.db.exec('reset role') } })); return r[0].v ? { body: { sound: true } } : { status: 400, body: { error: 'not_found' } } }
  try {
    if (path.startsWith('/rest/v1/rpc/')) {
      const name = path.split('/').pop(), [names, values] = args(body); if (name === 'save_walk_once') { S.saves++; if (S.holdSave) await new Promise(r => setTimeout(r, S.holdSave)) }
      const rows = await as(me, `select * from public.${name}(${names}) v`, values), one = rows.length === 1 && 'v' in rows[0] && Object.keys(rows[0]).length === 1; if (name === 'save_walk_once' && S.loseAnswer) { S.loseAnswer = false; return null } return { body: one ? rows[0].v : rows };
    }
    if (path.startsWith('/rest/v1/')) {
      const table = path.split('/').pop(), where = [], values = []; let order = '', limit = '';
      for (const [k, v] of url.searchParams) {
        if (k === 'order') order = ' order by ' + v.split(',').map(x => x.replace('.', ' ').replace('.nullslast', ' nulls last')).join();
        else if (k === 'limit') limit = ' limit ' + Number(v);
        else if (/^eq\./.test(v)) { values.push(v.slice(3)); where.push(`${k}::text=$${values.length}`) } else if (/^in\./.test(v)) { values.push(v.slice(4, -1).split(',')); where.push(`${k}::text=any($${values.length})`) }
      }
      const cond = where.length ? ' where ' + where.join(' and ') : '', plain = v => v && typeof v === 'object' ? JSON.stringify(v) : v;
      if (q.method() === 'GET') { const plainColumns = /^[a-z_]+(,[a-z_]+)*$/.test(url.searchParams.get('select') || '') ? url.searchParams.get('select') : '*', rows = await as(me, `select ${plainColumns} from public.${table}${cond}${order}${limit}`, values); return { body: /vnd.pgrst.object/.test(q.headers().accept || '') ? rows[0] ?? null : JSON.parse(JSON.stringify(rows)) } }
      if (q.method() === 'DELETE') { await as(me, `delete from public.${table}${cond}`, values); return { status: 204, body: null } }
      const k = Object.keys(body); if (q.method() === 'PATCH') { await as(me, `update public.${table} set ${k.map((x, i) => `${x}=$${values.length + i + 1}`)}${cond}`, [...values, ...k.map(x => plain(body[x]))]); return { status: 204, body: null } }
      const key = url.searchParams.get('on_conflict') || (table === 'route_plans' ? 'route_id' : ''); await as(me, `insert into public.${table}(${k}) values(${k.map((_, i) => '$' + (i + 1))})${key ? ` on conflict(${key}) do update set ${k.map(x => `${x}=excluded.${x}`)}` : ''}`, k.map(x => plain(body[x]))); return { status: 201, body: null };
    }
  } catch (e) { return { status: 400, body: { message: e.message, code: e.code || '' } } }
  return { status: 404, body: {} };
}

// ---- the phone ----
const B = site.base, type = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', webmanifest: 'application/json', json: 'application/json' }, errs = [];
const br = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const phone = async (query = '', { kept = {}, size = { width: 390, height: 844 }, flags = null, at = null, before = null } = {}) => { // flags: what is answered instead of the real switches; at: where the phone is, when it may tell; before: runs in the page first
  const cx = await br.newContext({ viewport: size, colorScheme: process.env.LW_DARK ? 'dark' : 'light', serviceWorkers: 'block', ...(at ? { geolocation: { latitude: at[0], longitude: at[1], accuracy: 30 }, permissions: ['geolocation'] } : {}) }); if (before) await cx.addInitScript(before);
  if (S.form) await cx.addInitScript(() => addEventListener('DOMContentLoaded', () => { const home = document.getElementById('screen-home'); if (!home) return; const look = new MutationObserver(() => go()), go = () => { if (home.classList.contains('active')) { look.disconnect(); lwShowScreen('route') } }; look.observe(home, { attributes: true, attributeFilter: ['class'] }); go() }));
  await cx.route('**/*', async r => {
    const q = r.request(), u = q.url(), h = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
    if (S.site && u.startsWith(S.site.base)) { const p = u.split(/[?#]/)[0].slice(S.site.base.length).replace(/(^|\/)$/, '$1index.html'), f = S.site.dir + p; return existsSync(f) ? r.fulfill({ contentType: { svg: 'image/svg+xml', woff2: 'font/woff2', jpg: 'image/jpeg' }[p.split('.').pop()] || type[p.split('.').pop()], body: readFileSync(f) }) : r.fulfill({ status: 404, body: '' }) }
    // The private invitations are no part of the page yet. S.invites: a page that has them, as it will be.
    if (S.invites && u.startsWith(B) && !u.split(/[?#]/)[0].slice(B.length)) return r.fulfill({ contentType: 'text/html', body: readFileSync(out + 'index.html', 'utf8').replace('</head>', '<link rel="stylesheet" href="later/invites.css"></head>').replace(/(?=<script src="assets\/js\/app\/run\.js)/, '<script src="later/invites.js"></script>\n') });
    if (u.startsWith(B)) { const p = u.split(/[?#]/)[0].slice(B.length) || 'index.html'; return existsSync(out + p) ? r.fulfill({ contentType: type[p.split('.').pop()] || 'application/octet-stream', body: readFileSync(out + p) }) : r.fulfill({ status: 404, body: '' }) }
    if (flags && u.endsWith('/rpc/app_flags')) return r.fulfill({ ...flags, headers: h });
    if (u.startsWith(TRIAL.url)) { if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: h }); const a = await answer(q); return a ? r.fulfill({ status: a.status || 200, headers: h, contentType: 'application/json', body: a.body === null && a.status === 204 ? '' : JSON.stringify(a.body) }) : r.abort() }
    if (!(S.world && u.includes('countrycodes=')) && /^https:\/\/(photon\.komoot\.io\/(reverse|api\/\?.*\blayer=)|nominatim\.openstreetmap\.org\/)/.test(u)) {
      const w = new URL(u), v = k => w.searchParams.get(k), text = v('q') || '', near = (a, b, c, d) => Math.hypot(a - c, (b - d) * .64), json = b => r.fulfill({ headers: h, contentType: 'application/json', body: JSON.stringify(b) }); S.mapAsked.push(decodeURIComponent(u)); if (S.mapDown) return r.fulfill({ status: 503, headers: h, body: '' });
      const town = ([name, country, countrycode, lat, lon]) => ({ properties: { name, country, countrycode, osm_key: 'place', osm_value: 'city', type: 'city' }, geometry: { coordinates: [lon, lat] } });
      if (w.pathname.startsWith('/reverse') && w.host.startsWith('photon')) return json({ features: TOWNS.filter(t => near(t[3], t[4], +v('lat'), +v('lon')) < .3).slice(0, 1).map(town) });
      if (w.host.startsWith('photon')) return json({ features: TOWNS.filter(t => t[0].toLowerCase().startsWith(text.toLowerCase().split(',')[0].trim())).map(town) });
      if (/^\[/.test(text) && v('viewbox')) { const [x0, y0, x1, y1] = v('viewbox').split(',').map(Number); return json(PLACES.filter(p => '[' + p[1] + ']' === text && p[4] >= x0 && p[4] <= x1 && p[3] <= y0 && p[3] >= y1).slice(0, 50).map(([name, type, importance, lat, lon], i) => ({ name, category: type.split('=')[0], type: type.split('=')[1], importance, lat: String(lat), lon: String(lon), osm_type: 'node', osm_id: 900 + PLACES.findIndex(p => p[0] === name), display_name: name + ', Some street, Town' }))) }
      return json([]);
    }
    if (S.world && /^https:\/\/(photon\.komoot\.io\/api|nominatim\.openstreetmap\.org\/search)/.test(u)) { // what is looked for by name: [name, town, country, lat, lon], in the box or in the whole world
      const w = new URL(u), v = k => w.searchParams.get(k); S.mapAsked.push(decodeURIComponent(u)); if (S.mapDown) return r.fulfill({ status: 503, headers: h, body: '' }); const [x0, y0, x1, y1] = (v('bbox') || '-180,-90,180,90').split(',').map(Number);
      const LAND = { us: 'United States', cz: 'Czechia', ro: 'Romania', gb: 'United Kingdom' }, land = LAND[v('countrycodes')];
      if (land) return r.fulfill({ headers: h, contentType: 'application/json', body: JSON.stringify(S.world.filter(([n, , c]) => c === land && n.toLowerCase().includes(v('q').toLowerCase())).map(([name, city, country, lat, lon]) => ({ name, lat, lon, importance: .5, address: { city, country } }))) });
      return r.fulfill({ headers: h, contentType: 'application/json', body: JSON.stringify(w.host.startsWith('photon') ? { features: S.world.filter(([n, , , lat, lon]) => n.toLowerCase().includes(v('q').toLowerCase()) && lon >= x0 && lon <= x1 && lat >= y0 && lat <= y1).slice(0, Number(v('limit'))).map(([name, city, country, lat, lon], i) => ({ properties: { name, city, country, osm_key: 'historic', osm_value: 'castle', osm_type: 'N', osm_id: 5000 + i }, geometry: { coordinates: [lon, lat] } })) } : []) });
    }
    if (u.startsWith('https://photon.komoot.io/api')) { const w = new URL(u), n = w.searchParams.get('q'), [x0, y0, x1, y1] = w.searchParams.get('bbox').split(',').map(Number); return r.fulfill({ headers: h, contentType: 'application/json', body: JSON.stringify({ features: S.lostNames.some(l => n.includes(l)) ? [] : [{ properties: { name: n, osm_key: 'tourism', osm_value: 'museum', osm_type: 'N', osm_id: 1 }, geometry: { coordinates: [(x0 + x1) / 2, (y0 + y1) / 2] } }] }) }) }
    if (u.startsWith('https://api.frankfurter.dev/')) return r.fulfill({ headers: h, contentType: 'application/json', body: JSON.stringify({ base: 'EUR', date: '2027-01-04', rates: { USD: 1.1, GBP: .85, CZK: 25 } }) });
    if (/^(data|blob):/.test(u)) return r.continue(); outside.push(u); return r.abort();
  });
  const pg = await cx.newPage();
  // LW_DARK=1: the phone is set to dark. With LW_AXE every picture is also read for words that are hard to see.
  if (process.env.LW_DARK && process.env.LW_AXE) { const take = pg.screenshot.bind(pg); pg.screenshot = async o => { const pic = await take(o); await pg.addScriptTag({ path: process.env.LW_AXE }); const bad = await pg.evaluate(() => axe.run(document, { runOnly: ['color-contrast'] }).then(r => r.violations.flatMap(v => v.nodes.map(n => n.target.join(' ') + ' ' + (n.any[0]?.data?.fgColor || '') + ' on ' + (n.any[0]?.data?.bgColor || '') + ' ' + (n.any[0]?.data?.contrastRatio || ''))))); ok('easy to read in the dark: ' + String(o?.path || '').split('/').pop(), !bad.length, bad.slice(0, 12)); return pic } }
  pg.setDefaultTimeout(15000); pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => d.accept()); await cx.addInitScript(o => { if (!sessionStorage.begun) { sessionStorage.begun = 1; for (const k in o) localStorage.setItem(k, o[k]) } }, kept); await pg.goto(B + query); return pg;
};
return { D, S, say, asked, outside, bodies, errs, people, as, service, session, phone, close: () => br.close() };
}
