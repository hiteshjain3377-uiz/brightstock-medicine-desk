// SharedBackend client — points at the consolidated Supabase project that hosts
// data for SALEzy + other softwares. Tables are namespaced with the `salezy_`
// prefix and storage buckets with the `salezy-` prefix.
//
// NOTE: Edge functions are NOT yet migrated to SharedBackend. For any
// `supabase.functions.invoke(...)` call, import the legacy client from
// `@/integrations/supabase/client` (alias it as `edgeClient`) and invoke from there.
import { sharedBackendClient as cloudClient } from "@/lib/shared-backend";

// ----- Local-plan routing wrapper -----
// For Local-plan stores, .from() on operational tables is rerouted to an
// IndexedDB-backed proxy so nothing leaves the user's device.
// For every other case (auth, RPC, storage, realtime, cloud stores, system
// tables) calls pass straight through to the real Supabase client and behave
// identically to before.
import { localFrom, localRpc, isLocalRoutable } from "./local-supabase";
import { shouldRouteLocal, getCurrentLocalStoreId } from "./current-local-store";
import {
  isDemoMode,
  demoFrom,
  demoRpc,
  demoChannel,
  demoRemoveChannel,
  demoAuth,
  demoFunctions,
  demoStorage,
} from "./demo-supabase";

export const supabase: typeof cloudClient = new Proxy(cloudClient, {
  get(target, prop, receiver) {
    // ----- Demo mode short-circuit: nothing ever leaves the browser -----
    if (isDemoMode()) {
      if (prop === "from") return (table: string) => demoFrom(table) as any;
      if (prop === "rpc") return (fn: string, args?: Record<string, unknown>) => demoRpc(fn, args) as any;
      if (prop === "channel") return (name: string) => demoChannel(name);
      if (prop === "removeChannel") return (ch: any) => demoRemoveChannel(ch);
      if (prop === "auth") return demoAuth as any;
      if (prop === "functions") return demoFunctions as any;
      if (prop === "storage") return demoStorage as any;
    }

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
    if (prop === "rpc") {
      return (fn: string, args?: Record<string, unknown>) => {
        if (shouldRouteLocal()) {
          const sid = getCurrentLocalStoreId();
          if (
            sid &&
            (fn === "medico_apply_customer_due" || fn === "medico_apply_wallet_transaction")
          ) {
            return localRpc(sid, fn, args);
          }
        }
        return target.rpc(fn as never, args as never);
      };
    }
    const value = Reflect.get(target, prop);
    return typeof value === "function" ? value.bind(target) : value;
  },
});
