import { describe, expect, it } from 'vitest';
import { medicolocalTable, medicolocalService, medicolocalSelection, isMedicolocalPlatformTable, medicolocalNamespaceEnabled, MEDICOLOCAL_ACCEPTED_SERVICES } from './medicolocal-namespace';
describe('medicolocal namespace boundary', () => {
  it('always isolates this software even without old cutover flags', () => {
    expect(medicolocalNamespaceEnabled()).toBe(true);
  });
  it('keeps unaccepted payment and recovery actions blocked', () => {
    expect(MEDICOLOCAL_ACCEPTED_SERVICES.has('medicolocal-verify-head-admin-login')).toBe(true);
    for (const name of ['medicolocal-finalize-store-payment','medicolocal-head-admin-password-reset','medicolocal-get-head-admin-access-code']) expect(MEDICOLOCAL_ACCEPTED_SERVICES.has(name)).toBe(false);
  });
  it('maps application tables without touching other products', () => {
    expect(medicolocalTable('medico_stores')).toBe('medicolocal_stores');
    for (const name of ['menufy_stores','salezy_stores','crm_contacts','auth.users']) expect(medicolocalTable(name)).toBe(name);
  });
  it('maps nested bill relations for the device adapter', () => {
    expect(medicolocalSelection('*, items:medico_order_items(*)')).toBe('*, items:medicolocal_order_items(*)');
  });
  it('allows prefixed account services but no stock or retired add-on service', () => {
    expect(medicolocalService('verify-local-license')).toBe('medicolocal-verify-local-license');
    expect(medicolocalService('medico-store-emails')).toBe('medicolocal-store-emails');
    expect(medicolocalService('medico-batch-checkout')).toBeNull();
    expect(medicolocalService('addon-push')).toBeNull();
  });
  it('keeps bills, stock, customers and ledgers out of the online installation', () => {
    for (const name of ['medico_orders','medico_order_items','medico_catalog_items','medico_customers','medico_cash_register','medico_stock_movements','medico_customer_due_ledger']) expect(isMedicolocalPlatformTable(name)).toBe(false);
    expect(isMedicolocalPlatformTable('medico_store_subscriptions')).toBe(true);
  });
});
