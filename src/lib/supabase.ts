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

const cloudClient = createClient(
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

// ----- Local-plan routing wrapper -----
// For Local-plan stores, .from() on operational tables is rerouted to an
// IndexedDB-backed proxy so nothing leaves the user's device.
// For every other case (auth, RPC, storage, realtime, cloud stores, system
// tables) calls pass straight through to the real Supabase client and behave
// identically to before.
import { localFrom, isLocalRoutable } from "./local-supabase";
import { shouldRouteLocal, getCurrentLocalStoreId } from "./current-local-store";

export const supabase: typeof cloudClient = new Proxy(cloudClient, {
  get(target, prop, receiver) {
    if (prop === "from") {
      return (table: string) => {
        if (isLocalRoutable(table) && shouldRouteLocal()) {
          const sid = getCurrentLocalStoreId();
          if (sid) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            return localFrom(sid, table) as any;
          }
        }
        return target.from(table as never);
      };
    }
    const value = Reflect.get(target, prop);
    return typeof value === "function" ? value.bind(target) : value;
  },
});
