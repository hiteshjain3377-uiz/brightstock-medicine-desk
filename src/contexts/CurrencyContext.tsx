import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";

interface CurrencyContextType {
  currencySymbol: string;
  currencyCode: string;
  countryCode: string;
  countryName: string;
  formatPrice: (amount: number) => string;
  formatAmount: (amount: number) => string;
  setCurrencyFromStore: (storeId: string) => Promise<void>;
}

const CurrencyContext = createContext<CurrencyContextType>({
  currencySymbol: "₹",
  currencyCode: "INR",
  countryCode: "IN",
  countryName: "India",
  formatPrice: (amount) => `₹${amount}`,
  formatAmount: (amount) => amount.toLocaleString("en-IN"),
  setCurrencyFromStore: async () => {},
});

export const useCurrency = () => useContext(CurrencyContext);

/** Format number with Indian lakh system for INR, standard for others */
const formatNumber = (amount: number, countryCode: string): string => {
  if (countryCode === "IN") {
    return amount.toLocaleString("en-IN", { maximumFractionDigits: 2 });
  }
  return amount.toLocaleString("en-US", { maximumFractionDigits: 2 });
};

export const CurrencyProvider = ({ children }: { children: ReactNode }) => {
  const [currencySymbol, setCurrencySymbol] = useState("₹");
  const [currencyCode, setCurrencyCode] = useState("INR");
  const [countryCode, setCountryCode] = useState("IN");
  const [countryName, setCountryName] = useState("India");

  const formatPrice = (amount: number) =>
    `${currencySymbol}${formatNumber(amount, countryCode)}`;

  const formatAmount = (amount: number) =>
    formatNumber(amount, countryCode);

  const setCurrencyFromStore = async (storeId: string) => {
    try {
      const { data } = await supabase
        .from("stores")
        .select("currency, country_code, country_name")
        .eq("id", storeId)
        .maybeSingle();

      if (data) {
        const storeRow = data as any;
        const sym = storeRow.currency_symbol;
        const cur = storeRow.currency || "INR";
        setCurrencySymbol(sym || getCurrencySymbolFromCode(cur));
        setCurrencyCode(cur);
        setCountryCode(storeRow.country_code || "IN");
        setCountryName(storeRow.country_name || "India");
      }
    } catch (err) {
      console.error("Failed to load store currency:", err);
    }
  };

  return (
    <CurrencyContext.Provider
      value={{
        currencySymbol,
        currencyCode,
        countryCode,
        countryName,
        formatPrice,
        formatAmount,
        setCurrencyFromStore,
      }}
    >
      {children}
    </CurrencyContext.Provider>
  );
};

function getCurrencySymbolFromCode(code: string): string {
  const map: Record<string, string> = {
    INR: "₹", USD: "$", EUR: "€", GBP: "£", AED: "د.إ",
    SAR: "﷼", CAD: "C$", AUD: "A$", JPY: "¥", CNY: "¥",
  };
  return map[code] || code;
}
