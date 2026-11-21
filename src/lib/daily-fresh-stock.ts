import { supabase } from './supabase';
import { supabase as cloud } from '@/integrations/supabase/client';
import { isDemoMode } from './demo-supabase';
import { getStorageModeSync } from './storage-mode';
import { ensureLocalStore } from '@/data/indexeddb/db';
import { resolveOrderStaffToken } from './order-staff-session';
import { offlineDb } from './offline/db';
import { batchesFromRow } from './medicine-batches';
import { readStockMovements, recordDemoStockMovement, type StockMovement } from './medicine-stock-service';
import { emptyDailyFreshState, planDailyClose, type DailyFreshState, type DailyCloseRow } from './daily-fresh-stock-rules';
export const DAILY_FRESH_EVENT = 'medico:daily-fresh-stock';
const demoStates = new Map<string,DailyFreshState>();
const demoOperations = new Map<string,string>();
const local = (id:string) => !isDemoMode() && getStorageModeSync(id)==='local';
const key = (id:string) => `medico:daily-fresh:${id}`;
async function host(id:string, action:string, payload:Record<string,unknown>={}) {
  if (!navigator.onLine) throw new Error('Reconnect to manage daily stock. Existing billing rules are unchanged.');
  const staff_token = await resolveOrderStaffToken(id,'admin');
  const {data,error} = await cloud.functions.invoke('medico-manage-fresh-stock',{body:{store_id:id,staff_token,action,payload}});
  if(error) { let message='Daily stock needs the connected-store setup.'; try {message=(await (error as any).context?.json())?.error || message;}catch{} throw new Error(message); }
  if(data?.error) throw new Error(data.error);
  return data;
}
export async function readDailyFreshStock(id:string):Promise<DailyFreshState> {
  if(isDemoMode()) return {...structuredClone(demoStates.get(id) || emptyDailyFreshState()), movements:await readStockMovements(id)};
  if(local(id)) {const db=await ensureLocalStore(id,'settings',['settings','inventory_movements']);const saved=(await db.get('settings',key(id)))?.state || emptyDailyFreshState();return {...saved,movements:((await db.getAll('inventory_movements')) as StockMovement[]).filter(m=>m.store_id===id)};}
  return host(id,'read');
}
export async function dailyFreshCommand(id:string, action:'settings'|'enroll'|'close', payload:Record<string,unknown>, requestId:string) {
  if (local(id) && action==='close' && Array.isArray(payload.rows) && payload.rows.some(r => r.kind!=='carry')) throw new Error('Verified batch adjustments are unavailable for Local stores. No device stock has been changed.');
  if(!isDemoMode() && !local(id)) {if(action!=='settings' && await offlineDb.sync_queue.where('store_id').equals(id).count()) throw new Error('Sync pending bills and stock changes before daily stock actions.');await host(id,action,{...payload,request_id:requestId});}
  else {
    const signature=JSON.stringify({action,payload});
    if(local(id)) {
      const db=await ensureLocalStore(id,'settings',['settings','catalog_items','inventory_movements']);
      const tx=db.transaction(['settings','catalog_items','inventory_movements'],'readwrite');
      try {
        const saved=await tx.objectStore('settings').get(key(id));
        const operations=saved?.operations || {};
        if(operations[requestId]) {if(operations[requestId]!==signature)throw new Error('Request ID reused with different values.');await tx.done;return;}
        const state:DailyFreshState=structuredClone(saved?.state || emptyDailyFreshState());
        await deviceCommand(id,state,action,payload,requestId,async itemId=>tx.objectStore('catalog_items').get(itemId),async item=>{await tx.objectStore('catalog_items').put(item);},async movement=>{await tx.objectStore('inventory_movements').put(movement);});
        operations[requestId]=signature;await tx.objectStore('settings').put({key:key(id),state,operations});await tx.done;
      }catch(e){try{tx.abort();}catch{}await tx.done.catch(()=>{});throw e;}
    } else {
      const op=`${id}:${requestId}`;if(demoOperations.has(op)){if(demoOperations.get(op)!==signature)throw new Error('Request ID reused.');return;}
      const state=structuredClone(demoStates.get(id) || emptyDailyFreshState());
      const writes:Record<string,any>[]=[];const movements:StockMovement[]=[];
      await deviceCommand(id,state,action,payload,requestId,async itemId=>{const {data,error}=await supabase.from('medico_catalog_items').select('*').eq('store_id',id).eq('id',itemId).single();if(error)throw error;return data;},async item=>{writes.push(item);},async m=>{movements.push(m);});
      for(const item of writes){const {error}=await supabase.from('medico_catalog_items').update(item as never).eq('store_id',id).eq('id',item.id);if(error)throw error;}
      for (const event of state.events.filter(e=>e.id.startsWith(`${requestId}:`) && ['return','waste'].includes(e.kind))) {
        const movement=movements.find(m=>m.id===event.id),item=writes.find(i=>i.id===event.item_id),batch=batchesFromRow(item).find(b=>b.id===event.batch_id);
        if (!movement || !item || !batch) throw new Error('Daily stock audit could not be prepared.');
        const priceUnits=Number(batch.price_units ?? item.units_per_pack ?? item.packaging?.units_per_pack) || 1;
        const unitCost=batch.purchase_rate==null?null:Number(batch.purchase_rate)/priceUnits;
        const {error}=await supabase.from('medico_inventory_stock_outs').insert({id:event.id,store_id:id,catalog_item_id:item.id,item_name:item.name,quantity:event.quantity,reason:event.kind==='return'?'Return':'Other',note:event.note,performed_by:'Demo Admin',stock_before:movement.stock_before,stock_after:movement.stock_after,unit_price:Number(batch.mrp??item.price)/priceUnits,unit_cost:unitCost,batch_id:batch.id,batch_number:batch.batch_number,expiry_date:batch.expiry_date,supplier_name:event.supplier||null,return_type:event.kind==='return'?'supplier':null,refund_amount:event.kind==='return'&&unitCost!=null?event.quantity*unitCost:null,refund_status:event.kind==='return'?'Pending':null,debit_note_number:event.kind==='return'?`DN-${requestId.slice(0,8)}-${event.id.split(':').at(-1)}`:null,created_at:event.created_at} as never);
        if(error)throw error;
      }
      movements.forEach(recordDemoStockMovement);demoStates.set(id,state);demoOperations.set(op,signature);
    }
  }
  window.dispatchEvent(new CustomEvent(DAILY_FRESH_EVENT,{detail:id}));
}
async function deviceCommand(id:string,state:DailyFreshState,action:string,p:Record<string,any>,requestId:string,read:(id:string)=>Promise<any>,write:(item:any)=>Promise<void>,move:(m:StockMovement)=>Promise<void>) {
  const at=new Date().toISOString();
  if(action==='settings'){if(typeof p.enabled!=='boolean')throw new Error('Choose on or off.');state.enabled=p.enabled;return;}
  if(!state.enabled)throw new Error('Enable Daily Fresh Stock first.');
  if(action==='enroll'){
    if(state.enrollments.some(e=>e.item_id===p.item_id))throw new Error('Medicine already tracked.');
    const item=await read(p.item_id);if(!item || item.store_id!==id || Number(item.stock)!==p.expected_stock)throw new Error('Opening stock changed. Refresh and review.');
    const batches=batchesFromRow(item);if(!Number.isSafeInteger(Number(item.stock)) || !batches.length || batches.some(b=>!b.expiry_date || !b.batch_number) || batches.reduce((n,b)=>n+b.qty,0)!==Number(item.stock))throw new Error('Review batch numbers, expiry dates and stock before tracking.');
    state.enrollments.push({item_id:item.id,name:item.name,enrolled_at:at,batches});return;
  }
  const rows=p.rows as DailyCloseRow[];if(!Array.isArray(rows)||!rows.length||rows.length>100)throw new Error('Select 1 to 100 batches.');
  const seen=new Set<string>(), plans=new Map<string,any>();
  for(const [i,r] of rows.entries()){
    const identity=`${r.item_id}:${r.batch_id}`;if(seen.has(identity))throw new Error('Duplicate batch selection.');seen.add(identity);
    if(!state.enrollments.some(e=>e.item_id===r.item_id))throw new Error('Track this medicine before daily close.');
    const item=plans.get(r.item_id) || await read(r.item_id);if(!item||item.store_id!==id)throw new Error('Medicine not found.');
    const plan=planDailyClose(item,r);const next={...item,...plan.payload};plans.set(item.id,next);
    const eventId=`${requestId}:${i}`;state.events.push({...r,id:eventId,created_at:at});
    if(plan.delta)await move({id:eventId,store_id:id,catalog_item_id:item.id,item_name:item.name,batch_id:plan.batch.id,batch_number:plan.batch.batch_number,movement_type:`daily-${r.kind}`,quantity:plan.delta,stock_before:item.stock,stock_after:next.stock,purchase_rate:plan.batch.purchase_rate,price_units:plan.batch.price_units,reason:r.note,supplier:r.supplier,performed_by:isDemoMode()?'Demo Admin':'Local Admin',created_at:at} as StockMovement);
  }
  for(const item of plans.values())await write(item);
}
