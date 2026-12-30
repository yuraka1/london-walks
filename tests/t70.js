// The tickets themselves: added from a picture or a PDF, kept on the phone, and the code shown large.
const F=process.argv[2]||require('path').join(__dirname,'..','index.html'),run=require('./run.js'),X=n=>__dirname+'/fixtures/'+n;
const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(c?'':' '+JSON.stringify(x)));if(!c)process.exitCode=1};
const S=['Castle','Town Hall','Tower'].map((name,i)=>({name,address:name.toLowerCase()+' street',lat:50.08,lon:14.42+i*.003,visitMinutes:60,arrivalTime:'',openingHours:'',notes:'',fixed:false,kind:'museum'}));
(async()=>{await run(F,async(pg,{errs,reqs})=>{const W=(ms=300)=>pg.waitForTimeout(ms),card=()=>pg.evaluate(()=>ticketsCard.innerText.replace(/\s+/g,' '));
 await pg.evaluate(()=>{localStorage.setItem('lw-route-meta',JSON.stringify({title:'Prague',city:'Prague',date:dayKey(),startTime:'10:00'}));render();lwShowScreen('route');openTickets()});await W();
 let t=await card();ok('the sheet begins with our own tickets',/^Your tickets Add a ticket A photo, a screenshot or a PDF/.test(t)&&t.includes('What to buy'),t.slice(0,300));
 const add=async f=>{await pg.setInputFiles('#ticketFile',Array.isArray(f)?f.map(X):X(f));await pg.waitForFunction(()=>!ticketDraft?.busy,null,{timeout:20000});await W()};
 // what the scanner sees: the canvas on the screen is read again
 const read=()=>pg.evaluate(async()=>{const q=await readCodes();return Promise.all([...document.querySelectorAll('#codeRow canvas')].map(async c=>(await q(c.getContext('2d').getImageData(0,0,c.width,c.height)))[0]?.text||''))});
 await add('two-codes.png');t=await card();ok('two codes in one picture, and one question',t.startsWith('What is this ticket for? 2 codes found. Only you will see it. To show it to the others, save this walk first. Castle Town Hall Tower A pass for the whole trip'),t);
 await pg.click('.ticket-for button:has-text("Castle")');await W();t=await card();ok('it is kept for the place',t.startsWith('Your tickets Castle 2 codes. Only me Show Add another ticket Kept in your account too, and deleted a week after the walk.'),t.slice(0,200));
 await pg.click('.ticket-open');await W(700);ok('both codes are shown and can be read',JSON.stringify(await read())==='["TEST-ADULT-0001","TEST-CHILD-0002"]',await read());
 const size=await pg.evaluate(()=>{const c=document.querySelector('#codeRow canvas').getBoundingClientRect();return{w:Math.round(c.width),in:c.top>60&&c.bottom<innerHeight-100&&c.left>=0&&c.right<=innerWidth}});ok('large, and whole on the screen',size.w>300&&size.in,size);
 await pg.screenshot({path:__dirname+'/out/code.png'});
 await pg.click('#codeNext');await W(700);ok('the next code',await pg.evaluate(()=>codeCount&&document.getElementById('codeCount').textContent==='2 of 2'&&document.getElementById('codeNext').disabled));
 await pg.click('.code-slide:nth-child(2) .link');await W();ok('the whole ticket can be seen',await pg.evaluate(()=>!!document.querySelector('.code-slide:nth-child(2) img')));await pg.keyboard.press('Escape');await W();
 // PDF: the page without a code stays out
 await add('three-pages.pdf');t=await card();ok('a PDF: two pages with codes of three',t.includes('2 codes found'),t.slice(0,200));await pg.click('.ticket-for button:has-text("whole trip")');await W();
 // no code, and a file which is not a picture
 await add('no-code.png');t=await card();ok('no code: it says so',t.includes('No code found, so the whole ticket will be shown.'),t.slice(0,200));await pg.click('.ticket-for button:has-text("Tower")');await W();
 await pg.setInputFiles('#ticketFile',{name:'x.png',mimeType:'image/png',buffer:Buffer.from('nothing')});await W(800);t=await card();ok('a broken file is said in words',t.includes('This picture could not be opened.')&&!t.includes('What is this ticket for'),t.slice(0,300));
 // after the app was closed, and without a connection
 await pg.reload();await W(2500);ok('still there after the app was closed',await pg.evaluate(()=>filesHere().length)===4,await pg.evaluate(async()=>[ticketFiles.map(f=>[f.name,f.owner,f.city]),ticketOwner(),await ticketStore('readonly',s=>s.count()).catch(String),savedMeta().city,stops.length]));
 ok('what the codes say is not sent, only the picture',!reqs.some(r=>/TEST-|ticketFile|\.pdf/i.test((r.body||'')+r.url)));
 const plan=await pg.evaluate(()=>{const c=readyPlan()&&readyChecks(readyPlan()).find(c=>c.name==='Tickets');return c?.text});ok('before leaving it says the codes are here',/Codes on this phone: Castle, A pass/.test(plan||''),plan);
 ok('the stop in the plan has its tickets',await pg.evaluate(()=>[...document.querySelectorAll('.stop .stop-guide')].map(b=>b.textContent).join()).then(x=>x==='Tickets ›,Tickets ›'));
 // on the walk
 await pg.evaluate(()=>{lwShowScreen('route');startWalk()});await W(700);let b=await pg.evaluate(()=>document.querySelector('.walk-codes')?.innerText.replace(/\s+/g,' '));ok('the next stop has a button: its own two and the pass',b==='Show the tickets 4',b);
 await pg.screenshot({path:__dirname+'/out/walk-codes.png'});
 await pg.click('#weAreHere');await W(700);let r=await read();ok('at the place the codes open by themselves, its own first',r.join()==='TEST-ADULT-0001,TEST-CHILD-0002,TEST-PDF-0001,TEST-PDF-0002',r);
 await pg.click('#codeDelete');await W(700);r=await read();ok('delete takes one ticket away',r.join()==='TEST-PDF-0001,TEST-PDF-0002',r);await pg.click('#codeSheet .sheet-x');await W();
 ok('another account does not see them',await pg.evaluate(()=>{const was=ticketOwner,n=filesHere().length;window.ticketOwner=()=>'someone else';const m=filesHere().length;window.ticketOwner=was;return n===3&&m===0}));
 // with prices: a ticket in the hand is a paid ticket
 await pg.evaluate(()=>{localStorage.setItem('lw-ticket-group','{"adult":2}');localStorage.setItem('lw-tickets-ask',JSON.stringify({at:Date.now(),keys:ticketStops().map(placeKey),people:ticketPeople(),ride:false,copied:true}));takeTickets(JSON.stringify({tickets:{currency:'CZK',places:ticketStops().map((s,i)=>({place:i+1,prices:[100]})),passes:[],transport:[],discounts:[]}}));openTickets()});await W();
 const name=await pg.evaluate(()=>ticketStops()[0].name);await add('two-codes.png');await pg.click('.ticket-for button >> nth=0');await W();ok('a ticket we have is not counted any more',await pg.evaluate(n=>ticketSums(ticketsOf()).best.rows.find(w=>w.x.name===n).price===0,name));
 await pg.setViewportSize({width:320,height:568});await pg.evaluate(()=>openCodes(filesHere(),'Castle'));await W(700);ok('small phone: the code and the buttons fit',await pg.evaluate(()=>{const s=codeSheet,c=document.querySelector('#codeRow canvas').getBoundingClientRect(),d=codeDelete.getBoundingClientRect();return s.scrollWidth<=320&&c.right<=320&&d.bottom<=568&&c.width>200}));
 await pg.screenshot({path:__dirname+'/out/code-small.png'});
 ok('no page errors',!errs.length,errs);
},{stops:S})})().catch(e=>{console.error(e);process.exit(1)});
