import { cq, ck } from "@/lib/offline/cached-query";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";

export function useCurrency(storeId: string | undefined) {
  const [symbol, setSymbol] = useState("₹");

  useEffect(() => {
    if (!storeId) return;

    cq(ck(storeId, "store:currency"), () => supabase
      .from("medico_stores")
      .select("currency_symbol")
      .eq("id", storeId)
      .maybeSingle(), { fresh: true })
      .then(({ data }) => {
        if (data?.currency_symbol) {
          setSymbol(data.currency_symbol);
        }
      });
  }, [storeId]);

  return symbol;
}
