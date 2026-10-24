import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { Resend } from "https://esm.sh/resend@2.0.0";

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface NotificationEmailRequest {
  to: string;
  subject: string;
  employeeName: string;
  type: "attendance_approved" | "attendance_rejected" | "leave_approved" | "leave_rejected" | "shift_reminder" | "subscription_invoice" | "store_created" | "subscription_confirmation";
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
  };
  invoiceHtml?: string;
}

const getEmailHtml = (type: string, employeeName: string, details?: NotificationEmailRequest["details"], invoiceHtml?: string) => {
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
            .header { background: #003a77; padding: 40px 32px; text-align: center; }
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
            .cta-box { background: #003a77; border-radius: 12px; padding: 24px; text-align: center; margin-bottom: 24px; }
            .cta-box p { color: rgba(255,255,255,0.8); font-size: 13px; margin: 0 0 16px; }
            .cta-btn { display: inline-block; background: #ffffff; color: #003a77; font-weight: 700; font-size: 14px; padding: 12px 32px; border-radius: 8px; text-decoration: none; }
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
                  Dear <strong>${employeeName}</strong>,<br/><br/>
                  Welcome to <strong>SALEzy by Bisionn</strong>! Your store <strong>"${details?.storeName || ''}"</strong> is now live and ready to go. Below are your login credentials — please keep them safe.
                </p>

                <div class="info-card">
                  <div class="info-row">
                    <span class="info-label">Store Name</span>
                    <span class="info-value" style="letter-spacing: normal;">${details?.storeName || ''}</span>
                  </div>
                  <div class="info-row">
                    <span class="info-label">Access Code</span>
                    <span class="info-value">${details?.accessCode || ''}</span>
                  </div>
                  <div class="info-row">
                    <span class="info-label">Password</span>
                    <span class="info-value">${details?.password || ''}</span>
                  </div>
                </div>

                <div class="cta-box">
                  <p>Login to your dashboard and start managing your store</p>
                  <a href="#" class="cta-btn">Go to Dashboard →</a>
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
                <p><strong>SALEzy by Bisionn</strong> — Store Management Platform</p>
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
            .header { background: #003a77; padding: 40px 32px; text-align: center; }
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
            .amount-highlight { background: #003a77; color: white; border-radius: 12px; padding: 20px; text-align: center; margin-bottom: 24px; }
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
                  Dear <strong>${employeeName}</strong>,<br/><br/>
                  Thank you for subscribing to <strong>SALEzy by Bisionn</strong>. Your subscription for <strong>"${details?.storeName || ''}"</strong> has been confirmed and is now active.
                </p>

                <div class="plan-card">
                  <div class="plan-name">${details?.planName || 'Subscription Plan'}</div>
                  <div class="plan-meta">${details?.planDuration || ''} subscription</div>
                  <div class="details-grid">
                    <div class="detail-box">
                      <div class="detail-label">Start Date</div>
                      <div class="detail-value">${details?.startDate || 'N/A'}</div>
                    </div>
                    <div class="detail-box">
                      <div class="detail-label">End Date</div>
                      <div class="detail-value">${details?.endDate || 'N/A'}</div>
                    </div>
                  </div>
                </div>

                <div class="amount-highlight">
                  <div class="amount-label">Amount Paid</div>
                  <div class="amount-value">₹${details?.amount || '0'}</div>
                </div>

                <div class="invoice-note">
                  📄 Your detailed e-bill / invoice has been attached below. You can also view and download it anytime from your dashboard under <strong>Subscription History</strong>.
                </div>

                ${invoiceHtml ? `<div style="margin-top: 16px;">${invoiceHtml}</div>` : ''}
              </div>
              <div class="footer">
                <p><strong>SALEzy by Bisionn</strong> — Store Management Platform</p>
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
            .invoice-wrapper { }
          </style>
        </head>
        <body>
          <div class="email-wrapper">
            <div class="email-card">
              <p class="email-intro">
                Dear <strong>${employeeName}</strong>,<br/>
                Please find your subscription invoice attached below. This is an auto-generated e-bill from SALEzy by Bisionn.
              </p>
              <div class="invoice-wrapper">
                ${invoiceHtml || ""}
              </div>
            </div>
            <div style="text-align: center; margin-top: 20px;">
              <p style="font-size: 11px; color: #9ca3af;">This email was sent by SALEzy by Bisionn — Store Management Platform</p>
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
          <p>Hello ${employeeName},</p>
          <p>Your attendance correction request has been <strong style="color: #16a34a;">approved</strong>.</p>
          <div style="background: #f3f4f6; padding: 15px; border-radius: 8px; margin: 20px 0;">
            <p><strong>Date:</strong> ${details?.date || "N/A"}</p>
            ${details?.requestedCheckIn ? `<p><strong>Check In:</strong> ${details.requestedCheckIn}</p>` : ""}
            ${details?.requestedCheckOut ? `<p><strong>Check Out:</strong> ${details.requestedCheckOut}</p>` : ""}
          </div>
          <p>Your attendance record has been updated accordingly.</p>
          <p style="color: #6b7280; font-size: 14px;">- ${details?.storeName || "Your Store"} Team</p>
        </div>
      `;
    case "attendance_rejected":
      return `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h1 style="color: #dc2626;">Attendance Correction Rejected</h1>
          <p>Hello ${employeeName},</p>
          <p>Your attendance correction request has been <strong style="color: #dc2626;">rejected</strong>.</p>
          <div style="background: #f3f4f6; padding: 15px; border-radius: 8px; margin: 20px 0;">
            <p><strong>Date:</strong> ${details?.date || "N/A"}</p>
            ${details?.reason ? `<p><strong>Reason:</strong> ${details.reason}</p>` : ""}
          </div>
          <p>Please contact your manager if you have any questions.</p>
          <p style="color: #6b7280; font-size: 14px;">- ${details?.storeName || "Your Store"} Team</p>
        </div>
      `;
    case "shift_reminder":
      return `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h1 style="color: #3b82f6;">Shift Reminder ⏰</h1>
          <p>Hello ${employeeName},</p>
          <p>This is a friendly reminder about your upcoming shift.</p>
          <div style="background: #f3f4f6; padding: 15px; border-radius: 8px; margin: 20px 0;">
            <p><strong>Shift Time:</strong> ${details?.shiftTime || "N/A"}</p>
            <p><strong>Store:</strong> ${details?.storeName || "Your Store"}</p>
          </div>
          <p>Don't forget to check in on time!</p>
          <p style="color: #6b7280; font-size: 14px;">- ${details?.storeName || "Your Store"} Team</p>
        </div>
      `;
    default:
      return `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h1>Notification</h1>
          <p>Hello ${employeeName},</p>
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
    const { to, subject, employeeName, type, details, invoiceHtml }: NotificationEmailRequest = await req.json();
    
    console.log(`Sending ${type} notification to ${to} for ${employeeName}`);

    if (!to || !subject || !employeeName || !type) {
      throw new Error("Missing required fields: to, subject, employeeName, type");
    }

    const logoHeader = '<div style="text-align:center;padding:24px;background:#ffffff;"><img src="https://salezy.bisionn.in/__l5e/assets-v1/a6e2e440-4d27-4188-b868-1dc8c37d035c/salezy-email-logo.png" alt="SALEzy" width="160" style="display:block;height:auto;margin:0 auto;" /></div>';
    const emailContent = getEmailHtml(type, employeeName, details, invoiceHtml);
    const footer = '<div style="text-align:center;padding:24px;background:#ffffff;"><hr style="border:none;border-top:1px solid #e5e7eb;margin:0 0 24px;" /><img src="https://salezy.bisionn.in/__l5e/assets-v1/fec83ce2-04b0-42f4-84bc-b8297b8bbd61/bisionn-original-email-footer.png" alt="Bisionn" width="150" style="display:block;height:auto;margin:0 auto 12px;" /><p style="font-size:12px;color:#6b7280;">© 2025 SALEzy. All rights reserved.</p><a href="http://bleuaiofficial.in/" style="font-size:12px;font-weight:700;color:#111827;text-decoration:none;">POWERED BY BLEU CAPITAL</a></div>';
    const brandedContent = emailContent.includes('</body>') ? emailContent.replace('</body>', `${footer}</body>`) : `${emailContent}${footer}`;
    const html = brandedContent.includes('<body>')
      ? brandedContent.replace('<body>', `<body>${logoHeader}`)
      : `${logoHeader}${brandedContent}`;

    const emailResponse = await resend.emails.send({
      from: "SALEzy by Bisionn <onboarding@resend.dev>",
      to: [to],
      subject: subject,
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
