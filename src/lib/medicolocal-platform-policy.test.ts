import { describe, it, expect } from 'vitest';
import { allowedPlatformSelection, stripPlatformSecrets } from '../../supabase/functions/_shared/medicolocal/platform-policy';
describe('software-only platform boundary',()=>{
  it('allows only this software in embedded relations',()=>{
    expect(allowedPlatformSelection('*,store:medicolocal_stores(name)')).toBe(true);
    for(const table of ['medico_stores','salezy_stores','menufy_stores','crm_contacts','medicolocal_orders'])expect(allowedPlatformSelection(`*,store:${table}(*)`)).toBe(false);
  });
  it('never returns administrator or nested account secrets',()=>{
    const row={id:'row',access_code:'test-only-code',password:'test-only-password',store:{name:'Pharmacy',admin_password:'test-only-password'}};
    expect(stripPlatformSecrets(row,'medicolocal_head_admin_settings')).toEqual({id:'row',store:{name:'Pharmacy'}});
  });
});