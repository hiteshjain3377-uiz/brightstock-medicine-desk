import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";
import { VitePWA } from "vite-plugin-pwa";

/** Published site that serves CDN assets to the installed Windows and Android apps. */
const DESKTOP_ASSET_ORIGIN = (process.env.MEDICOLOCAL_ASSET_ORIGIN || "https://brightstock-medicine-desk.lovable.app").replace(/\/$/, "");

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  // "desktop" mode (set via `vite build --mode desktop`) produces the bundle
  // packaged inside the Tauri shell. Everything else is the normal web build.
  const isDesktop = mode === "desktop";

  return {
  // Tauri loads files via file:// — relative base is required for the desktop
  // build, "/" is correct for the hosted web build.
  base: isDesktop ? "./" : "/",
  define: {
    __APP_TARGET__: JSON.stringify(isDesktop ? "desktop" : "web"),
  },
  server: {
    host: "::",
    port: 8080,
  },
  plugins: [
    // Route application imports through the explicit service namespace boundary.
    // The wrapper imports the generated client relatively to avoid recursion.
    {
      name: "medicolocal-service-boundary",
      enforce: "pre" as const,
      resolveId(source: string) {
        if (source === "@/integrations/supabase/client") return path.resolve(__dirname, "src/lib/medicolocal-service-client.ts");
        return null;
      },
    },
    // Installed apps load from tauri://localhost, where site-relative CDN asset paths do not exist.
    // Point them at the published site so pictures and medicine-name data load from the internet.
    isDesktop && {
      name: "medicolocal-absolute-assets",
      transform(code: string, id: string) {
        if (id.includes("node_modules") || !code.includes("/__l5e/")) return null;
        return { code: code.replace(/(["'`])\/__l5e\//g, `$1${DESKTOP_ASSET_ORIGIN}/__l5e/`), map: null };
      },
    },
    react(),
    mode === "development" && componentTagger(),
    VitePWA({
      injectRegister: null,
      registerType: "autoUpdate",
      selfDestroying: false,
      devOptions: { enabled: false },
      includeAssets: ["favicon.ico", "icons/SALEzy-icon-192.png", "icons/SALEzy-icon-512.png", "icons/apple-touch-icon.png"],
      manifest: {
        name: "MEDIco by Bisionn",
        short_name: "MEDIco",
        description: "Pharmacy Management Software",
        theme_color: "#01a0a6",
        background_color: "#ffffff",
        display: "standalone",
        orientation: "portrait-primary",
        start_url: "/admin/dashboard",
        scope: "/",
        icons: [
          {
            src: "/__l5e/assets-v1/ff1b8a31-4a11-4bb2-8d19-f9530699e198/medico-install-192.png",
            sizes: "192x192",
            type: "image/png",
            purpose: "any maskable",
          },
          {
            src: "/__l5e/assets-v1/eabae861-2ad6-43f2-813a-6380b44ef15c/medico-install-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any maskable",
          },
        ],
      },
      workbox: {
        cleanupOutdatedCaches: true,
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        clientsClaim: true,
        skipWaiting: true,
        // Only staff routes receive the offline shell; public deep links stay network-only.
        navigateFallback: undefined,
        globPatterns: ["**/*.{html,js,css,ico,png,svg,woff2}"],
        runtimeCaching: [
          {
            urlPattern: ({ request, url }) => request.mode === "navigate" &&
              /^\/(admin|cash-counter|counter-app|shared)(\/|$)/.test(url.pathname),
            handler: "NetworkFirst",
            options: {
              cacheName: "salezy-staff-navigations",
              networkTimeoutSeconds: 3,
              precacheFallback: { fallbackURL: "index.html" },
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: "CacheFirst",
            options: {
              cacheName: "google-fonts-cache",
              expiration: { maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
            handler: "CacheFirst",
            options: {
              cacheName: "gstatic-fonts-cache",
              expiration: { maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            urlPattern: /^https:\/\/.*\.supabase\.co\/storage\/.*/i,
            handler: "CacheFirst",
            options: {
              cacheName: "supabase-storage-cache",
              expiration: { maxEntries: 100, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ].filter(Boolean),
  resolve: {
    alias: [
      { find: /^@\/integrations\/supabase\/client$/, replacement: path.resolve(__dirname, 'src/lib/medicolocal-service-client.ts') },
      { find: '@', replacement: path.resolve(__dirname, './src') },
    ],
  },
  };
});

