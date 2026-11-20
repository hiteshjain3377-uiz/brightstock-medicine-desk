// Cloudflare Worker: route your custom domain (e.g. medico.bisionn.in/*) to this Worker.
// For customer share links (bill, loyalty card, membership card, wallet) link-preview bots
// (WhatsApp, Facebook, Telegram...) get a plain, text-only preview: site name + link,
// with NO image of any kind (no og:image, no twitter:image, no icons).
const BOTS = /WhatsApp|facebookexternalhit|Facebot|Meta-ExternalAgent|Meta-ExternalFetcher|Twitterbot|TelegramBot|Slackbot|LinkedInBot|Discordbot|Pinterest|Embedly/i;

const SHARE_ROUTES = ["bill", "loyalty-card", "loyality-card", "membership-card", "wallet"];

const esc = (s = "") =>
  String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

export default {
  async fetch(request) {
    const ua = request.headers.get("user-agent") || "";
    if (!BOTS.test(ua)) return fetch(request);

    const url = new URL(request.url);
    const route = url.pathname.split("/").filter(Boolean)[0] || "";
    if (!SHARE_ROUTES.includes(route)) return fetch(request);

    const host = url.hostname;
    const link = url.origin + url.pathname + url.search;

    const html = `<!doctype html><html><head><meta charset="utf-8">
<title>${esc(host)}</title>
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(host)}">
<meta property="og:title" content="${esc(host)}">
<meta property="og:description" content="${esc(link)}">
<meta property="og:url" content="${esc(link)}">
<meta name="twitter:card" content="summary">
<meta name="twitter:title" content="${esc(host)}">
<meta name="twitter:description" content="${esc(link)}">
</head><body>${esc(host)}</body></html>`;

    return new Response(html, {
      headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "no-store, max-age=0",
      },
    });
  },
};
