import { useEffect, useState } from "react";
import { listVendors, VENDORS_CHANGED_EVENT, type ExpenseVendor } from "@/lib/local-expenses";

/** The store's vendors from the Vendors tab. Re-reads whenever a vendor is added, edited or deleted. */
export function useStoreVendors(storeId: string): ExpenseVendor[] {
  const [vendors, setVendors] = useState<ExpenseVendor[]>([]);

  useEffect(() => {
    let active = true;
    const load = () => {
      listVendors(storeId)
        .then((list) => {
          if (active) setVendors(list);
        })
        .catch(() => {
          if (active) setVendors([]);
        });
    };
    const changed = (e: Event) => {
      if (e instanceof CustomEvent && e.detail === storeId) load();
    };
    load();
    window.addEventListener(VENDORS_CHANGED_EVENT, changed);
    return () => {
      active = false;
      window.removeEventListener(VENDORS_CHANGED_EVENT, changed);
    };
  }, [storeId]);

  return vendors;
}
