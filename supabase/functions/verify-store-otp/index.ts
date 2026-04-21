import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface VerifyRequest {
  email: string;
  otp: string;
}

const MAX_ATTEMPTS = 3;

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { email, otp }: VerifyRequest = await req.json();

    console.log("Verifying store OTP for email:", email);

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Look up the latest non-verified OTP for this email
    const { data: latest, error: latestError } = await supabase
      .from("store_admin_otp")
      .select("*")
      .eq("email", email)
      .eq("verified", false)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (latestError) {
      console.error("Error fetching OTP:", latestError);
      throw new Error("Failed to verify OTP");
    }

    if (!latest) {
      return new Response(
        JSON.stringify({ success: false, reason: "not_found", error: "No active code. Please request a new code." }),
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // Check expiry
    if (new Date(latest.expires_at).getTime() < Date.now()) {
      return new Response(
        JSON.stringify({ success: false, reason: "expired", error: "Code expired. Please request a new code." }),
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    const currentAttempts = latest.attempts ?? 0;

    // Already exhausted attempts
    if (currentAttempts >= MAX_ATTEMPTS) {
      return new Response(
        JSON.stringify({
          success: false,
          reason: "too_many_attempts",
          attemptsRemaining: 0,
          error: "Too many attempts. Please request a new code.",
        }),
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // Wrong code
    if (latest.otp_code !== otp) {
      const newAttempts = currentAttempts + 1;
      await supabase
        .from("store_admin_otp")
        .update({ attempts: newAttempts })
        .eq("id", latest.id);

      const remaining = Math.max(0, MAX_ATTEMPTS - newAttempts);
      return new Response(
        JSON.stringify({
          success: false,
          reason: remaining === 0 ? "too_many_attempts" : "incorrect",
          attemptsRemaining: remaining,
          error:
            remaining === 0
              ? "Too many attempts. Please request a new code."
              : "Incorrect code. Please try again.",
        }),
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // Correct — mark as verified
    await supabase
      .from("store_admin_otp")
      .update({ verified: true })
      .eq("id", latest.id);

    console.log("Store OTP verified successfully for store:", latest.store_id);

    return new Response(
      JSON.stringify({
        success: true,
        store: latest.store_id ?? null,
      }),
      { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  } catch (error: any) {
    console.error("Error in verify-store-otp function:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  }
};

serve(handler);
