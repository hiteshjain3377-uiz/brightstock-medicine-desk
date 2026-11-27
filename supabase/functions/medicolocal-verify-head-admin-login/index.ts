import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3.25.76';
import { createHostClient } from '../_shared/medicolocal/host-client.ts';
const schema = z.object({accessCode:z.string().trim().min(1).max(256),password:z.string().trim().min(1).max(256)});
const json = (body:unknown,status=200) => new Response(JSON.stringify(body),{status,headers:{...corsHeaders,'Content-Type':'application/json'}});
Deno.serve(async req => {
  if(req.method==='OPTIONS') return new Response('ok',{headers:corsHeaders});
  if(req.method!=='POST') return json({valid:false},405);
  try {
    const input=schema.safeParse(await req.json());
    if(!input.success) return json({valid:false},400);
    const {data,error}=await createHostClient().from('medicolocal_head_admin_settings').select('access_code,password').limit(1).maybeSingle();
    if(error||!data) return json({valid:false,reason:'setup_required'});
    if(input.data.accessCode!==data.access_code||input.data.password!==data.password) return json({valid:false,reason:'credentials'});
    return json({valid:true});
  } catch {return json({valid:false,reason:'service_unavailable'},500);}
});