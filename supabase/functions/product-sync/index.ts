import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-api-key",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(supabaseUrl, serviceRoleKey);

  try {
    const url = new URL(req.url);
    const pathParts = url.pathname.split("/").filter(Boolean);
    const action = pathParts[pathParts.length - 1] || "";

    // Validate API key
    const rawApiKey = req.headers.get("x-api-key") || "";
    const apiKey = rawApiKey
      .replace(/[\r\n\t ]+/g, "")
      .replace(/^['\"]|['\"]$/g, "")
      .trim();

    if (!apiKey) {
      return json({ error: "Missing x-api-key header" }, 401);
    }

    // Look up connected product by API key
    const { data: product, error: productError } = await supabase
      .from("connected_products")
      .select("*")
      .eq("api_key", apiKey)
      .eq("is_active", true)
      .maybeSingle();

    if (productError || !product) {
      return json({
        error: "Invalid or inactive API key",
        hint: "Use the API key generated in SuperAdmin Integrations and ensure the product is active.",
      }, 403);
    }

    const productId = product.id;
    const productSlug = product.product_slug;

    // ── Heartbeat ──
    if (req.method === "POST" && action === "heartbeat") {
      await supabase
        .from("connected_products")
        .update({ last_sync_at: new Date().toISOString() })
        .eq("id", productId);

      await logSync(supabase, productId, "heartbeat", "inbound", 0, "success");

      return json({
        status: "connected",
        product_name: product.product_name,
        product_slug: productSlug,
        timestamp: new Date().toISOString(),
      });
    }

    // ── Sync Stores (bulk) ──
    if (req.method === "POST" && (action === "sync-stores" || action === "stores")) {
      const body = await req.json();
      const requestedAction = body.action === "delete" ? "delete" : "upsert";

      if (requestedAction === "delete") {
        const externalStoreId =
          body.external_store_id ||
          body.external_id ||
          body.store?.external_id ||
          body.store?.id ||
          body.store_id;

        if (!externalStoreId) {
          return json({ error: "Missing external store id for delete" }, 400);
        }

        const { error: deleteError } = await supabase
          .from("synced_stores")
          .delete()
          .eq("product_id", productId)
          .eq("external_store_id", externalStoreId);

        if (deleteError) {
          throw deleteError;
        }

        await supabase
          .from("connected_products")
          .update({ last_sync_at: new Date().toISOString() })
          .eq("id", productId);

        await logSync(supabase, productId, "stores_delete", "inbound", 1, "success");
        return json({ success: true, status: "ok", deleted: 1 });
      }

      // Support both bulk { stores: [...] } and single { store: {...} }
      let stores = body.stores || [];
      if (body.store && !body.stores) {
        stores = [body.store];
      }

      // Upsert into synced_stores
      for (const store of stores) {
        await supabase.from("synced_stores").upsert({
          product_id: productId,
          product_slug: productSlug,
          external_store_id: store.id || store.external_id || store.store_id,
          name: store.name || "Unknown",
          owner_name: store.owner_name || store.owner || null,
          email: store.email || null,
          status: store.status || "active",
          plan_type: store.plan_type || store.plan || null,
          address: store.address || null,
          city: store.city || null,
          contact_number: store.contact_number || store.phone || null,
          store_code: store.store_code || store.access_code || null,
          created_from_hierarchy: store.created_from_hierarchy || false,
          created_by_level: store.created_by_level || null,
          created_by_id: store.created_by_id || null,
          synced_at: new Date().toISOString(),
        }, { onConflict: "product_id,external_store_id" });

        // If created from hierarchy, forward to HeadAdmin with access_code + external_id
        if (store.created_from_hierarchy && product.headadmin_supabase_url) {
          await forwardToHeadAdmin(product.headadmin_supabase_url, product.api_key, "store", {
            external_id: store.id || store.external_id,
            name: store.name,
            owner_name: store.owner_name || store.owner,
            email: store.email,
            contact_number: store.contact_number || store.phone,
            access_code: store.access_code || store.store_code,
            status: store.status || "active",
            product_slug: productSlug,
            created_from: "hierarchy",
            created_by_level: store.created_by_level,
            created_by_id: store.created_by_id,
          });
        }
      }

      await supabase
        .from("connected_products")
        .update({ total_stores_synced: stores.length, last_sync_at: new Date().toISOString() })
        .eq("id", productId);

      await logSync(supabase, productId, "stores", "inbound", stores.length, "success");
      return json({ success: true, status: "ok", synced: stores.length });
    }

    // ── Sync Store Directory ──
    if (req.method === "POST" && action === "sync-store-directory") {
      const body = await req.json();
      const directory = body.directory || (body.entry ? [body.entry] : []);

      for (const entry of directory) {
        await supabase.from("synced_stores").upsert({
          product_id: productId,
          product_slug: productSlug,
          external_store_id: entry.id || entry.external_id || entry.store_id,
          name: entry.name || "Unknown",
          owner_name: entry.owner_name || entry.owner || null,
          email: entry.email || null,
          status: entry.status || "active",
          plan_type: entry.plan_type || entry.plan || null,
          address: entry.address || null,
          city: entry.city || null,
          contact_number: entry.contact_number || entry.phone || null,
          synced_at: new Date().toISOString(),
        }, { onConflict: "product_id,external_store_id" });
      }

      await supabase
        .from("connected_products")
        .update({ total_store_directory_synced: directory.length, last_sync_at: new Date().toISOString() })
        .eq("id", productId);

      await logSync(supabase, productId, "store_directory", "inbound", directory.length, "success");
      return json({ status: "ok", synced: directory.length });
    }

    // ── Sync Tickets ──
    if (req.method === "POST" && (action === "sync-tickets" || action === "tickets")) {
      const body = await req.json();
      const tickets = body.tickets || (body.ticket ? [body.ticket] : []);

      for (const ticket of tickets) {
        await supabase.from("synced_tickets").upsert({
          product_id: productId,
          product_slug: productSlug,
          external_ticket_id: ticket.id || ticket.external_id || ticket.ticket_id,
          external_store_id: ticket.store_id || null,
          store_name: ticket.store_name || null,
          subject: ticket.subject || ticket.title || "No subject",
          description: ticket.description || ticket.message || null,
          status: ticket.status || "open",
          priority: ticket.priority || "medium",
          created_from_hierarchy: ticket.created_from_hierarchy || false,
          created_by_level: ticket.created_by_level || null,
          created_by_id: ticket.created_by_id || null,
          synced_at: new Date().toISOString(),
        }, { onConflict: "product_id,external_ticket_id" });

        // Forward hierarchy-created tickets to HeadAdmin
        if (ticket.created_from_hierarchy && product.headadmin_supabase_url) {
          await forwardToHeadAdmin(product.headadmin_supabase_url, product.api_key, "ticket", {
            subject: ticket.subject || ticket.title,
            description: ticket.description,
            status: ticket.status || "open",
            priority: ticket.priority || "medium",
            created_from: "hierarchy",
            created_by_level: ticket.created_by_level,
          });
        }
      }

      await supabase
        .from("connected_products")
        .update({ total_tickets_synced: tickets.length, last_sync_at: new Date().toISOString() })
        .eq("id", productId);

      await logSync(supabase, productId, "tickets", "inbound", tickets.length, "success");
      return json({ status: "ok", synced: tickets.length });
    }

    // ── Sync Subscriptions ──
    if (req.method === "POST" && (action === "sync-subscriptions" || action === "subscriptions")) {
      const body = await req.json();
      const subscriptions = body.subscriptions || (body.subscription ? [body.subscription] : []);

      if (body.action === "delete") {
        const externalSubscriptionId =
          body.external_subscription_id ||
          body.external_id ||
          body.subscription?.external_id ||
          body.subscription?.id ||
          body.subscription_id;

        if (!externalSubscriptionId) {
          return json({ error: "Missing external subscription id for delete" }, 400);
        }

        const { error: deleteError } = await supabase
          .from("synced_subscriptions")
          .delete()
          .eq("product_id", productId)
          .eq("external_subscription_id", externalSubscriptionId);

        if (deleteError) throw deleteError;

        await supabase
          .from("connected_products")
          .update({ last_sync_at: new Date().toISOString() })
          .eq("id", productId);

        await logSync(supabase, productId, "subscriptions_delete", "inbound", 1, "success");
        return json({ success: true, status: "ok", deleted: 1 });
      }

      const incomingSubscriptionIds = subscriptions
        .map((sub: any) => sub.id || sub.external_id || sub.subscription_id)
        .filter(Boolean);

      if (action === "sync-subscriptions") {
        const { data: existingSubscriptions, error: existingSubscriptionsError } = await supabase
          .from("synced_subscriptions")
          .select("external_subscription_id")
          .eq("product_id", productId);

        if (existingSubscriptionsError) throw existingSubscriptionsError;

        const staleSubscriptionIds = (existingSubscriptions || [])
          .map((row: any) => row.external_subscription_id)
          .filter((id: string | null) => !!id && !incomingSubscriptionIds.includes(id));

        if (staleSubscriptionIds.length > 0) {
          const { error: deleteSubscriptionsError } = await supabase
            .from("synced_subscriptions")
            .delete()
            .eq("product_id", productId)
            .in("external_subscription_id", staleSubscriptionIds);

          if (deleteSubscriptionsError) throw deleteSubscriptionsError;
        }

        const { data: existingTransactions, error: existingTransactionsError } = await supabase
          .from("synced_transactions")
          .select("external_transaction_id")
          .eq("product_id", productId);

        if (existingTransactionsError) throw existingTransactionsError;

        const staleTransactionIds = (existingTransactions || [])
          .map((row: any) => row.external_transaction_id)
          .filter((id: string | null) => !!id && !incomingSubscriptionIds.includes(id));

        if (staleTransactionIds.length > 0) {
          const { error: deleteTransactionsError } = await supabase
            .from("synced_transactions")
            .delete()
            .eq("product_id", productId)
            .in("external_transaction_id", staleTransactionIds);

          if (deleteTransactionsError) throw deleteTransactionsError;
        }
      }

      for (const sub of subscriptions) {
        let storeName = sub.store_name || null;
        if (!storeName && sub.store_id) {
          const { data: storeRow } = await supabase
            .from("synced_stores")
            .select("name")
            .eq("product_id", productId)
            .eq("external_store_id", sub.store_id)
            .maybeSingle();
          if (storeRow?.name) storeName = storeRow.name;
        }

        await supabase.from("synced_subscriptions").upsert({
          product_id: productId,
          product_slug: productSlug,
          external_subscription_id: sub.id || sub.external_id || sub.subscription_id,
          external_store_id: sub.store_id || null,
          store_name: storeName,
          plan_type: sub.plan_type || sub.plan || null,
          amount: sub.amount || 0,
          payment_status: sub.payment_status || sub.status || "pending",
          start_date: sub.start_date || null,
          end_date: sub.end_date || null,
          synced_at: new Date().toISOString(),
        }, { onConflict: "product_id,external_subscription_id" });
      }

      await supabase
        .from("connected_products")
        .update({ total_subscriptions_synced: subscriptions.length, last_sync_at: new Date().toISOString() })
        .eq("id", productId);

      await logSync(supabase, productId, "subscriptions", "inbound", subscriptions.length, "success");
      return json({ status: "ok", synced: subscriptions.length });
    }

    // ── Sync Analytics ──
    if (req.method === "POST" && action === "sync-analytics") {
      const body = await req.json();
      const records = body.analytics || [];

      for (const record of records) {
        await supabase.from("synced_analytics").upsert({
          product_id: productId,
          product_slug: productSlug,
          external_store_id: record.store_id || null,
          store_name: record.store_name || null,
          metric_type: record.metric_type || record.type || "revenue",
          metric_value: record.metric_value || record.value || record.total_revenue || 0,
          metric_date: record.metric_date || record.date || new Date().toISOString().split("T")[0],
          synced_at: new Date().toISOString(),
        }, { onConflict: "product_id,external_store_id,metric_type,metric_date" });
      }

      await supabase
        .from("connected_products")
        .update({ total_analytics_synced: records.length, last_sync_at: new Date().toISOString() })
        .eq("id", productId);

      await logSync(supabase, productId, "analytics", "inbound", records.length, "success");
      return json({ status: "ok", synced: records.length });
    }

    // ── Sync Transactions ──
    if (req.method === "POST" && (action === "sync-transactions" || action === "transactions")) {
      const body = await req.json();
      const transactions = body.transactions || (body.transaction ? [body.transaction] : []);

      if (body.action === "delete") {
        const externalTransactionId =
          body.external_transaction_id ||
          body.external_id ||
          body.transaction?.external_id ||
          body.transaction?.id ||
          body.transaction_id;

        if (!externalTransactionId) {
          return json({ error: "Missing external transaction id for delete" }, 400);
        }

        const { error: deleteError } = await supabase
          .from("synced_transactions")
          .delete()
          .eq("product_id", productId)
          .eq("external_transaction_id", externalTransactionId);

        if (deleteError) throw deleteError;

        await supabase
          .from("connected_products")
          .update({ last_sync_at: new Date().toISOString() })
          .eq("id", productId);

        await logSync(supabase, productId, "transactions_delete", "inbound", 1, "success");
        return json({ success: true, status: "ok", deleted: 1 });
      }

      const incomingTransactionIds = transactions
        .map((tx: any) => tx.id || tx.external_id || tx.transaction_id)
        .filter(Boolean);

      if (action === "sync-transactions") {
        const { data: existingTransactions, error: existingTransactionsError } = await supabase
          .from("synced_transactions")
          .select("external_transaction_id")
          .eq("product_id", productId);

        if (existingTransactionsError) throw existingTransactionsError;

        const staleTransactionIds = (existingTransactions || [])
          .map((row: any) => row.external_transaction_id)
          .filter((id: string | null) => !!id && !incomingTransactionIds.includes(id));

        if (staleTransactionIds.length > 0) {
          const { error: deleteTransactionsError } = await supabase
            .from("synced_transactions")
            .delete()
            .eq("product_id", productId)
            .in("external_transaction_id", staleTransactionIds);

          if (deleteTransactionsError) throw deleteTransactionsError;
        }
      }

      for (const tx of transactions) {
        // If store_name is missing, look it up from synced_stores
        let storeName = tx.store_name || null;
        if (!storeName && tx.store_id) {
          const { data: storeRow } = await supabase
            .from("synced_stores")
            .select("name")
            .eq("product_id", productId)
            .eq("external_store_id", tx.store_id)
            .maybeSingle();
          if (storeRow?.name) storeName = storeRow.name;
        }

        await supabase.from("synced_transactions").upsert({
          product_id: productId,
          product_slug: productSlug,
          external_transaction_id: tx.id || tx.external_id || tx.transaction_id,
          external_store_id: tx.store_id || null,
          store_name: storeName,
          amount: tx.amount || 0,
          transaction_type: tx.transaction_type || tx.type || null,
          payment_method: tx.payment_method || null,
          payment_status: tx.payment_status || tx.status || "pending",
          transaction_date: tx.transaction_date || tx.date || null,
          synced_at: new Date().toISOString(),
        }, { onConflict: "product_id,external_transaction_id" });
      }

      await supabase
        .from("connected_products")
        .update({ total_transactions_synced: transactions.length, last_sync_at: new Date().toISOString() })
        .eq("id", productId);

      await logSync(supabase, productId, "transactions", "inbound", transactions.length, "success");
      return json({ status: "ok", synced: transactions.length });
    }

    // ── Sync Leads ──
    if (req.method === "POST" && (action === "sync-leads" || action === "leads")) {
      const body = await req.json();
      const leads = body.leads || (body.lead ? [body.lead] : []);

      for (const lead of leads) {
        await supabase.from("synced_leads").upsert({
          product_id: productId,
          product_slug: productSlug,
          external_lead_id: lead.id || lead.external_id || lead.lead_id,
          name: lead.name || null,
          email: lead.email || null,
          phone: lead.phone || lead.phone_number || null,
          business_name: lead.business_name || null,
          city: lead.city || null,
          status: lead.status || "new",
          lead_stage: lead.lead_stage || "fresh",
          lifecycle_state: lead.lifecycle_state || "active",
          interest_percentage: lead.interest_percentage ?? 15,
          message: lead.message || null,
          created_from_hierarchy: lead.created_from_hierarchy || false,
          created_by_level: lead.created_by_level || null,
          created_by_id: lead.created_by_id || null,
          updated_at: lead.updated_at || new Date().toISOString(),
          synced_at: new Date().toISOString(),
        }, { onConflict: "product_id,external_lead_id" });

        // Forward hierarchy-created leads to HeadAdmin
        if (lead.created_from_hierarchy && product.headadmin_supabase_url) {
          await forwardToHeadAdmin(product.headadmin_supabase_url, product.api_key, "lead", {
            name: lead.name,
            email: lead.email,
            phone: lead.phone || lead.phone_number,
            business_name: lead.business_name,
            city: lead.city,
            message: lead.message,
            status: lead.status || "new",
            created_from: "hierarchy",
            created_by_level: lead.created_by_level,
          });
        }
      }

      await supabase
        .from("connected_products")
        .update({ total_leads_synced: leads.length, last_sync_at: new Date().toISOString() })
        .eq("id", productId);

      await logSync(supabase, productId, "leads", "inbound", leads.length, "success");
      return json({ status: "ok", synced: leads.length });
    }

    // ── Sync Plan Settings ──
    if (req.method === "POST" && action === "sync-plans") {
      const body = await req.json();
      const plans = body.plans || [];

      await supabase
        .from("connected_products")
        .update({ total_plans_synced: plans.length, last_sync_at: new Date().toISOString() })
        .eq("id", productId);

      await logSync(supabase, productId, "plans", "inbound", plans.length, "success");
      return json({ status: "ok", synced: plans.length });
    }

    // ── Sync Promo Codes ──
    if (req.method === "POST" && action === "sync-promo-codes") {
      const body = await req.json();
      const codes = body.promo_codes || [];

      await supabase
        .from("connected_products")
        .update({ total_promo_codes_synced: codes.length, last_sync_at: new Date().toISOString() })
        .eq("id", productId);

      await logSync(supabase, productId, "promo_codes", "inbound", codes.length, "success");
      return json({ status: "ok", synced: codes.length });
    }

    // ── Get Config ──
    if (req.method === "GET" && action === "config") {
      return json({
        product_name: product.product_name,
        product_slug: productSlug,
        is_active: product.is_active,
        webhook_url: product.webhook_url,
      });
    }

    return json({ error: "Unknown action: " + action }, 404);
  } catch (err) {
    console.error("product-sync error:", err);
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

async function logSync(
  supabase: ReturnType<typeof createClient>,
  productId: string,
  syncType: string,
  direction: string,
  recordsCount: number,
  status: string,
  errorMessage?: string
) {
  await supabase.from("product_sync_logs").insert({
    product_id: productId,
    sync_type: syncType,
    direction,
    records_count: recordsCount,
    status,
    error_message: errorMessage || null,
  });
}

/**
 * Forward hierarchy-created records to HeadAdmin's edge function.
 * Uses the headadmin_supabase_url stored in connected_products.
 * Fire-and-forget — errors are logged but don't block the sync response.
 */
async function forwardToHeadAdmin(
  headadminUrl: string,
  apiKey: string,
  entityType: "store" | "ticket" | "lead",
  payload: Record<string, unknown>
) {
  try {
    const baseUrl = headadminUrl.replace(/\/+$/, "");
    const endpoint = `${baseUrl}/functions/v1/receive-hierarchy-data`;
    
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
      },
      body: JSON.stringify({ entity_type: entityType, data: payload }),
    });

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      console.warn(`[ForwardToHeadAdmin] ${entityType} push returned ${res.status}: ${text}`);
    } else {
      console.log(`[ForwardToHeadAdmin] ${entityType} pushed successfully`);
    }
  } catch (e) {
    console.warn(`[ForwardToHeadAdmin] Failed to push ${entityType} to HeadAdmin`, e);
  }
}
