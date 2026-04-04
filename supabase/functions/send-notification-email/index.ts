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
  type: "attendance_approved" | "attendance_rejected" | "leave_approved" | "leave_rejected" | "shift_reminder";
  details?: {
    date?: string;
    requestedCheckIn?: string;
    requestedCheckOut?: string;
    reason?: string;
    shiftTime?: string;
    storeName?: string;
  };
}

const getEmailHtml = (type: string, employeeName: string, details?: NotificationEmailRequest["details"]) => {
  switch (type) {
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
    const { to, subject, employeeName, type, details }: NotificationEmailRequest = await req.json();
    
    console.log(`Sending ${type} notification to ${to} for ${employeeName}`);

    if (!to || !subject || !employeeName || !type) {
      throw new Error("Missing required fields: to, subject, employeeName, type");
    }

    const html = getEmailHtml(type, employeeName, details);

    const emailResponse = await resend.emails.send({
      from: "Attendance System <onboarding@resend.dev>",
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
