// Keep the two creation emails independent: one failure must not skip the other.
export async function sendStoreCreatedEmails(
  send: (template: string, recipient: string, options: { idempotencyKey: string; templateData: Record<string, unknown> }) => Promise<unknown>,
  event: { storeId: string; subscriptionId: string; recipient: string; welcome: Record<string, unknown>; confirmation: Record<string, unknown> },
) {
  const results = await Promise.allSettled([
    send('welcome', event.recipient, { idempotencyKey: `welcome-${event.storeId}`, templateData: event.welcome }),
    send('subscription-confirmation', event.recipient, { idempotencyKey: `sub-confirm-${event.subscriptionId}`, templateData: event.confirmation }),
  ]);
  return results.map((result, index) => result.status === 'fulfilled'
    ? { template: index === 0 ? 'welcome' : 'subscription-confirmation', result: result.value }
    : { template: index === 0 ? 'welcome' : 'subscription-confirmation', error: String(result.reason) });
}