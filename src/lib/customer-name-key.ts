// Customers without a phone (Starter/Local plans can't record phones) are
// identified by their name. The key is stored where a phone would normally go
// (dues balance, ledger) so name-only customers get the same khata handling.
export const NAME_KEY_PREFIX = "name:";

export const normalizeCustomerName = (name: string | null | undefined) =>
  String(name || "").trim().replace(/\s+/g, " ").toLowerCase();

export const customerNameKey = (name: string | null | undefined): string | null => {
  const n = normalizeCustomerName(name);
  return n.length >= 2 ? `${NAME_KEY_PREFIX}${n}` : null;
};

export const isNameKey = (key: string | null | undefined) =>
  String(key || "").startsWith(NAME_KEY_PREFIX);

/** Grouping key for an order: 10-digit phone first, otherwise the name key. */
export const customerKeyForOrder = (phone: string | null | undefined, name: string | null | undefined) => {
  const p = String(phone || "").trim();
  if (p) return p;
  return customerNameKey(name);
};

export interface CustomerSuggestion {
  name: string;
  phone: string;
}

/** Include name-only customers and avoid repeating the same customer. */
export const customerSuggestionsFromOrders = (orders: Array<{
  customer_name?: string | null;
  customer_phone?: string | null;
}>): CustomerSuggestion[] => {
  const customers = new Map<string, CustomerSuggestion>();
  for (const order of orders) {
    const name = String(order.customer_name || "").trim().replace(/\s+/g, " ");
    const key = customerKeyForOrder(order.customer_phone, name);
    if (!name || !key) continue;
    customers.set(key, { name, phone: order.customer_phone || "" });
  }
  return Array.from(customers.values()).sort((a, b) => a.name.localeCompare(b.name));
};

export const matchingCustomerNames = (customers: CustomerSuggestion[], input: string) => {
  const prefix = normalizeCustomerName(input);
  return prefix.length >= 2
    ? customers.filter(customer => normalizeCustomerName(customer.name).startsWith(prefix))
    : [];
};

/** Dues identity at checkout. Pro uses the phone; other plans use the name, but
 *  only when that name already belongs to a customer in the Customers tab. */
export const resolveDuesKey = (opts: {
  isPro: boolean;
  phone: string;
  name: string;
  knownNameKeys: Set<string>;
}): string | null => {
  if (opts.isPro) {
    const digits = opts.phone.replace(/[^0-9]/g, "");
    return digits.length === 10 ? digits : null;
  }
  const key = customerNameKey(opts.name);
  return key && opts.knownNameKeys.has(key) ? key : null;
};
