import { describe,it,expect,vi } from 'vitest';
const {invoke}=vi.hoisted(()=>({invoke:vi.fn()}));
vi.mock('../integrations/supabase/client',()=>({supabase:{functions:{invoke}}}));
import { medicolocalPlatformFrom } from './medicolocal-platform-data';
describe('device-only transport boundary',()=>{
  it('does not send bills, stock or another product record to any online bridge',async()=>{
    for(const table of ['medicolocal_orders','medicolocal_catalog_items','medico_stores','salezy_stores','menufy_stores','crm_contacts']) {
      const result=await medicolocalPlatformFrom(table).insert({id:'private-device-record',stock:17}).select('*');
      expect(result.error).toBeTruthy();
    }
    expect(invoke).not.toHaveBeenCalled();
  });
});