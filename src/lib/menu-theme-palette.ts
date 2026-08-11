// Centralized palette + typography for digital-catalog themes.
// Used by LoyaltyCard so the customer-facing card matches what
// the store owner picked in their catalog theme settings.

export type CatalogThemeKey =
  | "default"
  | "comic"
  | "minimal"
  | "elegant"
  | "coffee"
  | "fresh"
  | "cloud";

export interface CatalogThemePalette {
  key: CatalogThemeKey;
  bg: string;
  surface: string;       // card background
  surfaceAlt: string;    // subtle card / muted block
  fg: string;            // primary text
  fgMuted: string;       // secondary text
  border: string;
  primary: string;       // brand / header
  primaryFg: string;     // text on primary
  accent: string;        // reward / highlight
  accentFg: string;      // text on accent
  bodyFont: string;
  displayFont: string;
  rounded: string;       // tailwind-compatible radius hint
  shadow: string;        // box-shadow string
  shellBg: string;       // outer page background
}

const FONT_SANS =
  "system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

export const getCatalogThemePalette = (
  themeRaw?: string | null,
  swapped?: boolean | null,
  override?: { primary?: string | null; bg?: string | null; text?: string | null; card?: string | null }
): CatalogThemePalette => {
  const theme = (themeRaw || "default").toLowerCase() as CatalogThemeKey;
  const isSwapped = !!swapped;

  if (theme === "comic") {
    const c = isSwapped
      ? { primary: "#812d48", accent: "#f0ae3a", border: "#3a1a24", cardBg: "#FFFBF0", bodyBg: "#FFF5E6", fg: "#2a0f16" }
      : { primary: "#FF1744", accent: "#FFD600", border: "#000000", cardBg: "#FFFFFF", bodyBg: "#FFF9C4", fg: "#000000" };
    return {
      key: "comic",
      bg: c.bodyBg,
      shellBg: c.bodyBg,
      surface: c.cardBg,
      surfaceAlt: `${c.accent}33`,
      fg: c.fg,
      fgMuted: `${c.fg}99`,
      border: c.border,
      primary: c.primary,
      primaryFg: "#FFFFFF",
      accent: c.accent,
      accentFg: c.fg,
      bodyFont: "'Comic Sans MS', 'Comic Neue', cursive",
      displayFont: "'Bangers', cursive",
      rounded: "12px",
      shadow: `4px 4px 0px ${c.border}`,
    };
  }

  if (theme === "minimal") {
    const bg = isSwapped ? "#111111" : "#FFFFFF";
    const fg = isSwapped ? "#FFFFFF" : "#111111";
    const border = isSwapped ? "rgba(255,255,255,0.12)" : "#e5e7eb";
    return {
      key: "minimal",
      bg,
      shellBg: bg,
      surface: isSwapped ? "rgba(255,255,255,0.04)" : "#FFFFFF",
      surfaceAlt: isSwapped ? "rgba(255,255,255,0.08)" : "#F5F5F5",
      fg,
      fgMuted: isSwapped ? "rgba(255,255,255,0.55)" : "rgba(0,0,0,0.55)",
      border,
      primary: fg,
      primaryFg: bg,
      accent: fg,
      accentFg: bg,
      bodyFont: FONT_SANS,
      displayFont: FONT_SANS,
      rounded: "10px",
      shadow: "0 1px 2px rgba(0,0,0,0.04)",
    };
  }

  if (theme === "elegant") {
    const bg = isSwapped ? "#8B7332" : "#FFFDF7";
    const fg = isSwapped ? "#FFFDF7" : "#8B7332";
    const accent = "#D4AF37";
    const border = isSwapped ? "rgba(255,253,247,0.25)" : "rgba(212,175,55,0.3)";
    return {
      key: "elegant",
      bg,
      shellBg: bg,
      surface: isSwapped ? "rgba(255,253,247,0.1)" : "#FFFFFF",
      surfaceAlt: `${accent}15`,
      fg,
      fgMuted: isSwapped ? "rgba(255,253,247,0.55)" : "rgba(139,115,50,0.6)",
      border,
      primary: accent,
      primaryFg: "#FFFFFF",
      accent,
      accentFg: "#FFFFFF",
      bodyFont: "'Cormorant Garamond', Georgia, serif",
      displayFont: "'Playfair Display', Georgia, serif",
      rounded: "6px",
      shadow: `0 6px 24px ${accent}26`,
    };
  }

  if (theme === "coffee") {
    const bg = isSwapped ? "#5e2c1e" : "#d9bd9c";
    const fg = isSwapped ? "#d9bd9c" : "#5e2c1e";
    const fgAlpha = (a: number) =>
      isSwapped ? `rgba(217,189,156,${a})` : `rgba(94,44,30,${a})`;
    return {
      key: "coffee",
      bg,
      shellBg: bg,
      surface: isSwapped ? "rgba(217,189,156,0.08)" : "#d4b592",
      surfaceAlt: fgAlpha(0.12),
      fg,
      fgMuted: fgAlpha(0.6),
      border: fgAlpha(0.22),
      primary: fg,
      primaryFg: bg,
      accent: fg,
      accentFg: bg,
      bodyFont: "'Cormorant Garamond', Georgia, serif",
      displayFont: "'Playfair Display', Georgia, serif",
      rounded: "10px",
      shadow: `0 4px 18px ${fgAlpha(0.18)}`,
    };
  }

  if (theme === "fresh") {
    const bg = isSwapped ? "#fff6d5" : "#134230";
    const fg = isSwapped ? "#134230" : "#fff6d5";
    const fgAlpha = (a: number) =>
      isSwapped ? `rgba(19,66,48,${a})` : `rgba(255,246,213,${a})`;
    return {
      key: "fresh",
      bg,
      shellBg: bg,
      surface: bg,
      surfaceAlt: fgAlpha(0.1),
      fg,
      fgMuted: fgAlpha(0.6),
      border: fgAlpha(0.3),
      primary: fg,
      primaryFg: bg,
      accent: fg,
      accentFg: bg,
      bodyFont: FONT_SANS,
      displayFont: FONT_SANS,
      rounded: "999px",
      shadow: `0 4px 18px ${fgAlpha(0.18)}`,
    };
  }

  if (theme === "cloud") {
    const bg = isSwapped ? "#E8F4FD" : "#F5F0E8";
    const fg = isSwapped ? "#4A6B82" : "#5A4E3C";
    const accent = "#7CB9E8";
    const yellow = "#F5D76E";
    return {
      key: "cloud",
      bg,
      shellBg: bg,
      surface: "#FFFFFF",
      surfaceAlt: `${accent}1A`,
      fg,
      fgMuted: `${fg}99`,
      border: `${accent}40`,
      primary: accent,
      primaryFg: "#FFFFFF",
      accent: yellow,
      accentFg: fg,
      bodyFont: "'Quicksand', sans-serif",
      displayFont: "'Quicksand', sans-serif",
      rounded: "20px",
      shadow: `0 8px 24px ${accent}33`,
    };
  }

  // default theme — honor admin custom colors when provided
  const primary = override?.primary || "#dc2626";
  const bg = override?.bg || "#ffffff";
  // Auto-derive readable text color from bg luminance when admin didn't set one
  const autoFg = isDarkColor(bg) ? "#ffffff" : "#111111";
  const fg = override?.text || autoFg;
  const card = override?.card || (isDarkColor(bg) ? "rgba(255,255,255,0.06)" : "#ffffff");
  const fgIsLight = isDarkColor(bg); // text is light when bg is dark
  return {
    key: "default",
    bg,
    shellBg: bg,
    surface: card,
    // Tint surfaceAlt with the text color so contrast stays readable on any bg
    surfaceAlt: fgIsLight ? "rgba(255,255,255,0.08)" : `${primary}14`,
    fg,
    fgMuted: fgIsLight ? "rgba(255,255,255,0.65)" : `${fg}99`,
    border: fgIsLight ? "rgba(255,255,255,0.18)" : `${fg}1f`,
    primary,
    primaryFg: "#FFFFFF",
    accent: primary,
    accentFg: "#FFFFFF",
    bodyFont: FONT_SANS,
    displayFont: FONT_SANS,
    rounded: "16px",
    shadow: `0 10px 30px ${primary}26`,
  };
};

// Returns true when a CSS color (hex or rgb) is dark enough that white text reads better than black.
function isDarkColor(color: string): boolean {
  try {
    let r = 255, g = 255, b = 255;
    const c = color.trim();
    if (c.startsWith("#")) {
      const hex = c.slice(1);
      const full = hex.length === 3
        ? hex.split("").map((ch) => ch + ch).join("")
        : hex.length === 8 ? hex.slice(0, 6) : hex;
      if (full.length !== 6) return false;
      r = parseInt(full.slice(0, 2), 16);
      g = parseInt(full.slice(2, 4), 16);
      b = parseInt(full.slice(4, 6), 16);
    } else {
      const m = c.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
      if (!m) return false;
      r = parseInt(m[1], 10);
      g = parseInt(m[2], 10);
      b = parseInt(m[3], 10);
    }
    // Relative luminance (sRGB)
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return lum < 0.5;
  } catch {
    return false;
  }
}

