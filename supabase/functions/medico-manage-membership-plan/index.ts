import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { createHostClient } from '../_shared/host-client.ts';

const reply = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return reply({ error: 'Method not allowed' }, 405);
  try {
    const b = await req.json();
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(b.store_id || '') || !['bronze', 'silver', 'gold'].includes(b.tier) || typeof b.password !== 'string' || !b.password.length || b.password.length > 200) return reply({ error: 'Invalid request' }, 400);
    const p = b.plan;
    const min = b.min_order_value;
    if (!p || typeof p.is_enabled !== 'boolean' || !Number.isFinite(p.price) || p.price < 0 || !Number.isInteger(p.duration_months) || p.duration_months <= 0 || [p.special_discount_percentage, p.birthday_discount_percentage].some(v => !Number.isFinite(v) || v < 0 || v > 100) || (min !== null && (!Number.isFinite(min) || min < 0 || min > 9999999999.99))) return reply({ error: 'Invalid membership plan or minimum order value.' }, 400);
    const host = createHostClient();
    const { data: store, error } = await host.from('medico_stores').select('admin_password,access_code').eq('id', b.store_id).maybeSingle();
    if (error) throw error;
    const expected = store?.admin_password || store?.access_code;
    if (!expected || b.password !== expected) return reply({ error: 'Store access could not be verified.' }, 403);
    const saved = await host.from('medico_membership_plans').upsert({ store_id: b.store_id, tier: b.tier, is_enabled: p.is_enabled, price: p.price, duration_months: p.duration_months, special_discount_percentage: p.special_discount_percentage, birthday_discount_percentage: p.birthday_discount_percentage }, { onConflict: 'store_id,tier' }).select('id').single();
    if (saved.error) throw saved.error;
    const url = Deno.env.get('SUPABASE_URL');
    const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!url || !key) throw new Error('Missing server configuration');
    const db = createClient(url, key, { auth: { persistSession: false } });
    const result = await db.from('medico_membership_plan_minimums').upsert({ store_id: b.store_id, tier: b.tier, min_order_value: min, updated_at: new Date().toISOString() });
    if (result.error) return reply({ error: 'Plan details saved, but the minimum order value could not sync. Please save again.' }, 500);
    return reply({ ok: true, id: saved.data.id });
  } catch {
    return reply({ error: 'Could not save the membership plan. Please retry.' }, 500);
  }
});