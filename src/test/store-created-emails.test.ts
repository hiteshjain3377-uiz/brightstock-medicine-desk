import { describe, it, expect, vi } from 'vitest';
import { sendStoreCreatedEmails } from '../../supabase/functions/_shared/store-created-emails';

const event = { storeId: 'store-123', subscriptionId: 'subscription-456', recipient: 'owner@example.test', welcome: { accessCode: 'ABC123' }, confirmation: { amount: 100 } };
describe('Store created emails', () => {
  it('sends both the congratulations and subscription e-bill after creation', async () => {
    const send = vi.fn().mockResolvedValue({ sent: true });
    await sendStoreCreatedEmails(send, event);
    expect(send.mock.calls.map(call => call[0])).toEqual(['welcome', 'subscription-confirmation']);
    expect(send.mock.calls.map(call => call[1])).toEqual(['owner@example.test', 'owner@example.test']);
  });
  it('attempts the e-bill even if the congratulations send fails', async () => {
    const send = vi.fn().mockRejectedValueOnce(new Error('temporary failure')).mockResolvedValueOnce({ sent: true });
    const results = await sendStoreCreatedEmails(send, event);
    expect(send).toHaveBeenCalledTimes(2);
    expect(results[1]).toEqual({ template: 'subscription-confirmation', result: { sent: true } });
  });
  it('uses the same event keys on retries to prevent duplicates', async () => {
    const send = vi.fn().mockResolvedValue({ sent: true });
    await sendStoreCreatedEmails(send, event);
    await sendStoreCreatedEmails(send, event);
    expect(send.mock.calls.map(call => call[2].idempotencyKey)).toEqual(['welcome-store-123', 'sub-confirm-subscription-456', 'welcome-store-123', 'sub-confirm-subscription-456']);
  });
});