// A list that cannot be read must not stop the app. It is put aside, not thrown away.
let stops=(()=>{
 const kept=localStorage.getItem('lw-stops');
 try{const list=JSON.parse(kept||'[]')||[];if(Array.isArray(list))return list.filter(s=>s&&typeof s==='object')}catch(e){}
 try{localStorage.setItem('lw-stops-damaged',kept)}catch(e){}
 localStorage.removeItem('lw-stops');return [];
})();
// Persist the starter route too: cloud saving reads the same localStorage key.
if(!localStorage.getItem("lw-stops"))localStorage.setItem("lw-stops",JSON.stringify(stops));
const map=L.map('map',{scrollWheelZoom:false}).setView([51.514,-0.12],14);
// The picture of the map comes from OpenFreeMap. Its addresses stand only here. The part that draws it is large, so it is loaded
// after the app has opened. Where it cannot draw, or OpenFreeMap does not answer, the plain OpenStreetMap picture takes its place.
const MAP_STYLE='https://tiles.openfreemap.org/styles/bright',MAP_SPARE='https://tile.openstreetmap.org/{z}/{x}/{y}.png';
// Both names are asked for by the licences of the map; the names of the server and of the library may be left out.
L.Control.Attribution.mergeOptions({prefix:false});
const MAP_CREDIT='© <a href="https://www.openmaptiles.org/">OpenMapTiles</a> © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
let mapPartsAsked=null;
function mapParts(){
 const script=src=>new Promise((done,fail)=>{const e=document.createElement('script');e.src=src;e.onload=done;e.onerror=()=>{e.remove();fail(Error('no '+src))};document.head.append(e)});
 return mapPartsAsked||=script('lib/maplibre-gl.js').then(()=>script('lib/leaflet-maplibre-gl.js')).catch(e=>{mapPartsAsked=null;throw e});
}
async function drawMap(target){
 target.setMaxZoom(19);let layer=null;
 const spare=()=>{
  const old=layer;layer=null;L.tileLayer(MAP_SPARE,{maxZoom:19,attribution:'© OpenStreetMap'}).addTo(target);
  // It stops following the map at once and leaves a little later, when nothing it began is still running.
  if(old){target.off(old.getEvents(),old);setTimeout(()=>{old._glMap||={remove(){}};target.removeLayer(old)},300)}
 };
 try{
  const canvas=document.createElement('canvas');if(!canvas.getContext('webgl2')&&!canvas.getContext('webgl'))throw Error('no WebGL');
  await mapParts();layer=L.maplibreGL({style:MAP_STYLE,attributionControl:{customAttribution:MAP_CREDIT}});layer.addTo(target);const gl=layer.getMaplibreMap();let ready=false;
  gl.once('styledata',()=>{ready=true;
   // Close by, the name of the whole city only covers the street one is looking for.
   try{gl.getStyle().layers.filter(l=>/^label_(city|town)/.test(l.id)).forEach(l=>gl.setLayerZoomRange(l.id,l.minzoom||0,13))}catch(e){}
  });
  // Only a map that never came is replaced: a lost connection on the way leaves what is already drawn.
  gl.on('error',()=>{if(!ready&&layer)spare()});setTimeout(()=>{if(!ready&&layer)spare()},12000);
 }catch(e){spare()}
}
let markers=[],line;
// Finish mode is an explicit setting: 'last' ends at the last stop, 'loop' returns to the start.
let finishMode=localStorage.getItem('lw-finish-mode')==='loop'?'loop':'last';
