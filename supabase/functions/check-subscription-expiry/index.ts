// Subscription expiry checker
// Runs daily via pg_cron. Finds active subscriptions expiring in 7, 3, 1 day(s)
// or already expired (within last 1 day), and sends a branded alert email
// with a direct resubscribe link. Idempotent per (subscription_id, bucket).

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const SUPABASE_URL =
  Deno.env.get("NEW_HOST_SUPABASE_URL") ||
  Deno.env.get("HOST_SUPABASE_URL") ||
  Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY =
  Deno.env.get("NEW_HOST_SERVICE_ROLE_KEY") ||
  Deno.env.get("HOST_SERVICE_ROLE_KEY") ||
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const APP_URL = "https://menufy.bisionn.in";

const REMINDER_DAYS = [7, 3, 1, 0, -1]; // -1 means "expired yesterday"

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);

const fmtDate = (d: Date) =>
  d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

const planTier = (planType: string) =>
  planType?.startsWith("pro_") ? "Pro" : "Starter";

const planMonths = (planType: string) => {
  const m = planType?.match(/(\d+)/);
  return m ? parseInt(m[1], 10) : 0;
};

const planLabelFor = (planType: string) => {
  const months = planMonths(planType);
  const tier = planTier(planType);
  return months > 0 ? `${tier} — ${months} Months` : tier;
};

interface SubRow {
  id: string;
  store_id: string;
  plan_type: string;
  end_date: string | null;
  payment_status: string;
  store?: {
    id: string;
    name: string;
    owner_name: string;
    owner_email: string | null;
    email: string;
  } | null;
}

async function alreadySent(subscriptionId: string, bucket: number) {
  const idemKey = `sub-expiry-${subscriptionId}-${bucket}`;
  const { data } = await supabase
    .from("email_send_log")
    .select("id")
    .eq("template_name", "subscription-expiry")
    .contains("metadata", { idempotency_key: idemKey })
    .limit(1)
    .maybeSingle();
  return !!data;
}

async function processSubscription(sub: SubRow, daysLeft: number) {
  if (!sub.end_date) return { skipped: "no end_date" };

  const recipient =
    sub.store?.owner_email?.trim() || sub.store?.email?.trim() || "";
  if (!recipient) return { skipped: "no recipient" };

  const bucket = daysLeft;
  if (await alreadySent(sub.id, bucket)) {
    return { skipped: `already sent bucket ${bucket}` };
  }

  const isExpired = daysLeft < 0;
  const endDate = new Date(sub.end_date);

  const payload = {
    templateName: "subscription-expiry",
    recipientEmail: recipient.toLowerCase(),
    idempotencyKey: `sub-expiry-${sub.id}-${bucket}`,
    templateData: {
      ownerName: sub.store?.owner_name,
      storeName: sub.store?.name || "Your Store",
      planLabel: planLabelFor(sub.plan_type),
      tierLabel: planTier(sub.plan_type),
      endDate: fmtDate(endDate),
      daysLeft: Math.max(0, daysLeft),
      isExpired,
      resubscribeUrl: `${APP_URL}/subscription?store_id=${sub.store_id}`,
      loginUrl: `${APP_URL}/admin-login`,
    },
  };

  const { error } = await supabase.functions.invoke(
    "send-transactional-email",
    { body: payload },
  );

  if (error) {
    console.error("send error", sub.id, error);
    return { error: String(error) };
  }
  return { sent: true, bucket };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const results: any[] = [];
  const now = new Date();
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  );

  try {
    for (const days of REMINDER_DAYS) {
      // window: end_date falls on the day = today + days
      const dayStart = new Date(startOfToday);
      dayStart.setDate(dayStart.getDate() + days);
      const dayEnd = new Date(dayStart);
      dayEnd.setDate(dayEnd.getDate() + 1);

      const { data: subs, error } = await supabase
        .from("menufy_store_subscriptions")
        .select(
          "id, store_id, plan_type, end_date, payment_status, store:menufy_stores(id, name, owner_name, owner_email, email)",
        )
        .eq("payment_status", "completed")
        .gte("end_date", dayStart.toISOString())
        .lt("end_date", dayEnd.toISOString());

      if (error) {
        console.error("query error", days, error);
        results.push({ days, error: error.message });
        continue;
      }

      for (const sub of (subs || []) as SubRow[]) {
        const r = await processSubscription(sub, days);
        results.push({ subscriptionId: sub.id, days, ...r });
      }
    }

    return new Response(
      JSON.stringify({ ok: true, processed: results.length, results }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  } catch (e) {
    console.error("fatal", e);
    return new Response(
      JSON.stringify({ ok: false, error: String(e) }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }
});
