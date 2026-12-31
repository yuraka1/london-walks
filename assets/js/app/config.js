// What this copy of the app is. The live app and the trial are made of the same files; only the block below differs, and
// scripts/build_trial.mjs writes the other one. Nothing here is secret: the key is the public one.
const LW_CONFIG={
 url:'https://mvszvfehmexshvolvwnk.supabase.co',
 key:'sb_publishable_jim_eAU1qQZBZO7Kt-TYWA_pX8b4j1r',
 page:'https://yuraka1.github.io/london-walks/', // where Google sends people back to; the project has to allow this address
 site:'', // the public site, once it has an address: https://…/ . Empty: the app shows no way to it. docs/WEBSITE.md
 guests:true, // the app opens without an account; signing in is asked for when something is saved
 count:null, // where visits are counted, for example {way:'supabase',site:'https://…/'}. null: nothing is counted and nobody is asked. docs/COUNTING.md
 trial:false, // names and passwords beside Google, example data, no trips with friends and no invitations
 store:'' // stands before the names of everything the app keeps on the phone, so that two copies on one site do not mix
};
if(LW_CONFIG.store){
 // The live app and the trial have the same address up to the folder, and a browser keeps one store for both.
 const own=(store,name)=>store===localStorage&&/^(lw|sb)-/.test(name)?LW_CONFIG.store+name:name,{getItem,setItem,removeItem}=Storage.prototype;
 Storage.prototype.getItem=function(name){return getItem.call(this,own(this,String(name)))};
 Storage.prototype.setItem=function(name,value){return setItem.call(this,own(this,String(name)),value)};
 Storage.prototype.removeItem=function(name){return removeItem.call(this,own(this,String(name)))};
}
