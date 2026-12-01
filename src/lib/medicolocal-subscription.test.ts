import { describe, expect, it } from 'vitest';
import { localSubscription } from '../../supabase/functions/_shared/medicolocal/subscription';
import { resolveSubscriptionTier } from './plan-entitlements';
import { isActiveMainSubscription } from './store-subscription-status';
describe('Head Admin Local subscriptions', () => {
  for (const [months, price, expiry] of [[3,799,'2027-03-01'],[6,1499,'2027-06-01'],[12,2799,'2027-12-01']] as const) {
    it(`assigns exactly ${months} months without a trial or Starter alias`, () => {
      const row = localSubscription('store', { plan_key:`local_${months}`,duration_months:months,price,plan_tier:'local',is_active:true }, new Date('2026-12-01T00:00:00Z'));
      expect(row.plan_type).toBe(`local_${months}`);
      expect(row.end_date).toBe(`${expiry}T00:00:00.000Z`);
      expect(row.amount).toBe(price);
      expect(row.upi_transaction_id).toBeNull();
      expect(resolveSubscriptionTier([row], Date.parse('2026-12-02'))).toBe('local');
    });
  }
  it('rejects trials, retired plans and inactive plans', () => {
    for (const key of ['starter_3','pro_12','local_1','']) expect(() => localSubscription('store',{plan_key:key,duration_months:3,price:799,plan_tier:'local',is_active:true})).toThrow();
    expect(() => localSubscription('store',{plan_key:'local_3',duration_months:3,price:0,plan_tier:'local',is_active:true})).toThrow();
    expect(() => localSubscription('store',{plan_key:'local_3',duration_months:3,price:799,plan_tier:'local',is_active:false})).toThrow();
    expect(resolveSubscriptionTier([])).toBeNull();
  });
  it('clamps month-end expiry without changing the stored price', () => {
    const row=localSubscription('store',{plan_key:'local_3',duration_months:3,price:899,plan_tier:'local',is_active:true},new Date('2026-01-31T12:00:00Z'));
    expect(row.end_date).toBe('2026-04-30T12:00:00.000Z');
    expect(row.amount).toBe(899);
  });
  it('does not grant access before a subscription starts', () => {
    expect(isActiveMainSubscription({ id:'future',plan_type:'local_3',amount:799,payment_status:'completed',start_date:'2099-01-01T00:00:00Z',end_date:null })).toBe(false);
  });
});