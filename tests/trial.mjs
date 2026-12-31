// Saving a walk that was planned without an account, exactly once, and taking the demonstration away again without touching anybody else's things.
import './no-live-ai.cjs';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : ' ' + JSON.stringify(x).slice(0, 1500))); if (!c) process.exitCode = 1 };
const D = await createRequire(import.meta.url)('./db.js')(), S = '../supabase/', file = f => readFileSync(new URL(S + f, import.meta.url), 'utf8');
const REAL = '11111111-1111-4111-8111-111111111111', GUEST = '22222222-2222-4222-8222-222222222222', OTHER = '33333333-3333-4333-8333-333333333333', MIXED = '44444444-4444-4444-8444-444444444444';
await D.db.exec(`reset role;create or replace function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('t.u',true),'')::uuid$$;
 insert into auth.users values('${GUEST}','anna@trial.anywalks.test'),('${OTHER}','other@e.com'),('${MIXED}','ben@trial.anywalks.test')`);
await D.db.exec(file('trial/schema.sql')); await D.db.exec(file('trial/seed.sql'));
const root = async (s, p) => { await D.db.exec('reset role'); return p ? (await D.db.query(s, p)).rows : (await D.db.exec(s)).at(-1).rows };
const as = async (who, s, p) => { await D.db.exec(`reset role;select set_config('t.u','${who || ''}',false);set role ${who ? 'authenticated' : 'anon'}`); try { return (await D.db.query(s, p)).rows } catch (e) { return 'ERR ' + e.message } finally { await D.db.exec('reset role') } };
const KEY = '55555555-5555-4555-8555-555555555555', stop = (name, more = {}) => ({ id: '99999999-9999-4999-8999-999999999999', position: 7, name, address: name + ', Prague', latitude: 50, longitude: 14, visit_minutes: 45, place_kind: 'museum', visited: false, ...more });
const STOPS = [stop('Castle', { arrival_time: '10:00', opening_hours: '09:00–17:00 (demo)', time_fixed: true }), stop('Bridge', { place_kind: null, visited: true }), stop('Clock')], DAYS = [{ day_number: 1, title: 'Hills', start_time: '10:00', positions: [0, 1] }, { day_number: 2, title: 'Old town', start_time: '09:30', positions: [2] }], PLAN = { group: { adults: 2, children: 1 }, budget: { amount: 100, currency: 'EUR' } };
const save = (who, key = KEY, o = {}) => as(who, 'select save_walk_once($1,$2,$3,$4,$5,$6,$7,$8) v', [key, 'Prague in two days', 'Prague', '2027-05-04', '10:00', JSON.stringify(o.stops || STOPS), JSON.stringify(o.days || DAYS), JSON.stringify(PLAN)]);

let r = await save(null); ok('without signing in nothing is saved', /permission denied/.test(r), r);
r = await save(GUEST); const id = r[0]?.v.route; ok('somebody new saves: a family and the walk are made in one go', r[0]?.v.again === false && (await as(GUEST, 'select * from routes')).length === 1 && (await as(GUEST, 'select role from family_members'))[0]?.role === 'owner', r);
let s = await as(GUEST, 'select * from route_stops order by position'); ok('stops as they were, in order, with new numbers', s.map(x => x.name + x.position).join() === 'Castle0,Bridge1,Clock2' && s[0].time_fixed && s[0].place_kind === 'museum' && s[1].place_kind === null && s[1].visited && s[0].opening_hours.includes('demo') && s.every(x => x.id !== STOPS[0].id), s);
let d = await as(GUEST, 'select d.day_number,d.title,s.name from route_days d join route_day_stops x on x.day_id=d.id join route_stops s on s.id=x.stop_id order by 1,x.position'); ok('and in their days', d.map(x => x.day_number + x.title + x.name).join() === '1HillsCastle,1HillsBridge,2Old townClock', d);
ok('with what the walk was planned for', (await as(GUEST, 'select data from route_plans'))[0]?.data.group.adults === 2);
r = await save(GUEST); ok('sent twice: the same walk, not another one', r[0].v.again === true && r[0].v.route === id && (await as(GUEST, 'select * from routes')).length === 1, r);
r = await save(GUEST, '66666666-6666-4666-8666-666666666666'); ok('another plan is another walk, the first one stays', r[0].v.route !== id && (await as(GUEST, 'select * from routes')).length === 2 && (await as(GUEST, 'select * from family_members')).length === 1, r);
r = await save(OTHER); ok('the number of somebody else gives nothing of theirs', r[0].v.route !== id && r[0].v.again === false, r);
for (const [w, o] of [['no stops', { stops: [] }], ['too many', { stops: Array(101).fill(stop('x')) }], ['a stop without a name', { stops: [stop(' ')] }]]) { const n = (await root('select count(*)::int n from routes'))[0].n; r = await save(OTHER, '77777777-7777-4777-8777-777777777777', o); ok('refused as a whole: ' + w, typeof r === 'string' && (await root('select count(*)::int n from routes'))[0].n === n, r) }
ok('nobody reads or changes the plan of another family', (await as(OTHER, 'select * from route_plans where route_id=$1', [id])).length === 0 && !(await as(OTHER, "update route_plans set data='{}' where route_id=$1 returning 1", [id])).length && /policy|denied/.test(await as(OTHER, "insert into route_plans(route_id,data) values($1,'{}') on conflict do nothing", [r = (await as(GUEST, 'select id from routes where id<>$1', [id]))[0].id])));
ok('a plan has a limit', /check/.test(await as(GUEST, 'update route_plans set data=$1 where route_id=$2', [JSON.stringify({ a: 'x'.repeat(9000) }), id])));
// The link shows the walk and nothing of what it was planned for.
const token = (await as(GUEST, "select share_route($1,(select array_agg(id) from route_stops where route_id=$1),'x') v", [id]))[0].v, shown = JSON.stringify(await as(null, 'select open_shared_walk($1) v', [token])); ok('a shared walk says nothing about the group or the money', shown.includes('Castle') && !/adults|budget|"amount"/.test(shown), shown);
await as(GUEST, 'delete from route_shares'); ok('a link that was taken back opens nothing', !JSON.stringify(await as(null, 'select open_shared_walk($1) v', [token])).includes('Castle'));

// ---- the demonstration goes, everything else stays ----
await as(REAL, 'select create_family_route($1,$2)', [D.fam, 'My own walk']); await save(REAL);
await root(`insert into family_members values('${D.fam}','${MIXED}','member')`); await save(MIXED); // a trial account that was let into a real family
await root(`insert into places(osm,name,lat,lon,type) values('R1','Prague Castle',50.09,14.4,'tourism=attraction') on conflict do nothing;
 with c as (insert into creators(name) values('Demo voice') returning id), t as (insert into creator_terms(creator_id,terms,terms_sha256,licence,accepted_at) select id,'Demo terms',repeat('a',64),'x',now() from c returning id),
  f as (insert into audio_fragments(id,osm,lang,audience,topic,title) values('88888888-8888-4888-8888-888888888888','R1','en','general','History','Demo') returning id)
 insert into audio_versions(fragment_id,number,terms_id,seconds,file,sha256,published_at) select f.id,1,t.id,20,'88888888-8888-4888-8888-888888888888/1.mp3',repeat('b',64),now() from f,t;
 insert into creators(name) values('A real person');insert into creator_terms(creator_id,terms,terms_sha256,licence,accepted_at) select id,'Creator terms 1',repeat('c',64),'x',now() from creators where name='A real person';
 insert into audio_fragments(osm,lang,audience,topic,title) values('R1','en','general','History','Real');
 insert into audio_versions(fragment_id,number,terms_id,seconds,file,sha256,published_at) select f.id,1,t.id,20,f.id||'/1.mp3',repeat('d',64),now() from audio_fragments f,creator_terms t where f.title='Real' and t.terms='Creator terms 1'`);
await root(`select open_guest_pass('${'a'.repeat(64)}','${'b'.repeat(64)}');insert into ai_runs(user_id,ask,mark,provider,model) values('${REAL}','${KEY}','${'c'.repeat(64)}','x','x')`);
await root(file('trial/audio.sql')); await root(file('trial/audio.sql')); const HERE = [JSON.stringify([{ name: 'Charles Bridge', lat: 50.0865, lon: 14.4114 }])], heard = (await as(OTHER, 'select audio_here($1) v', HERE))[0]?.v;
ok('the demo sound is found at its place, called a demo, by a computer voice', heard?.length === 1 && /^Demo: /.test(heard[0].title) && heard[0].by === 'Demo voice', heard); r = await as(null, 'select audio_here($1) v', HERE); ok('and only by somebody who is signed in', /permission denied/.test(r), r);
const sums = [...file('trial/audio.sql').matchAll(/0(\d)\/1\.mp3', '([0-9a-f]{64})'/g)]; ok('every file is there and is the one of the list', sums.length === 7 && sums.every(([, n, sum]) => createHash('sha256').update(readFileSync(new URL(`${S}trial/audio/${n}.mp3`, import.meta.url))).digest('hex') === sum && file('trial/functions/trial-audio/files.ts').includes(sum)), sums.length);
await root(file('trial/tours.sql')); await root(file('trial/tours.sql')); const tours = (await as(null, "select guide_tours_near('Prague') v"))[0].v; ok('the demo tours: an open one and a closed premium one for everybody, not the exclusive one', tours.map(t => t.title + ' ' + t.locked).join('; ') === 'Demo: The way of the kings false; Demo: The river in the evening true', tours);
await root(file('trial/guides.sql')); await root(file('trial/guides.sql')); ok('the demo guides can be put in twice', (await root("select count(*)::int n from creators where name like 'Demo %' and published_at is not null"))[0].n === 3);
const count = async t => (await root(`select count(*)::int n from ${t}`))[0].n, real = async () => JSON.stringify(await root(`select r.title,(select count(*) from route_stops s where s.route_id=r.id) n from routes r where r.owner_id in ('${REAL}','${OTHER}') order by 1,2`));
const before = await real(), families = await count('families'); await root(file('trial/cleanup.sql'));
ok('the demo places are gone, saved walks of others keep their stops', await count('demo_cities') === 0 && await count('demo_places') === 0 && await real() === before, [before, await real()]);
ok('trial accounts are gone with everything of them', (await root("select id from auth.users where email like '%@trial.anywalks.test'")).length === 0 && await count('families') === families - 1 && (await root(`select 1 from routes where owner_id in ('${GUEST}','${MIXED}')`)).length === 0);
ok('a real family that had one of them stays', (await root(`select user_id from family_members where family_id='${D.fam}'`)).map(x => x.user_id).join() === REAL);
ok('the demo tours and stories are gone', (await count('guide_tours')) + (await count('guide_content')) + (await count('guide_places')) + (await count('guide_tour_parts')) + (await count('guide_recommendations')) === 0); ok('the demo sound is gone, the real one stays', !(await root("select 1 from places where osm like 'N9000000000____'")).length && (await root('select title from audio_fragments')).map(x => x.title).join() === 'Real' && await count('audio_versions') === 1 && (await root('select name from creators')).map(x => x.name).join() === 'A real person');
ok('what is published still cannot be deleted afterwards', await D.db.exec('delete from audio_versions').then(() => false, () => true));
ok('passes are gone, what people with an account have used stays', await count('guest_passes') === 0 && await count('ai_runs') === 1);
await root(file('trial/cleanup.sql')); ok('it can be run again', await real() === before); await root(file('trial/seed.sql')); ok('and the demo can come back', await count('demo_places') === 80);
// ---- the way back of the migration ----
await root(file('rollback/20270104_ai_tasks.sql')); await root(file('rollback/20270103_guest_planner.sql')); await root(file('migrations/20261231130000_ai_runs.sql')); ok('the way back leaves the walks and the functions of before', await real() === before && (await root("select 1 from pg_proc where proname in ('save_walk_once','open_guest_pass','planner_number')")).length === 0 && (await root("select pronargs n from pg_proc where proname='begin_ai_run'")).map(x => x.n).join() === '5');
await root(file('migrations/20270103100000_guest_planner.sql')); await root(file('migrations/20270103100000_guest_planner.sql')); ok('and it goes forth again, twice', (await root("select pronargs n from pg_proc where proname='begin_ai_run'")).map(x => x.n).join() === '6');
// ---- the way a test project is set up ----
const install = file('trial/install.sql'), listed = [...install.matchAll(/'(migrations\/[^']+)'/g)].map(x => x[1].slice(11)), left = readdirSync(new URL(S + 'migrations', import.meta.url)).sort().filter(f => !listed.includes(f));
ok('a test project gets every migration but the invitations and the clock of the live project', left.join() === '20261230143945_push_scheduler_secret.sql,20270101100000_trip_place_and_captain.sql,20270101110000_trip_invites.sql' && listed.join() === [...listed].sort().join(), left);
ok('and it stops where there is something already', /not empty/.test(install) && install.indexOf('not empty') < install.indexOf('foreach'));
process.exit();
