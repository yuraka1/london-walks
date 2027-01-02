// The account menu stays inside its card, whatever a phone thinks the width of a list of currencies is.
const {join}=require('path');const F=process.argv[2]||join(__dirname,'..','index.html');const run=require('./run.js');
const ok=(n,c,x='')=>{console.log((c?'PASS ':'FAIL ')+n+(c?'':' '+JSON.stringify(x)));if(!c)process.exitCode=1};
const S=[{name:'Alpha',address:'a',lat:50.086,lon:14.42,visitMinutes:30},{name:'Beta',address:'b',lat:50.088,lon:14.42,visitMinutes:30}];
(async()=>{await run(F,async(pg,{errs})=>{
 for(const width of [320,390,430]){
  await pg.setViewportSize({width,height:844});
  // An iPhone says that the row of the currencies needs the width of the longest one. Chrome does not, so a line without height says it here.
  await pg.addStyleTag({content:'#moneyChoice{overflow:clip}'});
  await pg.evaluate(()=>{const s=document.querySelector('#moneyChoice select');moneyChoice.append(Object.assign(document.createElement('div'),{style:'width:470px;height:0'}));lwToggleAccountMenu(true)});await pg.waitForTimeout(700);/* it grows out of its button first */
  const r=await pg.evaluate(()=>{const m=accountMenu,b=m.getBoundingClientRect(),i=b.right-parseFloat(getComputedStyle(m).paddingRight)-1;return{over:m.scrollWidth-m.clientWidth,out:[...m.children].filter(e=>e.checkVisibility()&&e.getBoundingClientRect().right>i+1).map(e=>e.id||e.className),tabs:[...m.querySelectorAll('.lw-tab')].every(t=>t.getBoundingClientRect().right<=i+1),maps:[...m.querySelectorAll('#mapsAppChoice button')].every(t=>!t.checkVisibility()||t.getBoundingClientRect().right<=i+1),field:Math.round(document.querySelector('#moneyChoice select').getBoundingClientRect().right-i)}});
  ok('at '+width+' nothing goes over the right side',r.over===0&&!r.out.length&&r.tabs&&r.maps&&r.field<=1,r);
  if(width===390)await pg.screenshot({path:__dirname+'/out/menu-iphone.png'});await pg.evaluate(()=>lwToggleAccountMenu(false));
 }
 ok('no page errors',!errs.filter(e=>!e.includes('is not a function')).length,errs);
},{stops:S});process.exit()})();
