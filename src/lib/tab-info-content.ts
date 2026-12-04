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

export const ACCOUNTANCY_TAB_INFO: Record<string, TabInfo> = {
  'operational-expenses': {
    title: 'Operational Expenses',
    purpose: 'Day-to-day business costs such as rent, electricity, salaries and transport.',
    usedFor: ['Recording expenses by category, payee and GST', 'Tracking recurring costs and reimbursements', 'Feeding the P&L Statement and Balance Sheet'],
    howItWorks: ['Click Add Expense, pick a category and enter the amount and GST.', 'Tick Has GST bill when the bill carries GST, and Recurring for costs that repeat.', 'Search the list or export the period to Excel. Saved on this device (IndexedDB).'],
  },
  'inventory-expenses': {
    title: 'Inventory Expenses',
    purpose: 'Purchases of medicines and stock bought from your vendors.',
    usedFor: ['Recording stock bought from vendors with its GST', 'Tracking what is still owed to each vendor'],
    howItWorks: ['Each purchase shows the vendor, amount, GST and payment status.', 'Unpaid amounts appear in Vendors as dues.', 'Saved on this device (IndexedDB).'],
  },
  vendors: {
    title: 'Vendors',
    purpose: 'Every supplier you have bought from or paid, with total spend and dues.',
    usedFor: ['Checking total spend and outstanding dues per vendor', 'Recording payments that settle vendor dues', 'Reviewing settlement history'],
    howItWorks: ['Summary cards show total and active vendors, total spent, total dues and vendors with dues.', 'Open a vendor to see its transactions with total, paid and outstanding amounts.', 'Record a settlement to reduce dues; past settlements stay in Vendor Settlement History.'],
  },
  pnl: {
    title: 'P&L Statement',
    purpose: 'Shows sales, cost, expenses and profit for the period you choose.',
    usedFor: ['Checking whether the store made a profit', 'Reviewing expenses by vendor', 'Sharing the statement with your accountant'],
    howItWorks: ['Sales are shown ex-GST, less customer returns, giving net revenue.', 'Less the cost of medicines sold gives gross profit; less operating expenses gives net profit.', 'A warning appears when expenses are higher than net revenue. Export to Excel from the screen.'],
  },
  'balance-sheet': {
    title: 'Balance Sheet',
    purpose: 'A snapshot of what the business holds, what it owes and its net position.',
    usedFor: ['Reviewing assets, liabilities and equity', 'Sharing a position statement with your accountant'],
    howItWorks: ['Choose the period or date from the filter at the top.', 'Figures come from your bills, purchases, expenses and vendor dues on this device.', 'Export to Excel from the screen.'],
  },
  'gst-reports': {
    title: 'GST Reports',
    purpose: 'GST returns and registers for the chosen period, in one place.',
    usedFor: ['Preparing GSTR-1 and GSTR-3B figures', 'Reviewing the HSN summary and sales, credit and purchase registers', 'Matching purchases, reversing ITC and marking returns as filed'],
    howItWorks: ['Tabs: Summary, GSTR-1, GSTR-3B, HSN summary, Sales register, Credit notes, Purchase register, Debit notes, GSTR-2B, ITC reversal, Filing history and Checks.', 'Report tabs can be exported to Excel.', 'Checks flags missing or inconsistent data before you file.'],
  },
  'debit-notes': {
    title: 'Debit Notes & Purchase Returns',
    purpose: 'Records goods you send back to a vendor.',
    usedFor: ['Recording purchase returns', 'Reducing input GST and the amount you owe the vendor', 'Printing a debit note for the vendor'],
    howItWorks: ['Create the debit note in the Debit notes tab and print it.', 'GST comes off input credit; the value reduces what you owe the vendor, except any refund received now.', 'Cash, payables and purchase totals update from the note.'],
  },
  gstr2b: {
    title: 'GSTR-2B Matching',
    purpose: 'Compares the GSTR-2B file from the GST portal with your purchase register.',
    usedFor: ['Finding purchases the supplier has not filed', 'Claiming only matched input credit'],
    howItWorks: ['Import the GSTR-2B file in the GSTR-2B tab.', 'Purchases are matched against your purchase register.', 'Unmatched lines are listed so you can follow up with the vendor.'],
  },
  'itc-reversal': {
    title: 'ITC Reversal',
    purpose: 'Calculates input tax credit (ITC) that must be reversed for exempt or nil-rated turnover.',
    usedFor: ['Working out Rule 42 and Rule 43 reversals', 'Seeing the ITC left after reversal for GSTR-3B'],
    howItWorks: ['Shows eligible ITC, total turnover and the exempt share.', 'Shows the Rule 42 reversal, the monthly Rule 43 reversal on capital goods and the total to reverse.', 'Figures update with the selected period.'],
  },
  'filing-history': {
    title: 'Filing History',
    purpose: 'Records which GST periods have been filed and locks them against changes.',
    usedFor: ['Keeping a record of filed returns', 'Preventing changes to a period that is already filed'],
    howItWorks: ['Click Mark as filed once you have filed the period on the portal.', 'A filed period is locked, so its figures cannot be changed from the accounts.', 'Filing records are stored on this device (IndexedDB).'],
  },
};
