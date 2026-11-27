import { supabase } from "@/lib/supabase";

/**
 * Auto-sync utility: pushes local data changes to SuperAdmin's product-sync edge function.
 * Reads saved config (URL + API key) from localStorage.
 */

const sanitizeApiKey = (value: string) =>
  value.replace(/[\r\n\t ]+/g, "").replace(/^['\"]|['\"]$/g, "").trim();

const normalizeUrl = (value: string) => value.trim().replace(/\/+$/, "");

export const SYNC_CONFIG_UPDATED_EVENT = "superadmin-sync-config-updated";

interface SyncConfig {
  apiKey: string;
  superadminUrl: string;
}

const warnSync = (message: string, error?: unknown) => {
  if (error) {
    console.warn(`[SuperAdmin Sync] ${message}`, error);
    return;
  }

  console.warn(`[SuperAdmin Sync] ${message}`);
};

const STORE_SYNC_FIELDS = [
  // Identity
  "id", "name", "slug", "status", "access_code", "created_via", "created_at", "updated_at",
  // Primary owner
  "owner_name", "owner_email", "owner_contact_number", "owner_whatsapp_number",
  // Secondary owner
  "second_owner_name", "second_owner_email", "second_owner_contact_number", "second_owner_whatsapp_number",
  // Store contact
  "email", "contact_number", "whatsapp_number", "business_whatsapp_number",
  // Branding & profile
  "tagline", "logo_url", "google_location_url", "google_review_url",
  // Location
  "address", "latitude", "longitude", "geo_fence_radius",
  // Billing
  "gst_percentage", "takeaway_packing_charge", "upi_id", "upi_name",
  // Currency / country
  "currency", "currency_code", "currency_symbol", "country_code", "country_name",
  // Catalog / access config
  "catalog_theme", "catalog_access_type", "catalog_access_radius", "catalog_open_time", "catalog_close_time",
  // Verification flags
  "email_verified", "email_verified_at",
].join(", ");

export function getSyncConfig(storeId: string): SyncConfig | null {
  // This fresh installation must never reuse another product's integration.
  return null;
  /* Legacy integration configuration is retained, but never activated here.
  try {
    const raw = localStorage.getItem(`parent_integration_${storeId}`);
    if (!raw) return null;
    const config = JSON.parse(raw);
    const apiKey = sanitizeApiKey(config.apiKey || "");
    const superadminUrl = normalizeUrl(config.superadminUrl || "");
    if (!apiKey || !superadminUrl) return null;
    return { apiKey, superadminUrl };
  } catch {
    return null;
  }
  */
}

export function notifySyncConfigUpdated(storeId: string) {
  if (typeof window === "undefined") return;

  window.dispatchEvent(
    new CustomEvent(SYNC_CONFIG_UPDATED_EVENT, {
      detail: { storeId },
    })
  );
}

async function pushToEndpoint(
  config: SyncConfig,
  endpoint: string,
  body: Record<string, unknown>
): Promise<boolean> {
  try {
    const res = await fetch(
      `${config.superadminUrl}/functions/v1/product-sync/${endpoint}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": config.apiKey,
        },
        body: JSON.stringify(body),
      }
    );

    if (!res.ok) {
      warnSync(`${endpoint} returned ${res.status}`);
    }

    return res.ok;
  } catch {
    warnSync(`Failed to push to ${endpoint}`);
    return false;
  }
}

// ── Individual record push helpers ──

export async function pushStore(storeId: string, store: Record<string, unknown>) {
  const config = getSyncConfig(storeId);
  if (!config) return;
  await pushToEndpoint(config, "stores", { store });
}

export async function pushStoreDirectoryEntry(configStoreId: string, entry: Record<string, unknown>) {
  const config = getSyncConfig(configStoreId);
  if (!config) return;
  await pushToEndpoint(config, "sync-store-directory", { entry });
}

export async function pushStoreDeletion(configStoreId: string, externalStoreId: string) {
  const config = getSyncConfig(configStoreId);
  if (!config) return;
  await pushToEndpoint(config, "stores", {
    action: "delete",
    store: { external_id: externalStoreId },
  });
}

export async function pushStores(configStoreId: string, stores: Record<string, unknown>[]) {
  const config = getSyncConfig(configStoreId);
  if (!config) return;
  await pushToEndpoint(config, "sync-stores", { stores });
}

export async function pushSubscription(configStoreId: string, subscription: Record<string, unknown>) {
  const config = getSyncConfig(configStoreId);
  if (!config) return;
  await pushToEndpoint(config, "subscriptions", { subscription });
}

export async function pushSubscriptions(configStoreId: string, subscriptions: Record<string, unknown>[]) {
  const config = getSyncConfig(configStoreId);
  if (!config) return;
  await pushToEndpoint(config, "sync-subscriptions", { subscriptions });
}

export async function pushSubscriptionDeletion(configStoreId: string, externalSubscriptionId: string) {
  const config = getSyncConfig(configStoreId);
  if (!config) return;
  await pushToEndpoint(config, "subscriptions", {
    action: "delete",
    subscription: { external_id: externalSubscriptionId },
  });
}

export async function pushTicket(configStoreId: string, ticket: Record<string, unknown>) {
  const config = getSyncConfig(configStoreId);
  if (!config) return;
  await pushToEndpoint(config, "tickets", { ticket });
}

export async function pushTickets(configStoreId: string, tickets: Record<string, unknown>[]) {
  const config = getSyncConfig(configStoreId);
  if (!config) return;
  await pushToEndpoint(config, "sync-tickets", { tickets });
}

export async function pushLead(configStoreId: string, lead: Record<string, unknown>) {
  const config = getSyncConfig(configStoreId);
  if (!config) return;
  await pushToEndpoint(config, "leads", { lead });
}

export async function pushLeads(configStoreId: string, leads: Record<string, unknown>[]) {
  const config = getSyncConfig(configStoreId);
  if (!config) return;
  await pushToEndpoint(config, "sync-leads", { leads });
}

export async function pushTransaction(configStoreId: string, transaction: Record<string, unknown>) {
  const config = getSyncConfig(configStoreId);
  if (!config) return;
  await pushToEndpoint(config, "transactions", { transaction });
}

export async function pushTransactions(configStoreId: string, transactions: Record<string, unknown>[]) {
  const config = getSyncConfig(configStoreId);
  if (!config) return;
  await pushToEndpoint(config, "sync-transactions", { transactions });
}

export async function pushTransactionDeletion(configStoreId: string, externalTransactionId: string) {
  const config = getSyncConfig(configStoreId);
  if (!config) return;
  await pushToEndpoint(config, "transactions", {
    action: "delete",
    transaction: { external_id: externalTransactionId },
  });
}

export async function pushStoreDirectory(configStoreId: string, directory: Record<string, unknown>[]) {
  const config = getSyncConfig(configStoreId);
  if (!config) return;
  await pushToEndpoint(config, "sync-store-directory", { directory });
}

export async function syncStoreById(configStoreId: string, storeId: string) {
  try {
    const { data, error } = await supabase
      .from("medico_stores")
      .select(STORE_SYNC_FIELDS)
      .eq("id", storeId)
      .maybeSingle();

    if (error || !data) {
      if (error) warnSync(`Failed to read store ${storeId} before sync`, error);
      return;
    }

    const storeRow = data as unknown as Record<string, unknown>;
    await Promise.all([
      pushStore(configStoreId, storeRow),
      pushStoreDirectoryEntry(configStoreId, storeRow),
    ]);
  } catch (error) {
    warnSync(`Unexpected store sync error for ${storeId}`, error);
  }
}

export async function syncSubscriptionAndTransactionById(configStoreId: string, subscriptionId: string) {
  try {
    const { data, error } = await supabase
      .from("medico_store_subscriptions")
      .select("*")
      .eq("id", subscriptionId)
      .maybeSingle();

    if (error || !data) {
      if (error) warnSync(`Failed to read subscription ${subscriptionId} before sync`, error);
      return;
    }

    // Fetch store name for the transaction
    let storeName = "Unknown Store";
    const { data: storeData } = await supabase
      .from("medico_stores")
      .select("name, email, access_code")
      .eq("id", data.store_id)
      .maybeSingle();
    if (storeData?.name) storeName = storeData.name;

    if (data.payment_status === "cancelled") {
      await Promise.all([
        pushSubscription(configStoreId, {
          ...(data as Record<string, unknown>),
          store_name: storeName,
          store_email: storeData?.email || null,
          store_code: storeData?.access_code || null,
        }),
        pushTransactionDeletion(configStoreId, data.id),
      ]);
      return;
    }

    await Promise.all([
      pushSubscription(configStoreId, { ...(data as Record<string, unknown>), store_name: storeName }),
      pushTransaction(configStoreId, {
        id: data.id,
        store_id: data.store_id,
        store_name: storeName,
        amount: data.amount,
        payment_status: data.payment_status,
        transaction_type: data.plan_type,
        payment_method: ["approved", "completed", "paid"].includes(data.payment_status) ? "subscription" : null,
        transaction_date: data.created_at,
      }),
    ]);
  } catch (error) {
    warnSync(`Unexpected subscription sync error for ${subscriptionId}`, error);
  }
}

export async function syncTicketById(configStoreId: string, ticketId: string) {
  try {
    const { data, error } = await supabase
      .from("medico_support_tickets" as any)
      .select("*")
      .eq("id", ticketId)
      .maybeSingle();

    if (error || !data) {
      if (error) warnSync(`Failed to read ticket ${ticketId} before sync`, error);
      return;
    }

    await pushTicket(configStoreId, data as unknown as Record<string, unknown>);
  } catch (error) {
    warnSync(`Unexpected ticket sync error for ${ticketId}`, error);
  }
}

export async function syncLeadById(configStoreId: string, leadId: string) {
  try {
    const { data, error } = await supabase
      .from("medico_contact_queries")
      .select("*")
      .eq("id", leadId)
      .maybeSingle();

    if (error || !data) {
      if (error) warnSync(`Failed to read lead ${leadId} before sync`, error);
      return;
    }

    await pushLead(configStoreId, data as unknown as Record<string, unknown>);
  } catch (error) {
    warnSync(`Unexpected lead sync error for ${leadId}`, error);
  }
}
