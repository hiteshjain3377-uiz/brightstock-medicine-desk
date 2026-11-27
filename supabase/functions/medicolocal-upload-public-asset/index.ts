import { stagedReleaseResponse } from '../_shared/medicolocal/release-gate.ts';
import { getHostUrl, getHostServiceRoleKey } from "../_shared/medicolocal/host-client.ts";
// Generated prefixed source. See docs/medicolocal/README.md for deployment gates.
import { createClient } from 'npm:@supabase/supabase-js@2';
const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
const ALLOWED_BUCKETS = new Set(['store-logos', 'software-logos']);
const ALLOWED_MIME = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/svg+xml', 'image/gif']);
function json(body, status = 200) {
    return new Response(JSON.stringify(body), {
        status,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
}
function base64ToBytes(b64) {
    const clean = b64.includes(',') ? b64.split(',')[1] : b64;
    const bin = atob(clean);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++)
        bytes[i] = bin.charCodeAt(i);
    return bytes;
}
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function safeName(name) {
    return name.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/^\.+/, '').slice(0, 120);
}
Deno.serve(async (req) => {
    const staged = stagedReleaseResponse(req); if (staged) return staged;
    if (req.method === 'OPTIONS')
        return new Response(null, { headers: corsHeaders });
    if (req.method !== 'POST')
        return json({ error: 'method_not_allowed' }, 405);
    const hostUrl = getHostUrl();
    const hostKey = getHostServiceRoleKey();
    if (!hostUrl || !hostKey)
        return json({ error: 'server_misconfigured' }, 500);
    let body;
    try {
        body = await req.json();
    }
    catch {
        return json({ error: 'invalid_json' }, 400);
    }
    const bucket = String(body.bucket || '');
    const fileName = safeName(String(body.fileName || ''));
    const contentType = String(body.contentType || '');
    const dataB64 = String(body.dataBase64 || '');
    if (!ALLOWED_BUCKETS.has(bucket))
        return json({ error: 'invalid_bucket' }, 400);
    if (!fileName)
        return json({ error: 'invalid_filename' }, 400);
    if (!ALLOWED_MIME.has(contentType))
        return json({ error: 'invalid_content_type' }, 400);
    if (!dataB64)
        return json({ error: 'missing_data' }, 400);
    let bytes;
    try {
        bytes = base64ToBytes(dataB64);
    }
    catch {
        return json({ error: 'invalid_base64' }, 400);
    }
    if (bytes.byteLength === 0)
        return json({ error: 'empty_file' }, 400);
    // Validate WebP uploads without changing generated payment QR PNG support.
    if (contentType === 'image/webp' || /\.webp$/i.test(fileName)) {
        const signature = (offset, length) => String.fromCharCode(...bytes.slice(offset, offset + length));
        if (contentType !== 'image/webp' || !/\.webp$/i.test(fileName) || bytes.length < 20 ||
            signature(0, 4) !== 'RIFF' || signature(8, 4) !== 'WEBP' ||
            !['VP8 ', 'VP8L', 'VP8X'].includes(signature(12, 4)) ||
            new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(4, true) + 8 !== bytes.length) {
            return json({ error: 'invalid_webp_image' }, 400);
        }
    }
    const admin = createClient(hostUrl, hostKey, { auth: { persistSession: false } });
    const storageBucket = bucket === 'store-logos' ? 'medicolocal-store-logos' : 'medicolocal-website-assets';
    // --- Authorization ---
    let storagePath = fileName;
    if (bucket === 'store-logos') {
        const storeId = String(body.storeId || '').trim();
        const accessCode = String(body.accessCode || '').trim();
        if (!storeId || !accessCode)
            return json({ error: 'missing_store_credentials' }, 401);
        if (!UUID_RE.test(storeId))
            return json({ error: 'invalid_store_id' }, 400);
        const { data: store, error } = await admin
            .from('medicolocal_stores')
            .select('id, access_code')
            .eq('id', storeId)
            .maybeSingle();
        if (error || !store || store.access_code !== accessCode) {
            return json({ error: 'unauthorized' }, 401);
        }
        // Bind the upload path to the authenticated store namespace so a store
        // cannot overwrite another store's stored assets.
        storagePath = `${store.id}/${fileName}`;
    }
    else if (bucket === 'software-logos') {
        const accessCode = String(body.headAdminAccessCode || '').trim();
        const password = String(body.headAdminPassword || '').trim();
        if (!accessCode || !password)
            return json({ error: 'missing_admin_credentials' }, 401);
        const { data: settings, error } = await admin
            .from('medicolocal_head_admin_settings')
            .select('access_code, password')
            .limit(1)
            .maybeSingle();
        if (error || !settings || settings.access_code !== accessCode || settings.password !== password) {
            return json({ error: 'unauthorized' }, 401);
        }
    }
    const { error: uploadError } = await admin.storage
        .from(storageBucket)
        .upload(storagePath, bytes, { contentType, upsert: true });
    if (uploadError) {
        return json({ error: 'upload_failed', detail: uploadError.message }, 500);
    }
    const { data: pub } = admin.storage.from(storageBucket).getPublicUrl(storagePath);
    return json({ success: true, path: storagePath, publicUrl: pub.publicUrl });
});
