import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { createHostClient } from '../_shared/host-client.ts';
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const reply = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return reply({ error: 'Method not allowed' }, 405);
  try {
    const b = await req.json();
    if (!uuid.test(b.store_id || '') || typeof b.password !== 'string' || b.password.length > 200 || typeof b.enabled !== 'boolean') return reply({ error: 'Invalid request' }, 400);
    const { data: store, error } = await createHostClient().from('medico_stores').select('admin_password,access_code').eq('id', b.store_id).maybeSingle();
    if (error) throw error;
    const expected = store?.admin_password || store?.access_code;
    if (!expected || b.password !== expected) return reply({ error: 'Store access could not be verified.' }, 403);
    const url = Deno.env.get('SUPABASE_URL');
    const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!url || !key) throw new Error('Missing service configuration');
    const db = createClient(url, key, { auth: { persistSession: false } });
    const saved = await db.from('medico_store_round_off_settings').upsert({ store_id: b.store_id, enabled: b.enabled, updated_at: new Date().toISOString() }).select('enabled').single();
    if (saved.error) throw saved.error;
    return reply({ ok: true, enabled: saved.data.enabled });
  } catch {
    return reply({ error: 'Could not save round-off settings.' }, 500);
  }
});