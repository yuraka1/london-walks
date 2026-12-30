// A trip asks every crew who is going, until it is said.
const F=process.argv[2]||require('path').join(__dirname,'..','index.html'),run=require('./run.js');
const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(c?'':' '+JSON.stringify(x)));if(!c)process.exitCode=1};
(async()=>{await run(F,async(pg,{errs})=>{const W=(ms=300)=>pg.waitForTimeout(ms),sent=[],base={people:null};let down=false;
 await pg.route(/rpc\/(my_trips|my_trip_wishes|my_trip_plans|my_trip_away|my_crew_people|say_crew_people)/,r=>{const q=r.request(),h={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'};if(q.method()==='OPTIONS')return r.fulfill({status:204,headers:h});const name=new URL(q.url()).pathname.split('/').pop(),b=JSON.parse(q.postData()||'{}');let body=[];
  if(name==='my_trips')body=[{id:'t1',title:'Prague',from:null,to:null,mine:'in',status:'open',needs_ok:false,run:true,crews:[{id:'a',name:'Us',status:'in',organiser:true,mine:true,speak:true},{id:'b',name:'Ann',status:'in',mine:false},{id:'c',name:'Ben',status:'in',mine:false}]}];
  if(name==='my_crew_people')body=[{trip:'t1',crew:'a',people:base.people,known:3},{trip:'t1',crew:'b',people:[{type:'adult',count:2},{type:'child 12',count:1}],known:1},{trip:'t1',crew:'c',people:null,known:2}];
  if(name==='say_crew_people'){sent.push(b);if(down)return r.fulfill({status:503,headers:h,contentType:'application/json',body:'{"message":"down"}'});body=base.people=b.p_people}
  return r.fulfill({headers:h,contentType:'application/json',body:JSON.stringify(body)})});
 await pg.evaluate(()=>localStorage.removeItem('lw-ticket-group'));await pg.reload();await W(2500);await pg.evaluate(()=>lwShowScreen('library'));await W();if(!await pg.$('.trip-card.open'))await pg.click('.trip-head');await W();
 const text=()=>pg.evaluate(()=>document.querySelector('.trip-card').textContent.replace(/\s+/g,' '));let t=await text();
 ok('it asks: how many grown-ups and children',t.includes('Who of your crew is going?')&&t.includes('Adults')&&t.includes('Children')&&t.includes('The other crews see only the numbers and ages.'),t);
 await pg.evaluate(()=>document.querySelector('.trip-crews').open=true);ok('what the others said, and who has not',t.includes('2 adults, a child aged 12')&&t.includes('Not said yet who is going'),t);
 await pg.click('.trip-people [aria-label="More: Children"]');await W(100);await pg.selectOption('.trip-people select','8');await pg.locator('.trip-people').screenshot({path:__dirname+'/out/crew-people.png'});
 down=true;await pg.click('.trip-people button:has-text("Save")');await W(2500);ok('not saved: it says so and nothing is lost',(await text()).includes('This was not saved')&&await pg.evaluate(()=>document.querySelector('.trip-people select').value)==='8',await text());
 down=false;await pg.click('.trip-people button:has-text("Save")');await W(600);ok('only numbers and ages go out',JSON.stringify(sent.at(-1))==='{"p_trip":"t1","p_people":[{"type":"adult","count":2},{"type":"child 8","count":1}]}',sent);
 t=await text();ok('then it does not ask any more',!t.includes('Who of your crew')&&t.includes('2 adults, a child aged 8'),t);ok('the tickets count the same people',await pg.evaluate(()=>groupWords(ticketPeople()))==='2 adults, a child aged 8');
 await pg.evaluate(()=>document.querySelector('.trip-crews').open=true);await pg.click('.trip-crew button:has-text("Change")');await W();ok('and it can be changed',await pg.evaluate(()=>document.querySelector('.trip-people select')?.value)==='8');
 ok('no page errors',!errs.length,errs)},{stops:[]})})().catch(e=>{console.error(e);process.exit(1)});
