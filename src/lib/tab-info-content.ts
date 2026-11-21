export interface TabInfo {
  title: string;
  purpose: string;
  usedFor: string[];
  howItWorks: string[];
}

export const INVENTORY_TAB_PREVENTS: Record<string, string[]> = {
  inventory: ['Selling items that are not in stock', 'Wrong prices or missing product details'],
  'low-stock': ['Running out of fast-selling items', 'Lost sales from empty shelves'],
  'near-expiry': ['Expired products reaching customers', 'Wastage and write-offs'],
  'stock-out-history': ['Unexplained stock differences', 'Untracked damage, theft or wastage'],
  'slow-moving': ['Cash stuck in items that do not sell', 'Re-ordering stock you already have too much of'],
  'customer-returns': ['Stock and sales totals going out of sync after a return', 'Refund mistakes'],
  'daily-stock': ['Selling expired fresh items', 'Mixing old and new batches'],
  'daily-close': ['Leftover fresh stock going unrecorded', 'Expired stock carried into the next day'],
  'daily-report': ['Day-end stock mismatches going unnoticed', 'Missing records for audits'],
};

export const INVENTORY_TAB_INFO: Record<string, TabInfo> = {
  inventory: {
    title: 'Inventory',
    purpose: 'The main list of every product you sell, with its price, stock, category and expiry.',
    usedFor: ['Adding, editing and deleting items and batches', 'Checking current stock at a glance', 'Bulk upload, Excel export and barcode labels'],
    howItWorks: ['Use Add Item to create a product, or Bulk Upload with the template.', 'Stock goes down automatically when bills are paid.', 'Search and filter by category to find items quickly.'],
  },
  'low-stock': {
    title: 'Low Stock Alerts',
    purpose: 'Shows items whose stock has fallen to or below their low-stock level.',
    usedFor: ['Knowing what to reorder before you run out', 'Prioritising purchases'],
    howItWorks: ['Each item has its own low-stock threshold.', 'The badge on the tab shows how many items need attention.', 'Items disappear from the list once restocked.'],
  },
  'near-expiry': {
    title: 'Near Expiry',
    purpose: 'Lists items that are expired or will expire within your warning window.',
    usedFor: ['Selling or discounting stock before it expires', 'Reducing wastage'],
    howItWorks: ['Set an expiry date on an item or batch.', 'Items inside the warning window appear here with days left.', 'Expired stock can be removed through Stock Out.'],
  },
  'stock-out-history': {
    title: 'Stock Out History',
    purpose: 'A record of every time stock was removed manually, with the reason.',
    usedFor: ['Auditing damage, expiry, theft or return-to-supplier removals', 'Explaining differences between counted and expected stock'],
    howItWorks: ['Each entry shows the item, quantity, reason and date.', 'Entries are history only and cannot be edited.'],
  },
  'slow-moving': {
    title: 'Dead / Slow-Moving Stock',
    purpose: 'Shows items that are in stock but have not sold for 30, 60 or 90 days.',
    usedFor: ['Finding stock that is tying up money', 'Planning discounts, bundles or clearance', 'Deciding what not to reorder'],
    howItWorks: ['Pick 30, 60 or 90 days to change the window.', 'Search by item, brand or category.', 'Days Without Sales counts from the last sale, or from when the item was created if it never sold.'],
  },
  'customer-returns': {
    title: 'Customer Returns',
    purpose: 'Where you review and process items customers bring back.',
    usedFor: ['Recording returned items and the reason', 'Refunding to cash, wallet or another mode', 'Keeping stock correct after a return'],
    howItWorks: ['Find the order and choose the returned lines.', 'Pick a reason and refund mode.', 'Returned stock and totals update automatically.'],
  },
  'daily-stock': {
    title: 'Daily Stock',
    purpose: 'Tracks fresh items in batches, each with its own received time and expiry.',
    usedFor: ['Enrolling fresh products with opening stock', 'Receiving each delivery as a separate batch', 'Seeing what is usable, expiring today or expired'],
    howItWorks: ['Enroll Item sets the opening stock and expiry.', 'Receive Stock adds a new batch.', 'Sales use the earliest-expiring usable batch first; expired stock cannot be sold.'],
  },
  'daily-close': {
    title: 'Daily Close',
    purpose: 'End-of-day review of leftover fresh stock.',
    usedFor: ['Recording waste, returns to supplier or count corrections', 'Carrying unexpired stock to the next day'],
    howItWorks: ['Choose an action, quantity and reason for each batch.', 'Review Daily Close shows a summary before saving.', 'Carry forward never extends the expiry. Returns do not register cash automatically.'],
  },
  'daily-report': {
    title: 'Daily Report',
    purpose: 'A per-day summary of fresh stock movement.',
    usedFor: ['Seeing opening, received, sold and closing stock', 'Printing or exporting the day to Excel'],
    howItWorks: ['Choose a business date.', 'Use Print or Export Excel to share the report.'],
  },
};
