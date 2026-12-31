const metres=(a,b)=>haversine(Number(a.lat),Number(a.lon),Number(b.lat),Number(b.lon));
const pathOf=list=>list.slice(1).reduce((n,s,i)=>n+metres(list[i],s),0);
// How far apart the places of a day are, in whatever order they are visited: the shortest net that joins them all.
function spread(list,cost=m=>m){
 if(list.length<2)return 0;
 const near=list.map(s=>metres(list[0],s)),left=new Set(list.keys());left.delete(0);let sum=0;
 while(left.size){let k=-1;left.forEach(i=>{if(k<0||near[i]<near[k])k=i});sum+=cost(near[k]);left.delete(k);left.forEach(i=>{near[i]=Math.min(near[i],metres(list[k],list[i]))});}
 return sum;
}
// A ride with waiting. Only for planning: the real time comes from the bus or the train.
const rideGuess=(a,b)=>15+metres(a,b)*1.2/420;
// Free time before a later set time goes to a place that is better later: you come to it at its best hour, when all still fits.
const BEST_WAIT=150;
// The weather of the walk lies on the map; a tap tells more.
const SKY_ICONS={sun:'<circle cx="12" cy="12" r="5" fill="#f5a300"/><path d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3M4.6 4.6l2.1 2.1M17.3 17.3l2.1 2.1M4.6 19.4l2.1-2.1M17.3 6.7l2.1-2.1" stroke="#f5a300" stroke-width="2" stroke-linecap="round"/>',moon:'<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.500 10.500z" fill="#5a6b9a"/>',cloud:'<path d="M7 19a5 5 0 0 1 0-10 6 6 0 0 1 11.500 1.500A4.300 4.300 0 0 1 18 19z" fill="#8497a8"/>',rain:'<path d="M7 14.500a4.500 4.500 0 0 1 0-9 5.500 5.500 0 0 1 10.500 1.400A3.900 3.900 0 0 1 17 14.500z" fill="#6d8297"/><path d="M8 17.500l-1.200 4M12.500 17.500l-1.200 4M17 17.500l-1.200 4" stroke="#2477c9" stroke-width="2" stroke-linecap="round"/>',snow:'<path d="M7 14a4.500 4.500 0 0 1 0-9 5.500 5.500 0 0 1 10.500 1.400A3.900 3.900 0 0 1 17 14z" fill="#8497a8"/><circle cx="7.500" cy="19" r="1.600" fill="#5b9bd5"/><circle cx="12.500" cy="21" r="1.600" fill="#5b9bd5"/><circle cx="17" cy="18.500" r="1.600" fill="#5b9bd5"/>',wind:'<path d="M2 9h12a3 3 0 1 0-3-3M2 14h16a3 3 0 1 1-3 3M2 19h7" fill="none" stroke="#5d7488" stroke-width="2" stroke-linecap="round"/>'};
// Where a group of stops makes a day longer by the least; never before a place that was already visited.
function bestSpot(list,group){
 let at=list.length,cost=Infinity;
 for(let i=list.reduce((n,s,k)=>s.visited?k:n,-1)+1;i<=list.length;i++){const c=pathOf([...list.slice(0,i),...group,...list.slice(i)]);if(c<cost-1){cost=c;at=i;}}
 return at;
}
function sameSpot(a,b){return samePlaceName(a.name,b.name,1)&&metres(a,b)<400}
// A point that is not a stop: where people stood when they started, or a station they finish at. The same point is always the same object.
const points=new Map();
const parkRide=s=>/\bpark (and|&) ride\b/i.test(s?.name||'');
const upper=t=>t&&t[0].toUpperCase()+t.slice(1);
const awayText=(a,b)=>{const m=footMinutes(a,b);return m>TOO_FAR?'about '+kmText(metres(a,b)*1.2)+' away':'about '+Math.max(1,Math.round(m))+' min on foot'};
// Stations and stops of every kind. Trains, metro and trams come first; when none of them is close, also buses. A stop that is no railway station says so in its name.
const STOP_KINDS=[['train_station',''],['subway_station',''],['light_rail_station','tram'],['bus_station','bus'],['bus_stop','bus'],['ferry_terminal','boat'],['transit_station','stop']],stopKind=name=>/\((tram|bus|boat|stop)\)$/.exec(name||'')?.[1]||'',stopWords=name=>{const k=stopKind(name),bare=name.replace(/ \((tram|bus|boat|stop)\)$/,'');return k==='boat'?bare+' pier':k==='bus'&&/bus station$/i.test(bare)?bare:k?bare+(k==='stop'?' stop':' '+k+' stop'):name+' station'},rideWord=name=>({tram:'Tram',bus:'Bus',stop:'Bus',boat:'Boat'}[stopKind(name)]||'Train');
// What we like never goes out without a place: “seals” alone brought a walk at the other end of the country.
const nearOld=near=>!!near&&!(Date.now()-near.at<30*MIN);
function plain(value){return String(value??'').replace(/【[^】]*】/g,'').replace(/\s*\[\d+\](?!\()/g,'').replace(/\[([^\]]*)\]\(https?:[^)]*\)/g,'$1').replace(/\*\*/g,'').trim()}
// ChatGPT names the right place but often puts it a few hundred metres off, so each one is looked up again close by.
// Only a clear match within 3 km is taken; without an answer everything stays as it was.
const placeWords=v=>String(v||'').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f'’]/g,'').split(/[^\p{L}\p{N}]+/u).filter(w=>w.length>1&&!/^(the|of|and|an|in|at|on|by|saint)$/.test(w));
function samePlaceName(a,b,least=.6){const x=new Set(placeWords(a)),y=new Set(placeWords(b)),both=[...x].filter(w=>y.has(w)).length;return both>0&&both===Math.min(x.size,y.size)&&both/Math.max(x.size,y.size)>=least}
// A harbour is not the Harbour Hotel, and a beach is not the café on it: such a word has to be on both sides.
const KIND_WORDS=['hotel','hostel','cafe','restaurant','bar','pub','inn','office','parking','station','shop','store','school','apartments','cottage','house','beach'];
function samePlace(found,wanted,city=''){
 if(!found.name||/^(highway|route|boundary|place|landuse)$/.test(found.group||''))return false; // a path, a road or a town has no single point
 const a=placeWords(found.name),b=placeWords(wanted),type=String(found.type||'');
 if(KIND_WORDS.some(k=>a.includes(k)&&!b.includes(k)||b.includes(k)&&!a.includes(k)&&type!==k))return false;
 return samePlaceName(found.name,wanted)||type==='station'&&samePlaceName(found.name+' station',wanted)||!!city&&samePlaceName(found.name+' '+city.split(',')[0],wanted,1);
}
const boxAround=(stop,d=.027)=>{const lat=Number(stop.lat),lon=Number(stop.lon),wide=d/Math.max(.2,Math.cos(lat*Math.PI/180));return {w:(lon-wide).toFixed(4),e:(lon+wide).toFixed(4),n:(lat+d).toFixed(4),s:(lat-d).toFixed(4)}};
// Places that were compared with the map once are not asked about again.
const exactKey=s=>placeKey(s)+'|'+Number(s.lat).toFixed(4)+','+Number(s.lon).toFixed(4);
// The part of a town and the town, never a street or a house.
function townName(p={}){
 const town=p.type==='city'?p.name:p.city||p.county||(p.type==='house'||p.type==='street'?'':p.name)||p.state||'',part=p.type==='city'?'':[p.district,p.locality,/^(district|locality|other)$/.test(p.type)?p.name:''].find(x=>x&&x!==town)||'';
 return [part,town].filter(Boolean).map(x=>plain(x).slice(0,60)).join(', ');
}
const bareStation=t=>plain(t).slice(0,80).replace(/ (railway |train |underground |tube |metro |rail )?station$/i,'')||plain(t).slice(0,80);
const stopTag=p=>({station:'',halt:'',tram_stop:'tram',bus_stop:'bus',bus_station:'bus',ferry_terminal:'boat'}[p.osm_value]??null);
function haversine(a,b,c,d){const R=6371000,p=Math.PI/180,dl=(c-a)*p,dn=(d-b)*p;return 2*R*Math.asin(Math.sqrt(Math.sin(dl/2)**2+Math.cos(a*p)*Math.cos(c*p)*Math.sin(dn/2)**2))}
function decodePolyline6(str){
 let index=0,lat=0,lon=0,points=[];
 while(index<str.length){
  let result=0,shift=0,b;
  do{b=str.charCodeAt(index++)-63;result|=(b&0x1f)<<shift;shift+=5}while(b>=0x20);
  lat+=(result&1)?~(result>>1):(result>>1);
  result=0;shift=0;
  do{b=str.charCodeAt(index++)-63;result|=(b&0x1f)<<shift;shift+=5}while(b>=0x20);
  lon+=(result&1)?~(result>>1):(result>>1);
  points.push([lat/1e6,lon/1e6]);
 }
 return points;
}
const STAY_NEAR=100,STAY_AWAY=150;
const stayKey=s=>placeKey(s)+'|'+(s.day||0)+'|'+dayKey();
// When we were there, as far as it is known. The phone sees it roughly, so the hours are rounded.
function visitWords(s){
 const came=Date.parse(s.actualArrivalAt||''),gone=Date.parse(s.actualDepartureAt||''),a=Number.isFinite(came)?about(came):'',b=Number.isFinite(gone)?about(gone):'';
 return a&&b?a===b?'Here at about '+a:'Here from about '+a+' to '+b:a?'Here from about '+a:b?'Left at about '+b:'';
}
function legKey(a,b){return [a.lat,a.lon,b.lat,b.lon].map(v=>Number(v).toFixed(5)).join()}
function footMinutes(a,b){return legTimes.get(legKey(a,b))??legTimes.get(legKey(b,a))??haversine(Number(a.lat),Number(a.lon),Number(b.lat),Number(b.lon))*1.3/75}
// Over 20 minutes on foot the list offers transport for that stretch. A chosen ride counts in all
// estimates: leaving times, warnings and the rain check.
const LONG_WALK=20,TOO_FAR=60;
const kmText=m=>m>=9500?Math.round(m/1000)+' km':(m/1000).toFixed(1)+' km';
const INDOORS=/museum|galler|theatre|theater|cinema|cathedral|church|abbey|chapel|minster|library|arcade|shop|store|mall|café|\bcafe|coffee|restaurant|\bpub\b|\bbar\b|kitchen|bakery|tea ?room|hotel|\bhall\b|palace|aquarium|station|exhibition|centre|bookshop|\binn\b|tavern|covered market/i;
const OUTDOORS=/\bparks?\b|garden|square|bridge|heath\b|common\b|\bhill\b|river|canal|lake|\bpond|pier\b|view|terrace|roof|street|\blane\b|\bwalk\b|embankment|\bzoo\b|market|cemetery|beach|trail|mews|\byard\b|wood\b|woods|forest|meadow|monument|statue|circus|\bwharf|dock/i;
const MUDDY=/heath\b|common\b|\bhill\b|trail|wood\b|woods|forest|meadow/i;
function placeKey(s){return (s.name||'')+'|'+(s.address||'')}
// [key, sign, words, under a roof?, how it is called]. Cyrillic words are matched by their beginning.
const KINDS=[
 ['museum','🏛️','Museum',true,/museum|\bgaller(y|ies)\b|\btate\b|\bv&a\b|exhibition|musée|museo|muzeum|galleria|galerie/i,/музе|галере|выставк|виставк/i],
 ['castle','🏰','Castle or palace',true,/castle|palace|tower of london|\bfort(ress)?\b|château|castello|palazzo|schloss|\bhrad\b/i,/замок|замк|дворец|дворц|палац|крепост|фортец/i],
 ['church','⛪','Church',true,/church|cathedral|abbey|chapel|minster|basilica|synagogue|mosque|temple|kostel|katedr|\bdom\b|duomo/i,/церк|собор|храм|костел|костёл|часовн|каплиц|монастыр|синагог|мечет|базилик/i],
 ['show','🎭','Theatre or cinema',true,/theatre|theater|cinema|\bopera\b|concert|playhouse|divadlo|teatro|théâtre/i,/театр|кинотеатр|кіно|опер[аы](?![а-яё])|филармон|філармон|концерт|цирк/i],
 ['fun','🎡','For fun',null,/\bzoo\b|aquarium|playground|\bfair\b|funfair|theme park|legoland|\bice rink\b|london eye|science cent|planetarium/i,/зоопарк|аквариум|акваріум|аттракцион|атракціон|детск[а-я]+ площадк|дитяч[а-яі]+ майданчик|каток|ковзанк|планетари|планетарі/i],
 ['food','🍽️','Food',true,null,null],
 ['shop','🛍️','Shop',true,/\bshops?\b|\bstore\b|\bmall\b|\barcade\b|bookshop|souvenir|hamleys|harrods|selfridges|\bmarkets?\b|department/i,/магазин|крамниц|торгов[а-яі]+ (центр|дом)|сувенир|сувенір|универмаг|універмаг|пассаж|рынок|ринок|ярмар/i],
 ['park','🌳','Park or garden',false,/\bparks?\b|\bgardens?\b|heath\b|\bcommon\b|forest|\bwoods?\b|meadow|botanic/i,/парк(?![а-яё])|парку|сад(?![а-яё])|сады|сади|лес(?![а-яё])|ліс(?![а-яіїє])|ботанич|ботаніч/i],
 ['outside','🌉','Outside',false,/bridge|\bsquare\b|embankment|river|canal|\blake\b|\bpier\b|viewpoint|\bview\b|\bhill\b|\bstreet\b|\blane\b|\bwalk\b|beach|harbour|\bdocks?\b|\bwharf\b|monument|statue|\bquay\b|circus|\bisland\b|\bmost\b|náměstí/i,/мост|міст(?![а-я])|площад|площ[аі]|набереж|улиц|вулиц|остров|острів|смотров|оглядов|холм|пагорб|гора(?![а-я])|озер|река(?![а-я])|пляж|гаван|памятник|пам.ятник|статуя|фонтан|стена(?![а-я])|стіна(?![а-я])/i],
 ['sight','📍','Sight',null,null,null]];
const kindRow=k=>KINDS.find(x=>x[0]===k)||null;
// What OpenStreetMap calls a place, in our kinds. The type belongs to the map: no place has a rule of its own.
const MAP_KINDS={'tourism=museum':'museum','tourism=gallery':'museum','tourism=viewpoint':'outside','tourism=zoo':'fun','tourism=theme_park':'fun','tourism=aquarium':'fun','historic=castle':'castle','historic=monument':'outside','historic=memorial':'outside','historic=ruins':'outside','historic=church':'church','amenity=place_of_worship':'church','amenity=theatre':'show','amenity=cinema':'show','amenity=restaurant':'food','amenity=cafe':'food','amenity=pub':'food','amenity=bar':'food','amenity=fast_food':'food','leisure=park':'park','leisure=garden':'park','leisure=nature_reserve':'park','natural=beach':'outside','natural=peak':'outside','natural=cliff':'outside','natural=cape':'outside','man_made=pier':'outside','place=square':'outside'};
const VIEW_TYPES=['tourism=viewpoint','natural=peak','natural=cliff','natural=cape'],VIEW_NAME=/viewpoint|look-?out|observation|panorama|belvedere|vyhl[ií]dk|смотров|обзорн|оглядов|панорам/i;
const KNOWN_TYPES=new Set([...Object.keys(MAP_KINDS),'tourism=attraction','tourism=artwork','historic=city_gate']);
const osmId=p=>/^(n|w|r)/i.test(p?.osm_type||'')&&p.osm_id?p.osm_type[0].toUpperCase()+p.osm_id:'';
const WINDY=8,STORMY=14,kmh=ms=>Math.round(ms*3.6/5)*5;
function rainWords(wet,begin){
 let last=wet[0];for(const h of wet.slice(1)){if(h.t-last.t>60*MIN)break;last=h}
 const top=Math.max(...wet.map(h=>h.mm)),kind=wet.some(h=>/snow/.test(h.sky))?'Snow':wet.some(h=>/sleet/.test(h.sky))?'Sleet':top>=4?'Heavy rain':top<.7?'Light rain':'Rain',until=timeText(last.t+60*MIN);
 return kind+(wet[0].t<=begin?' until about '+until:' from about '+timeText(wet[0].t)+' to '+until);
}
const laterWords=w=>w.later?'From '+w.later.start+' the walk is '+(w.later.sun?'dry and sunny.':'dry.'):'';
const PLAN_B=[
 ['Museum or gallery',['museum','art_gallery','cultural_center']],
 ['Shopping',['shopping_mall','department_store','clothing_store','market']],
 ['Souvenirs',['gift_shop','book_store']],
 ['Café or pub',['cafe','coffee_shop','bakery','pub']],
 ['Show or cinema',['performing_arts_theater','movie_theater','aquarium']],
 ['Anything dry',['museum','art_gallery','shopping_mall','gift_shop','book_store','cafe']]
];
// A walk that lasts over 4 hours, or runs through lunch or dinner time, needs a stop to eat.
const MEAL_TIMES=[['Lunch',12,14.5,13],['Dinner',18,20.5,19]],HOUR=3600000;
const MEAL_KINDS=[['Restaurant',['restaurant'],60],['Pub',['pub'],60],['Quick bite',['fast_food_restaurant','meal_takeaway','sandwich_shop','food_court'],30],['Café or bakery',['cafe','coffee_shop','bakery'],30]];
const FOOD=/restaurant|café|\bcafe|coffee|\bpub\b|\bbar\b|kitchen|bakery|tea ?room|bistro|brasserie|pizz|burger|\bgrill\b|\bdeli\b|\binn\b|tavern|food (hall|market|court)|borough market|\blunch\b|\bdinner\b|\bbrunch\b|picnic/i;
// The plan may be in any language, so the usual words of a few more are known. Cyrillic letters have no \b in JavaScript.
const FOOD_NAME=/(^|[^а-яёіїєґ])(ресторан|кофейн|кав.?ярн|пекарн|столов|їдальн|бистро|бістро|пицц|піц|бургер|трактир|пивн|таверн|кондитерск|закусочн|кафе(?![а-яёіїєґ])|паб(?![а-яёіїєґ])|бар(?![а-яёіїєґ]))|\b(restaurace|hospoda|kavárna|cukrárna|pivnice|lok[aá]l|trattoria|osteria|ristorante|gasthaus|wirtshaus|konditorei|boulangerie|pâtisserie|cervecería|taberna|taquería)/i;
// The meal itself is named: that counts even when the planner did not mark the stop as food.
const MEAL_NAME=/(^|[^а-яёіїєґ])(обед|обід|ужин|вечер[яі](?![а-яёіїєґ])|завтрак|сніданок|бранч|перекус)|\b(lunch|dinner|brunch|breakfast|supper)\b/i;
// Types of weather, from the symbol codes of the forecast service, the worst first.
function weatherType(parts,exact){
 const sky=parts.map(h=>h.sky).join(),wet=parts.some(h=>h.mm>=(exact?.2:.5));
 return /thunder/.test(sky)?'thunder':/fog/.test(sky)?'fog':wet?/snow/.test(sky)?'snow':/sleet/.test(sky)?'sleet':'rain':parts.some(h=>h.wind>=STORMY)?'storm':'';
}
const WEATHER_NAMES={thunder:'Thunder',fog:'Fog',snow:'Snow',sleet:'Sleet',rain:'Rain',storm:'Very strong wind'};
