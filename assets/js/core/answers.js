const SHORT_RULE='short is where the walk is, in one or two words and at most 14 characters, in my language: the city, or its part when the whole walk stays in one part.';
const BEST_RULE='best is only for a place where the time of day really matters: a view at sunset, lights after dark, no crowds early in the morning. from and to are the best hours there on that date, in local time; sun is "sunset", "dark" or empty; why says it in at most six words, in the language of the notes. Leave best out for every other place, and do not make us wait for it.';
const PLAN_RULES=`How to plan: check opening hours for that date and leave out closed places. If you could not check hours or tickets, say so in notes; never invent details. Use real distances and walking times, put stops in the shortest sensible order, and keep the start and finish I gave. Keep all stops of one day in one area within walking distance; put a place that needs a ride on a day of its own or on the day when we are near it anyway. Name each place once in the whole plan: going back to the hotel or home is not a stop. Never move bookings, trains or meetings with a fixed time: plan the other stops around them and leave time to get there. If a forecast is available, put outdoor stops in the driest hours. Plan food for every day: a lunch stop when the walk overlaps 12:00–14:30, dinner when it overlaps 18:00–20:30, and a café or snack stop when it lasts over 4 hours without a meal, next to stops already on the route. When a walk between two stops takes over 20 minutes, say in notes which bus or train to take.
Fields: visitMinutes is the time you recommend for a normal visit to that very place, with queues. fixedTime is true only when I must be there at arrivalTime. indoors is false for places mostly in the open air. meal is true for stops to eat. kind is what the place is: museum, castle, church, show, food, shop, park, outside, fun or sight. base is "hotel" for the place where we sleep, "car" for a car park where we leave the car, "station" for the station where we arrive by train, otherwise empty: put our hotel first on the day we arrive and only once; when we come by car or by train, put a real car park or the station first on that day. We go back to them at the end of the day by ourselves, so never repeat them. Add none of them when I did not say so. Every stop has lat and lon. At most 12 stops a day.`;
// The whole answer is one block of JSON: ChatGPT shows a Copy button on it, and nothing else has to be read.
const FAR_RULE='If nothing there has what we like, take the nearest place that really has it, not a more famous one further away, start the walk at that place, and say in the notes of the first stop how far it is and how to get there.';
const NEAR_RULE='Distance matters most: of all the places that have what we like, choose the ones nearest to that point. If what we like names another city or area, plan the walk there instead. ';
function tripPrompt(brief,days=0,near=false){return `Plan a walking route for me: ${brief}
${near?NEAR_RULE:''}${FAR_RULE}
${days?`Plan exactly ${days} ${days===1?'day':'days'}. `:''}Today is ${dayKey()}. If something is missing, choose sensibly and do not ask me questions.

Reply with ONE JSON code block and nothing else: no introduction, no explanation, no pictures, no maps, no tables, no links, no citations. Put anything I should know in the notes of the stop.

{"title":"Route name","short":"Where","city":"City","date":"YYYY-MM-DD","startTime":"10:00","stops":[{"day":1,"name":"Name","address":"Full address, city, country","lat":0.0,"lon":0.0,"arrivalTime":"10:30","visitMinutes":60,"fixedTime":false,"indoors":true,"meal":false,"kind":"museum","base":"","openingHours":"Opening hours for this date","notes":"What to see first, ticket, what to book. One or two short sentences","best":{"from":"16:00","to":"16:45","sun":"sunset","why":"Lights on the river"}}],"extras":[{"day":1,"name":"Name","address":"Full address, city, country","lat":0.0,"lon":0.0,"visitMinutes":45,"why":"Why it is worth it, in a few words"}]}

${SHORT_RULE} ${BEST_RULE} ${PLAN_RULES} Fill each day for the hours I gave without rushing: enough places, not as many as possible. In extras give up to 3 more places a day, close to the way of that day, which I can add myself; do not count them in the times. For several days number them from 1 in day and plan each on its own; date and startTime are for the first day.`}
function ideasPrompt(brief,ideas){return `Make one, two or three separate walks from our family's ideas. About us: ${brief}
Today is ${dayKey()}. If something is missing, choose sensibly and do not ask me questions.

Ideas:
${ideas.map((idea,i)=>(i+1)+'. '+idea.title).join('\n')}

Reply with ONE JSON code block and nothing else: no introduction, no explanation, no pictures, no maps, no tables, no links, no citations. Put anything I should know in the notes of the stop.

{"walks":[{"title":"Route name","short":"Where","city":"City","date":"YYYY-MM-DD","startTime":"10:00","ideas":[1,2],"stops":[{"name":"Name","address":"Full address, city, country","lat":0.0,"lon":0.0,"arrivalTime":"10:30","visitMinutes":60,"fixedTime":false,"indoors":true,"meal":false,"kind":"museum","base":"","openingHours":"Opening hours for this date","notes":"What to see, ticket, what to book. One or two short sentences","best":{"from":"16:00","to":"16:45","sun":"sunset","why":"Lights on the river"}}]}]}

How to group: one walk is one day. Put ideas that are close to each other in the same walk and ideas in different areas in different walks. The ideas may be in any language and with spelling mistakes: read them as they were meant. Turn every idea you use into a real place; an idea that holds several things, like “a theatre and a toy shop”, becomes a stop for each of them. Leave out ideas that do not fit instead of forcing them in, and list the numbers of the ideas used in ideas. Use a different date for each walk; leave date empty when I gave none.
${SHORT_RULE} ${BEST_RULE} ${PLAN_RULES}`}
// Finds the route in whatever was copied: with or without text around it, code marks, curly quotes or a comma too many.
function readJson(text,fit){
 const pieces=source=>{const found=[];for(let i=source.search(/[{[]/);i>=0&&i<source.length;){
   if(!/[{[]/.test(source[i])){i++;continue}
   let depth=0,quoted=false,j=i;for(;j<source.length;j++){const c=source[j];if(quoted){if(c==='\\')j++;else if(c==='"')quoted=false;}else if(c==='"')quoted=true;else if(c==='{'||c==='[')depth++;else if((c==='}'||c===']')&&!--depth)break;}
   if(j>=source.length){i++;continue}
   found.push(source.slice(i,j+1));i=j+1;}
  return found};
 const tidy=text.replace(/[\u201c\u201d\u201e\u00ab\u00bb]/g,'"').replace(/\u00a0/g,' ').replace(/,\s*([}\]])/g,'$1');
 for(const source of [text,text.replace(/,\s*([}\]])/g,'$1'),tidy])for(const piece of pieces(source)){
  let data=null;try{data=JSON.parse(piece)}catch(e){continue}
  const good=fit(data);if(good)return good===true?data:good;
 }
 return null;
}
function readPlan(text){
 const data=readJson(text,data=>{
  if(Array.isArray(data)&&Array.isArray(data[0]?.stops))data={walks:data};
  if(Array.isArray(data)&&data[0]?.name)data={stops:data};
  if(data?.walks?.[0]?.title==='Route name')data=data.walks[0];
  if(Array.isArray(data?.walks)&&data.walks.some(w=>w?.stops?.length))return data;
  if(data?.title==='Route name'&&data.stops?.[0]?.name==='Name')throw Error('This is the question, not the answer. In ChatGPT tap Copy on the answer, then come back.');
  if(Array.isArray(data?.stops)&&data.stops.length)return data;
  return null;
 });
 if(data)return data;
 const tidy=text.replace(/[\u201c\u201d\u201e\u00ab\u00bb]/g,'"');
 throw Error(/"stops"/.test(tidy)?'The answer is cut off or damaged. Ask ChatGPT to send the whole JSON again.':'There is no route in this text. In ChatGPT tap Copy on the answer, then come back.');
}
// The app speaks English, the guides speak the language of the reader: chosen in the menu, or else that of the phone, or of the plan.
const LANGUAGES='ar bg ca cs da de el en es et fi fr he hi hr hu id it ja ko lt lv ms nb nl pl pt ro ru sk sl sr sv th tr uk vi zh'.split(' ');
const langName=code=>{if(code==='zh')return 'Simplified Chinese';try{return new Intl.DisplayNames('en',{type:'language'}).of(code)||code}catch(e){return code}},wrote=(data,lang)=>{const said=String(data?.language||'').toLowerCase().split(/[-_]/)[0];return LANGUAGES.includes(said)?said:lang};
const plainGuide=g=>({place:g.place,rooms:g.rooms.map(r=>({room:r.room,floor:r.floor,items:r.items.map(({name,number,why,kids,source})=>({name,number,why,kids,source}))})),practical:g.practical});
// Whatever comes in, from ChatGPT or from the family's copy, gets the same plain shape.
const guideLine=x=>({text:plain(x?.text??x).slice(0,400),source:guideLink(x?.source)?.href||''}),guideLines=list=>(Array.isArray(list)?list:[]).map(guideLine).filter(x=>x.text).slice(0,8);
function shapeGuide(data,name){
 const line=guideLine,lines=guideLines,day=d=>/^\d{4}-\d\d-\d\d$/.test(d||'')?d:dayKey();
 return {id:String(data.id||'').slice(0,20),...(data.from?{from:plain(data.from).slice(0,60)}:{}),...(LANGUAGES.includes(data.lang)?{lang:data.lang}:{}),...(data.shared?{shared:true}:{}),at:Number(data.at)||0,made:day(data.made),visit:day(data.visit),place:plain(data.place).slice(0,160)||name,today:lines(data.today),closed:lines(data.closed),
  rooms:(Array.isArray(data.rooms)?data.rooms:[]).slice(0,20).map(r=>({room:plain(r?.room).slice(0,120),floor:plain(r?.floor).slice(0,60),items:(Array.isArray(r?.items)?r.items:[]).slice(0,12).map(i=>({name:plain(i?.name).slice(0,160),number:plain(i?.number).slice(0,60),why:plain(i?.why).slice(0,500),kids:plain(i?.kids).slice(0,300),source:guideLink(i?.source)?.href||'',seen:false})).filter(i=>i.name)})).filter(r=>r.items.length),
  practical:(Array.isArray(data.practical)?data.practical:[]).slice(0,8).map(p=>({what:plain(p?.what).slice(0,60),...line(p)})).filter(p=>p.text)};
}
// A second look: the whole answer goes back to ChatGPT with our question, and comes back corrected in the same form.
function checkPrompt(set){
 return `Another assistant has answered the question below. Check its answer like a strict expert on tickets who trusts nothing: open the official pages now and compare every price, link and rule with them. Look for the wrong money, an online price mixed with one from the door, a price of another date or another person, one ticket where two are needed, a combined or family ticket that was missed, and a recommendation that does not follow from the prices. Correct what is wrong, keep what is right, and send the WHOLE answer again in the same form. In check of a place say only what is still not sure after your own search.

THE ANSWER TO CHECK:
${set.raw}

THE QUESTION:
${set.question}`;
}
