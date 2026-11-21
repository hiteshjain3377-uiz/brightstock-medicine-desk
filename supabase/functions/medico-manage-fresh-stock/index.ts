import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3';
import { createHostClient, getHostServiceRoleKey } from '../_shared/host-client.ts';
import { verifyStaffSession } from '../_shared/order-staff-session.ts';
const reply=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{...corsHeaders,'Content-Type':'application/json'}});
const close=z.object({item_id:z.string().uuid(),batch_id:z.string().min(1).max(200),expected_remaining:z.number().int().min(0).max(2147483647),kind:z.enum(['carry','return','waste','adjust']),quantity:z.number().int().min(-2147483647).max(2147483647),note:z.string().trim().min(1).max(300),supplier:z.string().trim().max(120).optional()}).strict();
const command=z.discriminatedUnion('action',[
 z.object({action:z.literal('read'),payload:z.object({}).strict()}),
 z.object({action:z.literal('settings'),payload:z.object({request_id:z.string().uuid(),enabled:z.boolean()}).strict()}),
 z.object({action:z.literal('enroll'),payload:z.object({request_id:z.string().uuid(),item_id:z.string().uuid(),expected_stock:z.number().int().nonnegative()}).strict()}),
 z.object({action:z.literal('close'),payload:z.object({request_id:z.string().uuid(),rows:z.array(close).min(1).max(100)}).strict()})
]);
const schema=z.object({store_id:z.string().uuid(),staff_token:z.string().min(1).max(5000),action:z.string(),payload:z.record(z.unknown()).default({})}).strict();
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers:corsHeaders});
 if(req.method!=='POST')return reply({error:'Method not allowed'},405);
 try{
  const parsed=schema.safeParse(await req.json());if(!parsed.success)return reply({error:'Invalid daily stock request'},400);
  const body=parsed.data,cmd=command.safeParse({action:body.action,payload:body.payload});if(!cmd.success)return reply({error:'Check daily stock quantities, reasons and request details.'},400);
  const db=createHostClient();const {data:store,error}=await db.from('medico_stores').select('admin_password,access_code').eq('id',body.store_id).maybeSingle();
  if(error||!store||!await verifyStaffSession(body.staff_token,getHostServiceRoleKey(),{storeId:body.store_id,mode:'admin'},String(store.admin_password||store.access_code||'').trim()))return reply({error:'Only a verified store admin can manage daily stock.'},403);
  if(cmd.data.action==='read'){
   const {data:settings,error:settingError}=await db.from('medico_daily_fresh_settings').select('enabled,enrollments').eq('store_id',body.store_id).maybeSingle();
   if(settingError){if(['42P01','PGRST205'].includes(settingError.code))return reply({enabled:false,enrollments:[],events:[],movements:[],setup_required:true});return reply({error:'Daily stock settings could not be loaded.'},400);}
   async function all(table:string,select:string){const rows:Record<string,unknown>[]=[];for(let offset=0;offset<100000;offset+=1000){const {data,error}=await db.from(table).select(select).eq('store_id',body.store_id).order('created_at').order('id').range(offset,offset+999);if(error)throw error;rows.push(...(data||[]) as Record<string,unknown>[]);if(!data||data.length<1000)return rows;}throw new Error('Stock history is too large; contact your administrator for a scoped report.');}
   // Missing audit setup must never yield a fabricated empty report.
   const [events,movements]=await Promise.all([all('medico_daily_fresh_events','id,event,created_at'),all('medico_stock_movements','*')]);
   return reply({enabled:settings?.enabled===true,enrollments:settings?.enrollments||[],events:events.map(e=>({...e.event as object,id:e.id,created_at:e.created_at})),movements});
  }
  const result=await db.rpc('medico_daily_fresh_command',{_store_id:body.store_id,_action:cmd.data.action,_payload:cmd.data.payload});
  if(result.error)return reply({error:/schema cache|does not exist|could not find/i.test(result.error.message)?'Install the MEDIco daily stock update on the connected store before saving.':result.error.message},400);
  return reply({ok:true});
 }catch{return reply({error:'Daily stock was not confirmed. Refresh or retry the same request; check the connected-store stock-history setup.'},400);}
});
