Root cause found:
- The admin Orders tab is reading from the shared backend URL (`anetgvxlfdtyjdtzjmsa`) and `menufy_orders`.
- The screenshot showing `/admin/dashboard` proves the Orders tab is currently filtering `menufy_orders` only for “Today”; it returns empty for today but shows existing Punjabi Ghar rows when switched to “Last 7 Days”.
- The remaining dangerous paths are backend functions and API helper code that still use the old unprefixed tables (`orders`, `order_items`) and the default Lovable Cloud environment URL. Any order entering through those function/API paths will land in the old Lovable Cloud tables instead of shared `menufy_orders`, so the dashboard will not see it.

Plan:
1. Update the order webhook/function path
   - Change `supabase/functions/receive-platform-order/index.ts` to connect to the shared host backend via the existing host secrets.
   - Replace all order writes/reads there from `stores`, `orders`, `order_items` to `menufy_stores`, `menufy_orders`, `menufy_order_items`.

2. Update add-on/API order read paths
   - Change `supabase/functions/menufy-api/index.ts` sales/orders endpoints from `orders` / `order_items(*)` to `menufy_orders` / `menufy_order_items(*)`.
   - This keeps add-on/order API data consistent with the same dashboard tables.

3. Fix analytics item mapping bug
   - `CafeAnalytics` now selects `menufy_order_items(*)`, but the code still reads `order.order_items`.
   - Update analytics calculations to read `order.menufy_order_items`, so top items/category sales populate correctly.

4. Improve Orders tab date visibility
   - Keep “Today” available, but make the initial default `Last 7 Days` so recently created/test orders are visible immediately instead of appearing empty because of a date filter.

5. Verify after changes
   - Search again for remaining `.from("orders")`, `.from("order_items")`, and unprefixed embedded `order_items(*)` in app/order paths.
   - Confirm dashboard reads and writes consistently target `menufy_orders` on the shared backend.