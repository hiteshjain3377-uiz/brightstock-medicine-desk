import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3.25.76';
import { createHostClient } from '../_shared/medicolocal/host-client.ts';
import { signStoreSession } from '../_shared/medicolocal/store-session.ts';
const schema = z.object({accessCode:z.string().trim().min(1).max(64),password:z.string().min(1).max(256)});
const json = (body:unknown,status=200) => new Response(JSON.stringify(body),{status,headers:{...corsHeaders,'Content-Type':'application/json'}});
Deno.serve(async req => {
  if(req.method==='OPTIONS') return new Response('ok',{headers:corsHeaders});
  if(req.method!=='POST') return json({valid:false},405);
  try {
    const input=schema.safeParse(await req.json());
    if(!input.success) return json({valid:false,reason:'invalid_input',error:input.error.flatten().fieldErrors},400);
    const {data,error}=await createHostClient().from('medicolocal_stores')
      .select('id,name,email,status,access_code,admin_password,created_at')
      .eq('access_code',input.data.accessCode.toUpperCase()).maybeSingle();
    if(error) return json({valid:false,reason:'service_unavailable'},500);
    // Same reply for unknown code and wrong password so codes cannot be probed.
    if(!data||input.data.password!==(data.admin_password||data.access_code)) return json({valid:false,reason:'credentials'});
    const {admin_password:_omit,...store}=data;
    return json({valid:true,store,session:await signStoreSession(store.id)});
  } catch {return json({valid:false,reason:'service_unavailable'},500);}
});
