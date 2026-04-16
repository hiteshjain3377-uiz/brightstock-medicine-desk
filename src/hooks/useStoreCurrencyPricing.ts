import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

interface StoreCurrencyPricing {
  currencySymbol: string;
  adjustPrice: (basePrice: number) => number;
  isLoading: boolean;
}

/**
 * Fetches the store's currency symbol and country pricing adjustment (step up/down %).
 * Returns a function to convert base INR prices to the store's local currency equivalent.
 */
export function useStoreCurrencyPricing(storeId: string | undefined | null): StoreCurrencyPricing {
  const [currencySymbol, setCurrencySymbol] = useState("₹");
  const [stepUpPct, setStepUpPct] = useState(0);
  const [stepDownPct, setStepDownPct] = useState(0);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!storeId) { setIsLoading(false); return; }

    const fetch = async () => {
      // Get store's country info
      const { data: store } = await supabase
        .from("stores")
        .select("currency_symbol, country_code")
        .eq("id", storeId)
        .maybeSingle();

      if (!store?.currency_symbol) { setIsLoading(false); return; }

      setCurrencySymbol(store.currency_symbol);

      // If store has a country_code, look up the pricing adjustment
      if (store.country_code) {
        const { data: country } = await supabase
          .from("supported_countries")
          .select("price_step_up_percentage, price_step_down_percentage")
          .eq("country_code", store.country_code)
          .eq("is_active", true)
          .maybeSingle();

        if (country) {
          setStepUpPct(country.price_step_up_percentage || 0);
          setStepDownPct(country.price_step_down_percentage || 0);
        }
      }

      setIsLoading(false);
    };

    fetch();
  }, [storeId]);

  const adjustPrice = (basePrice: number): number => {
    if (stepUpPct > 0) return Math.round(basePrice * (1 + stepUpPct / 100));
    if (stepDownPct > 0) return Math.round(basePrice * (1 - stepDownPct / 100));
    return basePrice;
  };

  return { currencySymbol, adjustPrice, isLoading };
}
