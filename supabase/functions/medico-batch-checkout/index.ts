import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createHostClient, getHostServiceRoleKey } from "../_shared/host-client.ts";
import { verifyStaffSession } from "../_shared/order-staff-session.ts";
const reply = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
Deno.serve(async req => {
 if(req.method==="OPTIONS") return new Response("ok",{headers:corsHeaders});
 if(req.method!=="POST") return reply({error:"Method not allowed"},405);
 try {
  const b=await req.json(); const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if(!uuid.test(b.store_id||"") || !uuid.test(b.order?.id||"") || !Array.isArray(b.lines) || b.lines.length<1 || b.lines.length>200 || typeof b.staff_token!=="string") return reply({error:"Invalid bill request"},400);
  const db=createHostClient(); const mode=b.counter_name?"counter":"admin";
  let credential="";
  if(mode==="admin") { const {data}=await db.from("medico_stores").select("admin_password,access_code").eq("id",b.store_id).maybeSingle(); credential=String(data?.admin_password||data?.access_code||"").trim(); }
  else { const {data}=await db.from("medico_store_counters").select("password,is_active").eq("store_id",b.store_id).eq("counter_name",b.counter_name).maybeSingle(); if(data?.is_active===false) return reply({error:"Counter is inactive"},403); credential=String(data?.password||"").trim(); }
  if(!await verifyStaffSession(b.staff_token,getHostServiceRoleKey(),{storeId:b.store_id,mode,counterName:b.counter_name||null},credential)) return reply({error:"A verified staff session is required"},403);
  const order={due_amount:0,previous_dues_cleared:0,is_counter_origin:mode==="counter",is_on_hold:false,wallet_paid_amount:0,kot_printed:false,bill_printed:false,edit_history:[],...b.order,store_id:b.store_id};
  for (const k of ["due_amount","previous_dues_cleared","wallet_paid_amount","subtotal","total_amount","milestone_discount","milestone_percent","membership_discount","membership_percent","promo_discount","packing_charge","stamp_reward_discount"]) if(order[k]==null) order[k]=0;
  for (const k of ["is_on_hold","kot_printed","bill_printed"]) if(order[k]==null) order[k]=false;
  if(order.is_counter_origin==null) order.is_counter_origin=mode==="counter"; if(order.edit_history==null) order.edit_history=[]; if(!order.order_type) order.order_type="dine_in"; if(mode==="counter") order.counter_name=b.counter_name;
  const {data,error}=await db.rpc("medico_commit_batch_bill",{_store_id:b.store_id,_order:order,_lines:b.lines.map((l:any)=>({...l,quantity:l.quantity??1}))});
  if(error) return reply({error:/schema cache|does not exist|could not find/i.test(error.message)?"The connected store needs the batch checkout update.":error.message},400);
  return reply({ok:true,result:data});
 } catch {return reply({error:"Bill was not confirmed. Keep the cart and retry."},500);}
});