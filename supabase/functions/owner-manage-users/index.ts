import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const cors = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
Deno.serve(async (req) => {
 if (req.method === "OPTIONS") return new Response("ok",{headers:cors});
 if (req.method !== "POST") return reply({error:"Method not allowed"},405);
 const header=req.headers.get("Authorization")||"", token=header.replace(/^Bearer\s+/i,"");
 if (!token || token===header) return reply({error:"Unauthorized"},401);
 const url=Deno.env.get("SUPABASE_URL"), anon=Deno.env.get("SUPABASE_ANON_KEY"), key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if (!url || !anon || !key) return reply({error:"Server authentication is not configured"},503);
 const auth=createClient(url,anon,{global:{headers:{Authorization:"Bearer "+token}},auth:{persistSession:false,autoRefreshToken:false}});
 const {data:session,error:authErr}=await auth.auth.getUser(token);
 if (authErr || !session.user) return reply({error:"Invalid session"},401);
 if ((session.user.email||"").toLowerCase()!=="albablya510@gmail.com") return reply({error:"Owner permission required"},403);
 const admin=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:profile,error:profileErr}=await admin.from("user_profiles").select("role,is_active").eq("user_id",session.user.id).maybeSingle();
 if (profileErr || profile?.role!=="owner" || profile?.is_active!==true) return reply({error:"Owner permission required"},403);
 let body; try {body=await req.json();} catch {return reply({error:"Invalid JSON"},400);}
 const action=String(body.action||"list");
 if (action==="list") {
   const {data,error}=await admin.from("user_profiles").select("user_id,phone,display_name,role,is_active,created_at").order("created_at",{ascending:false});
   if (error) return reply({error:error.message},500);
   return reply({users:(data||[]).map(row=>({id:row.user_id,phone:row.phone,display_name:row.display_name,role:row.role,is_active:row.is_active,created_at:row.created_at}))});
 }
 if (action!=="set_active") return reply({error:"Unsupported action"},400);
 const userId=String(body.user_id||""), active=body.is_active;
 if (!/^[0-9a-f-]{36}$/i.test(userId) || typeof active!=="boolean") return reply({error:"Invalid user_id or is_active"},400);
 if (userId===session.user.id) return reply({error:"The owner account cannot be changed here"},400);
 const {data:target,error:targetErr}=await admin.from("user_profiles").select("role").eq("user_id",userId).maybeSingle();
 if (targetErr || !target) return reply({error:"Account not found"},404);
 if (target.role!=="user") return reply({error:"Only user accounts can be managed"},403);
 const {error:updateErr}=await admin.from("user_profiles").update({is_active:active}).eq("user_id",userId);
 if (updateErr) return reply({error:updateErr.message},500);
 const {error:banErr}=await admin.auth.admin.updateUserById(userId,{ban_duration:active?"none":"876000h"});
 if (banErr) return reply({error:"Profile status changed but Auth session update failed: "+banErr.message},500);
 return reply({success:true,user_id:userId,is_active:active});
});
function reply(data,status=200){return new Response(JSON.stringify(data),{status,headers:{...cors,"Content-Type":"application/json"}});}
