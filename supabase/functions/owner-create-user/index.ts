import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const corsHeaders = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
Deno.serve(async (req) => {
 if (req.method === "OPTIONS") return new Response("ok",{headers:corsHeaders});
 if (req.method !== "POST") return reply({error:"Method not allowed"},405);
 const authHeader=req.headers.get("Authorization")||"";
 const token=authHeader.replace(/^Bearer\\s+/i,"");
 if (!token || token===authHeader) return reply({error:"Unauthorized"},401);
 const url=Deno.env.get("SUPABASE_URL");
 const anonKey=Deno.env.get("SUPABASE_ANON_KEY");
 const serviceKey=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if (!url || !anonKey || !serviceKey) return reply({error:"Server authentication is not configured"},503);
 const caller=createClient(url,anonKey,{global:{headers:{Authorization:`Bearer ${token}`}},auth:{persistSession:false,autoRefreshToken:false}});
 const {data:authData,error:authError}=await caller.auth.getUser(token);
 if (authError || !authData.user) return reply({error:"Invalid session"},401);
 const admin=createClient(url,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:profile,error:profileError}=await admin.from("user_profiles").select("role,is_active").eq("user_id",authData.user.id).maybeSingle();
 if (profileError) return reply({error:"Could not verify owner permissions"},500);
 if (profile?.role!=="owner" || profile?.is_active!==true || (authData.user.email||"").toLowerCase()!=="albablya510@gmail.com") return reply({error:"Owner permission required"},403);
 let body; try {body=await req.json();} catch {return reply({error:"Invalid JSON"},400);}
 const phone=String(body.phone||"").trim(), password=String(body.password||""), displayName=String(body.display_name||"").trim().slice(0,100);
 if (!/^\\+[1-9]\\d{7,14}$/.test(phone)) return reply({error:"Phone must use international E.164 format, e.g. +9647XXXXXXXXX"},400);
 if (password.length<10) return reply({error:"Password must be at least 10 characters"},400);
 const {data,error}=await admin.auth.admin.createUser({phone,password,phone_confirm:true,user_metadata:{display_name:displayName}});
 if (error) return reply({error:error.message},400);
 return reply({success:true,user:{id:data.user.id,phone:data.user.phone,display_name:displayName,role:"user"}},201);
});
function reply(payload,status=200){return new Response(JSON.stringify(payload),{status,headers:{...corsHeaders,"Content-Type":"application/json"}});}
