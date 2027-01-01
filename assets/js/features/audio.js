// ---- Audio of a place: what there is to hear, by whom, for whom, and a player on this phone only ----
// Nobody else in the family hears, sees or stops it. Nothing about who listens leaves the phone, and nothing is paid here.
let audioWalk='',audioAsked=0,audioTimer=0,audioBusy=false,audioNow=null,audioSaid='',audioPick={},audioFor='',audioRest=0;const audioFound=new Map(),audioPlayer=new Audio();audioPlayer.preload='none';
const AUDIENCES={children:'For children',adults:'For adults',general:'For everybody'};
const audioAt=s=>!!s&&audioFound.get(placeKey(s))||[];
const audioCount=n=>n===1?'1 story to hear':n+' stories to hear';
// Asked once for a walk and again after an hour. Without the function on the server, or without a connection, there is simply no audio.
function audioSoon(list){clearTimeout(audioTimer);audioTimer=setTimeout(()=>{void askAudio(list);void askStories(list);void askPicks(list)},600)}
async function askAudio(list){
 const osm=storedMap('lw-osm'),seen=new Set(),places=list.filter(s=>s?.name&&Number.isFinite(Number(s.lat))&&s.lat!=null&&s.lat!==''&&!baseKind(s)&&!isMeal(s)&&!seen.has(placeKey(s))&&seen.add(placeKey(s))).slice(0,60),walk=JSON.stringify(places.map(s=>[placeKey(s),osm[placeKey(s)]||'']));
 if(!places.length||audioBusy||typeof window.lwAudioHere!=='function'||walk===audioWalk&&Date.now()-audioAsked<HOUR)return;audioBusy=true;
 try{
  const rows=await window.lwAudioHere(places.map(s=>osm[placeKey(s)]?{osm:osm[placeKey(s)]}:{name:s.name,lat:Number(s.lat),lon:Number(s.lon)}));audioWalk=walk;audioAsked=Date.now();if(!rows){audioAsked-=HOUR-MIN;return} // no answer: once more in a minute, not at every touch
  const before=JSON.stringify([...audioFound]);audioFound.clear();
  rows.forEach(r=>{const s=places[r.at];if(!s||!AUDIENCES[r.audience])return;const key=placeKey(s);if(!audioFound.has(key))audioFound.set(key,[]);audioFound.get(key).push(r)});
  if(before!==JSON.stringify([...audioFound]))audioShown();
 }finally{audioBusy=false}
}
// New sound is there: the buttons that lead to it appear. A guide that is open is not touched while somebody types into it.
function audioShown(){if(guideStop){const old=document.getElementById('audioBox'),now=audioBox(guideStop);if(old)now?old.replaceWith(now):old.remove();else if(now)document.getElementById('guideBody').prepend(now)}if(document.body.classList.contains('simple'))window.lwShowKid?.();else if(!guideStop)render()}
// The file is asked for at every start, so what was taken back cannot be started again. It stays in this page only, with no address that somebody else could use.
// An iPhone lets a player sound only after a tap, so at the tap it plays a moment of silence, and the story follows in the same player.
const AUDIO_SILENCE='data:audio/wav;base64,UklGRsQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YaAAAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICA';
let audioWaits=false,audioBlob='';
function audioSource(player,url){if(audioBlob)URL.revokeObjectURL(audioBlob);audioBlob=url;if(url)player.src=url;else player.removeAttribute('src')}
async function audioFetch(player,file){player.src=AUDIO_SILENCE;player.play().catch(()=>{});return await window.lwAudioFile?.(file)||''}
const audioTime=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
function audioSave(){if(audioNow&&!audioWaits&&audioPlayer.currentTime>0)keepIn('lw-audio-at',audioNow.version,audioPlayer.ended||audioPlayer.currentTime>audioNow.seconds-3?0:Math.floor(audioPlayer.currentTime))}
function audioStop(){audioSave();audioPlayer.pause();audioNow=null;audioWaits=false;audioSaid='';audioSource(audioPlayer,'')}
async function audioPlay(r){
 if(audioNow?.version===r.version&&audioWaits)return;if(audioNow?.version===r.version&&audioPlayer.src){if(audioPlayer.paused)audioPlayer.play().catch(audioTrouble);else audioPlayer.pause();return}
 audioSave();audioPlayer.pause();audioNow=r;audioWaits=true;audioSaid='Loading…';audioDraw();
 const url=await audioFetch(audioPlayer,r.file);if(audioNow!==r||!audioWaits){if(url)URL.revokeObjectURL(url);return}audioPlayer.pause();audioWaits=false;if(!url){audioTrouble();return}
 audioSource(audioPlayer,url);const from=Number(storedMap('lw-audio-at')[r.version])||0;if(from)audioPlayer.addEventListener('loadedmetadata',()=>{if(audioNow===r)audioPlayer.currentTime=Math.min(from,Math.max(0,r.seconds-3))},{once:true});
 try{if('mediaSession' in navigator)navigator.mediaSession.metadata=new MediaMetadata({title:r.title,artist:r.by,album:'Any Walks'})}catch(e){}
 audioPlayer.play().catch(audioTrouble);
}
function audioTrouble(e){if(e?.name==='AbortError'||!audioNow)return;audioSave();if(e?.name==='NotAllowedError'){audioSaid='Tap Play once more.';audioDraw();return}audioSource(audioPlayer,'');audioSaid=navigator.onLine===false?'You need a connection to listen.':'This could not be played. Try again.';audioDraw()}
audioPlayer.addEventListener('error',()=>{if(!audioWaits&&audioPlayer.getAttribute('src'))audioTrouble()});
['playing','pause','ended'].forEach(name=>audioPlayer.addEventListener(name,()=>{if(!audioNow||audioWaits)return;if(name==='playing'&&audioBlob)audioSaid='';audioSave();audioDraw()}));
audioPlayer.addEventListener('waiting',()=>{if(audioNow){audioSaid='Loading…';audioDraw()}});
// The headphones on the button of the walk move only while something is really heard.
const audioHeard=()=>!!audioNow&&!audioPlayer.paused&&!audioPlayer.ended&&!audioSaid;
// Its place may be closed: the story goes on, and the button with the man leads to the player. Paused, or in the simple view, which has no such button, closing is the end of it.
const audioRuns=()=>!!audioNow&&(audioWaits||!audioPlayer.paused&&!!audioPlayer.getAttribute('src')),audioAway=()=>!guideStop||placeKey(guideStop)!==audioFor;
function audioLeave(s){if(!audioNow){document.getElementById('audioBox')?.remove();return}if(document.body.classList.contains('simple')||!audioRuns()&&placeKey(s)===audioFor)audioStop();document.getElementById('audioBox')?.remove();audioMini()}
function audioMini(){
 // Another walk, the place taken out of this one, or signed out: nothing is heard any more.
 if(audioNow&&(!stops.some(s=>placeKey(s)===audioFor)||!guideStop&&document.body.classList.contains('simple')))audioStop();
 const runs=audioRuns(),sign=runs?'pause':'',at=id=>document.getElementById(id),hear=at('walkHear'),top=at('audioMiniGuide'),panel=at('walkAudio'),said=JSON.stringify(audioNow&&!guideStop?[audioNow.version,runs,audioSaid]:'');
 hear.hidden=!audioNow;top.hidden=!audioNow||!guideStop||!audioAway();hear.firstElementChild.className=top.firstElementChild.className=sign;if(audioNow)top.setAttribute('aria-label',(runs?'Pause ':'Play ')+audioNow.title);nameMore();
 // The player is drawn again only when something changed, so that a finger on the bar is not lost.
 if(panel.dataset.said===said)return;panel.dataset.said=said;panel.hidden=!audioNow||!!guideStop;const id=panel.contains(document.activeElement)?document.activeElement.id:'';panel.replaceChildren(...panel.hidden?[]:[audioItem(audioNow,stops.find(s=>placeKey(s)===audioFor))]);if(id)at(id)?.focus({preventScroll:true});
}
audioPlayer.addEventListener('ended',()=>{if(audioNow&&!audioWaits&&audioAway())audioStop()});
// Paused on the map and forgotten: the button goes after five minutes. The place keeps where the story was.
audioPlayer.addEventListener('playing',()=>clearTimeout(audioRest));audioPlayer.addEventListener('pause',()=>{clearTimeout(audioRest);audioRest=setTimeout(()=>{if(audioNow&&!audioRuns()&&audioAway()){audioStop();audioMini()}},5*MIN)});
['playing','pause','ended','waiting','error'].forEach(name=>audioPlayer.addEventListener(name,()=>dressMan()));
audioPlayer.addEventListener('timeupdate',()=>{
 const bar=document.getElementById('audioBar'),at=document.getElementById('audioTime');if(audioNow&&bar){if(document.activeElement!==bar||!bar.dataset.held)bar.value=Math.floor(audioPlayer.currentTime);at.textContent=audioTime(audioPlayer.currentTime)+' of '+audioTime(audioNow.seconds)}
 if(audioNow&&!audioWaits&&Math.floor(audioPlayer.currentTime)%5===0)audioSave();
});
const audioMake=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e};
function audioDraw(){const old=document.getElementById('audioBox');if(!old||!guideStop)return;const id=old.contains(document.activeElement)?document.activeElement.id:'',now=audioBox(guideStop);if(!now){old.remove();return}old.replaceWith(now);if(id)document.getElementById(id)?.focus({preventScroll:true})}
// One story: play, what it is, and while it is chosen where in it one is.
function audioItem(r,s){
 const make=audioMake,own=guideLang();
 const on=audioNow?.version===r.version,playing=on&&audioRuns(),item=make('div','audio-item'+(on?' on':'')),play=make('button','audio-play'),words=make('div');play.type='button';play.id='audioPlay-'+r.id;play.setAttribute('aria-label',(playing?'Pause ':'Play ')+r.title);play.append(make('i',playing?'pause':''));play.onclick=()=>{audioFor=placeKey(s);void audioPlay(r)};
 words.append(make('strong','',r.title),make('div','note',[r.by,AUDIENCES[r.audience],...(guideStop?[]:[s.name]),r.topic,Math.max(1,Math.round(r.seconds/60))+' min',...(r.lang===own?[]:[langName(r.lang)])].join(' · ')));item.append(play,words);
 if(on){
  const now=make('div','audio-now'),bar=make('input'),time=make('span','note',audioTime(audioPlayer.currentTime||0)+' of '+audioTime(r.seconds)),back=make('button','link','Back 15 s');bar.type='range';bar.id='audioBar';bar.min=0;bar.max=r.seconds;bar.step=1;bar.value=Math.floor(audioPlayer.currentTime||0);bar.setAttribute('aria-label','Where in the story');bar.oninput=()=>{bar.dataset.held='1';time.textContent=audioTime(Number(bar.value))+' of '+audioTime(r.seconds)};bar.onchange=()=>{delete bar.dataset.held;audioPlayer.currentTime=Number(bar.value)};
  time.id='audioTime';back.type='button';back.id='audioBack';back.onclick=()=>{audioPlayer.currentTime=Math.max(0,audioPlayer.currentTime-15)};now.append(bar,time,back);const said=make('div','note',audioSaid);said.id='audioSaid';said.setAttribute('role','status');item.append(now,said);
 }
 return item;
}
function audioBox(s){
 const all=audioAt(s);if(!all.length)return null;const make=audioMake,own=guideLang(),kids=document.body.classList.contains('simple');
 const box=make('section','audio-box');box.id='audioBox';box.append(make('h3','','Listen'));if(all[0].place&&all[0].place.toLowerCase()!==s.name.trim().toLowerCase())box.append(make('div','note','About '+all[0].place));
 // Something to choose from: only what really differs here is asked.
 const kinds=[['audience','For whom',r=>r.audience,v=>AUDIENCES[v]],['lang','Language',r=>r.lang,langName],['by','Guide',r=>r.by,v=>v],['topic','Topic',r=>r.topic,v=>v]],row=make('div','audio-pick');
 const fits=r=>kinds.every(([k,,of])=>!audioPick[k]||!all.some(x=>of(x)===audioPick[k])||of(r)===audioPick[k]);
 if(all.length>2)kinds.forEach(([k,label,of,say])=>{const values=[...new Set(all.map(of))];if(values.length<2)return;const pick=make('select');pick.id='audioPick-'+k;pick.setAttribute('aria-label',label);pick.append(new Option(label+': all',''),...values.sort().map(v=>new Option(say(v),v)));pick.value=values.includes(audioPick[k])?audioPick[k]:'';pick.onchange=()=>{audioPick={...audioPick,[k]:pick.value};audioDraw()};row.append(pick)});
 if(row.firstChild)box.append(row);
 // The own language first, and in the simple view what is made for children.
 const rank=r=>(r.lang===own?0:2)+(kids&&r.audience!=='children'?1:0),list=all.filter(fits).sort((a,b)=>rank(a)-rank(b)||a.title.localeCompare(b.title));
 if(!list.length)box.append(make('div','note','Nothing fits all of this. Choose “all” somewhere.'));
 list.forEach(r=>{
  box.append(audioItem(r,s));
 });return box;
}
