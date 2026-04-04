import { supabase } from "@/integrations/supabase/client";

/**
 * Hierarchy Sync Utility
 * 
 * When a Bisionn internal employee (Director/Branch/Manager/Executive)
 * creates a store, ticket, or lead, this utility:
 * 1. Pushes the record to SuperAdmin's synced_ tables via product-sync edge function
 * 2. The edge function then forwards to the relevant HeadAdmin
 */

interface HierarchySyncConfig {
  productSlug: string;
  createdByLevel: string;
  createdById: string;
  branchId?: string | null;
}

interface ProductInfo {
  apiKey: string;
  dashboardUrl: string | null;
  headadminSupabaseUrl: string | null;
}

async function getProductInfo(productSlug: string): Promise<ProductInfo | null> {
  const { data } = await supabase
    .from("connected_products" as any)
    .select("api_key, dashboard_url, headadmin_supabase_url")
    .eq("product_slug", productSlug)
    .eq("is_active", true)
    .maybeSingle();

  if (!data) return null;
  const d = data as any;
  return {
    apiKey: d.api_key,
    dashboardUrl: d.dashboard_url,
    headadminSupabaseUrl: d.headadmin_supabase_url,
  };
}

function getSupabaseUrl(): string {
  return import.meta.env.VITE_SUPABASE_URL || "";
}

async function pushToProductSync(
  apiKey: string,
  endpoint: string,
  body: Record<string, unknown>
): Promise<boolean> {
  try {
    const supabaseUrl = getSupabaseUrl();
    const res = await fetch(
      `${supabaseUrl}/functions/v1/product-sync/${endpoint}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey,
        },
        body: JSON.stringify(body),
      }
    );
    if (!res.ok) {
      console.warn(`[HierarchySync] ${endpoint} returned ${res.status}`);
    }
    return res.ok;
  } catch (e) {
    console.warn(`[HierarchySync] Failed to push to ${endpoint}`, e);
    return false;
  }
}

/**
 * Push a store created by hierarchy to SuperAdmin synced_stores + forward to HeadAdmin.
 */
export async function hierarchySyncStore(
  config: HierarchySyncConfig,
  store: {
    id: string;
    name: string;
    owner_name: string;
    email: string;
    contact_number?: string | null;
    access_code: string;
    status: string;
    branch_id?: string | null;
  }
) {
  const product = await getProductInfo(config.productSlug);
  if (!product) {
    console.warn(`[HierarchySync] No active product found for slug: ${config.productSlug}`);
    return;
  }

  // Push to SuperAdmin's product-sync which handles forwarding to HeadAdmin
  await pushToProductSync(product.apiKey, "sync-stores", {
    stores: [
      {
        id: store.id,
        name: store.name,
        owner_name: store.owner_name,
        email: store.email,
        phone: store.contact_number || null,
        access_code: store.access_code,
        status: store.status,
        branch_id: config.branchId || store.branch_id || null,
        created_from_hierarchy: true,
        created_by_level: config.createdByLevel,
        created_by_id: config.createdById,
      },
    ],
  });
  // NOTE: Do NOT push directly to HeadAdmin here.
  // product-sync edge function handles forwarding to HeadAdmin to avoid duplicates.
}

/**
 * Push a ticket created by hierarchy to SuperAdmin synced_tickets + forward to HeadAdmin.
 */
export async function hierarchySyncTicket(
  config: HierarchySyncConfig,
  ticket: {
    id: string;
    store_name?: string;
    subject: string;
    description?: string;
    status?: string;
    priority?: string;
  }
) {
  const product = await getProductInfo(config.productSlug);
  if (!product) return;

  await pushToProductSync(product.apiKey, "sync-tickets", {
    tickets: [
      {
        id: ticket.id,
        store_name: ticket.store_name || null,
        subject: ticket.subject,
        description: ticket.description || null,
        status: ticket.status || "open",
        priority: ticket.priority || "medium",
        created_from_hierarchy: true,
        created_by_level: config.createdByLevel,
        created_by_id: config.createdById,
      },
    ],
  });
}

/**
 * Push a lead created by hierarchy to SuperAdmin synced_leads + forward to HeadAdmin.
 */
export async function hierarchySyncLead(
  config: HierarchySyncConfig,
  lead: {
    id: string;
    name: string;
    email: string;
    phone?: string;
    business_name?: string;
    city?: string;
    message?: string;
    status?: string;
    lead_stage?: string;
  }
) {
  const product = await getProductInfo(config.productSlug);
  if (!product) return;

  await pushToProductSync(product.apiKey, "sync-leads", {
    leads: [
      {
        id: lead.id,
        name: lead.name,
        email: lead.email,
        phone: lead.phone || null,
        business_name: lead.business_name || null,
        city: lead.city || null,
        message: lead.message || null,
        status: lead.status || "new",
        lead_stage: lead.lead_stage || "fresh",
        created_from_hierarchy: true,
        created_by_level: config.createdByLevel,
        created_by_id: config.createdById,
      },
    ],
  });
}
