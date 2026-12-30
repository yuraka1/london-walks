function dayName(d,long=false){return 'Day '+d.n+(d.date?' · '+new Date(d.date+'T12:00:00').toLocaleDateString('en-GB',long?{weekday:'long',day:'numeric',month:'long'}:{weekday:'short',day:'numeric'}):'')}
const WEEK=['sun','mon','tue','wed','thu','fri','sat'],DAY_WORD='(sun|mon|tue|wed|thu|fri|sat)[a-z]*';
// Hours checked for one day stand first: "28 Dec 2026: closed (bank holiday) · Usually: ...". They count for that day only.
const dayLabel=date=>new Date(date+'T12:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}).replace('Sept','Sep');
function datedHours(text){const m=String(text||'').match(/^(\d{1,2} [A-Z][a-z]{2} \d{4}): (.*?)(?: · Usually: ([\s\S]*))?$/);return m?{day:m[1],text:m[2],usual:m[3]||'',why:m[2].match(/^closed \((.+)\)$/)?.[1]||''}:null}
const checkedFor=(s,date)=>{const d=date&&datedHours(s.openingHours);return d&&d.day===dayLabel(date)?d:null};
function openHours(text,date){
 const dated=datedHours(text);
 if(dated){if(!date||dated.day!==dayLabel(date)||dated.text==='not confirmed')return openHours(dated.usual,date);return /^closed/.test(dated.text)?{closed:true,named:false,why:dated.why}:openHours(dated.text,'')}
 const t=String(text||'').toLowerCase().replace(/[–—−]/g,'-').replace(/(\d|m|day)\s+(to|until|till)\s+/g,'$1-').replace(/\s+/g,' ');if(!t||/varies|vary|unclear|unknown/.test(t))return null;
 const today=date?new Date(date+'T12:00:00').getDay():null,mins=(h,m,half)=>{let x=Number(h);if(half==='pm'&&x<12)x+=12;if(half==='am'&&x===12)x=0;return x*60+Number(m||0)};let last=null;
 const parts=[];for(const c of t.split(/[;\n|·]|,(?=\s*(?:sun|mon|tue|wed|thu|fri|sat|closed|last))|\.(?=\s|$)/)){
  const days=new Set();let rest=c.replace(new RegExp(DAY_WORD+'\\s*-\\s*'+DAY_WORD,'g'),(_,a,b)=>{let i=WEEK.indexOf(a);for(;;i=(i+1)%7){days.add(i);if(i===WEEK.indexOf(b))break}return ' '}).replace(new RegExp('\\b'+DAY_WORD,'g'),(_,a)=>{days.add(WEEK.indexOf(a));return ' '});
  if(/\b(daily|every day|all week)\b/.test(rest))WEEK.forEach((_,i)=>days.add(i));if(/\bweekdays?\b/.test(rest))[1,2,3,4,5].forEach(i=>days.add(i));if(/\bweekends?\b/.test(rest))[0,6].forEach(i=>days.add(i));
  const entry=rest.match(/last (?:entry|admission|orders|entries)[^0-9]*(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?/);if(entry){last=mins(entry[1],entry[2],entry[3]);rest=rest.replace(entry[0],' ')}
  const ranges=[...rest.matchAll(/(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?\s*-\s*(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?/g)].filter(m=>m[2]||m[5]||m[3]||m[6]).map(m=>{const b=mins(m[4],m[5],m[6]);let a=mins(m[1],m[2],m[3]||(m[6]&&Number(m[1])<=12&&mins(m[1],m[2],m[6])<b?m[6]:''));return [a,b<=a?b+1440:b]}).filter(([a,b])=>a<1440&&b<=2880);
  const all=/24 ?hours|24\/7|always open|open all day|open access|no opening hours/.test(rest)?[[0,1440]]:[],closed=/\bclosed\b/.test(rest)&&!ranges.length;if(ranges.length||all.length||closed)parts.push({days,ranges:[...ranges,...all],closed});else if(days.size)return null;
 }
 const named=parts.filter(p=>p.days.size);if(named.length&&today===null)return null;const mine=named.filter(p=>p.days.has(today)),use=mine.length?mine:named.some(p=>!p.closed)?[]:parts.filter(p=>!p.days.size);if(!use.length)return null;
 if(use.some(p=>p.closed))return use.length===1||mine.length?{closed:true,named:!!mine.length}:null;const all=use.flatMap(p=>p.ranges);return {open:Math.min(...all.map(x=>x[0])),close:Math.max(...all.map(x=>x[1])),last};
}
const lateBack=a=>!a.last?'':a.t.back.at&&a.t.back.at>a.last&&a.last>'04:00'?'The last ride back is at '+a.last+', and your day ends at about '+a.t.back.at+'.':'';
const localStamp=ms=>dayOfMs(ms)+'T'+hourText(ms);
const dayOfMs=ms=>{const d=new Date(ms);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')},minutesOf=t=>Number(t.slice(0,2))*60+Number(t.slice(3));
const lengthWords=o=>o.length+' '+(o.length===1?o.unit.slice(0,-1):o.unit);
const hourText=ms=>String(new Date(ms).getHours()).padStart(2,'0')+':'+String(new Date(ms).getMinutes()).padStart(2,'0');
// Times between places that were already asked for: trying another start needs no new question.
const pairTimes=new Map(),pairKey=(a,b)=>[a.lat,a.lon,b.lat,b.lon].map(x=>Number(x).toFixed(5)).join();
const dayMin=ms=>{const d=new Date(ms);return d.getHours()*60+d.getMinutes()};
function mealHour(s,at){
 const planned=clockMs(s.arrivalTime);if(!Number.isFinite(planned))return NaN;const own=dayMin(planned);if(own>=(MORNING_MEAL.test(s.name)?420:660)&&own<=1320)return own;
 return MORNING_MEAL.test(s.name)?540:Math.abs(at-795)<=Math.abs(at-1155)?795:1155;
}
const MORNING_MEAL=/breakfast|brunch|coffee|caf[eé]|bakery|завтрак|кофе|кафе|сніданок|кав/i;
// The fewest stops that had to move: the rest keep their order among themselves.
function movedIn(before,after){
 const at=after.map(s=>before.indexOf(s)),long=at.map(()=>1),from=at.map(()=>-1);let end=0;
 at.forEach((v,i)=>{for(let j=0;j<i;j++)if(at[j]<v&&long[j]+1>long[i]){long[i]=long[j]+1;from[i]=j}if(long[i]>long[end])end=i});
 const stay=new Set();for(let i=end;i>=0;i=from[i])stay.add(after[i]);return new Set(after.filter(s=>!stay.has(s)));
}
function lwPlaceOpenAt(place,date){
 // Places API (New) periods use {day,hour,minute}. currentOpeningHours includes holiday hours.
 const periods=(place.currentOpeningHours||place.regularOpeningHours)?.periods;
 if(!Array.isArray(periods))return null;
 const week=7*1440,at=p=>(Number(p.day)||0)*1440+(Number(p.hour)||0)*60+(Number(p.minute)||0);
 const now=date.getDay()*1440+date.getHours()*60+date.getMinutes();
 return periods.some(({open,close})=>{
  if(!open)return false;
  if(!close)return true; // open 24 hours
  const from=at(open);let to=at(close);if(to<=from)to+=week;
  return (now>=from&&now<to)||(now+week>=from&&now+week<to);
 });
}
function stayText(minutes){const n=Math.round(Number(minutes));return !(n>0)?'':n>=60?Math.floor(n/60)+' h'+(n%60?' '+n%60+' min':''):n+' min'}
const nowText=()=>{const now=timeText(Math.ceil(Date.now()/(5*MIN))*5*MIN);return clockMs(now)<Date.now()-MIN?'23:55':now};
const long5=n=>n<60?n+' min':Math.floor(n/60)+' h'+(n%60?' '+n%60+' min':'');
// The person must be there at a given time: a table, a train, the end of parking, a meeting.
// All arrival times here are estimates, so they are rounded and shown as "about".
const DEFAULT_STAY=30,MIN=60000;
const legTimes=new Map(); // walking minutes between two stops, from the routing service
function clock(value){const m=/^(\d{1,2}):(\d{2})/.exec(String(value||'').trim());return m&&Number(m[1])<24&&Number(m[2])<60?m[1].padStart(2,'0')+':'+m[2]:''}
function clockMs(value){const time=clock(value);if(!time)return NaN;const d=new Date();d.setHours(Number(time.slice(0,2)),Number(time.slice(3)),0,0);return d.getTime()}
function timeText(ms){const d=new Date(ms);return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')}
function about(ms){return timeText(Math.round(ms/(5*MIN))*5*MIN)}
function dayKey(d=new Date()){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function hasSetTime(s){return !!s.fixed&&!!clock(s.arrivalTime)}
function slackOf(s){const n=Number(s.slack);return s.slack!==''&&s.slack!=null&&Number.isFinite(n)?n:10}
function lateBy(rows,stop){const row=rows.find(r=>r.stop===stop);return row?(row.eta-clockMs(stop.arrivalTime))/MIN:NaN}
function isLate(stop,minutes){return minutes>=slackOf(stop)+3&&minutes<=180}
function isMuted(stop,minutes){const ok=stop.lateAccepted;return stop.lateOff===dayKey()||(ok?.day===dayKey()&&minutes<=ok.minutes+10)}
function names(list){return list.length>2?list.slice(0,2).map(s=>s.name).join(', ')+' and '+(list.length-2)+' more':list.map(s=>s.name).join(' and ')}
function lateText(minutes){const n=Math.round(minutes/5)*5;return n<=0?'on time':n<60?n+' min late':Math.floor(n/60)+' h '+(n%60?n%60+' min ':'')+'late'}
const inTime=n=>n<60?n+' min':Math.floor(n/60)+' h'+(n%60?' '+n%60+' min':'');
function londonNow(){return Date.parse(new Date().toLocaleString('sv-SE',{timeZone:'Europe/London'}).replace(' ','T')+'Z')}
// Minutes after midnight UTC when the sun goes down there on that day, or null where it does not.
function sunsetUtc(lat,lon,date){
 const rad=Math.PI/180,day=Math.floor((Date.parse(date+'T12:00:00Z')-Date.UTC(Number(date.slice(0,4)),0,0))/86400000),g=2*Math.PI/365*(day-1+6/24);
 const eq=229.18*(.000075+.001868*Math.cos(g)-.032077*Math.sin(g)-.014615*Math.cos(2*g)-.040849*Math.sin(2*g)),dec=.006918-.399912*Math.cos(g)+.070257*Math.sin(g)-.006758*Math.cos(2*g)+.000907*Math.sin(2*g)-.002697*Math.cos(3*g)+.00148*Math.sin(3*g);
 const h=Math.cos(90.833*rad)/(Math.cos(lat*rad)*Math.cos(dec))-Math.tan(lat*rad)*Math.tan(dec);return Math.abs(h)>1?null:720-4*(lon-Math.acos(h)/rad)-eq;
}
function atHour(ms,hour){const d=new Date(ms);d.setHours(0,0,0,0);return d.getTime()+hour*HOUR}
