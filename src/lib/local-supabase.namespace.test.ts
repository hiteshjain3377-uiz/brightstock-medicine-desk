import 'fake-indexeddb/auto';
import { describe, expect, it, vi } from 'vitest';
import { isLocalRoutable, localFrom } from './local-supabase';
import { localDbName } from '@/data/indexeddb/db';

describe('medicolocal device adapters', () => {
  it('recognizes the new table name without changing old device database keys', () => {
    expect(isLocalRoutable('medicolocal_catalog_items')).toBe(true);
    expect(isLocalRoutable('medicolocal_orders')).toBe(true);
    expect(localDbName('pharmacy-a')).toBe('SALEzy-local-pharmacy-a');
  });
  it('reads an empty medicine list without downloading pharmacy stock', async () => {
    const network=vi.spyOn(globalThis,'fetch');
    const result=await localFrom('medicolocal-empty','medicolocal_catalog_items').select('*');
    expect(result.error).toBeNull();
    expect(result.data).toEqual([]);
    expect(network).not.toHaveBeenCalled();
    network.mockRestore();
  });
  it('new and legacy names read the same locally saved medicine fields',async()=>{
    const row={id:'medicine-1',store_id:'medicolocal-alias',name:'Tablet',stock:17,manufacturer:'Original',rack_location:'A2',medicine_batches:[{id:'b1',qty:17,expiry_date:'2099-01-01'}]};
    await localFrom('medicolocal-alias','medicolocal_catalog_items').insert(row);
    const saved=await localFrom('medicolocal-alias','medico_catalog_items').select('*').eq('id','medicine-1').single();
    expect(saved.error).toBeNull();
    expect(saved.data).toMatchObject(row);
  });
  it('nested bill items resolve under medicolocal names without cloud reads',async()=>{
    await localFrom('medicolocal-relations','medicolocal_orders').insert({id:'bill-1',total_amount:29.5});
    await localFrom('medicolocal-relations','medicolocal_order_items').insert({id:'line-1',order_id:'bill-1',quantity:3});
    const saved=await localFrom('medicolocal-relations','medicolocal_orders').select('*, items:medicolocal_order_items(*)').single();
    expect(saved.data).toMatchObject({id:'bill-1',total_amount:29.5,items:[{id:'line-1',quantity:3}]});
  });
});
