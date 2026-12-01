// Creates a MEDIco Local store record on behalf of a verified Head Admin.
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3.25.76';
import { createHostClient } from '../_shared/medicolocal/host-client.ts';
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
const opt = (max: number) => z.string().trim().max(max).nullable().optional();
const schema = z.object({
  accessCode: z.string().trim().min(1).max(256),
  password: z.string().trim().min(1).max(256),
  store: z.object({
    name: z.string().trim().min(1).max(200),
    email: z.string().trim().email().max(255),
    owner_name: z.string().trim().min(1).max(200),
    owner_email: z.string().trim().email().max(255).nullable().optional(),
    owner_contact_number: opt(30), owner_whatsapp_number: opt(30),
    contact_number: opt(30), business_whatsapp_number: opt(30),
    second_owner_name: opt(200), second_owner_email: z.string().trim().email().max(255).nullable().optional(),
    second_owner_contact_number: opt(30), second_owner_whatsapp_number: opt(30),
  }),
});
function fallbackCode(name: string) {
  const l = name.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3).padEnd(3, 'X');
  return l + String(Math.floor(Math.random() * 1000)).padStart(3, '0');
}
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ ok: false, error: 'method_not_allowed' }, 405);
  try {
    const parsed = schema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return json({ ok: false, error: 'invalid_input', fields: parsed.error.flatten().fieldErrors }, 400);
    const { accessCode, password, store } = parsed.data;
    const db = createHostClient();
    const { data: admin } = await db.from('medicolocal_head_admin_settings').select('access_code,password').limit(1).maybeSingle();
    if (!admin || admin.access_code !== accessCode || admin.password !== password) return json({ ok: false, error: 'unauthorized' }, 401);
    const row: Record<string, unknown> = { status: 'active' };
    for (const [k, v] of Object.entries(store)) if (v !== undefined) row[k === 'business_whatsapp_number' ? 'whatsapp_number' : k] = v === '' ? null : v;
    let code = '';
    const { data: rpc } = await db.rpc('medicolocal_generate_store_access_code', { _store_name: store.name });
    if (typeof rpc === 'string' && rpc) code = rpc;
    for (let i = 0; !code && i < 20; i++) {
      const c = fallbackCode(store.name);
      const { data: hit } = await db.from('medicolocal_stores').select('id').eq('access_code', c).maybeSingle();
      if (!hit) code = c;
    }
    if (!code) return json({ ok: false, error: 'code_generation_failed' }, 500);
    row.access_code = code;
    row.admin_password = code;
    const { data: created, error } = await db.from('medicolocal_stores').insert(row).select('id').single();
    if (error || !created) { console.error('insert failed', error); return json({ ok: false, error: 'insert_failed', detail: error?.message }, 500); }
    return json({ ok: true, storeId: created.id, accessCode: code, password: code });
  } catch (e) { console.error(e); return json({ ok: false, error: 'service_unavailable' }, 500); }
});
