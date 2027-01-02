// What the admin page may ask the database: who sees which part, and how the age of a story or a sound is confirmed. docs/ADMIN_PAGE.md
// The database is built from supabase/, with the demo stories of the trial. Everybody here is made up. No model, no network.
import './no-live-ai.cjs';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : ' ' + JSON.stringify(x)?.slice(0, 1500))); if (!c) process.exitCode = 1 };
const connect = createRequire(import.meta.url)('./db.js'), D = await connect(), file = f => readFileSync(new URL('../supabase/' + f, import.meta.url), 'utf8');
const ADMIN = '11111111-1111-4111-8111-111111111111', REV = '33333333-3333-4333-8333-333333333333', ANY = '66666666-6666-4666-8666-666666666666';
await D.db.exec(`reset role; grant usage on schema auth to anon; create or replace function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('t.u',true),'')::uuid$$; insert into auth.users values('${REV}','rev@e.com'),('${ANY}','any@e.com')`);
for (const f of ['schema', 'seed', 'audio', 'tours', 'guides']) await D.db.exec(file(`trial/${f}.sql`));
const root = async (s, p) => { await D.db.exec("reset role; select set_config('t.u','',false)"); return (await D.db.query(s, p)).rows };
const one = async (who, f, ...a) => { await D.db.exec(`reset role; select set_config('t.u','${who || ''}',false); set role ${who ? 'authenticated' : 'anon'}`); try { return (await D.db.query(`select ${f} v`, a)).rows[0].v } catch (e) { return 'ERR ' + (e.code || '') + ' ' + e.message } finally { await D.db.exec('reset role') } };
const no = r => typeof r === 'string' && r.startsWith('ERR '), list = async () => one(REV, 'age_list()'), say = (x, age, seen = x.seen, who = REV) => one(who, 'age_confirm($1,$2,$3,$4)', x.kind, x.id, age, seen);
await root('insert into app_admins(user_id) values($1)', [ADMIN]); await root('insert into age_reviewers(user_id) values($1)', [REV]);

// ---- who may what ----
ok('each is told only their own part', JSON.stringify([await one(ADMIN, 'admin_me()'), await one(REV, 'admin_me()'), await one(ANY, 'admin_me()')].map(x => [x.admin, x.reviewer])) === '[[true,false],[false,true],[false,false]]');
ok('a guest asks nothing', no(await one(null, 'admin_me()')) && no(await one(null, 'age_list()')) && no(await one(null, "age_confirm('story',gen_random_uuid(),0,'x')")) && no(await one(null, 'age_may_fetch()')));
ok('the list is for reviewers, not for everybody and not for an admin who is none', /42501/.test(await one(ANY, 'age_list()')) && /42501/.test(await one(ADMIN, 'age_list()')));
ok('the inner list is closed, and so are the lists of people', no(await one(REV, '(select count(*) from age_things())')) && no(await one(REV, '(select count(*) from age_reviewers)')) && no(await one(REV, '(select count(*) from app_admins)')));
ok('only a reviewer may have any recording', (await one(REV, 'age_may_fetch()')) === true && (await one(ADMIN, 'age_may_fetch()')) === false && (await one(ANY, 'age_may_fetch()')) === false);

// ---- what is shown ----
let l = await list(); const stories = l.items.filter(x => x.kind === 'story'), sounds = l.items.filter(x => x.kind === 'sound'), [story] = stories, [sound] = sounds;
ok('at first everything waits: stories and sounds', stories.length > 3 && sounds.length > 3 && l.waiting === l.items.length && l.checked === 0 && l.items.every(x => x.waits && x.age === null), [l.waiting, stories.length, sounds.length]);
ok('a story has its words, its place and who made it', story.body.length > 20 && !!story.place && !!story.city && !!story.by && /^(children|general|adults)$/.test(story.audience) && /^[0-9a-f]{64}$/.test(story.seen), story);
ok('a sound has its file, and no account goes out', sounds.every(x => /\.(mp3|m4a)$/.test(x.file)) && !/age_by|user_id|@/.test(JSON.stringify(l)));
const draft = (await root("select id from guide_content where published_at is null and withdrawn_at is null and kind='story'"))[0]; ok('what is not published yet is there too, and is marked', !draft || l.items.find(x => x.id === draft.id)?.published === false);

// ---- confirming ----
ok('nobody else confirms', /42501/.test(await say(story, 8, story.seen, ADMIN)) && /42501/.test(await say(story, 8, story.seen, ANY)) && (await list()).checked === 0);
ok('only an age of the list', /22023/.test(await say(story, 9)) && /22023/.test(await say(story, -1)));
ok('not something that is not there', no(await say({ ...story, id: ANY }, 8)) && no(await say({ ...story, kind: 'else' }, 8)) && no(await say({ ...story, kind: 'sound' }, 8)) && no(await say(story, 8, null)));
ok('confirmed: with the age, the reviewer and the time', (await say(story, 8)) === true && (await root('select from_age a,age_by b,age_at is not null t from guide_content where id=$1', [story.id])).every(r => r.a === 8 && r.b === REV && r.t)); l = await list();
ok('it goes from waiting to checked', l.checked === 1 && l.items.find(x => x.id === story.id).age === 8 && !l.items.find(x => x.id === story.id).waits && l.items.at(-1).id === story.id);
const pub = stories.find(x => x.published && x.id !== story.id); await say(pub, 13); const h = (await root("select who,why from guide_history where row_id=$1 order by version desc limit 1", [pub.id]))[0]; ok('a change of what is published is written down with who and why', h?.who === REV && /admin page/.test(h.why), h);
ok('and the word does not stay open for what comes after', (await root("select coalesce(current_setting('lw.why',true),'') w"))[0].w === '');
ok('another age later, and taken back', (await say(story, 0)) === true && (await say(story, null)) === true && (await root('select num_nonnulls(from_age,age_by,age_at) n from guide_content where id=$1', [story.id]))[0].n === 0);
if (draft) { const d = (await list()).items.find(x => x.id === draft.id); await root("update guide_content set body=body||' And one more line.' where id=$1", [draft.id]); ok('the words have changed since they were on the screen: nothing is confirmed', /40001/.test(await say(d, 0)) && (await root('select from_age a from guide_content where id=$1', [draft.id]))[0].a === null); ok('with the new ones it can be', (await say((await list()).items.find(x => x.id === draft.id), 0)) === true) }

// ---- sounds ----
ok('a sound', (await say(sound, 0)) === true && (await list()).items.find(x => x.id === sound.id).age === 0 && (await one(REV, "1")) === 1);
const used = sounds.find(x => x.id !== sound.id); await root("insert into guide_content(place_id,terms_id,kind,lang,audience,topic,title,audio_id,seconds,visibility) select place_id,terms_id,'audio','en','general','History','A name of its own',$1,60,'public' from guide_content where kind='story' limit 1", [used.id]);
{ const u = (await list()).items.find(x => x.id === used.id); ok('it inside the work of a guide is listed once, with the title it has there', u.also.join() === 'A name of its own' && (await list()).items.filter(x => x.id === used.id).length === 1); await say(u, 8); ok('its age counts for both', (await root('select bool_and(from_age=8 and age_by=$2) v from guide_content where audio_id=$1 and withdrawn_at is null', [used.id, REV]))[0].v && !(await list()).items.find(x => x.id === used.id).waits);
  await root("select set_config('lw.who',$1,false),set_config('lw.why','x',false)", [ADMIN]); await root("update guide_content set from_age=null where audio_id=$1", [used.id]); await root("select set_config('lw.who','',false),set_config('lw.why','',false)"); ok('when one of them has lost its age, the sound waits again', (await list()).items.find(x => x.id === used.id).waits === true) }
const s2 = (await list()).items.find(x => x.id === sound.id); await root("insert into audio_versions(fragment_id,number,terms_id,seconds,file,sha256,published_at) select fragment_id,number+1,terms_id,seconds,fragment_id||'/'||(number+1)||'.mp3',repeat('a',64),now() from audio_versions where fragment_id=$1 order by number desc limit 1", [sound.id]);
ok('a new recording: the old answer is not taken, and it waits again', /40001/.test(await say(s2, 0)) && (await list()).items.find(x => x.id === sound.id).waits && (await list()).items.find(x => x.id === sound.id).file !== s2.file);
await root("update audio_versions set withdrawn_at=now() where fragment_id=$1 and number=(select max(number) from audio_versions where fragment_id=$1)", [sound.id]); ok('a withdrawn one needs no age', !(await list()).items.some(x => x.id === sound.id));

// ---- and a child ----
const all = (await list()).items.find(x => x.kind === 'story' && x.published && !x.closed && x.audience !== 'adults'), may = async g => (await root('select child_may_hear($1,audience,from_age) v from guide_content where id=$2', [g, all.id]))[0].v;
await say(all, 13); ok('a child hears by the age that was confirmed here', (await may('13to17')) === true && (await may('8to12')) === false); await say(all, null); ok('and nothing when it was taken back', (await may('13to17')) === false);

// ---- again, and back ----
const sql = file('migrations/20270118100000_admin_page.sql'), before = (await list()).checked; await D.db.exec(sql); ok('it can be run again', before > 0 && (await list()).checked === before);
await D.db.exec(file('rollback/20270118_admin_page.sql')); ok('back: the functions are gone, what was confirmed stays', no(await one(REV, 'age_list()')) && (await root('select count(*)::int n from guide_content where from_age is not null'))[0].n > 0); await D.db.exec(sql); ok('and forward again', (await list()).checked === before);
process.exit();
