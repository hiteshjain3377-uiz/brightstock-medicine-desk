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
  type: "attendance_approved" | "attendance_rejected" | "leave_approved" | "leave_rejected" | "shift_reminder" | "subscription_invoice";
  details?: {
    date?: string;
    requestedCheckIn?: string;
    requestedCheckOut?: string;
    reason?: string;
    shiftTime?: string;
    storeName?: string;
  };
  invoiceHtml?: string;
}

const getEmailHtml = (type: string, employeeName: string, details?: NotificationEmailRequest["details"], invoiceHtml?: string) => {
  switch (type) {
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
            .invoice-header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 28px; }
            .company-info { font-size: 11px; color: #6b7280; line-height: 1.6; }
            .company-info .company-name { font-weight: 600; color: #374151; }
            .invoice-title-block { text-align: right; }
            .invoice-title { font-size: 22px; font-weight: 700; color: #111827; letter-spacing: -0.5px; }
            .invoice-number { font-size: 13px; color: #6b7280; margin-top: 4px; }
            .invoice-number strong { color: #111827; font-weight: 600; }
            .invoice-date { font-size: 12px; color: #6b7280; margin-top: 2px; }
            .top-divider { border: none; border-top: 2px solid #111827; margin: 0 0 24px 0; }
            .info-grid { display: flex; gap: 20px; margin-bottom: 28px; }
            .info-block { flex: 1; }
            .info-label { font-size: 10px; color: #9ca3af; text-transform: uppercase; letter-spacing: 1px; font-weight: 600; margin-bottom: 4px; }
            .info-value { font-size: 13px; font-weight: 500; color: #111827; line-height: 1.4; }
            .status-badge { display: inline-block; padding: 3px 14px; border-radius: 20px; font-size: 11px; font-weight: 700; letter-spacing: 0.5px; }
            .status-paid { background: #dcfce7; color: #15803d; }
            .status-pending { background: #fef9c3; color: #a16207; }
            .status-free { background: #e0e7ff; color: #4338ca; }
            .section-divider { border: none; border-top: 1px solid #e5e7eb; margin: 0 0 20px 0; }
            table { width: 100%; border-collapse: collapse; }
            thead th { text-align: left; font-size: 10px; color: #9ca3af; text-transform: uppercase; letter-spacing: 1px; font-weight: 600; padding: 10px 0; border-bottom: 1px solid #e5e7eb; }
            thead th.amount-col { text-align: right; }
            tbody td { padding: 14px 0; font-size: 13px; color: #374151; border-bottom: 1px solid #f3f4f6; }
            tbody td.amount-col { text-align: right; font-weight: 600; color: #111827; }
            .item-desc { font-weight: 500; color: #111827; }
            .item-sub { font-size: 11px; color: #9ca3af; margin-top: 2px; }
            .totals-section { margin-top: 4px; border-top: 2px solid #111827; }
            .total-row { display: flex; justify-content: space-between; padding: 10px 0; }
            .total-label { font-size: 11px; color: #6b7280; text-transform: uppercase; letter-spacing: 0.5px; }
            .total-value { font-size: 13px; font-weight: 500; color: #374151; }
            .grand-total { border-top: 1px solid #e5e7eb; padding-top: 12px; }
            .grand-total .total-label { font-size: 14px; font-weight: 700; color: #111827; text-transform: none; }
            .grand-total .total-value { font-size: 18px; font-weight: 800; color: #111827; }
            .txn-section { margin-top: 24px; padding: 14px 16px; background: #f9fafb; border-radius: 8px; border: 1px solid #f3f4f6; }
            .txn-label { font-size: 10px; color: #9ca3af; text-transform: uppercase; letter-spacing: 1px; font-weight: 600; margin-bottom: 3px; }
            .txn-value { font-size: 13px; font-weight: 500; color: #111827; font-family: monospace; }
            .notes-section { margin-top: 28px; padding: 16px; background: #f0fdf4; border-radius: 8px; border: 1px solid #bbf7d0; }
            .notes-title { font-size: 11px; font-weight: 600; color: #15803d; margin-bottom: 6px; }
            .notes-text { font-size: 11px; color: #166534; line-height: 1.5; }
            .footer-section { margin-top: 32px; padding-top: 20px; border-top: 1px solid #e5e7eb; text-align: center; }
            .footer-text { font-size: 10px; color: #9ca3af; line-height: 1.6; }
            .footer-brand { font-size: 11px; color: #6b7280; font-weight: 600; margin-top: 8px; }
          </style>
        </head>
        <body>
          <div class="email-wrapper">
            <div class="email-card">
              <p class="email-intro">
                Dear <strong>${employeeName}</strong>,<br/>
                Please find your subscription invoice attached below. This is an auto-generated e-bill from MENUfy by Bisionn.
              </p>
              <div class="invoice-wrapper">
                ${invoiceHtml || ""}
              </div>
            </div>
            <div style="text-align: center; margin-top: 20px;">
              <p style="font-size: 11px; color: #9ca3af;">This email was sent by MENUfy by Bisionn — Restaurant Management Platform</p>
              <p style="font-size: 10px; color: #9ca3af;">For queries, contact support@bisionn.com</p>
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

    const html = getEmailHtml(type, employeeName, details, invoiceHtml);

    const emailResponse = await resend.emails.send({
      from: "MENUfy by Bisionn <onboarding@resend.dev>",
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
