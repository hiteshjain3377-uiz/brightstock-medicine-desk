import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-api-key",
};

/**
 * receive-hierarchy-data
 *
 * Called by the SuperAdmin's product-sync edge function to push
 * hierarchy-created records (stores, tickets, leads) into this
 * HeadAdmin's local database.
 *
 * For stores: uses external_id + access_code from hierarchy to prevent
 * duplicates and ensure identical access codes across all systems.
 *
 * Expects:
 *   Header:  x-api-key
 *   Body:    { entity_type: "store"|"ticket"|"lead", data: { ... } }
 */
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseUrl =
    Deno.env.get("NEW_HOST_SUPABASE_URL") ||
    Deno.env.get("HOST_SUPABASE_URL") ||
    Deno.env.get("SUPABASE_URL")!;
  const serviceRoleKey =
    Deno.env.get("NEW_HOST_SERVICE_ROLE_KEY") ||
    Deno.env.get("HOST_SERVICE_ROLE_KEY") ||
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(supabaseUrl, serviceRoleKey);

  try {
    const apiKey = (req.headers.get("x-api-key") || "")
      .replace(/[\r\n\t ]+/g, "")
      .replace(/^['\"]|['\"]$/g, "")
      .trim();

    if (!apiKey) {
      return json({ error: "Missing x-api-key" }, 401);
    }

    const body = await req.json();
    const entityType = body.entity_type as string;
    const data = body.data as Record<string, unknown>;

    if (!entityType || !data) {
      return json({ error: "Missing entity_type or data" }, 400);
    }

    if (entityType === "store") {
      const storeName = (data.name as string) || "Unnamed Store";
      const externalId = (data.external_id as string) || null;
      const accessCodeFromPayload = (data.access_code as string) || null;

      // If we have an external_id, check if store already exists (upsert logic)
      if (externalId) {
        // Check by access_code first (most reliable match)
        const { data: existingByCode } = accessCodeFromPayload
          ? await supabase
              .from("medico_stores")
              .select("id")
              .eq("access_code", accessCodeFromPayload)
              .maybeSingle()
          : { data: null };

        if (existingByCode) {
          // Store already exists with this access code — skip to prevent duplicates
          console.log(`[receive-hierarchy-data] Store with access_code ${accessCodeFromPayload} already exists, skipping`);
          return json({ success: true, entity_type: "store", action: "skipped_existing" });
        }

        // Check by name + email combo to catch duplicates
        const email = (data.email as string) || "";
        if (email) {
          const { data: existingByNameEmail } = await supabase
            .from("medico_stores")
            .select("id")
            .eq("name", storeName)
            .eq("email", email)
            .maybeSingle();

          if (existingByNameEmail) {
            // Update existing record with hierarchy metadata
            await supabase
              .from("medico_stores")
              .update({
                access_code: accessCodeFromPayload || undefined,
                status: (data.status as string) || "active",
              })
              .eq("id", existingByNameEmail.id);

            console.log(`[receive-hierarchy-data] Store ${storeName} already exists by name+email, updated`);
            return json({ success: true, entity_type: "store", action: "updated_existing" });
          }
        }
      }

      // Use access_code from hierarchy payload if provided, otherwise generate one
      let accessCode = accessCodeFromPayload;
      if (!accessCode) {
        // Fallback: generate a new code (should rarely happen now)
        const { data: generatedCode, error: codeError } = await supabase.rpc(
          "medico_generate_store_access_code",
          { _store_name: storeName }
        );
        if (codeError) {
          console.error("[receive-hierarchy-data] access code generation error:", codeError);
          return json({ error: codeError.message }, 500);
        }
        accessCode = generatedCode;
      }

      const { error } = await supabase.from("medico_stores").insert({
        name: storeName,
        owner_name: (data.owner_name as string) || storeName,
        email: (data.email as string) || `hierarchy-${Date.now()}@placeholder.com`,
        contact_number: (data.contact_number as string) || null,
        access_code: accessCode,
        admin_password: accessCode,
        status: (data.status as string) || "active",
        address: (data.address as string) || null,
        created_via: "hierarchy",
      });

      if (error) {
        // If access_code conflict, the store may already exist
        if (error.message.includes("stores_access_code_key")) {
          console.log(`[receive-hierarchy-data] Store with access_code ${accessCode} already exists (conflict), skipping`);
          return json({ success: true, entity_type: "store", action: "skipped_conflict" });
        }
        console.error("[receive-hierarchy-data] store insert error:", error);
        return json({ error: error.message }, 500);
      }

      return json({ success: true, entity_type: "store" });
    }

    if (entityType === "ticket") {
      const { error } = await supabase.from("medico_support_tickets").insert({
        store_name: (data.store_name as string) || null,
        subject: (data.subject as string) || "Hierarchy Ticket",
        description: (data.description as string) || null,
        status: (data.status as string) || "open",
        priority: (data.priority as string) || "medium",
      });

      if (error) {
        console.error("[receive-hierarchy-data] ticket insert error:", error);
        return json({ error: error.message }, 500);
      }

      return json({ success: true, entity_type: "ticket" });
    }

    if (entityType === "lead") {
      const { error } = await supabase.from("medico_contact_queries").insert({
        name: (data.name as string) || "Unknown",
        email: (data.email as string) || `hierarchy-${Date.now()}@placeholder.com`,
        phone_number: (data.phone as string) || "0000000000",
        business_name: (data.business_name as string) || "Unknown Business",
        city: (data.city as string) || "Unknown",
        message: (data.message as string) || null,
        status: (data.status as string) || "new",
      });

      if (error) {
        console.error("[receive-hierarchy-data] lead insert error:", error);
        return json({ error: error.message }, 500);
      }

      return json({ success: true, entity_type: "lead" });
    }

    return json({ error: `Unknown entity_type: ${entityType}` }, 400);
  } catch (err) {
    console.error("[receive-hierarchy-data] error:", err);
    return json({ error: "Internal server error" }, 500);
  }
});

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
