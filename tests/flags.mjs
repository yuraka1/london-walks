// The switches of docs/FEATURE_FLAGS.md on the server: what is off is closed there, whoever asks and with whatever page.
// The page itself: flags-page.mjs. Everything stands in a database built from supabase/, the answers of AI are stand-ins.
import './no-live-ai.cjs';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : ' ' + JSON.stringify(x)?.slice(0, 1200))); if (!c) process.exitCode = 1 };
const D = await createRequire(import.meta.url)('./db.js')(), file = f => readFileSync(new URL('../supabase/' + f, import.meta.url), 'utf8');
const root = async (s, v) => { await D.db.exec('reset role'); return v ? (await D.db.query(s, v)).rows : (await D.db.exec(s)).at(-1)?.rows };
const TESTER = '11111111-1111-4111-8111-111111111111', OTHER = '66666666-6666-4666-8666-666666666666', id = n => 'e0000000-0000-4000-8000-' + String(n).padStart(12, '0'), GUIDE = id(900);
await root(`grant usage on schema auth to anon; create or replace function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('t.u',true),'')::uuid$$; insert into auth.users values('${OTHER}','o@e.com'); insert into app_testers(user_id) values('${TESTER}')`);
const as = async (who, s, v) => { await D.db.exec(`reset role; select set_config('t.u','${who || ''}',false); set role ${who ? 'authenticated' : 'anon'}`); try { return (await D.db.query(s, v)).rows } catch (e) { return 'ERR ' + e.message } finally { await D.db.exec('reset role') } }, one = async (who, f, ...v) => { const r = await as(who, `select ${f} v`, v); return typeof r === 'string' ? r : r[0].v };
const NAMES = ['ai_planner', 'legacy_manual_ai', 'guide_discovery', 'audio', 'creator_earnings'], set = o => root('update planner_settings set data=$1', [JSON.stringify(o)]), flags = async who => { const f = await one(who, 'app_flags()'); return NAMES.filter(n => n === 'legacy_manual_ai' ? f[n].see : f[n].on).join() };

// ---- 1. what stands without a word ----
ok('a new database: everything is off, for everybody', (await Promise.all([await flags(TESTER), await flags(OTHER), await flags(null)])).every(x => x === '') && Object.keys((await root('select data from planner_settings'))[0]?.data || {}).every(k => !NAMES.includes(k)));
for (const f of ['schema', 'audio', 'tours', 'guides', 'earnings', 'earnings-demo']) await root(file(`trial/${f}.sql`));

// ---- 2. every switch opens its own thing and nothing else ----
const HERE = JSON.stringify([{ name: 'Charles Bridge', lat: 50.0865, lon: 14.4114 }]), full = x => typeof x === 'string' ? x : x === null || Array.isArray(x) && !x.length ? 0 : 1; let n = 0;
const run = async who => (await root("select begin_ai_run($1,null,null,gen_random_uuid(),repeat('a',64),'route')->>'state' v", [who]))[0].v, pass = async () => (await root('select open_guest_pass($1,$2)->>\'state\' v', [String(++n).padStart(64, '0'), 'b'.repeat(64)]))[0].v;
const FILE = (await root('select v.file from audio_versions v join audio_fragments f on f.id=v.fragment_id where v.published_at<=now() order by 1 limit 1'))[0].file, CONTENT = (await root("select id from guide_content where kind='story' and visibility='public' and published_at<=now() order by 1 limit 1"))[0].id, TOUR = (await root("select id from guide_tours where kind='tour' and visibility='public' and published_at<=now() order by 1 limit 1"))[0].id;
const open = async who => { // the way of the app, and the way of the function that plans
  const guides = [await one(who, "guide_tours_near('Prague')"), await one(who, 'guide_tour($1)', TOUR), await one(who, 'guide_here($1)', HERE), await one(who, 'guide_profile($1)', GUIDE), await one(who, 'guide_story($1)', CONTENT), await one(who, "guide_area('Prague')"), await one(who, 'guide_recommended($1)', HERE), (await root("select guide_tours_for($1,'Prague',null,null) v", [who]))[0].v, (await root('select guide_tour_for($1,$2) v', [who, TOUR]))[0].v, (await root('select guide_here_for($1,$2) v', [who, HERE]))[0].v].map(full);
  await root('delete from ai_runs'); const ai = who ? await run(who) : await pass(), hear = who ? [full(await one(who, 'audio_here($1)', HERE)), await one(who, 'audio_may_hear($1)', FILE) === true ? 1 : 0] : [];
  const part = l => l.every(x => x === 1) ? 'open' : l.every(x => x === 0) ? '' : 'mixed ' + l.join(' ');
  return Object.entries({ ai_planner: ai === 'go' || ai === 'ok' ? 'open' : ai === 'off' ? '' : ai, guide_discovery: part(guides), audio: hear.length ? part(hear) : '', creator_earnings: part([full(await one(who, 'demo_earnings($1)', GUIDE))]) }).filter(([, v]) => v).map(([k, v]) => v === 'open' ? k : k + ': ' + v).join();
};
await set({}); ok('everything off: nothing is given out, also not to the functions of the server', [await open(TESTER), await open(OTHER), await open(null)].join('|') === '||', [await open(TESTER), await open(OTHER), await open(null)]);
for (const name of NAMES) {
  await set({ [name]: { who: 'testers' } }); const real = name === 'legacy_manual_ai' ? '' : name;
  ok(name + ' for testers: only they see it, only they get it, and nothing else opens', [await flags(TESTER), await flags(OTHER), await flags(null)].join('|') === name + '||' && [await open(TESTER), await open(OTHER), await open(null)].join('|') === real + '||', [await flags(TESTER), await flags(OTHER), await flags(null), await open(TESTER), await open(OTHER), await open(null)]);
  await set({ [name]: { who: 'everyone' } }); const guest = name === 'audio' ? '' : real; // to hear needs an account in any case
  ok(name + ' for everyone: guests too', [await flags(TESTER), await flags(OTHER), await flags(null)].every(x => x === name) && [await open(TESTER), await open(OTHER), await open(null)].join('|') === [real, real, guest].join('|'), [await flags(null), await open(OTHER), await open(null)]);
  const rest = Object.fromEntries(NAMES.filter(x => x !== name).map(x => [x, { who: 'everyone', on: true }])); await set(rest);
  ok(name + ' off, the others on: only this one is closed', await flags(OTHER) === NAMES.filter(x => x !== name).join() && await open(OTHER) === ['ai_planner', 'guide_discovery', 'audio', 'creator_earnings'].filter(x => x !== name).join(), [await flags(OTHER), await open(OTHER)]);
}
const odd = ['yes', true, null, [], { who: true }, { who: 'Everyone' }, { who: ['everyone'] }, { on: true }, { who: 'admin' }], wrong = []; for (const x of odd) { await set(Object.fromEntries(NAMES.map(k => [k, x]))); if (await flags(TESTER) || await open(TESTER)) wrong.push(x) } ok(odd.length + ' kinds of nonsense open nothing', !wrong.length, wrong);
await root('delete from planner_settings'); ok('without the row of settings everything is off', await flags(TESTER) === '' && await open(TESTER) === '', [await flags(TESTER), await open(TESTER)]); await root("insert into planner_settings(data) values('{}')");

// ---- 3. guides with sound switched off: only what is to read, and the time is counted so ----
await root(`with c as (insert into guide_content(place_id,terms_id,kind,lang,topic,title,audio_id,seconds,published_at)
  select p.place_id,c.terms_id,'audio','en','History','Demo: a sound at a place',(select fragment_id from audio_versions where file='${FILE}'),60,now() from guide_tour_parts p join guide_content c on c.id=p.content_id where p.tour_id='${TOUR}' order by p.n limit 1 returning id,place_id)
  insert into guide_tour_parts(tour_id,n,place_id,content_id,needed) select '${TOUR}',(select max(n)+1 from guide_tour_parts where tour_id='${TOUR}'),place_id,id,false from c`);
const kinds = x => JSON.stringify(x).match(/"kind":\s*"audio"|\.mp3/g)?.length || 0, all = async who => [await one(who, "guide_area('Prague')"), await one(who, 'guide_profile($1)', GUIDE), await one(who, 'guide_tour($1)', TOUR), await one(who, 'guide_here($1)', HERE)], seconds = async () => (await one(OTHER, "guide_tours_near('Prague')")).find(t => t.id === TOUR).contentSeconds;
await set({ guide_discovery: { who: 'everyone' }, audio: { who: 'everyone' } }); const loud = kinds(await all(OTHER)), long = await seconds(); await set({ guide_discovery: { who: 'everyone' } }); const quiet = kinds(await all(OTHER)), short = await seconds();
ok('no sound is named anywhere when sound is off', loud > 0 && quiet === 0, [loud, quiet]); ok('and the time of a tour is without it', long > short && short >= 0, [long, short]); ok('a file of it cannot be had by its name', await one(OTHER, 'audio_may_hear($1)', FILE) === false);

// ---- 4. who can turn them ----
for (const who of [TESTER, null]) {
  const done = []; for (const s of ["update planner_settings set data='{}'", "insert into planner_settings(data) values('{}')", 'delete from planner_settings', 'select * from planner_settings', 'select * from app_testers', `insert into app_testers values('${OTHER}')`, `select feature_on('${TESTER}','audio')`, `select begin_ai_run_inside('${TESTER}',null,null,gen_random_uuid(),'x','route')`, "select open_guest_pass_inside('x','x')", `select guide_profile_inside('${GUIDE}')`, "select audio_here_inside('[]')", "select guide_tours_for_inside(null,'Prague',null,null)", `select guide_piece_inside(null,'${CONTENT}')`]) if (typeof await as(who, s) !== 'string') done.push(s);
  ok((who ? 'a tester' : 'a guest') + ' cannot turn a switch, see the list, or go round the door', !done.length, done);
}
ok('the answer names no other person and no setting', JSON.stringify(Object.keys(await one(TESTER, 'app_flags()')).sort()) === JSON.stringify([...NAMES].sort()) && !/tester|everyone|usd|person_day/.test(JSON.stringify(await one(TESTER, 'app_flags()'))));
await set({ creator_earnings: { who: 'everyone' } }); await root(file('trial/cleanup.sql')); ok('the switch of the earnings does nothing where the demonstration is not installed, as in the live project', await flags(OTHER) === '', await flags(OTHER));

// ---- 5. the function that asks AI ----
await set({}); const env = { SUPABASE_URL: 'http://db', SUPABASE_ANON_KEY: 'anon', SUPABASE_SERVICE_ROLE_KEY: 'service-key', AI_PROVIDER: 'live', GROQ_API_KEY: 'k', OPENROUTER_API_KEY: 'k' }; let handler, outside = [];
globalThis.Deno = { serve: f => { handler = f }, env: { get: k => env[k] } }; const J = (b, s = 200) => new Response(JSON.stringify(b), { status: s });
globalThis.fetch = async (u, o = {}) => { u = String(u); if (u.endsWith('/auth/v1/user')) return o.headers.Authorization === 'Bearer me' ? J({ id: OTHER }) : J({}, 401); if (!u.startsWith('http://db')) { outside.push(u); return J({}, 500) } const b = JSON.parse(o.body), k = Object.keys(b); return J((await root(`select public.${u.split('/').pop()}(${k.map((x, i) => `${x}=>$${i + 1}`).join()}) v`, k.map(x => b[x] && typeof b[x] === 'object' ? JSON.stringify(b[x]) : b[x])))[0].v) };
for (const name of ['ai-task', 'plan-trip']) {
  await import(`../supabase/functions/${name}/index.ts`); const send = async (body, h) => { const r = await handler(new Request('http://f', { method: 'POST', headers: { 'Content-Type': 'application/json', 'cf-connecting-ip': '203.0.113.7', ...h }, body: JSON.stringify(body) })); return r.status + ' ' + (await r.json()).code };
  ok(name + ': switched off, a guest gets no pass', await send({ task: 'pass' }, {}) === '503 off', await send({ task: 'pass' }, {}));
  if (name === 'ai-task') { const today = new Date().toISOString().slice(0, 10); for (const [task, more] of Object.entries({ route: { where: 'Prague', date: today, days: 1, start: '10:00', end: '18:00', likes: '', group: { adults: 2, children: [] }, interests: [], pace: 'easy', food: '', access: '', budget: null }, hours: { city: 'Prague', date: today, places: [{ name: 'Castle', address: 'x', at: '10:00', guide: false }] } })) { const r = await send({ v: 1, ask: crypto.randomUUID(), task, language: 'en', today, ...more }, { Authorization: 'Bearer me' }); ok('ai-task ' + task + ': switched off with real keys in place, nobody is asked and nothing is counted', r === '503 off' && !outside.length && !(await root('select 1 from ai_runs')).length, [r, outside]) } }
}

// ---- 6. back and forth ----
await root(file('migrations/20270107100000_feature_flags.sql')); await root(file('rollback/20270107_feature_flags.sql')); await root(file('rollback/20270107_feature_flags.sql')); const names = async () => (await root("select proname p from pg_proc where pronamespace='public'::regnamespace and (proname like '%\\_inside' or proname='feature_on')")).map(x => x.p);
ok('the way back: no door is left, twice', !(await names()).length, await names()); ok('the switch of the old way works as before', await one(TESTER, 'app_flags()').then(f => Object.keys(f).join() === 'legacy_manual_ai')); ok('and what guides made is open again to the app', full(await one(OTHER, "guide_area('Prague')")) === 1 && Array.isArray(await one(OTHER, 'audio_here($1)', HERE)));
await root(file('migrations/20270107100000_feature_flags.sql')); await root(file('migrations/20270105100000_guide_content.sql')); await root(file('migrations/20270106100000_guide_profiles.sql')); await root(file('migrations/20270107100000_feature_flags.sql')); await set({}); ok('forth again, also after an older file was run once more: closed', (await names()).length === 13 && await one(OTHER, "guide_area('Prague')") === null, await names());
process.exit();
