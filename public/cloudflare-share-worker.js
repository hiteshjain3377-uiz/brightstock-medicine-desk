// Cloudflare Worker: route your custom domain (e.g. medico.bisionn.in/*) to this Worker
const BOTS = /WhatsApp|facebookexternalhit|Facebot|Meta-ExternalAgent|Meta-ExternalFetcher|Twitterbot|TelegramBot|Slackbot|LinkedInBot|Discordbot|Pinterest|Embedly/i;

const DEFAULT_SUPABASE_URL = "https://tgvnfnsrmbupoginoyqm.supabase.co";
const DEFAULT_SUPABASE_KEY = "sb_publishable_eQpdslLjaHc59tsFEUThmA_8hTZtYeF";

const b64 = (s = "") => {
  const clean = decodeURIComponent(String(s).trim()).replace(/-/g, "+").replace(/_/g, "/");
  const padded = clean + "=".repeat((4 - (clean.length % 4)) % 4);
  try {
    return decodeURIComponent(escape(atob(padded)));
  } catch {
    return "";
  }
};

async function q(env, path) {
  const baseUrl = (env && env.SUPABASE_URL) || DEFAULT_SUPABASE_URL;
  const apiKey = (env && env.SUPABASE_ANON_KEY) || DEFAULT_SUPABASE_KEY;
  const headers = { apikey: apiKey };
  // New sb_publishable_ keys are opaque API keys, not bearer JWTs
  if (!String(apiKey).startsWith("sb_publishable_") && !String(apiKey).startsWith("sb_secret_")) {
    headers.Authorization = `Bearer ${apiKey}`;
  }
  const r = await fetch(`${baseUrl}/rest/v1/${path}`, { headers });
  if (!r.ok) return null;
  const j = await r.json().catch(() => []);
  return Array.isArray(j) ? j[0] || null : null;
}

const esc = (s = "") =>
  String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

export default {
  async fetch(request, env) {
    const ua = request.headers.get("user-agent") || "";
    if (!BOTS.test(ua)) return fetch(request);

    const url = new URL(request.url);
    const parts = url.pathname.split("/").filter(Boolean);
    const route = parts[0] || "";
    const isShareRoute =
      route === "bill" ||
      route === "loyalty-card" ||
      route === "loyality-card" ||
      route === "membership-card" ||
      route === "wallet";

    if (!isShareRoute) return fetch(request);

    let name = "";
    let title = "";

    const defaultLabel = {
      bill: "Your Bill",
      "loyalty-card": "My Loyalty Card",
      "loyality-card": "My Loyalty Card",
      "membership-card": "My Membership Card",
      wallet: "My Wallet",
    }[route] || "";

    try {
      if (route === "bill" && parts.length >= 3) {
        const slug = encodeURIComponent(decodeURIComponent(parts[1]));
        const order = encodeURIComponent(decodeURIComponent(parts[2]));
        const row =
          (await q(
            env,
            `medico_bill_records?select=store_id,store_name&store_slug=eq.${slug}&order_number=eq.${order}&order=created_at.desc&limit=1`
          )) ||
          (await q(
            env,
            `menufy_bill_records?select=store_id,store_name&store_slug=eq.${slug}&order_number=eq.${order}&order=created_at.desc&limit=1`
          ));

        if (row) {
          name = row.store_name || "";
          if (!name && row.store_id) {
            const storeRow =
              (await q(
                env,
                `medico_stores?select=name&id=eq.${encodeURIComponent(row.store_id)}&limit=1`
              )) ||
              (await q(
                env,
                `menufy_stores?select=name&id=eq.${encodeURIComponent(row.store_id)}&limit=1`
              ));
            if (storeRow) {
              name = storeRow.name || "";
            }
          }
        } else {
          const storeBySlug =
            (await q(
              env,
              `medico_stores?select=name&slug=eq.${slug}&limit=1`
            )) ||
            (await q(
              env,
              `menufy_stores?select=name&slug=eq.${slug}&limit=1`
            ));
          if (storeBySlug) {
            name = storeBySlug.name || "";
          }
        }
        title = name ? `${name} - Your Bill` : "Your Bill";
      } else if (
        ["loyalty-card", "loyality-card", "membership-card", "wallet"].includes(route) &&
        parts[1]
      ) {
        const storeId = b64(parts[1]).split(":")[0];
        const row =
          storeId &&
          ((await q(
            env,
            `medico_stores?select=name&id=eq.${encodeURIComponent(storeId)}&limit=1`
          )) ||
            (await q(
              env,
              `menufy_stores?select=name&id=eq.${encodeURIComponent(storeId)}&limit=1`
            )));

        if (row) {
          name = row.name || "";
          title = name ? `${name} - ${defaultLabel}` : defaultLabel;
        } else {
          title = defaultLabel;
        }
      }
    } catch {}

    if (!title) title = defaultLabel;
    if (!title) return fetch(request);

    // Never emit any og:image or twitter:image tags on customer-facing links
    // (WhatsApp bill, loyalty card, membership card, virtual wallet) so no preview image is sent.
    const html = `<!doctype html><html><head><meta charset="utf-8">
<title>${esc(title)}</title>
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(name || title)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(name || title)}">
<meta property="og:url" content="${esc(request.url)}">
<meta name="twitter:card" content="summary">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(name || title)}">
</head><body>${esc(title)}</body></html>`;

    return new Response(html, {
      headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "no-store, max-age=0",
      },
    });
  },
};
