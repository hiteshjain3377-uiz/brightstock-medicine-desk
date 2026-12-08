// Deep, hand-written knowledge base for the Bisionn Assistant.
// 100% deterministic: no AI, no external calls. Each entry is matched by the
// typo-tolerant KnowledgeBaseMatcher through its keywords.
import { dailyFreshStockKnowledge } from "./daily-fresh-stock-knowledge";
import { INVENTORY_TAB_INFO, INVENTORY_TAB_PREVENTS, ACCOUNTANCY_TAB_INFO } from "./tab-info-content";
import { smartKnowledge } from "./assistant-smart-knowledge";
import { medicoKnowledge } from "./assistant-medico-knowledge";
import { medicoExpandedKnowledge } from "./assistant-medico-expanded-knowledge";
import { medicoGuideKnowledge } from "./assistant-medico-guide-knowledge";
import { medicoBatchKnowledge } from "./assistant-medico-batch-knowledge";
import { gstLawKnowledge } from "./assistant-gst-law-knowledge";
import { deletedOrdersKnowledge } from "./assistant-deleted-orders-knowledge";

const inventoryTabAnswer = (key: string): string => {
  const i = INVENTORY_TAB_INFO[key];
  const avoid = INVENTORY_TAB_PREVENTS[key] ?? [];
  return [
    `**${i.title}**`,
    i.purpose,
    `**Used for:**\n${i.usedFor.map((s) => `• ${s}`).join("\n")}`,
    `**How it works:**\n${i.howItWorks.map((s) => `• ${s}`).join("\n")}`,
    avoid.length ? `**Helps you avoid:**\n${avoid.map((s) => `• ${s}`).join("\n")}` : "",
  ].filter(Boolean).join("\n\n");
};

export interface DeepKnowledgeEntry {
  id: string;
  title: string;
  keywords: string[];
  suggestedQuestion: string;
  answer: string;
}

const accountancyKnowledge: DeepKnowledgeEntry[] = ([
  ["operational-expenses", ["operational expenses", "add expense", "expense entry", "expenses tab", "rent expense", "recurring expense", "reimbursable expense"]],
  ["inventory-expenses", ["inventory expenses", "purchase entry", "stock purchase", "vendor purchase", "purchases tab"]],
  ["vendors", ["vendors", "vendor", "vendor dues", "supplier dues", "vendor settlement", "pay vendor", "settle vendor"]],
  ["pnl", ["p&l", "pnl", "p and l", "profit and loss", "profit & loss", "net profit", "gross profit", "pnl statement", "p&l statement"]],
  ["balance-sheet", ["balance sheet", "assets and liabilities", "net worth", "net position"]],
  ["gst-reports", ["gst reports", "gst report tab", "gstr-1", "gstr1", "gstr-3b", "gstr3b", "gst filing", "hsn summary", "gst checks"]],
  ["debit-notes", ["debit note", "debit notes", "purchase return", "purchase returns", "return to vendor", "vendor return"]],
  ["gstr2b", ["gstr-2b", "gstr2b", "gstr 2b", "2b import", "itc matching"]],
  ["itc-reversal", ["itc reversal", "input tax credit reversal", "rule 42", "rule 43"]],
  ["filing-history", ["filing history", "mark as filed", "mark filed", "period lock", "lock period", "locked period", "filed returns"]],
] as [string, string[]][]).map(([key, keywords]): DeepKnowledgeEntry => {
  const i = ACCOUNTANCY_TAB_INFO[key];
  return {
    id: `accountancy-tab-${key}`,
    title: i.title,
    keywords,
    suggestedQuestion: `What is the ${i.title} tab?`,
    answer: [
      `**${i.title}**`,
      i.purpose,
      `**Used for:**\n${i.usedFor.map((s) => `• ${s}`).join("\n")}`,
      `**How it works:**\n${i.howItWorks.map((s) => `• ${s}`).join("\n")}`,
    ].join("\n\n"),
  };
});

export const deepKnowledge: DeepKnowledgeEntry[] = [
  {
    id: "inventory-sub-tabs", title: "Inventory Sub-Tabs",
    keywords: ["inventory tabs", "inventory sub tabs", "inventory sub-tabs", "sub tabs", "what are the inventory tabs", "info button", "tab info", "inventory tab meaning", "what is each tab for"],
    suggestedQuestion: "What is each Inventory sub-tab for?",
    answer: `**Inventory Sub-Tabs**\n\n${Object.values(INVENTORY_TAB_INFO).map((i) => `• **${i.title}** – ${i.purpose}`).join("\n")}\n\n💡 Tap the info (i) button beside the tabs for details on the tab you are viewing, or ask me about any tab by name.`,
  },
  ...([
    ["inventory", ["inventory tab", "what is the inventory tab", "main inventory list"]],
    ["low-stock", ["low stock tab", "low stock alerts", "what is low stock tab"]],
    ["near-expiry", ["near expiry tab", "what is near expiry tab", "expiry window"]],
    ["stock-out-history", ["stock out history", "stock out history tab", "stock removal record"]],
    ["slow-moving", ["slow moving stock tab", "dead stock tab", "dead slow moving stock", "days without sales"]],
    ["customer-returns", ["customer returns tab", "process a return tab", "returned items tab"]],
    ["daily-stock", ["daily stock tab", "what is daily stock tab", "enroll item", "receive stock"]],
    ["daily-close", ["daily close tab", "what is daily close", "end of day fresh stock"]],
    ["daily-report", ["daily report tab", "what is daily report", "fresh stock report"]],
  ] as [string, string[]][]).map(([key, keywords]): DeepKnowledgeEntry => ({
    id: `inventory-tab-${key}`,
    title: INVENTORY_TAB_INFO[key].title,
    keywords,
    suggestedQuestion: `What is the ${INVENTORY_TAB_INFO[key].title} tab?`,
    answer: inventoryTabAnswer(key),
  })),
  {
    id: "daily-fresh-stock", title: dailyFreshStockKnowledge.title,
    keywords: ["daily fresh stock", "daily stock", "daily close", "daily report", "carry forward", "physical count correction", "enable daily fresh stock", "track medicine", "fresh stock", "supplier return", "waste write off", "count correction", "how to close the day", "daily fresh stock report", "batch stock changed", "daily fresh stock settings"],
    suggestedQuestion: "How do I use Daily Fresh Stock?",
    answer: [
      "**MEDIco Daily Fresh Stock**",
      ...dailyFreshStockKnowledge.overview,
      "**Set up**\n" + dailyFreshStockKnowledge.setup.map((s) => `• ${s}`).join("\n"),
      "**Using it every day**\n" + dailyFreshStockKnowledge.usage.map((s) => `• ${s}`).join("\n"),
      "**Report columns**\n" + dailyFreshStockKnowledge.reportColumns.map((s) => `• ${s}`).join("\n"),
      "**Good to know**\n" + dailyFreshStockKnowledge.notes.map((s) => `• ${s}`).join("\n"),
      "**Tips**\n" + dailyFreshStockKnowledge.tips.map((s) => `• ${s}`).join("\n"),
    ].join("\n\n"),
  },
  ...dailyFreshStockKnowledge.faq.map((f, i): DeepKnowledgeEntry => ({
    id: `daily-fresh-stock-faq-${i}`,
    title: `Daily Fresh Stock: ${f.q}`,
    keywords: [f.q.toLowerCase().replace(/[?]/g, ""), ...f.q.toLowerCase().replace(/[?]/g, "").split(" ").filter((w) => w.length > 4).map((w) => `daily fresh stock ${w}`)],
    suggestedQuestion: f.q,
    answer: `**${f.q}**\n\n${f.a}`,
  })),
  {
    id: "about-software",
    title: "About MEDIco",
    keywords: [
      "xpndly", "what is xpndly", "about xpndly", "about software", "what is this software", "what can this software do",
      "what is bisionn", "about bisionn", "what is medico", "about medico", "features overview", "all features",
      "software overview", "what does this app do", "tell me about the software", "full feature list",
      "what is this software all about", "what is this software about", "what is this software", "what is this app", "what is this app about",
      "what is this", "about this software", "about this app", "explain the software", "explain this software", "software all about",
      "what is this all about", "what is this system", "what is this pharmacy software", "everything about the software", "all modules",
      "list of modules", "what modules are there", "what can i do here", "what does it do", "software", "app overview",
      "purpose", "which purpose it will solve", "what purpose does it solve", "what is the purpose", "purpose of this software",
      "purpose of this app", "what problem does it solve", "which problem it solve", "why use this software", "why should i use this",
      "use of this software", "what is the use of this", "what is it used for", "what is this used for", "benefit of this software",
      "benefits of this software", "what are the benefits", "how will it help me", "how does it help my store", "how can it help me",
      "what is this for", "who is this for", "what it will do", "what will it do", "what can it do", "what all it can do",
      "what is medico software", "tell me everything", "explain everything", "everything about medico", "everything about this app",
      "what is this software used for", "what does medico do", "what is the use of medico",
    ],
    suggestedQuestion: "What is MEDIco and what can it do?",
    answer: `**About MEDIco (by Bisionn)**\n\nMEDIco is an all-in-one pharmacy / retail management software: billing, inventory, customers, reports and growth tools in one place.\n\n**Core modules:**\n• **Dashboard & Analytics** – sales today, bills, average bill, top medicines and manufacturers\n• **POS / Billing** – search or barcode scan, strips & loose tablets, FEFO batch selling, GST, discounts\n• **Inventory** – add medicine, restock, near expiry, low stock, batch stock-out, dead stock, Excel import/export\n• **Bills** – reprint, share on WhatsApp, correct payment mode, deletion history\n• **Customers & Dues (Khata)** – customer profiles, pending dues, reminders\n• **Cash Register & Counters** – opening balance, cash in/out, closing reconciliation\n• **Accountancy** – operational and inventory expenses, vendors and dues, P&L Statement, Balance Sheet and GST Reports (GSTR-1, GSTR-3B, HSN, debit notes, GSTR-2B matching, ITC reversal, filing history)\n• **Promotions** – promo codes, milestones, combos, bargain price\n• **Add-ons** – WhatsApp Bill, Virtual Wallet, Loyalty Card / Stamps, Membership (Bronze/Silver/Gold)\n• **Settings** – store info, GST, printers, receipt options, shared links, logged-in devices, multi-store\n• **Help & Guide + this Assistant** – step-by-step guides and live store data\n\n**Plans:** Starter, Pro and Local (Desktop). Ask *"Show my subscription status"* for live pricing.\n\n💡 Ask me about any module by name, e.g. *"How does FEFO work?"* or *"How to restock?"*.`,
  },
  {
    id: "getting-started",
    title: "Getting Started Checklist",
    keywords: [
      "getting started", "get started", "start using", "first time", "new user", "new store setup", "onboarding",
      "setup checklist", "where do i start", "how to begin", "beginner", "initial setup", "first steps", "setup my store",
    ],
    suggestedQuestion: "How do I get started with my new store?",
    answer: `**Getting Started – Recommended Setup Order**\n\n1. **Settings → General** – enter store name, address, phone, logo and currency\n2. **Drug License Number** – add it in Settings → General so it prints on bills and slips\n3. **GST** – choose GST inclusive/exclusive pricing and optional round-off\n4. **Add medicines** – Inventory → Add Medicine (or bulk import via Excel). Fill batch number, expiry, price and packing\n5. **Set Minimum Stock** on fast-moving medicines for low-stock alerts\n6. **Printer** – connect a Bluetooth / RawBT printer and pick a bill format\n7. **Payments** – set your UPI ID so a payment QR can show on bills\n8. **Make a test bill** in POS to confirm everything prints correctly\n9. **Cash Register** – set today's opening balance\n10. **Staff** – share Shared Links instead of your admin password\n\n💡 Do steps 1–4 first; the rest can be done as you go.`,
  },
  {
    id: "daily-workflow",
    title: "Daily Pharmacy Workflow",
    keywords: [
      "daily routine", "daily workflow", "daily tasks", "opening routine", "closing routine", "end of day", "start of day",
      "day end", "day close", "best practice", "best practices", "daily checklist", "morning checklist", "what to check daily",
    ],
    suggestedQuestion: "What should I do every day in the software?",
    answer: `**Daily Workflow – Open to Close**\n\n**At opening:**\n• Open **Cash Register** and enter the opening balance\n• Check **Near Expiry** and **Low Stock** lists\n• Glance at the **Dashboard** for yesterday's trend\n\n**During the day:**\n• Bill through **POS** (search or scan barcode)\n• Collect pending dues from the **Dues / Khata** list\n• Receive supplier stock with **Add Stock** immediately so batches stay accurate\n\n**At closing:**\n• Count physical cash and enter **Actual Cash** in the Cash Register\n• Check any discrepancy shown and add a note\n• Review Dashboard: Sales Today, Bills, Average Bill\n\n**Weekly / monthly:**\n• Run **Dead / Slow-Moving Stock** (30/60/90 days) and plan returns or discounts\n• Remove expired batches using **Batch Stock Out**\n• Export reports to Excel for your accountant\n\n💡 Consistency is the secret: accurate batches and expiry dates make every report trustworthy.`,
  },
  {
    id: "fefo-batches",
    title: "FEFO & Batch Selling",
    keywords: [
      "fefo", "first expiry first out", "batch selling", "batch wise", "batch wise pricing", "which batch is sold",
      "batch mrp", "different mrp", "multiple batches", "batch split", "expiry first", "oldest batch", "batch logic",
      "how batches work", "batches explained",
    ],
    suggestedQuestion: "How does FEFO batch selling work?",
    answer: `**FEFO – First-Expiry-First-Out**\n\nA medicine can hold several **batches**, each with its own batch number, expiry date, MRP and stock.\n\n**How POS picks stock:**\n• The batch expiring **soonest** is sold first\n• **Expired**, inactive or quarantined batches are **never** sold\n• If batches have **different MRPs**, the cart splits the line into one line per batch price automatically\n• The receipt records which batch each unit came from\n\n**How batches are created:**\n• Add Medicine → first batch with opening stock\n• Add Stock → same batch + expiry + MRP **merges**; a different MRP or expiry for the same batch asks you to confirm and stays **separate**\n\n**Why it matters:** less expiry wastage, correct pricing per batch and a clear record of every batch received.\n\n⚠️ Bills with batch-wise prices need an internet connection to save.`,
  },
  {
    id: "strips-loose",
    title: "Strips, Packs & Loose Tablets",
    keywords: [
      "strip", "loose tablet", "sell loose", "sell single tablet", "pack option", "pack size", "packing setup",
      "strip of 10", "box of", "units per pack", "sell by strip", "sell by tablet", "pack options", "unit conversion",
      "tablet price", "per tablet price", "packaging",
    ],
    suggestedQuestion: "How do I sell strips and loose tablets?",
    answer: `**Strips, Packs & Loose Tablets**\n\n**Set up packing (Add Medicine → Packing & stock):**\n1. Choose the base unit (e.g. Tablet) and how many units are in a pack (e.g. Strip of 10)\n2. Enter opening stock — the software converts to base units internally\n3. Optionally add more **pack options** (e.g. Box of 100)\n\n**Selling in POS:**\n• Click a medicine and pick **Strip of 10** or **Loose Tablet**\n• Price per option is calculated from the pack price\n• Tap the quantity number to type an exact quantity\n\n**Stock display:** stock is shown in packs and loose units together, so you always know what is left.\n\n💡 Set packing before restocking to avoid wrong conversions.`,
  },
  {
    id: "gst-billing-deep",
    title: "GST, Round-off & Bill Totals",
    keywords: [
      "gst inclusive", "gst exclusive", "gst on bill", "gst calculation", "tax inclusive", "tax exclusive", "inclusive of gst",
      "gst rate", "taxable value", "round off total", "grand total round", "gst report", "gstin", "customer gst", "gst number",
      "gst invoice", "how is gst calculated",
    ],
    suggestedQuestion: "How is GST calculated on bills?",
    answer: `**GST on Bills**\n\n• **Inclusive pricing:** the price you enter already contains GST; the bill splits it into taxable value + GST\n• **Exclusive pricing:** GST is added on top of the price\n• The default mode comes from **Settings → GST Pricing** and can be chosen per bill in POS\n• **Round-off:** turn on optional grand-total round-off in Settings; the round-off amount is shown on the bill\n• **Customer GSTIN:** add a customer's GST number to print it on their bill (it is validated for format)\n• **Drug License Number** prints alongside on receipts\n\n**Discounts:** coupons, membership discounts and bargain price are applied before totals are finalized, and the discount breakdown is shown on the bill.\n\n💡 Keep GST mode consistent across counters to keep your reports clean.`,
  },
  {
    id: "dues-khata-deep",
    title: "Dues / Khata – Full Guide",
    keywords: [
      "khata", "dues", "due", "pending payment", "customer owes", "udhar", "credit sale", "mark as due", "collect due",
      "pay dues", "clear dues", "outstanding", "balance due", "partial payment", "pending amount", "customer credit",
      "due reminder", "dues report",
    ],
    suggestedQuestion: "How do Dues / Khata work?",
    answer: `**Dues / Khata**\n\n**Creating a due:**\n1. In POS, complete the bill and choose **Mark as Due** (or pay part now and leave the rest as due)\n2. A customer name or phone is needed so the due can be tracked\n\n**Collecting:**\n1. Open the customer's dues\n2. Enter the amount received and the payment mode (Cash, UPI, Card — split payments are supported)\n3. The balance reduces and the payment is recorded in history\n\n**Reminders:** send a WhatsApp reminder from the customer's dues using your reminder templates.\n\n**Good to know:**\n• Deleting or returning a bill reverses its related due automatically\n• Dues also show on the customer profile for a full picture\n\n💡 Collect dues weekly and send reminders for anything older than 15 days.`,
  },
  {
    id: "returns-refunds",
    title: "Customer Returns & Refunds",
    keywords: [
      "return", "customer return", "refund", "return medicine", "return bill", "sales return", "money back",
      "refund to wallet", "return item", "returns tab", "return and refund", "exchange", "credit note",
    ],
    suggestedQuestion: "How do I process a customer return?",
    answer: `**Customer Returns & Refunds**\n\n1. Open **Customer Returns** and find the original bill\n2. Select the lines and quantities being returned\n3. Choose a **reason** and a **refund mode** (for example cash, original mode or wallet credit)\n4. Confirm — returned units go back into stock (to their original batch) and the refund is recorded\n\n**Effects:**\n• Stock is restored per batch so FEFO stays correct\n• Loyalty stamps from that bill can be reverted\n• Dues linked to the bill are adjusted\n• The return appears in the Returns history\n\n⚠️ Only return what was really sold on that bill; you cannot return more than the billed quantity.`,
  },
  {
    id: "bill-delete-edit",
    title: "Edit or Delete a Bill",
    keywords: [
      "delete bill", "delete order", "remove bill", "cancel bill", "edit bill", "edit order", "wrong bill", "mistake in bill",
      "correct payment mode", "wrong payment mode", "change payment mode", "deleted bills", "deletion history", "bill deletion request",
      "undo bill", "bill correction",
    ],
    suggestedQuestion: "How do I edit or delete a bill?",
    answer: `**Editing or Deleting a Bill**\n\n**Wrong payment mode?** Open the bill and correct the mode (cash / UPI / card). The amount does not change.\n\n**Edit a bill:** open it from **Bills** and use Edit to adjust items or quantities where allowed.\n\n**Delete a bill:**\n1. Open the bill and choose Delete\n2. Enter your password to confirm\n3. Stock is returned, refunds and dues are reversed as needed\n4. The bill is saved in **Deleted Bills history** — nothing disappears silently\n\n**Staff:** staff using shared links may need to **request** deletion; the admin approves it from the deletion requests bell.\n\n💡 For product returns after a sale, use **Customer Returns** instead of deleting the bill.`,
  },
  {
    id: "cash-register-deep",
    title: "Cash Register & Reconciliation",
    keywords: [
      "cash mismatch", "cash difference", "cash short", "cash excess", "closing cash", "day close cash", "expected cash",
      "actual cash", "cash in", "cash out", "expense", "expenses", "counter expense", "cash history", "cash report",
      "business day", "drawer count", "daily cash",
    ],
    suggestedQuestion: "How do I close the day in the Cash Register?",
    answer: `**Cash Register – Opening to Closing**\n\n1. **Opening Balance:** enter the cash you start the day with\n2. **Automatic tracking:** cash, UPI, card and online sales are added as bills are made\n3. **Cash In / Cash Out:** record deposits and withdrawals with a note\n4. **Expenses:** log shop expenses by category so they reduce expected cash\n5. **Closing:** count the physical cash and enter **Actual Cash**\n6. The software shows **Expected vs Actual** and any difference\n\n**Cash History** lets you review previous days by date.\n\n**If cash does not match:**\n• Check for bills with a corrected payment mode\n• Look for unrecorded expenses or cash-outs\n• Confirm dues collected in cash were entered\n• Add a note explaining the difference\n\n💡 Do the count at the same time every day for the cleanest records.`,
  },
  {
    id: "reports-export",
    title: "Reports & Excel Export",
    keywords: [
      "export", "excel", "download report", "export inventory", "export to excel", "csv", "sales report", "gst export",
      "monthly report", "reports", "accountant report", "download data", "backup data", "import excel", "bulk import",
      "upload excel", "import medicines",
    ],
    suggestedQuestion: "How do I export reports or import medicines in bulk?",
    answer: `**Reports, Export & Import**\n\n**Reports available:**\n• **Analytics** – revenue, bills, average bill, top medicines, top manufacturers (pick any date range)\n• **Pharmacy reports** – manufacturer-wise sales, slow-moving stock\n• **Near Expiry / Low Stock / Dead Stock** lists\n• **Stock-Out History**\n• **Cash History** and discount / repeat-customer reports\n\n**Export:** use the Excel/Download option on the report or inventory page. Great for your accountant or as a backup.\n\n**Bulk import:** Inventory → Import. Use the sample columns (medicine, category, price, batch, expiry, stock…) so everything maps correctly.\n\n💡 Fill the **Manufacturer** field on medicines — manufacturer reports depend on it.`,
  },
  {
    id: "troubleshoot-billing",
    title: "Troubleshooting Billing",
    keywords: [
      "cant bill", "cannot bill", "bill not saving", "bill not saved", "unable to save bill", "pos not working", "pos error",
      "medicine not showing in pos", "medicine not found", "medicine missing in pos", "out of stock in pos", "cannot add to cart",
      "cant sell", "expired cannot sell", "item not available", "stock showing zero", "billing problem", "billing issue",
    ],
    suggestedQuestion: "Why can't I bill a medicine in POS?",
    answer: `**Troubleshooting – Medicine Not Billing**\n\nCheck these in order:\n\n1. **Stock is 0** – add stock with *Add Stock*. Availability cannot be turned on while stock is 0\n2. **Batch expired** – expired, inactive or quarantined batches are never sold. Add a fresh batch\n3. **Medicine is disabled** – enable it in Inventory\n4. **Wrong search** – search by brand name, or scan the barcode\n5. **Pack option missing** – set packing (strip / loose) on the medicine\n6. **Bill won't save** – batch-priced bills need internet; check your connection\n7. **Customer details required** – if enabled in settings, add the customer name/phone\n\nStill stuck? Raise a **Support Ticket** from the dashboard with a screenshot.`,
  },
  {
    id: "troubleshoot-printing",
    title: "Troubleshooting Printing",
    keywords: [
      "printer not working", "cant print", "cannot print", "print not coming", "bill not printing", "printer not connecting",
      "bluetooth not connecting", "printer offline", "print problem", "print issue", "blank print", "printing error", "receipt not printing",
      "thermal printer", "printer setup problem", "wrong bill size", "print size", "a4 print", "58mm", "80mm",
    ],
    suggestedQuestion: "My printer is not printing — what should I check?",
    answer: `**Troubleshooting – Printing**\n\n1. **Power & paper** – printer on, paper loaded, cover closed\n2. **Bluetooth printer** – open **Settings → Bluetooth Printer**, tap connect and allow permissions. Use Chrome/Edge on Android or desktop (browser must support Bluetooth/Serial)\n3. **RawBT (Android)** – install RawBT, pair the printer in RawBT first, then enable it in Settings → RawBT\n4. **Wrong size** – choose the right **Bill Format** (thermal 58/80mm vs A4) in Settings\n5. **Pop-up blocked** – allow pop-ups so the receipt window can open; check **Order Receipt Pop-up** setting\n6. **Blank or cut-off print** – reduce paper size setting to match your roll width\n7. **Still failing** – disconnect and reconnect the printer, then reload the page\n\n💡 The browser Print dialog always works as a fallback.`,
  },
  {
    id: "troubleshoot-login",
    title: "Troubleshooting Login & Access",
    keywords: [
      "cant login", "cannot login", "login failed", "login not working", "invalid access code", "wrong password", "forgot access code",
      "locked out", "unable to login", "session expired", "logged out", "keeps logging out", "login problem", "access denied",
      "store frozen", "store on hold", "store hold", "account frozen",
    ],
    suggestedQuestion: "I can't log in — what should I do?",
    answer: `**Troubleshooting – Login & Access**\n\n• **Wrong credentials** – login needs your **Store Access Code** and **Admin Password**; both are case-sensitive\n• **Forgot password / access code** – use *Forgot Password* on the login page and verify with the OTP sent to your registered email\n• **Store frozen** – an expired subscription freezes the store and redirects to the Subscription page. **No data is deleted**; renew and it unfreezes\n• **Store on hold** – if the platform admin placed the store on hold, contact support\n• **Logged out unexpectedly** – check **Settings → Logged-in Devices** to see and remove sessions\n• **Staff can't enter** – re-share the Shared Link and its password; changing a password revokes old access\n\n💡 Never share the admin password — use Shared Links.`,
  },
  {
    id: "offline-mode",
    title: "Offline Mode & Local Plan",
    keywords: [
      "offline", "offline mode", "no internet", "without internet", "internet down", "works offline", "sync", "syncing", "pending sync",
      "local plan", "desktop app", "local database", "data on my pc", "internet lost", "connection lost", "offline billing",
    ],
    suggestedQuestion: "Does the software work without internet?",
    answer: `**Offline Mode & Local Plan**\n\n**Cloud plans (Starter / Pro):**\n• Billing keeps working when the connection drops; changes are queued on your device and **sync automatically** when you are back online\n• An offline banner shows connection state and pending items\n• Some actions need internet — for example bills with batch-wise prices, subscription payments and WhatsApp sharing\n\n**Local plan (Desktop):**\n• Runs as a desktop app with data stored on your own PC\n• Includes POS, orders, GST billing, inventory, analytics, khata, promos\n• Cloud-only features are excluded: Scan & QR Order, Digital QR Catalog, Multi-Store, WhatsApp Bill, E-Invoice, Cloud Backup\n\n💡 Keep the app open for a minute after reconnecting so pending sync completes.`,
  },
  {
    id: "staff-roles-access",
    title: "Staff, Roles & Access Control",
    keywords: [
      "staff", "employee access", "give access to staff", "staff login", "counter staff", "cashier", "roles", "permissions",
      "who can delete", "admin only", "restrict access", "staff password", "counter password", "limit staff", "access for worker",
      "employee cash counter", "manage staff",
    ],
    suggestedQuestion: "How do I give my staff limited access?",
    answer: `**Staff Access – Safely**\n\n• **Admin** (you) uses the Store Access Code + Admin Password and sees everything\n• **Shared Links** give staff only the module you choose (Orders, Inventory, Customers, Cash Counter…), each with its own password\n• **Cash Counters** (Pro) give each cashier their own billing session and cash tracking\n• **Sensitive actions** — bill deletion, stock-out and similar — need admin confirmation\n• **Logged-in Devices** shows every active device; remove any you don't recognise\n• **Revoke instantly** by changing a link's password\n\n💡 Never hand out the admin password; create a shared link or counter login per person.`,
  },
  {
    id: "customers-loyalty-deep",
    title: "Customers, Loyalty & Retention",
    keywords: [
      "retain customers", "repeat customers", "customer retention", "grow business", "increase sales", "increase repeat", "customer lifetime",
      "customer insights", "customer history", "customer profile", "import customers", "customer list", "customer reminder", "reminder template",
      "send reminder", "customer message", "birthday wish", "marketing", "whatsapp reminder",
    ],
    suggestedQuestion: "How can I grow repeat customers?",
    answer: `**Growing Repeat Customers**\n\n**Know them:** Customers tab shows profiles, order history, spend and visit frequency; the Repeat Customers report highlights your best. You can import customers from a sheet.\n\n**Reward them:**\n• **Stamp / Loyalty Card** – every visit earns a stamp, reward on completion\n• **Membership (Bronze/Silver/Gold)** – paid tiers with auto member discount and birthday discount\n• **Virtual Wallet** – prepaid balance with recharge offers\n• **Promo codes & milestones** – discounts on higher bills\n\n**Stay in touch:** use **Reminder Templates** (with placeholders like name and amount) to send WhatsApp reminders for dues, stamps or offers.\n\n💡 Capture a phone number on every bill — loyalty, wallet and reminders all key off it.`,
  },
  {
    id: "plans-which-to-pick",
    title: "Choosing the Right Plan",
    keywords: [
      "which plan", "which plan is best", "starter vs pro", "pro vs starter", "difference between plans", "compare plans", "plan comparison",
      "what is included in starter", "what is included in pro", "should i upgrade", "upgrade plan", "downgrade", "plan features",
      "local vs cloud", "cloud vs local", "choose plan", "best plan",
    ],
    suggestedQuestion: "Which plan is right for me — Starter, Pro or Local?",
    answer: `**Choosing a Plan**\n\n**Starter (Cloud)** – best for a single pharmacy: POS, GST billing, inventory, analytics, khata, promos, cash register with 1 counter, multi-store, offline mode.\n\n**Pro (Cloud)** – everything in Starter plus multiple cash counters with counter analytics, advanced customer insights and more premium tools for busier stores.\n\n**Local (Desktop)** – data stays on your PC; ideal if you prefer local storage. Cloud-only features are excluded.\n\n**Add-ons** (WhatsApp Bill, Virtual Wallet, Loyalty Card, Membership, or the Combo Bundle) can be added to any plan.\n\n**Rule of thumb:** one counter → Starter; several billing counters or heavy customer analytics → Pro; no cloud wanted → Local.\n\n💡 Ask *"Show my subscription status"* for live prices and your expiry date. Renew a week before expiry.`,
  },
  {
    id: "security-data-safety",
    title: "Data Safety & Security",
    keywords: [
      "is my data safe", "data safety", "data security", "secure", "privacy", "backup", "cloud backup", "lose data", "data loss",
      "who can see my data", "protect data", "hacked", "unauthorized access", "suspicious login", "data protection", "recover data",
    ],
    suggestedQuestion: "Is my data safe?",
    answer: `**Data Safety**\n\n• Your store's data is kept **per store** and protected behind your access code and admin password\n• **Frozen ≠ deleted** — if a subscription lapses, the store is frozen but your data stays intact\n• **Every critical change is logged** — stock movements, stock-outs and deleted bills keep history\n• **Logged-in Devices** lets you see and remove sessions\n• **Shared Links** expose only one module, never the admin panel\n• **Cloud backup** is part of cloud plans; Local plan data lives on your own PC, so back it up yourself\n\n**If you suspect misuse:** change your admin password and access code in Settings → General, then remove unknown devices.\n\n💡 Export inventory to Excel monthly as an extra safety copy.`,
  },
  {
    id: "glossary",
    title: "Glossary of Terms",
    keywords: [
      "meaning of", "what does mean", "glossary", "terminology", "what is mrp", "what is batch", "what is fefo", "what is khata",
      "what is dead stock", "what is quarantine", "what is stock out", "what is sku", "define", "definition", "explain terms",
      "what is round off", "what is gstin", "what is rack",
    ],
    suggestedQuestion: "What do the common terms mean?",
    // (more module entries are appended below via moduleKnowledge)
    answer: `**Glossary**\n\n• **Batch** – a lot of one medicine with its own number, expiry, MRP and stock\n• **FEFO** – First-Expiry-First-Out; the soonest-expiring batch is sold first\n• **MRP** – Maximum Retail Price printed on the pack\n• **Near Expiry** – batches expiring within 15/30/60/90 days\n• **Low Stock** – stock at or below the minimum level you set\n• **Dead / Slow-moving stock** – items with no sales in 30/60/90 days\n• **Stock Out** – removing stock from a batch with a reason (expired, damaged, supplier return)\n• **Khata / Dues** – money a customer owes you\n• **Quarantined batch** – held aside and never sold\n• **Rack** – shelf or location of a medicine\n• **GSTIN** – a business's GST registration number\n• **Round-off** – rounding the grand total to a whole amount\n• **Bargain price** – a negotiated line price applied at billing where allowed\n• **Shared Link** – password-protected link giving staff one module only\n• **Frozen store** – a store paused after subscription expiry; data is kept\n• **Debit note** – a note recording goods returned to a vendor, reducing input GST and what you owe them\n• **ITC** – input tax credit, the GST you can claim back on purchases\n• **GSTR-2B** – the monthly purchase statement from the GST portal, matched against your purchase register\n• **HSN** – the code that classifies each product for GST; required when adding a medicine\n• **P&L** – profit and loss: sales less cost and expenses over a period`,
  },
  {
    id: "module-dashboard", title: "Dashboard & Analytics",
    keywords: ["dashboard", "analytics", "sales today", "average bill", "top medicines", "top manufacturers", "home screen", "dashboard cards", "dashboard explained", "what is on the dashboard"],
    suggestedQuestion: "What does the Dashboard show?",
    answer: `**Dashboard & Analytics**\n\nThe Dashboard is your store's home screen and shows how the day is going at a glance.\n\n**You can see:**\n• Sales today, number of bills and average bill value\n• Top-selling medicines and manufacturers\n• Counter-wise analytics and payment-mode split (Cash, UPI, Card)\n• Alerts for near-expiry and low-stock items\n\n**How to use it:** open it first thing each morning to compare with yesterday, and again at closing to confirm the day's totals match your Cash Register.\n\n💡 Use the date filters to look at a week, a month or a custom range.`,
  },
  {
    id: "module-pos-billing", title: "POS / Billing",
    keywords: ["pos", "billing", "point of sale", "make a bill", "create a bill", "new bill", "how to bill", "scan barcode", "barcode scan", "checkout", "cart", "complete order", "place order", "how to sell"],
    suggestedQuestion: "How do I make a bill in POS?",
    answer: `**POS / Billing**\n\n1. Open **POS** and search a medicine by name, or scan its barcode (hardware scanner or camera)\n2. Pick the pack option (e.g. **Strip of 10** or **Loose Tablet**) — stock is taken from the soonest-expiring batch (FEFO)\n3. Adjust quantity (tap the number to type it exactly)\n4. Add the customer (name / phone / GSTIN) if needed\n5. Apply a promo code, membership discount or bargain price where enabled\n6. Check subtotal, GST and the grand total (round-off if enabled)\n7. Choose payment: Cash, UPI, Card, **Split payment**, wallet, or **Mark as Due**\n8. Complete the order — the receipt window opens (if Order Receipt Pop-up is on) so you can print or share it\n\n**Good to know:**\n• Expired batches are never sold\n• A bill can be reprinted, shared or corrected later from Orders\n• The default GST mode comes from Settings → Modules → GST Pricing\n\n💡 Ask me about FEFO, GST, Dues, Bargain Price or Printing for the full details.`,
  },
  {
    id: "module-orders", title: "Orders & Bills Management",
    keywords: ["orders", "order history", "past bills", "reprint bill", "reprint receipt", "find a bill", "search bill", "share bill", "payment mode correction", "edit order", "order management", "bill history", "operations display"],
    suggestedQuestion: "How do I find, reprint or share an old bill?",
    answer: `**Orders & Bills**\n\nThe **Orders** area lists every bill with its status and payment mode.\n\n**You can:**\n• Search or filter bills by date, customer or status\n• **Reprint** a receipt in the bill format you selected\n• **Share** the bill on WhatsApp\n• **Correct the payment mode** if it was recorded wrongly\n• **Delete** a bill (with the deletion rules and history) — related dues, stock and wallet effects are reversed\n• Process a **Customer Return** against a bill\n\n💡 Even if the receipt pop-up is turned off, every saved order is always available here.`,
  },
  {
    id: "module-whatsapp-ebill", title: "WhatsApp Bill / E-Bill",
    keywords: ["whatsapp bill", "e bill", "ebill", "e-bill", "digital bill", "send bill on whatsapp", "share bill whatsapp", "bill link", "bill qr", "paperless", "electronic bill"],
    suggestedQuestion: "How does the WhatsApp Bill (e-bill) work?",
    answer: `**WhatsApp Bill (E-Bill)**\n\nWhatsApp Bill is an add-on that sends the customer a digital copy of their bill instead of (or along with) a printout.\n\n**How to use:**\n1. Make sure the **WhatsApp Bill** add-on is active for your store\n2. Complete a bill with the customer's phone number\n3. Choose **Share on WhatsApp** — a prefilled message with the bill link opens in WhatsApp\n4. Send it; the customer can open the bill on their phone\n\n**Good to know:**\n• Customers need a phone number saved on the bill\n• Sharing opens WhatsApp for you to press send — delivery is not confirmed by the software\n• You can also share any older bill from Orders\n\n💡 Ask *"Show my subscription status"* to see which add-ons are active.`,
  },
  {
    id: "module-add-medicine", title: "Add Medicine & Inventory",
    keywords: ["add medicine", "new medicine", "add item", "add product", "medicine details", "edit medicine", "inventory list", "excel import", "bulk import", "import medicines", "export inventory", "medicine suggestions", "rack", "minimum stock", "barcode label", "print barcode"],
    suggestedQuestion: "How do I add a medicine to inventory?",
    answer: `**Add Medicine & Inventory**\n\n1. Go to **Inventory → Add Medicine** (type the name — suggestions help fill details)\n2. Choose category, manufacturer and GST rate\n3. Set **packing** (base unit, pack size, extra pack options)\n4. Enter the first **batch**: batch number, expiry date, MRP / price and opening stock\n5. Optionally set **Minimum Stock** (for Low Stock alerts), rack and barcode\n6. Save\n\n**Other inventory actions:**\n• **Add Stock (Restock)** when supplier stock arrives\n• **Batch Stock Out** to remove expired / damaged stock with a reason\n• **Print barcode labels** for shelves and packs\n• **Excel import / export** for bulk work and backups\n• Review **Near Expiry**, **Low Stock**, **Dead / Slow-Moving** and **Stock-Out History** tabs\n\n💡 Accurate batch numbers and expiry dates make every report trustworthy.`,
  },
  {
    id: "module-expiry-stock-alerts", title: "Expiry & Stock Alerts",
    keywords: ["expiry alerts", "expiry alert", "expired medicines", "expiring soon", "near expiry days", "expiry window", "remove expired", "stock out expired", "expiry banner", "low stock alert", "reorder", "expiry management"],
    suggestedQuestion: "How do expiry and low-stock alerts work?",
    answer: `**Expiry & Stock Alerts**\n\n• **Near Expiry** lists batches expiring within the window you choose (15 / 30 / 60 / 90 days)\n• An **expiry banner** warns you on the dashboard when batches are close to expiry\n• **Expired** batches are never sold in POS and can be removed with **Batch Stock Out** (reason: expired)\n• **Low Stock** lists medicines at or below their Minimum Stock\n• **Dead / Slow-Moving** shows items with no sales for 30 / 60 / 90 days so you can plan returns or discounts\n• **Stock-Out History** keeps a record of every removal\n\n💡 Check Near Expiry and Low Stock at opening every day.`,
  },
  {
    id: "module-customers", title: "Customers",
    keywords: ["customers", "customer list", "customer profile", "add customer", "import customers", "customer insights", "repeat customers", "customer history", "customer visits", "customer management", "customer tab"],
    suggestedQuestion: "How do I manage customers?",
    answer: `**Customers**\n\nThe **Customers** area keeps a profile for every buyer.\n\n**You can:**\n• Add customers manually or **import** them from a file\n• See their bills, visits, pending dues and total spend\n• Use **Customer Insights** to spot repeat and high-value customers\n• Send WhatsApp **reminders** (dues, return-visit, loyalty) from saved reminder messages\n• Open their **Loyalty Card**, **Membership** and **Wallet** details\n• Record **returns** and collect **dues**\n\n**Good to know:**\n• A phone number is needed for reminders and WhatsApp sharing\n• Customers with the same name are matched carefully so dues stay with the right person\n\n💡 Ask me about Dues, Reminders, Wallet or Loyalty for step-by-step help.`,
  },
  {
    id: "module-virtual-wallet", title: "Virtual Wallet",
    keywords: ["virtual wallet", "wallet", "wallet balance", "recharge wallet", "top up wallet", "wallet recharge", "customer wallet", "wallet payment", "pay with wallet", "wallet link", "prepaid balance", "store credit"],
    suggestedQuestion: "How does the Virtual Wallet work?",
    answer: `**Virtual Wallet**\n\nThe Virtual Wallet is an add-on that lets a customer keep prepaid balance with your store.\n\n**How to use:**\n1. Make sure the **Virtual Wallet** add-on is active\n2. Open the customer and choose **Recharge Wallet**; enter the amount and how they paid\n3. At billing, choose wallet as the payment (full or part with another mode)\n4. The balance reduces and every transaction is recorded in the wallet history\n5. Share the customer's **wallet link** on WhatsApp so they can view their balance\n\n**Good to know:**\n• Returns / refunds can go back to the wallet\n• Deleting a bill reverses its wallet effect\n\n💡 Wallet balance encourages repeat visits and faster checkout.`,
  },
  {
    id: "module-loyalty-stamps", title: "Loyalty Card & Stamps",
    keywords: ["loyalty", "loyalty card", "stamp card", "stamps", "loyalty stamps", "reward", "rewards", "free item", "stamp reward", "loyalty benefits", "loyalty program", "digital loyalty card"],
    suggestedQuestion: "How does the Loyalty Card / Stamp program work?",
    answer: `**Loyalty Card & Stamps**\n\nLoyalty is an add-on that rewards repeat customers with stamps.\n\n**How it works:**\n1. Activate the **Loyalty Card** add-on and set up the stamp rules and reward\n2. Customers earn stamps on qualifying bills\n3. Each customer has a digital **Loyalty Card link** they can open on their phone and see their progress\n4. When enough stamps are collected, the reward can be redeemed on a bill\n\n**Good to know:**\n• Returning or deleting a bill reverts the stamps it earned\n• You can send loyalty reminder messages from Customers\n\n💡 Share the card link with customers right after their first bill.`,
  },
  {
    id: "module-memberships", title: "Membership Plans",
    keywords: ["membership", "memberships", "bronze", "silver", "gold", "member discount", "birthday discount", "membership card", "special discount member", "membership plans"],
    suggestedQuestion: "How do Membership plans (Bronze / Silver / Gold) work?",
    answer: `**Membership Plans**\n\nMembership is an add-on with **Bronze, Silver and Gold** plans that give members special and birthday discounts.\n\n**Set up:**\n1. Enable **Membership Plans** in Settings → Modules\n2. Open **Promotions** and set each plan's discount\n3. Optionally enter a **Min. order value** per plan (leave blank for none)\n\n**Using it:**\n• Assign a plan to a customer; they get a digital **Membership Card**\n• At billing, the member's discount applies when the item subtotal reaches that plan's minimum\n• Packing charges do not count toward the minimum\n\n💡 Ask me *"Membership minimum bill value"* for more details.`,
  },
  {
    id: "module-promotions", title: "Promotions & Promo Codes",
    keywords: ["promotions", "promotion", "promo code", "promo codes", "coupon", "coupons", "discount code", "combo", "combos", "milestone", "default promotion", "offers", "create promo", "discount offer"],
    suggestedQuestion: "How do I create promo codes and offers?",
    answer: `**Promotions**\n\nUse **Promotions** to run discounts without changing medicine prices.\n\n**Types:**\n• **Promo codes** – percentage or fixed discounts, optionally with a minimum bill value\n• **Default promotion** – applied automatically on bills\n• **Milestones / Combos** – rewards for bigger bills or bundled items\n• **Membership discounts** – per plan\n• **Bargain Price** – per-line negotiated price (enable in Settings → Modules)\n\n**Using them:** type or pick the code in POS; the discount breakdown prints on the bill.\n\n💡 Discounts are applied before the final total and GST treatment is shown.`,
  },
  {
    id: "module-counters", title: "Counters & Counter App",
    keywords: ["counter", "counters", "counter app", "counter login", "billing counter", "multiple counters", "install counter app", "counter pwa", "counter analytics", "counter limit", "counter expenses", "expenses"],
    suggestedQuestion: "What are Counters and the Counter App?",
    answer: `**Counters & Counter App**\n\nA **counter** is a billing station (for example the front desk or a second till).\n\n**What you get:**\n• A **Counter App** that can be installed on a phone, tablet or PC and opened with the counter's access\n• Counter-wise **analytics** and **cash register** reconciliation\n• **Counter Expenses** to record cash spent from the till, by category\n• Pending payments and orders per counter\n\n**Good to know:**\n• The number of counters depends on your plan\n• Counters work offline and sync when the internet returns\n\n💡 Use Shared Links so staff open only the counter they need.`,
  },
  {
    id: "module-reports", title: "Reports & Excel Export",
    keywords: ["reports", "report", "sales report", "gst report", "manufacturer report", "manufacturer sales", "repeat customers report", "discounts report", "cash history", "export to excel", "excel export", "download report", "accountant report"],
    suggestedQuestion: "Which reports are available?",
    answer: `**Reports**\n\n• **Sales & Analytics** – revenue, bills, average bill, top items\n• **Manufacturer sales** and **Dead / Slow-moving stock** (pharmacy reports)\n• **GST report** for filing and your accountant\n• **Discounts report** and **Repeat customers report**\n• **Cash history** – daily cash register results and discrepancies\n• **Daily Fresh Stock report** – opening, received, sold, closing\n• **Customer returns** and **Stock-out history**\n\n**Exporting:** most reports can be filtered by date and **exported to Excel**.\n\n💡 Export monthly for your accountant and as a safety copy.`,
  },
  {
    id: "module-settings-overview", title: "Settings Overview",
    keywords: ["settings", "settings overview", "settings tabs", "what is in settings", "store settings", "modules settings", "settings modules", "your details", "general settings", "my softwares tab", "change store name", "change logo"],
    suggestedQuestion: "What can I change in Settings?",
    answer: `**Settings Overview**\n\n• **General / Your Details** – store name, address, phone, logo, currency, Drug License, UPI ID, password and access code, **Logged-in Devices**\n• **Modules** – switches for Grand Total Round-off, GST Pricing, Bargain Price, Order Receipt Pop-up, Payment QR on Bill, Daily Fresh Stock, Membership Plans, Bluetooth Printer and RawBT Printer\n• **Bill formats** – choose the receipt layout (and KOT / bill modes where available)\n• **Shared Links** – give staff access to one module only\n• **Subscription & Add-ons** – plan, expiry and add-on status\n• **My Softwares** – manage other software products linked to your store (the *Current* one cannot be removed)\n• **Support Tickets** – raise a ticket to the support team\n\nAsk me about any module by name for its full steps.`,
  },
  {
    id: "module-printing", title: "Printing & Bill Formats",
    keywords: ["printing", "print bill", "print receipt", "bill format", "bill formats", "receipt format", "thermal printer", "58mm", "80mm", "a4 bill", "printer setup", "printer types", "choose printer", "kot", "kot bill", "label printing"],
    suggestedQuestion: "How do I set up printing and bill formats?",
    answer: `**Printing & Bill Formats**\n\n**Ways to print:**\n• **Normal browser print** – works with any printer\n• **Bluetooth Printer** – direct to a compatible thermal printer (Chrome / Edge over HTTPS)\n• **RawBT (Android)** – for Android POS devices, including supported built-in printers\n\n**Steps:**\n1. Pick the **bill format** that matches your paper (58 mm, 80 mm or full page)\n2. Connect your printer in Settings → Modules and choose **Test Print**\n3. Print any bill from POS or Orders\n\n**Also printable:** barcode / shelf labels from Inventory.\n\n**Good to know:** printer settings are saved per device; the Drug License number, GSTIN and payment QR appear on receipts when set.\n\n💡 If printing fails, the normal print window is the fallback.`,
  },
  {
    id: "module-multi-store", title: "Multi-Store & Branches",
    keywords: ["multi store", "multiple stores", "multi-store", "branches", "branch", "switch store", "another store", "second store", "store switch", "branch filter"],
    suggestedQuestion: "Can I manage more than one store?",
    answer: `**Multi-Store & Branches**\n\nIf your plan allows, you can manage more than one store.\n\n• Use **Switch Store** to move between your stores\n• Reports can be filtered by **branch**\n• Each store keeps its own inventory, customers, settings and cash register\n\n💡 Check your plan under Subscription to see how many stores it includes.`,
  },
  {
    id: "module-subscription-addons", title: "Subscription & Add-ons",
    keywords: ["subscription", "plan", "plans", "renew", "renewal", "upgrade", "add on", "add-on", "addons", "add-ons", "addon expiry", "expiry of plan", "starter plan", "pro plan", "local plan", "frozen", "pricing"],
    suggestedQuestion: "How do plans and add-ons work?",
    answer: `**Subscription & Add-ons**\n\n• Plans: **Starter**, **Pro** and **Local (Desktop)**\n• **Add-ons:** WhatsApp Bill, Virtual Wallet, Loyalty Card and Membership can be added to your plan\n• You can **renew or upgrade** from the Subscription page and see add-on expiry dates\n• If a plan lapses, the store is **frozen**, not deleted — renew to continue\n\n💡 Ask *"Show my subscription status"* to see your live plan and expiry.`,
  },
  {
    id: "module-shared-links", title: "Shared Links for Staff",
    keywords: ["shared links", "shared link", "share access", "staff link", "staff access", "give access to staff", "order link", "inventory link", "customer link", "limited access", "password protected link"],
    suggestedQuestion: "How do I give staff limited access?",
    answer: `**Shared Links**\n\nA Shared Link gives a staff member access to **one module only** (such as orders, inventory or customers), protected by its own password, so they never need your admin password.\n\n**Steps:**\n1. Go to **Settings → Shared Links**\n2. Choose the module and create the link\n3. Share the link and its password with the staff member\n4. Remove or change it any time\n\n💡 Pair this with **Logged-in Devices** to review who is signed in.`,
  },
  {
    id: "module-medicine-substitutes", title: "Medicine Substitutes in POS",
    keywords: ["substitute", "substitutes", "alternative medicine", "alternatives", "medicine not available", "out of stock alternative", "same composition", "generic alternative", "replace medicine", "suggest another medicine", "composition", "salt", "side effects", "listed uses"],
    suggestedQuestion: "What if a customer's medicine is out of stock — are there substitutes?",
    answer: `**Medicine Substitutes (POS)**\n\nWhen you search a medicine in POS that is not available, MEDIco can suggest **dataset-listed alternatives** that you actually have in stock.\n\n**How to use:**\n1. Search the medicine in POS — if no stocked match is found, the substitutes panel appears\n2. Each alternative shows whether it is **Stocked** or **Not available in this store**\n3. Open one to see prescription status, composition, listed uses, side effects, chemical / therapeutic class, plus your stock, batch, rack and expiry\n4. Tick the confirmation and add the chosen stocked substitute to the cart\n\n**Important:**\n• These are reference-data suggestions, **not verified equivalents**\n• The pharmacist must verify ingredients, strength, dosage form, release type, prescription need and patient suitability before dispensing\n• "Data Not Found" means the reference data has no value for that field\n• Loading the reference data needs an internet connection\n\n💡 Fill rack and manufacturer on your medicines so substitutes show where to find them.`,
  },
  {
    id: "module-split-payment", title: "Split Payment",
    keywords: ["split payment", "split bill payment", "part cash part upi", "pay half cash half upi", "multiple payment modes", "mixed payment", "pay partly", "two payment modes", "cash and upi", "partial cash"],
    suggestedQuestion: "How do I accept part cash and part UPI on one bill?",
    answer: `**Split Payment**\n\nSplit Payment lets one bill be paid with more than one mode, for example part **Cash** and part **UPI**, **Card** or **Wallet**.\n\n**Steps:**\n1. Complete the bill in POS and choose **Split payment**\n2. Enter the amount for each mode — the amounts must add up to the bill total\n3. Confirm; the receipt shows the combined payment label\n\n**Good to know:**\n• Reports and the Cash Register count each mode's amount separately, so cash expectations stay accurate\n• You can also use split modes when collecting dues\n• Leaving part unpaid can be recorded as a **due**\n\n💡 If cash does not match at closing, check bills whose payment split was corrected.`,
  },
  {
    id: "module-kot-bill-mode", title: "KOT / Bill Mode",
    keywords: ["kot", "kot bill", "kot mode", "kitchen order ticket", "token", "token number", "bill delay", "bill format delay", "kot and bill"],
    suggestedQuestion: "What is KOT / Bill mode?",
    answer: `**KOT / Bill Mode**\n\nSome stores want a quick **KOT / token slip** first and the full **bill** after a short delay or when payment is done.\n\n• When KOT / Bill mode is on, the available bill formats are filtered to match it\n• Token numbers can show on slips where the format supports it\n• The bill-printing delay can be handled automatically so the counter flow stays smooth\n\nFind the receipt layouts under **Settings → Bill formats**. Print any bill again later from **Orders**.\n\n💡 Pharmacies usually use the normal bill format; KOT mode is mainly for food / quick-service counters.`,
  },
  {
    id: "module-barcode-labels", title: "Barcode Labels & Scanning",
    keywords: ["barcode", "barcode label", "print barcode", "barcode sticker", "label size", "label paper", "sticker print", "label settings", "camera scanner", "scan with camera", "generate barcode", "shelf label"],
    suggestedQuestion: "How do I print barcode labels and scan with my camera?",
    answer: `**Barcode Labels & Scanning**\n\n**Print labels:**\n1. Open Inventory and choose the medicines to label\n2. Open **Print Barcode** and pick paper size, layout and which details to show (name, price, batch, expiry…)\n3. Check the live sticker preview and print\n\n**Barcode generation:** items without a barcode can get a MEDIco-generated one so every product can be scanned.\n\n**Scanning in POS:**\n• A hardware barcode scanner works like a keyboard\n• On phones / tablets use the **camera scanner** button (allow camera permission)\n\n💡 Label settings are saved, so you set the paper size once.`,
  },
  {
    id: "module-order-deletion-requests", title: "Bill Deletion Requests & History",
    keywords: ["deletion request", "deletion requests", "approve deletion", "reject deletion", "deleted orders", "deleted bill history", "staff delete bill", "deletion bell", "delete permission", "refund on delete"],
    suggestedQuestion: "How do bill deletion requests work?",
    answer: `**Bill Deletion Requests & History**\n\n• Admin can delete a bill after entering the password; staff on shared links **request** deletion instead\n• Requests appear under the **bell** icon — admin approves or rejects them\n• Deleting reverses stock (back to the original batches), dues, wallet and loyalty effects, and notes any refund due to the customer\n• Every deleted bill stays in **Deleted Orders history** with who, when and why, and can be exported\n\n💡 For items returned after a sale, use **Customer Returns** — it keeps the bill and records only the returned items.`,
  },
  {
    id: "module-support-tickets", title: "Support Tickets & Help",
    keywords: ["support ticket", "support tickets", "raise ticket", "contact support", "help and guide", "help guide", "need help", "report a problem", "report bug", "complaint", "customer care", "talk to support", "query"],
    suggestedQuestion: "How do I contact support?",
    answer: `**Help & Support**\n\n• **Help & Guide** has step-by-step guides for every module and an info (i) button on tabs\n• This **Assistant** answers how-to questions and shows live store data\n• For anything else, open **Support Tickets** and **raise a ticket** — describe the problem and attach a screenshot if you can\n• Track your ticket's status from the same tab\n\n💡 Include the bill number, medicine name or date in the ticket so the team can find it faster.`,
  },
  {
    id: "module-store-hold-frozen", title: "Store On Hold / Frozen",
    keywords: ["store on hold", "hold store", "store hold", "store frozen", "store freeze", "subscription expired", "plan expired", "account paused", "why is my store frozen", "unfreeze", "reactivate"],
    suggestedQuestion: "Why is my store frozen or on hold?",
    answer: `**Store Frozen vs On Hold**\n\n• **Frozen** – your subscription expired. You are redirected to the Subscription page. **No data is deleted**; renew and everything returns\n• **On hold** – the platform admin paused the store. A hold card explains it; contact support to resume\n• **Add-ons** expire separately; only that add-on stops, the rest of the store keeps working\n\n**What to do:** open Subscription, renew the plan or add-on, then refresh.\n\n💡 Ask *"Show my subscription status"* to see your expiry date live. Renew a week before it ends.`,
  },
  {
    id: "module-store-details-security", title: "Store Details, Drug License & Security",
    keywords: ["drug license", "drug licence", "dl number", "change upi", "upi id", "change password", "change access code", "access code", "admin password", "face verification", "face login", "face id", "register face", "change face", "store logo", "store address", "gstin store", "business details"],
    suggestedQuestion: "How do I change my store details, password or face verification?",
    answer: `**Store Details & Security (Settings → Your Details)**\n\n• **Store info** – name, address, phone, logo, currency, UPI ID and GSTIN\n• **Drug License** – saved once and printed on bills and slips; it is checked for a valid format\n• **Admin password / Access code** – change them here; forgot them? use *Forgot Password* on login and verify with the email OTP\n• **Face verification** – where enabled, you register several face samples; changing the face first verifies the old face, then captures new samples\n• **Logged-in Devices** – see and remove sessions\n\n💡 If you suspect misuse, change the password, then remove unknown devices.`,
  },
  {
    id: "module-integrations-aggregators", title: "XPNDly, Food Aggregators & Integrations",
    keywords: ["xpndly", "expenses software", "cost price", "food aggregator", "food aggregators", "zomato", "swiggy", "integration", "integrations", "connected software", "my softwares", "connect software", "webhook"],
    suggestedQuestion: "What integrations does MEDIco support?",
    answer: `**Integrations**\n\n• **XPNDly (expenses software)** – connect it to bring in cost prices and tax percentages; incoming tax percentage is used before an item's own GST rate\n• **My Softwares** (Settings) – lists other software linked to your store; the *Current* one cannot be removed\n• **Food aggregators** – where enabled, aggregator accounts can be configured in Settings for food / quick-service stores\n• **Add-on events** – WhatsApp Bill, Wallet, Loyalty and Membership can notify connected systems when events happen\n\n💡 After connecting, review imported item tax details before changing GST pricing.`,
  },
  {
    id: "module-currency-multi-country", title: "Currency & Country",
    keywords: ["currency", "change currency", "rupee", "dollar", "currency symbol", "country", "other country", "gulf", "uae", "dirham", "price in other currency", "currency pricing"],
    suggestedQuestion: "Can I use another currency?",
    answer: `**Currency & Country**\n\n• Set your store **currency** in Settings → General; prices, bills and reports show its symbol\n• Plan prices can show in your country's currency where the platform has set it up\n• GST features follow the India-style tax setup; stores in other countries should keep GST fields blank or at 0%\n\n💡 Changing currency does not convert old bill amounts — it only changes how amounts are displayed going forward.`,
  },
  {
    id: "module-customer-links-qr", title: "Customer Links, QR & Digital Cards",
    keywords: ["customer link", "wallet link", "loyalty link", "membership link", "bill link", "digital card", "customer qr", "digital menu", "qr catalog", "scan and order", "qr order", "customer facing", "customer app"],
    suggestedQuestion: "What links can my customers open on their phones?",
    answer: `**Customer-facing Links**\n\nCustomers can open these on their phone — no login needed:\n• **Digital Bill** – the bill shared on WhatsApp\n• **Loyalty Card** – stamp progress and rewards\n• **Membership Card** – plan, benefits and discounts\n• **Wallet** – balance and transaction history\n\nShare them from the customer's page or the bill's WhatsApp option.\n\n**Cloud-only:** Scan & QR Order and the Digital QR Catalog are cloud features and are not part of the Local plan.\n\n💡 Send the loyalty and wallet links right after a customer's first bill.`,
  },
  {
    id: "module-unsubscribe-messages", title: "Stopping Reminder Messages",
    keywords: ["unsubscribe", "stop messages", "stop reminders", "opt out", "customer does not want messages", "do not disturb", "stop whatsapp"],
    suggestedQuestion: "A customer wants to stop receiving messages — what do I do?",
    answer: `**Stopping Messages**\n\n• Reminders are sent **one at a time** by you from Customers — there is no bulk or automatic sending\n• Simply don't send a reminder to a customer who opted out\n• Customers can also use the **Unsubscribe** page linked in messages where available\n\n💡 Tip: note opt-outs on the customer's profile so staff don't message them by mistake.`,
  },
  {
    id: "module-faq-quick-fixes", title: "Quick Fixes (Common Questions)",
    keywords: ["wrong stock", "stock not matching", "stock mismatch", "stock incorrect", "duplicate medicine", "duplicate item", "wrong expiry", "wrong mrp", "change price", "edit price", "change mrp", "update price", "undo", "mistake", "slow", "app slow", "not loading", "page not loading", "refresh", "update app", "new version", "clear cache"],
    suggestedQuestion: "How do I fix common mistakes (wrong price, stock, expiry)?",
    answer: `**Quick Fixes**\n\n• **Wrong price / MRP** – edit the medicine's batch in Inventory; old bills keep their saved price\n• **Wrong stock count** – use *Add Stock* to add, or *Batch Stock Out* with a reason to reduce; with Daily Fresh Stock use *Count correction*\n• **Wrong expiry / batch** – edit the batch; a different MRP or expiry for the same batch number stays as a separate batch\n• **Duplicate medicine** – keep one, move its stock, and disable the other\n• **Wrong payment mode on a bill** – correct it from Orders\n• **App not loading / old screen** – check your internet, refresh the page; the app updates itself when a new version is ready\n• **Still stuck** – raise a Support Ticket with a screenshot\n\n💡 Never delete a bill just to fix stock — use returns or stock-out so history stays clean.`,
  },
  ...accountancyKnowledge,
  {
    id: "accountancy-data-storage",
    title: "Where Accounts Data Is Stored",
    keywords: ["where is expense data stored", "where are expenses stored", "accounts data storage", "accountancy data stored", "is accounts data saved", "gst data stored", "vendor data stored", "schema change", "supabase migrations"],
    suggestedQuestion: "Where is my expense, vendor and GST data stored?",
    answer: `**Where Accounts Data Is Stored**\n\n• **Expenses** (operational and inventory), **vendors**, **P&L**, **Balance Sheet**, **GST reports**, **debit notes**, **GSTR-2B matches**, **ITC reversals** and **filing history** are saved in the local database on this device (IndexedDB)\n• Accounts figures are calculated from that saved data, so they work offline\n• Any change to the database structure is added only as a new file in supabase/migrations/\n\n💡 Export the P&L, Balance Sheet and GST reports to Excel regularly as a backup copy.`,
  },
  ...smartKnowledge,
  ...medicoKnowledge,
  ...medicoExpandedKnowledge,
  ...medicoGuideKnowledge,
  ...medicoBatchKnowledge,
  ...gstLawKnowledge,
  ...deletedOrdersKnowledge,
];
