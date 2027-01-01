// A child's own phone without an account: what its link shows, what it does not, what it may do, and who rules over it. docs/CHILD_LINKS.md
// The database is built from supabase/, with the demo stories of the trial. Everybody here is made up. No model, no network.
import './no-live-ai.cjs';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : ' ' + JSON.stringify(x)?.slice(0, 1500))); if (!c) process.exitCode = 1 };
const connect = createRequire(import.meta.url)('./db.js'), D = await connect(), file = f => readFileSync(new URL('../supabase/' + f, import.meta.url), 'utf8');
const MUM = '11111111-1111-4111-8111-111111111111', KID = '33333333-3333-4333-8333-333333333333', AUNT = '44444444-4444-4444-8444-444444444444', OTHER = '66666666-6666-4666-8666-666666666666';
await D.db.exec(`reset role; grant usage on schema auth to anon; create or replace function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('t.u',true),'')::uuid$$;
 insert into auth.users values('${KID}','kid@e.com'),('${AUNT}','aunt@e.com'),('${OTHER}','other@e.com'); insert into family_members values('${D.fam}','${KID}','member'),('${D.fam}','${AUNT}','admin')`);
await D.db.exec(file('trial/schema.sql')); await D.db.exec(file('trial/seed.sql')); await D.db.exec(file('trial/audio.sql')); await D.db.exec(file('trial/tours.sql'));
const root = async (s, p) => { await D.db.exec("reset role; select set_config('t.u','',false)"); return (await D.db.query(s, p)).rows };
const as = async (who, s, p, headers = '') => { await D.db.exec(`reset role; select set_config('t.u','${who || ''}',false),set_config('request.headers','${headers}',false); set role ${who ? 'authenticated' : 'anon'}`); try { return (await D.db.query(s, p)).rows } catch (e) { return 'ERR ' + e.message } finally { await D.db.exec('reset role') } };
const one = async (who, f, ...a) => { const r = await as(who, `select ${f} v`, a); return typeof r === 'string' ? r : r[0].v }, no = r => typeof r === 'string' && r.startsWith('ERR ');
const day = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), open = (t, r = null) => one(null, 'open_child_link($1,$2)', t, r);

// ---- the switch ----
ok('off at first: nobody can make a link', /switched off/.test(await one(MUM, "add_child($1,'Mia','8to12')", D.fam)) && (await one(MUM, 'app_flags()')).child_links.on === false);
await connect.turnOn(D); await connect.say(D, { audio: '', guide_discovery: '' }); ok('the page is told that it is on', (await one(MUM, 'app_flags()')).child_links.on === true);

// ---- who may make one ----
ok('not a guest, not a child with an account, not somebody of another family', no(await one(null, "add_child($1,'Mia','8to12')", D.fam)) && no(await one(KID, "add_child($1,'Mia','8to12')", D.fam)) && no(await one(OTHER, "add_child($1,'Mia','8to12')", D.fam)));
ok('a name and an age are needed, and nothing else is taken', no(await one(MUM, "add_child($1,'  ','8to12')", D.fam)) && no(await one(MUM, "add_child($1,$2,'8to12')", D.fam, 'x'.repeat(41))) && no(await one(MUM, "add_child($1,'Mia','9')", D.fam)) && no(await one(MUM, "add_child($1,'Mia',null)", D.fam)));
const mia = await one(MUM, "add_child($1,$2,'8to12')", D.fam, '  Mia   B '), leo = await one(AUNT, "add_child($1,'Leo','under8')", D.fam), zoe = await one(MUM, "add_child($1,'Zoe','13to17')", D.fam);
ok('an owner and an admin can', /^[0-9a-f]{32}$/.test(mia.token) && /^[0-9a-f]{32}$/.test(leo.token) && mia.token !== leo.token, [mia, leo]);
const columns = (await root("select column_name c from information_schema.columns where table_schema='public' and table_name='child_links' order by 1")).map(r => r.c).join();
ok('kept is only a name, an age group and the print of the link', columns === 'age_group,created_at,ends_at,family_id,id,made_by,name,token_hash' && !JSON.stringify(await root('select * from child_links')).includes(mia.token), columns);
ok('the family sees who there is, nobody the print of a link', (await as(MUM, 'select id,name,age_group from child_links order by name')).map(r => r.name).join() === 'Leo,Mia B,Zoe' && (await as(KID, 'select name from child_links')).length === 3 && (await as(OTHER, 'select name from child_links')).length === 0 && no(await as(null, 'select name from child_links')) && no(await as(MUM, 'select token_hash from child_links')));
ok('the table takes nothing directly', no(await as(MUM, "insert into child_links(family_id,name,age_group,token_hash) values($1,'X','8to12',repeat('a',64))", [D.fam])) && no(await as(MUM, "update child_links set age_group='13to17'")) && no(await as(MUM, 'delete from child_links')));

// ---- what the link shows ----
ok('no walk yet: it opens and says so', (r => r.name === 'Mia B' && r.age === '8to12' && r.walks.length === 0 && r.walk === null && r.ideas.length === 0)(await open(mia.token)), await open(mia.token));
const walk = async (title, date, stops, fam = D.fam, who = MUM) => { const r = await one(who, 'create_family_route($1,$2,null,$3)', fam, title, date); await one(who, 'replace_family_route_stops($1,$2::jsonb)', r, JSON.stringify(stops.map((s, i) => ({ position: i, address: 'Zebra Street 7', visit_minutes: 30, notes: 'Booking ZEBRA-99', ...s })))); return r };
const castle = { name: 'Prague Castle', latitude: 50.0909, longitude: 14.4005, arrival_time: '10:30', time_fixed: true }, bridge = { name: 'Charles Bridge', latitude: 50.0865, longitude: 14.4114 };
const prague = await walk('Prague with Mia', day(0), [{ name: 'Hotel: Zebra Inn', latitude: 50.01234, longitude: 14.01234 }, castle, bridge, { name: 'Our Lady before Týn', latitude: 50.0877, longitude: 14.4228 }, { name: 'Zebra car park', latitude: 50.05678, longitude: 14.05678 }]);
const later = await walk('The week after', day(7), [bridge]), some = await walk('Some day', null, [castle]), old = await walk('Long ago', day(-5), [castle]), bin = await walk('Thrown away', day(1), [castle]); await root('update routes set deleted_at=now() where id=$1', [bin]);
const far = (await root("insert into families(id,name,created_by) values(gen_random_uuid(),'Others',$1) returning id", [OTHER]))[0].id; await root("insert into family_members values($1,$2,'owner') on conflict do nothing", [far, OTHER]); const theirs = await walk('Theirs', day(0), [castle], far, OTHER);
let r = await open(mia.token), said = JSON.stringify(r);
ok('the coming walks in their order: no old one, none that was thrown away, none of others', r.walks.map(w => w.title).join() === 'Prague with Mia,The week after,Some day', r.walks);
ok('today is open, with its places in order', r.walk.id === prague && r.walk.stops.map(s => s.name || s.base).join() === 'stay,Prague Castle,Charles Bridge,Our Lady before Týn,car', r.walk.stops);
ok('when to be there, and where', (s => s.time === '10:30' && s.fixed === true && s.lat === 50.0909 && s.minutes === 30)(r.walk.stops[1]), r.walk.stops[1]);
ok('no notes, no addresses, and not where the family stays or the car is', !/zebra|50\.0123|14\.0123|50\.0567|mum|t@e\.com/i.test(said), said);
ok('another walk of the family can be chosen', (await open(mia.token, later)).walk.id === later && (await open(mia.token, some)).walk.id === some);
ok('a walk that is not among them is not shown', [theirs, old, bin].every(x => x) && (await Promise.all([theirs, old, bin].map(x => open(mia.token, x).then(a => a.walk.id)))).every(x => x === prague));
await one(MUM, 'replace_route_day_plan($1,$2::jsonb)', later, '[]'); const two = await walk('Two days', day(-1), [castle, bridge]), ids = (await root('select id from route_stops where route_id=$1 order by position', [two])).map(x => x.id);
await one(MUM, 'replace_route_day_plan($1,$2::jsonb)', two, JSON.stringify([{ day_number: 1, travel_date: day(-1), stops: [{ stop_id: ids[0], position: 0 }] }, { day_number: 2, travel_date: day(0), stops: [{ stop_id: ids[1], position: 0 }] }])); r = await open(mia.token, two);
ok('a walk of several days comes with its days', r.walk.days.map(d => d.date).join() === [day(-1), day(0)].join() && r.walk.stops.map(s => s.day).join() === '1,2', r.walk); await root('delete from routes where id=$1', [two]);
ok('a wrong link gives nothing and says nothing', (await open('0'.repeat(32))) === null && (await open('x')) === null && (await open(null)) === null && (await open(mia.token.toUpperCase())) === null);

// ---- ideas ----
const idea = await one(null, 'add_child_idea($1,$2)', mia.token, '  a place   with lions '); ok('a child adds an idea', /^[0-9a-f-]{36}$/.test(idea) && (await open(mia.token)).ideas.map(i => i.title).join() === 'a place with lions', idea);
ok('sent twice is one idea', (await one(null, 'add_child_idea($1,$2)', mia.token, 'A PLACE with lions')) === idea);
ok('the family sees it, and whose it is', (await as(MUM, 'select title,proposed_by,child_id from family_ideas')).map(i => [i.title, i.proposed_by, i.child_id].join()).join() === ['a place with lions', '', mia.id].join());
ok('another child of the family does not', (await open(leo.token)).ideas.length === 0 && (await one(null, 'drop_child_idea($1,$2)', leo.token, idea)) === false);
ok('empty and endless ones are not taken, and nobody without a link', no(await one(null, 'add_child_idea($1,$2)', mia.token, ' ')) && no(await one(null, 'add_child_idea($1,$2)', mia.token, 'x'.repeat(121))) && no(await one(null, 'add_child_idea($1,$2)', '0'.repeat(32), 'hello')) && no(await as(null, 'insert into family_ideas(family_id,child_id,title) values($1,$2,$3)', [D.fam, mia.id, 'x'])));
ok('somebody with an account cannot write in the name of a child', no(await as(MUM, 'insert into family_ideas(family_id,child_id,title) values($1,$2,$3)', [D.fam, mia.id, 'x'])) && no(await as(MUM, 'insert into family_ideas(family_id,proposed_by,title,child_id) values($1,$2,$3,$4)', [D.fam, MUM, 'x', mia.id])));
for (let i = 0; i < 30; i++) await one(null, 'add_child_idea($1,$2)', leo.token, 'idea ' + i); ok('thirty wait at most', /a lot of ideas/.test(await one(null, 'add_child_idea($1,$2)', leo.token, 'one more')) && (await open(leo.token)).ideas.length === 30);
await as(MUM, 'update family_ideas set route_id=$1 where id=$2', [later, idea]); ok('an idea that came into a walk is called so and is not taken back', (await open(mia.token)).ideas[0].used === true && (await one(null, 'drop_child_idea($1,$2)', mia.token, idea)) === false);
const second = await one(null, 'add_child_idea($1,$2)', mia.token, 'ice cream'); ok('another one is', (await one(null, 'drop_child_idea($1,$2)', mia.token, second)) === true && (await open(mia.token)).ideas.length === 1);
ok('a grown-up can remove it', (await one(null, 'add_child_idea($1,$2)', mia.token, 'fireworks'), await as(MUM, "delete from family_ideas where title='fireworks' returning 1")).length === 1);

// ---- stories by age ----
const told = async t => ((await open(t, prague)).walk.stops.flatMap(s => s.stories || [])).map(s => s.title).sort(), all = (await root("select title,audience from guide_content where kind='story' and visibility='public' and published_at is not null and withdrawn_at is null")), titles = a => all.filter(x => a.includes(x.audience)).map(x => x.title);
ok('no stories while guides and sound are off', (await told(zoe.token)).length === 0); await connect.say(D, { audio: 'everyone', guide_discovery: 'everyone' });
const t8 = await told(leo.token), t12 = await told(mia.token), t17 = await told(zoe.token);
ok('not yet rated: under thirteen hears only what is made for children', t8.length > 0 && t8.join() === t12.join() && !t12.some(t => titles(['general', 'adults']).includes(t)), [t8, t12]);
ok('from thirteen on also what is for everybody, never what is for adults', t17.length > t12.length && t12.every(t => t17.includes(t)) && !t17.some(t => titles(['adults']).includes(t)), t17);
const may = (g, a, f) => root('select child_may_hear($1,$2,$3) v', [g, a, f]).then(x => x[0].v), table = []; for (const g of ['under8', '8to12', '13to17', 'x']) for (const a of ['children', 'general', 'adults']) table.push((await Promise.all([null, 0, 8, 13, 16, 18].map(f => may(g, a, f)))).map(Number).join(''));
ok('every age with every mark', table.join() === '110000,010000,000000,111000,011000,000000,111100,111100,000000,000000,000000,000000', table);
const general = (await root("select c.id,c.title from guide_content c join guide_places g on g.id=c.place_id where c.kind='story' and c.audience='general' and c.visibility='public' and g.name='Charles Bridge' limit 1"))[0];
const rate = (n, why = 'Test') => D.db.exec(`reset role; begin; insert into app_admins(user_id) values('${MUM}') on conflict do nothing; select guide_as('${MUM}','${why}'); update guide_content set from_age=${n} where id='${general.id}'; delete from app_admins where user_id='${MUM}'; commit`).then(() => '', e => D.db.exec('rollback').then(() => e.message));
ok('a story for everybody that is marked from 8 goes to Mia and not to Leo', (await rate(8)) === '' && (await told(mia.token)).includes(general.title) && !(await told(leo.token)).includes(general.title)); ok('marked from 16 it goes to nobody here', (await rate(16)) === '' && !(await told(zoe.token)).includes(general.title)); await rate('null');
ok('an age of something published is changed only with a name and a reason', /\S/.test(await D.db.exec(`reset role; select set_config('t.u','',false); update guide_content set from_age=0 where id='${general.id}'`).then(() => '', e => e.message)));
ok('no closed story, not even its name', !/premium|exclusive|locked/i.test(JSON.stringify((await open(zoe.token, prague)).walk)));
// the sound: the storage asks with the header of the page
const sounds = (await root("select f.audience,f.title,v.file from audio_fragments f join audio_versions v on v.fragment_id=f.id")), hear = async (t, f) => (await as(null, 'select child_may_fetch($1) v', [f], t === null ? '' : JSON.stringify({ 'x-child': t })))[0].v, sound = a => sounds.find(s => s.audience === a && s.title !== '').file;
ok('sound for children: yes with a link, no without one or with a wrong one', (await hear(mia.token, sound('children'))) === true && (await hear(null, sound('children'))) === false && (await hear('0'.repeat(32), sound('children'))) === false && (await as(null, 'select child_may_fetch($1) v', [sound('children')], '{"x-child":5}'))[0].v === false);
ok('sound for everybody: from thirteen on', (await hear(zoe.token, sound('general'))) === true && (await hear(mia.token, sound('general'))) === false && (await hear(leo.token, sound('general'))) === false);
ok('the page is told the same files', (await open(zoe.token, prague)).walk.stops.flatMap(s => s.stories || []).filter(s => s.file).length > 0 && (await Promise.all((await open(mia.token, prague)).walk.stops.flatMap(s => s.stories || []).filter(s => s.file).map(s => hear(mia.token, s.file)))).every(x => x));
await connect.say(D, { audio: '' }); ok('sound off: no file either', (await hear(mia.token, sound('children'))) === false); await connect.say(D, { audio: 'everyone' });

// ---- stopping it ----
ok('the age can be changed by a grown-up only', no(await one(null, "set_child_age($1,'13to17')", mia.id)) && (await one(KID, "set_child_age($1,'13to17')", mia.id)) === false && (await one(OTHER, "set_child_age($1,'13to17')", mia.id)) === false && (await one(MUM, "set_child_age($1,'13to17')", mia.id)) === true && (await open(mia.token)).age === '13to17');
ok('a child with an account and another family cannot make a new link or remove one', no(await one(KID, 'new_child_link($1)', mia.id)) && no(await one(OTHER, 'new_child_link($1)', mia.id)) && (await one(KID, 'remove_child($1)', mia.id)) === false && (await one(OTHER, 'remove_child($1)', mia.id)) === false);
const fresh = await one(AUNT, 'new_child_link($1)', mia.id); ok('a new link stops the one before at once and keeps the ideas', (await open(mia.token)) === null && no(await one(null, 'add_child_idea($1,$2)', mia.token, 'hello')) && (await open(fresh)).ideas.length === 1 && (await hear(mia.token, sound('children'))) === false);
await connect.say(D, { child_links: '' }); ok('switched off: no link opens and no idea comes in, and a child can still be removed', (await open(fresh)) === null && no(await one(null, 'add_child_idea($1,$2)', fresh, 'x')) && (await one(MUM, 'remove_child($1)', zoe.id)) === true); await connect.turnOn(D); ok('switched on again it is as before', (await open(fresh)).name === 'Mia B');
await root("update child_links set ends_at=now()-interval '1 second' where id=$1", [mia.id]); ok('after a year it ends', (await open(fresh)) === null); ok('and a new link starts it again', (await open(await one(MUM, 'new_child_link($1)', mia.id))).name === 'Mia B');
for (let i = 0; i < 8; i++) await one(MUM, "add_child($1,'N','8to12')", D.fam); ok('ten children at most', /ten children/.test(await one(MUM, "add_child($1,'N','8to12')", D.fam)));
ok('removed: nothing is left, and the walk stays', (await one(MUM, 'remove_child($1)', mia.id)) === true && (await root('select 1 from family_ideas where child_id=$1', [mia.id])).length === 0 && (await root('select 1 from child_links where id=$1', [mia.id])).length === 0 && (await root('select 1 from routes where id=$1', [later])).length === 1);
await root('delete from families where id=$1', [D.fam]).catch(() => {}); ok('with the family everything about its children goes', (await root('select count(*)::int n from child_links'))[0].n === 0 && (await root('select count(*)::int n from family_ideas where child_id is not null'))[0].n === 0);

// ---- again, and back ----
await D.db.exec(file('migrations/20270116100000_child_links.sql')); ok('it can be run again', true);
await D.db.exec(file('rollback/20270116_child_links.sql')); ok('the way back leaves nothing', (await root("select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and proname ~ 'child' and proname<>'child'")).length === 0 && (await root("select to_regclass('public.child_links') t"))[0].t === null && (await root("select 1 from information_schema.columns where column_name in ('child_id','from_age') and table_schema='public'")).length === 0 && !('child_links' in (await one(OTHER, 'app_flags()'))));
await D.db.exec(file('migrations/20270116100000_child_links.sql')); ok('and forward again', (await one(OTHER, 'app_flags()')).child_links.on === false);
process.exit();
