import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createHostClient } from '../_shared/medicolocal/host-client.ts';
import { verifyStoreSession } from '../_shared/medicolocal/store-session.ts';

// Columns a signed-in store admin may change. Name, access code, status and
// passwords are never writable here.
const ALLOWED = new Set([
  'tagline', 'address', 'address_city', 'address_state', 'address_country', 'address_pincode',
  'email', 'contact_number', 'business_whatsapp_number', 'whatsapp_number',
  'owner_name', 'owner_email', 'owner_contact_number', 'owner_whatsapp_number',
  'second_owner_name', 'second_owner_email', 'second_owner_contact_number', 'second_owner_whatsapp_number',
  'google_location_url', 'google_review_url', 'gst_number', 'gst_percentage', 'drug_license_number',
  'takeaway_packing_charge', 'upi_id', 'upi_name', 'latitude', 'longitude', 'logo_url', 'currency',
  'require_customer_details', 'whatsapp_bill_enabled', 'wallet_enabled', 'bargain_price_enabled',
  'cash_counters_enabled', 'operations_display_enabled', 'default_bill_format', 'kot_bill_print_delay_ms',
]);
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const body = await req.json().catch(() => ({}));
    const storeId = await verifyStoreSession(body?.storeSession);
    if (!storeId) return json({ data: null, error: { message: 'Please sign in again to save store details.' } }, 401);
    if (body.store_id && body.store_id !== storeId) return json({ data: null, error: { message: 'Not allowed for this store.' } }, 403);
    const raw = body?.payload;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return json({ data: null, error: { message: 'Nothing to save.' } }, 400);
    const patch: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(raw)) if (ALLOWED.has(k)) patch[k] = v;
    if (!Object.keys(patch).length) return json({ data: null, error: null });
    const db = createHostClient();
    // Skip columns this host table does not have yet instead of failing the whole save.
    for (let i = 0; i < 40; i++) {
      const { error } = await db.from('medicolocal_stores').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', storeId);
      if (!error) return json({ data: null, error: null });
      const m = /column [a-z0-9_]+\.([a-z0-9_]+) does not exist|Could not find the '([a-z0-9_]+)' column/i.exec(error.message ?? '');
      const col = m?.[1] ?? m?.[2];
      if (!col || !(col in patch)) return json({ data: null, error: { message: error.message } }, 400);
      delete patch[col];
      if (!Object.keys(patch).length) return json({ data: null, error: null });
    }
    return json({ data: null, error: { message: 'Could not save store details.' } }, 400);
  } catch {
    return json({ data: null, error: { message: 'Could not save store details.' } }, 500);
  }
});
