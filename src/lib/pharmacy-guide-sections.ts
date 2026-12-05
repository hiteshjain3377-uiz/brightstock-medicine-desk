import { LayoutDashboard, BarChart3, ShoppingCart, Package, ClipboardList, Pill, CalendarClock, AlertTriangle, PackageMinus, PackagePlus, Hourglass, FileText, Search, Receipt, Scale, Wallet, Sparkles } from "lucide-react";
import type { GuideSection } from "./guide-sections";
import { dailyFreshStockKnowledge } from "./daily-fresh-stock-knowledge";
import { findSettingsModuleKnowledge } from "./settings-module-knowledge";

const moduleGuideSteps = (id: string): string[] => {
  const mod = findSettingsModuleKnowledge(id);
  return mod ? [...mod.setup, ...mod.usage] : [];
};

/** MEDIco pharmacy feature guides shown first in Help & Guide. */
export const pharmacyGuideSections: GuideSection[] = [
  {
    id: "daily-fresh-stock", title: dailyFreshStockKnowledge.title, icon: CalendarClock,
    description: "Batch-wise daily receiving, closing counts and stock reports.",
    subGuides: [
      { tab: "What It Is", steps: dailyFreshStockKnowledge.overview },
      { tab: "Set Up", steps: dailyFreshStockKnowledge.setup },
      { tab: "Daily Stock & Close", steps: dailyFreshStockKnowledge.usage },
      { tab: "Reading the Report", steps: dailyFreshStockKnowledge.reportColumns },
      { tab: "Important Notes", steps: dailyFreshStockKnowledge.notes },
      { tab: "Common Questions", steps: dailyFreshStockKnowledge.faq.map((f) => `${f.q} ${f.a}`) },
    ],
    tips: dailyFreshStockKnowledge.tips,
  },
  {
    id: "dashboard", title: "Dashboard", icon: LayoutDashboard,
    description: "Today's pharmacy sales, bills and average bill value at a glance.",
    subGuides: [
      { tab: "Overview", steps: [
        "Open Dashboard from the sidebar — it is your home screen.",
        "Sales Today shows today's total billed amount.",
        "Bills shows how many bills were completed today.",
        "Average Bill Value shows the typical amount per bill.",
        "Use the charts to compare sales across days and spot top-selling medicines.",
      ] },
    ],
    tips: ["Check the dashboard at opening and closing to track the day's business."],
  },
  {
    id: "analytics", title: "Analytics", icon: BarChart3,
    description: "Sales trends, top medicines and top manufacturers for your pharmacy.",
    subGuides: [
      { tab: "Sales Reports", steps: [
        "Open Analytics and pick a date range under the heading.",
        "Review revenue, bills and average bill value for the period.",
        "See top-selling medicines and categories.",
      ] },
      { tab: "Top Manufacturers", steps: [
        "The Top Manufacturers / Brands chart shows which companies drive your sales.",
        "Sales are grouped by the Manufacturer saved on each medicine.",
        "Medicines without a manufacturer are grouped separately — fill it in Inventory for accurate reports.",
      ] },
    ],
  },
  {
    id: "pos", title: "POS / Billing", icon: ShoppingCart,
    description: "Bill medicines quickly by search or barcode, with strips, loose tablets and batch-wise pricing.",
    subGuides: [
      { tab: "Make a Bill", steps: [
        "Open POS — the cursor starts in the medicine search bar.",
        "Just start typing anywhere on the page; letters go straight into the search bar.",
        "Click a medicine card or scan its barcode to add it to the cart.",
        "Pick a pack option such as Strip of 10 or Loose Tablet when the medicine has packing set up.",
        "Tap the quantity number to type an exact quantity, then press Enter.",
        "Add customer phone/name if needed, choose payment mode and press Pay.",
      ] },
      { tab: "Batches & Expiry", steps: [
        "Stock is sold First-Expiry-First-Out (FEFO): the batch expiring soonest is used first.",
        "Expired, inactive or quarantined batches are never sold.",
        "If batches have different MRPs, the cart splits the line per batch price automatically.",
        "The receipt records which batch each unit came from.",
      ] },
      { tab: "Substitutes & Medicine Info", steps: [
        "If a searched medicine is out of stock, POS suggests substitutes only when they are in stock.",
        "Tap the info option to see composition, uses, side effects and related data.",
        "Missing details show as 'Data Not Found'.",
        "The pharmacist must confirm before a substitute is added.",
      ] },
      { tab: "GST, Round-off & Discounts", steps: [
        "Choose GST inclusive or exclusive per bill; the default comes from Settings.",
        "Optional grand total round-off can be turned on in Settings.",
        "Apply coupons, membership discounts or a bargain price on a line when allowed.",
      ] },
    ],
    tips: ["Batch-price bills need an internet connection to save."],
  },
  {
    id: "add-medicine", title: "Add Medicine", icon: Pill,
    description: "Add new medicines with name suggestions, category, packing, batch and expiry.",
    subGuides: [
      { tab: "Add a Medicine", steps: [
        "Go to Inventory → Add Medicine.",
        "Type the Medicine Name — suggestions appear from the built-in medicine list.",
        "Choose a category from the 21 default pharmacy categories (or your own).",
        "Fill price, unit (Pieces, Pair, Pack, Others), Manufacturer and Rack / Location.",
        "Batch Number and Expiry Date are required; MFG Date is optional.",
        "Set packing (e.g. strip of 10) and opening stock in the Packing & stock section.",
        "Optionally set a Minimum Stock and its unit for low-stock alerts.",
      ] },
      { tab: "Add Many at Once", steps: [
        "Click 'Add another medicine' to add more forms on the same screen.",
        "Each medicine has its own packing, stock, batch and expiry fields.",
        "Save all together once every form is complete.",
      ] },
    ],
    tips: ["Existing medicine? Use Add Stock instead of creating a duplicate row."],
  },
  {
    id: "inventory", title: "Inventory Management", icon: Package,
    description: "View medicines with stock, manufacturer and rack, and manage availability.",
    subGuides: [
      { tab: "Medicine List", steps: [
        "The table shows Medicine Name, Category, Price, Stock, Manufacturer and Rack.",
        "Expand a medicine to see its batches with expiry, MRP and stock.",
        "Search or filter by category to find medicines fast.",
        "Availability cannot be turned on while stock is 0 — add stock first.",
      ] },
      { tab: "Import / Export", steps: [
        "Use Excel import to add many medicines with batch and expiry details.",
        "Export your inventory to Excel for backups or audits.",
      ] },
    ],
  },
  {
    id: "add-stock", title: "Add Stock (Restock)", icon: PackagePlus,
    description: "Receive new stock into an existing medicine as a new or matching batch.",
    subGuides: [
      { tab: "How to Restock", steps: [
        "In Inventory, click Add Stock on the medicine row.",
        "Enter Batch Number, Expiry Date and optional MFG Date.",
        "Enter quantity, MRP, purchase rate and supplier.",
        "Same batch, expiry and MRP merges into the existing batch.",
        "A different MRP or expiry for the same batch asks for confirmation and is kept separate.",
      ] },
    ],
  },
  {
    id: "near-expiry", title: "Near Expiry", icon: CalendarClock,
    description: "See batches expiring within 15, 30, 60 or 90 days, and expired batches.",
    subGuides: [
      { tab: "Use It", steps: [
        "Open Inventory → Near Expiry.",
        "Choose 15, 30, 60 or 90 days to change the alert window.",
        "Each row shows the medicine, batch, expiry date and remaining stock.",
        "Sell near-expiry stock first or return it to the supplier; remove expired stock with Stock Out.",
      ] },
    ],
  },
  {
    id: "low-stock", title: "Low Stock", icon: AlertTriangle,
    description: "Medicines at or below their minimum stock level.",
    subGuides: [
      { tab: "Set Up & Use", steps: [
        "Set Minimum Stock and its unit while adding or editing a medicine.",
        "Medicines without their own minimum use the store's default threshold.",
        "Open Inventory → Low Stock to see what needs reordering.",
        "Only sellable stock counts — expired batches do not hide a shortage.",
      ] },
    ],
  },
  {
    id: "stock-out", title: "Batch Stock Out", icon: PackageMinus,
    description: "Remove stock from a specific batch with a reason, recorded in history.",
    subGuides: [
      { tab: "Remove Stock", steps: [
        "Click Stock Out on a medicine and pick the batch.",
        "Enter the quantity in whole units and choose a reason (expired, damaged, return to supplier, etc.).",
        "Only admins can confirm; every stock-out is saved in Stock Out History.",
        "Print a stock-out slip if needed — it includes your drug license number.",
      ] },
    ],
  },
  {
    id: "dead-stock", title: "Dead / Slow-Moving Stock", icon: Hourglass,
    description: "Medicines with no sales in the last 30, 60 or 90 days.",
    subGuides: [
      { tab: "Use It", steps: [
        "Open Inventory → Dead / Slow-Moving Stock.",
        "Choose 30, 60 or 90 days and search by medicine.",
        "Use the list to plan discounts, returns or stop reordering.",
      ] },
    ],
  },
  {
    id: "orders", title: "Bills", icon: ClipboardList,
    description: "Find, view, reprint, share and correct past bills.",
    subGuides: [
      { tab: "Manage Bills", steps: [
        "Open Bills from the sidebar to see all past bills.",
        "Filter by date, payment mode or search by bill number / customer.",
        "Open a bill to reprint it or share it on WhatsApp.",
        "Correct a wrong payment mode (cash, UPI, card) without changing the bill amount.",
        "Deleting a bill needs your password and is kept in the deletion history.",
      ] },
    ],
  },
  {
    id: "drug-license", title: "Drug License Number", icon: FileText,
    description: "Show your drug license number on receipts, digital bills and slips.",
    subGuides: [
      { tab: "Set Up", steps: [
        "Go to Settings → General and enter your Drug License Number.",
        "Save — it now appears on printed receipts, digital bills and stock-out slips.",
      ] },
    ],
  },
  {
    id: "purchase-tax", title: "Purchases, Batches & Tax Mode", icon: Receipt,
    description: "Tax mode, HSN, expiry and batch rules for the medicines you buy and sell.",
    subGuides: [
      { tab: "Tax Mode", steps: [
        "New medicines and new purchases use GST Inclusive by default: the price you enter already contains GST.",
        "Switch to Exclusive in the Add Medicine or purchase form when the supplier bills GST on top of the price.",
        "The default can be changed in Settings → Modules → GST Pricing Inclusive/Exclusive.",
        "Medicines saved before a change keep their existing tax mode; their prices and history are not rewritten.",
      ] },
      { tab: "HSN Code", steps: [
        "HSN is required when adding a medicine.",
        "Enter the HSN code shown on the supplier's invoice.",
        "HSN codes feed the HSN summary in GST Reports.",
      ] },
      { tab: "Expiry & Batches", steps: [
        "Every batch needs a batch number and an expiry date.",
        "Expired batches are never sold in POS and appear in Near Expiry.",
        "Receiving the same batch, expiry and MRP again merges into the existing batch.",
      ] },
      { tab: "Purchases & Accounts", steps: [
        "Each purchase from a vendor is recorded in Inventory Expenses with its GST.",
        "Goods sent back to a vendor are recorded as debit notes in GST Reports.",
        "Accounts data is stored on this device; any schema change is added only as a file in supabase/migrations/.",
      ] },
    ],
    tips: ["Check the tax mode and HSN on the supplier invoice before you save the purchase."],
  },
  {
    id: "medicine-search", title: "Medicine Name Suggestions", icon: Search,
    description: "Built-in list of 3 lakh+ medicine names for faster entry.",
    subGuides: [
      { tab: "How It Works", steps: [
        "Start typing a medicine name in Add Medicine to see suggestions.",
        "Suggestions are reference names only — they never add stock.",
        "Picking a medicine you saved before fills its stable details, not stock or batch dates.",
      ] },
    ],
  },
  {
    id: "unique-items", title: "Unique Items", icon: Sparkles,
    description: "Add, list, filter, and export distinct items/SKUs with batch and HSN details.",
    subGuides: [
      { tab: "Add & List Unique Items", steps: moduleGuideSteps("unique item") },
    ],
  },
  {
    id: "expenses", title: "Expenses & Vendors", icon: Wallet,
    description: "Record operational expenses, inventory purchases, stock items, and vendor dues.",
    subGuides: [
      { tab: "Expenses & Vendors", steps: moduleGuideSteps("expenses") },
    ],
  },
  {
    id: "balance-sheet", title: "Balance Sheet", icon: Scale,
    description: "Assets, liabilities, and equity snapshot with period filter and export.",
    subGuides: [
      { tab: "Balance Sheet", steps: moduleGuideSteps("balance sheet") },
    ],
  },
  {
    id: "gst-reports", title: "GST Reports", icon: FileText,
    description: "GSTR-1, GSTR-3B, and HSN summary reports with period filter and export.",
    subGuides: [
      { tab: "GST Reports", steps: moduleGuideSteps("gst report") },
    ],
  },
  {
    id: "pnl-statement", title: "Profit & Loss (P&L)", icon: BarChart3,
    description: "Revenue, COGS, gross margin, operating expenses, and net profit.",
    subGuides: [
      { tab: "Profit & Loss", steps: moduleGuideSteps("profit and loss") },
    ],
  },
  {
    id: "purchase-returns", title: "Purchase Returns (Debit Notes)", icon: PackageMinus,
    description: "Return goods to suppliers with automatic batch stock and ITC reversal.",
    subGuides: [
      { tab: "Purchase Returns", steps: moduleGuideSteps("purchase return") },
    ],
  },
  {
    id: "gstr-2b", title: "GSTR-2B Reconciliation", icon: Receipt,
    description: "Match vendor purchases against the GST portal's GSTR-2B statement.",
    subGuides: [
      { tab: "GSTR-2B Matching", steps: moduleGuideSteps("gstr 2b") },
    ],
  },
  {
    id: "itc-reversal", title: "ITC Reversal", icon: AlertTriangle,
    description: "Calculate Rule 42 and Rule 43 Input Tax Credit reversals for GSTR-3B.",
    subGuides: [
      { tab: "ITC Reversal", steps: moduleGuideSteps("itc reversal") },
    ],
  },
];
