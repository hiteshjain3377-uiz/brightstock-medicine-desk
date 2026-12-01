import { allowedPlatformSelection, platformSuffixes as suffixes, stripPlatformSecrets } from '../_shared/medicolocal/platform-policy.ts';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3.25.76';
import { createHostClient } from '../_shared/medicolocal/host-client.ts';
import { verifyStoreSession } from '../_shared/medicolocal/store-session.ts';

const publicReads = new Set(['supported_countries','subscription_plans','hero_banners','dashboard_banners',
  'testimonials','trusted_showcase','homepage_sections']);
const Name = z.string().regex(/^[a-z][a-z0-9_]{0,63}$/);
const Schema = z.object({
  table: z.string().max(100), operation: z.enum(['select','insert','update','upsert','delete']),
  selection: z.string().max(1000).refine(allowedPlatformSelection).default('*'),
  payload: z.union([z.record(z.unknown()),z.array(z.record(z.unknown())).max(1000)]).optional(),
  onConflict:z.string().regex(/^[a-z][a-z0-9_,]{0,127}$/).optional(),
  filters: z.array(z.object({column:Name,op:z.enum(['eq','neq','gt','gte','lt','lte','in','is','like','ilike']),value:z.unknown()})).max(30).default([]),
  sort:z.object({column:Name,ascending:z.boolean()}).optional(), limit:z.number().int().min(1).max(10000).default(5000),
  range:z.tuple([z.number().int().min(0),z.number().int().min(0)]).optional(),
  single:z.boolean().default(false),maybeSingle:z.boolean().default(false),returning:z.boolean().default(false),
  storeSession:z.string().max(512).nullish(),
  credentials:z.object({accessCode:z.string().max(256),password:z.string().max(256)}).nullish(),
});
const json = (data:unknown,status=200) => new Response(JSON.stringify(data),{status,headers:{...corsHeaders,'Content-Type':'application/json'}});
Deno.serve(async req => {
  if(req.method==='OPTIONS') return new Response('ok',{headers:corsHeaders});
  try {
    const parsed=Schema.safeParse(await req.json());
    if(!parsed.success) return json({data:null,error:{message:'Invalid platform request'}},400);
    const s=parsed.data;
    const suffix=s.table.startsWith('medicolocal_')?s.table.slice('medicolocal_'.length):'';
    if(!suffixes.includes(suffix)) return json({data:null,error:{message:'Device business data cannot be accessed through the online platform.'}},403);
    const db=createHostClient();
    let headAdmin=false;
    if(s.credentials) {
      const {data:settings,error}=await db.from('medicolocal_head_admin_settings').select('access_code,password').limit(1).maybeSingle();
      if(error) throw new Error('Platform setup is incomplete');
      headAdmin=Boolean(settings&&settings.access_code===s.credentials.accessCode&&settings.password===s.credentials.password);
    }
    const isPublic=!headAdmin&&s.operation==='select'&&publicReads.has(suffix);
    const isContact=s.operation==='insert'&&suffix==='contact_queries';
    if(isPublic&&s.selection.includes('('))return json({data:null,error:{message:'Public requests cannot embed private records.'}},403);
    let storeId:string|undefined;
    if(!headAdmin&&!isPublic&&!isContact) {
      // A real validated host-auth identity, not user metadata or role flags.
      const jwt=req.headers.get('Authorization')?.replace(/^Bearer\s+/i,'');
      if(jwt) {
        const {data:{user},error}=await db.auth.getUser(jwt);
        if(!error&&user?.email&&user.email_confirmed_at) {
          const {data:store}=await db.from('medicolocal_stores').select('id').ilike('email',user.email).maybeSingle();
          storeId=store?.id;
        }
      }
      if(!storeId&&s.storeSession) {
        const sid=await verifyStoreSession(s.storeSession);
        if(sid){const {data:store}=await db.from('medicolocal_stores').select('id').eq('id',sid).maybeSingle();storeId=store?.id;}
      }
      // Legacy admin login binds access code AND actual saved password server-side.
      if(!storeId&&suffix==='stores'&&s.operation==='select') {
        const code=s.filters.find(f=>f.column==='access_code'&&f.op==='eq')?.value;
        const password=s.filters.find(f=>f.column==='admin_password'&&f.op==='eq')?.value;
        if(typeof code==='string'&&typeof password==='string') {
          const {data:store}=await db.from('medicolocal_stores').select('id').eq('access_code',code).eq('admin_password',password).maybeSingle();
          storeId=store?.id;
        }
      }
      if(!storeId) return json({data:null,error:{message:'Verified account or Head Admin credentials are required.'}},401);
      if(!['stores','store_subscriptions','support_tickets'].includes(suffix)) return json({data:null,error:{message:'This platform record requires Head Admin access.'}},403);
      if(s.operation!=='select') return json({data:null,error:{message:'Use the verified account action to save this change.'}},403);
    }
    if(['update','delete'].includes(s.operation)&&!s.filters.length) return json({data:null,error:{message:'A scoped record filter is required.'}},400);
    // Never expose passwords or OTPs through the generic table bridge, even to Head Admin.
    if(['store_admin_otp','store_admin_sessions'].includes(suffix)) return json({data:null,error:{message:'Use the dedicated account verification service.'}},403);
    if(suffix==='head_admin_settings'&&s.operation!=='select'&&
      (s.operation!=='update'||!s.payload||Array.isArray(s.payload)||
       Object.keys(s.payload).some(k=>!['admin_name','registration_fee','subscription_gst_percent','gst_tax_type','invoice_sac_code','company_name','company_address','company_city','company_state','company_country','company_pincode','company_email','company_gst_number','updated_at'].includes(k))))
      return json({data:null,error:{message:'Use the dedicated Head Admin credential service.'}},403);
    // Older screens may ask for optional columns this software's records do not have yet;
    // read without them (they come back absent) instead of failing the whole screen.
    if(s.operation==='select'&&!s.selection.includes('(')) {
      for(let i=0;i<20;i++){
        const r=await runQuery(db,s,storeId,isPublic,suffix);
        const m=/column [a-z0-9_]+\.([a-z0-9_]+) does not exist/.exec(r.error?.message??'');
        const cols=s.selection.split(',').map(c=>c.trim());
        if(!m||!cols.includes(m[1])) return finish(r,s.table);
        s.selection=cols.filter(c=>c!==m[1]).join(',')||'id';
      }
    }
    return finish(await runQuery(db,s,storeId,isPublic,suffix,isContact),s.table);
  } catch {return json({data:null,error:{message:'The medicolocal platform is not ready for this request.'}},500);}
});
function finish(result:any,table:string){
  if(result.error)return json({data:null,error:{message:result.error.message},count:null},result.status??200);
  return json({data:stripPlatformSecrets(result.data,table),error:null,count:result.count});
}
async function runQuery(db:any,s:z.infer<typeof Schema>,storeId:string|undefined,isPublic:boolean,suffix:string,isContact=false):Promise<any>{
    let q:any=db.from(s.table);
    switch(s.operation) {
      case 'select':q=q.select(s.selection,{count:'exact'});break;
      case 'insert':
        if(!s.payload) return {error:{message:'Missing record'},status:400};
        if(isContact) {
          if(Array.isArray(s.payload)) return {error:{message:'Submit one enquiry at a time.'},status:400};
          const fields=['name','email','phone_number','city','business_name','message'];
          const payload=Object.fromEntries(fields.filter(k=>k in s.payload).map(k=>[k,(s.payload as Record<string,unknown>)[k]]));
          q=q.insert(payload);break;
        }
        q=q.insert(s.payload);break;
      case 'upsert':q=q.upsert(s.payload,{onConflict:s.onConflict});break;
      case 'update':q=q.update(s.payload);break;
      case 'delete':q=q.delete();break;
    }
    if(s.operation!=='select'&&s.returning&&!isContact) q=q.select(s.selection);
    for(const f of s.filters) {
      if(f.op==='in') {if(!Array.isArray(f.value)||f.value.length>1000)return {error:{message:'Invalid filter'},status:400};q=q.in(f.column,f.value);}
      else if(f.op==='is') q=q.is(f.column,f.value);
      else q=q.filter(f.column,f.op,f.value);
    }
    if(storeId)q=q.eq(suffix==='stores'?'id':'store_id',storeId);
    if(isPublic&&suffix!=='homepage_sections')q=q.eq('is_active',true);
    if(isPublic&&suffix==='subscription_plans')q=q.eq('plan_tier','local');
    if(s.sort)q=q.order(s.sort.column,{ascending:s.sort.ascending});
    if(s.range) {if(s.range[1]<s.range[0]||s.range[1]-s.range[0]>10000)return {error:{message:'Invalid range'},status:400};q=q.range(...s.range);}
    q=q.limit(s.limit);
    if(s.single)q=q.single();else if(s.maybeSingle)q=q.maybeSingle();
    return await q;
}
