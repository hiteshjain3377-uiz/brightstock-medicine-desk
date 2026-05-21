import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const hostUrl =
      Deno.env.get("NEW_HOST_SUPABASE_URL") ||
      Deno.env.get("HOST_SUPABASE_URL")!;
    const hostKey =
      Deno.env.get("NEW_HOST_SERVICE_ROLE_KEY") ||
      Deno.env.get("HOST_SERVICE_ROLE_KEY")!;
    const client = createClient(hostUrl, hostKey);

    const { data, error } = await client
      .from("menufy_head_admin_settings")
      .select("access_code")
      .maybeSingle();

    if (error) throw error;

    return new Response(
      JSON.stringify({ accessCode: data?.access_code ?? "" }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e) {
    return new Response(
      JSON.stringify({ accessCode: "", error: (e as Error).message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
