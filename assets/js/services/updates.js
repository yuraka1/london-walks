// ---- New versions ----
// An app opened from the home screen has no reload button, so it looks for a new version itself. APP_VERSION is in index.html.
let newVersion=0,updateLooked=0;
async function noteNewVersion(){
 try{const found=Math.max(0,...(await caches.keys()).map(k=>Number(k.match(/^london-walks-v(\d+)$/)?.[1])||0));newVersion=found>APP_VERSION?found:0;updateNotice();}catch(e){}
}
async function lookForUpdate(){
 if(!('serviceWorker' in navigator)||Date.now()-updateLooked<10*60000)return;
 updateLooked=Date.now();
 try{await (await navigator.serviceWorker.getRegistration())?.update();}catch(e){updateLooked=0;}
}
async function refreshApp(button){
 if(button){button.disabled=true;button.textContent='Refreshing…';}
 try{await Promise.race([navigator.serviceWorker?.getRegistration().then(r=>r?.update()),new Promise((_,no)=>setTimeout(()=>no(Error('slow')),6000))]);}
 catch(e){if(button){button.disabled=false;button.textContent='Refresh the app';lwToggleAccountMenu(false);routeActionMessage('No connection. Try again when you are online.');return}}
 location.reload();
}
// Copies of a test page are counted after the version: 13006 is the sixth of 130.
if(LW_CONFIG.mark){const line=document.getElementById('copyMark'),n=String(APP_VERSION);line.textContent=LW_CONFIG.mark+', version '+n.slice(0,3)+(n.length>3?'.'+Number(n.slice(3)):'');line.hidden=false}
