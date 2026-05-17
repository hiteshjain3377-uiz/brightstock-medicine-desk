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
      injectRegister: false,
      registerType: "autoUpdate",
      selfDestroying: true,
      devOptions: { enabled: false },
      includeAssets: ["favicon.ico", "icons/menufy-icon-192.png", "icons/menufy-icon-512.png", "icons/apple-touch-icon.png"],
      manifest: {
        name: "MENUfy by Bisionn",
        short_name: "MENUfy",
        description: "Restaurant Management Software",
        theme_color: "#C0392B",
        background_color: "#ffffff",
        display: "standalone",
        orientation: "portrait-primary",
        start_url: "/admin/dashboard",
        scope: "/",
        icons: [
          {
            src: "/icons/menufy-icon-192.png",
            sizes: "192x192",
            type: "image/png",
            purpose: "any maskable",
          },
          {
            src: "/icons/menufy-icon-512.png",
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
        // Never let the service worker serve a cached app shell for browser
        // navigations. The host already handles SPA fallback, and network-first
        // navigations prevent stale mobile builds from showing old 404/badge UI.
        navigateFallbackDenylist: [/^\/.*$/],
        globPatterns: ["**/*.{js,css,ico,png,svg,woff2}"],
        runtimeCaching: [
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

