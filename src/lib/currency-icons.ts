import {
  Coins,
  DollarSign,
  Euro,
  IndianRupee,
  JapaneseYen,
  PhilippinePeso,
  PoundSterling,
  RussianRuble,
  SwissFranc,
  type LucideIcon,
} from "lucide-react";

export const getCurrencyIcon = (currencySymbol?: string | null): LucideIcon => {
  const raw = (currencySymbol ?? "").trim();
  const normalized = raw.toUpperCase();

  if (["$", "US$", "CA$", "A$", "NZ$"].includes(raw) || ["USD", "CAD", "AUD", "NZD"].includes(normalized)) {
    return DollarSign;
  }

  if (raw === "₹" || ["INR", "RS"].includes(normalized)) {
    return IndianRupee;
  }

  if (raw === "€" || normalized === "EUR") {
    return Euro;
  }

  if (raw === "£" || normalized === "GBP") {
    return PoundSterling;
  }

  if (["¥", "￥", "CN¥", "元"].includes(raw) || ["CNY", "RMB", "JPY"].includes(normalized)) {
    return JapaneseYen;
  }

  if (raw === "₱" || normalized === "PHP") {
    return PhilippinePeso;
  }

  if (raw === "₽" || normalized === "RUB") {
    return RussianRuble;
  }

  if (raw === "₣" || normalized === "CHF") {
    return SwissFranc;
  }

  return Coins;
};