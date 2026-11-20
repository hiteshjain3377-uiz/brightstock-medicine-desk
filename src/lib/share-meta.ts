// Updates document title, Open Graph, and Twitter meta tags for customer-facing
// shared links (E-Bill, Loyalty/Stamp Card, Membership Card, Virtual Wallet)
// without exposing any preview image (no og:image / twitter:image).

function setMetaTag(attr: "property" | "name", key: string, content: string | null) {
  if (typeof document === "undefined") return;
  const selector = `meta[${attr}="${key}"]`;
  let el = document.querySelector<HTMLMetaElement>(selector);
  if (!content) {
    if (el) el.remove();
    return;
  }
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
}

export function applyStoreShareMeta({
  title,
  description,
}: {
  title: string;
  description: string;
  logoUrl?: string | null;
}) {
  if (typeof document === "undefined") return;

  const cleanTitle = title.trim();
  const cleanDesc = description.trim() || cleanTitle;

  document.title = cleanTitle;

  setMetaTag("name", "description", cleanDesc);
  setMetaTag("property", "og:title", cleanTitle);
  setMetaTag("property", "og:description", cleanDesc);
  setMetaTag("property", "og:url", window.location.href);
  setMetaTag("name", "twitter:title", cleanTitle);
  setMetaTag("name", "twitter:description", cleanDesc);
  setMetaTag("name", "twitter:card", "summary");

  // Remove any default image preview tags, then keep explicit empty declarations
  // so no image is sent in WhatsApp/social link previews.
  document
    .querySelectorAll(
      'meta[property^="og:image"], meta[name^="twitter:image"], meta[itemprop="image"], link[rel="image_src"], link[rel="apple-touch-icon"]'
    )
    .forEach((el) => el.remove());
  for (const [attr, key] of [["property", "og:image"], ["name", "twitter:image"]] as const) {
    const el = document.createElement("meta");
    el.setAttribute(attr, key);
    el.setAttribute("content", "");
    document.head.appendChild(el);
  }
}
