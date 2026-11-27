import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3.25.76';
import { createHostClient } from '../_shared/medicolocal/host-client.ts';
const schema=z.object({accessCode:z.string().trim().min(1).max(256),currentPassword:z.string().min(1).max(256),newPassword:z.string().min(6).max(128)});
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...corsHeaders,'Content-Type':'application/json'}});
Deno.serve(async req=>{
  if(req.method==='OPTIONS')return new Response('ok',{headers:corsHeaders});
  if(req.method!=='POST')return json({ok:false},405);
  try {
    const parsed=schema.safeParse(await req.json());
    if(!parsed.success)return json({ok:false,error:'invalid_length'},400);
    const db=createHostClient();
    const {data,error}=await db.from('medicolocal_head_admin_settings').select('id,access_code,password').limit(1).maybeSingle();
    if(error||!data)return json({ok:false,error:'not_found'},404);
    if(data.access_code!==parsed.data.accessCode||data.password!==parsed.data.currentPassword)return json({ok:false,error:'wrong_current'});
    const saved=await db.from('medicolocal_head_admin_settings').update({password:parsed.data.newPassword}).eq('id',data.id).eq('password',parsed.data.currentPassword).select('id').maybeSingle();
    if(saved.error||!saved.data)return json({ok:false,error:'save_failed'},409);
    return json({ok:true});
  }catch{return json({ok:false,error:'service_unavailable'},500);}
});