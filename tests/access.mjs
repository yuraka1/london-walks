// Who may read and change what in the database. The database is built from supabase/, every request runs with the role and
// the identity it would have through the API. All people and places are invented.
import { createRequire } from 'node:module';
import { readdirSync, readFileSync } from 'node:fs';
const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : ' ' + JSON.stringify(x))); if (!c) process.exitCode = 1 };
const D = await createRequire(import.meta.url)('./db.js')(), WORD = 'Zebrafinch'; // stands in every text of the first family
const MUM = '11111111-1111-4111-8111-111111111111', KID = '33333333-3333-4333-8333-333333333333', AUNT = '44444444-4444-4444-8444-444444444444',
  FRIEND = '55555555-5555-4555-8555-555555555555', OTHER = '66666666-6666-4666-8666-666666666666', NOBODY = '77777777-7777-4777-8777-777777777777', ASKER = '88888888-8888-4888-8888-888888888888';
const MAIL = { [MUM]: 'mum@e.com', [KID]: 'kid@e.com', [AUNT]: 'aunt@e.com', [FRIEND]: 'friend@e.com', [OTHER]: 'other@e.com', [NOBODY]: 'nobody@e.com', [ASKER]: 'asker@e.com' };
await D.db.exec(`reset role; grant usage on schema auth to anon;
 create or replace function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('t.u',true),'')::uuid$$;
 create or replace function auth.jwt() returns jsonb language sql stable as $$select jsonb_build_object('email',current_setting('t.e',true))$$;
 update auth.users set email='mum@e.com'; insert into auth.users values ${Object.entries(MAIL).slice(1).map(([id, m]) => `('${id}','${m}')`).join()};
 update families set name='${WORD} family'; insert into family_members values('${D.fam}','${KID}','member'),('${D.fam}','${AUNT}','admin');
 insert into profiles(user_id,email,display_name) select id,email,case when id in ('${MUM}','${KID}','${AUNT}') then '${WORD} '||split_part(email,'@',1) else split_part(email,'@',1) end from auth.users on conflict(user_id) do update set display_name=excluded.display_name`);
const root = async (s, p) => { await D.db.exec('reset role'); return p ? (await D.db.query(s, p)).rows : (await D.db.exec(s)).at(-1).rows };
// As a person (null: not signed in). Gives the rows, or the words of the refusal.
const as = async (who, s, p) => {
  await D.db.exec(`reset role; select set_config('t.u','${who || ''}',false),set_config('t.e','${MAIL[who] || ''}',false); set role ${who ? 'authenticated' : 'anon'}`);
  try { return (await D.db.query(s, p)).rows } catch (e) { return 'ERR ' + e.message } finally { await D.db.exec('reset role') }
};
const one = async (who, f, ...a) => { const r = await as(who, `select ${f} v`, a.map(x => x && typeof x === 'object' && !Array.isArray(x) ? JSON.stringify(x) : x)); return typeof r === 'string' ? r : r[0].v };
const refused = r => typeof r === 'string' && r.startsWith('ERR ');

// ---- the things of the first family ----
const route = await one(MUM, 'create_family_route($1,$2)', D.fam, WORD + ' walk');
await one(MUM, 'replace_family_route_stops($1,$2::jsonb)', route, JSON.stringify([0, 1].map(i => ({ position: i, name: WORD + ' stop ' + i, address: WORD + ' street', latitude: 50, longitude: 14, notes: WORD + ' note', visit_minutes: 30 }))));
const stops = (await root('select id from route_stops order by position')).map(r => r.id);
await one(MUM, 'replace_route_day_plan($1,$2::jsonb)', route, JSON.stringify([{ day_number: 1, title: WORD, stops: [{ stop_id: stops[0], position: 0 }] }]));
await one(MUM, 'save_route_guide($1,$2,$3::jsonb)', route, WORD, { place: WORD });
await as(KID, 'insert into route_suggestions(route_id,proposed_by,suggestion_type,title) values($1,$2,$3,$4)', [route, KID, 'add', WORD]);
await as(MUM, 'insert into family_ideas(family_id,proposed_by,title) values($1,$2,$3)', [D.fam, MUM, WORD]);
await root(`insert into family_idea_votes(idea_id,user_id) select id,'${MUM}' from family_ideas`);
const walkLink = await one(MUM, 'share_route($1,$2::uuid[],$3)', route, stops, WORD);
const trip = await one(MUM, "create_trip($1,current_date+5,current_date+7,true,$2)", WORD + ' trip', WORD + ' crew');
const crew = (await root('select id from trip_crews'))[0].id, invitation = async (label = WORD) => (await one(MUM, "make_invites($1,'new',$2::jsonb)", crew, JSON.stringify([{ label, shown_name: WORD }]))).invites[0];
await one(MUM, "set_trip_place($1,$2,'Europe/Prague')", trip, WORD);
await one(ASKER, 'ask_to_join($1,false,$2)', (await invitation()).token, WORD + ' asker'); const invite = await invitation();
await one(MUM, 'save_trip_plan($1,0,$2::jsonb)', trip, JSON.stringify([{ name: WORD + ' tower', address: WORD, lat: 50, lon: 14, day: 1 }]));
await one(MUM, 'add_own_trip_stop($1,$2::jsonb)', trip, { name: WORD + ' secret stop', lat: 50, lon: 14 });
await one(MUM, 'add_trip_wish($1,$2)', trip, WORD + ' wish');
await one(MUM, 'add_trip_away($1,$2::jsonb)', trip, { from: '10:00', to: '11:00', place: WORD + ' hotel', lat: 50, lon: 14 });
await one(MUM, 'say_trip_end($1,1,$2,$3)', trip, 'place', WORD + ' station');
await one(MUM, 'say_crew_people($1,$2::jsonb)', trip, JSON.stringify([{ type: 'adult', count: 2 }]));
await one(MUM, 'save_trip_guide($1,$2,$3::jsonb)', trip, `${WORD} tower|${WORD}`, { place: WORD });
const TICKET = '99999999-9999-4999-8999-999999999991', PICTURE = Buffer.from(WORD.repeat(4)).toString('base64');
await one(MUM, "add_walk_ticket($1,$2,$2,$2,'[]','{}',$3,'all',null,$4,null)", TICKET, WORD, PICTURE, trip);
const meet = await one(MUM, 'call_meet(null,50,14,5,$1)', WORD + ' door');
await one(KID, "answer_meet($1,'coming')", meet);
await one(MUM, 'save_push_device($1,$2,$3)', 'https://web.push.apple.com/' + WORD, 'p'.repeat(87), 'a'.repeat(22));
await one(MUM, "save_leave_reminder(now()+interval '1 day',$1,$1)", WORD);
await one(MUM, 'create_family_invite($1,$2)', D.fam, WORD.toLowerCase() + '@e.com');
await root('insert into push_keys(public_key,private_key) values($1,$2) on conflict do nothing', ['public', JSON.stringify({ d: WORD })]);
await root('insert into route_track_sessions(route_id,user_id) values($1,$2)', [route, MUM]);
const child = await one(MUM, "add_child($1,$2,'8to12')", D.fam, WORD), childIdea = await one(null, 'add_child_idea($1,$2)', child.token, WORD + ' of the child');
const other = await one(OTHER, 'create_family($1)', 'Another family');
const ids = Object.fromEntries((await root("select 'wish' k,id from trip_wishes union all select 'away',id from trip_away union all select 'stop',id from trip_stops where crew_id is null union all select 'own',id from trip_stops where crew_id is not null union all select 'idea',id from family_ideas where child_id is null union all select 'invite',id from family_invites")).map(r => [r.k, r.id]));
ok('everything the family has is there', [route, trip, crew, meet, ids.wish, ids.away, ids.stop, ids.own, ids.idea, ids.invite].every(x => /^[0-9a-f-]{36}$/.test(x)) && walkLink?.length === 32 && !refused(walkLink), [route, trip, crew, meet, ids, walkLink]);

// ---- 1. rights on the tables: exactly these, so a new table or a wider right has to be written here first ----
const CLOSED = ['age_reviewers', 'ai_runs', 'app_admins', 'app_secret', 'app_settings', 'app_testers', 'audio_fragments', 'audio_versions', 'count_days', 'count_events', 'count_tries', 'creator_terms', 'creators', 'guest_passes', 'guide_access', 'guide_content', 'guide_history', 'guide_places', 'guide_recommendations', 'guide_tour_parts', 'guide_tours', 'itinerary_proposals', 'leave_reminders', 'meet_answers', 'meets', 'place_guides', 'places', 'places_usage', 'places_usage_people', 'planner_settings', 'planner_uses', 'push_devices', 'push_keys', 'route_track_points', 'route_track_sessions', 'route_versions', 'route_visit_events', 'saved_walks',
  'trip_away', 'trip_crews', 'trip_ends', 'trip_guides', 'trip_invites', 'trip_links', 'trip_people', 'trip_requests', 'trip_requests_hidden', 'trip_stops', 'trip_wish_votes', 'trip_wishes', 'trips', 'walk_tickets'];
const OPEN = { child_links: 'SELECT', families: 'SELECT', family_idea_votes: 'SELECT DELETE', family_ideas: 'SELECT DELETE', family_invites: 'SELECT', family_members: 'SELECT', profiles: 'SELECT', route_access: 'SELECT INSERT UPDATE DELETE', route_day_stops: 'SELECT INSERT UPDATE DELETE',
  route_days: 'SELECT INSERT UPDATE DELETE', route_guides: 'SELECT', route_plans: 'SELECT INSERT UPDATE', route_shares: 'SELECT DELETE', route_stops: 'SELECT INSERT UPDATE DELETE', route_suggestions: 'SELECT INSERT UPDATE', routes: 'SELECT INSERT UPDATE' };
const tables = await root(`select relname n,relrowsecurity rls,(select count(*)::int from pg_policy where polrelid=c.oid) policies,
  (select string_agg(x,' ' order by i) from unnest(array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER','MAINTAIN']) with ordinality u(x,i) where has_table_privilege('authenticated',c.oid,x) or relname='child_links' and has_any_column_privilege('authenticated',c.oid,case when x in ('SELECT','INSERT','UPDATE','REFERENCES') then x else 'SELECT' end) and x in ('SELECT','INSERT','UPDATE','REFERENCES')) person,
  (select string_agg(x,' ') from unnest(array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER','MAINTAIN']) x where has_table_privilege('anon',c.oid,x) or has_any_column_privilege('anon',c.oid,case when x in ('SELECT','INSERT','UPDATE','REFERENCES') then x else 'SELECT' end)) anybody,
  (select string_agg(attname||':'||x,' ' order by attname) from pg_attribute,unnest(array['INSERT','UPDATE']) x where attrelid=c.oid and attnum>0 and not attisdropped and has_column_privilege('authenticated',c.oid,attnum,x) and not has_table_privilege('authenticated',c.oid,x)) columns
  from pg_class c where relnamespace='public'::regnamespace and relkind in ('r','p','v','m') order by 1`);
ok('row level security is on for every table', tables.every(t => t.rls), tables.filter(t => !t.rls));
ok('without signing in no table can be touched', tables.every(t => !t.anybody), tables.filter(t => t.anybody));
ok('every table is in the list of open or closed ones', tables.map(t => t.n).join() === [...CLOSED, ...Object.keys(OPEN)].sort().join(), tables.map(t => t.n).filter(n => !CLOSED.includes(n) && !OPEN[n]));
ok('the closed ones are closed, only functions reach them', tables.filter(t => CLOSED.includes(t.n)).every(t => !t.person && !t.columns), tables.filter(t => CLOSED.includes(t.n) && (t.person || t.columns)));
ok('the open ones give what the app uses and no more', tables.filter(t => OPEN[t.n]).every(t => t.person === OPEN[t.n] && t.policies > 0), tables.filter(t => OPEN[t.n] && t.person !== OPEN[t.n]));
ok('single columns: only those of ideas and their votes', tables.filter(t => t.columns).map(t => t.n + ' ' + t.columns).join('; ') === 'family_idea_votes idea_id:INSERT user_id:INSERT; family_ideas family_id:INSERT proposed_by:INSERT route_id:UPDATE title:INSERT', tables.filter(t => t.columns));
ok('of a child everything can be read but the print of its link and who made it', (await root("select string_agg(attname,' ' order by attname) v from pg_attribute where attrelid='child_links'::regclass and attnum>0 and not has_column_privilege('authenticated',attrelid,attnum,'SELECT')"))[0].v === 'made_by token_hash');
const html = createRequire(import.meta.url)('./source.js')(), used = [...new Set([...html.matchAll(/(?<!storage)\.from\('([a-z_]+)'\)/g)].map(m => m[1]))];
ok('the app asks for no closed table', used.length > 10 && used.every(t => OPEN[t]), used.filter(t => !OPEN[t]));

// ---- 2. rights on the functions ----
const fns = await root(`select p.oid,proname n,prosecdef def,proconfig::text cfg,prosrc src,has_function_privilege('anon',p.oid,'execute') anybody,has_function_privilege('authenticated',p.oid,'execute') person,
  coalesce(proargnames[1:pronargs],'{}') names,(select array_agg(format_type(t,null) order by i) from unnest(proargtypes) with ordinality x(t,i)) types from pg_proc p where pronamespace='public'::regnamespace and not exists(select 1 from pg_depend where objid=p.oid and deptype='e') order by 2`);
const INSIDE = 'age_confirmed age_of_sound age_things app_words audio_fragment_stays audio_free_noted audio_here_inside audio_open audio_version_stays begin_ai_run begin_ai_run_inside child_audio_open child_base child_hash child_may_hear child_of child_stories child_token count_planner_use count_planner_use_inside count_try_ways creator_terms_stay feature_on find_guest_pass finish_ai_run forget_shown_name guard_route_scope guide_access_stays guide_area_inside guide_as guide_card guide_card_inside guide_content_stays guide_copy_of guide_due guide_had guide_here_for guide_here_for_inside guide_kept guide_key_closed guide_link_title guide_mark guide_may guide_note guide_noted guide_open_plan guide_open_profile guide_opens guide_part_fits guide_part_noted guide_parts_seen guide_piece guide_piece_inside guide_place_marks guide_profile_inside guide_published_stays guide_rec guide_recommendation_stays guide_recommended_inside guide_spot guide_stop_open guide_story_inside guide_terms_hold guide_tour_for guide_tour_for_inside guide_tours_for guide_tours_for_inside guide_who guide_word guide_words guide_works_near guides_alike meet_is_mine meet_name open_guest_pass open_guest_pass_inside person_country place_sign place_ticket plain_guide planner_number push_for_meet put_trip_stop route_guide_marked route_plan_opened route_suggestion_opened sees_walk_ticket set_updated_at stop_marked sync_profile_from_auth take_leave_reminders ticket_until together_door trip_account_goes trip_away_mine trip_can_invite trip_can_run trip_captain_is_there trip_captain_left trip_common_place trip_crew_comes_in trip_crew_ends trip_crew_forgets_name trip_crew_of trip_first_captain trip_grown_up trip_invite_until trip_invite_works trip_left_out trip_link_crew trip_lock trip_my_crew trip_my_state trip_next_captain trip_over trip_person_in_since trip_request_goes trip_request_state trip_sees_invite trip_stop_json trips_of_account usual_stay walks_route';
ok('without signing in: only counting, which gives nothing back (count.mjs), the two kinds of links, the link of a child (child.mjs), the old one that is closed, which switches are there, what guides made for everybody, and the rule of the stops', fns.filter(f => f.anybody).map(f => f.n).join(' ') === 'add_child_idea app_flags child_may_fetch count_forget count_here count_note count_tries drop_child_idea guide_area guide_here guide_profile guide_recommended guide_story guide_tour guide_tours_near open_child_link open_invite open_shared_walk open_trip_invite stop_open', fns.filter(f => f.anybody).map(f => f.n));
ok('the helpers cannot be called by anybody', fns.filter(f => !f.person).map(f => f.n).join(' ') === INSIDE, fns.filter(f => !f.person).map(f => f.n));
ok('every function has a fixed search path', fns.every(f => /search_path=/.test(f.cfg || '')), fns.filter(f => !/search_path=/.test(f.cfg || '')).map(f => f.n));
ok('no function builds SQL from text', fns.every(f => !/\bexecute\b/i.test(f.src)), fns.filter(f => /\bexecute\b/i.test(f.src)).map(f => f.n));
const calledByApp = [...new Set([...html.matchAll(/(?:rpc|callTrip|run)\('([a-z_]+)'/g)].map(m => m[1]))].filter(n => fns.some(f => f.n === n));
ok('and the app calls none of the closed ones', calledByApp.length > 50 && calledByApp.every(n => fns.find(f => f.n === n).person), calledByApp.filter(n => !fns.find(f => f.n === n).person));

// ---- 3. a stranger, signed in with a family of their own ----
for (const who of [OTHER, null]) {
  const name = who ? 'a stranger' : 'somebody not signed in', seen = [], open = [];
  for (const t of tables) { const r = await as(who, `select * from ${t.n}`); if (typeof r === 'string' ? !r.includes('permission denied') : JSON.stringify(r).includes(WORD) || r.some(x => x.family_id === D.fam || x.id === D.fam || x.route_id === route)) seen.push(t.n) }
  ok(name + ' reads nothing of the family in any table', !seen.length, seen);
  const before = await state(), marks = { routes: "title='x'", route_stops: "name='x'", route_days: "title='x'", route_day_stops: 'position=9', route_suggestions: "title='x'", family_ideas: 'route_id=null', route_access: 'can_edit=true' };
  for (const [t, set] of Object.entries(marks)) await as(who, `update ${t} set ${set}`);
  for (const t of tables) await as(who, `delete from ${t.n}`);
  for (const t of tables) { const r = await as(who, `truncate ${t.n} cascade`); if (!refused(r)) open.push(t.n) }
  await as(who, 'insert into route_stops(route_id,position,name,address) values($1,9,$2,$2)', [route, 'x']);
  await as(who, 'insert into route_days(route_id,day_number) values($1,9)', [route]);
  await as(who, 'insert into route_access(route_id,user_id,can_edit) values($1,$2,true)', [route, who]);
  await as(who, 'insert into route_suggestions(route_id,proposed_by,suggestion_type,title) values($1,$2,$3,$4)', [route, who, 'add', 'x']);
  await as(who, 'insert into family_ideas(family_id,proposed_by,title) values($1,$2,$3)', [D.fam, who, 'x']);
  await as(who, 'insert into family_idea_votes(idea_id,user_id) values($1,$2)', [ids.idea, who]);
  await as(who, "insert into routes(owner_id,family_id,title,visibility) values($1,$2,'x','family')", [who, D.fam]);
  await as(who, "insert into routes(owner_id,family_id,title,visibility) values($1,$2,'x','private')", [MUM, null]);
  ok(name + ' changes nothing of the family through the tables', JSON.stringify(await state()) === JSON.stringify(before) && !open.length, [open, diff(before, await state())]);
}
// Every function an outsider may call, with the real numbers of the family. The two links are looked at below.
const VALUE = { p_family_id: D.fam, p_family: D.fam, p_age: '13to17', p_child: child.id, p_idea: childIdea, p_route_id: route, p_route: route, p_trip: trip, p_crew: crew, p_meet: meet, p_wish: ids.wish, p_away: ids.away, p_invite_id: ids.invite, p_id: TICKET, p_user_id: KID, p_user: KID,
  p_stop_ids: stops, p_token: 'f'.repeat(32), p_yes: true, p_go: false, p_day: 1, p_kind: 'car', p_place: WORD.slice(0, 5), p_title: 'x', p_name: 'x', p_file: 'x', p_answer: 'no', p_state: 'lost', p_hint: 'x', p_lat: 1, p_lon: 1, p_accuracy: 1, p_code: 0, p_who: 'x', p_used: true,
  p_items: '[]', p_visitor: '0'.repeat(8) + '-0000-4000-8000-' + '0'.repeat(12), p_rev: 1, p_count: 1, p_needs_ok: false, p_seen: 'all', p_until: null, p_from: null, p_to: null, p_at: null, p_role: 'admin', p_email: 'other@e.com', p_note: '', p_picture: PICTURE, p_city: '', p_codes: '[]', p_marks: '{}', p_endpoint: 'https://web.push.apple.com/' + WORD,
  p_p256dh: 'q'.repeat(87), p_auth: 'b'.repeat(22), p_body: 'x', p_with_family: true, p_radius: 100, p_lang: 'en', p_osm: '[]', p_points: '[{"lat":50,"lon":14}]', p_places: '[]', p_visits: '[]', p_people: '[{"type":"adult","count":1}]', p_guide: '{"rooms":[]}',
  p_invite: invite.id, p_request: (await root('select id from trip_requests'))[0].id, p_list: '[{"label":"x"}]', p_zone: 'Asia/Tokyo', p_stops: '[]', p_days: '[]', p_start_time: null, p_travel_date: null, p_travel_mode: 'walking', p_key: TICKET, p_date: null, p_start: null, p_plan: '{}', p_tour: TICKET, p_creator: TICKET, p_content: TICKET, p_text: 'x', p_goal: 'app', p_need: 300 };
const callable = fns.filter(f => f.person), missing = [...new Set(callable.flatMap(f => f.names).filter(n => n !== 'p_stop' && !(n in VALUE)))];
ok('the sweep knows a value for every argument', !missing.length, missing);
const sweep = async who => {
  const told = [], moved = [];
  for (const f of callable) for (const change of f.n === 'drop_own_trip_stop' || f.n === 'go_to_trip_stop' ? [ids.own, ids.stop] : [null]) {
    const before = await state(), args = f.names.map((n, i) => { const v = n === 'p_stop' ? (change || '{"name":"x","lat":1,"lon":1}') : n === 'p_osm' && f.types[i] === 'text' ? 'W1' : n === 'p_away' && f.types[i] === 'jsonb' ? '{"from":"10:00","to":"11:00"}' : f.types[i] === 'boolean' ? VALUE[n] !== false : n === 'p_day' ? 1 : n === 'p_at' && /timestamp/.test(f.types[i]) ? '2100-01-01' : VALUE[n]; return typeof v === 'object' && v && !Array.isArray(v) ? JSON.stringify(v) : v });
    const r = await as(who, `select ${f.n}(${f.names.map((n, i) => `${n}=>$${i + 1}::${f.types[i]}`).join()}) v`, args);
    if (JSON.stringify(r).replaceAll(PICTURE, WORD).includes(WORD)) told.push(f.n);
    if (JSON.stringify(await state()) !== JSON.stringify(before)) moved.push([f.n, diff(before, await state())]);
  }
  return { told, moved };
};
let s = await sweep(OTHER);
ok('a stranger learns nothing from any of the ' + callable.length + ' functions', !s.told.length, s.told);
// The phone changes hands on purpose: whoever is signed in on it now gets its messages. Its address is only known to the phone itself.
ok('and changes nothing of the family with them', s.moved.every(([n]) => n === 'save_push_device'), s.moved.filter(([n]) => n !== 'save_push_device'));
await one(MUM, 'save_push_device($1,$2,$3)', 'https://web.push.apple.com/' + WORD, 'p'.repeat(87), 'a'.repeat(22));
const ran = async (who, list) => { const n = []; for (const f of list) if (!refused(await as(who, `select ${f.n}(${(f.types || []).map(t => 'null::' + t).join()})`))) n.push(f.n); return n };
let r = await ran(null, callable.filter(f => !f.anybody)); ok('without signing in none of them runs', !r.length, r);
r = await ran(OTHER, fns.filter(f => !f.person)); ok('the helpers refuse a direct call', !r.length, r);

// ---- 4. inside the family: a member, an admin, the owner ----
ok('a member sees the walk', (await as(KID, 'select title from routes')).length === 1);
{ const before = await state(); await as(KID, "update routes set title='x'"); await as(KID, "update route_stops set name='x'"); await as(KID, 'delete from route_stops'); for (const f of ["replace_family_route_stops($1,'[]')", "share_route($1,array[]::uuid[])", "replace_route_day_plan($1,'[]')", "save_route_guide($1,'x','{}')"]) await one(KID, f, route);
  for (const [f, ...a] of [['create_family_invite($1,$2)', D.fam, 'x@e.com'], ['remove_family_member($1,$2)', D.fam, AUNT], ['delete_trip($1)', trip], ["update_trip($1,'x',null,null,false)", trip], ["save_trip_plan($1,1,'[]')", trip], ["make_invites($1,'new','[{}]')", crew], ['revoke_invite($1)', invite.id], ['revoke_trip_invites($1)', trip], ["set_trip_place($1,'x','UTC')", trip], ['set_trip_preview($1,true,true)', trip], ['set_can_invite($1,$2,true)', crew, KID], ['approve_trip($1)', trip], ['cancel_family_invite($1)', ids.invite], ['drop_walk_ticket($1)', TICKET], ['end_meet($1)', meet]]) await one(KID, f, ...a);
  ok('but changes neither it, nor the trip, nor the family', JSON.stringify(await state()) === JSON.stringify(before), diff(before, await state())); }
ok('a member does not see who is invited', (await as(KID, 'select * from family_invites')).length === 0);
ok('an admin cannot remove the owner', refused(await one(AUNT, 'remove_family_member($1,$2)', D.fam, MUM)));
await as(AUNT, "update routes set owner_id=$1,visibility='private'", [AUNT]); ok('or take a walk over', (await root('select owner_id,visibility from routes where id=$1', [route]))[0].owner_id === MUM);
let token = await one(AUNT, "create_family_invite($1,'mum@e.com','member')", D.fam); ok('an invitation for another address opens nothing', refused(await one(OTHER, 'accept_family_invite($1)', token)));
await one(MUM, 'accept_family_invite($1)', token); ok('an invitation never takes the family from its owner', (await root('select role from family_members where user_id=$1', [MUM]))[0].role === 'owner');
ok('it works once', refused(await one(MUM, 'accept_family_invite($1)', token)));
token = await one(MUM, "create_family_invite($1,'nobody@e.com','member')", D.fam); await root("update family_invites set expires_at=now()-interval '1 minute' where email='nobody@e.com'");
ok('and not after a week', refused(await one(NOBODY, 'accept_family_invite($1)', token)) && (await as(NOBODY, 'select * from families')).length === 0);
ok('only its fingerprint is kept', !JSON.stringify(await root('select * from family_invites')).includes(token));

// ---- 5. a friend in the trip: the common things, not those of the family ----
ok('a friend asks to join', (await one(FRIEND, "ask_to_join($1,false,'Friends')", invite.token)).state === 'pending');
const nextInvite = await invitation();
ok('until the answer they see only the title', JSON.stringify(Object.keys((await one(FRIEND, 'my_trips()'))[0]).sort()) === '["from","id","mine","title","to"]' && JSON.stringify(await one(FRIEND, 'my_trip_plans()')) === '[]' && JSON.stringify(await one(FRIEND, "my_walk_tickets(null,$1)", trip)) === '[]');
const friends = (await root("select id from trip_crews where name='Friends'"))[0].id; ok('they cannot say yes to themselves', refused(await one(FRIEND, 'answer_trip_crew($1,true)', friends)) && (await root('select status from trip_crews where id=$1', [friends]))[0].status === 'asking');
await one(MUM, 'answer_trip_crew($1,true)', friends); let plan = JSON.stringify(await one(FRIEND, 'my_trip_plans()'));
ok('in the trip: the common plan, not the stops of the other crew', plan.includes('tower') && !plan.includes('secret stop'), plan);
ok('the time apart without its place', JSON.stringify(await one(FRIEND, 'my_trip_away()')).includes('"from":"10:00"') && !JSON.stringify(await one(FRIEND, 'my_trip_away()')).includes('hotel'));
ok('a ticket for all is seen', (await one(FRIEND, 'my_walk_tickets(null,$1)', trip)).length === 1); await one(MUM, "set_walk_ticket($1,'crew',null,$2,null)", TICKET, trip);
ok('one for the crew is not, nor its picture', (await one(FRIEND, 'my_walk_tickets(null,$1)', trip)).length === 0 && await one(FRIEND, 'walk_ticket_picture($1)', TICKET) === null);
{ const before = await state(); for (const [f, ...a] of [['delete_trip($1)', trip], ["update_trip($1,'x',null,null,false)", trip], ["save_trip_plan($1,1,'[]')", trip], ["make_invites($1,'new','[{}]')", crew], ['revoke_invite($1)', nextInvite.id], ['revoke_trip_invites($1)', trip], ["set_trip_place($1,'x','UTC')", trip], ['set_trip_preview($1,true,true)', trip], ['set_can_invite($1,$2,true)', crew, FRIEND], ['confirm_invite_delegates($1)', crew], ['hide_request($1)', VALUE.p_request], ['answer_trip_crew($1,true)', (await root("select id from trip_crews where status='asking'"))[0].id], ['remove_trip_crew($1)', crew], ['drop_own_trip_stop($1)', ids.own], ['drop_trip_away($1)', ids.away], ['drop_walk_ticket($1)', TICKET], ['drop_trip_wish($1)', ids.wish], ["save_trip_guide($1,$2,'{}')", trip, `${WORD} tower|${WORD}`], ['end_meet($1)', meet], ["replace_family_route_stops($1,'[]')", route]]) await one(FRIEND, f, ...a);
  ok('a friend cannot do what the organiser or the other crew does', JSON.stringify(await state()) === JSON.stringify(before), diff(before, await state())); }
ok('no walk, idea or person of the family', (await as(FRIEND, 'select * from routes')).length + (await as(FRIEND, 'select * from family_ideas')).length + (await as(FRIEND, 'select * from family_members')).length === 0 && (await as(FRIEND, 'select * from profiles')).length === 1);
await one(MUM, 'remove_trip_crew($1)', friends); ok('taken out: nothing of the trip is left', JSON.stringify(await one(FRIEND, 'my_trips()')) === '[]' && JSON.stringify(await one(FRIEND, 'my_trip_plans()')) === '[]');
await root('delete from family_members where user_id=$1', [KID]); ok('and out of the family: nothing of the family', (await as(KID, 'select * from routes')).length + (await as(KID, 'select * from families')).length + (await as(KID, 'select * from route_stops')).length === 0 && JSON.stringify(await one(KID, 'my_trips()')) === '[]' && JSON.stringify(await one(KID, 'my_meets()')) === '[]');

// ---- 6. links: who has one sees little, and not for ever ----
const look = t => one(null, 'open_shared_walk($1)', t), ask = (t, who = null) => one(who, 'open_invite($1)', t);
const src = readdirSync(new URL('../supabase/migrations/', import.meta.url)).map(f => readFileSync(new URL('../supabase/migrations/' + f, import.meta.url), 'utf8')).join('\n');
const made = await root("select table_name t,column_default d from information_schema.columns where column_name='token' and table_schema='public'");
ok('a link is 128 random bits from pgcrypto, and unique', made.length === 2 && made.every(m => /gen_random_bytes\(16\)/.test(m.d)) && !/random\(\)/.test(src.replace(/gen_random_uuid\(\)/g, '')) && (await root("select count(*)::int n from pg_constraint where contype='u' and conrelid in ('route_shares'::regclass,'trip_links'::regclass) and pg_get_constraintdef(oid)='UNIQUE (token)'"))[0].n === 2, made);
let w = await look(walkLink); ok('the walk shows title, city, words and places', JSON.stringify(Object.keys(w).sort()) === '["city","note","stops","title"]' && JSON.stringify(Object.keys(w.stops[0]).sort()) === '["address","lat","lon","minutes","name"]' && !JSON.stringify(w).includes('Zebrafinch note'), w);
w = await ask(nextInvite.token); ok('an invitation without an account: the name of the inviter, because it was allowed, and nothing else', JSON.stringify(w) === JSON.stringify({ by: WORD }), w);
w = await ask(nextInvite.token, NOBODY); ok('with an account: what is needed to decide, no list of crews', JSON.stringify(Object.keys(w).sort()) === '["city","crew","from","grown_up","kind","organiser","title","to"]', w);
for (const [n, t] of [['a wrong one', 'a'.repeat(32)], ['a part', walkLink.slice(0, 31)], ['nothing', ''], ['null', null], ['a pattern', '%'.repeat(32)], ['one of the other kind', nextInvite.token]]) ok('walk, ' + n + ': nothing', await look(t) === null);
for (const [n, t] of [['a wrong one', 'a'.repeat(32)], ['a part', nextInvite.token.slice(0, 31)], ['null', null], ['one of the other kind', walkLink]]) ok('trip, ' + n + ': nothing', await ask(t) === null && (await one(NOBODY, "ask_to_join($1,false,'X')", t)).problem === 'gone');
ok('a new link lives for a year', (await root("select expires_at between now()+interval '364 days' and now()+interval '367 days' y from route_shares")).every(r => r.y));
await root("update route_shares set expires_at=now()-interval '1 minute'"); ok('after that the walk does not open', await look(walkLink) === null);
let next = await one(MUM, 'share_route($1,$2::uuid[])', route, stops); ok('sharing again makes a new one, the old one stays off', next !== walkLink && await look(walkLink) === null && !!(await look(next)));
ok('while it works, sharing again keeps it', await one(MUM, 'share_route($1,$2::uuid[])', route, stops) === next);
await as(MUM, 'delete from route_shares where route_id=$1', [route]); ok('turned off: nothing', await look(next) === null);
next = await one(MUM, 'share_route($1,$2::uuid[])', route, stops); await root('update routes set deleted_at=now() where id=$1', [route]); ok('a deleted walk is not shown', await look(next) === null);
// How long an invitation lives and who sees what of it: tests/invites.mjs.

// ---- 7. one person cannot use up the searches of all ----
await root('delete from places_usage; delete from places_usage_people'); let got = []; for (let i = 0; i < 9; i++) got.push(await one(OTHER, 'reserve_places_requests(5)'));
ok('40 a day for one person', got.join() === 'ok,ok,ok,ok,ok,ok,ok,ok,you', got); ok('the others still search', await one(FRIEND, 'reserve_places_requests(5)') === 'ok');
ok('a refusal costs nothing', (await root('select sum(requests)::int n from places_usage'))[0].n === 45); await root('update places_usage set requests=98'); ok('the limit for all is still there', await one(FRIEND, 'reserve_places_requests(5)') === 'day'); await root('update places_usage set requests=948'); ok('and that of the month', await one(FRIEND, 'reserve_places_requests(5)') === 'month');
await root("delete from places_usage; update places_usage_people set day=day-3"); await one(MUM, 'reserve_places_requests(1)'); ok('older days are forgotten', (await root('select count(*)::int n from places_usage_people'))[0].n === 1);
for (const n of [0, 6, -1, null]) ok('a wrong number is refused: ' + n, refused(await one(OTHER, 'reserve_places_requests($1)', n)));

// The rows of the first family and its trip, as one text for each table.
async function state() {
  const mine = { families: `id='${D.fam}'`, family_members: `family_id='${D.fam}'`, family_invites: `family_id='${D.fam}'`, family_ideas: `family_id='${D.fam}'`, profiles: `user_id in ('${MUM}','${KID}','${AUNT}')`, leave_reminders: `user_id='${MUM}'`, push_devices: `endpoint like '%${WORD}'`,
    routes: `family_id='${D.fam}' or owner_id='${MUM}'`, trips: `id='${trip}'`, meets: `id='${meet}'`, walk_tickets: `id='${TICKET}'` }, rows = {};
  for (const t of ['family_idea_votes', 'route_stops', 'route_days', 'route_day_stops', 'route_guides', 'route_shares', 'route_suggestions', 'route_access', 'route_track_sessions', 'trip_crews', 'trip_people', 'trip_links', 'trip_invites', 'trip_requests', 'trip_requests_hidden', 'trip_stops', 'trip_wishes', 'trip_wish_votes', 'trip_away', 'trip_ends', 'trip_guides', 'meet_answers', 'push_keys', ...Object.keys(mine)])
    rows[t] = (await root(`select coalesce(string_agg(x::text,'|' order by x::text),'') s from (select * from ${t} where ${mine[t] || (/^trip_(crews|people|invites|requests|stops|wishes|away|guides)$/.test(t) ? `trip_id='${trip}'` : /^trip_(links|ends)$/.test(t) ? `crew_id='${crew}'` : 'true')}) x`))[0].s;
  return rows;
}
function diff(a, b) { return Object.keys(a).filter(k => a[k] !== b[k]) }
process.exit();
