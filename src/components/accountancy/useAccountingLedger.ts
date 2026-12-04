import { useCallback, useEffect, useState } from "react";
import { loadLedgerData, type LedgerData } from "@/lib/local-accounting";

/** Loads this store's local books (IndexedDB on this device). `reload` re-reads after changes. */
export function useAccountingLedger(storeId: string) {
  const [data, setData] = useState<LedgerData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  const reload = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    loadLedgerData(storeId)
      .then((d) => {
        if (!alive) return;
        setData(d);
        setError(null);
      })
      .catch((e: unknown) => {
        if (!alive) return;
        setError(e instanceof Error ? e.message : "Could not read the local books.");
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [storeId, version]);

  return { data, loading, error, reload };
}
