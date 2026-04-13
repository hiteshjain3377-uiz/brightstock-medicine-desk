import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface OTPRequest {
  email: string;
  storeId: string;
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { email, storeId }: OTPRequest = await req.json();
    
    console.log("Generating store OTP for email:", email, "storeId:", storeId);

    // Generate 6-digit OTP
    const otpCode = Math.floor(100000 + Math.random() * 900000).toString();

    // Initialize Supabase client
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Delete any existing OTP for this email
    await supabase
      .from("store_admin_otp")
      .delete()
      .eq("email", email);

    // Store OTP in database
    const { error: insertError } = await supabase
      .from("store_admin_otp")
      .insert({
        email,
        otp_code: otpCode,
        store_id: storeId === "new-store" ? null : storeId,
      });

    if (insertError) {
      console.error("Error storing OTP:", insertError);
      throw new Error("Failed to store OTP");
    }

    // Send OTP email using Resend API
    const emailResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: "MENUfy by Bisionn <onboarding@resend.dev>",
        to: [email],
        subject: "Your Store Email Verification Code — MENUfy",
        html: `
          <div style="font-family: 'Segoe UI', system-ui, sans-serif; max-width: 600px; margin: 0 auto; padding: 40px; background-color: #001635; color: #fff; border-radius: 16px;">
            <div style="text-align: center; margin-bottom: 32px;">
              <h1 style="color: #fff; margin: 0 0 8px; font-size: 24px;">MENUfy by Bisionn</h1>
              <p style="color: rgba(255,255,255,0.5); font-size: 13px; margin: 0;">Email Verification</p>
            </div>
            <p style="color: rgba(255,255,255,0.7); font-size: 15px; margin-bottom: 20px; text-align: center;">Your verification code is:</p>
            <div style="background-color: rgba(255,255,255,0.08); padding: 24px; border-radius: 12px; text-align: center; margin-bottom: 24px; border: 1px solid rgba(255,255,255,0.1);">
              <span style="font-size: 36px; font-weight: bold; letter-spacing: 10px; color: #fff;">${otpCode}</span>
            </div>
            <p style="color: rgba(255,255,255,0.4); font-size: 13px; text-align: center;">This code expires in 10 minutes. Do not share this code with anyone.</p>
            <div style="margin-top: 32px; padding-top: 20px; border-top: 1px solid rgba(255,255,255,0.1); text-align: center;">
              <p style="color: rgba(255,255,255,0.3); font-size: 11px;">MENUfy by Bisionn — Restaurant Management Platform</p>
            </div>
          </div>
        `,
      }),
    });

    if (!emailResponse.ok) {
      const errorData = await emailResponse.text();
      console.error("Email send failed:", errorData);
      throw new Error("Failed to send email");
    }

    console.log("Store OTP email sent successfully");

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  } catch (error: any) {
    console.error("Error in send-store-otp function:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  }
};

serve(handler);
