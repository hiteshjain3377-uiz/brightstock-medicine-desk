import { 
  LayoutDashboard, ShoppingCart, UtensilsCrossed, ClipboardList, 
  ChefHat, Armchair, Package, Users, Wallet, Gift, QrCode, Settings,
  CalendarDays, BookOpen, BarChart3, Monitor, Store, KeyRound,
  Shield, Printer, Truck, Smartphone, Bell, CreditCard, FileText,
  Bot, Blocks, Download, Bike, Stamp, Crown, Briefcase, TrendingUp, Scale, Receipt
} from "lucide-react";
import { settingsModuleKnowledge } from "./settings-module-knowledge";
import { pharmacyGuideSections } from "./pharmacy-guide-sections";
import { billify } from "./billify";
import { Info as InventoryInfoIcon } from "lucide-react";
import { INVENTORY_TAB_INFO, INVENTORY_TAB_PREVENTS } from "./tab-info-content";



export interface SubGuide {
  tab: string;
  steps: string[];
}

export interface GuideSection {
  id: string;
  title: string;
  icon: React.ElementType;
  description: string;
  subGuides: SubGuide[];
  tips?: string[];
}

const legacyGuideSections: GuideSection[] = [
  ...settingsModuleKnowledge.map((module): GuideSection => ({
    id: module.id,
    title: module.title,
    icon: module.id === "logged-in-devices" ? Shield : module.id.includes("printer") ? Printer : Settings,
    description: module.purpose,
    subGuides: [
      { tab: "Purpose & Benefits", steps: [module.purpose, ...module.benefits] },
      { tab: "Set Up", steps: module.setup },
      { tab: "How to Use", steps: module.usage },
      { tab: "Important Notes", steps: module.notes },
    ],
  })),
  {
    id: "dashboard",
    title: "Dashboard",
    icon: LayoutDashboard,
    description: "Overview of your store's performance and quick stats.",
    subGuides: [
      {
        tab: "Overview",
        steps: [
          "Open the Dashboard tab from the sidebar — this is your home screen.",
          "View today's total sales amount, total orders count, and average order value.",
          "Check the 'Orders by Status' section to see Pending, Preparing, Ready, and Completed counts.",
          "See 'Top Selling Items' to know which productes are performing best today.",
          "Use 'Revenue Trend' chart to compare sales across different days."
        ]
      },
      {
        tab: "Quick Actions",
        steps: [
          "Use the quick action buttons at the top for common tasks.",
          "Click 'New Order' to jump directly to POS billing.",
          "Click 'View Orders' to go to order management.",
          "The pending order badge on the sidebar shows unread orders in real-time."
        ]
      }
    ],
    tips: [
      "Check your dashboard first thing every day to stay updated.",
      "The dashboard refreshes in real-time — no need to reload the page."
    ]
  },
  {
    id: "analytics",
    title: "Analytics",
    icon: BarChart3,
    description: "Detailed insights and reports for your business.",
    subGuides: [
      {
        tab: "Sales Reports",
        steps: [
          "Navigate to the Analytics tab from the sidebar.",
          "Select a date range using the date picker at the top.",
          "View the 'Daily Sales' chart to see revenue trends over time.",
          "Check 'Sales by Category' to see which categories contribute most.",
          "View 'Payment Method Breakdown' to see Cash vs UPI vs Card splits."
        ]
      },
      {
        tab: "Item Analytics",
        steps: [
          "Scroll down to 'Top Selling Items' section.",
          "See quantity sold, revenue generated, and profit margins per item.",
          "Identify slow-moving items that may need promotion or removal.",
          "Use 'Peak Hours' chart to plan staffing and inventory."
        ]
      },
      {
        tab: "Export Data",
        steps: [
          "Click the 'Export' button at the top right of any report.",
          "Choose format: PDF or Excel.",
          "Reports are downloaded with the selected date range.",
          "Share with your accountant or use for tax filing."
        ]
      }
    ],
    tips: [
      "Compare week-over-week data to identify growth patterns.",
      "Use peak hour data to optimize staff scheduling."
    ]
  },
  {
    id: "pos",
    title: "POS / Billing",
    icon: ShoppingCart,
    description: "Create sales, process payments, and generate invoices.",
    subGuides: [
      {
        tab: "Create Sale",
        steps: [
          "Go to POS tab from the sidebar.",
          "Select sale type at the top: In-Store, Takeaway, or Delivery.",
          "For In-Store: select the counter or section if applicable.",
          "For Delivery: enter customer name, phone, and delivery address.",
          "Browse product catalog categories on the left panel.",
          "Click on products to add them to the cart on the right.",
          "Use +/- buttons to adjust quantity or scan a barcode.",
          "Add specific notes or variations for any product if needed."
        ]
      },
      {
        tab: "Apply Discounts",
        steps: [
          "Click 'Apply Discount' in the cart section.",
          "Choose discount type: Percentage or Fixed amount.",
          "Or enter a promo code in the promo code field.",
          "The discount is applied and shown in the bill summary.",
          "You can also apply loyalty discounts for returning customers."
        ]
      },
      {
        tab: "Payment & Invoice",
        steps: [
          "Review the sale total including taxes and discounts.",
          "Select payment method: Cash, UPI, Card, or Split Payment.",
          "For cash: enter amount received — change is calculated automatically.",
          "Click 'Complete Sale' to finalize.",
          "Print the invoice or share digital receipt via WhatsApp.",
          "Choose from multiple invoice formats in Settings."
        ]
      },
      {
        tab: "Modify Sales",
        steps: [
          "Click on an active transaction to view its current details.",
          "Add more products to the existing transaction.",
          "Remove or modify products before final invoice generation."
        ]
      }
    ],
    tips: [
      "Use the search bar or barcode scanner to quickly find products.",
      "Set up keyboard shortcuts for faster checkout during rush hours.",
      "Enable WhatsApp billing to send digital invoices instantly."
    ]
  },
  {
    id: "inventory",
    title: "Inventory Management",
    icon: Package,
    description: "Track stock levels, manage purchases, and set alerts.",
    subGuides: [
      {
        tab: "Add Stock Items",
        steps: [
          "Go to the Inventory tab from the sidebar.",
          "Click 'Add Item' to create a new stock entry.",
          "Enter item name (e.g., Tomatoes, Cooking Oil, Napkins).",
          "Set the current quantity and unit (kg, liters, pieces, etc.).",
          "Enter cost per unit to track ingredient costs.",
          "Set a 'Low Stock Alert' threshold.",
          "Click 'Save' to add to inventory."
        ]
      },
      {
        tab: "Update Stock",
        steps: [
          "Find the item in your inventory list.",
          "Click 'Update Stock' to add or reduce quantity.",
          "Enter the quantity change and reason (Purchase, Usage, Wastage).",
          "The stock history is automatically recorded.",
          "View movement logs to track all changes over time."
        ]
      },
      {
        tab: "Link to Catalog",
        steps: [
          "Open a catalog item in Catalog Management.",
          "Scroll to 'Inventory Link' section.",
          "Select which inventory items are used in this product.",
          "Set the quantity consumed per order.",
          "When an order is placed, inventory auto-deducts.",
          "Get alerts when linked ingredients run low."
        ]
      },
      {
        tab: "Reports",
        steps: [
          "View the 'Stock Summary' for current levels of all items.",
          "Check 'Low Stock Alerts' to see items that need restocking.",
          "View 'Usage Report' to see consumption patterns.",
          "Export inventory data for supplier orders."
        ]
      }
    ],
    tips: [
      "Update inventory daily, ideally at opening and closing time.",
      "Set low-stock alerts at 2-3 days worth of usage as buffer.",
      "Link inventory to catalog items for automatic deduction."
    ]
  },
  {
    id: "orders",
    title: "Order Management",
    icon: ClipboardList,
    description: "View, manage, and track all incoming orders.",
    subGuides: [
      {
        tab: "View Orders",
        steps: [
          "Open the Orders tab from the sidebar.",
          "See all orders sorted by newest first.",
          "Use status filter tabs: All, Pending, Preparing, Ready, Completed.",
          "Each order card shows: order number, items, total, table/type.",
          "Click on any order to see full details."
        ]
      },
      {
        tab: "Update Status",
        steps: [
          "Click on a pending order to open it.",
          "Click 'Accept' to move it to 'Preparing' status.",
          "When food is ready, click 'Mark Ready'.",
          "When served/picked up, click 'Complete'.",
          "For issues, click 'Cancel' with a reason.",
          "Status changes reflect in real-time across all connected screens."
        ]
      },
      {
        tab: "Online Orders",
        steps: [
          "Online orders from QR Catalog appear with a special badge.",
          "Platform orders (Amazon, Flipkart) show the platform name.",
          "Accept online orders quickly — customers see live status.",
          "Handle manual platform orders using the 'Add Platform Order' button.",
          "Delivery orders show customer address for dispatch."
        ]
      },
      {
    tab: "Invoice Printing",
        steps: [
          "Order Ticket (Operations Order Ticket) is generated for each new sale.",
          "Click 'Print Ticket' on any sale to send to operations printer.",
          "New products added to existing sales generate a separate ticket.",
          "Ticket shows: transaction number, product names, quantities, notes.",
          "Operations staff use tickets to fulfill orders in sequence."
        ]
      }
    ],
    tips: [
      "Enable order notifications to get sound alerts for new orders.",
      "Process pending orders within 2 minutes for best customer experience.",
      "Use the fulfillment display to save time."
    ]
  },
  {
    id: "customers",
    title: "Customer Management",
    icon: Users,
    description: "Build customer database, track loyalty, and manage VIPs.",
    subGuides: [
      {
        tab: "Customer List",
        steps: [
          "Enable 'Require Customer Details' in Settings first.",
          "Go to the Customers tab from the sidebar.",
          "View all customers with name, phone, total orders, and total spent.",
          "Search customers by name or phone number.",
          "Sort by most orders, highest spend, or most recent visit."
        ]
      },
      {
        tab: "Customer Details",
        steps: [
          "Click on any customer to see their full profile.",
          "View complete order history with dates and amounts.",
          "See their favorite items and ordering patterns.",
          "Check loyalty points earned and redeemed.",
          "Add private notes about preferences or allergies."
        ]
      },
      {
        tab: "VIP & Loyalty",
        steps: [
          "Mark high-value customers as VIP using the star icon.",
          "VIP customers can get special discounts automatically.",
          "Set up loyalty milestones in Promotions tab.",
          "Customers earn points on every order.",
          "Points can be redeemed for discounts on future orders."
        ]
      }
    ],
    tips: [
      "Customer data is auto-captured when they place an order with phone number.",
      "Use customer insights to create personalized promotions.",
      "VIP tagging helps staff provide premium service."
    ]
  },
  {
    id: "cashregister",
    title: "Cash Register",
    icon: Wallet,
    description: "Daily cash management, tracking, and reconciliation.",
    subGuides: [
      {
        tab: "Open Register",
        steps: [
          "Go to Cash Register tab at the start of your business day.",
          "Click 'Open Register' or it opens automatically.",
          "Enter the opening cash balance (amount in the drawer).",
          "Optionally enter the cashier name for accountability.",
          "The register now starts tracking all transactions."
        ]
      },
      {
        tab: "During the Day",
        steps: [
          "All completed orders are auto-recorded in the register.",
          "Cash, UPI, and Card sales are tracked separately.",
          "Record petty cash withdrawals using 'Cash Out' button.",
          "Record any extra cash-in (e.g., change from vendor).",
          "View running totals anytime during the day."
        ]
      },
      {
        tab: "Close Register",
        steps: [
          "At end of day, click 'Close Register'.",
          "Count the actual cash in the drawer.",
          "Enter the actual cash amount.",
          "System calculates expected vs actual — shows difference.",
          "Add notes explaining any variance.",
          "Click 'Close' to finalize the day's register.",
          "View the day's complete summary report."
        ]
      },
      {
        tab: "History",
        steps: [
          "View past register records by date.",
          "Each record shows opening, closing, sales breakdown, and variance.",
          "Track trends in cash handling over time.",
          "Export history for record-keeping purposes."
        ]
      }
    ],
    tips: [
      "Always count cash at shift change, not just end of day.",
      "Record every cash-out immediately — don't rely on memory.",
      "Small daily variances are normal; investigate if over ₹100."
    ]
  },
  {
    id: "cashcounters",
    title: "Cash Counters",
    icon: Monitor,
    description: "Manage multiple billing counters for your store.",
    subGuides: [
      {
        tab: "Setup Counters",
        steps: [
          "Go to Settings and enable 'Cash Counters'.",
          "Navigate to the Cash Counters tab.",
          "Click 'Add Counter' to create a new billing counter.",
          "Name the counter (e.g., Counter 1, Main Counter, Drive-through).",
          "Set a password for counter access.",
          "Share the counter login link with the cashier."
        ]
      },
      {
        tab: "Counter Operations",
        steps: [
          "Each counter has its own POS billing screen.",
          "Orders placed at a counter are tagged with the counter name.",
          "Cash register tracks sales per counter separately.",
          "Cashiers can only see orders from their own counter.",
          "All counters feed into the main dashboard and analytics."
        ]
      },
      {
        tab: "Counter Cash Register",
        steps: [
          "Each counter has its own cash register.",
          "Cashier enters opening balance at shift start.",
          "Sales are auto-tracked per counter throughout the day.",
          "At shift end, enter actual cash and save the report.",
          "Admin can view all counter reports from the main Cash Register."
        ]
      }
    ],
    tips: [
      "Use unique passwords for each counter for security.",
      "Review counter-wise sales daily to identify top performers.",
      "Starter plan allows 1 counter. Upgrade to Pro for unlimited counters."
    ]
  },
  {
    id: "promotions",
    title: "Promotions & Offers",
    icon: Gift,
    description: "Create promo codes, combos, and loyalty rewards.",
    subGuides: [
      {
        tab: "Promo Codes",
        steps: [
          "Go to the Promotions tab from the sidebar.",
          "Click 'Create Promo Code'.",
          "Enter a code name (e.g., WELCOME10, FLAT50).",
          "Select discount type: Percentage Off or Fixed Amount.",
          "Set the discount value.",
          "Optionally set: minimum order value, maximum discount cap.",
          "Set validity dates (start and end).",
          "Set usage limit (how many times it can be used).",
          "Click 'Save' — share the code with customers."
        ]
      },
      {
        tab: "Combo Deals",
        steps: [
          "Switch to the 'Combos' section within Promotions.",
          "Click 'Create Combo'.",
          "Name the combo (e.g., Family Meal, Lunch Special).",
          "Select catalog items to include in the combo.",
          "Set combo price (should be less than individual total).",
          "Upload a combo image and add description.",
          "Set validity period — combo auto-activates and deactivates."
        ]
      },
      {
        tab: "Loyalty Program",
        steps: [
          "Switch to 'Loyalty' section within Promotions.",
          "Set up visit-based milestones (e.g., 5th visit = 10% off).",
          "Or set spend-based milestones (e.g., ₹5000 spent = 15% off).",
          "Customers automatically earn progress toward milestones.",
          "Discounts are applied automatically at POS when threshold is met.",
          "Share the loyalty benefits page link with customers."
        ]
      }
    ],
    tips: [
      "Limited-time codes create urgency — use 48-hour flash deals.",
      "Combos increase average order value — bundle a drink with mains.",
      "Loyalty programs increase customer retention by up to 40%."
    ]
  },
  {
    id: "qrcodes",
    title: "QR Catalog",
    icon: QrCode,
    description: "Digital catalog with QR codes for contactless ordering.",
    subGuides: [
      {
        tab: "Generate QR",
        steps: [
          "Go to the QR Catalog tab from the sidebar.",
          "Your digital catalog link is shown at the top.",
          "Click 'Generate QR Code' to create a scannable QR.",
          "The QR code links directly to your digital catalog.",
          "Download the QR code as an image."
        ]
      },
      {
        tab: "Customize Catalog",
        steps: [
          "Go to Settings → Catalog Theme section.",
          "Choose a theme: Default, Coffee, Elegant, Fresh, Minimal, Comic.",
          "Customize primary color, background color, and text color.",
          "Upload a custom logo for the catalog header.",
          "Set a tagline that appears on the catalog.",
          "Preview changes before saving."
        ]
      },
      {
        tab: "Catalog Access Control",
        steps: [
          "In Settings, configure 'Catalog Access Type'.",
          "Choose: Open (anyone can access), Password Protected, or Geo-fenced.",
          "For password: set a password — customers enter it to view catalog.",
          "For geo-fence: set location and radius — only nearby customers can access.",
          "Set operating hours — catalog is only visible during open time."
        ]
      },
      {
        tab: "Print & Place",
        steps: [
          "Download the QR code image from QR Catalog tab.",
          "Print QR codes on table tents, stickers, or standees.",
          "Place on each table, counter, and entrance.",
          "Customers scan → view catalog → place order.",
          "Orders appear directly in your Orders tab.",
          "Laminate QR codes to protect from food and spills."
        ]
      }
    ],
    tips: [
      "Test the QR code yourself on different phones before printing.",
      "Place QR codes at eye level on tables for easy scanning.",
      "Update your catalog online — printed QR codes still work (link stays same)."
    ]
  },
  {
    id: "settings",
    title: "Settings",
    icon: Settings,
    description: "Configure all store settings and preferences.",
    subGuides: [
      {
        tab: "Store Details",
        steps: [
          "Open Settings tab from the sidebar.",
          "Update store name, address, and contact number.",
          "Add store email for notifications.",
          "Upload your store logo (used on bills, catalog, and QR).",
          "Set your Google Maps location URL for customer navigation.",
          "Set Google Review URL to encourage customer reviews."
        ]
      },
      {
        tab: "Billing Settings",
        steps: [
          "Set GST percentage for tax calculation.",
          "Configure UPI payment details (UPI ID and name).",
          "Set takeaway packing charge amount.",
          "Choose default bill format (Compact, Detailed, Thermal).",
          "Enable/disable WhatsApp bill sharing.",
          "Set up WhatsApp number for sending bills."
        ]
      },
      {
        tab: "Feature Toggles",
        steps: [
          "Toggle 'Operations Display' to enable/disable operations view.",
          "Toggle 'Customer Details' to require customer info on orders.",
          "Toggle 'Cash Counters' for multi-counter billing.",
          "Each toggle adds/removes the corresponding tab from sidebar."
        ]
      },
      {
        tab: "Shared Links",
        steps: [
          "Set passwords for shared access links.",
          "Operations Link: Share with chefs for operations display access.",
          "Orders Link: Share with staff for order management.",
          "Catalog Link: Share for catalog editing access.",
          "Inventory Link: Share for stock management access.",
          "Reservation Link: Share for booking management.",
          "Customer Link: Share with CRM/loyalty staff to view & manage customers, phones, order history, loyalty points, and VIP tags.",
          "Each link has its own password — change anytime to instantly revoke access."
        ]
      },
      {
        tab: "Catalog Customization",
        steps: [
          "Select catalog theme from available options.",
          "Customize colors: primary, background, card, and text colors.",
          "Upload a separate catalog logo (different from store logo).",
          "Set catalog open and close times.",
          "Configure WiFi network name to show on digital catalog.",
          "Preview all changes before saving."
        ]
      }
    ],
    tips: [
      "Keep contact details updated — they appear on all bills and catalogs.",
      "Set strong passwords for shared links to prevent unauthorized access.",
      "Review settings after any major change to your business operations."
    ]
  },
  {
    id: "multistore",
    title: "Multi-Store Management",
    icon: Store,
    description: "Link and switch between multiple stores from one dashboard using access code + password.",
    subGuides: [
      {
        tab: "Link a Store",
        steps: [
          "Go to Settings → General and find the 'Multi-Store Management' section.",
          "Click 'Link Another Store'.",
          "Enter the target store's Access Code (e.g. STR123).",
          "Enter the target store's Admin Password.",
          "Click 'Link Store' — the system verifies the credentials before linking.",
          "Wrong code or password will be rejected with an error.",
          "Once verified, the store appears in your linked stores list instantly.",
          "There is no limit — you can link as many stores as you need."
        ]
      },
      {
        tab: "Switch Stores",
        steps: [
          "Open Settings → General → Multi-Store Management.",
          "Find the store you want to switch to in the linked list.",
          "Click the 'Switch' button next to it.",
          "Confirm the switch in the dialog.",
          "The dashboard reloads instantly with the new store's data.",
          "All tabs (Orders, Catalog, POS, Analytics) now show the switched store.",
          "Switch back the same way at any time."
        ]
      },
      {
        tab: "Unlink Stores",
        steps: [
          "Open the linked stores list in Settings → General.",
          "Click the trash icon next to the store you want to remove.",
          "Confirm the unlink action.",
          "The store is removed from your list — no data is deleted.",
          "Re-link anytime by entering its access code and password again."
        ]
      }
    ],
    tips: [
      "Linking only requires Access Code + Password — no face scan or OTP.",
      "Use it to manage branches, franchises, or partner outlets from one login.",
      "Each linked store keeps its own catalog, orders, customers, and settings.",
      "Switching is instant — one click reloads the dashboard for the new store.",
      "Keep store passwords confidential to prevent unauthorized linking."
    ]
  },
  {
    id: "external-platforms",
    title: "External Platforms",
    icon: Bike,
    description: "Manage online sales platforms (Amazon, Flipkart, etc.) connected to your store.",
    subGuides: [
      {
        tab: "Add a Platform",
        steps: [
          "Go to Settings → General and find the 'External Platforms' card.",
          "Click 'Add Platform' to open the form.",
          "Enter the platform name (e.g. Amazon, Flipkart, Meesho, JioMart).",
          "Toggle it Active so it appears in POS and Order Management.",
          "Click Save — the platform is now available across your store."
        ]
      },
      {
        tab: "Use in POS & Orders",
        steps: [
          "Open the POS tab and start a new order.",
          "Choose 'Online Order' and pick the platform from the list.",
          "Complete the bill — the order is tagged with the platform name.",
          "In Order Management, filter by platform to see platform-specific orders.",
          "Analytics breaks down revenue per platform automatically."
        ]
      },
      {
        tab: "Enable / Disable",
        steps: [
          "Toggle the Active switch on any aggregator to hide it temporarily.",
          "Disabled aggregators won't appear in the POS dropdown.",
          "Click the trash icon to remove an aggregator permanently.",
          "Removing an aggregator does not delete past orders tagged with it."
        ]
      }
    ],
    tips: [
      "Add every platform you receive orders from — it improves analytics accuracy.",
      "Use consistent names (e.g. always 'Amazon' instead of 'amazon' or 'AMAZON').",
      "Disable seasonal platforms instead of deleting to keep your reporting history."
    ]
  },
  {
    id: "stamp-card",
    title: "Stamp Card (Loyalty)",
    icon: Stamp,
    description: "Reward repeat customers with a digital stamp card — every visit earns a stamp, complete the card to claim a reward.",
    subGuides: [
      {
        tab: "Set Up Stamp Card",
        steps: [
          "Go to Settings → Modules and enable 'Stamp Card'.",
          "Open the Stamp Card settings card.",
          "Set 'Stamps Required' (e.g. 10 stamps = 1 reward).",
          "Choose Reward Type: Flat discount, Percentage, or Free Item.",
          "Enter the reward value (e.g. ₹100 off, 20%, or pick a catalog item).",
          "Optionally set a max discount cap for percentage rewards.",
          "Add a reward label (e.g. 'Free Coffee' or '₹100 Off').",
          "Toggle 'Enabled' and save."
        ]
      },
      {
        tab: "Earning Stamps",
        steps: [
          "Customer phone number is captured at billing in POS.",
          "Each completed order automatically adds 1 stamp to that phone number.",
          "Customers can check their stamp count via the e-loyalty card link.",
          "The link format is: salezy.bisionn.in/loyalty-card/{customer-id}.",
          "Share the link via WhatsApp bill or print it on receipts."
        ]
      },
      {
        tab: "Redeeming Rewards",
        steps: [
          "When a customer reaches the required stamps, they see 'Reward Ready'.",
          "At billing, apply the stamp reward — discount or free item is auto-applied.",
          "After redemption, the stamp counter resets to zero.",
          "Total earned and total redeemed are tracked per customer.",
          "View customer stamp history in the Customers tab."
        ]
      },
      {
        tab: "Send Reminders",
        steps: [
          "Use the Stamp Reminder feature to nudge customers near completion.",
          "Send WhatsApp reminders showing 'X more visits to your reward!'.",
          "Each reminder is logged with timestamp and stamp count at send.",
          "Avoid over-messaging — the system tracks the last reminder sent."
        ]
      }
    ],
    tips: [
      "Keep the reward valuable but achievable (e.g. 7-10 stamps works best).",
      "Promote the loyalty card on receipts and the digital catalog.",
      "Free item rewards drive higher repeat visits than flat discounts.",
      "Review the Customers tab monthly to see your most loyal stamp earners."
    ]
  },
  {
    id: "change-password",
    title: "Change Password",
    icon: KeyRound,
    description: "Update your admin password and access code for security.",
    subGuides: [
      {
        tab: "Change Admin Password",
        steps: [
          "Go to Settings tab from the sidebar.",
          "Scroll to the 'Security' section.",
          "Find the 'Admin Password' field.",
          "Enter your new password.",
          "Click 'Save Settings' to update.",
          "Use the new password on your next login.",
          "Make sure to remember or securely store your new password."
        ]
      },
      {
        tab: "Change Access Code",
        steps: [
          "Go to Settings tab from the sidebar.",
          "Find the 'Access Code' field in store details.",
          "Enter a new access code.",
          "Click 'Save Settings' to update.",
          "Share the new access code only with authorized personnel.",
          "The access code is used for initial store login."
        ]
      },
      {
        tab: "Forgot Password",
        steps: [
          "On the admin login page, click 'Forgot Password'.",
          "Enter the email address registered with your store.",
          "An OTP (One-Time Password) will be sent to your email.",
          "Enter the OTP to verify your identity.",
          "Set a new password after verification.",
          "Login with your new password."
        ]
      }
    ],
    tips: [
      "Change your password regularly — at least every 3 months.",
      "Use a strong password: mix of letters, numbers, and symbols.",
      "Never share your admin password with counter staff — use counter passwords instead.",
      "If you suspect unauthorized access, change your password immediately."
    ]
  },
  {
    id: "catalog-access-control",
    title: "Digital Catalog Access Control",
    icon: Shield,
    description: "Control who can access your digital catalog and when.",
    subGuides: [
      {
        tab: "Access Types",
        steps: [
          "Go to Settings → Digital Catalog tab.",
          "Find the 'Catalog Access Type' section.",
          "Choose from 3 access types:",
          "  • Open — Anyone with the link can view your catalog.",
          "  • Password Protected — Customers must enter a password to view.",
          "  • Location Based (Geo-fence) — Only customers near your store can access.",
          "Click 'Save Settings' after selecting."
        ]
      },
      {
        tab: "Password Protection",
        steps: [
          "Select 'Password' as the access type.",
          "Enter a catalog password in the field provided.",
          "Click 'Save Settings'.",
          "When customers scan the QR code, they'll be asked to enter the password.",
          "Share the password verbally or on table cards.",
          "Change the password anytime to revoke access."
        ]
      },
      {
        tab: "Geo-fence (Location)",
        steps: [
          "Select 'Location' as the access type.",
          "Set your store's latitude and longitude (or use Google Maps URL).",
          "Set the access radius in meters (e.g., 100m, 500m).",
          "Click 'Save Settings'.",
          "Customers outside the radius will see a 'Not in range' message.",
          "This prevents competitors from viewing your catalog remotely."
        ]
      },
      {
        tab: "Operating Hours",
        steps: [
          "In Settings → Digital Catalog, find 'Operating Hours'.",
          "Set your catalog open time (e.g., 9:00 AM).",
          "Set your catalog close time (e.g., 11:00 PM).",
          "Click 'Save Settings'.",
          "Outside these hours, customers see a 'Currently Closed' message.",
          "Leave blank to keep the catalog available 24/7."
        ]
      }
    ],
    tips: [
      "Use geo-fencing for in-store only stores to prevent catalog scraping.",
      "Password protection is great for private events or exclusive catalogs.",
      "Set operating hours to avoid orders when your operations is closed."
    ]
  },
  {
    id: "order ticket-printing",
    title: "Receipt Printing",
    icon: Printer,
    description: "Everything about Operations Order Tickets (Order Ticket), tokens, bill formats and the Order Ticket + Bill combo flow.",
    subGuides: [
      {
        tab: "What is a Order Ticket?",
        steps: [
          "Order Ticket (Operations Order Ticket) is a paper slip sent to the operations for every new order.",
          "It shows only what the operations needs: token number, items, quantities, modifiers, special instructions — no prices.",
          "The customer bill is a separate slip that includes prices, taxes, discounts and payment method.",
          "Every order automatically gets a daily token number in the range T-101 → T-999 (resets each business day).",
          "Tokens are also shown on the on-screen order card and on the Token Display board (/token-display?store=<id>)."
        ]
      },
      {
        tab: "Print Order Ticket only",
        steps: [
          "Step 1 — Prerequisite: Settings → General → Default Bill Format is set to a plain format (Thermal 58mm, Thermal 80mm, A4 or A5). The standalone Order Ticket button appears only in this mode.",
          "Step 2 — Also confirm Settings → Modular Settings → Order Ticket + Bill Mode is turned ON, otherwise the Order Ticket button and token badges are hidden everywhere.",
          "Step 3 — Take the order in POS as usual and click Place Order. The order lands on the Orders tab with an auto-assigned token (T-###).",
          "Step 4 — Open the Orders tab, find the new order card, and click the orange Order Ticket button.",
          "Step 5 — Your browser's print dialog opens with the 58mm operations slip (no prices). Pick your operations printer and confirm.",
          "Step 6 — The operations slip prints with: TOKEN block, order number, time, order type, table number, and each item with quantity, modifiers and special instructions.",
          "Step 7 — When the customer is ready to pay, click the Bill button on the same order to print the customer receipt separately.",
          "Step 8 — If you later add more items via Edit Order → Save, an 'Additional Order Ticket' with only the new items prints automatically (marked ADD-ON ITEMS ONLY). No duplicate items are re-sent to the operations.",
          "Tip — If nothing prints, allow pop-ups for this site in your browser and make sure a default printer is set in the OS."
        ]
      },
      {
        tab: "Print Customer Bill",
        steps: [
          "Step 1 — Set Settings → General → Default Bill Format to your preferred plain format (Thermal 58mm / 80mm / A4 GST Invoice / A5 Half-Page).",
          "Step 2 — On the Orders tab, click the Bill button on any accepted order.",
          "Step 3 — The receipt opens in the print dialog with items, taxes, discounts, payment method and (if enabled) a UPI QR code.",
          "Step 4 — Pick your receipt printer and confirm.",
          "Step 5 — To resend the same bill later, click Bill again — or use the WhatsApp Bill button to share a hosted link with the customer."
        ]
      },
      {
        tab: "Order Ticket + Bill (one-click combo)",
        steps: [
          "Step 1 — Turn ON Settings → Modular Settings → Order Ticket + Bill Mode. This enables the combo formats and the token workflow.",
          "Step 2 — In Settings → General → Default Bill Format, choose Order Ticket + Bill 58mm or Order Ticket + Bill 80mm to match your printer roll.",
          "Step 3 — Set Settings → Order Ticket + Bill print delay (default 1800ms). Increase to 2500–3000ms if your printer cuts the two slips wrong or merges them into one.",
          "Step 4 — Click Save Settings.",
          "Step 5 — Take the order in POS and click Place Order. The order gets an auto-assigned token (T-###) shown as a red badge on the order card.",
          "Step 6 — Open the Orders tab and click the Order Ticket + Bill button on the order card.",
          "Step 7 — The printer prints two slips back-to-back on the same roll:\n   • Slip 1 — Operations Order Ticket (no prices, big TOKEN, item list, modifiers, notes).\n   • Slip 2 — Customer Bill (prices, taxes, discounts, payment method, UPI QR, TOKEN block on top).",
          "Step 8 — Tear off both slips: hand the Order Ticket to the operations, hand the bill to the customer.",
          "Step 9 — If you edit the order later and add items, an Additional Order Ticket with only the new items is printed automatically on Save.",
          "Tip — This flow is designed for single-printer stores where the counter and operations share one thermal printer. If you have separate printers, use 'Print Order Ticket only' + 'Print Customer Bill' instead."
        ]
      },
      {
        tab: "Order Ticket + Bill Mode toggle",
        steps: [
          "The Modular Setting 'Order Ticket + Bill Mode' controls whether the Order Ticket/token workflow is used at all.",
          "Go to Settings → Modular Settings → Order Ticket + Bill Mode.",
          "ON: Order Ticket + Bill formats become available, order cards show the T-### token badge, bills print the TOKEN block, and the action button reads 'Order Ticket + Bill'.",
          "OFF (default): Order Ticket + Bill formats are hidden. Any stored Order Ticket + Bill format is automatically downgraded to the equivalent plain thermal receipt. Token badges disappear from the Orders tab and Edit Order dialog. The standalone Order Ticket button is hidden. The action button reads 'Bill'.",
          "Use this toggle to switch a store between 'operations + counter' style (ON) and 'plain counter receipt' style (OFF) without changing any other setting."
        ]
      },
      {
        tab: "Tokens & Token Display",
        steps: [
          "Tokens (T-101 to T-999) are assigned automatically on the server for every new order in a store's business day.",
          "The daily counter resets based on the store's 'Business Day Reset Time' (Settings → General).",
          "Tokens print inside a bordered TOKEN block at the top of the bill and in a large font on the Order Ticket.",
          "Open /token-display?store=<storeId> on a TV or secondary screen to show a live 'Now Serving' board — Ready orders flash green, Preparing orders appear in a side column.",
          "The token board auto-refreshes in real time via realtime + a 10s poll."
        ]
      },
      {
        tab: "Operations Display (paperless)",
        steps: [
          "Instead of printing paper Order Tickets, open the Operations Display tab on a tablet in the operations.",
          "New orders appear as tiles with token number, table, items, modifiers and elapsed time.",
          "Chefs mark items as 'Preparing' → 'Ready', which updates the customer's order status and the Token Display.",
          "You can run Operations Display AND print Order Tickets together for backup, or use only one of them."
        ]
      },
      {
        tab: "Troubleshooting",
        steps: [
          "Nothing prints → allow pop-ups for the site in your browser, and make sure a printer is set as default in the OS.",
          "Order Ticket + Bill prints as one long slip → increase 'Order Ticket + Bill print delay' in Settings (try 2000–3000ms).",
          "Wrong paper width → pick Thermal 58mm vs Thermal 80mm (or the matching Order Ticket + Bill variant) to match your printer roll.",
          "Token shows as '—' on the Order Ticket → the order was created before tokens were enabled or the store's business day reset was misconfigured; re-check Settings → General → Business Day Reset Time.",
          "Button says 'Order Ticket + Bill' but you don't want a Order Ticket → turn OFF Settings → Modular Settings → Order Ticket + Bill Mode.",
          "Additional Order Ticket for edited orders → happens automatically on Save in the Edit Order dialog; it prints only the newly added items with an 'ADD-ON ITEMS ONLY' banner."
        ]
      }
    ],
    tips: [
      "Use Thermal 58mm / 80mm for standard receipt printers; A4/A5 only if you need a GST invoice on plain paper.",
      "For single-printer stores, Order Ticket + Bill 80mm is the fastest workflow: one click, one printer, operations + customer served together.",
      "Order Tickets only print new / modified items when you edit an order — no duplicates for the operations.",
      "Turn off 'Order Ticket + Bill Mode' in Modular Settings for takeaway-only counters that don't need a operations ticket."
    ]
  },
  {
    id: "online-platform-orders",
    title: "Online Platform Orders",
    icon: Truck,
    description: "Manage orders from Amazon, Flipkart, and other platforms.",
    subGuides: [
      {
        tab: "Add Platform Order",
        steps: [
          "Go to POS or Orders tab.",
          "Click 'Add Platform Order' button.",
          "Select the platform: Amazon, Flipkart, or Other.",
          "Enter the platform order number.",
          "Add items from your catalog to the order.",
          "Enter customer details if available.",
          "Click 'Place Order' — it appears in your order queue.",
          "The order is tagged with the platform name for tracking."
        ]
      },
      {
        tab: "Platform Setup",
        steps: [
          "Go to Settings → General.",
          "Find the 'Platform Integration' section.",
          "Enter API keys for Amazon or Flipkart if available.",
          "For custom platforms, enter the platform name.",
          "Platform orders appear with a special badge in Orders tab."
        ]
      }
    ],
    tips: [
      "Track platform commission by comparing platform orders vs direct orders in Analytics.",
      "Use the manual entry for platforms without API integration.",
      "Platform orders are included in all sales reports and analytics."
    ]
  },
  {
    id: "order-notifications",
    title: "Order Notifications",
    icon: Bell,
    description: "Get sound and visual alerts for new orders.",
    subGuides: [
      {
        tab: "Enable Notifications",
        steps: [
          "New order notifications are enabled by default.",
          "A sound plays when a new order is placed from the digital catalog.",
          "The sidebar shows a badge count for pending orders.",
          "Visual alerts appear on the dashboard for active orders.",
          "Make sure your device volume is turned up to hear alerts."
        ]
      },
      {
        tab: "Email Notifications",
        steps: [
          "Email notifications are sent for important events.",
          "New online orders trigger an email to the store email.",
          "Subscription expiry warnings are sent via email.",
          "Support ticket updates are notified via email.",
          "Ensure your store email is correct in Settings → General."
        ]
      }
    ],
    tips: [
      "Keep a dedicated device with the dashboard open during business hours.",
      "The operations display also shows new order alerts in real-time."
    ]
  },
  {
    id: "whatsapp-billing",
    title: "WhatsApp Billing",
    icon: Smartphone,
    description: "Send digital bills to customers via WhatsApp.",
    subGuides: [
      {
        tab: "Setup",
        steps: [
          "Go to Settings → Modules tab.",
          "Enable 'WhatsApp Billing' toggle.",
          "Go to Settings → General.",
          "Enter your business WhatsApp number.",
          "Click 'Save Settings'."
        ]
      },
      {
        tab: "Send Bills",
        steps: [
          "Complete an order in POS.",
          "On the bill/receipt screen, click 'Send via WhatsApp'.",
          "The bill is formatted as a clean text message.",
          "WhatsApp opens with the customer's number pre-filled.",
          "Click send — the customer receives their digital receipt.",
          "Works with both personal and business WhatsApp."
        ]
      }
    ],
    tips: [
      "Digital bills reduce paper waste and customers love them.",
      "Make sure the customer phone number is entered during billing.",
      "WhatsApp billing works on both mobile and desktop."
    ]
  },
  {
    id: "payment-methods",
    title: "Payment Methods",
    icon: CreditCard,
    description: "Accept Cash, UPI, Card, and split payments.",
    subGuides: [
      {
        tab: "Available Methods",
        steps: [
          "During POS billing, choose payment method before completing order.",
          "Available methods: Cash, UPI, Card, Online.",
          "For Cash: enter amount received — change is calculated automatically.",
          "For UPI: customer scans your UPI QR code displayed on screen.",
          "For Card: process on your card machine and mark as Card payment.",
          "For Online: used for pre-paid online orders."
        ]
      },
      {
        tab: "Split Payment",
        steps: [
          "Click 'Split Payment' during checkout.",
          "Divide the bill across multiple payment methods.",
          "Example: ₹500 by Cash + ₹300 by UPI.",
          "Enter amount for each method.",
          "Total must match the order amount.",
          "Each method is recorded separately in reports."
        ]
      },
      {
        tab: "UPI Setup",
        steps: [
          "Go to Settings → General.",
          "Enter your UPI ID (e.g., store@upi).",
          "Enter UPI display name.",
          "Save — your UPI QR code is auto-generated.",
          "The QR code appears during UPI payment in POS.",
          "Customers scan to pay directly to your account."
        ]
      }
    ],
    tips: [
      "UPI payments are instant — verify before completing the order.",
      "Cash register tracks each payment method separately.",
      "Split payments are great for group dining."
    ]
  },
  {
    id: "bill-sharing",
    title: "Bill View & Sharing",
    icon: FileText,
    description: "Share bills via link, WhatsApp, or print.",
    subGuides: [
      {
        tab: "Bill Link",
        steps: [
          "After completing an order, a unique bill link is generated.",
          "The link shows the complete bill with store logo, items, and totals.",
          "Share the link via WhatsApp, SMS, or email.",
          "Customers can view and download their bill anytime.",
          "Bill links don't expire — they're permanent records."
        ]
      },
      {
        tab: "Print Bill",
        steps: [
          "Click 'Print' on any completed order.",
          "Choose your preferred bill format.",
          "The bill opens in a print-ready format.",
          "Use Ctrl+P (or Cmd+P) to send to printer.",
          "Works with regular printers and thermal receipt printers."
        ]
      }
    ],
    tips: [
      "Encourage customers to use digital bills to save paper.",
      "Bill links are great for sharing with customers and corporate billing."
    ]
  },
  {
    id: "subscription",
    title: "Subscription & Plans",
    icon: CreditCard,
    description: "Understand plan tiers, features, pricing, add-ons, and renewal.",
    subGuides: [
      {
        tab: "Plan Overview",
        steps: [
          "MEDIco Local offers three subscription tiers: Starter, Pro, and Local (Desktop).",
          "Starter includes core POS, inventory, analytics, and digital catalog (1 theme).",
          "Pro includes everything in Starter PLUS Tables, Reservations, Operations Display (KDS), multiple counters, multiple catalog themes, geo-fencing, and advanced customer insights.",
          "Local is a desktop-only plan — all data stays on your PC via SQLite (no cloud).",
          "Each tier comes in 3-month, 6-month, and 12-month durations. Longer = cheaper per month.",
          "Starter: ₹999 (3mo) • ₹1,799 (6mo) • ₹3,349 (12mo).",
          "Pro: ₹1,999 (3mo) • ₹3,499 (6mo) • ₹5,549 (12mo) — Pro 12mo is the most popular.",
          "Local: ₹799 (3mo) • ₹1,499 (6mo) • ₹2,799 (12mo).",
          "Free trial: 3 months of Starter features for new stores."
        ]
      },
      {
        tab: "Starter Features",
        steps: [
          "POS Billing, Order Management, Scan & QR Order, Digital QR Catalog (1 Theme).",
          "Easy GST Billing, Analytics Dashboard, Inventory Management.",
          "Store Assistant (AI), Multi-Store Management, Promo Codes & Discounts.",
          "Cash Register (1 Counter), Customer Dues (Khata) Management.",
          "Offline Mode, Basic Reports & Export, Combo & Occasion Catalogs.",
          "Item Variants & Modifiers, Store Manager App, Priority Support."
        ]
      },
      {
        tab: "Pro Features (adds to Starter)",
        steps: [
          "Catalog Scheduling (Open/Close times).",
          "Table Management + Section-wise Order Analytics.",
          "Reservations System + Customer Reservation Portal.",
          "Operations Display (KDS) + Order Display Link.",
          "Multiple Cash Counters + Counter Analytics.",
          "Multiple Digital Catalog Themes (6 themes).",
          "Catalog Geo-Fencing & WiFi Lock.",
          "Advanced Customer Insights + Customer Lifetime Value tracking."
        ]
      },
      {
        tab: "Optional Add-ons (sold separately)",
        steps: [
          "Add-ons are NOT included in Starter or Pro — they are purchased separately for any plan.",
          "WhatsApp Bill Sharing — ₹299 (3mo) • ₹549 (6mo) • ₹999 (12mo).",
          "Virtual Wallet — ₹599 (3mo) • ₹999 (6mo) • ₹1,799 (12mo). Customers prepay & pay from a digital wallet.",
          "Loyalty Card — points, tiers, and digital loyalty cards (pricing set by HeadAdmin).",
          "Membership — Bronze/Silver/Gold paid memberships with discounts (pricing set by HeadAdmin).",
          "Combo Bundle — buy all 4 add-ons together at a discounted combo price (when enabled).",
          "Buy add-ons from Subscription page → Add-ons section, or from Settings → Add-ons.",
          "Each add-on unlocks instantly after Razorpay payment."
        ]
      },
      {
        tab: "Local (Desktop) Plan",
        steps: [
          "Runs as a desktop app — all data is stored locally on your PC (SQLite).",
          "Includes: POS, Orders, GST Billing, Inventory, Analytics, Khata, Promos, Combos, Variants.",
          "Excluded (cloud-only): Scan & QR Order, Digital QR Catalog, Multi-Store, WhatsApp Bill, E-Invoice, Cloud Backup, HeadAdmin/SuperAdmin analytics.",
          "Best for single-store owners who want offline-first, private, low-cost operation."
        ]
      },
      {
        tab: "Check Status",
        steps: [
          "Your current plan and expiry date are shown on the Dashboard under 'Subscription Status'.",
          "Ask the Bisionn Assistant: 'What is my current plan?'",
          "If expiring within 28 days, you'll see a warning badge.",
          "If expired, the store is frozen and redirected to the subscription page — no data is deleted."
        ]
      },
      {
        tab: "Renew / Upgrade",
        steps: [
          "Open the Subscription page from the dashboard or sidebar.",
          "Choose a tier (Starter / Pro / Local) and a duration (3 / 6 / 12 months).",
          "Pay via UPI/Razorpay and enter the transaction ID if asked.",
          "Subscription activates after payment verification.",
          "Upgrading Starter → Pro? Just purchase a Pro plan — it replaces the current one.",
          "Need an add-on (WhatsApp / Wallet / Loyalty / Membership)? Purchase it from the same page — it's billed separately."
        ]
      }
    ],
    tips: [
      "Pro 12-month plan = best per-month rate + every feature unlocked.",
      "Add-ons (WhatsApp Bill, Virtual Wallet, Loyalty, Membership) are NOT part of Pro — they are sold separately.",
      "Buying all 4 add-ons together? Ask HeadAdmin about the Combo Bundle discount.",
      "Renew at least a week before expiry to avoid service interruption.",
      "Local plan = your data stays on your PC. No internet needed for billing."
    ]
  },
  {
    id: "softwares",
    title: "My Softwares",
    icon: Blocks,
    description: "Add, configure, and manage your connected software products.",
    subGuides: [
      {
        tab: "Add Software",
        steps: [
          "Go to the 'My Softwares' tab from the sidebar.",
          "Click the 'Add Software' button at the top right.",
          "A dialog will appear showing all available software products.",
          "Click on any software card to add it to your store.",
          "You can add the same software multiple times (e.g., for different branches).",
          "The software card will appear on your dashboard immediately."
        ]
      },
      {
        tab: "Set URL",
        steps: [
          "After adding a software, click the 'Set URL' button on its card.",
          "Enter the URL of your software (e.g., https://your-app.lovable.app).",
          "Click the checkmark to save the URL.",
          "Once the URL is set, the 'Open' button becomes active.",
          "Click 'Open' or 'Check it out' to launch the software in a new tab."
        ]
      },
      {
        tab: "Rename Software",
        steps: [
          "Find the software card you want to rename.",
          "Click the 'T' (rename) icon in the bottom action bar.",
          "Enter your custom name (e.g., 'Branch 2 POS' instead of 'Store POS').",
          "Click the checkmark to save the new name.",
          "The custom name will display on the card instead of the default name."
        ]
      },
      {
        tab: "Edit & Delete",
        steps: [
          "Click the pencil icon to edit the software URL anytime.",
          "Click the trash icon to remove a software from your store.",
          "A confirmation dialog will appear before deletion — click 'Delete' to confirm.",
          "Use the toggle switch to temporarily enable or disable a software without deleting it.",
          "The 'Current' badge marks the software you are currently using."
        ]
      }
    ],
    tips: [
      "You can add the same software multiple times and rename each instance for different use cases.",
      "Disabled softwares are hidden but not deleted — re-enable them anytime.",
      "Always set the correct URL before sharing the software link with staff."
    ]
  },
  {
    id: "assistant",
    title: "Bisionn Assistant",
    icon: Bot,
    description: "AI-powered assistant to help you manage your store with natural language.",
    subGuides: [
      {
        tab: "Getting Started",
        steps: [
          "Click the 'Bisionn Assistant' tab from the sidebar.",
          "You'll see a chat interface — type your question or command.",
          "The assistant understands natural language, so just ask normally.",
          "Example: 'How do I add a catalog item?' or 'Show me today's orders'.",
          "The assistant provides step-by-step instructions and can guide you to the right page."
        ]
      },
      {
        tab: "What You Can Ask",
        steps: [
          "Catalog questions: 'How to add categories?', 'How to set variants?'",
          "Order queries: 'Show pending orders', 'How to use POS?'",
          "Settings help: 'How to set up UPI?', 'How to change my theme?'",
          "Analytics: 'What are my top selling items?', 'Show peak hours'",
          "Features: 'How to enable operations display?', 'How to set up cash counters?'",
          "Subscription: 'What is my current plan?', 'How to upgrade?'"
        ]
      },
      {
        tab: "Follow-Up Suggestions",
        steps: [
          "After each answer, the assistant suggests related follow-up questions.",
          "Click on any suggestion to instantly ask that question.",
          "Suggestions are contextual — they relate to your previous query.",
          "This helps you discover features you might not know about.",
          "You can always type your own question instead of using suggestions."
        ]
      },
      {
        tab: "Tips & Tricks",
        steps: [
          "Use the 'Clear Chat' button (trash icon) to start a fresh conversation.",
          "The assistant remembers context within the current session.",
          "Ask 'Show me my catalog summary' to get a quick overview of your catalog.",
          "Ask about any feature — the assistant covers all store management topics.",
          "If the assistant can't answer, raise a support ticket from the Help & Guide tab."
        ]
      }
    ],
    tips: [
      "The assistant is available 24/7 — use it anytime you're stuck.",
      "Try asking broad questions first, then drill down into specifics.",
      "The follow-up suggestions are a great way to learn about all available features."
    ]
  },
  {
    id: "download-app",
    title: "Download & Install App",
    icon: Download,
    description: "Install MEDIco Local on Windows, Mac, Android, and iOS devices.",
    subGuides: [
      {
        tab: "Windows",
        steps: [
          "Open MEDIco Local in Google Chrome or Microsoft Edge browser.",
          "Look for the install icon (⊕) in the address bar at the top right.",
          "Alternatively, click the 3-dot catalog (⋮) → 'Install MEDIco Local'.",
          "Click 'Install' in the confirmation popup.",
          "MEDIco Local will now open as a standalone desktop app — no browser bars!",
          "Find MEDIco Local in your Start Catalog or Desktop for quick access."
        ]
      },
      {
        tab: "Mac",
        steps: [
          "Open MEDIco Local in Google Chrome browser.",
          "Click the install icon (⊕) in the address bar at the top right.",
          "Or go to 3-dot catalog (⋮) → 'Install MEDIco Local'.",
          "Click 'Install' in the popup.",
          "MEDIco Local appears in your Applications folder and Launchpad.",
          "Open it anytime like a native Mac app."
        ]
      },
      {
        tab: "Android",
        steps: [
          "Open MEDIco Local in Google Chrome on your Android phone or tablet.",
          "You may see an 'Add to Home Screen' banner — tap it to install instantly.",
          "If no banner appears, tap the 3-dot catalog (⋮) at the top right.",
          "Tap 'Add to Home Screen' or 'Install App'.",
          "Tap 'Install' or 'Add' to confirm.",
          "MEDIco Local icon will appear on your home screen — tap to open like any app."
        ]
      },
      {
        tab: "iOS / iPhone / iPad",
        steps: [
          "Open MEDIco Local in Safari (must use Safari, not Chrome or other browsers).",
          "Tap the Share button (⬆️ square with arrow) at the bottom of the screen.",
          "Scroll down in the share catalog and tap 'Add to Home Screen'.",
          "Optionally edit the app name, then tap 'Add' in the top right.",
          "MEDIco Local icon appears on your home screen.",
          "Open it to use MEDIco Local as a full-screen app without Safari controls."
        ]
      },
      {
        tab: "Benefits",
        steps: [
          "Opens like a native app — no browser address bar or tabs.",
          "Faster loading times and smoother performance.",
          "Works offline for essential features like POS billing.",
          "Receive push notifications for new orders.",
          "Lightweight — takes minimal storage compared to traditional apps.",
          "Always up-to-date — no manual updates needed."
        ]
      }
    ],
    tips: [
      "Install MEDIco Local on your billing device for the best POS experience.",
      "On iOS, you must use Safari — other browsers don't support 'Add to Home Screen'.",
      "The installed app updates automatically, so you always have the latest features."
    ]
  },
  {
    id: "dues-khata",
    title: "Dues / Khata (Pay Later)",
    icon: FileText,
    description: "Track pay-later bills, partial payments, and customer outstanding balances across POS, receipts, and WhatsApp.",
    subGuides: [
      {
        tab: "What is Dues / Khata?",
        steps: [
          "Dues = digital khata / udhaar ledger for trusted customers who pay later.",
          "Tracked by customer phone number — every order updates the running balance.",
          "Use it for regulars, office tiffins, corporate accounts, or walk-ins short on cash.",
          "Replaces paper khata books with an auditable, real-time ledger.",
          "Works on top of any payment method — Cash, UPI, Card."
        ]
      },
      {
        tab: "Register a New Due",
        steps: [
          "Open the POS tab and add items to the cart.",
          "Enter the customer's 10-digit phone number — Previous Dues panel appears.",
          "Select 'Mark Due' in the dues block — CTA flips to red 'Due ₹(bill total)'.",
          "Click Confirm — the full bill amount is added to the customer's outstanding.",
          "No payment is taken now. The order saves with an 'On-Khata' badge.",
          "Toast confirms: Previous Dues, Amount Paid Now (₹0), New Due, Outstanding After."
        ]
      },
      {
        tab: "Clear Previous Dues",
        steps: [
          "Enter the customer's phone in POS — Previous Dues balance shows automatically.",
          "Tap 'Clear All' to collect this bill + the entire previous outstanding in one go.",
          "Or tap 'Partial Clear' and type the amount you want to collect from the old balance.",
          "Pick payment method (Cash / UPI / Card) for the amount being paid now.",
          "Confirm — remaining outstanding (if any) carries forward to the next visit."
        ]
      },
      {
        tab: "Where Dues Show Up",
        steps: [
          "POS receipt dialog — printed at billing time.",
          "Printable receipt — paper / thermal copy for the customer.",
          "WhatsApp e-bill at /bill/{slug}/{order} — customer can re-open anytime.",
          "Order Management → order detail dialog — for your records.",
          "All four surfaces show identical numbers: Previous Cleared, Paid Now, New Due, Outstanding After."
        ]
      },
      {
        tab: "Follow Up & Audit",
        steps: [
          "Open the Customers tab — every customer shows their current outstanding balance.",
          "Filter Orders by the 'On-Khata' badge to see all due-marked bills.",
          "Every dues action (clear / partial / mark / due_and_clear) is timestamped in the audit log.",
          "Send the WhatsApp bill link — customer sees their own outstanding instantly.",
          "Reconcile end-of-day: total bills - total dues = collected revenue."
        ]
      }
    ],
    tips: [
      "Always capture the customer's phone — dues are tracked by phone, not by name.",
      "Use Partial Clear to keep cash flowing — collect what they have, carry rest.",
      "POS blocks the order if the dues math doesn't balance — no bad data ever saves.",
      "Combine with Virtual Wallet for the opposite flow: prepaid balance instead of owed."
    ]
  },
  {
    id: "virtual-wallet",
    title: "Virtual Wallet (Prepaid)",
    icon: Wallet,
    description: "Let customers prepay into a digital wallet and pay every visit from their balance — better cash flow, faster checkout.",
    subGuides: [
      {
        tab: "What is Virtual Wallet?",
        steps: [
          "A prepaid balance attached to each customer's phone number.",
          "Customers recharge any amount once, then pay from it on every visit.",
          "You get cash upfront, customer gets faster checkout and a shareable balance link.",
          "Perfect for offices, regular monthly medicine buyers, senior citizens and loyal families.",
          "Sold as a paid add-on — separate from your main subscription plan."
        ]
      },
      {
        tab: "Subscribe & Enable",
        steps: [
          "Go to Settings → Add-ons (or click the Virtual Wallet toggle anywhere it's locked).",
          "Pick a duration: 3 months ₹599 • 6 months ₹999 • 12 months ₹1,799.",
          "Pay via Razorpay — the add-on unlocks instantly.",
          "Go to Settings → Modules and toggle 'Virtual Wallet' ON.",
          "Save — wallet controls now appear on every customer profile and inside POS."
        ]
      },
      {
        tab: "Recharge a Wallet",
        steps: [
          "Open POS or the Customers tab — find or create the customer with name + phone.",
          "Click 'Recharge Wallet' and enter the amount.",
          "Pick payment method (Cash / UPI / Card) — flows into your daily Cash Register.",
          "Optionally add a note (e.g. 'Diwali cashback offer').",
          "Confirm — balance updates instantly and is logged as a recharge transaction."
        ]
      },
      {
        tab: "Pay From Wallet",
        steps: [
          "Add items to the cart in POS and enter the customer's phone.",
          "If wallet balance is enough, 'Pay From Wallet' appears as a payment method.",
          "Click it — the bill total is deducted from the wallet in real time.",
          "Receipt prints 'Paid via Wallet ₹X • Wallet Balance After ₹Y'.",
          "Insufficient balance? POS blocks the deduction and asks for top-up or another method."
        ]
      },
      {
        tab: "Share Wallet Link",
        steps: [
          "Every customer gets a unique wallet URL (e.g. /wallet/{customer-id}).",
          "Customer sees live balance, recharge history, and deduction history — no login.",
          "Share via WhatsApp — they can re-open anytime to check their balance.",
          "Print the link or QR on receipts so customers can self-check.",
          "Link is private per customer — safe to share individually."
        ]
      },
      {
        tab: "Refunds & History",
        steps: [
          "Cancelling a wallet-paid order? Click 'Refund to Wallet' — amount is credited back instantly.",
          "Customer closing their account? Use the Refund button to return remaining balance.",
          "Every transaction (recharge / deduct / refund) stores amount, balance_after, order, method, note, and staff name.",
          "Open the customer profile to see full wallet timeline.",
          "Realtime sync — balance updates on every device the moment a transaction writes."
        ]
      },
      {
        tab: "Use Cases & Advantages",
        steps: [
          "Office accounts pre-load ₹5,000 once and spend over the month.",
          "Run cashback promos: 'Recharge ₹1,000, get ₹1,100' to drive bigger top-ups.",
          "Faster billing — no payment step for wallet-paying customers.",
          "Upfront cash flow — you're paid upfront, not after.",
          "Customer feels invested — comes back to use their balance.",
          "Better than dues: no follow-ups, no collection calls, no bad debt."
        ]
      }
    ],
    tips: [
      "Pair Wallet with a cashback promo to drive top-ups (5–10% bonus works well).",
      "Pitch recharges during slow hours — staff has time to explain the offer.",
      "Combine with Membership for the ultimate VIP tier: member discount + wallet bonus.",
      "Print the wallet QR on receipts so customers can self-check their balance.",
      "Every recharge / deduction is row-locked at the database — no double-spend, ever."
    ]
  },
  {
    id: "membership",
    title: "Membership (VIP Tiers)",
    icon: Crown,
    description: "Sell paid membership plans that unlock perks, discounts, and priority service for your most loyal customers.",
    subGuides: [
      {
        tab: "What is Membership?",
        steps: [
          "A paid loyalty tier — customer pays a one-time or recurring fee to become a member.",
          "Members get exclusive perks: % discount on every bill, priority orders, special catalog items, birthday rewards.",
          "Tracked by customer phone number — perks auto-apply at POS once recognized.",
          "Different from Stamp Card (visit-based free reward) and Wallet (prepaid balance).",
          "Best for stores with daily regulars, office crowds, and premium positioning."
        ]
      },
      {
        tab: "Create a Membership Plan",
        steps: [
          "Go to Settings → Membership Plans → Add Plan.",
          "Set name (e.g. 'Gold Member'), price, duration (1 / 3 / 6 / 12 months).",
          "Define perks: discount %, free items, priority flag, custom note.",
          "Optionally upload a member card design (shown on customer's digital card).",
          "Save — plan appears on customer profiles and the public membership page."
        ]
      },
      {
        tab: "Enroll a Customer",
        steps: [
          "Open POS or Customers tab → find/create customer with name + phone.",
          "Click 'Add Membership' → pick a plan.",
          "Collect payment (Cash / UPI / Card) — flows into your Cash Register.",
          "Membership activates instantly with expiry date set.",
          "Customer gets a shareable digital member card link (e.g. /membership/{id})."
        ]
      },
      {
        tab: "Apply Perks at POS",
        steps: [
          "Enter the customer's phone — a 'MEMBER' badge appears next to their name.",
          "Member discount auto-applies to the bill subtotal.",
          "Free / priority items unlock in the cart if the plan includes them.",
          "Receipt prints 'Member Discount ₹X • Plan: Gold • Expires: dd/mm/yyyy'.",
          "Expired membership? Badge turns grey and discount stops auto-applying."
        ]
      },
      {
        tab: "Renew & Manage",
        steps: [
          "Customer profile shows active plan, days remaining, and renewal button.",
          "Click 'Renew' before/after expiry — pick same or different plan.",
          "Cancel a membership anytime — perks stop at the end of the current term.",
          "Send WhatsApp reminders to members expiring this week (Customers → filter).",
          "View revenue from memberships in Analytics → Membership tab."
        ]
      },
      {
        tab: "Use Cases & Advantages",
        steps: [
          "Premium positioning — 'Member-only' catalog items justify higher prices.",
          "Upfront revenue — collect 6/12 months of value on day one.",
          "Lock-in regulars — they keep coming back to use their discount.",
          "Birthday & festival perks build emotional loyalty.",
          "Combine with Wallet: members get bonus % on every recharge.",
          "Combine with Stamp Card: members earn stamps faster (2x rate)."
        ]
      }
    ],
    tips: [
      "Start with one plan (e.g. ₹999 / 6 months / 10% off) — add tiers later.",
      "Pitch membership at billing time when the customer just had a a good visit.",
      "Show the savings on the receipt: 'You saved ₹X this visit as a Gold Member'.",
      "Auto-renewal reminders via WhatsApp drive 30–40% renewal rates.",
      "Member badge at POS also speeds up service — staff knows to prioritize."
    ]
  }
];

// Guides for features hidden from the admin dashboard or replaced by pharmacy guides.
const HIDDEN_GUIDE_IDS = new Set(["qrcodes", "catalog-access-control", "external-platforms", "online-platform-orders"]);
const pharmacyIds = new Set(pharmacyGuideSections.map((g) => g.id));

const inventorySubTabsGuide: GuideSection = {
  id: "inventory-sub-tabs",
  title: "Inventory Sub-Tabs",
  icon: InventoryInfoIcon,
  description: "What each sub-tab in Inventory Management is for. Tap the info button next to the tabs to see this inside the app.",
  subGuides: Object.entries(INVENTORY_TAB_INFO).map(([key, info]) => ({
    tab: info.title,
    steps: [
      info.purpose,
      ...info.usedFor.map((s) => `Used for: ${s}`),
      ...info.howItWorks,
      ...(INVENTORY_TAB_PREVENTS[key] ?? []).map((s) => `Helps you avoid: ${s}`),
    ],
  })),
  tips: ["Tap the info (i) button beside the sub-tabs for a quick explanation of the tab you are on."],
};

const accountancyGuideSections: GuideSection[] = [
  {
    id: "operational-expenses",
    title: "Operational Expenses",
    icon: Briefcase,
    description: "Record day-to-day business costs such as rent, electricity, salaries and transport, with GST and payee details.",
    subGuides: [
      {
        tab: "Add an Expense",
        steps: [
          "Open Operational Expenses from the sidebar and click Add Expense.",
          "Choose a category, enter what the expense was for and the date.",
          "Enter the payee (who was paid) and their GSTIN if the bill has one.",
          "Enter the amount and GST. Tick Has GST bill when the bill carries GST.",
          "Tick Recurring expense for costs that repeat, or Reimbursable for money owed back to staff.",
          "Optionally add a receipt link and internal notes, then save.",
          "Use the edit or delete icon on a row to change or remove an entry."
        ]
      },
      {
        tab: "Find & Export",
        steps: [
          "Search by description, payee, category or invoice number.",
          "The header shows this month's total and the total of the filtered list.",
          "Export the filtered period to Excel."
        ]
      },
      {
        tab: "Analytics",
        steps: [
          "Switch to the Analytics tab to see expenses by category and period.",
          "Use it to spot costs that are growing faster than sales."
        ]
      },
      {
        tab: "Where Data Is Stored",
        steps: [
          "Operational expenses are saved in the local database on this device (IndexedDB), so they work offline.",
          "They feed the P&L Statement and Balance Sheet automatically.",
          "Any schema change for these records is added only as a new file in supabase/migrations/."
        ]
      }
    ],
    tips: ["Record an expense on the day it is paid so the P&L stays accurate."]
  },
  {
    id: "inventory-expenses",
    title: "Inventory Expenses",
    icon: Package,
    description: "Purchases of medicines and stock from your vendors, with GST and payment status.",
    subGuides: [
      {
        tab: "Purchase Entries",
        steps: [
          "Open Inventory Expenses from the sidebar.",
          "Each purchase shows the vendor, amount, GST and payment status.",
          "Unpaid amounts are added to that vendor's dues in Vendors."
        ]
      },
      {
        tab: "Where Data Is Stored",
        steps: [
          "Purchases are saved in the local database on this device (IndexedDB).",
          "Purchase GST flows into the GST Reports purchase register.",
          "Any schema change for these records is added only as a new file in supabase/migrations/."
        ]
      }
    ],
    tips: ["Enter the supplier's invoice number so the purchase can be matched later in GSTR-2B."]
  },
  {
    id: "vendors",
    title: "Vendors",
    icon: Truck,
    description: "Every supplier you buy from or pay, with total spend, dues and settlement history.",
    subGuides: [
      {
        tab: "Vendor Summary",
        steps: [
          "Open Vendors from the sidebar.",
          "Summary cards show total and active vendors, total entries, total spent, total dues and vendors with dues.",
          "Vendors with dues are highlighted so you can plan payments."
        ]
      },
      {
        tab: "Vendor Transactions",
        steps: [
          "Open a vendor to see its transactions.",
          "The totals show the number of transactions, total amount, total paid and outstanding dues.",
          "Filter by period to check what was bought and paid in that period."
        ]
      },
      {
        tab: "Settle Dues",
        steps: [
          "Record a payment against the vendor to reduce its outstanding dues.",
          "Each settlement is kept in Vendor Settlement History.",
          "Settlements are recorded on this device only; nothing is sent to the vendor."
        ]
      },
      {
        tab: "Where Data Is Stored",
        steps: [
          "Vendor records and settlements are saved in the local database on this device (IndexedDB).",
          "Any schema change for vendors is added only as a new file in supabase/migrations/."
        ]
      }
    ],
    tips: ["Use the same vendor name every time so spend and dues add up correctly."]
  },
  {
    id: "pnl",
    title: "P&L Statement",
    icon: TrendingUp,
    description: "Profit and loss for a chosen period: sales, cost of medicines, expenses and net profit.",
    subGuides: [
      {
        tab: "Reading the Statement",
        steps: [
          "Open P&L Statement and choose the period.",
          "Sales (ex. GST) is shown first, less customer returns, giving net revenue.",
          "Less the cost of medicines sold gives gross profit.",
          "Less operating expenses gives net profit.",
          "Expenses by vendor shows where your spend went.",
          "A warning appears when expenses are higher than net revenue."
        ]
      },
      {
        tab: "Export",
        steps: [
          "Export the statement to Excel for your accountant.",
          "The Excel file uses the same figures as the screen."
        ]
      },
      {
        tab: "Where Data Is Stored",
        steps: [
          "The statement is calculated from bills, returns, purchases and expenses saved on this device (IndexedDB).",
          "Any schema change for these figures is added only as a new file in supabase/migrations/."
        ]
      }
    ],
    tips: ["Check the P&L after entering the month's expenses to confirm the profit makes sense."]
  },
  {
    id: "balance-sheet",
    title: "Balance Sheet",
    icon: Scale,
    description: "A snapshot of what the business holds, what it owes and its net position.",
    subGuides: [
      {
        tab: "Using It",
        steps: [
          "Open Balance Sheet and choose the period or date from the filter at the top.",
          "Review assets, liabilities and equity for that date.",
          "Vendor dues and unpaid expenses appear as liabilities."
        ]
      },
      {
        tab: "Export",
        steps: [
          "Export the balance sheet to Excel for your accountant."
        ]
      },
      {
        tab: "Where Data Is Stored",
        steps: [
          "The balance sheet is built from data saved on this device (IndexedDB).",
          "Any schema change for these figures is added only as a new file in supabase/migrations/."
        ]
      }
    ],
    tips: ["Settle vendor dues regularly so the liabilities shown are current."]
  },
  {
    id: "gst-reports",
    title: "GST Reports",
    icon: Receipt,
    description: "GSTR-1, GSTR-3B, HSN summary, registers, debit notes, GSTR-2B matching, ITC reversal and filing history.",
    subGuides: [
      {
        tab: "Tabs Overview",
        steps: [
          "Open GST Reports and choose the period.",
          "Summary shows the key GST figures for the period.",
          "GSTR-1 lists B2B invoices, B2C totals by rate, credit notes and documents issued by invoice series.",
          "GSTR-3B shows the outward supply and eligible ITC figures.",
          "HSN summary lists B2B and B2C totals by HSN code, quantity, value and tax.",
          "Sales register, Credit notes and Purchase register show the underlying entries.",
          "Checks flags missing or inconsistent data before you file.",
          "Excel export is available on the report tabs."
        ]
      },
      {
        tab: "Debit Notes & Purchase Returns",
        steps: [
          "Open the Debit notes tab to record goods sent back to a vendor.",
          "GST comes off input credit; the value reduces what you owe the vendor, except any refund received now.",
          "Print the debit note for the vendor."
        ]
      },
      {
        tab: "GSTR-2B Matching",
        steps: [
          "Open the GSTR-2B tab and import the GSTR-2B file from the GST portal.",
          "Purchases are matched against your purchase register.",
          "Unmatched lines are listed so you can follow up with the vendor before claiming credit."
        ]
      },
      {
        tab: "ITC Reversal",
        steps: [
          "Open the ITC reversal tab to see eligible ITC and the exempt share of turnover.",
          "It shows the Rule 42 reversal, the monthly Rule 43 reversal on capital goods and the total ITC to reverse.",
          "ITC after reversal is the figure to use for GSTR-3B."
        ]
      },
      {
        tab: "Filing History & Mark as Filed",
        steps: [
          "Open the Filing history tab after you file a period on the GST portal.",
          "Click Mark as filed for that period.",
          "A filed period is locked, so its figures cannot be changed from the accounts.",
          "Use the filing history as your record of what was filed and when."
        ]
      },
      {
        tab: "Where Data Is Stored",
        steps: [
          "GST reports, debit notes, GSTR-2B matches, ITC reversals and filing records are saved in the local database on this device (IndexedDB).",
          "Any schema change for these records is added only as a new file in supabase/migrations/."
        ]
      }
    ],
    tips: [
      "Run the Checks tab before you prepare GSTR-1 or GSTR-3B.",
      "Mark a period as filed only after the return is actually filed on the portal."
    ]
  },
];

const rawGuideSections: GuideSection[] = [
  ...pharmacyGuideSections,
  inventorySubTabsGuide,
  ...accountancyGuideSections,
  ...legacyGuideSections.filter((g) => !pharmacyIds.has(g.id) && !HIDDEN_GUIDE_IDS.has(g.id)),
];

// Customer-facing wording: "order" is shown as "bill" (ids are left untouched).
export const guideSections: GuideSection[] = rawGuideSections.map((g) => ({
  ...g,
  title: billify(g.title),
  description: billify(g.description),
  subGuides: g.subGuides.map((s) => ({ tab: billify(s.tab), steps: s.steps.map(billify) })),
  tips: g.tips?.map(billify),
}));
