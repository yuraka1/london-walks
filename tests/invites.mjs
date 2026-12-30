// Invitations to a trip, captains and requests: the rules of docs/DESIGN_INVITES.md against a throwaway database with every migration.
// Every request runs with the role and the identity it would have through the API. All people are invented.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : ' ' + JSON.stringify(x))); if (!c) process.exitCode = 1 };
const file = f => readFileSync(new URL('../supabase/' + f, import.meta.url), 'utf8');
const A = '20270101100000_trip_place_and_captain.sql', B = '20270101110000_trip_invites.sql';
const connect = createRequire(import.meta.url)('./db.js');
let D = await connect({ before: A });

// Small numbers for people: 1 is the owner of the family that db.js makes.
const id = n => (n === 1 ? '11111111-1111-4111-8111-111111111111' : `${String(n).padStart(8, '0')}-0000-4000-8000-000000000000`), num = u => u && (u === id(1) ? 1 : +u.slice(0, 8));
const setUp = async () => D.db.exec(`reset role; grant usage on schema auth to anon;
 create or replace function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('t.u',true),'')::uuid$$;`);
const root = async (s, p) => { await D.db.exec('reset role'); return p ? (await D.db.query(s, p)).rows : (await D.db.exec(s)).at(-1)?.rows };
const people = async () => { for (let n = 2; n < 60; n++) await root('insert into auth.users values($1,$2) on conflict do nothing', [id(n), `${n}@e.com`]);
  await root("insert into profiles(user_id,email,display_name) select id,email,'Name'||split_part(email,'@',1) from auth.users on conflict(user_id) do update set display_name=excluded.display_name") };
const as = async (who, f, ...a) => {
  await D.db.exec(`reset role; select set_config('t.u','${who ? id(who) : ''}',false); set role ${who ? 'authenticated' : 'anon'}`);
  try { return (await D.db.query(`select ${f} v`, a.map(x => x && typeof x === 'object' ? JSON.stringify(x) : x))).rows[0].v } catch (e) { return 'ERR ' + e.message } finally { await D.db.exec('reset role') }
};
const refused = r => typeof r === 'string' && r.startsWith('ERR ');
const gone = async n => root('delete from auth.users where id=$1', [id(n)]);
const crewOf = async c => { const r = (await root('select captain,status from trip_crews where id=$1', [c]))[0]; return r && num(r.captain) };
await setUp(); await people();
const fam = D.fam;

// ---- 1. Migration A on a database that already holds trips ----
const trip0 = await as(20, "create_trip('Old trip',null,null,false,'Old crew')"), old = (await root('select id from trip_crews where trip_id=$1', [trip0]))[0].id;
await root(`insert into trip_people(trip_id,user_id,crew_id,status,created_at) values('${trip0}','${id(23)}','${old}','in','2020-01-01'),('${trip0}','${id(22)}','${old}','in','2026-01-01'),('${trip0}','${id(21)}','${old}','asking','2019-01-01')`);
await root(file('migrations/' + A)); await root(file('migrations/' + A));
ok('A can be run twice; whoever made a crew is its captain', await crewOf(old) === 20);
let r = await root(`select user_id,in_since,created_at from trip_people where crew_id='${old}' order by user_id`);
ok('people of before count from one and the same moment, not from when they asked', new Set(r.filter(p => num(p.user_id) !== 21).map(p => +p.in_since)).size === 1 && r.every(p => num(p.user_id) === 21 ? p.in_since === null : +p.in_since > +p.created_at || num(p.user_id) === 20), r);
await root('delete from trip_people where user_id=$1', [id(20)]).catch(() => 0);
ok('so the smaller number follows, not the older request', await crewOf(old) === 22);

// ---- 2. The captain goes (G, J) ----
// A crew of its own trip: captain first, then the others in the order of coming in. A letter behind the number: c child, a asking.
const crew = async (...who) => {
  const trip = (await root(`insert into trips(title,created_by) values('T','${id(9)}') returning id`))[0].id;
  await root('begin'); // crew and captain belong together: the database looks at the end of the step
  const c = (await root(`insert into trip_crews(trip_id,name,status,created_by) values('${trip}','C','in','${id(parseInt(who[0]))}') returning id`))[0].id;
  let day = 0; for (const w of who) { const n = parseInt(w); if (/c/.test(w)) await root(`insert into family_members values('${fam}','${id(n)}','member') on conflict do nothing`);
    await root(`insert into trip_people(trip_id,user_id,crew_id,status,in_since) values('${trip}','${id(n)}','${c}','${/a/.test(w) ? 'asking' : 'in'}',${/a/.test(w) ? 'null' : `timestamptz '2026-01-01' + interval '${/=/.test(w) ? day : ++day} days'`})`) }
  await root('commit');
  return { trip, c };
};
let x = await crew('2', '3', '4'); ok('the first captain is whoever made the crew', await crewOf(x.c) === 2);
await as(2, 'leave_trip($1)', x.trip); ok('the captain leaves: the one who is there longest', await crewOf(x.c) === 3);
x = await crew('2', '4', '3='); await as(2, 'leave_trip($1)', x.trip); ok('came in at the same moment: the smaller number', await crewOf(x.c) === 3);
x = await crew('2', '5c', '4a', '6'); await as(2, 'leave_trip($1)', x.trip); ok('never a child, never somebody who is still asking', await crewOf(x.c) === 6);
x = await crew('2', '3', '4'); await as(4, 'leave_trip($1)', x.trip); ok('somebody else leaves: nothing changes', await crewOf(x.c) === 2);
x = await crew('2', '5c'); await as(2, 'leave_trip($1)', x.trip); ok('only a child is left: the crew ends', await crewOf(x.c) === undefined && !(await root('select 1 from trip_people where trip_id=$1', [x.trip])).length);
x = await crew('2'); await as(2, 'leave_trip($1)', x.trip); ok('nobody is left: the crew ends', await crewOf(x.c) === undefined);
x = await crew('2', '3', '4', '6'); await root(`delete from trip_people where trip_id='${x.trip}' and user_id in ('${id(2)}','${id(3)}')`); ok('two leave at once', await crewOf(x.c) === 4);
x = await crew('30', '31', '32'); await gone(30); r = (await root('select created_by from trip_crews where id=$1', [x.c]))[0]; ok('the captain deletes the account: the crew stays and has a new one', await crewOf(x.c) === 31 && r.created_by === null, r);
await root(`delete from auth.users where id in ('${id(31)}','${id(32)}')`); ok('all delete theirs: no crew without a captain', await crewOf(x.c) === undefined);
ok('no ordinary crew anywhere without a captain who is in it', !(await root("select 1 from trip_crews c where family_id is null and not exists(select 1 from trip_people p where p.crew_id=c.id and p.user_id=c.captain and p.status='in')")).length);
// A family keeps its own people.
await root(`insert into family_members values('${fam}','${id(7)}','admin') on conflict do nothing`);
const famTrip = (await root(`insert into trips(title,created_by) values('F','${id(9)}') returning id`))[0].id, famCrew = (await root(`insert into trip_crews(trip_id,name,family_id,status,created_by) values('${famTrip}','Fam','${fam}','in','${id(1)}') returning id`))[0].id;
const roles = async () => JSON.stringify(await root('select user_id,role from family_members order by 1')), before = await roles();
ok('a family crew has no captain of its own', await crewOf(famCrew) === null && !!(await root(`update trip_crews set captain='${id(1)}' where id='${famCrew}'`).catch(e => e.message)).includes?.('no_captain'));
for (const [n, want] of [[1, true], [7, true], [5, false], [9, false]]) { await D.db.exec(`reset role; select set_config('t.u','${id(n)}',false)`); r = (await root('select trip_can_invite($1) v', [famCrew]))[0].v; ok(`family crew, person ${n}: ${want}`, r === want) }
await as(7, 'leave_trip($1)', famTrip); ok('a family that leaves a trip stays the same family', await crewOf(famCrew) === undefined && await roles() === before);

// ---- 3. Who may invite (K) ----
const may = async (n, c) => { await D.db.exec(`reset role; select set_config('t.u','${id(n)}',false)`); return (await root('select trip_can_invite($1) v', [c]))[0].v };
x = await crew('2', '3', '4', '6', '5c');
ok('at first only the captain', await may(2, x.c) && !await may(3, x.c) && !await may(9, x.c));
ok('only the captain allows it', refused(await as(3, 'set_can_invite($1,$2,true)', x.c, id(3))) && refused(await as(9, 'set_can_invite($1,$2,true)', x.c, id(3))) && refused(await as(null, 'set_can_invite($1,$2,true)', x.c, id(3))));
ok('not to a child, not to somebody outside', await as(2, 'set_can_invite($1,$2,true)', x.c, id(5)) === false && await as(2, 'set_can_invite($1,$2,true)', x.c, id(9)) === false);
await as(2, 'set_can_invite($1,$2,true)', x.c, id(4)); await as(2, 'set_can_invite($1,$2,true)', x.c, id(6)); await as(2, 'set_can_invite($1,$2,true)', x.c, id(3));
ok('allowed', await may(4, x.c) && await may(6, x.c)); await as(2, 'set_can_invite($1,$2,false)', x.c, id(6)); ok('and taken back', !await may(6, x.c)); await as(2, 'set_can_invite($1,$2,true)', x.c, id(6));
ok('nothing to confirm while the captain is the same', await as(2, 'confirm_invite_delegates($1)', x.c) === 0);
await as(2, 'leave_trip($1)', x.trip);
ok('new captain: may invite; the others are stopped at once, but still written down', await crewOf(x.c) === 3 && await may(3, x.c) && !await may(4, x.c) && !await may(6, x.c) && (await root(`select count(*)::int n from trip_people where crew_id='${x.c}' and can_invite and can_invite_by is null`))[0].n === 2);
ok('they cannot confirm themselves, nor the old captain, nor a stranger', (await Promise.all([refused(await as(4, 'confirm_invite_delegates($1)', x.c)), refused(await as(2, 'confirm_invite_delegates($1)', x.c)), refused(await as(9, 'confirm_invite_delegates($1)', x.c)), refused(await as(null, 'confirm_invite_delegates($1)', x.c))])).every(Boolean) && !await may(4, x.c));
await as(3, 'set_can_invite($1,$2,false)', x.c, id(6)); ok('the new captain confirms those who are left on the list', await as(3, 'confirm_invite_delegates($1)', x.c) === 1 && await may(4, x.c) && !await may(6, x.c));
await root(`insert into family_members values('${fam}','${id(4)}','member')`); ok('who becomes a member of a family cannot invite any more', !await may(4, x.c)); await root(`delete from family_members where user_id='${id(4)}'`);
await root(`update trip_people set can_invite_by='${id(2)}' where crew_id='${x.c}' and user_id='${id(4)}'`); ok('permission of another captain counts for nothing', !await may(4, x.c));
// N and O: becoming a member later takes nothing from the present captain, and opens nothing new.
const member = (n, role = 'member') => root(`insert into family_members values('${fam}','${id(n)}','${role}') on conflict (family_id,user_id) do update set role=excluded.role`), noFamily = n => root(`delete from family_members where user_id='${id(n)}'`);
await member(3); ok('N: the present captain becomes a member: still captain, still invites, still decides who else may', await crewOf(x.c) === 3 && await may(3, x.c) && await as(3, 'set_can_invite($1,$2,true)', x.c, id(6)) === true && await may(6, x.c) && await as(3, 'set_can_invite($1,$2,false)', x.c, id(6)) === true);
await as(3, 'leave_trip($1)', x.trip); await root(`insert into trip_people(trip_id,user_id,crew_id,in_since) values('${x.trip}','${id(3)}','${x.c}','2020-01-01')`); ok('N: once gone, never captain again while a member, however long in the crew', await crewOf(x.c) === 4 && !await may(3, x.c));
ok('N: nor allowed by a captain', await as(4, 'set_can_invite($1,$2,true)', x.c, id(3)) === false && !await may(3, x.c)); await root(`update trip_people set can_invite=true where crew_id='${x.c}' and user_id='${id(3)}'`); ok('N: nor confirmed by one', await as(4, 'confirm_invite_delegates($1)', x.c) === 0 && !await may(3, x.c));
await as(4, 'leave_trip($1)', x.trip); ok('N: the next is somebody else', await crewOf(x.c) === 6); await noFamily(3);
await root(`insert into families(id,name,created_by) values('${id(51)}','Other','${id(9)}')`); await root(`insert into family_members values('${id(51)}','${id(3)}','owner')`); await member(3);
ok('O: owner of one family and member of another counts as a member, whichever came first', await as(6, 'set_can_invite($1,$2,true)', x.c, id(3)) === false && (await root('select trip_grown_up($1) g', [id(3)]))[0].g === false && (await root(`update family_members set joined_at='2000-01-01' where user_id='${id(3)}' and role='member'`), (await root('select trip_grown_up($1) g', [id(3)]))[0].g === false));
await as(6, 'leave_trip($1)', x.trip); ok('O: and does not follow a captain, so a crew with nobody else ends', await crewOf(x.c) === undefined); await noFamily(3);
ok('family crews have no such list', refused(await as(1, 'set_can_invite($1,$2,true)', famCrew, id(7))));

// ---- 3a. The captain is somebody who is in the crew: every way to write, also by hand ----
const by = async s => { try { await root(s); return true } catch (e) { await root('rollback').catch(() => 0); return e.message } }, isRefused = async (n, s, why = /captain/) => { const r = await by(s); ok('refused: ' + n, why.test(String(r)), r) };
x = await crew('2', '3', '4a', '5c'); const y = await crew('6'), tr = x.trip, crews = v => `insert into trip_crews(trip_id,name,status,created_by${v.includes('|') ? ',captain' : ''}) values('${tr}','N','in',${v.replace('|', ',')})`, q = n => `'${id(n)}'`;
await isRefused('a crew without anybody', crews(q(7))); await isRefused('a crew that nobody has made', crews('null')); await isRefused('with a captain who is not in it', crews(`${q(7)}|${q(9)}`));
ok('a crew that nobody has made, with a captain who is in it', await by(`begin; ${crews(`null|${q(24)}`)}; insert into trip_people(trip_id,user_id,crew_id) select '${tr}',${q(24)},id from trip_crews where captain=${q(24)}; commit`) === true);
ok('the order inside a step does not matter', await by(`begin; update trip_crews set captain=${q(25)} where captain=${q(24)}; insert into trip_people(trip_id,user_id,crew_id) select '${tr}',${q(25)},id from trip_crews where captain=${q(25)}; commit`) === true);
await isRefused('no captain any more', `update trip_crews set captain=null where id='${x.c}'`); await isRefused('a stranger as captain', `update trip_crews set captain=${q(9)} where id='${x.c}'`); await isRefused('somebody of another crew', `update trip_crews set captain=${q(6)} where id='${x.c}'`);
await isRefused('somebody who is still asking', `update trip_crews set captain=${q(4)} where id='${x.c}'`); await isRefused('a member of a family', `update trip_crews set captain=${q(5)} where id='${x.c}'`, /member of a family/);
await isRefused('the captain back to asking', `update trip_people set status='asking' where crew_id='${x.c}' and user_id=${q(2)}`); await isRefused('the captain moved to another crew', `update trip_people set crew_id=(select id from trip_crews where captain=${q(25)}) where crew_id='${x.c}' and user_id=${q(2)}`); await isRefused('the captain turned into somebody else', `update trip_people set user_id=${q(26)} where crew_id='${x.c}' and user_id=${q(2)}`);
const fc2 = (await root(`insert into trip_crews(trip_id,name,family_id,status,created_by) values('${tr}','Fam','${fam}','in',${q(1)}) returning id`))[0].id; await isRefused('a captain for a family crew', `update trip_crews set captain=${q(1)} where id='${fc2}'`); await isRefused('a family crew made an ordinary one', `update trip_crews set family_id=null where id='${fc2}'`);
ok('after all this nothing has changed', await crewOf(x.c) === 2 && await crewOf(y.c) === 6 && (await root(`select 1 from trip_people where crew_id='${x.c}' and user_id=${q(2)} and status='in'`)).length === 1);
ok('allowed: another captain from the crew', await by(`update trip_crews set captain=${q(3)} where id='${x.c}'`) === true && await crewOf(x.c) === 3); await member(3); ok('N: other changes of a crew whose captain became a member go through', await by(`update trip_crews set name='New' where id='${x.c}'; update trip_crews set captain=captain where id='${x.c}'; update trip_people set can_invite=false where crew_id='${x.c}'`) === true && await crewOf(x.c) === 3); await noFamily(3);
ok('taken out by hand: the next one follows, or the crew ends', await by(`delete from trip_people where crew_id='${x.c}' and user_id=${q(3)}`) === true && await crewOf(x.c) === 2 && await by(`delete from trip_people where crew_id='${y.c}'`) === true && await crewOf(y.c) === undefined);

// ---- 3b. Deleting an account: which trips it touches ----
const trips = async n => (await root('select t from public.trips_of_account($1) t', [id(n)])).map(r => r.t).sort(), there = async n => (await root('select 1 from auth.users where id=$1', [id(n)])).length === 1;
ok('an account without a trip: none, and it can be deleted', !(await trips(27)).length && (await gone(27), !await there(27)));
x = (await root(`insert into trips(title,created_by) values('Only made by',${q(28)}) returning id`))[0].id; ok('only through trips.created_by', (await trips(28)).join() === x); await gone(28); ok('it is deleted, and the trip with it', !await there(28) && !(await root('select 1 from trips where id=$1', [x])).length);
x = await crew('2', '33a'); ok('only through trip_people.user_id', (await trips(33)).join() === x.trip); await gone(33); ok('it is deleted, the crew stays as it was', !await there(33) && await crewOf(x.c) === 2);
x = await crew('34', '35'); await as(34, 'leave_trip($1)', x.trip); ok('only through trip_crews.created_by', (await trips(34)).join() === x.trip && !(await root(`select 1 from trip_people where user_id=${q(34)}`)).length); await gone(34); ok('it is deleted, the crew stays', !await there(34) && await crewOf(x.c) === 35);
const p1 = await crew('36'), p2 = await crew('36'), p3 = (await root(`insert into trips(title,created_by) values('Third',${q(36)}) returning id`))[0].id; ok('all three ways, each trip once', (await trips(36)).join() === [p1.trip, p2.trip, p3].sort().join()); await gone(36); ok('it is deleted with all of them', !await there(36) && !(await trips(36)).length);

// ---- 4. Place and zone ----
const placed = await as(2, "create_trip('Prague','2027-03-27','2027-03-28',false,'Us')");
ok('only the organiser says where', refused(await as(3, "set_trip_place($1,'Prague','Europe/Prague')", placed)) && refused(await as(null, "set_trip_place($1,'Prague','Europe/Prague')", placed)) && refused(await as(3, 'set_trip_preview($1,true,true)', placed)));
ok('a zone the database knows', await as(2, "set_trip_place($1,'  Prague ','Europe/Prague')", placed) === true && (await root('select city,time_zone,preview_title,preview_city from trips where id=$1', [placed])).every(t => t.city === 'Prague' && t.time_zone === 'Europe/Prague' && !t.preview_title && !t.preview_city));
for (const z of ['Europe/Nowhere', 'localtime', 'CET', 'posix/Europe/Prague', '+02', "x'; drop table trips"]) ok('not a zone: ' + z, refused(await as(2, "set_trip_place($1,'Prague',$2)", placed, z)));

// ==== Migration B ====
D = await connect(); await setUp(); await people();
await root(file('migrations/' + A)); await root(file('migrations/' + B)); ok('both can be run again on top of themselves', true);
const F = D.fam, one = async (s, ...p) => (await root(s, p))[0];
await root(`insert into family_members values('${F}','${id(5)}','member'),('${F}','${id(7)}','admin')`);
const inv = async (n, c, kind = 'new', extra = {}) => { const r = await as(n, 'make_invites($1,$2,$3::jsonb)', c, kind, [{ label: 'For ' + kind, ...extra }]); return r.invites?.[0] || r };
// A trip of person 2 who is on the way with 3; 4 comes with a crew of their own.
const world = async (from = "current_date+5", to = "current_date+7", zone = 'Europe/Prague') => {
  const trip = await as(2, `create_trip('Secret title',${from},${to},false,'Two')`), crew = (await one('select id from trip_crews where trip_id=$1', trip)).id;
  if (zone) await as(2, "set_trip_place($1,'Prague',$2)", trip, zone);
  return { trip, crew };
};
const yes = async (w, n, c = w.crew) => as(2, 'answer_trip_person($1,$2,true)', c, id(n));
const invitesOf = async (n, w) => as(n, 'my_trip_invites($1)', w.trip);
const used = async i => (await one('select used_at from trip_invites where id=$1', i.id)).used_at !== null;

// ---- 5. Opening: what is told and what is not ----
let w = await world(), i = await inv(2, w.crew);
ok('a token of 128 bits, only its fingerprint is kept', /^[0-9a-f]{32}$/.test(i.token) && !JSON.stringify(await root('select * from trip_invites')).includes(i.token) && /^[0-9a-f]{64}$/.test((await one('select token_hash h from trip_invites where id=$1', i.id)).h));
const flat = v => JSON.stringify(v, (k, o) => o && typeof o === 'object' && !Array.isArray(o) ? Object.fromEntries(Object.entries(o).sort()) : o), same = (a, b) => flat(a) === flat(b), keys = o => Object.keys(o || {}).sort().join();
ok('signed out, nothing allowed: only that it works', same(await as(null, 'open_invite($1)', i.token), {}));
await as(2, 'set_trip_preview($1,true,true)', w.trip); let named = await inv(2, w.crew, 'new', { shown_name: ' Olga ' });
ok('signed out, all allowed: title, city, name and no more', same(await as(null, 'open_invite($1)', named.token), { by: 'Olga', city: 'Prague', title: 'Secret title' }), await as(null, 'open_invite($1)', named.token));
r = await as(10, 'open_invite($1)', i.token); ok('signed in: what is needed to decide', keys(r) === 'city,crew,from,grown_up,kind,organiser,title,to' && r.crew === 'Two' && r.organiser === 'Two' && r.kind === 'new' && r.grown_up === true, r);
ok('a member of a family is told to ask a grown-up', (await as(5, 'open_invite($1)', i.token)).grown_up === false && (await as(5, "ask_to_join($1,false,'Kid')", i.token)).problem === 'child' && !await used(i));

// ---- 6. One invitation, one request ----
ok('asking needs an account', refused(await as(null, "ask_to_join($1,false,'X')", i.token)));
ok('a name is needed, the invitation is not used up by a mistake', (await as(10, "ask_to_join($1,false,'  ')", i.token)).problem === 'name' && (await as(10, 'ask_to_join($1,false,$2)', i.token, 'x'.repeat(61))).problem === 'name' && (await as(10, "ask_to_join($1,true,'X')", i.token)).problem === 'family' && !await used(i));
ok('a request, never a membership', same(await as(10, "ask_to_join($1,false,'Tens')", i.token), { state: 'pending' }) && await used(i) && (await as(10, 'my_trips()'))[0].mine === 'asking' && keys((await as(10, 'my_trips()'))[0]) === 'from,id,mine,title,to');
ok('asking again changes nothing', same(await as(10, "ask_to_join($1,false,'Tens')", i.token), { state: 'pending' }) && (await one('select count(*)::int n from trip_requests')).n === 1);
ok('who used it sees the own state', same(await as(10, 'open_invite($1)', i.token), { state: 'pending', title: 'Secret title' }));
ok('passed on: nothing for anybody else', await as(11, 'open_invite($1)', i.token) === null && await as(null, 'open_invite($1)', i.token) === null && (await as(11, "ask_to_join($1,false,'E')", i.token)).problem === 'gone');
ok('a second invitation for the same person makes no second request and stays unused', same(await as(10, "ask_to_join($1,false,'Tens')", named.token), { state: 'pending' }) && !await used(named));
const tens = (await one("select id from trip_crews where name='Tens'")).id;
ok('only the organiser says yes', refused(await as(10, 'answer_trip_crew($1,true)', tens)) && refused(await as(9, 'answer_trip_crew($1,true)', tens)) && refused(await as(null, 'answer_trip_crew($1,true)', tens)));
ok('yes', await as(2, 'answer_trip_crew($1,true)', tens) === true && await as(2, 'answer_trip_crew($1,true)', tens) === false && await crewOf(tens) === 10 && (await one('select in_since from trip_people where user_id=$1 and trip_id=$2', id(10), w.trip)).in_since !== null && (await as(10, 'open_invite($1)', i.token)).state === 'approved');

// ---- 7. Already in the trip (L) ----
ok('already in the trip: said so, the invitation stays for the right person', same(await as(10, 'open_invite($1)', named.token), { title: 'Secret title', already_in_trip: true }));
ok('and asking does not use it', (await as(10, "ask_to_join($1,false,'Again')", named.token)).problem === 'already_in_trip' && !await used(named) && (await as(2, "ask_to_join($1,false,'Me')", named.token)).problem === 'already_in_trip');
i = await inv(2, w.crew); ok('a family joins as one crew', (await as(7, "ask_to_join($1,true,'Family')", i.token)).state === 'pending' && (await as(1, 'open_invite($1)', named.token)).state === 'pending');
const famRoles = JSON.stringify(await root('select * from family_members order by 2')), fc = (await one("select id from trip_crews where trip_id=$1 and family_id is not null", w.trip)).id; await as(2, 'answer_trip_crew($1,true)', fc);
for (const n of [1, 7, 5]) ok(`somebody of a family that is in the trip (${n}): already in, invitation unused`, (await as(n, 'open_invite($1)', named.token)).already_in_trip === true && (await as(n, "ask_to_join($1,false,'X')", named.token)).problem === 'already_in_trip' && !await used(named));
ok('nobody learns that before signing in', !JSON.stringify(await as(null, 'open_invite($1)', named.token)).includes('already'));
ok('and it works for the person it is for', (await as(12, "ask_to_join($1,false,'Twelve')", named.token)).state === 'pending');

// ---- 8. Family crews start only new crews (F) ----
ok('a family crew cannot invite into itself', (await inv(1, fc, 'crew')).problem === 'family_crew' && !!(await inv(1, fc, 'new')).token && refused(await inv(5, fc)) && refused(await inv(2, fc)));
i = await inv(7, fc); await root("update trip_invites set kind='crew' where id=$1", [i.id]); ok('not even with a changed row', await as(13, 'open_invite($1)', i.token) === null && (await as(13, "ask_to_join($1,false,'X')", i.token)).problem === 'gone');
i = await inv(7, fc); await as(13, "ask_to_join($1,false,'Thirteen')", i.token); await as(2, 'answer_trip_crew($1,true)', (await one("select id from trip_crews where name='Thirteen'")).id);
ok('a friend of the family is in the trip and not in the family', JSON.stringify(await root('select * from family_members order by 2')) === famRoles && (await root(`select 1 from trip_people where crew_id='${fc}'`)).length === 0);
w = await world(); i = await inv(2, w.crew, 'crew'); ok('into a crew: a family cannot, a person can', (await as(1, "ask_to_join($1,true,'F')", i.token)).problem === 'family' && (await as(14, "ask_to_join($1,false,'Fourteen')", i.token)).state === 'pending' && (await one('select crew_id c from trip_people where user_id=$1 and trip_id=$2', id(14), w.trip)).c === w.crew);
ok('the kind is that of the invitation', (await root(`select 1 from trip_crews where trip_id='${w.trip}'`)).length === 1);

// ---- 9. Only the organiser answers ----
await as(2, 'answer_trip_person($1,$2,true)', w.crew, id(14)); i = await inv(2, w.crew, 'crew'); await as(15, "ask_to_join($1,false,'Fifteen')", i.token);
ok('somebody of the same crew cannot let anybody in', refused(await as(14, 'answer_trip_person($1,$2,true)', w.crew, id(15))) && refused(await as(15, 'answer_trip_person($1,$2,true)', w.crew, id(15))));
ok('nor sees who asks', !JSON.stringify(await as(14, 'my_trips()')).includes('Name15') && JSON.stringify(await as(2, 'my_trips()')).includes('Name15'));
ok('who is asking in the crew of the organiser can take it back', await as(15, 'leave_trip($1)', w.trip) === true && (await as(15, 'open_invite($1)', i.token)).state === 'withdrawn' && (await as(2, 'my_trip_invites($1)', w.trip)).find(x => x.id === i.id).state === 'withdrawn' && refused(await as(2, 'leave_trip($1)', w.trip)) && await as(14, 'leave_trip($1)', w.trip) === true);
ok('and is not "approved" any more after leaving', (await root(`select trip_request_state(r.id) s from trip_requests r where user_id='${id(14)}'`))[0].s === 'closed');

// ---- 10. A no (H) ----
w = await world(); i = await inv(2, w.crew, 'new', { label: 'Neighbours' }); await as(16, "ask_to_join($1,false,'Sixteen')", i.token); await as(2, 'answer_trip_crew($1,true)', (await one("select id from trip_crews where name='Sixteen'")).id);
const c16 = (await one("select id from trip_crews where name='Sixteen'")).id; let j = await inv(16, c16, 'crew'); await as(17, "ask_to_join($1,false,'Seventeen')", j.token); await yes(w, 17, c16); j = await inv(16, c16, 'crew'); await as(18, "ask_to_join($1,false,'Eighteen')", j.token); await yes(w, 18, c16);
await as(16, 'set_can_invite($1,$2,true)', c16, id(18)); const no = await inv(18, c16, 'new', { label: 'Private note' }); ok('an allowed person invites', !!no.token);
await as(19, "ask_to_join($1,false,'Nineteen')", no.token); await as(2, 'answer_trip_crew($1,false)', (await one("select id from trip_crews where name='Nineteen'")).id);
const sees = async n => { const l = await as(n, 'my_trip_invites($1)', w.trip); return Array.isArray(l) && l.some(x => x.id === no.id && x.state === 'declined' && x.name === 'Nineteen') };
ok('after a no: nothing of the trip, only the answer', same(await as(19, 'my_trips()'), []) && (await as(19, 'my_requests()')).length === 1 && keys((await as(19, 'my_requests()'))[0]) === 'asked,id,state,title' && (await as(19, 'my_requests()'))[0].state === 'declined' && (await as(19, 'open_invite($1)', no.token)).state === 'declined');
for (const [n, who, want] of [[2, 'the organiser', true], [16, 'the captain of the crew that invited', true], [18, 'the person allowed to invite', true], [17, 'another person of that crew', false], [19, 'the person who asked, in that list', false], [9, 'a stranger', false], [1, 'another trip', false]]) ok(`a declined request, ${who}: ${want ? 'seen' : 'not seen'}`, await sees(n) === want);
ok('not without signing in', refused(await as(null, 'my_trip_invites($1)', w.trip)) && refused(await as(null, 'my_requests()')));
const req = (await as(19, 'my_requests()'))[0].id; ok('a stranger cannot hide it', refused(await as(9, 'hide_request($1)', req)) && refused(await as(17, 'hide_request($1)', req)));
await as(16, 'hide_request($1)', req); ok('hidden by the captain: only for the captain', !await sees(16) && await sees(2) && await sees(18) && (await as(19, 'my_requests()')).length === 1);
await as(19, 'hide_request($1)', req); ok('hidden by the person: only for the person', (await as(19, 'my_requests()')).length === 0 && await sees(2) && (await one('select state from trip_requests where id=$1', req)).state === 'declined');
let row = JSON.stringify(await one('select * from trip_requests where id=$1', req)); ok('the used invitation does not come back', (await as(19, "ask_to_join($1,false,'N')", no.token)).state === 'declined' && (await root(`select 1 from trip_people where user_id='${id(19)}'`)).length === 0);
j = await inv(2, w.crew); ok('a new invitation: a new request, the old no stays', (await as(19, "ask_to_join($1,false,'Nineteen')", j.token)).state === 'pending' && JSON.stringify(await one('select * from trip_requests where id=$1', req)) === row);
ok('one that waits cannot be hidden', await as(2, 'hide_request($1)', (await one("select id from trip_requests where user_id=$1 and state='pending'", id(19))).id) === false);
// The captain goes: invitations that were sent stay, the allowed person is stopped until the new captain says so.
j = await inv(18, c16); await as(16, 'leave_trip($1)', w.trip);
ok('a new captain: what was sent still opens, making new ones is stopped', await crewOf(c16) === 17 && !!(await as(20, 'open_invite($1)', j.token)) && refused(await inv(18, c16)) && refused(await inv(16, c16)) && !await sees(16) && !await sees(18) && await sees(17));
ok('the new captain sees who waits', (await as(17, 'my_trips()'))[0].crews.find(c => c.id === c16).members.some(p => p.name === 'Name18' && p.waits && !p.can_invite) && !(await as(18, 'my_trips()'))[0].crews.some(c => c.members));
ok('"people" of a crew stays what the page takes it for: how many, not who', !/"people"/.test(JSON.stringify(await as(17, 'my_trips()'))));
ok('and confirms', await as(17, 'confirm_invite_delegates($1)', c16) === 1 && !!(await inv(18, c16)).token && await as(17, 'revoke_invite($1)', j.id) === 1 && await as(20, 'open_invite($1)', j.token) === null);

// ---- 11. The account is deleted after a no (M) ----
const everywhere = async word => { const hit = []; for (const { t } of await root("select table_name t from information_schema.tables where table_schema='public' and table_type='BASE TABLE'")) if ((await root(`select 1 from public.${t} x where x::text ilike '%${word}%'`)).length) hit.push(t); return hit };
w = await world(); const m = await inv(2, w.crew, 'new', { label: 'Quentin from work' }); await as(40, "ask_to_join($1,false,'Quentin')", m.token); await as(2, 'answer_trip_crew($1,false)', (await one("select id from trip_crews where name='Quentin'")).id);
ok('before: the name is with the request, in the note and in the profile', (await everywhere('Name40')).join() === 'profiles' && (await everywhere('quentin')).sort().join() === 'trip_invites,trip_requests', await everywhere('quentin')); await as(2, 'hide_request($1)', (await one('select id from trip_requests where user_id=$1', id(40))).id); await gone(40);
ok('the account is gone: request, name and note too, in every table', !(await everywhere('quentin')).length && !(await everywhere('Name40')).length && !(await everywhere(id(40))).length, [await everywhere('quentin'), await everywhere(id(40))]);
r = (await invitesOf(2, w)).find(x => x.id === m.id); ok('the organiser sees only that it was used', r.state === 'used' && r.name === null && r.label === null && r.request === null, r);
ok('and it does not work again', await as(41, 'open_invite($1)', m.token) === null && (await as(41, "ask_to_join($1,false,'X')", m.token)).problem === 'gone');
i = await inv(2, w.crew); await as(42, "ask_to_join($1,false,'Ursula')", i.token); await gone(42); ok('one that still waited goes as well', !(await everywhere('ursula')).length);
await root(`insert into families(id,name,created_by) values('${id(50)}','G','${id(43)}')`).catch(() => root(`insert into families(id,name) values('${id(50)}','G')`)); await root(`insert into family_members values('${id(50)}','${id(43)}','owner'),('${id(50)}','${id(44)}','admin')`);
i = await inv(2, w.crew); await as(44, "ask_to_join($1,true,'Vernons')", i.token); await gone(44); ok('also when it was asked for a family', !(await everywhere('vernons')).length, await everywhere('vernons'));
i = await inv(2, w.crew, 'crew', { shown_name: 'x' }); await as(45, "ask_to_join($1,false,'Wanda')", i.token); await yes(w, 45); await as(2, 'set_can_invite($1,$2,true)', w.crew, id(45)); i = await inv(45, w.crew, 'new', { shown_name: 'Wanda' }); await gone(45);
ok('the inviter deletes the account: the name is off the invitation, the invitation stays', !(await everywhere('wanda')).length && same(await as(null, 'open_invite($1)', i.token), {}));

// The name of a crew may be the name of the person who made it (P).
w = await world(); i = await inv(2, w.crew); await as(46, "ask_to_join($1,false,'Xanthippe')", i.token); let cx = (await one("select id from trip_crews where name='Xanthippe'")).id; await as(2, 'answer_trip_crew($1,true)', cx);
i = await inv(46, cx, 'crew'); await as(47, "ask_to_join($1,false,'Fortyseven')", i.token); await yes(w, 47, cx); ok('before: the name is the name of the crew and of the request', (await everywhere('xanthippe')).sort().join() === 'trip_crews,trip_requests', await everywhere('xanthippe'));
await gone(46); r = await one('select name,captain,created_by from trip_crews where id=$1', cx); ok('the founder deletes the account, the crew lives on: it is called "Crew", in every table, and has its next captain', r.name === 'Crew' && num(r.captain) === 47 && r.created_by === null && !(await everywhere('xanthippe')).length && !(await everywhere(id(46))).length, [r, await everywhere('xanthippe'), await everywhere(id(46))]);
ok('nobody reads the name anywhere', !/xanthippe/i.test(JSON.stringify([await as(2, 'my_trips()'), await as(47, 'my_trips()'), await invitesOf(2, w), await invitesOf(47, w), await as(47, 'my_requests()')])) && (await as(47, 'my_trips()'))[0].crews.some(c => c.name === 'Crew'));
i = await inv(2, w.crew); await as(48, "ask_to_join($1,false,'Yolanda')", i.token); cx = (await one("select id from trip_crews where name='Yolanda'")).id; await as(2, 'answer_trip_crew($1,true)', cx); i = await inv(48, cx, 'crew'); await as(49, "ask_to_join($1,false,'Fortynine')", i.token); await yes(w, 49, cx); await as(48, 'leave_trip($1)', w.trip);
ok('leaving alone changes no name', (await one('select name n from trip_crews where id=$1', cx)).n === 'Yolanda'); await gone(48); ok('also when the founder had left the crew before', (await one('select name n from trip_crews where id=$1', cx)).n === 'Crew' && !(await everywhere('yolanda')).length);
ok('somebody else deletes the account: the name stays', await (async () => { const y = await crew('52', '53'); await gone(53); return (await one('select name n from trip_crews where id=$1', y.c)).n === 'C' })());
{ const y = await crew('54', '55'); await D.db.exec('begin'); await gone(54); await D.db.exec('rollback'); r = await one('select name n,captain c,created_by b from trip_crews where id=$1', y.c); ok('all or nothing: an account that is not deleted after all keeps crew and name', r.n === 'C' && num(r.c) === 54 && num(r.b) === 54, r) }

// Requests that were taken back stay like declined ones (P).
w = await world(); i = await inv(2, w.crew); await as(16, "ask_to_join($1,false,'Sixteen')", i.token); cx = (await one("select id from trip_crews where name='Sixteen' and trip_id=$1", w.trip)).id; await as(2, 'answer_trip_crew($1,true)', cx);
for (const n of [17, 18]) { i = await inv(16, cx, 'crew'); await as(n, "ask_to_join($1,false,'Friend')", i.token); await yes(w, n, cx) } await as(16, 'set_can_invite($1,$2,true)', cx, id(18));
i = await inv(18, cx, 'new', { label: 'Zebedee from school' }); await as(56, "ask_to_join($1,false,'Zebedee')", i.token); ok('taken back', await as(56, 'leave_trip($1)', w.trip) === true && !(await root("select 1 from trip_crews where name='Zebedee'")).length);
const back = async n => { const l = await as(n, 'my_trip_invites($1)', w.trip); return Array.isArray(l) && l.some(x => x.id === i.id && x.state === 'withdrawn' && x.name === 'Zebedee') }, mine = async () => (await as(56, 'my_requests()')).some(q => q.state === 'withdrawn');
await root(`insert into family_members values('${F}','${id(19)}','admin') on conflict do nothing`);
for (const [n, who, want] of [[2, 'the organiser', true], [16, 'the captain of the crew that invited', true], [18, 'the person allowed to invite', true], [17, 'another person of that crew', false], [56, 'the person, in that list', false], [9, 'a stranger', false], [1, 'another trip', false]]) ok(`a request taken back, ${who}: ${want ? 'seen' : 'not seen'}`, await back(n) === want);
ok('the person sees it in the own list, nobody else in theirs', await mine() && !(await as(17, 'my_requests()')).some(q => q.state === 'withdrawn') && same(await as(56, 'my_trips()'), []));
const wq = (await as(56, 'my_requests()')).find(q => q.state === 'withdrawn').id; ok('a stranger cannot hide it', refused(await as(9, 'hide_request($1)', wq)) && refused(await as(17, 'hide_request($1)', wq)));
await as(56, 'hide_request($1)', wq); ok('hidden by the person: the organiser and the crew still see it', !await mine() && await back(2) && await back(16) && await back(18));
await as(16, 'hide_request($1)', wq); ok('hidden by the captain: the organiser still sees it', !await back(16) && await back(2) && await back(18)); await as(2, 'hide_request($1)', wq); ok('hidden by the organiser: the person allowed to invite still sees it, and nothing is deleted', !await back(2) && await back(18) && (await one('select state s from trip_requests where id=$1', wq)).s === 'withdrawn');
await gone(56); ok('the account is deleted: request, name and note are gone everywhere', !(await everywhere('zebedee')).length && !(await everywhere(id(56))).length && !(await back(18)) && (await invitesOf(18, w)).find(x => x.id === i.id).state === 'used', [await everywhere('zebedee'), await everywhere(id(56))]);
// An organiser that is a family: its admins see it too, its members do not.
{ const t = await as(1, "create_trip('Fam trip',null,null,true,'Fam')"), c = (await one('select id from trip_crews where trip_id=$1', t)).id, v = await inv(1, c); await as(57, "ask_to_join($1,false,'Quill')", v.token); await as(57, 'leave_trip($1)', t); const see = async n => (await as(n, 'my_trip_invites($1)', t)).some?.(x => x.state === 'withdrawn' && x.name === 'Quill') || false; ok('a family organises: owner and admin see it, a member does not', await see(1) && await see(19) && !await see(5)) }
await root(`delete from family_members where user_id='${id(19)}'`);
// N with a real invitation.
w = await world(); await root(`insert into family_members values('${F}','${id(2)}','member')`); i = await inv(2, w.crew); ok('N: a captain who became a member makes, sees and turns off invitations, but opens none', !!i.token && (await invitesOf(2, w)).length === 1 && await as(2, 'revoke_invite($1)', i.id) === 1); { const o = await (async () => { const t = await as(9, "create_trip('Nine',null,null,false,'Nine')"); return inv(9, (await one('select id from trip_crews where trip_id=$1', t)).id) })(); ok('N: opening one is refused as for every member', (await as(2, "ask_to_join($1,false,'Two')", o.token)).problem === 'child' && !await used(o)) } await root(`delete from family_members where user_id='${id(2)}'`);

// A family: question Q in docs/QUESTIONS.md. This is the behaviour until it is answered.
await root(`insert into families(id,name,created_by) values('${id(52)}','H','${id(58)}')`); await root(`insert into family_members values('${id(52)}','${id(58)}','owner'),('${id(52)}','${id(59)}','admin')`);
w = await world(); i = await inv(2, w.crew); await as(59, "ask_to_join($1,true,'Ulrike’s family')", i.token); cx = (await one("select id from trip_crews where name like 'Ulrike%'")).id; await as(2, 'answer_trip_crew($1,true)', cx); await gone(59);
r = await one('select name,family_id,captain,status from trip_crews where id=$1', cx); ok('the grown-up who brought the family deletes the account: the family stays in the trip, its crew is called "Crew" too', r.name === 'Crew' && r.family_id === id(52) && r.captain === null && r.status === 'in' && !(await everywhere('ulrike')).length && (await as(58, 'my_trips()')).some(t => t.id === w.trip), r);
r = await gone(58).then(() => 'deleted', e => e.message); ok('who founded a family cannot delete the account, as before: question R. Nothing is done by half', /families_created_by_fkey/.test(r) && (await root('select 1 from auth.users where id=$1', [id(58)])).length === 1 && (await as(58, 'my_trips()')).some(t => t.id === w.trip), r);

// The rule for later tables, written at trips_of_account: every column that ties an account to a trip, and what was decided for it.
r = (await root("select c.conrelid::regclass::text||'.'||a.attname n from pg_constraint c join pg_attribute a on a.attrelid=c.conrelid and a.attnum=c.conkey[1] where c.contype='f' and c.confrelid='auth.users'::regclass and c.connamespace='public'::regnamespace and (c.conrelid='public.trips'::regclass or exists(select 1 from pg_constraint t where t.contype='f' and t.conrelid=c.conrelid and t.confrelid in ('public.trips'::regclass,'public.trip_crews'::regclass,'public.trip_requests'::regclass)))")).map(x => x.n).sort();
const decides = ['trip_crews.created_by', 'trip_people.user_id', 'trips.created_by'], onlyNames = 'meets.user_id trip_away.user_id trip_guides.made_by trip_invites.created_by trip_people.can_invite_by trip_requests.answered_by trip_requests.user_id trip_requests_hidden.user_id trip_stops.created_by trip_wish_votes.user_id trip_wishes.user_id walk_tickets.made_by'.split(' '); ok('every column that ties an account to a trip has its decision: locked before a deletion, or it changes nobody\'s place in the trip', JSON.stringify(r) === JSON.stringify([...decides, ...onlyNames].sort()), r);

// ---- 12. Turning off ----
w = await world(); i = await inv(2, w.crew); j = await inv(2, w.crew);
ok('others cannot', refused(await as(9, 'revoke_invite($1)', i.id)) && refused(await as(9, 'revoke_trip_invites($1)', w.trip)) && refused(await as(null, 'revoke_invite($1)', i.id)));
ok('one', await as(2, 'revoke_invite($1)', i.id) === 1 && await as(2, 'revoke_invite($1)', i.id) === 0 && await as(9, 'open_invite($1)', i.token) === null && !!(await as(9, 'open_invite($1)', j.token)));
ok('all', await as(2, 'revoke_trip_invites($1)', w.trip) === 1 && await as(9, 'open_invite($1)', j.token) === null);
i = await inv(2, w.crew); await as(21, "ask_to_join($1,false,'TwentyOne')", i.token); const c21 = (await one("select id from trip_crews where name='TwentyOne'")).id; await as(2, 'answer_trip_crew($1,true)', c21);
i = await inv(21, c21); j = await inv(21, c21, 'crew'); await as(22, "ask_to_join($1,false,'TwentyTwo')", j.token);
ok('the organiser sees those of every crew, a crew only its own', (await invitesOf(2, w)).some(x => x.id === i.id) && (await invitesOf(21, w)).length === 2 && same(await invitesOf(22, w), []));
await as(2, 'remove_trip_crew($1)', c21); ok('a crew is taken out: its invitations are off, who waited for it is told', await as(9, 'open_invite($1)', i.token) === null && (await as(22, 'my_requests()'))[0].state === 'closed' && (await invitesOf(2, w)).find(x => x.id === i.id).state === 'off');
i = await inv(2, w.crew); await as(23, "ask_to_join($1,false,'T')", i.token); j = await inv(2, w.crew); await as(2, 'delete_trip($1)', w.trip);
ok('the trip is deleted: nothing is left', (await one('select (select count(*) from trip_invites where trip_id=$1)+(select count(*) from trip_requests where trip_id=$1) n', w.trip)).n == 0 && same(await as(23, 'my_requests()'), []) && await as(23, 'open_invite($1)', i.token) === null && await as(9, 'open_invite($1)', j.token) === null);
w = await world(); r = await as(2, 'make_invites($1,$2,$3::jsonb)', w.crew, 'new', Array.from({ length: 20 }, () => ({}))); ok('20 open ones for a crew', r.invites?.length === 20 && new Set(r.invites.map(x => x.token)).size === 20 && (await inv(2, w.crew)).problem === 'too_many'); await as(2, 'revoke_invite($1)', r.invites[0].id); ok('one is off: room for one', !!(await inv(2, w.crew)).token);
for (const [n, l] of [['nothing', null], ['no list', {}], ['an empty list', []], ['21', Array.from({ length: 21 }, () => ({}))], ['words', ['x']], ['a long note', [{ label: 'x'.repeat(61) }]]]) ok('refused: ' + n, refused(await as(2, 'make_invites($1,$2,$3::jsonb)', w.crew, 'new', l)));
ok('refused: another kind', refused(await inv(2, w.crew, 'admin')) && refused(await inv(2, w.crew, null)));

// ---- 13. How long it works ----
const until = async (from, to, zone, made = '2027-01-01T00:00:00Z') => new Date((await one('select trip_invite_until($1,$2,$3,$4) u', made, from, to, zone)).u).toISOString();
for (const [n, a, want] of [['Prague, night to summer time', ['2027-03-26', '2027-03-27', 'Europe/Prague'], '2027-03-28T23:00:00.000Z'], ['Prague, last day is the short one', ['2027-03-26', '2027-03-28', 'Europe/Prague'], '2027-03-29T22:00:00.000Z'], ['Prague, back to winter time', ['2027-10-29', '2027-10-30', 'Europe/Prague'], '2027-10-31T22:00:00.000Z'],
  ['Auckland', ['2027-06-01', '2027-06-03', 'Pacific/Auckland'], '2027-06-04T12:00:00.000Z'], ['Los Angeles', ['2027-06-01', '2027-06-03', 'America/Los_Angeles'], '2027-06-05T07:00:00.000Z'], ['one day only', ['2027-06-03', null, 'UTC'], '2027-06-05T00:00:00.000Z'], ['a trip in two years: a year', ['2029-06-03', null, 'UTC'], '2028-01-01T00:00:00.000Z'], ['no days: a year', [null, null, null], '2028-01-01T00:00:00.000Z']]) { r = await until(...a); ok('ends: ' + n, r === want, r) }
ok('days without a zone: no end can be known, so none works', (await one("select trip_invite_until(now(),current_date,null,null) u")).u === null);
w = await world('current_date+5', 'current_date+7', null); ok('no zone: the crew is asked for it', (await inv(2, w.crew)).problem === 'zone'); await as(2, "set_trip_place($1,null,'Asia/Tokyo')", w.trip); i = await inv(2, w.crew); ok('with it, it works', !!(await as(9, 'open_invite($1)', i.token)));
await as(24, "ask_to_join($1,false,'TwentyFour')", i.token); i = await inv(2, w.crew); await as(2, "update_trip($1,'T',current_date-9,current_date-4,false)", w.trip);
ok('new days count at once: over', await as(9, 'open_invite($1)', i.token) === null && (await as(9, "ask_to_join($1,false,'X')", i.token)).problem === 'gone' && (await as(24, 'my_requests()'))[0].state === 'expired' && (await inv(2, w.crew)).problem === 'over' && (await invitesOf(2, w)).find(x => x.id === i.id).state === 'expired');
await as(2, "update_trip($1,'T',current_date+1,null,false)", w.trip); ok('and open again with later ones; nobody is let in without the organiser', !!(await as(9, 'open_invite($1)', i.token)) && (await one('select needs_ok n from trips where id=$1', w.trip)).n === true);
await root("update trip_invites set created_at=now()-interval '1 year 1 minute' where id=$1", [i.id]); ok('after a year: over', await as(9, 'open_invite($1)', i.token) === null);
r = await as(5, "create_trip('Kid trip',null,null,false,'K')"); r = (await one('select t.status,c.id,c.family_id from trips t join trip_crews c on c.trip_id=t.id where t.id=$1', r)); ok('a member starts only a trip of the family, and it waits', r.status === 'waiting' && r.family_id === F && (await inv(1, r.id)).problem === 'waiting');
await root(`insert into family_members values('${id(50)}','${id(5)}','owner')`); r = await as(5, "create_trip('Kid trip 2',null,null,false,'K')"); ok('also when somebody is a member here and a grown-up elsewhere', (await one('select status s from trips where id=$1', r)).s === 'waiting' && (await one('select trip_grown_up($1) g', id(5))).g === false);

// ---- 14. The same nothing for everything that does not work ----
w = await world(); i = await inv(2, w.crew); const wrong = { 'a wrong one': 'a'.repeat(32), 'a part': i.token.slice(1), 'nothing': '', 'null': null, 'its fingerprint': (await one('select token_hash h from trip_invites where id=$1', i.id)).h, 'a pattern': '%'.repeat(32) };
for (const [n, t] of Object.entries(wrong)) ok('nothing and "gone": ' + n, await as(null, 'open_invite($1)', t) === null && await as(9, 'open_invite($1)', t) === null && same(await as(9, "ask_to_join($1,false,'X')", t), { problem: 'gone' }));

// ---- 15. Pages that are still open ----
const link = (await root(`insert into trip_links(crew_id) values('${w.crew}') returning token`))[0].token;
ok('an old link lets nobody in and tells nothing', await as(null, 'open_trip_invite($1)', link) === null && await as(9, 'open_trip_invite($1)', link) === null && (await as(9, "join_trip($1,'me','X')", link)).includes('Open the link again to update the app') && await as(2, 'new_trip_link($1)', w.crew) === null);
ok('no list of trips carries a token', !/"token"/.test(JSON.stringify(await as(2, 'my_trips()'))) && !(await root("select 1 from trip_crews c join trip_links l on l.crew_id=c.id where c.name='Two' and c.id<>$1", [w.crew])).length);

// ---- 16. A shared walk ----
await D.db.exec('reset role'); const walk = await as(1, 'create_family_route($1,$2)', F, 'Walk'); await as(1, 'replace_family_route_stops($1,$2::jsonb)', walk, [{ position: 0, name: 'A', address: 'B', latitude: 50, longitude: 14 }]); const stop = (await one('select id from route_stops where route_id=$1', walk)).id;
let t = await as(1, `share_route($1,array['${stop}']::uuid[],'Hi')`, walk); ok('without a name unless wanted, also for the call of old pages', !('by' in await as(null, 'open_shared_walk($1)', t)));
await root("update route_shares set expires_at=now()+interval '3 days'"); const end = async () => +(await one('select expires_at e from route_shares where route_id=$1', walk)).e, e0 = await end();
ok('with a name; updating keeps link and end', await as(1, `share_route($1,array['${stop}']::uuid[],'Hi',' Olga ')`, walk) === t && (await as(null, 'open_shared_walk($1)', t)).by === 'Olga' && await end() === e0);
const t2 = await as(1, 'new_share_link($1)', walk); ok('a new link: a new year, the old one ends', t2 !== t && /^[0-9a-f]{32}$/.test(t2) && await as(null, 'open_shared_walk($1)', t) === null && !!(await as(null, 'open_shared_walk($1)', t2)) && await end() > e0 + 3e10);
ok('only for who may change the walk', refused(await as(5, 'new_share_link($1)', walk)) && refused(await as(9, 'new_share_link($1)', walk)) && refused(await as(null, 'new_share_link($1)', walk)));
await as(7, `share_route($1,array['${stop}']::uuid[],'','Zed')`, walk); await gone(7); ok('the name goes with the account, the link stays', !('by' in await as(null, 'open_shared_walk($1)', t2)) && !!(await as(null, 'open_shared_walk($1)', t2)));

// ---- 17. The way back, and forth again ----
w = await world(); i = await inv(2, w.crew); await as(25, "ask_to_join($1,false,'TwentyFive')", i.token); j = await inv(2, w.crew, 'crew'); await as(26, "ask_to_join($1,false,'TwentySix')", j.token); const open = await inv(2, w.crew);
for (const f of connect.BACK) await root(file(f)); // what the database looks like afterwards: rollback.mjs
ok('back: sent invitations are closed, the old functions work with the crews of now', refused(await as(9, 'open_invite($1)', open.token)) && refused(await inv(2, w.crew)) && /^[0-9a-f]{32}$/.test((await as(2, 'my_trips()')).find(x => x.id === w.trip).crews[0].token));
const oldLink = (await as(2, 'my_trips()')).find(x => x.id === w.trip).crews[0].token; ok('an old link asks, and the organiser answers', await as(27, "join_trip($1,'me','TwentySeven')", oldLink) === 'asking' && await as(2, 'answer_trip_person($1,$2,true)', w.crew, id(26)) === true);
ok('sharing a walk works, not for guests', await as(1, `share_route($1,array['${stop}']::uuid[],'Hi')`, walk) === t2 && refused(await as(null, `share_route($1,array['${stop}']::uuid[],'Hi')`, walk)));
await root(file('migrations/' + A)); await root(file('migrations/' + B)); ok('forth again: answers given in between are known, sent invitations open again', (await as(26, 'open_invite($1)', j.token)).state === 'approved' && (await as(25, 'open_invite($1)', i.token)).state === 'pending' && !!(await as(9, 'open_invite($1)', open.token)) && await as(9, 'open_trip_invite($1)', oldLink) === null);
process.exit();
