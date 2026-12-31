(function(){
 function moveScreens(){
  const screens={route:document.getElementById('screen-route'),library:document.getElementById('screen-library'),create:document.getElementById('screen-create'),ideas:document.getElementById('screen-ideas'),family:document.getElementById('screen-family')};
  if(!screens.route||screens.route.dataset.ready)return;
  screens.route.dataset.ready='1';
  const main=document.querySelector('#appShell main');
  const layout=main.querySelector('.layout');
  const left=layout&&layout.firstElementChild;
  const right=layout&&layout.querySelector('.right');
  if(left)screens.route.appendChild(left);
  if(right){
   const children=Array.from(right.children);
   const cloudHeading=children.find(x=>x.classList.contains('section')&&x.textContent.includes('My walks'));
   const cloud=right.querySelector('#cloudPanel');
   if(cloudHeading)screens.library.appendChild(cloudHeading);
   if(cloud)screens.library.appendChild(cloud);
   const createHeading=children.find(x=>x.classList.contains('section')&&x.textContent.includes('Plan a new walk'));
   const createPlanner=createHeading&&createHeading.nextElementSibling;
   if(createHeading)screens.create.appendChild(createHeading);
   if(createPlanner){screens.create.appendChild(createPlanner);screens.create.dataset.form='1'}
   const together=right.querySelector('#tripSection');if(together)screens.library.appendChild(together);
   const offered=right.querySelector('#walkOptions');if(offered)screens.create.appendChild(offered);
   const savedHeading=children.find(x=>x.classList.contains('section')&&x.textContent.includes('Family saved routes'));
   const savedPlanner=savedHeading&&savedHeading.nextElementSibling;
   if(savedHeading)screens.library.appendChild(savedHeading);
   if(savedPlanner)screens.library.appendChild(savedPlanner);
   const stopsHeading=children.find(x=>x.classList.contains('section')&&x.textContent.includes('Stops'));
   if(stopsHeading){
    let node=right.querySelector('#tripBar')||right.querySelector('#howCard')||stopsHeading;
    while(node){const next=node.nextElementSibling;screens.route.appendChild(node);node=next;}
   }
   const familySetup=cloud&&cloud.querySelector('#familySetup');
   const familyTools=cloud&&cloud.querySelector('#familyTools');
   const suggestionTools=cloud&&cloud.querySelector('#suggestionTools');
   const cloudStatus=cloud&&cloud.querySelector('#cloudStatus');
   if(familySetup)screens.family.appendChild(familySetup);
   if(suggestionTools)screens.ideas.appendChild(suggestionTools);
   if(familyTools)screens.family.appendChild(familyTools);
   if(cloudStatus)screens.family.appendChild(cloudStatus);
  }
  screens.create.appendChild(document.getElementById('createOther'));
  layout.style.display='block';
  layout.style.maxWidth='none';
  layout.style.margin='0';placeAsk();
  window.dispatchEvent(new Event('resize'));
 }
 window.lwShowScreen=function(name){closeDrop();
  window.lwToggleAccountMenu?.(false);moveScreens();if(!['create','route'].includes(name))askFrom='';
  if(document.body.classList.contains('guest')&&(name==='ideas'||name==='family')){void window.lwSignIn();return}
  // Ideas belong to a family, so without one the way to create it is shown.
  if(name==='ideas'&&document.getElementById('suggestionTools').style.display==='none')name='family';
  document.querySelectorAll('.lw-screen').forEach(s=>s.classList.toggle('active',s.id==='screen-'+name));
  document.querySelectorAll('.lw-tab').forEach(b=>{const active=b.dataset.screen===name;b.classList.toggle('active',active);b.setAttribute('aria-current',active?'page':'false')});
  if(name==='route'||name==='library')localStorage.setItem('lw-screen',name);
  {const said=document.getElementById('cloudActionFeedback');if(name==='library')document.getElementById('familyRouteCards').before(said);else if(name==='route')document.getElementById('saveNote').after(said)}
  placeAsk();showHead();
  if(name==='route')setTimeout(()=>window.dispatchEvent(new Event('resize')),60);
  if(name==='home')showHome();else skyHead();if(name==='town')drawTown();
  if(name==='ideas')void window.lwLoadSuggestions?.();
  if(name==='library'){window.lwDrawWalks?.();void window.lwLoadTrips?.()}
  window.scrollTo({top:0,behavior:'smooth'});countSteps();
 };
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',moveScreens,{once:true});else moveScreens();
 openHome();
})();
