require('./no-live-ai.cjs');
const fs=require('fs');const S=require('path').join(__dirname,'..','supabase')+'/';
const U='11111111-1111-4111-8111-111111111111';
// {before: file}: the database as it was before that migration.
// LW_DB=back: with every migration, and then the whole way back of docs/RUNBOOK.md. tests/rollback.mjs runs the page of before on it.
const BACK=['rollback/20270101_invites.sql','migrations/20261227003900_trips_and_crews.sql','migrations/20261231100000_links_expire.sql'];
module.exports=async({before='~'}={})=>{const back=process.env.LW_DB==='back';if(back)before='~';const {PGlite}=await import('@electric-sql/pglite');const {pgcrypto}=await import('@electric-sql/pglite/contrib/pgcrypto');
 const db=new PGlite({extensions:{pgcrypto}});
 await db.exec(`create schema auth;create schema extensions;create role anon;create role authenticated;create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb default '{}');grant usage on schema auth to authenticated;
 create function auth.uid() returns uuid language sql stable as $$select '${U}'::uuid$$;create function auth.jwt() returns jsonb language sql stable as $$select '{"email":"t@e.com"}'::jsonb$$;insert into auth.users values('${U}','t@e.com');`);
 const f=n=>fs.readFileSync(S+n,'utf8');
 await db.exec(f('schema.sql').replace(/^\s*\\.*$/gm,''));
 for(const n of ['family-collaboration.sql','fix-family-membership-check.sql','fix-route-insert-rls.sql','fix-routes-rls-recursion.sql'])await db.exec(f(n));
 await db.exec("alter table public.route_stops add column if not exists priority text not null default 'desired'");
 for(const n of fs.readdirSync(S+'migrations').sort().filter(n=>n<before))await db.exec(f('migrations/'+n));
 if(back)for(const n of BACK)await db.exec(f(n));
 const q=async(s,p)=>(await db.query(s,p)).rows;
 const fam=(await q("select create_family('F') id"))[0].id;
 const mk=async t=>(await q('select create_family_route($1,$2) id',[fam,t]))[0].id;
 const rep=(r,s)=>q('select replace_family_route_stops($1,$2::jsonb) n',[r,JSON.stringify(s)]);
 await db.exec('set role authenticated');
 return {db,q,mk,rep,fam}};
module.exports.BACK=BACK;
// The switches of docs/FEATURE_FLAGS.md. Everything is off until somebody turns it on, so a test of a feature says so first. The switches themselves: flags.mjs.
module.exports.ON={ai_planner:{who:'everyone'},guide_discovery:{who:'everyone'},audio:{who:'everyone'},creator_earnings:{who:'everyone'}};
module.exports.turnOn=D=>D.db.exec(`update public.planner_settings set data='${JSON.stringify(module.exports.ON)}'::jsonb||data`);
