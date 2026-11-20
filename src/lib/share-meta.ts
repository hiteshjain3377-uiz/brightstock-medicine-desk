// Updates document title, Open Graph, Twitter, and icon meta tags for customer-facing
// shared links (E-Bill, Loyalty/Stamp Card, Membership Card, Virtual Wallet) so that
// only the specific store's logo and name are exposed instead of any default app image.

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
  logoUrl,
}: {
  title: string;
  description: string;
  logoUrl?: string | null;
}) {
  if (typeof document === "undefined") return;

  const cleanTitle = title.trim();
  const cleanDesc = description.trim() || cleanTitle;
  const cleanLogo = logoUrl?.trim() || null;

  document.title = cleanTitle;

  setMetaTag("name", "description", cleanDesc);
  setMetaTag("property", "og:title", cleanTitle);
  setMetaTag("property", "og:description", cleanDesc);
  setMetaTag("property", "og:url", window.location.href);
  setMetaTag("name", "twitter:title", cleanTitle);
  setMetaTag("name", "twitter:description", cleanDesc);
  setMetaTag("name", "twitter:card", "summary");

  if (cleanLogo) {
    setMetaTag("property", "og:image", cleanLogo);
    setMetaTag("property", "og:image:secure_url", cleanLogo);
    setMetaTag("property", "og:image:alt", cleanDesc);
    setMetaTag("name", "twitter:image", cleanLogo);
  } else {
    setMetaTag("property", "og:image", null);
    setMetaTag("property", "og:image:secure_url", null);
    setMetaTag("property", "og:image:alt", null);
    setMetaTag("property", "og:image:width", null);
    setMetaTag("property", "og:image:height", null);
    setMetaTag("name", "twitter:image", null);
  }
}
