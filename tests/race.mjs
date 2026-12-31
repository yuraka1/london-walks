// Several people at the same moment. The database of the other tests has one connection, so this one starts a real PostgreSQL
// for itself, in a new folder and without a network port, and takes it away afterwards. Without PostgreSQL on the computer it is skipped, in GitHub it fails.
import { spawn, spawnSync } from 'node:child_process';
import { readFileSync, readdirSync, existsSync, mkdtempSync, chownSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : ' ' + JSON.stringify(x))); if (!c) process.exitCode = 1 };
const base = '/usr/lib/postgresql', bin = existsSync(base) && readdirSync(base).sort((a, b) => b - a).map(v => join(base, v, 'bin')).find(d => existsSync(join(d, 'initdb')));
if (!bin) { console.log((process.env.CI ? 'FAIL' : 'SKIP') + ' no PostgreSQL on this computer'); process.exit(process.env.CI ? 1 : 0) }
const dir = mkdtempSync(join(tmpdir(), 'lw-pg-')), data = join(dir, 'data'), who = {};
if (process.getuid() === 0) { const [, , u, g] = readFileSync('/etc/passwd', 'utf8').split('\n').find(l => l.startsWith('postgres:')).split(':'); who.uid = +u; who.gid = +g; chownSync(dir, +u, +g) } // it refuses to run as root
const tool = (n, ...a) => { const r = spawnSync(join(bin, n), a, { ...who, cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }); if (r.status) throw new Error(n + ': ' + r.stderr) };
const flags = ['-X', '-q', '-A', '-t', '-h', dir, '-U', 'postgres', '-d', 'postgres'];
const sql = (text, strict = true) => new Promise(done => { const p = spawn(join(bin, 'psql'), [...flags, ...(strict ? ['-v', 'ON_ERROR_STOP=1'] : [])], { ...who, cwd: dir }); let out = '', err = ''; p.stdout.on('data', d => out += d); p.stderr.on('data', d => err += d);
  p.on('close', () => { if (strict && err.includes('ERROR')) { console.log('FAIL ' + err.slice(0, 600)); process.exitCode = 1 } done(strict ? out.trim() : (out.trim() + ' ' + (err.match(/ERROR: .*/g) || []).join(' ')).trim()) }); p.stdin.end(text) });
try {
  tool('initdb', '-D', data, '-U', 'postgres', '-A', 'trust', '--no-sync');
  tool('pg_ctl', '-D', data, '-w', '-l', join(dir, 'log'), '-o', `-c listen_addresses='' -c unix_socket_directories='${dir}' -c fsync=off -c max_connections=60`, 'start');
  const S = new URL('../supabase/', import.meta.url), f = n => readFileSync(new URL(n, S), 'utf8');
  await sql(`create schema auth;create schema extensions;create role anon;create role authenticated;create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb default '{}');grant usage on schema auth to anon,authenticated;
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('t.u',true),'')::uuid$$;create function auth.jwt() returns jsonb language sql stable as $$select '{}'::jsonb$$;`);
  await sql(['schema.sql', 'family-collaboration.sql', 'fix-family-membership-check.sql', 'fix-route-insert-rls.sql', 'fix-routes-rls-recursion.sql'].map(n => f(n).replace(/^\s*\\.*$/gm, '')).join('\n') + "\nalter table public.route_stops add column if not exists priority text not null default 'desired';\n" + readdirSync(new URL('migrations/', S)).sort().map(n => f('migrations/' + n)).join('\n'));
  ok('every migration also runs in a real PostgreSQL', await sql("select to_regprocedure('public.ask_to_join(text,boolean,text)') is not null") === 't');

  const id = n => `${String(n).padStart(8, '0')}-0000-4000-8000-000000000000`;
  // All of them start at the same moment: each waits for the same time of the clock.
  const together = async list => { const at = (Date.now() + 260) / 1000; return Promise.all(list.map(([n, call]) => sql(`select set_config('t.u','${n ? id(n) : ''}',false)\\g /dev/null\n${n ? 'set role authenticated;' : ''}\nselect pg_sleep(greatest(0,${at}-extract(epoch from clock_timestamp())))\\g /dev/null\n${call};`, false))) };
  const as = async (n, call) => sql(`select set_config('t.u','${id(n)}',false)\\g /dev/null\nset role authenticated;\n${call};`);
  await sql(`insert into auth.users(id,email) select (lpad(n::text,8,'0')||'-0000-4000-8000-000000000000')::uuid,n||'@e.com' from generate_series(1,400) n`);
  const world = async () => { await sql(`update trips set created_by='${id(2)}'`); /* nobody may have more than 50 */ const trip = await as(1, "select create_trip('T',null,null,false,'One')"); return { trip, crew: await sql(`select id from trip_crews where trip_id='${trip}'`) } };
  const invite = async (n, crew, kind) => JSON.parse(await as(n, `select make_invites('${crew}','${kind}','[{}]')`)).invites[0].token;
  const seen = [], count = async s => +(await sql('select count(*) from ' + s)), ask = (t, x = 'X') => `select ask_to_join('${t}',false,'${x}')`;
  let person = 100, good = true, bad = []; const watch = r => { seen.push(...r); return r }, check = (c, x) => { if (!c) { good = false; bad.push(x) } }, tell = n => { ok(n, good, bad); good = true; bad = [] };

  for (let i = 0; i < 4; i++) { const w = await world(), t = await invite(1, w.crew, 'new'), r = watch(await together(Array.from({ length: 8 }, () => [person++, ask(t)]))); check(r.filter(x => x.includes('pending')).length === 1 && r.filter(x => x.includes('gone')).length === 7 && await count(`trip_requests where trip_id='${w.trip}'`) === 1, r) }
  tell('eight people with one invitation: one request, seven times "gone"');
  for (let i = 0; i < 4; i++) { const w = await world(), a = await invite(1, w.crew, 'new'), b = await invite(1, w.crew, 'crew'), n = person++, r = watch(await together([[n, ask(a)], [n, ask(b)], [n, ask(a)], [n, ask(b)]])); check(await count(`trip_requests where trip_id='${w.trip}'`) === 1 && await count(`trip_invites where trip_id='${w.trip}' and used_at is not null`) === 1 && r.every(x => x.includes('pending')), r) }
  tell('one person, two invitations, four taps: one request, the other invitation stays unused');
  for (let i = 0; i < 4; i++) { const w = await world(), t = await invite(1, w.crew, 'new'), n = person++, r = watch(await together([[n, ask(t)], [1, `select revoke_trip_invites('${w.trip}')`]])); const asked = await count(`trip_requests where trip_id='${w.trip}'`), off = await count(`trip_invites where trip_id='${w.trip}' and revoked_at is not null`); check(asked + off === 1, [r, asked, off]) }
  tell('asked and turned off at once: one of the two, never both');
  { const w = await world(), r = watch(await together(Array.from({ length: 6 }, () => [1, `select make_invites('${w.crew}','new','[{},{},{},{},{}]') ? 'invites'`]))); ok('thirty invitations at once: twenty and no more', await count(`trip_invites where trip_id='${w.trip}'`) === 20 && r.filter(x => x === 't').length === 4, r) }

  // A second crew in the trip with the people n, n+1, ... who came in one after the other.
  const crew = async (w, many) => { const first = person; person += many; const c = await sql(`begin;insert into trip_crews(trip_id,name,status,created_by) values('${w.trip}','C','in','${id(first)}') returning id;
    insert into trip_people(trip_id,user_id,crew_id,in_since) select '${w.trip}',(lpad(n::text,8,'0')||'-0000-4000-8000-000000000000')::uuid,(select id from trip_crews where trip_id='${w.trip}' and created_by='${id(first)}'),timestamptz '2026-01-01'+n*interval '1 day' from generate_series(${first},${first + many - 1}) n;commit`); return { c, first } };
  const captain = c => sql(`select captain from trip_crews where id='${c}'`);
  for (let i = 0; i < 6; i++) { const w = await world(), { c, first } = await crew(w, 4), r = watch(await together([0, 1, 2].map(k => [first + k, `select leave_trip('${w.trip}')`]))); check(await captain(c) === id(first + 3), [r, await captain(c)]) }
  tell('the captain and the two next leave at once: the fourth is captain');
  for (let i = 0; i < 6; i++) { const w = await world(), { c, first } = await crew(w, 4), all = [0, 1, 2].map(k => [null, `delete from auth.users where id='${id(first + k)}'`]), r = watch(await together(all));
    check(r.every(x => !x) && await captain(c) === id(first + 3) && await count(`auth.users where id in ('${id(first)}','${id(first + 1)}','${id(first + 2)}')`) === 0, [r, await captain(c)]) }
  tell('three accounts of a crew deleted at once: all three are gone, the fourth is captain, nobody needed a second try');
  // The order itself: while somebody holds the trip, the deletion of an account waits for it and has not touched the crew yet.
  for (const [way, who] of [['in the crew', 1], ['who made the crew and left it', 0]]) { const w = await world(), { c, first } = await crew(w, 3); if (!who) await as(first, `select leave_trip('${w.trip}')`);
    const holder = sql(`begin;select 1 from trips where id='${w.trip}' for no key update\\g /dev/null\nselect pg_sleep(1.5)\\g /dev/null\ncommit`); await new Promise(r => setTimeout(r, 300)); const going = sql(`delete from auth.users where id='${id(first + who)}'`); await new Promise(r => setTimeout(r, 400));
    const waits = await count("pg_stat_activity where wait_event_type='Lock' and query like 'delete from auth.users%'"), free = await sql(`select id from trip_crews where id='${c}' for update nowait`, false); await Promise.all([holder, going]); check(waits === 1 && free === c && await count(`auth.users where id='${id(first + who)}'`) === 0, [way, waits, free]) }
  tell('deleting an account, of somebody in the crew or of whoever made it: first the trip, then the crew');
  // Everything at the same moment: the captain goes, in one of two ways, while invitations are made, used and turned off.
  const calm = r => !r.some(x => /deadlock|duplicate key|could not|violates/.test(x)), fine = async (w, c) => await count(`trip_crews k where trip_id='${w.trip}' and family_id is null and not exists(select 1 from trip_people p where p.crew_id=k.id and p.user_id=k.captain and p.status='in')`) === 0
    && await count(`trip_invites where trip_id='${w.trip}' and used_at is null and revoked_at is null and crew_id is null`) === 0 && await count(`trip_people where crew_id='${c}' and can_invite_by is not null and can_invite_by<>(select captain from trip_crews where id='${c}')`) === 0;
  for (const [how, go] of [['leaves', (n, w) => [n, `select leave_trip('${w.trip}')`]], ['deletes the account', n => [null, `delete from auth.users where id='${id(n)}'`]]]) {
    for (let i = 0; i < 6; i++) { const w = await world(), { c, first } = await crew(w, 4); await as(first, `select set_can_invite('${c}','${id(first + 2)}',true)`); const a = JSON.parse(await as(first, `select make_invites('${c}','crew','[{},{}]')`)).invites, n = person++;
      const r = watch(await together([go(first, w), [first, `select make_invites('${c}','new','[{}]') ? 'invites'`], [first + 2, `select make_invites('${c}','new','[{}]') ? 'invites'`], [first, `select revoke_invite('${a[0].id}')`], [1, `select revoke_trip_invites('${w.trip}')`], [n, ask(a[1].token)], [first + 1, `select confirm_invite_delegates('${c}')`]]));
      check(calm(r) && await fine(w, c) && await captain(c) === id(first + 1), [r, await captain(c)]) }
    tell(`the captain ${how} while inviting, an allowed person invites, invitations are used and turned off, the next one confirms`);
    for (let i = 0; i < 6; i++) { const w = await world(), { c, first } = await crew(w, 3), t = JSON.parse(await as(first, `select make_invites('${c}','crew','[{}]')`)).invites[0], n = person++;
      const r = watch(await together([go(first, w), go(first + 1, w), [first + 1, `select make_invites('${c}','new','[{}]') ? 'invites'`], [n, ask(t.token)], [null, `delete from auth.users where id='${id(n)}'`], [1, `select revoke_invite('${t.id}')`]]));
      check(calm(r) && await fine(w, c) && await captain(c) === id(first + 2), [r, await captain(c)]) }
    tell(`the captain and the next one: both at once ${how}, and the one who asks deletes the account too`);
  }
  for (let i = 0; i < 6; i++) { const w = await world(), { c, first } = await crew(w, 4); watch(await together([[first + 2, `select leave_trip('${w.trip}')`], [first, `select set_can_invite('${c}','${id(first + 2)}',true)`], [first, `select confirm_invite_delegates('${c}')`], [first + 3, `select leave_trip('${w.trip}')`]])); check(await count(`trip_people where crew_id='${c}'`) === 2, w) }
  tell('people leave while the captain allows them to invite');
  for (let i = 0; i < 4; i++) { const w = await world(), { c, first } = await crew(w, 3), t = await invite(first, c, 'crew'), n = person++, r = watch(await together([...[0, 1, 2].map(k => [first + k, `select leave_trip('${w.trip}')`]), [n, ask(t)]])); check(await count(`trip_crews where id='${c}'`) === 0 && await count(`trip_people where user_id='${id(n)}'`) === 0 && await count(`trip_requests where trip_id='${w.trip}' and state='pending'`) === 0 && await count(`trip_invites where trip_id='${w.trip}' and used_at is null and revoked_at is null`) === 0, r) }
  tell('all leave while somebody asks to join them: no crew, no open invitation, nobody left waiting');
  for (let i = 0; i < 6; i++) { const w = await world(), { c, first } = await crew(w, 1), n = person++; await as(n, ask(await invite(first, c, 'crew'))); const r = watch(await together([[first, `select leave_trip('${w.trip}')`], [1, `select answer_trip_person('${c}','${id(n)}',true)`]])); const now = await captain(c); check(now === '' ? await count(`trip_people where user_id='${id(n)}'`) === 0 : now === id(n), [r, now]) }
  tell('the last one leaves while the organiser says yes to the next: either no crew or a crew with its captain');
  for (let i = 0; i < 4; i++) { const w = await world(), { c, first } = await crew(w, 3); await as(first, `select set_can_invite('${c}','${id(first + 2)}',true)`); const r = watch(await together([[first, `select leave_trip('${w.trip}')`], [first + 2, `select make_invites('${c}','new','[{}]') ? 'invites'`]])); check(await captain(c) === id(first + 1) && !(await sql(`select can_invite_by from trip_people where user_id='${id(first + 2)}'`)) && (await together([[first + 2, `select make_invites('${c}','new','[{}]')`]]))[0].includes('ERROR'), r) }
  tell('the captain leaves while an allowed person invites: afterwards that person is stopped');
  for (const f0 of ['rollback/20270101_invites.sql', 'migrations/20261227003900_trips_and_crews.sql', 'migrations/20261231100000_links_expire.sql', 'migrations/20270101100000_trip_place_and_captain.sql', 'migrations/20270101110000_trip_invites.sql']) await sql(f(f0));
  ok('the whole way back, and forth again, also runs in a real PostgreSQL with these trips in it', await sql("select to_regprocedure('public.share_route(uuid,uuid[],text,text)') is not null and to_regprocedure('public.share_route(uuid,uuid[],text)') is null") === 't');
  ok('nobody has waited for each other for ever', !seen.some(x => /deadlock|duplicate key|could not/.test(x)), seen.filter(x => /deadlock|duplicate key|could not/.test(x)));
  ok('no ordinary crew without a captain who is in it', await count("trip_crews c where family_id is null and status='in' and not exists(select 1 from trip_people p where p.crew_id=c.id and p.user_id=c.captain and p.status='in')") === 0);
  // The demo of earnings (supabase/trial, not a migration): the same event from many sides, and more refunds than there is money.
  await sql(['schema', 'audio', 'tours', 'guides', 'earnings', 'earnings-demo'].map(n => f(`trial/${n}.sql`)).join('\n')); const demo = o => [null, `select demo_event('${JSON.stringify(o)}'::jsonb)->>'outcome'`], heard = k => ({ key: k, kind: 'listen', at: '2026-10-20T10:00:00Z', tour: 'e0000000-0000-4000-8000-000000000034', content: 'e0000000-0000-4000-8000-000000000014', listener: k, funded: 'purchase', captured: true, gross: 1000000 });
  for (let i = 0; i < 4; i++) { const r = watch(await together(Array.from({ length: 10 }, () => demo(heard('at-once-' + i))))); check(r.every(x => x === 'counted') && await count(`demo_events where key='at-once-${i}'`) === 1 && await count(`demo_entries n join demo_events e on e.id=n.event_id where e.key='at-once-${i}'`) === 2, r) }
  tell('the same paid listening told ten times at once: one event, one row for each of the two guides');
  for (let i = 0; i < 4; i++) { const r = watch(await together(Array.from({ length: 6 }, (_, j) => demo({ key: `back-${i}-${j}`, kind: 'refund', at: '2026-11-01T00:00:00Z', of: 'at-once-' + i, gross: 400000 })))); const left = +await sql(`select sum(n.amount) from demo_entries n join demo_events e on e.id=n.event_id where e.key='at-once-${i}' or e.of_key='at-once-${i}'`); check(r.filter(x => x === 'counted').length === 2 && r.filter(x => x === 'held').length === 4 && left === 70000, [r, left]) }
  tell('six refunds at once, each of forty percent: two fit, four are held, and a fifth of the earning is left');
  for (let i = 0; i < 4; i++) { const k = 'same-person-' + i, r = watch(await together(Array.from({ length: 5 }, (_, j) => demo({ ...heard(k + '-' + j), listener: k })))); check(r.filter(x => x === 'counted').length === 1 && r.filter(x => x === 'refused').length === 4, r) }
  tell('one person, five payments for the same story at once: one earns');
} catch (e) { console.log('FAIL ' + e.message); process.exitCode = 1 } finally {
  if (existsSync(join(data, 'postmaster.pid'))) spawnSync(join(bin, 'pg_ctl'), ['-D', data, '-m', 'immediate', 'stop'], { ...who, cwd: dir });
  rmSync(dir, { recursive: true, force: true });
}
