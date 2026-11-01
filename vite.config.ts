import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";
import { VitePWA } from "vite-plugin-pwa";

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
    react(),
    mode === "development" && componentTagger(),
    VitePWA({
      injectRegister: null,
      registerType: "autoUpdate",
      selfDestroying: false,
      devOptions: { enabled: false },
      includeAssets: ["favicon.ico", "icons/SALEzy-icon-192.png", "icons/SALEzy-icon-512.png", "icons/apple-touch-icon.png"],
      manifest: {
        name: "SALEzy by Bisionn",
        short_name: "SALEzy",
        description: "Store Management Software",
        theme_color: "#003a77",
        background_color: "#ffffff",
        display: "standalone",
        orientation: "portrait-primary",
        start_url: "/admin/dashboard",
        scope: "/",
        icons: [
          {
            src: "/icons/SALEzy-icon-192.png",
            sizes: "192x192",
            type: "image/png",
            purpose: "any maskable",
          },
          {
            src: "/icons/SALEzy-icon-512.png",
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
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  };
});

