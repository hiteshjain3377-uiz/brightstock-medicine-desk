import { stagedReleaseResponse } from '../_shared/medicolocal/release-gate.ts';
import { getHostUrl, getHostServiceRoleKey } from "../_shared/medicolocal/host-client.ts";
// Generated prefixed source. See docs/medicolocal/README.md for deployment gates.
import { createClient } from 'npm:@supabase/supabase-js@2';
const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
const ALLOWED_TABLES = new Set(['medicolocal_hero_banners', 'medicolocal_dashboard_banners', 'medicolocal_testimonials', 'medicolocal_trusted_showcase', 'medicolocal_homepage_sections']);
Deno.serve(async (req) => {
    const staged = stagedReleaseResponse(req); if (staged) return staged;
    if (req.method === 'OPTIONS')
        return new Response(null, { headers: corsHeaders });
    const hostUrl = getHostUrl();
    const hostKey = getHostServiceRoleKey();
    const supabase = createClient(hostUrl, hostKey, { auth: { persistSession: false } });
    let body;
    try {
        body = await req.json();
    }
    catch {
        return json({ error: 'invalid_json' }, 400);
    }
    const { accessCode, password, action, table, payload, id } = body ?? {};
    if (!ALLOWED_TABLES.has(String(table)))
        return json({ error: 'invalid_table' }, 400);
    if (!accessCode || !password)
        return json({ error: 'missing_credentials' }, 401);
    const { data: settings } = await supabase
        .from('medicolocal_head_admin_settings')
        .select('access_code, password')
        .limit(1)
        .maybeSingle();
    if (!settings || settings.access_code !== accessCode || settings.password !== password) {
        return json({ error: 'unauthorized' }, 401);
    }
    try {
        if (action === 'list') {
            const { data, error } = await supabase.from(table).select('*').order('display_order', { ascending: true });
            if (error) {
                if (isMissingTable(error))
                    return json({ data: [], setup_required: true });
                throw error;
            }
            return json({ data });
        }
        if (action === 'set_section' && table === 'medicolocal_homepage_sections') {
            const key = String(payload?.section_key ?? '');
            if (!['trusted', 'testimonials'].includes(key) || typeof payload?.is_visible !== 'boolean')
                return json({ error: 'invalid_section' }, 400);
            const { data, error } = await supabase.from(table)
                .upsert({ section_key: key, is_visible: payload.is_visible, display_order: key === 'trusted' ? 1 : 2 }, { onConflict: 'section_key' })
                .select('*').single();
            if (error)
                throw error;
            return json({ data });
        }
        if (action === 'insert') {
            const { error } = await supabase.from(table).insert(payload);
            if (error)
                throw error;
            return json({ ok: true });
        }
        if (action === 'update') {
            const { error } = await supabase.from(table).update(payload).eq('id', id);
            if (error)
                throw error;
            return json({ ok: true });
        }
        if (action === 'delete') {
            const { error } = await supabase.from(table).delete().eq('id', id);
            if (error)
                throw error;
            return json({ ok: true });
        }
        return json({ error: 'unknown_action' }, 400);
    }
    catch (e) {
        const col = missingColumn(e);
        if (col)
            return json({ error: `This section needs a small database update: the "${col}" field is missing. Please run the latest MEDIco SQL update.`, setup_required: true });
        if (isMissingTable(e))
            return json({ error: 'This section needs its database update installed first.', setup_required: true });
        return json({ error: String(e.message ?? e) }, 500);
    }
});
function json(b, status = 200) {
    return new Response(JSON.stringify(b), {
        status,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
}
function missingColumn(e) {
    const m = String(e?.message ?? e ?? '');
    const hit = m.match(/find the '([^']+)' column/) ?? m.match(/column "?([a-zA-Z0-9_]+)"? (?:of relation .* )?does not exist/);
    return e?.code === 'PGRST204' || e?.code === '42703' || hit ? (hit?.[1] ?? 'new') : null;
}
function isMissingTable(e) {
    if (missingColumn(e))
        return false;
    const m = String(e?.message ?? e ?? '');
    return e?.code === 'PGRST205' || e?.code === '42P01' || m.includes('schema cache') || m.includes('does not exist');
}
