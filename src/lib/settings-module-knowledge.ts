export interface SettingsModuleKnowledge {
  id: string;
  title: string;
  keywords: string[];
  purpose: string;
  setup: string[];
  usage: string[];
  benefits: string[];
  notes: string[];
}

/** Shared factual guidance for the assistant and Help & Info. */
export const settingsModuleKnowledge: SettingsModuleKnowledge[] = [
  {
    id: "round-off", title: "Grand Total Round-off",
    keywords: ["round off", "round-off", "rounding", "rounded total", "whole number", "decimal total"],
    purpose: "Optionally round the final payable bill amount to the nearest whole currency unit.",
    setup: ["Open Settings → Modules → Grand Total Round-off and change the switch. It saves immediately and starts off."],
    usage: ["On: ₹556.50 becomes ₹557.00; ₹556.49 becomes ₹556.00. Off: decimals are retained.", "Reopen billing after changing the setting. Taxes and discounts are calculated before rounding."],
    benefits: ["Use whole-number payments without changing medicine prices or GST."],
    notes: ["Existing bills retain their saved totals. Receipts show any saved round-off adjustment.", "Connected stores require connectivity to save; Local and demo preferences stay isolated.", "Billing waits for a successful preference read or this store's offline cache."],
  },
  {
    id: "customer-reminders", title: "Customer Reminder Messages",
    keywords: ["remind", "reminder", "remind again", "reminder message", "reminder template", "customer reminder", "whatsapp reminder", "send reminder"],
    purpose: "Send individual WhatsApp reminders from Customers using existing read-only messages.",
    setup: ["Open Customers → Reminder Messages to view existing templates and their saved links.", "Messages cannot be created, edited or deleted in this view."],
    usage: ["Choose Remind or Remind again beside a customer, select a template and review the read-only personalized preview.", "Select Send on WhatsApp, then send the prefilled message in WhatsApp."],
    benefits: ["Use existing loyalty, return-visit and pending-dues messages without altering saved templates."],
    notes: ["There is no bulk sending. Customers need a phone number.", "Non-applicable placeholders are blank. Last Reminded and counts track sharing attempts, not confirmed delivery.", "Local and demo stores use device-only templates. Connected stores fall back to this store's cached messages or built-ins when optional saved templates are unavailable."],
  },
  {
    id: "membership-minimum", title: "Membership Minimum Bill Value",
    keywords: ["membership minimum", "membership plan", "minimum bill value", "minimum order value"],
    purpose: "Set an optional minimum bill value separately for Bronze, Silver and Gold membership discounts.",
    setup: ["Enable the existing Membership Plans module in Settings → Modules, then open Promotions and enter Min. order value on the required plan.", "Leave blank or enter zero for no minimum, then save that plan."],
    usage: ["Special and birthday discounts apply only when the item subtotal before discounts reaches that member's plan minimum.", "Packing charges do not count toward the minimum. Each plan is independent."],
    benefits: ["Keep member benefits available on qualifying bills without changing medicine prices."],
    notes: ["Existing bills are unchanged. Connected stores require connectivity to save; Local and demo stores keep their own data.", "If minimums cannot be read or recovered from this store's cache, membership discounts are withheld until a successful refresh."],
  },
  {
    id: "logged-in-devices", title: "Logged-in Devices",
    keywords: ["logged in devices", "logged in device", "login devices", "signed in devices", "remove device", "device access", "device sessions", "log out another device"],
    purpose: "Review which devices are signed in to your store dashboard and remove unwanted access.",
    setup: ["Open Settings → Your Details → Logged-in Devices. This is a security section, not a Modules switch.", "Devices are registered when they sign in; no separate enable switch is required."],
    usage: ["Review each device's name, sign-in time and last activity. 'This device' identifies your current session.", "Choose Remove beside an unwanted device, enter the store admin password, then select Confirm & remove.", "Removing your current device signs you out. Other active dashboards check for revoked access periodically, about every 30 seconds."],
    benefits: ["Remove access from a lost, shared or former staff device without visiting it.", "Keep track of dashboard access across billing devices."],
    notes: ["Removing a session does not change the admin password. Change the password separately if someone knows it and must not sign in again.", "An offline device can only detect revocation when it reconnects. Demo devices are examples, not real sessions."],
  },
  {
    id: "bargain-price", title: "Bargain Price",
    keywords: ["bargain", "bargaining", "bargin", "negotiated price", "negotiation", "sold price"],
    purpose: "Sell an item at a negotiated per-unit price while retaining the original selling price on the order.",
    setup: ["Open Settings → Modules → Bargain Price.", "Turn Enable Bargain Price on. The switch saves immediately; check the success message."],
    usage: ["Add the product in POS, then enter the agreed amount in its Bargain price / unit box. Press Enter or leave the field to apply it.", "For an original price of ₹1,000 and an agreed price of ₹800, enter 800. The line uses ₹800 per unit before the applicable GST pricing treatment.", "Review the quantity, tax, discounts and total before completing the order. Bargained orders show original and sold prices; ordinary sales show only the normal price."],
    benefits: ["Record negotiated retail sales without changing the product's catalog price.", "Make the agreed price clear in saved orders and receipts."],
    notes: ["Turn the module off to stop entering new bargain prices. Existing saved orders retain their original and sold prices.", "Bargaining changes the item price; it is not the same as an order-level promotion discount.", "The field accepts nonnegative prices, including zero and amounts above the original. Clear the field to restore the regular price. Membership purchases do not use this field."],
  },
  {
    id: "gst-pricing", title: "GST Pricing Inclusive/Exclusive",
    keywords: ["gst pricing", "prices include gst", "include gst", "exclude gst", "inclusive gst", "exclusive gst", "tax inclusive", "tax exclusive", "gst included", "gst on top"],
    purpose: "Choose whether entered item prices already contain GST or GST is added on top at checkout.",
    setup: ["Open Settings → Modules → GST Pricing Inclusive/Exclusive.", "Turn Prices Include GST on for GST-inclusive prices, or off for GST-exclusive prices. The switch saves immediately as the default for new bills.", "POS → GST Pricing can override inclusive/exclusive treatment for this bill only. Both modes apply applicable GST; it cannot be disabled here."],
    usage: ["On: an item priced ₹118 at 18% contains ₹100 taxable value and ₹18 GST; the total stays ₹118 before other charges or discounts.", "Off: an item priced ₹100 at 18% adds ₹18 GST; the total becomes ₹118 before other charges or discounts.", "Check the subtotal, CGST, SGST and final total in POS before completing the order."],
    benefits: ["Match billing to how your store quotes prices to customers.", "Show the tax breakdown without adding GST twice to an inclusive price."],
    notes: ["This switch changes price treatment, not the GST percentage. Items use the incoming Expenses/XPNDly tax percentage when available, then their own GST rate, then the store default; a 0% item rate remains 0%.", "An item explicitly marked tax-inclusive retains that treatment. Review imported item tax details before changing pricing policy.", "The setting does not rewrite the tax already saved on past orders.", "Add Medicine and new purchase entries start from this same default; existing medicines and saved purchases keep their own tax mode.", "HSN is required when adding a medicine."],
  },
  {
    id: "bluetooth-printer", title: "Bluetooth Printer",
    keywords: ["bluetooth printer", "bluetooth printing", "ble printer", "connect bluetooth", "pair printer", "reconnect printer"],
    purpose: "Send receipts directly to a compatible Bluetooth thermal printer from the billing device.",
    setup: ["Use MEDIco over HTTPS in a supported Chrome or Edge browser. Open Settings → Modules → Bluetooth Printer on the device that will print.", "Turn the printer on. For Classic Bluetooth, first pair it in the device's Bluetooth settings using the printer's own pairing instructions, then choose Connect Bluetooth Printer if available.", "For a Bluetooth Low Energy printer, choose Connect BLE Printer and select it in the browser's device picker.", "Select 58 mm or 80 mm to match the printer paper, then choose Test Print. Enable auto-cut and cash drawer only if the hardware supports them."],
    usage: ["Print a receipt from MEDIco after connecting. Direct printing is attempted before the normal print window.", "Use Reconnect if the printer disconnects, or Disconnect to stop using it on this device."],
    benefits: ["Reduce print-dialog steps at a busy retail counter.", "Use supported paper cutters and cash drawers from the same print flow."],
    notes: ["Printer settings and permission are device-local; configure each billing device separately.", "Not every Bluetooth printer supports browser printing. Classic Bluetooth uses browser serial support; BLE requires compatible services. iPhone/iPad and Firefox are not supported by this module.", "If direct printing fails, MEDIco opens the normal print window. Match the selected bill format to the paper width too: a detected receipt width takes priority over the Bluetooth width setting. A selected 80 mm width cannot make a 58 mm printer wider."],
  },
  {
    id: "rawbt-printer", title: "Built-in POS Printer (RawBT)",
    keywords: ["rawbt", "raw bt", "built in pos printer", "built in printer", "android pos printer", "smart android pos", "sunmi", "imin", "telpo"],
    purpose: "Use the RawBT Android app to send receipts to a compatible Android POS printer, including supported built-in printers.",
    setup: ["On the Android POS device, install RawBT and configure a printer that RawBT can successfully print to. Built-in printer compatibility depends on the device and RawBT support.", "Open MEDIco on that same Android device and go to Settings → Modules → Built-in POS Printer (RawBT).", "Turn Print with RawBT on, select the actual 58 mm or 80 mm paper width, and choose Test Print.", "Enable auto-cut or cash drawer only when supported by the printer."],
    usage: ["Use MEDIco's receipt Print action. With RawBT enabled, MEDIco hands the receipt to RawBT rather than starting with the normal browser print window.", "Keep RawBT installed and its printer ready. Turn Print with RawBT off to stop routing receipts through it."],
    benefits: ["Print from a compatible smart Android POS without manually selecting the printer for each receipt.", "Keep the same MEDIco receipt flow while using the Android print connection."],
    notes: ["Android only; off by default and saved on this device only. This is not an iPhone, Windows or Mac printer connection.", "An active Bluetooth printer takes priority over RawBT. Disconnect Bluetooth if you want to use RawBT instead.", "MEDIco cannot confirm the paper physically printed after an Android app handoff. If it fails, check RawBT's own test print, printer connection and paper; browser printing remains the fallback where failure is detected."],
  },
  {
    id: "receipt-popup", title: "Order Receipt Pop-up",
    keywords: ["order receipt pop up", "receipt popup", "receipt pop up", "show receipt after order", "skip receipt", "receipt window", "receipt dialog"],
    purpose: "Choose whether the receipt window opens automatically after a POS order is placed.",
    setup: ["Open Settings → Modules → Order Receipt Pop-up.", "Turn Show receipt after order on to display the receipt window, or off to skip it. The switch saves automatically; check for any device-only sync warning."],
    usage: ["Complete an order from POS. With the switch on, the usual eligible order flow opens the receipt window so you can review, print or share it.", "With the switch off, continue billing without that window. Find the saved order in Orders when you need its receipt later."],
    benefits: ["Keep receipt review available when customers need a bill.", "Reduce interruptions during rapid checkout when a receipt window is unnecessary."],
    notes: ["Skipping the window does not stop the order being saved or remove it from reports.", "This is not an automatic-print switch and does not configure printer hardware. Some flows, such as pure Mark Due orders, already skip the popup."],
  },
  {
    id: "payment-qr-bill", title: "Payment QR on Bill",
    keywords: ["payment qr on bill", "payment qr", "qr on bill", "qr on receipt", "scan to pay", "upi qr", "hide qr", "show qr"],
    purpose: "Show or hide the UPI Scan to Pay QR code on bills and receipts.",
    setup: ["Set your store's valid UPI payment details in Settings → General first.", "Open Settings → Modules → Payment QR on Bill and turn Show payment QR on bill on or off. The switch saves automatically; check for any device-only sync warning."],
    usage: ["With the switch on and valid UPI details available, review or print a bill to check the Scan to Pay QR.", "Ask the customer to scan it in their UPI app and confirm the payment recipient and amount before paying.", "Turn the switch off to remove the payment QR from bills while retaining the other bill details."],
    benefits: ["Make the store's UPI payment details easier for customers to access.", "Hide payment instructions when they are not needed on the receipt."],
    notes: ["This is the payment QR, not a product barcode or digital catalog QR.", "Showing or scanning a QR does not verify payment or automatically mark an order paid. Staff must check payment confirmation.", "Printer quality and paper width affect QR readability; test an actual printed QR with your payment app."],
  },
];

import { KnowledgeBaseMatcher, type MatchCandidate } from "./assistant-matcher";

const normalizeModuleQuery = (query: string) => query.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

const moduleMatcher = new KnowledgeBaseMatcher<SettingsModuleKnowledge>(
  settingsModuleKnowledge.map((module): MatchCandidate<SettingsModuleKnowledge> => ({
    id: module.id,
    keywords: module.keywords,
    title: module.title,
    summary: module.purpose,
    kind: "module",
    payload: module,
  }))
);

export function findSettingsModuleKnowledge(query: string): SettingsModuleKnowledge | undefined {
  const normalized = ` ${normalizeModuleQuery(query)} `;
  const exact = settingsModuleKnowledge.find(module => module.keywords.some(keyword => normalized.includes(` ${keyword} `)));
  if (exact) return exact;
  const fuzzy = moduleMatcher.match(query);
  return fuzzy.best && fuzzy.score >= 3.2 ? fuzzy.best.payload : undefined;
}

export function settingsModuleAnswer(module: SettingsModuleKnowledge): string {
  const list = (items: string[]) => items.map((item, index) => `${index + 1}. ${item}`).join("\n");
  return `**${module.title}**\n\n**Purpose**\n${module.purpose}\n\n**How to set up**\n${list(module.setup)}\n\n**How to use**\n${list(module.usage)}\n\n**Benefits**\n${list(module.benefits)}\n\n**Important notes**\n${list(module.notes)}`;
}