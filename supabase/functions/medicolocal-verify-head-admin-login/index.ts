import { stagedReleaseResponse } from '../_shared/medicolocal/release-gate.ts';
import { getHostUrl, getHostServiceRoleKey } from "../_shared/medicolocal/host-client.ts";
// Generated prefixed source. See docs/medicolocal/README.md for deployment gates.
import { createClient } from 'npm:@supabase/supabase-js@2';
const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
Deno.serve(async (req) => {
    const staged = stagedReleaseResponse(req); if (staged) return staged;
    if (req.method === 'OPTIONS') {
        return new Response(null, { headers: corsHeaders });
    }
    let accessCode = '';
    let password = '';
    try {
        const body = await req.json();
        accessCode = String(body.accessCode || '').trim();
        password = String(body.password || '').trim();
    }
    catch {
        return new Response(JSON.stringify({ valid: false }), {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
    }
    const hostUrl = getHostUrl();
    const hostKey = getHostServiceRoleKey();
    if (!hostUrl || !hostKey) {
        return new Response(JSON.stringify({ valid: false }), {
            status: 500,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
    }
    const supabase = createClient(hostUrl, hostKey, { auth: { persistSession: false } });
    const { data: settings, error } = await supabase
        .from('medicolocal_head_admin_settings')
        .select('access_code, password')
        .limit(1)
        .maybeSingle();
    if (error || !settings) {
        console.error('head admin settings lookup failed', { host: hostUrl, error: error?.message, found: !!settings });
        return new Response(JSON.stringify({ valid: false, reason: error ? 'lookup_error' : 'not_found', detail: error?.message ?? null }), {
            status: 200,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
    }
    if (accessCode !== settings.access_code) {
        return new Response(JSON.stringify({ valid: false, reason: 'access_code' }), {
            status: 200,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
    }
    if (password !== settings.password) {
        return new Response(JSON.stringify({ valid: false, reason: 'password' }), {
            status: 200,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
    }
    return new Response(JSON.stringify({ valid: true }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
});
