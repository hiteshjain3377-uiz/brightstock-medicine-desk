import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { supabase } from "@/lib/supabase";

/**
 * Token Display Board — full-screen "Now Serving" board for TV / secondary screen.
 *
 * Route: /token-display?store=<storeId>
 * Realtime: subscribes to menufy_orders changes for the store.
 */
const formatToken = (n: number | null | undefined) =>
  n == null ? "" : `T-${String(n).padStart(3, "0")}`;

const TokenDisplay = () => {
  const [params] = useSearchParams();
  const storeId = params.get("store") || "";
  const [storeName, setStoreName] = useState("");
  const [ready, setReady] = useState<{ id: string; token_number: number; order_number: string }[]>([]);
  const [preparing, setPreparing] = useState<{ id: string; token_number: number }[]>([]);
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const fetchAll = async () => {
    if (!storeId) return;
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const { data: store } = await supabase
      .from("menufy_stores")
      .select("name")
      .eq("id", storeId)
      .maybeSingle();
    if (store) setStoreName(store.name);

    const { data } = await supabase
      .from("menufy_orders")
      .select("id, token_number, order_number, status")
      .eq("store_id", storeId)
      .in("status", ["preparing", "ready"])
      .gte("created_at", today.toISOString())
      .order("token_number", { ascending: true });

    if (data) {
      setReady(data.filter((o: any) => o.status === "ready" && o.token_number).map((o: any) => ({
        id: o.id, token_number: o.token_number, order_number: o.order_number,
      })));
      setPreparing(data.filter((o: any) => o.status === "preparing" && o.token_number).map((o: any) => ({
        id: o.id, token_number: o.token_number,
      })));
    }
  };

  useEffect(() => {
    fetchAll();
    if (!storeId) return;
    const ch = supabase
      .channel(`token-display-${storeId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "menufy_orders", filter: `store_id=eq.${storeId}` },
        () => fetchAll()
      )
      .subscribe();
    const poll = setInterval(fetchAll, 10000);
    return () => {
      supabase.removeChannel(ch);
      clearInterval(poll);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storeId]);

  if (!storeId) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center p-8 text-center">
        <div>
          <h1 className="text-4xl font-bold mb-3">Token Display</h1>
          <p className="opacity-70">
            Append <code>?store=&lt;storeId&gt;</code> to the URL to view a store's token board.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black text-white flex flex-col">
      <header className="px-8 py-5 flex items-center justify-between border-b border-white/10">
        <div>
          <div className="text-xs uppercase tracking-[0.3em] opacity-60">Now Serving</div>
          <h1 className="text-3xl md:text-4xl font-bold">{storeName || "Token Display"}</h1>
        </div>
        <div className="text-right">
          <div className="text-xs uppercase tracking-[0.3em] opacity-60">Time</div>
          <div className="text-3xl md:text-4xl font-mono font-bold">
            {now.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
          </div>
        </div>
      </header>

      <main className="flex-1 grid md:grid-cols-3 gap-6 p-6 md:p-10">
        <section className="md:col-span-2 bg-green-500/10 border-2 border-green-400 rounded-3xl p-8 flex flex-col">
          <div className="text-2xl uppercase tracking-widest text-green-300 mb-6 font-bold">
            ✓ Ready to Collect
          </div>
          {ready.length === 0 ? (
            <div className="flex-1 flex items-center justify-center opacity-50 text-3xl">
              Waiting…
            </div>
          ) : (
            <div className="flex flex-wrap gap-4 md:gap-6 content-start">
              {ready.map((o) => (
                <div
                  key={o.id}
                  className="bg-green-400 text-black rounded-2xl px-8 py-6 md:px-12 md:py-10 shadow-2xl animate-pulse"
                >
                  <div className="text-6xl md:text-8xl font-extrabold leading-none">
                    {formatToken(o.token_number)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="bg-white/5 border border-white/20 rounded-3xl p-8 flex flex-col">
          <div className="text-xl uppercase tracking-widest opacity-70 mb-6 font-bold">
            Preparing
          </div>
          {preparing.length === 0 ? (
            <div className="flex-1 flex items-center justify-center opacity-40 text-2xl">—</div>
          ) : (
            <div className="flex flex-wrap gap-3 content-start">
              {preparing.map((o) => (
                <div
                  key={o.id}
                  className="bg-white/10 border border-white/20 rounded-xl px-5 py-3 text-3xl font-bold font-mono"
                >
                  {formatToken(o.token_number)}
                </div>
              ))}
            </div>
          )}
        </section>
      </main>

      <footer className="px-8 py-3 text-center text-xs opacity-40 border-t border-white/10">
        Auto-refreshes in real-time
      </footer>
    </div>
  );
};

export default TokenDisplay;
