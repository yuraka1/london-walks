// How many of a crew are going: said by the crew itself, seen only by the crews of the trip, and nothing but numbers.
const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(c?'':' '+JSON.stringify(x)));if(!c)process.exitCode=1};
const ME='11111111-1111-4111-8111-111111111111',ANN='44444444-4444-4444-8444-444444444444',BEN='55555555-5555-4555-8555-555555555555',KID='33333333-3333-4333-8333-333333333333';
(async()=>{const D=await require('./db.js')();
 await D.db.exec(`reset role;create or replace function auth.uid() returns uuid language sql stable as $$select coalesce(nullif(current_setting('t.u',true),''),'${ME}')::uuid$$;insert into auth.users values('${ANN}','ann@e.com'),('${BEN}','ben@e.com'),('${KID}','kid@e.com');insert into family_members values('${D.fam}','${KID}','member');set role authenticated`);
 const root=async q=>{await D.db.exec('reset role');try{return (await D.db.query(q)).rows}finally{await D.db.exec('set role authenticated')}};
 const by=async(u,q,p=[])=>{await D.db.exec(`set t.u='${u}'`);try{return Object.values((await D.q(q,p))[0])[0]}finally{await D.db.exec("set t.u=''")}},no=async(u,q,p)=>{try{await by(u,q,p);return ''}catch(e){return e.message}};
 const [trip]=await root(`insert into trips(title,created_by) values('Trip','${ME}') returning id`),[c1]=await root(`insert into trip_crews(trip_id,name,family_id,status,created_by) values('${trip.id}','Us','${D.fam}','in','${ME}') returning id`),[c2]=await root(`insert into trip_crews(trip_id,name,status,created_by) values('${trip.id}','Ann','in','${ANN}') returning id`);await root(`insert into trip_people(trip_id,user_id,crew_id) values('${trip.id}','${ME}','${c1.id}'),('${trip.id}','${ANN}','${c2.id}')`);
 const say=(u,p)=>[u,'select say_crew_people($1,$2::jsonb)',[trip.id,p===null?null:JSON.stringify(p)]],see=u=>by(u,'select my_crew_people()');
 ok('nothing is shown until it is said',(await see(ANN)).length===0);
 const r=await by(...say(ME,[{type:'adult',count:2,name:'Alex'},{type:'child 8',count:1}]));ok('only kinds and numbers are kept',JSON.stringify(r)==='[{"type":"adult","count":2},{"type":"child 8","count":1}]'||r.every(x=>Object.keys(x).sort().join()==='count,type')&&r.length===2,r);
 const l=await see(ANN);ok('the other crew sees it',l.length===1&&l[0].crew===c1.id&&l[0].people.length===2,l);ok('a stranger does not',(await see(BEN)).length===0&&/not in this trip/.test(await no(...say(BEN,[{type:'adult',count:1}]))));
 ok('nothing else can be written there',(await Promise.all([[{type:'Anna',count:1}],[{type:'adult',count:0}],[{type:'child 18',count:1}],[],{a:1}].map(p=>no(...say(ME,p))))).every(m=>/who is going/.test(m)));
 await by(...say(ME,null));ok('it can be taken back',(await see(ANN)).length===0);
 await by(...say(ANN,[{type:'adult',count:1}]));await root(`delete from trip_people where user_id='${ME}'`);await root(`delete from family_members where user_id='${KID}'`);ok('who is not in the trip any more does not see it',(await see(KID)).length===0);
})().catch(e=>{console.error(e);process.exit(1)});
