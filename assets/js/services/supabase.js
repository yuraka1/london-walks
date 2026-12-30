// The connection to Supabase. The key is the public one; what it may do is decided by the rules of the database.
const SUPABASE_URL='https://mvszvfehmexshvolvwnk.supabase.co';
const SUPABASE_ANON_KEY='sb_publishable_jim_eAU1qQZBZO7Kt-TYWA_pX8b4j1r';
function lwConnect(){
 const createClient=window.supabase?.createClient;
 if(!createClient)throw new Error('the sign-in part of the app did not load. Check your connection and open the app again.');
 return createClient(SUPABASE_URL,SUPABASE_ANON_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
}
