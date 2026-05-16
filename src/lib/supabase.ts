// SharedBackend client — points at the consolidated Supabase project that hosts
// data for MENUfy + other softwares. Tables are namespaced with the `menufy_`
// prefix and storage buckets with the `menufy-` prefix.
//
// NOTE: Edge functions are NOT yet migrated to SharedBackend. For any
// `supabase.functions.invoke(...)` call, import the legacy client from
// `@/integrations/supabase/client` (alias it as `edgeClient`) and invoke from there.
import { createClient } from "@supabase/supabase-js";

const SHARED_BACKEND_URL = "https://anetgvxlfdtyjdtzjmsa.supabase.co";
const SHARED_BACKEND_PUBLISHABLE_KEY =
  "sb_publishable_IfaW_N08qG_9Akl0-HK70A_EqBKN20d";

export const supabase = createClient(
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
