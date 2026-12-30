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
const people = async () => { for (let n = 2; n < 60; n++) await root('insert into auth.users values($1,$2) on conflict do nothing', [id(n), `p${n}@e.com`]);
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
  const c = (await root(`insert into trip_crews(trip_id,name,status,created_by) values('${trip}','C','in','${id(parseInt(who[0]))}') returning id`))[0].id;
  let day = 0; for (const w of who) { const n = parseInt(w); if (/c/.test(w)) await root(`insert into family_members values('${fam}','${id(n)}','member') on conflict do nothing`);
    await root(`insert into trip_people(trip_id,user_id,crew_id,status,in_since) values('${trip}','${id(n)}','${c}','${/a/.test(w) ? 'asking' : 'in'}',${/a/.test(w) ? 'null' : `timestamptz '2026-01-01' + interval '${/=/.test(w) ? day : ++day} days'`})`) }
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
ok('family crews have no such list', refused(await as(1, 'set_can_invite($1,$2,true)', famCrew, id(7))));

// ---- 4. Place and zone ----
const placed = await as(2, "create_trip('Prague','2027-03-27','2027-03-28',false,'Us')");
ok('only the organiser says where', refused(await as(3, "set_trip_place($1,'Prague','Europe/Prague')", placed)) && refused(await as(null, "set_trip_place($1,'Prague','Europe/Prague')", placed)) && refused(await as(3, 'set_trip_preview($1,true,true)', placed)));
ok('a zone the database knows', await as(2, "set_trip_place($1,'  Prague ','Europe/Prague')", placed) === true && (await root('select city,time_zone,preview_title,preview_city from trips where id=$1', [placed])).every(t => t.city === 'Prague' && t.time_zone === 'Europe/Prague' && !t.preview_title && !t.preview_city));
for (const z of ['Europe/Nowhere', 'localtime', 'CET', 'posix/Europe/Prague', '+02', "x'; drop table trips"]) ok('not a zone: ' + z, refused(await as(2, "set_trip_place($1,'Prague',$2)", placed, z)));
process.exit();
