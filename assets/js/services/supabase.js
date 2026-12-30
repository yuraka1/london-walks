// The connection to Supabase, as written in app/config.js. The key is the public one; what it may do is decided by the rules of the database.
const SUPABASE_URL=LW_CONFIG.url,SUPABASE_ANON_KEY=LW_CONFIG.key;
function lwConnect(){
 const createClient=window.supabase?.createClient;
 if(!createClient)throw new Error('the sign-in part of the app did not load. Check your connection and open the app again.');
 return createClient(SUPABASE_URL,SUPABASE_ANON_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
}
