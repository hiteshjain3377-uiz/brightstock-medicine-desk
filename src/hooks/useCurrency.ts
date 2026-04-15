import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

export function useCurrency(storeId: string | undefined) {
  const [symbol, setSymbol] = useState("₹");

  useEffect(() => {
    if (!storeId) return;

    supabase
      .from("stores")
      .select("currency_symbol")
      .eq("id", storeId)
      .maybeSingle()
      .then(({ data }) => {
        if (data?.currency_symbol) {
          setSymbol(data.currency_symbol);
        }
      });
  }, [storeId]);

  return symbol;
}
