// The site is newer than the database: no plan functions yet.
const s=require('fs').readFileSync(__dirname+'/t35.js','utf8'),cut=s.indexOf(" const ANNCREW=");
const body=` await by(ME,"select create_trip('Cornwall','2027-05-14','2027-05-16',true,'We')");await D.db.exec('reset role;drop function my_trip_plans();set role authenticated');
 await run(F,async(pg,{errs})=>{const {W,btn,txt}=kit(pg);await W();await pg.evaluate(()=>lwShowScreen('library'));await W();await pg.click('.trip-head');await W(300);await pg.fill('#tripWish','Surf');await pg.press('#tripWish','Enter');await W();const t=await txt('.trip-body');ok('no plan yet, the wishes work',t.includes('Surf Your wish')&&!t.includes('Make the plan')&&(await btn('#tripList')).includes('Invite a crew'),t);ok('no page errors',!errs.length,errs)},{stops:[]});
})().catch(e=>{console.error(e);process.exit(1)})`;
new Function('require','module','__dirname','process',s.slice(0,cut)+body)(require,module,__dirname,process);
