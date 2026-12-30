// Audio for places, step 1: the tables, what a phone may ask, and what the storage hands out. The storage of Supabase is played by two small tables here;
// the policy on them is the real one. It has to be looked at once more on a test project: docs/AUDIO_AND_CREDITS.md.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : ' ' + JSON.stringify(x)).slice(0, 1500)); if (!c) process.exitCode = 1 };
const FILE = '20270102100000_audio_fragments.sql', connect = createRequire(import.meta.url)('./db.js'), read = f => readFileSync(new URL('../supabase/' + f, import.meta.url), 'utf8');
const D = await connect({ before: FILE }), root = async (s, p) => { await D.db.exec('reset role'); return D.q(s, p) }, id = n => String(n).padStart(8, '0') + '-0000-4000-8000-000000000000', hash = c => c.repeat(64);
await D.db.exec(`reset role;create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
  create table storage.objects(bucket_id text,name text);alter table storage.objects enable row level security;grant usage on schema storage to anon,authenticated;grant select,insert,update,delete on storage.objects to anon,authenticated;grant usage on schema auth to anon;
  alter default privileges in schema public grant execute on functions to anon, authenticated;alter default privileges in schema public grant all on tables to anon, authenticated`);
await D.db.exec(read('migrations/' + FILE)); await D.db.exec(read('migrations/' + FILE)); ok('the migration can run twice', true);
await D.db.exec(`create or replace function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('t.u',true),'')::uuid$$`);
const ME = '11111111-1111-4111-8111-111111111111';
const as = async (who, sql, p) => { await D.db.exec(`reset role;set t.u='${who || ''}';set role ${who ? 'authenticated' : 'anon'}`); try { return await D.q(sql, p) } catch (e) { return e.message } finally { await D.db.exec('reset role') } };
const no = async (sql, p) => root(sql, p).then(() => 'done', e => e.message), here = async places => { const r = await as(ME, 'select audio_here($1::jsonb) r', [JSON.stringify(places)]); return Array.isArray(r) ? r[0].r : r };

// ---- A clock with three things to hear, and a bridge with one ----
await root(`insert into places(osm,name,lat,lon,type) values('W1','Town Clock',50.0870,14.4207,'tourism=attraction'),('W2','Stone Bridge',50.0865,14.4114,'tourism=attraction'),('W3','Clock Museum',50.0871,14.4209,'tourism=museum'),('W4','Quiet Park',50.1,14.5,'leisure=park')`);
await root(`insert into creators(id,name) values('${id(1)}','Creator One'),('${id(2)}','Creator Two')`);
await root(`insert into creator_terms(id,creator_id,terms,terms_sha256,licence,accepted_at) values('${id(11)}','${id(1)}','Creator terms 1','${hash('a')}','Free test','2026-12-30'),('${id(12)}','${id(2)}','Creator terms 1','${hash('a')}','Free test','2026-12-30')`);
const fragment = (n, osm, lang, audience, topic, title) => root('insert into audio_fragments(id,osm,lang,audience,topic,title) values($1,$2,$3,$4,$5,$6)', [id(n), osm, lang, audience, topic, title]);
const version = (n, f, number, terms, published = 'now()', seconds = 90) => root(`insert into audio_versions(id,fragment_id,number,terms_id,seconds,file,sha256,published_at) values('${id(n)}','${id(f)}',${number},'${id(terms)}',${seconds},'${id(f)}/${number}.mp3','${hash('b')}',${published})`);
await fragment(21, 'W1', 'en', 'children', 'Stories', 'The little skeleton'); await fragment(22, 'W1', 'en', 'adults', 'History', 'Who built the clock'); await fragment(23, 'W1', 'cs', 'general', 'History', 'Orloj'); await fragment(24, 'W2', 'en', 'general', 'Legends', 'Eggs in the mortar'); await fragment(25, 'W1', 'en', 'general', 'History', 'Not ready yet');
await version(31, 21, 1, 11); await version(32, 22, 1, 12, 'now()', 240); await version(33, 23, 1, 12); await version(34, 24, 1, 11); await version(35, 25, 1, 11, 'null'); await version(36, 25, 2, 11, "now()+interval '1 day'");
for (const n of [21, 22, 23, 24, 25]) await root("insert into storage.objects values('audio',$1)", [id(n) + '/1.mp3']); await root("insert into storage.objects values('audio',$1),('other','x.mp3')", [id(25) + '/2.mp3']);

let r = await here([{ osm: 'W1' }]);
ok('several creators at one place, for children, grown-ups and everybody, in two languages', r.length === 3 && new Set(r.map(x => x.by)).size === 2 && r.map(x => x.audience).sort().join() === 'adults,children,general' && new Set(r.map(x => x.lang)).size === 2, r);
ok('each with its number, version, title, topic, length and file, and nothing else', Object.keys(r[0]).sort().join() === 'at,audience,by,file,id,lang,place,seconds,title,topic,version' && r.find(x => x.id === id(22)).seconds === 240, r[0]);
ok('what is not published, or only tomorrow, is not told', !r.some(x => x.id === id(25)));
r = await here([{ osm: 'W4' }, { name: 'My hotel', lat: 50.2, lon: 14.6 }, { osm: 'W2' }, { osm: 'W1' }]); ok('a whole walk at once: "at" names the stop', r.map(x => x.at).join() === '2,3,3,3', r);

// ---- a phone that does not know the number of the place ----
ok('by the point', (await here([{ name: 'Whatever', lat: 50.08701, lon: 14.42072 }])).length === 3);
ok('by the name, when the point is a little off', (await here([{ name: ' town CLOCK ', lat: 50.0878, lon: 14.4207 }])).length === 3);
ok('89 metres away with another name: nothing', same(await here([{ name: 'A café', lat: 50.0878, lon: 14.4207 }]), []));
ok('the same name in another town: nothing', same(await here([{ name: 'Town Clock', lat: 51, lon: 14.4207 }]), []));
ok('the museum 18 metres away is a place of its own, with and without its number: not the clock', same(await here([{ name: 'Clock Museum', lat: 50.0871, lon: 14.4209 }, { osm: 'W3', lat: 50.087, lon: 14.4207 }]), []));
ok('the name decides between two that are near', (await here([{ name: 'Town Clock', lat: 50.0871, lon: 14.4209 }])).length === 3);
ok('a place without a number that nobody knows takes the nearest, and says its name', (await here([{ name: 'Bench', lat: 50.08699, lon: 14.4207 }])).every(x => x.place === 'Town Clock'));
ok('the number counts more than the point', (await here([{ osm: 'W2', name: 'Town Clock', lat: 50.087, lon: 14.4207 }])).map(x => x.id).join() === id(24));
ok('odd things in the question do no harm', same(await here([{}, { lat: 'x', lon: null }, { osm: "'; drop table places" }, 5, null, { lat: 1 }]), []) && same(await here([]), []));
ok('more than 60 places, or no list: refused', (await here(Array(61).fill({ osm: 'W1' }))) === 'Invalid places' && (await here({ osm: 'W1' })) === 'Invalid places' && /Invalid places/.test(await as(ME, 'select audio_here(null)')));
function same(a, b) { return JSON.stringify(a) === JSON.stringify(b) }

// ---- who may do what ----
ok('without an account: neither question', (await Promise.resolve(as(null, "select audio_here('[]')"))).includes('permission denied') && (await as(null, "select audio_may_hear('x')")).includes('permission denied'));
const T = ['creators', 'creator_terms', 'audio_fragments', 'audio_versions'], open = [];
for (const who of [ME, null]) for (const t of T) for (const s of [`select * from ${t}`, `insert into ${t} default values`, `update ${t} set id=id`, `delete from ${t}`, `truncate ${t} cascade`]) { const x = await as(who, s); if (typeof x !== 'string' || !x.includes('permission denied')) open.push([who, s, x]) }
ok('nobody reads or writes the tables, with the open defaults of Supabase too', !open.length, open);
const files = async who => { const x = await as(who, 'select bucket_id,name from storage.objects order by 2'); return Array.isArray(x) ? x.map(o => o.name) : x };
ok('the storage shows signed-in people the published files and no other bucket', same(await files(ME), [21, 22, 23, 24].map(n => id(n) + '/1.mp3')), await files(ME));
ok('and nobody else anything', (await files(null)).length === 0 || typeof await files(null) === 'string', await files(null));
for (const s of [`insert into storage.objects values('audio','${id(21)}/9.mp3')`]) ok('nobody can put a file in', /row-level security/.test(await as(ME, s)));
await as(ME, "update storage.objects set name='x'"); await as(ME, 'delete from storage.objects'); ok('or change or delete one', (await root("select count(*)::int n from storage.objects where bucket_id='audio' and name like '%.mp3' and name<>'x'"))[0].n === 6);
r = (await root('select * from storage.buckets'))[0]; ok('the bucket is private, only sound, 20 MB at most', r.public === false && r.allowed_mime_types.join() === 'audio/mpeg,audio/mp4' && Number(r.file_size_limit) === 20971520, r);

// ---- a new version, and taking one back ----
await version(37, 21, 2, 11); await root("insert into storage.objects values('audio',$1)", [id(21) + '/2.mp3']); r = (await here([{ osm: 'W1' }])).filter(x => x.id === id(21));
ok('a new version: the same fragment, the new sound, once', r.length === 1 && r[0].version === id(37) && r[0].file.endsWith('/2.mp3'), r);
ok('who is hearing the old one can finish it', (await files(ME)).includes(id(21) + '/1.mp3'));
ok('a new version by another creator: from then on that name', (await version(38, 22, 2, 11), (await here([{ osm: 'W1' }])).find(x => x.id === id(22)).by === 'Creator One') && (await root(`select t.creator_id c from audio_versions v join creator_terms t on t.id=v.terms_id where v.id='${id(32)}'`))[0].c === id(2));
await root(`update audio_versions set withdrawn_at=now(),withdrawn_why='rights' where id='${id(37)}'`);
ok('withdrawn: not offered, the older one does not come back instead, and the file is closed', !(await here([{ osm: 'W1' }])).some(x => x.id === id(21)) && !(await files(ME)).includes(id(21) + '/2.mp3'));

// ---- what is published stays as it was, whoever writes, also by hand ----
const V = `update audio_versions set %s where id='${id(33)}'`, still = JSON.stringify(await root('select * from audio_versions order by id')), wrong = [];
for (const s of ["seconds=91", `terms_id='${id(11)}'`, `file='${id(23)}/7.mp3'`, `sha256='${hash('c')}'`, 'published_at=null', 'number=7', "withdrawn_at=now(),seconds=95"]) { const x = await no(V.replace('%s', s)); if (!/not changed/.test(x)) wrong.push([s, x]) }
ok('nothing of a published version can be changed', !wrong.length && JSON.stringify(await root('select * from audio_versions order by id')) === still, wrong);
ok('nor deleted, nor withdrawn a second time or brought back', /not deleted/.test(await no(`delete from audio_versions where id='${id(33)}'`)) && /not changed/.test(await no(`update audio_versions set withdrawn_at=null,withdrawn_why=null where id='${id(37)}'`)) && /not changed/.test(await no(`update audio_versions set withdrawn_why='other' where id='${id(37)}'`)));
ok('a draft can be changed and deleted', (await no(`update audio_versions set seconds=100 where id='${id(35)}'`)) === 'done' && (await no(`delete from audio_versions where id='${id(35)}'`)) === 'done');
ok('accepted terms are never changed', /never changed/.test(await no("update creator_terms set licence='everything'")));
ok('a creator, terms, a fragment or a place that something hangs on cannot go', /foreign key/.test(await no(`delete from creators where id='${id(1)}'`)) && /foreign key/.test(await no(`delete from creator_terms where id='${id(12)}'`)) && /foreign key/.test(await no(`delete from audio_fragments where id='${id(23)}'`)) && /foreign key/.test(await no("delete from places where osm='W1'")));
ok('a published fragment stays at its place, in its language, for its audience; its title may be corrected', /new fragment/.test(await no(`update audio_fragments set osm='W2' where id='${id(23)}'`)) && /new fragment/.test(await no(`update audio_fragments set audience='children' where id='${id(23)}'`)) && /new fragment/.test(await no(`update audio_fragments set lang='en' where id='${id(23)}'`)) && (await no(`update audio_fragments set title='Orloj, správně' where id='${id(23)}'`)) === 'done');
const bad = []; for (const s of [`insert into audio_versions(fragment_id,number,terms_id,seconds,file,sha256) values('${id(23)}',5,'${id(12)}',90,'${id(22)}/5.mp3','${hash('b')}')`, `insert into audio_versions(fragment_id,number,seconds,file,sha256) values('${id(23)}',5,90,'${id(23)}/5.mp3','${hash('b')}')`, `insert into audio_versions(fragment_id,number,terms_id,seconds,file,sha256) values('${id(23)}',1,'${id(12)}',90,'${id(23)}/6.mp3','${hash('b')}')`,
  `insert into audio_fragments(osm,lang,audience,topic,title) values('W1','en','teenagers','x','x')`, `insert into audio_fragments(osm,lang,audience,topic,title) values('N9','en','general','x','x')`, `insert into audio_versions(fragment_id,number,terms_id,seconds,file,sha256) values('${id(23)}',5,'${id(12)}',90,'../5.mp3','${hash('b')}')`]) { const x = await no(s); if (x === 'done') bad.push(s) }
ok('refused: a file of another fragment, no terms, the same number twice, an unknown audience or place, an odd path', !bad.length, bad);

// ---- nothing about listeners, and the way back ----
const columns = (await root("select table_name||'.'||column_name c from information_schema.columns where table_schema='public' and table_name=any($1)", [T])).map(x => x.c);
ok('no price, credit, wallet or listener anywhere in step 1', columns.length > 20 && !columns.some(c => /price|credit(?!or)|wallet|charge|listen|family|user|royal|rate/.test(c)), columns.filter(c => /price|wallet|user/.test(c)));
const kept = JSON.stringify([await root('select * from audio_versions order by id'), await root('select * from creators order by id')]);
await D.db.exec('reset role'); await D.db.exec(read('rollback/20270102_audio.sql')); await D.db.exec(read('rollback/20270102_audio.sql'));
ok('way back: no answer, no file, nothing lost', String(await as(ME, "select audio_here('[]')")).includes('permission denied') && (await files(ME)).length === 0 && JSON.stringify([await root('select * from audio_versions order by id'), await root('select * from creators order by id')]) === kept);
await D.db.exec(read('migrations/' + FILE)); ok('and forth again', (await here([{ osm: 'W2' }])).length === 1 && (await files(ME)).length > 2);
process.exit();
