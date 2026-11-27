// Generated prefixed source. See docs/medicolocal/README.md for deployment gates.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { sendLovableEmail } from "npm:@lovable.dev/email-js@0.4.0";
import { getHostUrl, getHostServiceRoleKey } from "../_shared/medicolocal/host-client.ts";
const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const escapeHtml = (s) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
// Rate limit configuration
const MIN_SECONDS_BETWEEN_SENDS = 30; // Cooldown between consecutive sends
const MAX_SENDS_PER_WINDOW = 5; // Max sends per window
const WINDOW_MINUTES = 60; // Rolling window for max sends
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const handler = async (req) => {
    if (req.method === "OPTIONS") {
        return new Response(null, { headers: corsHeaders });
    }
    try {
        const { email, storeId, ownerName } = await req.json();
        const normalizedEmailLookup = (email || "").trim().toLowerCase();
        if (!EMAIL_RE.test(normalizedEmailLookup)) {
            return new Response(JSON.stringify({ success: false, error: "Valid email address is required." }), { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } });
        }
        console.log("Generating store OTP for email:", normalizedEmailLookup, "storeId:", storeId);
        // Business OTP rows live in the shared MEDIco data backend; email queue
        // tables/RPCs live in this Lovable Cloud backend.
        const hostSupabase = createClient(getHostUrl(), getHostServiceRoleKey(), {
            auth: { persistSession: false },
        });
        // Bind storeId only when the email actually belongs to that store.
        // New store signups pass "new-store" (or empty) and store null.
        let resolvedStoreId = null;
        const rawStoreId = typeof storeId === "string" ? storeId.trim() : "";
        if (rawStoreId && rawStoreId !== "new-store") {
            if (!UUID_RE.test(rawStoreId)) {
                return new Response(JSON.stringify({ success: false, error: "Invalid store identifier." }), { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } });
            }
            let storeRow = null;
            const { data: fullStore, error: fullErr } = await hostSupabase
                .from("medicolocal_stores")
                .select("id, email, owner_email, second_owner_email")
                .eq("id", rawStoreId)
                .maybeSingle();
            if (fullErr) {
                const { data: basicStore } = await hostSupabase
                    .from("medicolocal_stores")
                    .select("id, email")
                    .eq("id", rawStoreId)
                    .maybeSingle();
                storeRow = basicStore ?? null;
            }
            else {
                storeRow = fullStore ?? null;
            }
            const storeEmails = [
                storeRow?.email,
                storeRow?.owner_email,
                storeRow?.second_owner_email,
            ]
                .filter((v) => typeof v === "string" && v.trim().length > 0)
                .map((v) => v.trim().toLowerCase());
            if (!storeRow || !storeEmails.includes(normalizedEmailLookup)) {
                return new Response(JSON.stringify({ success: false, error: "Email does not belong to the specified store." }), { status: 403, headers: { "Content-Type": "application/json", ...corsHeaders } });
            }
            resolvedStoreId = rawStoreId;
        }
        const emailBackendUrl = Deno.env.get("SUPABASE_URL") || "";
        const emailServiceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
        if (!emailBackendUrl || !emailServiceRoleKey) {
            console.error("Missing email backend credentials", {
                hasUrl: Boolean(emailBackendUrl),
                hasServiceRoleKey: Boolean(emailServiceRoleKey),
            });
            throw new Error("Email service is not configured");
        }
        const emailSupabase = createClient(emailBackendUrl, emailServiceRoleKey, {
            auth: { persistSession: false },
        });
        // ---- Rate limiting ----
        const windowStart = new Date(Date.now() - WINDOW_MINUTES * 60 * 1000).toISOString();
        const { data: recentOtps, error: recentError } = await hostSupabase
            .from("medicolocal_store_admin_otp")
            .select("created_at")
            .eq("email", normalizedEmailLookup)
            .gte("created_at", windowStart)
            .order("created_at", { ascending: false });
        if (recentError) {
            console.error("Error checking rate limit:", recentError);
        }
        const sendsInWindow = recentOtps?.length ?? 0;
        const lastSentAt = recentOtps?.[0]?.created_at ? new Date(recentOtps[0].created_at).getTime() : 0;
        const secondsSinceLast = lastSentAt ? Math.floor((Date.now() - lastSentAt) / 1000) : Infinity;
        if (secondsSinceLast < MIN_SECONDS_BETWEEN_SENDS) {
            const retryAfter = MIN_SECONDS_BETWEEN_SENDS - secondsSinceLast;
            return new Response(JSON.stringify({
                success: false,
                reason: "cooldown",
                retryAfterSeconds: retryAfter,
                error: `Please wait ${retryAfter}s before requesting another code.`,
            }), { status: 429, headers: { "Content-Type": "application/json", ...corsHeaders } });
        }
        if (sendsInWindow >= MAX_SENDS_PER_WINDOW) {
            const oldest = recentOtps[recentOtps.length - 1].created_at;
            const retryAfter = Math.max(60, Math.floor((new Date(oldest).getTime() + WINDOW_MINUTES * 60 * 1000 - Date.now()) / 1000));
            return new Response(JSON.stringify({
                success: false,
                reason: "rate_limited",
                retryAfterSeconds: retryAfter,
                error: `Too many code requests. Try again in ${Math.ceil(retryAfter / 60)} minute(s).`,
            }), { status: 429, headers: { "Content-Type": "application/json", ...corsHeaders } });
        }
        // Generate 6-digit OTP
        const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
        // Keep existing unexpired codes valid until they expire. Email delivery can be
        // delayed/out-of-order, so deleting the previous row can make the code the user
        // just received look "incorrect" if a newer code was generated meanwhile.
        await hostSupabase
            .from("medicolocal_store_admin_otp")
            .update({ verified: true })
            .eq("email", normalizedEmailLookup)
            .eq("verified", false)
            .lt("expires_at", new Date().toISOString());
        // Store OTP in database
        const { data: insertedOtp, error: insertError } = await hostSupabase
            .from("medicolocal_store_admin_otp")
            .insert({
            email: normalizedEmailLookup,
            otp_code: otpCode,
            store_id: resolvedStoreId,
        })
            .select("expires_at")
            .single();
        if (insertError) {
            console.error("Error storing OTP:", insertError);
            throw new Error("Failed to store OTP");
        }
        const greetingName = ownerName?.trim() ? escapeHtml(ownerName.trim()) : "there";
        const subject = "Verify your email — MEDIco Pharmacy Registration";
        const html = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(subject)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#ffffff;font-family:'Inter',Arial,sans-serif;color:#1a1a1a;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#ffffff;padding:40px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="560" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;width:100%;background:#ffffff;border:1px solid #eeeeee;border-radius:12px;overflow:hidden;">
            <tr>
              <td align="center" style="padding:32px 40px 8px 40px;">
                <img src="https://medico.bisionn.in/__l5e/assets-v1/c7e044a2-7542-46c0-a52d-081919e3357f/medico-email-logo.png" alt="MEDIco" width="160" style="display:block;height:auto;margin:0 auto;" />
              </td>
            </tr>
            <tr>
              <td style="padding:8px 40px 0 40px;">
                <h1 style="margin:0;font-size:22px;font-weight:700;color:#1a1a1a;">Hi ${greetingName},</h1>
              </td>
            </tr>
            <tr>
              <td style="padding:16px 40px 0 40px;">
                <p style="margin:0 0 12px 0;font-size:15px;line-height:1.6;color:#3a3a3a;">Welcome to <strong>MEDIco by Bisionn</strong>!</p>
                <p style="margin:0;font-size:15px;line-height:1.6;color:#3a3a3a;">To complete your store registration, please verify your email address using the code below:</p>
              </td>
            </tr>
            <tr>
              <td align="center" style="padding:28px 40px;">
                <div style="display:inline-block;padding:20px 32px;background:#e3f8f9;border:2px dashed #01a0a6;border-radius:12px;">
                  <span style="font-size:38px;font-weight:800;letter-spacing:12px;color:#01a0a6;font-family:'Inter','Helvetica Neue',Arial,sans-serif;">${otpCode}</span>
                </div>
              </td>
            </tr>
            <tr>
              <td style="padding:0 40px;">
                <p style="margin:0 0 8px 0;font-size:14px;line-height:1.6;color:#555555;">This code expires in <strong>10 minutes</strong>.</p>
                <p style="margin:0;font-size:14px;line-height:1.6;color:#555555;">If you did not request this, please ignore this email.</p>
              </td>
            </tr>
            <tr>
              <td style="padding:32px 40px 16px 40px;">
                <p style="margin:0 0 4px 0;font-size:14px;color:#1a1a1a;font-weight:600;">— The MEDIco Team</p>
                <p style="margin:0;font-size:13px;color:#888888;">medico.bisionn.in</p>
              </td>
            </tr>
            <tr>
              <td style="padding:8px 40px 32px 40px;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#ffffff;">
                  <tr>
                    <td style="padding:0 0 24px 0;">
                      <hr style="border:none;border-top:1px solid #e5e7eb;margin:0;" />
                    </td>
                  </tr>
                  <tr>
                    <td align="center">
                      <img src="https://medico.bisionn.in/__l5e/assets-v1/30695e25-a0f7-4e55-b469-a8de31f9b60f/bisionn-email-footer.png" alt="Bisionn" width="120" style="display:block;margin:0 auto 12px;height:auto;" />
                      <p style="margin:0 0 6px 0;font-size:12px;color:#6b7280;text-align:center;">© 2025 MEDIco. All rights reserved.</p>
                      <a href="http://bleuaiofficial.in/" style="font-size:12px;font-weight:700;color:#1a1a1a;text-decoration:none;letter-spacing:2px;">POWERED BY BLEU CAPITAL</a>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
        const text = `Hi ${ownerName?.trim() || "there"},

Welcome to MEDIco by Bisionn!

To complete your store registration, please verify your email address using the code below:

${otpCode}

This code expires in 10 minutes.

If you did not request this, please ignore this email.

— The MEDIco Team
medico.bisionn.in`;
        const normalizedEmail = email.trim().toLowerCase();
        const generateToken = () => {
            const bytes = new Uint8Array(32);
            crypto.getRandomValues(bytes);
            return Array.from(bytes)
                .map((byte) => byte.toString(16).padStart(2, "0"))
                .join("");
        };
        const { data: existingToken, error: tokenLookupError } = await emailSupabase
            .from("email_unsubscribe_tokens")
            .select("token, used_at")
            .eq("email", normalizedEmail)
            .maybeSingle();
        if (tokenLookupError) {
            console.error("Error looking up unsubscribe token:", tokenLookupError);
            throw new Error("Failed to prepare verification email");
        }
        let unsubscribeToken = existingToken?.used_at ? null : existingToken?.token ?? null;
        if (!unsubscribeToken) {
            const candidateToken = generateToken();
            const { error: tokenInsertError } = await emailSupabase
                .from("email_unsubscribe_tokens")
                .upsert({ email: normalizedEmail, token: candidateToken }, { onConflict: "email" });
            if (tokenInsertError) {
                console.error("Error storing unsubscribe token:", tokenInsertError);
                throw new Error("Failed to prepare verification email");
            }
            const { data: storedToken, error: tokenReadError } = await emailSupabase
                .from("email_unsubscribe_tokens")
                .select("token")
                .eq("email", normalizedEmail)
                .maybeSingle();
            if (tokenReadError || !storedToken?.token) {
                console.error("Error confirming unsubscribe token:", tokenReadError);
                throw new Error("Failed to prepare verification email");
            }
            unsubscribeToken = storedToken.token;
        }
        // Send directly through Lovable's managed email API (the old queue
        // dispatcher pointed at a retired backend, so queued emails never left).
        const messageId = crypto.randomUUID();
        const apiKey = Deno.env.get("LOVABLE_API_KEY");
        if (!apiKey)
            throw new Error("LOVABLE_API_KEY is not configured");
        try {
            await sendLovableEmail({
                to: normalizedEmail,
                from: "MEDIco <noreply@notify.medico.bisionn.in>",
                sender_domain: "notify.medico.bisionn.in",
                subject,
                html,
                text,
                purpose: "transactional",
                label: "store_admin_otp",
                idempotency_key: `store-otp-${normalizedEmail}-${otpCode}`,
                unsubscribe_token: unsubscribeToken,
                message_id: messageId,
            }, { apiKey, sendUrl: Deno.env.get("LOVABLE_SEND_URL") });
        }
        catch (sendError) {
            console.error("Error sending OTP email:", sendError);
            throw new Error("Failed to send verification email");
        }
        await emailSupabase.from("email_send_log").insert({
            message_id: messageId,
            template_name: "store_admin_otp",
            recipient_email: normalizedEmail,
            status: "sent",
        });
        console.log("Store OTP sent successfully for", email);
        return new Response(JSON.stringify({
            success: true,
            expiresAt: insertedOtp?.expires_at ?? null,
            sendsRemaining: Math.max(0, MAX_SENDS_PER_WINDOW - (sendsInWindow + 1)),
        }), {
            status: 200,
            headers: { "Content-Type": "application/json", ...corsHeaders },
        });
    }
    catch (error) {
        console.error("Error in send-store-otp function:", error);
        return new Response(JSON.stringify({ error: error.message }), {
            status: 500,
            headers: { "Content-Type": "application/json", ...corsHeaders },
        });
    }
};
serve(handler);
