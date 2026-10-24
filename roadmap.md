# Default promotion discount

# Subscription feature enforcement
- [ ] Match Local, Starter and Pro access to the homepage feature comparison.
- [ ] Enforce counter limits, Pro reports and Local cloud-feature exclusions.
- [ ] Test plan rules and verify available dashboard flows.

- [x] Add per-store enabled, amount/percentage and value controls in Promotions.
- [x] Apply and retain default discounts on new orders and existing receipt/order displays.
- [x] Verify calculations (27 tests), preview saving, both discount types and completed-order receipt. Existing promotion storage needs no migration.
- [ ] Verify a real store checkout: external shared-backend authenticated session is unavailable; demo checkout verified.

# Assistant and Help & Info module guidance
- [x] Add purpose, setup, usage, benefits and limitations for all seven requested settings.
- [x] Verify assistant topic matching (8 tests) and all seven Help & Info guides and assistant answers in preview.

# Raw Materials expenses
- [x] Add read-only Raw Materials sub-tab, totals, breakdowns, charts and export using salezy_expenses.
- [x] Verify spend separation and payment statuses (6 tests); verify populated demo row, GST split, three breakdowns and Raw Materials-only Excel export. Build OK.
- [ ] Verify incoming XPNDly rows in a real store: authenticated access to the external shared backend is unavailable; no schema changes were made.