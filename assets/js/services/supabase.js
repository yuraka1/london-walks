// The connection to Supabase, as written in app/config.js. The key is the public one; what it may do is decided by the rules of the database.
const SUPABASE_URL=LW_CONFIG.url,SUPABASE_ANON_KEY=LW_CONFIG.key;
// Google says "no" in the address, behind ? or #. It is taken out before anything else reads the address, and told once the page is ready.
const lwSignTrouble=(()=>{
 const p=new URLSearchParams([location.search.slice(1),location.hash.slice(1)].join('&')),kind=p.get('error');if(!kind||!p.get('error_description')&&!p.get('error_code'))return '';
 history.replaceState({},'',location.origin+location.pathname);return kind==='access_denied'?'Signing in with Google was not finished. Nothing has changed.':'Signing in with Google did not work. Try again, or in a minute.';
})();
function lwConnect(){
 const createClient=window.supabase?.createClient;
 if(!createClient)throw new Error('the sign-in part of the app did not load. Check your connection and open the app again.');
 return createClient(SUPABASE_URL,SUPABASE_ANON_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
}
