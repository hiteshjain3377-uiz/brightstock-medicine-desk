import { createHostClient } from '../_shared/medicolocal/host-client.ts';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3.25.76';
const inputSchema=z.object({accessCode:z.string().min(1).max(256),password:z.string().min(1).max(256),action:z.enum(['list','set_section','insert','update','delete']),table:z.string().max(100),payload:z.record(z.unknown()).optional(),id:z.string().uuid().optional()});
const ALLOWED_TABLES = new Set(['medicolocal_hero_banners', 'medicolocal_dashboard_banners', 'medicolocal_testimonials', 'medicolocal_trusted_showcase', 'medicolocal_homepage_sections']);
Deno.serve(async (req) => {
    if (req.method === 'OPTIONS')
        return new Response(null, { headers: corsHeaders });
    const supabase = createHostClient();
    let body;
    try {
        const parsed=inputSchema.safeParse(await req.json());
        if(!parsed.success)return json({error:'invalid_request'},400);
        body = parsed.data;
    }
    catch {
        return json({ error: 'invalid_json' }, 400);
    }
    const { accessCode, password, action, table, payload, id } = body ?? {};
    if(['update','delete'].includes(action)&&!id)return json({error:'missing_id'},400);
    if(['insert','update','set_section'].includes(action)&&!payload)return json({error:'missing_payload'},400);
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
