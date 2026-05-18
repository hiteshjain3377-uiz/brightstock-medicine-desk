import { createClient } from "@supabase/supabase-js";

const SHARED_BACKEND_URL = "https://anetgvxlfdtyjdtzjmsa.supabase.co";
const SHARED_BACKEND_PUBLISHABLE_KEY =
  "sb_publishable_IfaW_N08qG_9Akl0-HK70A_EqBKN20d";

export const sharedBackendClient = createClient(
  SHARED_BACKEND_URL,
  SHARED_BACKEND_PUBLISHABLE_KEY,
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      storage: typeof window !== "undefined" ? window.localStorage : undefined,
      storageKey: "menufy-sharedbackend-auth",
    },
  }
);