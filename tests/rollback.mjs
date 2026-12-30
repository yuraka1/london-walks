// The whole way back from the invitations, as docs/RUNBOOK.md gives it: three files one after the other, and then the page of before.
// The database afterwards against the one before the two migrations. The page of before is tried on it by the tests of its screens:
// all.mjs runs seven of them a second time with LW_DB=back. Trips that are under way at that moment: section 17 of invites.mjs.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : ' ' + JSON.stringify(x)).slice(0, 3000)); if (!c) process.exitCode = 1 };
const connect = createRequire(import.meta.url)('./db.js'), file = f => readFileSync(new URL('../supabase/' + f, import.meta.url), 'utf8');
const A = '20270101100000_trip_place_and_captain.sql', B = '20270101110000_trip_invites.sql';

// Everything the database knows about itself: text and rights of functions, rights, policies and rules of tables and columns.
const acl = a => (a || '').replace(/[{}]/g, '').split(',').sort().join();
const all = async D => { await D.db.exec('reset role'); const o = {}, q = async (kind, sql) => { for (const r of (await D.db.query(sql)).rows) { const { n, acl: a, ...rest } = r; o[kind + ' ' + n] = JSON.stringify({ ...rest, acl: acl(a) }) } };
  await q('function', "select p.oid::regprocedure::text n,prosrc,prosecdef,provolatile,proconfig::text,pg_get_function_arguments(p.oid) args,pg_get_function_result(p.oid) result,proowner::regrole::text,proacl::text acl from pg_proc p where pronamespace='public'::regnamespace");
  await q('table', "select relname n,relrowsecurity,relforcerowsecurity,relowner::regrole::text,relacl::text acl from pg_class where relnamespace='public'::regnamespace and relkind='r'");
  await q('policy', "select tablename||'.'||policyname n,permissive,roles::text,cmd,qual,with_check from pg_policies where schemaname='public'");
  await q('column', "select c.relname||'.'||attname n,format_type(atttypid,atttypmod) type,attnotnull,pg_get_expr(d.adbin,d.adrelid) def,attacl::text acl from pg_attribute a join pg_class c on c.oid=attrelid left join pg_attrdef d on d.adrelid=attrelid and d.adnum=attnum where c.relnamespace='public'::regnamespace and c.relkind='r' and attnum>0 and not attisdropped");
  await q('rule', "select conrelid::regclass::text||'.'||conname n,pg_get_constraintdef(oid) def from pg_constraint where connamespace='public'::regnamespace and conrelid<>0 and contype<>'n'");
  await q('trigger', "select tgrelid::regclass::text||'.'||tgname n,pg_get_triggerdef(oid) def,tgenabled from pg_trigger where not tgisinternal");
  await q('index', "select indexname n,indexdef from pg_indexes where schemaname='public'");
  return o };
const D = await connect({ before: A }), was = await all(D); await D.db.exec('reset role');
for (const f of ['migrations/' + A, 'migrations/' + B]) await D.db.exec(file(f)); const between = await all(D);
const first = await (async () => { await D.db.exec('reset role'); await D.db.exec(file(connect.BACK[0])); return all(D) })(); for (const f of connect.BACK.slice(1)) await D.db.exec(file(f)); const is = await all(D);
const kinds = o => Object.keys(o).reduce((m, k) => (m[k.split(' ')[0]] = (m[k.split(' ')[0]] || 0) + 1, m), {}), changed = kind => Object.keys(was).filter(k => k.startsWith(kind + ' ') && was[k] !== is[k]), extra = kind => Object.keys(is).filter(k => k.startsWith(kind + ' ') && !(k in was));
console.log('compared: ' + JSON.stringify(kinds(was)));
ok('the comparison sees something', kinds(was).function > 90 && kinds(was).table > 35 && kinds(was).policy > 20 && Object.keys(was).some(k => between[k] !== was[k]));
ok('the first file alone is not the way back: old functions are still the new ones', Object.keys(was).some(k => k.startsWith('function ') && first[k] !== was[k]));
for (const k of ['function', 'table', 'policy', 'index', 'trigger']) ok(`every ${k} of before is as it was${k === 'function' ? ': text, rights, owner, parameters' : k === 'table' ? ': rights, row level security' : ''}`, !changed(k).length, changed(k).map(x => [x, was[x], is[x]]));
ok('columns: only created_by of a crew differs, it may be empty', changed('column').join() === 'column trip_crews.created_by' && JSON.parse(is['column trip_crews.created_by']).attnotnull === false, changed('column'));
ok('rules of tables: only that a crew does not go with the account of who made it', changed('rule').join() === 'rule trip_crews.trip_crews_created_by_fkey' && is['rule trip_crews.trip_crews_created_by_fkey'].includes('ON DELETE SET NULL'), changed('rule'));
ok('what stays is known: tables', extra('table').sort().join() === 'table trip_invites,table trip_requests,table trip_requests_hidden', extra('table')); ok('what stays is known: no policy', !extra('policy').length);
ok('what stays is known: triggers', extra('trigger').map(k => k.split('.').at(-1)).sort().join() === 'forget_shown_name,forget_shown_name,trip_account_goes,trip_captain_is_there,trip_captain_is_there,trip_captain_left,trip_crew_comes_in,trip_crew_ends,trip_crew_forgets_name,trip_first_captain,trip_person_in_since,trip_request_goes', extra('trigger'));
const open = k => /anon|authenticated|"=|,=/.test(JSON.parse(is[k]).acl) || JSON.parse(is[k]).acl === '';
ok('nothing that is new can be called or read', extra('function').length > 25 && ![...extra('function'), ...extra('table')].some(open), [...extra('function'), ...extra('table')].filter(open));

// ---- Supabase opens every new function and table to everybody unless a file says no: so again with its defaults ----
const E = await connect({ before: A }); await E.db.exec('reset role'); const had = await all(E); await E.db.exec('grant usage on schema auth to anon; alter default privileges in schema public grant execute on functions to anon, authenticated; alter default privileges in schema public grant all on tables to anon, authenticated');
for (const f of ['migrations/' + A, 'migrations/' + B]) await E.db.exec(file(f));
const to = (o, role) => Object.keys(o).filter(k => /^(function|table) /.test(k) && !(k in had) && JSON.parse(o[k]).acl.split(',').some(x => x.startsWith(role + '=') || x.startsWith('='))).map(k => k.replace('function ', '').split('(')[0]).sort().join(' ');
let now = await all(E); ok('forth, with the defaults of Supabase: guests get one new function', to(now, 'anon') === 'open_invite', to(now, 'anon'));
ok('signed-in people get these and no table', to(now, 'authenticated') === 'ask_to_join confirm_invite_delegates hide_request make_invites my_requests my_trip_invites new_share_link open_invite revoke_invite revoke_trip_invites set_can_invite set_trip_place set_trip_preview share_route', to(now, 'authenticated'));
for (const f of connect.BACK) await E.db.exec(file(f)); now = await all(E); ok('and back, with the same defaults: nothing new is open, the old is as it was', to(now, 'anon') === '' && to(now, 'authenticated') === '' && Object.keys(had).filter(k => /^(function|table|policy) /.test(k)).every(k => had[k] === now[k]), [to(now, 'anon'), to(now, 'authenticated'), Object.keys(had).filter(k => /^(function|table|policy) /.test(k) && had[k] !== now[k])]);
process.exit();
