/** This software always uses its own namespace. Service acceptance is separate
 * from namespace selection and never permits fallback to another product.
 */
export const MEDICOLOCAL_PLATFORM_TABLES = [
  'head_admin_settings', 'supported_countries', 'subscription_plans', 'stores',
  'store_subscriptions', 'store_signup_gate_settings', 'registration_promo_codes',
  'pending_store_payments', 'store_registration_requests', 'store_admin_otp',
  'store_admin_sessions', 'hero_banners', 'dashboard_banners', 'testimonials',
  'trusted_showcase', 'homepage_sections', 'contact_queries', 'contact_query_comments',
  'support_tickets', 'ticket_replies',
] as const;
export const MEDICOLOCAL_SERVICE_NAMES = [
  'verify-head-admin-login', 'head-admin-password-reset', 'update-head-admin-password',
  'get-head-admin-access-code', 'create-head-admin-store', 'send-store-otp',
  'verify-store-otp', 'request-store-password-reset', 'confirm-store-password-reset',
  'recover-access-codes', 'manage-store-signup-gate', 'send-notification-email',
  'store-emails', 'razorpay-create-order', 'razorpay-verify-payment',
  'pending-store-checkout', 'finalize-store-payment', 'create-store-payment-link',
  'manage-banners', 'verify-local-license', 'verify-store-login', 'upload-public-asset', 'manage-store-sessions', 'renew-subscription',
] as const;
export function medicolocalTable(table: string): string {
  if (table.startsWith('medicolocal_')) return table;
  return table.startsWith('medico_') ? `medicolocal_${table.slice('medico_'.length)}` : table;
}
export function medicolocalService(name: string): string | null {
  const bare = name.startsWith('medicolocal-') ? name.slice('medicolocal-'.length)
    : name.startsWith('medico-') ? name.slice('medico-'.length) : name;
  return MEDICOLOCAL_SERVICE_NAMES.some((n) => n === bare) ? `medicolocal-${bare}` : null;
}
export function isMedicolocalPlatformTable(table: string): boolean {
  const name = medicolocalTable(table);
  return MEDICOLOCAL_PLATFORM_TABLES.some((suffix) => name === `medicolocal_${suffix}`);
}
export function medicolocalSelection(selection: string): string {
  return selection.replace(/\bmedico_([a-z0-9_]+)/g, 'medicolocal_$1');
}
export function medicolocalNamespaceEnabled(): boolean {
  return true;
}
export const MEDICOLOCAL_ACCEPTED_SERVICES = new Set([
  'medicolocal-verify-head-admin-login', 'medicolocal-platform-data',
  'medicolocal-manage-banners', 'medicolocal-update-head-admin-password',
  'medicolocal-upload-public-asset', 'medicolocal-create-head-admin-store',
  'medicolocal-verify-store-login', 'medicolocal-renew-subscription',
]);
