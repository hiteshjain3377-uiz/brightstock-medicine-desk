import { DEFAULT_PROMOTION_CODE } from "./default-promotion";

/** All active, customer-entered codes matching the typed prefix. */
export function matchingPromoCodes<T extends { code: string; is_active: boolean | null }>(codes: T[], input: string): T[] {
  const prefix = input.trim().toUpperCase();
  if (prefix.length < 2) return [];
  return codes.filter(code => code.is_active === true && code.code.toUpperCase() !== DEFAULT_PROMOTION_CODE && code.code.toUpperCase().startsWith(prefix))
    .sort((a, b) => a.code.localeCompare(b.code));
}