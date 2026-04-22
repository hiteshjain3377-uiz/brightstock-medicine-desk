import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface OTPRequest {
  email: string;
  storeId: string;
  ownerName?: string;
}

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!)
  );

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { email, storeId, ownerName }: OTPRequest = await req.json();

    console.log("Generating store OTP for email:", email, "storeId:", storeId);

    // Generate 6-digit OTP
    const otpCode = Math.floor(100000 + Math.random() * 900000).toString();

    // Initialize Supabase client
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Delete any existing OTP for this email
    await supabase.from("store_admin_otp").delete().eq("email", email);

    // Store OTP in database
    const { error: insertError } = await supabase.from("store_admin_otp").insert({
      email,
      otp_code: otpCode,
      store_id: storeId === "new-store" ? null : storeId,
    });

    if (insertError) {
      console.error("Error storing OTP:", insertError);
      throw new Error("Failed to store OTP");
    }

    const greetingName = ownerName?.trim() ? escapeHtml(ownerName.trim()) : "there";

    const subject = "Verify your email — MENUfy Store Registration";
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
                <img src="https://lbewsqjhemkaifdfwebu.supabase.co/storage/v1/object/public/store-logos/menufy-logo.png" alt="MENUfy" width="160" style="display:block;height:auto;margin:0 auto;" />
              </td>
            </tr>
            <tr>
              <td style="padding:8px 40px 0 40px;">
                <h1 style="margin:0;font-size:22px;font-weight:700;color:#1a1a1a;">Hi ${greetingName},</h1>
              </td>
            </tr>
            <tr>
              <td style="padding:16px 40px 0 40px;">
                <p style="margin:0 0 12px 0;font-size:15px;line-height:1.6;color:#3a3a3a;">Welcome to <strong>MENUfy by Bisionn</strong>!</p>
                <p style="margin:0;font-size:15px;line-height:1.6;color:#3a3a3a;">To complete your store registration, please verify your email address using the code below:</p>
              </td>
            </tr>
            <tr>
              <td align="center" style="padding:28px 40px;">
                <div style="display:inline-block;padding:20px 32px;background:#fdf2f4;border:2px dashed #bf2235;border-radius:12px;">
                  <span style="font-size:38px;font-weight:800;letter-spacing:12px;color:#bf2235;font-family:'Inter','Helvetica Neue',Arial,sans-serif;">${otpCode}</span>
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
                <p style="margin:0 0 4px 0;font-size:14px;color:#1a1a1a;font-weight:600;">— The MENUfy Team</p>
                <p style="margin:0;font-size:13px;color:#888888;">menufy.bisionn.in</p>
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
                      <img src="https://lbewsqjhemkaifdfwebu.supabase.co/storage/v1/object/public/store-logos/bisionn-logo-clean.png" alt="Bisionn" width="120" style="display:block;margin:0 auto 12px;height:auto;" />
                      <p style="margin:0 0 6px 0;font-size:12px;color:#6b7280;text-align:center;">© 2025 MENUfy. All rights reserved.</p>
                      <a href="http://bleuaiofficial.in/" style="font-size:12px;font-weight:700;color:#1a1a1a;text-decoration:none;letter-spacing:2px;">POWERED BY BLEU</a>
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

Welcome to MENUfy by Bisionn!

To complete your store registration, please verify your email address using the code below:

${otpCode}

This code expires in 10 minutes.

If you did not request this, please ignore this email.

— The MENUfy Team
menufy.bisionn.in`;

    const normalizedEmail = email.trim().toLowerCase();
    const generateToken = () => {
      const bytes = new Uint8Array(32);
      crypto.getRandomValues(bytes);
      return Array.from(bytes)
        .map((byte) => byte.toString(16).padStart(2, "0"))
        .join("");
    };

    const { data: existingToken, error: tokenLookupError } = await supabase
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
      const { error: tokenInsertError } = await supabase
        .from("email_unsubscribe_tokens")
        .upsert({ email: normalizedEmail, token: candidateToken }, { onConflict: "email" });

      if (tokenInsertError) {
        console.error("Error storing unsubscribe token:", tokenInsertError);
        throw new Error("Failed to prepare verification email");
      }

      const { data: storedToken, error: tokenReadError } = await supabase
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

    // Enqueue email via Lovable's managed email queue
    const messageId = crypto.randomUUID();
    const { error: enqueueError } = await supabase.rpc("enqueue_email", {
      queue_name: "transactional_emails",
      payload: {
        to: normalizedEmail,
        from: "MENUfy <noreply@notify.menufy.bisionn.in>",
        sender_domain: "notify.menufy.bisionn.in",
        subject,
        html,
        text,
        purpose: "transactional",
        label: "store_admin_otp",
        idempotency_key: `store-otp-${email}-${otpCode}`,
        unsubscribe_token: unsubscribeToken,
        message_id: messageId,
        queued_at: new Date().toISOString(),
      },
    });

    // Log as pending for dashboard tracking
    await supabase.from("email_send_log").insert({
      message_id: messageId,
      template_name: "store_admin_otp",
      recipient_email: email,
      status: "pending",
    });

    if (enqueueError) {
      console.error("Error enqueuing email:", enqueueError);
      throw new Error("Failed to send verification email");
    }

    console.log("Store OTP queued successfully for", email);

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  } catch (error: any) {
    console.error("Error in send-store-otp function:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  }
};

serve(handler);
