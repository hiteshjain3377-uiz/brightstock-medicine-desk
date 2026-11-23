import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { Resend } from "https://esm.sh/resend@2.0.0";
import { getHostUrl, getHostServiceRoleKey } from "../_shared/host-client.ts";

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ALLOWED_TYPES = new Set([
  "attendance_approved",
  "attendance_rejected",
  "leave_approved",
  "leave_rejected",
  "shift_reminder",
  "subscription_invoice",
  "store_created",
  "subscription_confirmation",
]);

const escapeHtml = (value: unknown): string =>
  String(value ?? "").replace(/[&<>"']/g, (ch) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]!),
  );

interface NotificationEmailRequest {
  to: string;
  subject: string;
  employeeName: string;
  type: "attendance_approved" | "attendance_rejected" | "leave_approved" | "leave_rejected" | "shift_reminder" | "subscription_invoice" | "store_created" | "subscription_confirmation";
  storeId?: string;
  accessCode?: string;
  details?: {
    date?: string;
    requestedCheckIn?: string;
    requestedCheckOut?: string;
    reason?: string;
    shiftTime?: string;
    storeName?: string;
    accessCode?: string;
    password?: string;
    planName?: string;
    planDuration?: string;
    startDate?: string;
    endDate?: string;
    amount?: string;
    invoiceNumber?: string;
  };
  invoiceHtml?: string;
}

const authorizeRequest = async (req: Request, body: NotificationEmailRequest): Promise<boolean> => {
  const authHeader = req.headers.get("authorization") || "";
  const bearer = authHeader.toLowerCase().startsWith("bearer ") ? authHeader.slice(7).trim() : "";

  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  const hostKey = getHostServiceRoleKey();
  if (bearer && ((serviceKey && bearer === serviceKey) || (hostKey && bearer === hostKey))) {
    return true;
  }

  // Verify authenticated Supabase user JWT if provided.
  const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") || "";
  if (bearer && supabaseUrl && anonKey && bearer !== anonKey) {
    try {
      const authClient = createClient(supabaseUrl, anonKey, {
        auth: { persistSession: false },
        global: { headers: { Authorization: `Bearer ${bearer}` } },
      });
      const { data } = await authClient.auth.getUser(bearer);
      if (data?.user?.id) return true;
    } catch {
      // Fall through to store credential verification
    }
  }

  // Verify store credentials if supplied by an authenticated store session.
  const storeId = typeof body.storeId === "string" ? body.storeId.trim() : "";
  const accessCode = typeof body.accessCode === "string" ? body.accessCode.trim() : "";
  if (UUID_RE.test(storeId) && accessCode) {
    const hostUrl = getHostUrl();
    if (hostUrl && hostKey) {
      const admin = createClient(hostUrl, hostKey, { auth: { persistSession: false } });
      const { data: store } = await admin
        .from("medico_stores")
        .select("id, access_code")
        .eq("id", storeId)
        .maybeSingle();
      if (store && store.access_code === accessCode) return true;
    }
  }

  return false;
};

const renderInvoiceSummary = (details?: NotificationEmailRequest["details"]) => {
  if (!details) return "";
  const rows: Array<[string, string]> = [];
  if (details.invoiceNumber) rows.push(["Invoice No", details.invoiceNumber]);
  if (details.storeName) rows.push(["Store", details.storeName]);
  if (details.planName) rows.push(["Plan", details.planName]);
  if (details.planDuration) rows.push(["Duration", details.planDuration]);
  if (details.startDate) rows.push(["Start Date", details.startDate]);
  if (details.endDate) rows.push(["End Date", details.endDate]);
  if (details.amount) rows.push(["Amount Paid", `₹${details.amount}`]);
  if (rows.length === 0) return "";
  return `
    <div style="background:#f9fafb;border:1px solid #e5e7eb;border-radius:10px;padding:16px;margin-top:16px;">
      ${rows
        .map(
          ([label, value]) =>
            `<div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid #f3f4f6;font-size:14px;"><span style="color:#6b7280;">${escapeHtml(label)}</span><strong style="color:#111827;">${escapeHtml(value)}</strong></div>`,
        )
        .join("")}
    </div>
  `;
};

const getEmailHtml = (type: string, employeeName: string, details?: NotificationEmailRequest["details"]) => {
  const safeName = escapeHtml(employeeName);
  const safeStoreName = escapeHtml(details?.storeName || "");
  const safeAccessCode = escapeHtml(details?.accessCode || "");
  const safePassword = escapeHtml(details?.password || "");
  const safePlanName = escapeHtml(details?.planName || "Subscription Plan");
  const safePlanDuration = escapeHtml(details?.planDuration || "");
  const safeStartDate = escapeHtml(details?.startDate || "N/A");
  const safeEndDate = escapeHtml(details?.endDate || "N/A");
  const safeAmount = escapeHtml(details?.amount || "0");
  const safeDate = escapeHtml(details?.date || "N/A");
  const safeCheckIn = details?.requestedCheckIn ? escapeHtml(details.requestedCheckIn) : "";
  const safeCheckOut = details?.requestedCheckOut ? escapeHtml(details.requestedCheckOut) : "";
  const safeReason = details?.reason ? escapeHtml(details.reason) : "";
  const safeShiftTime = escapeHtml(details?.shiftTime || "N/A");
  const safeFallbackStore = escapeHtml(details?.storeName || "Your Store");

  switch (type) {
    case "store_created":
      return `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: 'Segoe UI', system-ui, -apple-system, sans-serif; padding: 0; margin: 0; background: #f3f4f6; color: #1a1a1a; }
            .wrapper { max-width: 600px; margin: 0 auto; padding: 32px 16px; }
            .card { background: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.08); }
            .header { background: #01a0a6; padding: 40px 32px; text-align: center; }
            .header h1 { color: #ffffff; font-size: 28px; margin: 0 0 8px; font-weight: 700; }
            .header p { color: rgba(255,255,255,0.7); font-size: 14px; margin: 0; }
            .confetti { font-size: 48px; margin-bottom: 16px; display: block; }
            .body { padding: 32px; }
            .greeting { font-size: 16px; color: #374151; line-height: 1.6; margin-bottom: 24px; }
            .info-card { background: #f0f9ff; border: 1px solid #bae6fd; border-radius: 12px; padding: 20px; margin-bottom: 24px; }
            .info-row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #e0f2fe; }
            .info-row:last-child { border-bottom: none; }
            .info-label { font-size: 12px; color: #6b7280; text-transform: uppercase; letter-spacing: 0.5px; font-weight: 600; }
            .info-value { font-size: 14px; color: #111827; font-weight: 700; font-family: monospace; letter-spacing: 2px; }
            .cta-box { background: #01a0a6; border-radius: 12px; padding: 24px; text-align: center; margin-bottom: 24px; }
            .cta-box p { color: rgba(255,255,255,0.8); font-size: 13px; margin: 0 0 16px; }
            .cta-btn { display: inline-block; background: #ffffff; color: #01a0a6; font-weight: 700; font-size: 14px; padding: 12px 32px; border-radius: 8px; text-decoration: none; }
            .tips { padding: 20px; background: #f9fafb; border-radius: 12px; margin-bottom: 24px; }
            .tips h3 { font-size: 14px; color: #374151; margin: 0 0 12px; font-weight: 600; }
            .tip-item { font-size: 13px; color: #6b7280; padding: 4px 0; line-height: 1.5; }
            .tip-item::before { content: "✓ "; color: #22c55e; font-weight: bold; }
            .footer { text-align: center; padding: 20px 32px; border-top: 1px solid #f3f4f6; }
            .footer p { font-size: 11px; color: #9ca3af; margin: 4px 0; }
          </style>
        </head>
        <body>
          <div class="wrapper">
            <div class="card">
              <div class="header">
                <span class="confetti">🎉</span>
                <h1>Congratulations!</h1>
                <p>Your store has been created successfully</p>
              </div>
              <div class="body">
                <p class="greeting">
                  Dear <strong>${safeName}</strong>,<br/><br/>
                  Welcome to <strong>MEDIco by Bisionn</strong>! Your store <strong>"${safeStoreName}"</strong> is now live and ready to go. Below are your login credentials — please keep them safe.
                </p>

                <div class="info-card">
                  <div class="info-row">
                    <span class="info-label">Store Name</span>
                    <span class="info-value" style="letter-spacing: normal;">${safeStoreName}</span>
                  </div>
                  <div class="info-row">
                    <span class="info-label">Access Code</span>
                    <span class="info-value">${safeAccessCode}</span>
                  </div>
                  <div class="info-row">
                    <span class="info-label">Password</span>
                    <span class="info-value">${safePassword}</span>
                  </div>
                </div>

                <div class="cta-box">
                  <p>Login to your dashboard and start managing your store</p>
                  <a href="https://medico.bisionn.in" class="cta-btn">Go to Dashboard →</a>
                </div>

                <div class="tips">
                  <h3>🚀 Quick Start Guide</h3>
                  <div class="tip-item">Set up your catalog items and categories</div>
                  <div class="tip-item">Customize your digital QR catalog theme</div>
                  <div class="tip-item">Configure billing and GST settings</div>
                  <div class="tip-item">Generate and print your QR codes</div>
                  <div class="tip-item">Explore POS billing and order management</div>
                </div>

                <p style="font-size: 12px; color: #ef4444; background: #ddedfc; padding: 12px; border-radius: 8px; text-align: center;">
                  ⚠️ <strong>Important:</strong> Do not share your access code and password with anyone. Change your password from the settings after first login.
                </p>
              </div>
              <div class="footer">
                <p><strong>MEDIco by Bisionn</strong> — Store Management Platform</p>
                <p>For support, contact support@bisionn.in</p>
              </div>
            </div>
          </div>
        </body>
        </html>
      `;

    case "subscription_confirmation":
      return `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: 'Segoe UI', system-ui, -apple-system, sans-serif; padding: 0; margin: 0; background: #f3f4f6; color: #1a1a1a; }
            .wrapper { max-width: 600px; margin: 0 auto; padding: 32px 16px; }
            .card { background: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.08); }
            .header { background: #01a0a6; padding: 40px 32px; text-align: center; }
            .header h1 { color: #ffffff; font-size: 24px; margin: 0 0 8px; font-weight: 700; }
            .header p { color: rgba(255,255,255,0.7); font-size: 14px; margin: 0; }
            .icon { font-size: 48px; margin-bottom: 16px; display: block; }
            .body { padding: 32px; }
            .greeting { font-size: 15px; color: #374151; line-height: 1.6; margin-bottom: 24px; }
            .plan-card { background: linear-gradient(135deg, #f0fdf4, #ecfdf5); border: 1px solid #bbf7d0; border-radius: 12px; padding: 24px; margin-bottom: 24px; }
            .plan-name { font-size: 20px; font-weight: 800; color: #15803d; margin: 0 0 4px; }
            .plan-meta { font-size: 13px; color: #166534; }
            .details-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: 16px; }
            .detail-box { background: white; border-radius: 8px; padding: 12px; }
            .detail-label { font-size: 10px; color: #9ca3af; text-transform: uppercase; letter-spacing: 1px; font-weight: 600; }
            .detail-value { font-size: 14px; color: #111827; font-weight: 700; margin-top: 2px; }
            .amount-highlight { background: #01a0a6; color: white; border-radius: 12px; padding: 20px; text-align: center; margin-bottom: 24px; }
            .amount-label { font-size: 12px; color: rgba(255,255,255,0.6); text-transform: uppercase; letter-spacing: 1px; }
            .amount-value { font-size: 32px; font-weight: 800; color: #ffffff; margin-top: 4px; }
            .invoice-note { font-size: 13px; color: #6b7280; text-align: center; padding: 16px; background: #f9fafb; border-radius: 8px; margin-bottom: 24px; }
            .footer { text-align: center; padding: 20px 32px; border-top: 1px solid #f3f4f6; }
            .footer p { font-size: 11px; color: #9ca3af; margin: 4px 0; }
          </style>
        </head>
        <body>
          <div class="wrapper">
            <div class="card">
              <div class="header">
                <span class="icon">✅</span>
                <h1>Subscription Confirmed!</h1>
                <p>Your plan has been activated successfully</p>
              </div>
              <div class="body">
                <p class="greeting">
                  Dear <strong>${safeName}</strong>,<br/><br/>
                  Thank you for subscribing to <strong>MEDIco by Bisionn</strong>. Your subscription for <strong>"${safeStoreName}"</strong> has been confirmed and is now active.
                </p>

                <div class="plan-card">
                  <div class="plan-name">${safePlanName}</div>
                  <div class="plan-meta">${safePlanDuration} subscription</div>
                  <div class="details-grid">
                    <div class="detail-box">
                      <div class="detail-label">Start Date</div>
                      <div class="detail-value">${safeStartDate}</div>
                    </div>
                    <div class="detail-box">
                      <div class="detail-label">End Date</div>
                      <div class="detail-value">${safeEndDate}</div>
                    </div>
                  </div>
                </div>

                <div class="amount-highlight">
                  <div class="amount-label">Amount Paid</div>
                  <div class="amount-value">₹${safeAmount}</div>
                </div>

                <div class="invoice-note">
                  📄 You can view and download your detailed e-bill / invoice anytime from your dashboard under <strong>Subscription History</strong>.
                </div>
              </div>
              <div class="footer">
                <p><strong>MEDIco by Bisionn</strong> — Store Management Platform</p>
                <p>For support, contact support@bisionn.in</p>
              </div>
            </div>
          </div>
        </body>
        </html>
      `;

    case "subscription_invoice":
      return `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: 'Segoe UI', system-ui, -apple-system, sans-serif; padding: 0; color: #1a1a1a; margin: 0; background: #f3f4f6; }
            .email-wrapper { max-width: 680px; margin: 0 auto; padding: 32px 16px; }
            .email-card { background: #ffffff; border-radius: 12px; padding: 40px; box-shadow: 0 1px 3px rgba(0,0,0,0.1); }
            .email-intro { font-size: 14px; color: #374151; line-height: 1.6; margin-bottom: 24px; }
          </style>
        </head>
        <body>
          <div class="email-wrapper">
            <div class="email-card">
              <p class="email-intro">
                Dear <strong>${safeName}</strong>,<br/>
                Here is your subscription invoice summary from MEDIco by Bisionn. You can also view and download the full invoice anytime from your dashboard under <strong>Subscription History</strong>.
              </p>
              ${renderInvoiceSummary(details)}
            </div>
            <div style="text-align: center; margin-top: 20px;">
              <p style="font-size: 11px; color: #9ca3af;">This email was sent by MEDIco by Bisionn — Pharmacy Management Software</p>
              <p style="font-size: 10px; color: #9ca3af;">For queries, contact support@bisionn.in</p>
            </div>
          </div>
        </body>
        </html>
      `;
    case "attendance_approved":
      return `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h1 style="color: #16a34a;">Attendance Correction Approved ✓</h1>
          <p>Hello ${safeName},</p>
          <p>Your attendance correction request has been <strong style="color: #16a34a;">approved</strong>.</p>
          <div style="background: #f3f4f6; padding: 15px; border-radius: 8px; margin: 20px 0;">
            <p><strong>Date:</strong> ${safeDate}</p>
            ${safeCheckIn ? `<p><strong>Check In:</strong> ${safeCheckIn}</p>` : ""}
            ${safeCheckOut ? `<p><strong>Check Out:</strong> ${safeCheckOut}</p>` : ""}
          </div>
          <p>Your attendance record has been updated accordingly.</p>
          <p style="color: #6b7280; font-size: 14px;">- ${safeFallbackStore} Team</p>
        </div>
      `;
    case "attendance_rejected":
      return `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h1 style="color: #dc2626;">Attendance Correction Rejected</h1>
          <p>Hello ${safeName},</p>
          <p>Your attendance correction request has been <strong style="color: #dc2626;">rejected</strong>.</p>
          <div style="background: #f3f4f6; padding: 15px; border-radius: 8px; margin: 20px 0;">
            <p><strong>Date:</strong> ${safeDate}</p>
            ${safeReason ? `<p><strong>Reason:</strong> ${safeReason}</p>` : ""}
          </div>
          <p>Please contact your manager if you have any questions.</p>
          <p style="color: #6b7280; font-size: 14px;">- ${safeFallbackStore} Team</p>
        </div>
      `;
    case "shift_reminder":
      return `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h1 style="color: #3b82f6;">Shift Reminder ⏰</h1>
          <p>Hello ${safeName},</p>
          <p>This is a friendly reminder about your upcoming shift.</p>
          <div style="background: #f3f4f6; padding: 15px; border-radius: 8px; margin: 20px 0;">
            <p><strong>Shift Time:</strong> ${safeShiftTime}</p>
            <p><strong>Store:</strong> ${safeFallbackStore}</p>
          </div>
          <p>Don't forget to check in on time!</p>
          <p style="color: #6b7280; font-size: 14px;">- ${safeFallbackStore} Team</p>
        </div>
      `;
    default:
      return `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h1>Notification</h1>
          <p>Hello ${safeName},</p>
          <p>You have a new notification from your store.</p>
        </div>
      `;
  }
};

const handler = async (req: Request): Promise<Response> => {
  console.log("send-notification-email function called");

  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const body: NotificationEmailRequest = await req.json();

    const authorized = await authorizeRequest(req, body);
    if (!authorized) {
      return new Response(
        JSON.stringify({ success: false, error: "Unauthorized" }),
        { status: 401, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    const { to, subject, employeeName, type, details } = body;

    if (!to || !subject || !employeeName || !type) {
      return new Response(
        JSON.stringify({ success: false, error: "Missing required fields: to, subject, employeeName, type" }),
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    if (!EMAIL_RE.test(to.trim())) {
      return new Response(
        JSON.stringify({ success: false, error: "Invalid recipient email address" }),
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    if (!ALLOWED_TYPES.has(type)) {
      return new Response(
        JSON.stringify({ success: false, error: "Unsupported notification type" }),
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    console.log(`Sending ${type} notification to ${to}`);

    const logoHeader = '<div style="text-align:center;padding:24px;background:#ffffff;"><img src="https://salezy.bisionn.in/__l5e/assets-v1/a6e2e440-4d27-4188-b868-1dc8c37d035c/salezy-email-logo.png" alt="MEDIco" width="160" style="display:block;height:auto;margin:0 auto;" /></div>';
    const emailContent = getEmailHtml(type, employeeName, details);
    const footer = '<div style="text-align:center;padding:24px;background:#ffffff;"><hr style="border:none;border-top:1px solid #e5e7eb;margin:0 0 24px;" /><img src="https://medico.bisionn.in/__l5e/assets-v1/30695e25-a0f7-4e55-b469-a8de31f9b60f/bisionn-email-footer.png" alt="Bisionn" width="150" style="display:block;height:auto;margin:0 auto 12px;" /><p style="font-size:12px;color:#6b7280;">© 2025 MEDIco. All rights reserved.</p><a href="http://bleuaiofficial.in/" style="font-size:12px;font-weight:700;color:#111827;text-decoration:none;">POWERED BY BLEU CAPITAL</a></div>';
    const brandedContent = emailContent.includes('</body>') ? emailContent.replace('</body>', `${footer}</body>`) : `${emailContent}${footer}`;
    const html = brandedContent.includes('<body>')
      ? brandedContent.replace('<body>', `<body>${logoHeader}`)
      : `${logoHeader}${brandedContent}`;

    const emailResponse = await resend.emails.send({
      from: "MEDIco by Bisionn <onboarding@resend.dev>",
      to: [to.trim()],
      subject: String(subject).replace(/[\r\n]+/g, " ").slice(0, 200),
      html: html,
    });

    console.log("Email sent successfully:", emailResponse);

    return new Response(JSON.stringify({ success: true, data: emailResponse }), {
      status: 200,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  } catch (error: any) {
    console.error("Error sending notification email:", error);
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }
};

serve(handler);
