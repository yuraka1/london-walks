// Counting on the server (docs/COUNTING.md): what is taken, what never is, who may read it. The page: count-page.mjs. The database is built from supabase/.
import './no-live-ai.cjs';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : ' ' + JSON.stringify(x)?.slice(0, 1200))); if (!c) process.exitCode = 1 };
const D = await createRequire(import.meta.url)('./db.js')(), file = f => readFileSync(new URL('../supabase/' + f, import.meta.url), 'utf8');
const root = async (s, v) => { await D.db.exec('reset role'); return v ? (await D.db.query(s, v)).rows : (await D.db.exec(s)).at(-1)?.rows };
const OWNER = '77777777-7777-4777-8777-777777777777', OTHER = '66666666-6666-4666-8666-666666666666', id = n => 'c0000000-0000-4000-8000-' + String(n).padStart(12, '0');
await root(`grant usage on schema auth to anon; alter table auth.users add column if not exists created_at timestamptz default now(); create or replace function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('t.u',true),'')::uuid$$; insert into auth.users(id,email) values('${OWNER}','a@e.com'),('${OTHER}','o@e.com'); insert into app_admins(user_id) values('${OWNER}')`);
const as = async (who, s, v) => { await D.db.exec(`reset role; select set_config('t.u','${who || ''}',false); set role ${who ? 'authenticated' : 'anon'}`); try { return (await D.db.query(s, v)).rows } catch (e) { return 'ERR ' + e.message } finally { await D.db.exec('reset role') } };
const note = (items, visitor = null, who = null) => as(who, 'select count_note($1::jsonb,$2) v', [JSON.stringify(items), visitor]), report = async (days = 30, who = OWNER) => { const r = await as(who, 'select count_report($1) v', [days]); return typeof r === 'string' ? r : r[0].v };
const total = async (kind, name) => (await root('select coalesce(sum(n),0)::int n from count_days where kind=$1 and name=$2', [kind, name]))[0].n, rows = async () => (await root('select count(*)::int n from count_events'))[0].n, step = (n, x = {}) => ({ k: 'step', n, ...x });
const today = (await root("select (now() at time zone 'utc')::date::text d"))[0].d, before = n => new Date(Date.parse(today) - n * 86400000).toISOString().slice(0, 10);

// ---- 1. the switch ----
await note([step('site')], id(1)); ok('a new database counts nothing', await total('step', 'site') === 0 && await rows() === 0);
await root(`update planner_settings set data=data||'{"counting":{"who":"testers"}}'`); await note([step('site')]); ok('counting only for testers does not exist: it stays off', await total('step', 'site') === 0);
await root(`update planner_settings set data=data||'{"counting":{"who":"everyone"}}'`);

// ---- 2. without an answer to the question: a total and nothing else ----
await note([step('site'), { k: 'page', n: 'site/' }, { k: 'source', n: 'example.com' }, { k: 'town', n: 'Prague' }]);
ok('without a number one is added to the totals', await total('step', 'site') === 1 && await total('page', 'site/') === 1 && await total('source', 'example.com') === 1); ok('and nothing is kept about a single visit', await rows() === 0);
ok('a town is not taken without a yes', await total('town', 'Prague') === 0);

// ---- 3. with a number ----
await note([step('site', { again: true }), step('app'), { k: 'page', n: 'app/home', f: 'site/' }, { k: 'town', n: 'Český Krumlov' }], id(1));
ok('what was in the totals before the yes is not counted twice', await total('step', 'site') === 1 && await total('step', 'app') === 1); ok('the way is there, the site too', await rows() === 4, await root('select * from count_events'));
await note([step('app'), step('app')], id(1)); ok('one person is one person a day, however often the app is opened', (await root("select count(*)::int n from count_events where kind='step' and name='app'"))[0].n === 1 && (await root("select people n from count_days where kind='step' and name='app'"))[0].n === 1);
const cols = (await root("select string_agg(column_name,',' order by column_name) c from information_schema.columns where table_name='count_events'"))[0].c; ok('nothing about a person has a place in the table', cols === 'at,day,from_name,id,kind,name,visitor', cols);

// ---- 4. what is not taken ----
const n0 = [await rows(), (await root('select coalesce(sum(n),0)::int n from count_days'))[0].n];
for (const [what, item] of [['an unknown step', step('bought')], ['an unknown kind', { k: 'email', n: 'x' }], ['text with spaces', { k: 'click', n: 'my own words' }], ['an address of mail', { k: 'page', n: 'a@b.com' }], ['a long name', { k: 'page', n: 'a'.repeat(90) }], ['tags', { k: 'town', n: '<b>x</b>' }], ['a long town', { k: 'town', n: 'A'.repeat(90) }], ['numbers as a town', { k: 'town', n: '50.0875, 14.4213' }], ['no name', { k: 'page' }], ['a number', 5], ['nothing', null], ['a day long ago', step('app', { d: before(20) })], ['a day to come', step('app', { d: before(-3) })], ['no day at all', step('app', { d: 'yesterday' })]]) { const r = await note([item], id(2)); ok('not taken: ' + what, typeof r !== 'string' && await rows() === n0[0] && (await root('select sum(n)::int n from count_days'))[0].n === n0[1], r) }
for (const odd of ['"x"', '{}', 'null', '7']) { const r = await as(null, 'select count_note($1::jsonb,null) v', [odd]); ok('no list but ' + odd + ': no error, nothing taken', typeof r !== 'string', r) }
await note([{ k: 'page', n: 'app/town', f: 'my words <b>' }]); ok('a bad “from” is left out', (await root("select from_name f from count_days where name='app/town'"))[0].f === '');
await note([step('start', { d: before(2) })], id(2)); ok('what waited for a connection gets its own day', (await root("select day::text d from count_days where name='start'"))[0].d === before(2));
await note(Array.from({ length: 200 }, (_, i) => ({ k: 'click', n: 'button-' + String.fromCharCode(97 + i % 26) }))); ok('a list that is too long is cut', (await root("select sum(n)::int n from count_days where kind='click'"))[0].n === 50);

// ---- 5. somebody who wants to fill it up ----
await root(`insert into count_events(visitor,day,kind,name) select '${id(3)}','${today}','click','x' from generate_series(1,600)`); const many = await rows(); await note([{ k: 'click', n: 'y' }], id(3)); ok('one phone has an end to a day', await rows() === many);
await root(`insert into count_days(day,kind,name) select '${today}','click','made-up-'||i from generate_series(1,2000) i`); const names = (await root('select count(*)::int n from count_days'))[0].n; await note([{ k: 'click', n: 'one-more' }, { k: 'page', n: 'site/' }]); ok('and so have made-up names, while the known ones go on', (await root('select count(*)::int n from count_days'))[0].n === names && await total('page', 'site/') === 2);
await root(`delete from count_days where name like 'made-up-%'; delete from count_events where visitor='${id(3)}'`);

// ---- 6. who may read ----
for (const [who, p] of [['a guest', null], ['an account', OTHER]]) { const r = await report(30, p); ok(who + ' cannot read the numbers', typeof r === 'string' && /^ERR/.test(r), r); for (const t of ['count_days', 'count_events']) ok(who + ' cannot touch ' + t, /permission denied/.test(await as(p, 'select * from ' + t)) && /permission denied/.test(await as(p, 'delete from ' + t))) }

// ---- 7. the report ----
await root('delete from count_days; delete from count_events');
const go = async (v, ...steps) => { for (const s of steps) await note([step(s)], v) };
await go(id(11), 'site', 'app', 'plan', 'start', 'done'); await go(id(12), 'site', 'app', 'plan', 'start', 'stopped'); await go(id(13), 'site', 'app', 'plan', 'account'); await go(id(14), 'site', 'app'); await go(id(15), 'site'); await go(id(16), 'app', 'start'); await go(null, 'site', 'site', 'app');
await note([{ k: 'page', n: 'site/' }, { k: 'page', n: 'site/the-app/', f: 'site/' }, { k: 'click', n: 'main:open-app', f: 'site/' }, { k: 'source', n: 'example.com' }, { k: 'town', n: 'Prague' }], id(11)); await note([{ k: 'page', n: 'site/' }, { k: 'source', n: 'direct' }], id(15));
let r = await report(); ok('people by step', JSON.stringify([r.path.site, r.path.siteApp, r.path.app, r.path.plan, r.path.start, r.path.done, r.path.stopped, r.path.account]) === '[5,4,5,4,3,1,1,1]', r.path); // who starts a walk has one, however it came
ok('and all openings beside them', r.steps.site === 7 && r.steps.app === 6, r.steps);
ok('new accounts come from the list of accounts', r.accounts === (await root('select count(*)::int n from auth.users'))[0].n, r.accounts);
const home = r.pages.find(p => p.name === 'site/'); ok('a page: how often, by how many, and where they went', home?.n === 2 && home.people === 2 && JSON.stringify(home.next) === '[{"n": 1, "name": "site/the-app/"}]'.replace(/: /g, ':').replace(/, /g, ','), r.pages);
ok('a button: on which page, how often', r.clicks.some(c => c.name === 'main:open-app' && c.page === 'site/' && c.n === 1), r.clicks);
ok('where from: how many came and how far they got', JSON.stringify(r.sources.map(s => [s.name, s.n, s.people, s.app, s.start]).sort()) === '[["direct",1,1,0,0],["example.com",1,1,1,1]]', r.sources); ok('towns', r.towns.length === 1 && r.towns[0].name === 'Prague' && r.towns[0].people === 1, r.towns);
ok('day by day', r.days.length === 1 && r.days[0].day === today && r.days[0].app === 6, r.days); ok('no number of a phone goes out', !JSON.stringify(r).includes('c0000000'));
ok('an odd number of days is made a sensible one', (await report(100000)).since === before(89) && (await report(-5)).since === today && (await report(null)).since === before(29));

// ---- 8. changing one's mind, and getting old ----
await as(null, 'select count_forget($1)', [id(11)]); ok('after a No the way of this phone is gone, the others stay', (await root('select count(*)::int n from count_events where visitor=$1', [id(11)]))[0].n === 0 && await rows() > 5);
await root(`insert into count_events(visitor,day,kind,name) values('${id(9)}','${before(91)}','step','app'),('${id(9)}','${before(80)}','step','app'); insert into count_days(day,kind,name,n) values('${before(91)}','step','app',4); delete from count_days where day='${today}'`); await note([step('app')]);
ok('ways older than 90 days go by themselves, totals stay', (await root(`select count(*)::int n from count_events where visitor='${id(9)}'`))[0].n === 1 && (await root(`select count(*)::int n from count_days where day='${before(91)}'`))[0].n === 1);

// ---- 9. experiments: who has seen which way, and what they did afterwards ----
await root('delete from count_days; delete from count_events'); const tried = (n, w) => ({ k: 'try', n: n + ':' + w });
await note([tried('lead', 'a')]); ok('an experiment has only people who said Yes', await rows() === 0 && await total('try', 'lead:a') === 0);
for (let i = 0; i < 10; i++) { await note([step('site')], id(40 + i)); await note([tried('lead', i % 2 ? 'b' : 'a')], id(40 + i)); await note([tried('lead', i % 2 ? 'b' : 'a')], id(40 + i)); if (i % 2 ? i < 9 : i < 2) await note([step('app')], id(40 + i)) }
await note([step('app')], id(60)); await note([tried('lead', 'a')], id(60)); // opened the app before it saw anything
await note([tried('lead', 'a'), tried('lead', 'b')], id(61)); // has seen both, so says nothing
r = await report(); const lead = r.tries?.find(t => t.name === 'lead'), way = w => lead?.ways.find(x => x.way === w); ok('people by way, each once, without those who saw both', way('a')?.people === 6 && way('b')?.people === 5, r.tries);
ok('what counts is what came after it was seen', way('a')?.app === 1 && way('b')?.app === 4 && way('b')?.plan === 0, r.tries);

// ---- 10. experiments: the owner starts and ends them ----
const begin = (place, text, goal = 'app', need = 300, who = OWNER) => as(who, 'select count_try_start($1,$2,$3,$4) v', [place, text, goal, need]), running = async who => (await as(who, 'select count_tries() v'))[0]?.v, end = (n, who = OWNER) => as(who, 'select count_try_end($1) v', [n]), list = async (who = OWNER) => { const x = await as(who, 'select count_try_list() v'); return typeof x === 'string' ? x : x[0].v };
ok('nothing runs by itself', JSON.stringify(await running(null)) === '[]' && JSON.stringify(await list()) === '[]');
for (const [n, who] of [['a guest', null], ['an ordinary account', OTHER]]) { const all = [await begin('home-lead', 'x', 'app', 300, who), await end(1, who), await list(who)]; ok(n + ' starts, ends and reads none', all.every(x => /^ERR (Only for the owner|permission denied)/.test(x)) && (await root('select count(*)::int n from count_tries'))[0].n === 0, all) }
for (const [n, a] of [['a place that is no name', ['Home Lead', 'x']], ['an empty text', ['home-lead', '  ']], ['a text without end', ['home-lead', 'x'.repeat(201)]], ['an unknown goal', ['home-lead', 'x', 'money']], ['too few people', ['home-lead', 'x', 'app', 20]]]) ok('not taken: ' + n, /^ERR /.test(await begin(...a)));
const first = (await begin('home-lead', ' See more, plan less. '))[0].v; ok('started: everybody can ask what runs, and gets no more than that', JSON.stringify(await running(null)) === JSON.stringify([{ id: first, text: 'See more, plan less.', place: 'home-lead' }]), await running(null)); ok('one at a time at one place', /^ERR .*already/.test(await begin('home-lead', 'y')));
const second = (await begin('app-order', null, 'plan'))[0].v; ok('one built in the code has no text', (await running(null)).find(t => t.id === second).text === null);
const at = `home-lead-${first}`; await root('delete from count_days; delete from count_events'); for (let i = 0; i < 6; i++) { await note([tried(at, i % 2 ? 'b' : 'a')], id(70 + i)); if (i % 2) await note([step('app')], id(70 + i)) } await note([tried(`home-lead-${first}9`, 'b')], id(80));
let t = (await list()).find(x => x.id === first); ok('its own numbers, and not those of another one', JSON.stringify(t.ways.map(w => [w.way, w.people, w.app])) === '[["a",3,0],["b",3,3]]' && t.ended === null && t.goal === 'app' && t.need === 300, t);
await end(first); t = (await list()).find(x => x.id === first); ok('ended: nobody sees it any more, its numbers stay', !(await running(null)).some(x => x.id === first) && t.ended && t.ways[1].app === 3, t); await root('delete from count_events'); t = (await list()).find(x => x.id === first); ok('also when the single visits are deleted', t.ways[1].app === 3, t); const was = t.ended; await end(first); ok('ending twice changes nothing', (await list()).find(x => x.id === first).ended === was); ok('ending what is not there says so', /^ERR /.test(await end(999)));
const third = (await begin('home-lead', 'Another one'))[0].v; ok('then a new one can start there, with its own number', third !== first);
await root(`update count_tries set started_at=now()-interval '81 days' where id=${third}`); await note([tried(`home-lead-${third}`, 'b')], id(81)); ok('one that was forgotten ends by itself before its visits are deleted', !(await running(null)).some(x => x.id === third) && (await list()).find(x => x.id === third).ended && (await list()).find(x => x.id === third).ways[0].people === 1, await list());
await root(`update planner_settings set data=data||'{"counting":{"who":"nobody"}}'`); ok('no counting, no experiments', JSON.stringify(await running(null)) === '[]'); await root(`update planner_settings set data=data||'{"counting":{"who":"everyone"}}'`);
ok('the table is closed', /^ERR permission denied/.test(await as(OTHER, 'select * from count_tries')) && /^ERR permission denied/.test(await as(OTHER, 'select count_try_ways(1)')));

// ---- 11. forth and back ----
await root(file('migrations/20270110100000_experiments.sql')); ok('the experiments: again, and none is lost', (await list()).length === 3); await root(file('rollback/20270110_experiments.sql')); await root(file('rollback/20270110_experiments.sql'));
await root(file('migrations/20270109100000_counting.sql')); ok('the migration can be run again and loses nothing', await rows() > 0);
await root(file('rollback/20270109_counting.sql')); await root(file('rollback/20270109_counting.sql')); ok('the way back leaves nothing', (await root("select count(*)::int n from pg_class where relname like 'count\\_%'"))[0].n === 0 && (await root("select count(*)::int n from pg_proc where proname ~ '^count_(note|forget|report|tr)'"))[0].n === 0);
