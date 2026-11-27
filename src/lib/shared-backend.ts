import { createClient } from "@supabase/supabase-js";
import { isMedicolocalPlatformTable, medicolocalNamespaceEnabled, medicolocalTable } from "./medicolocal-namespace";
import { medicolocalPlatformFrom } from "./medicolocal-platform-data";

// SharedBackend (new host) — holds SALEzy_* tables and SALEzy-* buckets.
// Publishable (anon) keys are safe in client code.
export const SHARED_BACKEND_URL_EXPORT = "https://tgvnfnsrmbupoginoyqm.supabase.co";
const SHARED_BACKEND_PUBLISHABLE_KEY =
  "sb_publishable_eQpdslLjaHc59tsFEUThmA_8hTZtYeF";

const originalSharedBackendClient = createClient(
  SHARED_BACKEND_URL_EXPORT,
  SHARED_BACKEND_PUBLISHABLE_KEY,
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      storage: typeof window !== "undefined" ? window.localStorage : undefined,
      // New storageKey to invalidate any stale session from the previous host.
      storageKey: "SALEzy-newhost-auth-v1",
    },
  }
);

// Do not activate before the new host schema and prefixed functions are validated.
// Existing sessions keep their storage key; namespace selection is not authentication.
export const sharedBackendClient: typeof originalSharedBackendClient = new Proxy(originalSharedBackendClient, {
  get(target, prop) {
    if (prop === "from") return (name: string) => {
      if (!medicolocalNamespaceEnabled()) return target.from(name);
      const table = medicolocalTable(name);
      if (isMedicolocalPlatformTable(table)) return medicolocalPlatformFrom(table);
      // A Local business query must be handled by the Local adapter, never online.
      return medicolocalPlatformFrom("medicolocal_blocked_device_data");
    };
    if (prop === "rpc") return (name: string, args?: Record<string, unknown>) => {
      if (!medicolocalNamespaceEnabled()) return target.rpc(name,args);
      return Promise.resolve({data:null,error:{message:"This action must use the verified Local service or the pharmacy computer."}});
    };
    const value = Reflect.get(target, prop);
    return typeof value === "function" ? value.bind(target) : value;
  },
});
