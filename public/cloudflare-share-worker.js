// Cloudflare Worker: route your custom domain (medico.bisionn.in/*) to this Worker.
// Link-preview bots (WhatsApp, Facebook, Telegram...) receive the normal MEDIco
// title + description for EVERY link (website, demo, bill, wallet, membership,
// loyalty...) with NO image of any kind: og:image, twitter:image, icons and
// image hints are stripped from the HTML. Regular visitors are untouched.
const BOTS = /WhatsApp|facebookexternalhit|Facebot|Meta-ExternalAgent|Meta-ExternalFetcher|Twitterbot|TelegramBot|Slackbot|LinkedInBot|Discordbot|Pinterest|Embedly|SkypeUriPreview|Googlebot-Image/i;

const IMAGE_META = /^(og:image|twitter:image)/i;

class RemoveImageMeta {
  element(el) {
    const key = el.getAttribute("property") || el.getAttribute("name") || el.getAttribute("itemprop") || "";
    if (IMAGE_META.test(key) || key.toLowerCase() === "image") el.remove();
  }
}
class RemoveImageLinks {
  element(el) {
    const rel = (el.getAttribute("rel") || "").toLowerCase();
    if (/icon|image_src|apple-touch/.test(rel)) el.remove();
  }
}
class RemoveScripts {
  element(el) { el.remove(); }
}

export default {
  async fetch(request) {
    const ua = request.headers.get("user-agent") || "";
    if (!BOTS.test(ua)) return fetch(request);

    const response = await fetch(request);
    const type = response.headers.get("content-type") || "";
    if (!type.includes("text/html")) return response;

    const rewritten = new HTMLRewriter()
      .on("meta", new RemoveImageMeta())
      .on("link", new RemoveImageLinks())
      .on("head script", new RemoveScripts())
      .transform(response);

    const headers = new Headers(rewritten.headers);
    headers.set("cache-control", "no-store, max-age=0");
    headers.delete("content-length");
    return new Response(rewritten.body, { status: rewritten.status, headers });
  },
};
