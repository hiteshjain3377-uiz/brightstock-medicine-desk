export const platformSuffixes = ['head_admin_settings','supported_countries','subscription_plans','stores','store_subscriptions',
  'store_signup_gate_settings','registration_promo_codes','pending_store_payments','store_registration_requests',
  'store_admin_otp','store_admin_sessions','hero_banners','dashboard_banners','testimonials','trusted_showcase',
  'homepage_sections','contact_queries','contact_query_comments','support_tickets','ticket_replies'];
export function allowedPlatformSelection(selection: string): boolean {
  if (!/^[a-zA-Z0-9_, *():!]+$/.test(selection)) return false;
  // Every embedded relation must be an explicitly allowed product table.
  const relations = [...selection.matchAll(/([a-zA-Z_][a-zA-Z0-9_]*)(?:![a-zA-Z0-9_]+)?\s*\(/g)];
  return relations.every(([, table]) => table.startsWith('medicolocal_') && platformSuffixes.includes(table.slice('medicolocal_'.length)));
}
export function stripPlatformSecrets(value: unknown, table: string): unknown {
  if (Array.isArray(value)) return value.map(row => stripPlatformSecrets(row, table));
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value).filter(([key]) =>
    !['password','admin_password','otp_code','session_token','token_hash'].includes(key) &&
    !(table === 'medicolocal_head_admin_settings' && key === 'access_code')
  ).map(([key, item]) => [key, stripPlatformSecrets(item, key)]));
}