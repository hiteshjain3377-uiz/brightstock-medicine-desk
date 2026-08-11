/**
 * In-memory demo Supabase replacement.
 *
 * Active ONLY when the current pathname starts with `/demo/`. Every read/write
 * is served from a seeded JS object graph. Nothing ever reaches the cloud.
 * State lives in module memory so a tab refresh re-imports and resets it.
 */

export const DEMO_STORE_ID = "demo-store-00000000-0000-0000-0000";
export const DEMO_USER_ID = "demo-user-00000000-0000-0000-0000";

export function isDemoMode(): boolean {
  if (typeof window === "undefined") return false;
  return window.location.pathname.startsWith("/demo/");
}

// ---------- seed ----------

const nowIso = new Date().toISOString();
const daysAgo = (n: number) => new Date(Date.now() - n * 86400000).toISOString();

function uuid() {
  return "dxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

type Row = Record<string, any>;
type Tables = Record<string, Row[]>;

function buildSeed(): Tables {
  const storeId = DEMO_STORE_ID;
  const cat = (name: string, order: number) => ({
    id: uuid(),
    store_id: storeId,
    name,
    display_order: order,
    is_active: true,
    created_at: nowIso,
    updated_at: nowIso,
  });
  const categories = [cat("Coffee", 0), cat("Tea", 1), cat("Snacks", 2), cat("Desserts", 3)];

  const item = (
    cat_id: string,
    name: string,
    price: number,
    veg = true,
    stock: number | null = null,
    pairing: string[] = [],
  ) => ({
    id: uuid(),
    store_id: storeId,
    category_id: cat_id,
    name,
    description: "",
    price,
    cost_price: Math.round(price * 0.4),
    image_url: null,
    is_available: true,
    is_vegetarian: veg,
    is_veg: veg,
    is_bestseller: false,
    tax_percentage: 5,
    display_order: 0,
    stock,
    recommended_pairing: pairing,
    created_at: nowIso,
    updated_at: nowIso,
  });

  const items: Row[] = [
    // Coffee
    item(categories[0].id, "Cappuccino", 180, true, 45, ["Brownie", "Cookies"]),
    item(categories[0].id, "Latte", 200, true, 38, ["Cheesecake", "Croissant"]),
    item(categories[0].id, "Espresso", 150, true, 60, ["Cookies"]),
    item(categories[0].id, "Americano", 140, true, 50, ["Brownie"]),
    item(categories[0].id, "Mocha", 220, true, 30, ["Brownie", "Ice Cream"]),
    item(categories[0].id, "Cold Brew", 240, true, 25, ["Cheesecake"]),
    item(categories[0].id, "Hazelnut Latte", 250, true, 28, ["Cookies"]),
    // Tea
    item(categories[1].id, "Masala Chai", 60, true, 80, ["Samosa", "Cookies"]),
    item(categories[1].id, "Green Tea", 80, true, 55, ["Veg Sandwich"]),
    item(categories[1].id, "Lemon Tea", 70, true, 40, ["Cookies"]),
    item(categories[1].id, "Iced Tea", 110, true, 35, ["Veg Sandwich"]),
    item(categories[1].id, "Kashmiri Kahwa", 120, true, 20, ["Brownie"]),
    // Snacks
    item(categories[2].id, "Veg Sandwich", 140, true, 22, ["Masala Chai", "Iced Tea"]),
    item(categories[2].id, "Chicken Roll", 220, false, 15, ["Cold Brew", "Iced Tea"]),
    item(categories[2].id, "Samosa", 40, true, 70, ["Masala Chai"]),
    item(categories[2].id, "Paneer Wrap", 180, true, 18, ["Iced Tea", "Cold Brew"]),
    item(categories[2].id, "French Fries", 130, true, 40, ["Cold Brew", "Iced Tea"]),
    item(categories[2].id, "Garlic Bread", 150, true, 25, ["Cappuccino", "Mocha"]),
    item(categories[2].id, "Pasta Alfredo", 260, true, 16, ["Cold Brew", "Mocha"]),
    // Desserts
    item(categories[3].id, "Brownie", 160, true, 24, ["Cappuccino", "Mocha"]),
    item(categories[3].id, "Cheesecake", 220, true, 14, ["Latte", "Cold Brew"]),
    item(categories[3].id, "Ice Cream", 120, true, 50, ["Mocha", "Brownie"]),
    item(categories[3].id, "Cookies", 90, true, 60, ["Espresso", "Masala Chai"]),
    item(categories[3].id, "Croissant", 130, true, 28, ["Latte", "Cappuccino"]),
    item(categories[3].id, "Chocolate Tart", 200, true, 18, ["Espresso", "Mocha"]),
    item(categories[3].id, "Tiramisu", 240, true, 12, ["Espresso", "Cappuccino"]),
  ];

  // Variants & modifiers (customize add-ons) for common items
  const findItem = (n: string) => items.find((x: any) => x.name === n)!;
  const variant = (item: any, name: string, price: number, order = 0) => ({
    id: uuid(), store_id: storeId, catalog_item_id: item.id, name, price,
    display_order: order, is_available: true, created_at: nowIso,
  });
  const modifier = (item: any, name: string, price: number, type = "addon") => ({
    id: uuid(), store_id: storeId, catalog_item_id: item.id, name, price,
    modifier_type: type, is_available: true, created_at: nowIso,
  });
  const itemVariants: Row[] = [
    variant(findItem("Cappuccino"), "Small", 0, 0),
    variant(findItem("Cappuccino"), "Regular", 30, 1),
    variant(findItem("Cappuccino"), "Large", 60, 2),
    variant(findItem("Latte"), "Regular", 0, 0),
    variant(findItem("Latte"), "Large", 50, 1),
    variant(findItem("Cold Brew"), "Regular", 0, 0),
    variant(findItem("Cold Brew"), "Large", 60, 1),
    variant(findItem("Veg Sandwich"), "Single", 0, 0),
    variant(findItem("Veg Sandwich"), "Double", 70, 1),
    variant(findItem("Masala Chai"), "Small", 0, 0),
    variant(findItem("Masala Chai"), "Large", 20, 1),
  ];
  const itemModifiers: Row[] = [
    modifier(findItem("Cappuccino"), "Extra Cream", 20),
    modifier(findItem("Cappuccino"), "Extra Shot", 30),
    modifier(findItem("Cappuccino"), "Hazelnut Syrup", 25),
    modifier(findItem("Latte"), "Extra Shot", 30),
    modifier(findItem("Latte"), "Vanilla Syrup", 25),
    modifier(findItem("Latte"), "Oat Milk", 40),
    modifier(findItem("Espresso"), "Extra Shot", 30),
    modifier(findItem("Mocha"), "Whipped Cream", 20),
    modifier(findItem("Mocha"), "Extra Chocolate", 25),
    modifier(findItem("Cold Brew"), "Vanilla Syrup", 25),
    modifier(findItem("Masala Chai"), "Extra Ginger", 10),
    modifier(findItem("Veg Sandwich"), "Add Cheese", 30),
    modifier(findItem("Veg Sandwich"), "Add Mayo", 15),
    modifier(findItem("Chicken Roll"), "Extra Spicy", 0),
    modifier(findItem("Chicken Roll"), "Add Cheese", 30),
    modifier(findItem("Brownie"), "With Ice Cream", 50),
    modifier(findItem("Pasta Alfredo"), "Add Chicken", 80),
    modifier(findItem("Pasta Alfredo"), "Extra Cheese", 30),
  ];




  // Staff are modeled as named counters + cash-register shifts (the cashier_name
  // field). This is how the real app tracks who is on shift.
  const staff = [
    { counter: "Counter 1", cashier: "Anita Verma" },
    { counter: "Counter 2", cashier: "Vikram Joshi" },
    { counter: "Counter 3", cashier: "Meera Kapoor" },
    { counter: "Drive-Thru", cashier: "Imran Khan" },
  ];
  const counters = staff.map((s) => ({
    id: uuid(),
    store_id: storeId,
    name: s.counter,
    is_active: true,
    created_at: daysAgo(45),
    updated_at: nowIso,
  }));

  const tables = Array.from({ length: 8 }).map((_, i) => ({
    id: uuid(),
    store_id: storeId,
    table_number: `T${i + 1}`,
    capacity: i < 4 ? 2 : i < 7 ? 4 : 6,
    status: "available",
    is_active: true,
    created_at: daysAgo(45),
    updated_at: nowIso,
  }));

  const customers = [
    { id: uuid(), store_id: storeId, name: "Aarav Sharma", phone: "9876543210", email: "aarav@example.com", wallet_balance: 250, created_at: daysAgo(55), updated_at: nowIso },
    { id: uuid(), store_id: storeId, name: "Priya Patel", phone: "9876543211", email: "priya@example.com", wallet_balance: 0, created_at: daysAgo(48), updated_at: nowIso },
    { id: uuid(), store_id: storeId, name: "Rahul Singh", phone: "9876543212", email: null, wallet_balance: 100, created_at: daysAgo(40), updated_at: nowIso },
    { id: uuid(), store_id: storeId, name: "Sneha Roy", phone: "9876543213", email: "sneha@example.com", wallet_balance: 50, created_at: daysAgo(30), updated_at: nowIso },
    { id: uuid(), store_id: storeId, name: "Karan Mehta", phone: "9876543214", email: null, wallet_balance: 0, created_at: daysAgo(22), updated_at: nowIso },
    { id: uuid(), store_id: storeId, name: "Divya Iyer", phone: "9876543215", email: "divya@example.com", wallet_balance: 320, created_at: daysAgo(14), updated_at: nowIso },
    { id: uuid(), store_id: storeId, name: "Mohit Gupta", phone: "9876543216", email: null, wallet_balance: 0, created_at: daysAgo(7), updated_at: nowIso },
    { id: uuid(), store_id: storeId, name: "Tanvi Desai", phone: "9876543217", email: null, wallet_balance: 0, created_at: daysAgo(3), updated_at: nowIso },
  ];

  // Historical orders for analytics — spread across last 60 days
  const orders: Row[] = [];
  const orderItems: Row[] = [];
  for (let i = 0; i < 60; i++) {
    const d = daysAgo(Math.floor(Math.random() * 60));
    const cust = customers[i % customers.length];
    const it = items[i % items.length];
    const qty = 1 + (i % 3);
    const subtotal = it.price * qty;
    const tax = Math.round(subtotal * 0.05);
    const total = subtotal + tax;
    const oid = uuid();
    const cn = counters[i % counters.length];
    orders.push({
      id: oid,
      store_id: storeId,
      order_number: `DEMO-${1000 + i}`,
      customer_id: cust.id,
      customer_name: cust.name,
      customer_phone: cust.phone,
      status: "completed",
      order_type: ["dine_in", "takeaway", "delivery"][i % 3],
      subtotal,
      tax_amount: tax,
      total_amount: total,
      payment_status: "paid",
      payment_method: ["cash", "upi", "card"][i % 3],
      stamp_reward_discount: 0,
      membership_discount: 0,
      milestone_discount: 0,
      promo_discount: 0,
      counter_name: cn.name,
      cashier_name: staff[i % staff.length].cashier,
      created_at: d,
      updated_at: d,
    });
    orderItems.push({
      id: uuid(),
      order_id: oid,
      catalog_item_id: it.id,
      name: it.name,
      quantity: qty,
      price: it.price,
      total: subtotal,
      created_at: d,
    });
  }

  // Active operations orders for today (accepted / preparing / ready)
  const operationsPlan = [
    { status: "preparing", minsAgo: 4, table: "T2", picks: [["Cappuccino", 2], ["Brownie", 1]] },
    { status: "preparing", minsAgo: 9, table: "T5", picks: [["Veg Sandwich", 1], ["Iced Tea", 2]] },
    { status: "accepted", minsAgo: 2, table: "T1", picks: [["Mocha", 1], ["Chocolate Tart", 1]] },
    { status: "accepted", minsAgo: 1, table: null, picks: [["Cold Brew", 2], ["Cookies", 3]] },
    { status: "ready", minsAgo: 14, table: "T7", picks: [["Pasta Alfredo", 1], ["Garlic Bread", 1], ["Latte", 1]] },
    { status: "preparing", minsAgo: 6, table: "T3", picks: [["Chicken Roll", 2], ["French Fries", 1], ["Cold Brew", 1]] },
  ];
  operationsPlan.forEach((k, idx) => {
    const oid = uuid();
    const cust = customers[idx % customers.length];
    const ts = new Date(Date.now() - k.minsAgo * 60_000).toISOString();
    const tbl = k.table ? tables.find((t: any) => t.table_number === k.table) : null;
    let subtotal = 0;
    const lineItems: Row[] = [];
    k.picks.forEach(([nm, qty]: any) => {
      const mi = items.find((x: any) => x.name === nm);
      if (!mi) return;
      const ls = (mi as any).price * qty;
      subtotal += ls;
      lineItems.push({
        id: uuid(), order_id: oid, catalog_item_id: (mi as any).id, name: nm,
        quantity: qty, price: (mi as any).price, total: ls,
        status: k.status === "ready" ? "ready" : "pending",
        created_at: ts,
      });
    });
    const tax = Math.round(subtotal * 0.05);
    orders.push({
      id: oid, store_id: storeId, order_number: `KIT-${200 + idx}`,
      customer_id: cust.id, customer_name: cust.name, customer_phone: cust.phone,
      status: k.status,
      order_type: tbl ? "dine_in" : "takeaway",
      table_id: tbl ? (tbl as any).id : null,
      subtotal, tax_amount: tax, total_amount: subtotal + tax,
      payment_status: "pending", payment_method: null,
      stamp_reward_discount: 0, membership_discount: 0, milestone_discount: 0, promo_discount: 0,
      counter_name: counters[idx % counters.length].name,
      cashier_name: staff[idx % staff.length].cashier,
      created_at: ts, updated_at: ts,
    });
    orderItems.push(...lineItems);
  });



  // Upcoming reservation calendar — next 7 days, 1-3 per day
  const reservations: Row[] = [];
  const reservationNames = ["Anil Kumar", "Pooja Shah", "Rajesh Nair", "Kavita Bose", "Sameer Ali", "Neha Jain", "Arjun Reddy", "Ritu Saxena", "Manish Pandey"];
  for (let day = 0; day < 7; day++) {
    const date = new Date(Date.now() + day * 86400000).toISOString().slice(0, 10);
    const slots = ["12:30", "14:00", "19:30", "20:30"];
    const count = 1 + (day % 3);
    for (let j = 0; j < count; j++) {
      const tbl = tables[(day + j) % tables.length];
      const name = reservationNames[(day * 3 + j) % reservationNames.length];
      reservations.push({
        id: uuid(),
        store_id: storeId,
        customer_name: name,
        customer_phone: `98000000${(day * 10 + j).toString().padStart(2, "0")}`,
        table_id: tbl.id,
        party_size: 2 + ((day + j) % 4),
        reservation_date: date,
        reservation_time: slots[j % slots.length],
        status: day === 0 && j === 0 ? "confirmed" : "pending",
        notes: null,
        created_at: nowIso,
        updated_at: nowIso,
      });
    }
  }

  // Cash register shifts — last 7 closed shifts, one open today
  const cashRegister: Row[] = [];
  for (let d = 1; d <= 7; d++) {
    const dayIso = daysAgo(d);
    for (const s of staff.slice(0, 2)) {
      cashRegister.push({
        id: uuid(),
        store_id: storeId,
        counter_name: s.counter,
        cashier_name: s.cashier,
        opening_balance: 2000,
        actual_cash: 2000 + Math.floor(1500 + Math.random() * 3000),
        expected_cash: 2000 + Math.floor(1500 + Math.random() * 3000),
        opened_at: dayIso,
        closed_at: dayIso,
        created_at: dayIso,
        updated_at: dayIso,
      });
    }
  }
  // Open shift for today on Counter 1
  cashRegister.push({
    id: uuid(),
    store_id: storeId,
    counter_name: staff[0].counter,
    cashier_name: staff[0].cashier,
    opening_balance: 2000,
    actual_cash: null,
    expected_cash: null,
    opened_at: nowIso,
    closed_at: null,
    created_at: nowIso,
    updated_at: nowIso,
  });

  // Expenses — last 30 days
  const expenseCats = ["Inventory", "Utilities", "Salary", "Rent", "Marketing"];
  const expenses: Row[] = Array.from({ length: 15 }).map((_, i) => ({
    id: uuid(),
    store_id: storeId,
    category: expenseCats[i % expenseCats.length],
    description: `${expenseCats[i % expenseCats.length]} expense #${i + 1}`,
    amount: 500 + Math.floor(Math.random() * 8000),
    expense_date: daysAgo(Math.floor(Math.random() * 30)).slice(0, 10),
    payment_method: ["cash", "upi", "card"][i % 3],
    created_at: nowIso,
    updated_at: nowIso,
  }));

  // Loyalty
  const stampSettings = [{
    id: uuid(),
    store_id: storeId,
    is_enabled: true,
    stamps_required: 10,
    reward_description: "Free coffee",
    minimum_order_amount: 100,
    created_at: nowIso,
    updated_at: nowIso,
  }];
  const customerStamps = customers.slice(0, 4).map((c, i) => ({
    id: uuid(),
    store_id: storeId,
    customer_phone: c.phone,
    customer_name: c.name,
    stamps: [7, 3, 9, 1][i],
    total_earned: [17, 13, 9, 1][i],
    last_stamp_at: daysAgo(i + 1),
    created_at: c.created_at,
    updated_at: nowIso,
  }));

  // Promotions
  const promoCodes: Row[] = [
    { id: uuid(), store_id: storeId, code: "WELCOME10", discount_type: "percentage", discount_value: 10, min_order_amount: 200, usage_limit: 100, used_count: 12, is_active: true, valid_from: daysAgo(30), valid_until: daysAgo(-60), created_at: daysAgo(30), updated_at: nowIso },
    { id: uuid(), store_id: storeId, code: "FLAT50", discount_type: "flat", discount_value: 50, min_order_amount: 300, usage_limit: 50, used_count: 4, is_active: true, valid_from: daysAgo(10), valid_until: daysAgo(-30), created_at: daysAgo(10), updated_at: nowIso },
  ];
  const milestones: Row[] = [
    { id: uuid(), store_id: storeId, threshold_amount: 500, discount_percentage: 5, is_active: true, created_at: nowIso, updated_at: nowIso },
    { id: uuid(), store_id: storeId, threshold_amount: 1000, discount_percentage: 10, is_active: true, created_at: nowIso, updated_at: nowIso },
  ];

  // Membership
  const membershipPlans: Row[] = [
    { id: uuid(), store_id: storeId, name: "Silver", tier: "silver", price: 499, duration_months: 6, discount_percentage: 5, is_active: true, created_at: nowIso, updated_at: nowIso },
    { id: uuid(), store_id: storeId, name: "Gold", tier: "gold", price: 999, duration_months: 12, discount_percentage: 10, is_active: true, created_at: nowIso, updated_at: nowIso },
  ];
  const customerMemberships: Row[] = [
    { id: uuid(), store_id: storeId, customer_id: customers[0].id, customer_phone: customers[0].phone, tier: "gold", plan_id: membershipPlans[1].id, amount_paid: 999, payment_status: "completed", start_date: daysAgo(20), end_date: daysAgo(-345), created_at: daysAgo(20), updated_at: nowIso },
    { id: uuid(), store_id: storeId, customer_id: customers[5].id, customer_phone: customers[5].phone, tier: "silver", plan_id: membershipPlans[0].id, amount_paid: 499, payment_status: "completed", start_date: daysAgo(10), end_date: daysAgo(-170), created_at: daysAgo(10), updated_at: nowIso },
  ];


  const store = {
    id: storeId,
    name: "Demo Café — Bandra",
    slug: "demo-store",
    status: "active",
    storage_mode: "cloud",
    operations_display_enabled: true,
    require_customer_details: false,
    cash_counters_enabled: true,
    address: "123 Demo Street, Bandra West, Mumbai",
    phone: "+91 90000 00000",
    email: "demo@salezy.in",
    gst_number: "27ABCDE1234F1Z5",
    currency: "INR",
    tax_percentage: 5,
    access_code: "DEM001",
    admin_password: "DEM001",
    logo_url: null,
    created_at: daysAgo(60),
    updated_at: nowIso,
    owner_user_id: DEMO_USER_ID,
  };

  // Additional branches (multi-store) for the StoreSwitcher
  const branchStores: Row[] = [
    { ...store, id: "demo-store-branch-andheri-0000-000000000000", name: "Demo Café — Andheri", slug: "demo-store-andheri", address: "44 Demo Road, Andheri East, Mumbai", access_code: "DEM002", admin_password: "DEM002", phone: "+91 90000 00001" },
    { ...store, id: "demo-store-branch-powai-0000-000000000000",   name: "Demo Café — Powai",   slug: "demo-store-powai",   address: "12 Hiranandani Gardens, Powai, Mumbai", access_code: "DEM003", admin_password: "DEM003", phone: "+91 90000 00002" },
  ];
  const linkedStores: Row[] = branchStores.map((b) => ({
    id: uuid(),
    owner_user_id: DEMO_USER_ID,
    primary_store_id: storeId,
    linked_store_id: b.id,
    created_at: daysAgo(30),
  }));

  const subscription = {
    id: uuid(),
    store_id: storeId,
    plan_type: "pro_yearly",
    amount: 9999,
    payment_status: "completed",
    start_date: daysAgo(30),
    end_date: daysAgo(-335),
    upi_transaction_id: "DEMO-TXN-001",
    created_at: daysAgo(30),
    updated_at: nowIso,
  };

  return {
    SALEzy_stores: [store, ...branchStores],
    SALEzy_store_subscriptions: [subscription],
    SALEzy_catalog_categories: categories,
    SALEzy_catalog_items: items,
    SALEzy_item_variants: itemVariants,
    SALEzy_item_modifiers: itemModifiers,

    SALEzy_store_counters: counters,
    SALEzy_store_tables: tables,
    SALEzy_table_reservations: reservations,
    SALEzy_customers: customers,
    SALEzy_customer_stamps: customerStamps,
    SALEzy_stamp_settings: stampSettings,
    SALEzy_customer_memberships: customerMemberships,
    SALEzy_membership_plans: membershipPlans,
    SALEzy_membership_settings: [],
    SALEzy_promo_codes: promoCodes,
    SALEzy_loyalty_discounts: [],
    SALEzy_discount_milestones: milestones,
    SALEzy_orders: orders,
    SALEzy_order_items: orderItems,
    SALEzy_expenses: expenses,
    SALEzy_food_aggregators: [],
    SALEzy_cash_register: cashRegister,
    SALEzy_settings: [],
    SALEzy_bill_records: [],
    SALEzy_customer_wallet_transactions: [],
    SALEzy_linked_stores: linkedStores,
    SALEzy_store_softwares: [],
    SALEzy_installed_addons: [],
    SALEzy_store_addon_subscriptions: [],
    SALEzy_store_addon_connections: [],
    SALEzy_combos: [],
    SALEzy_combo_items: [],
    SALEzy_occasion_catalogs: [],
    SALEzy_occasion_catalog_items: [],
    SALEzy_hero_banners: [],
    SALEzy_addon_plans: [],
    SALEzy_subscription_plans: [],
    SALEzy_support_tickets: [],
    SALEzy_ticket_replies: [],
    SALEzy_dashboard_banners: [],
    SALEzy_stamp_reminder_logs: [],
    SALEzy_head_admin_settings: [],
  };
}

// Fresh tables each module load. Refresh wipes state.
const tables: Tables = buildSeed();

function tableOf(name: string): Row[] {
  if (!tables[name]) tables[name] = [];
  return tables[name];
}

// ---------- query builder ----------

type FilterKind =
  | "eq" | "neq" | "gt" | "gte" | "lt" | "lte" | "is"
  | "in" | "like" | "ilike" | "contains" | "match" | "not";

interface Filter {
  kind: FilterKind;
  col?: string;
  val?: any;
  op?: string;
  obj?: Record<string, any>;
}

function applyFilters(rows: Row[], filters: Filter[]): Row[] {
  return rows.filter((r) =>
    filters.every((f) => {
      if (f.kind === "match") return Object.entries(f.obj || {}).every(([k, v]) => r[k] === v);
      const cur = r[f.col!];
      switch (f.kind) {
        case "eq": return cur === f.val;
        case "neq": return cur !== f.val;
        case "gt": return cur > f.val;
        case "gte": return cur >= f.val;
        case "lt": return cur < f.val;
        case "lte": return cur <= f.val;
        case "is": return cur === f.val;
        case "in": return Array.isArray(f.val) && f.val.includes(cur);
        case "not": return cur !== f.val;
        case "like":
        case "ilike": {
          const v = String(cur ?? "");
          const pat = String(f.val).replace(/%/g, ".*").replace(/_/g, ".");
          return new RegExp("^" + pat + "$", f.kind === "ilike" ? "i" : "").test(v);
        }
        case "contains": {
          if (!Array.isArray(cur) || !Array.isArray(f.val)) return false;
          return (f.val as any[]).every((n) => cur.includes(n));
        }
      }
      return true;
    }),
  );
}

function parseNestedAliases(selectCols: string | null): { alias: string; table: string }[] {
  if (!selectCols) return [];
  const out: { alias: string; table: string }[] = [];
  const re = /(\w+):(SALEzy_\w+)\(/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(selectCols))) out.push({ alias: m[1], table: m[2] });
  return out;
}

function makeBuilder(tableName: string) {
  let op: "select" | "insert" | "update" | "delete" | "upsert" = "select";
  let selectCols: string | null = null;
  const filters: Filter[] = [];
  let payload: Row | Row[] | undefined;
  let patch: Row | undefined;
  let order: { col: string; ascending: boolean } | undefined;
  let limit: number | undefined;
  let range: { from: number; to: number } | undefined;
  let single = false;
  let maybe = false;
  let countMode: "exact" | null = null;
  let headMode = false;

  const exec = async (): Promise<{ data: any; error: any; count?: number }> => {
    try {
      const t = tableOf(tableName);

      if (op === "insert" || op === "upsert") {
        const rows = Array.isArray(payload) ? payload : [payload!];
        const inserted: Row[] = [];
        for (const raw of rows) {
          const row: Row = { ...raw };
          if (!row.id) row.id = uuid();
          if (!row.created_at) row.created_at = new Date().toISOString();
          row.updated_at = new Date().toISOString();
          // upsert by id
          const existingIdx = op === "upsert" ? t.findIndex((r) => r.id === row.id) : -1;
          if (existingIdx >= 0) t[existingIdx] = { ...t[existingIdx], ...row };
          else t.push(row);
          inserted.push(row);
        }
        if (selectCols !== null) {
          const data = single || maybe ? inserted[0] : inserted;
          return { data, error: null };
        }
        return { data: null, error: null };
      }

      if (op === "delete") {
        const matched = applyFilters(t, filters);
        for (const r of matched) {
          const i = t.indexOf(r);
          if (i >= 0) t.splice(i, 1);
        }
        return { data: null, error: null };
      }

      if (op === "update") {
        const matched = applyFilters(t, filters);
        const updated: Row[] = [];
        for (const r of matched) {
          Object.assign(r, patch, { updated_at: new Date().toISOString() });
          updated.push(r);
        }
        if (selectCols !== null) {
          const data = single || maybe ? updated[0] : updated;
          return { data, error: null };
        }
        return { data: null, error: null };
      }

      // select
      let rows = applyFilters(t, filters);
      if (order) {
        rows = [...rows].sort((a, b) => {
          const av = a[order!.col];
          const bv = b[order!.col];
          if (av === bv) return 0;
          return (av > bv ? 1 : -1) * (order!.ascending ? 1 : -1);
        });
      }
      const fullCount = rows.length;
      if (range) rows = rows.slice(range.from, range.to + 1);
      if (limit) rows = rows.slice(0, limit);

      // nested joins
      for (const { alias, table } of parseNestedAliases(selectCols)) {
        const child = tableOf(table);
        for (const row of rows) {
          row[alias] = child.filter((c) => c.order_id === row.id || c.parent_id === row.id);
        }
      }

      if (headMode) return { data: null, error: null, count: fullCount };
      if (single) return { data: rows[0] ?? null, error: rows[0] ? null : { message: "No rows", code: "PGRST116" }, count: fullCount };
      if (maybe) return { data: rows[0] ?? null, error: null };
      return { data: rows, error: null, count: countMode === "exact" ? fullCount : undefined };
    } catch (e: any) {
      return { data: null, error: { message: e?.message ?? String(e) } };
    }
  };

  const builder: any = {
    select(cols?: string, opts?: { count?: "exact"; head?: boolean }) {
      selectCols = cols ?? "*";
      if (opts?.count) countMode = opts.count;
      if (opts?.head) headMode = true;
      return builder;
    },
    insert(p: any) { op = "insert"; payload = p; return builder; },
    upsert(p: any) { op = "upsert"; payload = p; return builder; },
    update(p: any) { op = "update"; patch = p; return builder; },
    delete() { op = "delete"; return builder; },
    eq(c: string, v: any) { filters.push({ kind: "eq", col: c, val: v }); return builder; },
    neq(c: string, v: any) { filters.push({ kind: "neq", col: c, val: v }); return builder; },
    gt(c: string, v: any) { filters.push({ kind: "gt", col: c, val: v }); return builder; },
    gte(c: string, v: any) { filters.push({ kind: "gte", col: c, val: v }); return builder; },
    lt(c: string, v: any) { filters.push({ kind: "lt", col: c, val: v }); return builder; },
    lte(c: string, v: any) { filters.push({ kind: "lte", col: c, val: v }); return builder; },
    is(c: string, v: any) { filters.push({ kind: "is", col: c, val: v }); return builder; },
    in(c: string, v: any[]) { filters.push({ kind: "in", col: c, val: v }); return builder; },
    not(c: string, _op: string, v: any) { filters.push({ kind: "not", col: c, val: v }); return builder; },
    like(c: string, v: any) { filters.push({ kind: "like", col: c, val: v }); return builder; },
    ilike(c: string, v: any) { filters.push({ kind: "ilike", col: c, val: v }); return builder; },
    contains(c: string, v: any) { filters.push({ kind: "contains", col: c, val: v }); return builder; },
    match(o: Record<string, any>) { filters.push({ kind: "match", obj: o }); return builder; },
    filter(c: string, opName: string, v: any) {
      const map: any = { eq: "eq", neq: "neq", gt: "gt", gte: "gte", lt: "lt", lte: "lte", like: "like", ilike: "ilike", is: "is" };
      if (map[opName]) filters.push({ kind: map[opName], col: c, val: v });
      return builder;
    },
    or() { return builder; },
    order(col: string, opts?: { ascending?: boolean }) {
      order = { col, ascending: opts?.ascending !== false };
      return builder;
    },
    limit(n: number) { limit = n; return builder; },
    range(from: number, to: number) { range = { from, to }; return builder; },
    single() { single = true; return builder; },
    maybeSingle() { maybe = true; return builder; },
    then(onF: any, onR?: any) { return exec().then(onF, onR); },
    catch(onR: any) { return exec().catch(onR); },
  };
  return builder;
}

export function demoFrom(table: string) {
  return makeBuilder(table);
}

export function demoRpc(_fn: string, _args?: Record<string, unknown>) {
  return Promise.resolve({ data: { status: "ok" }, error: null });
}

export function demoChannel(_name: string) {
  const stub: any = {
    on() { return stub; },
    subscribe(cb?: (status: string) => void) { try { cb?.("SUBSCRIBED"); } catch {} return stub; },
    unsubscribe() { return Promise.resolve("ok"); },
    send() { return Promise.resolve("ok"); },
  };
  return stub;
}

export function demoRemoveChannel(_ch: any) {
  return Promise.resolve("ok");
}

export const demoAuth = {
  getSession: async () => ({
    data: {
      session: {
        access_token: "demo-token",
        refresh_token: "demo-refresh",
        expires_in: 3600,
        token_type: "bearer",
        user: { id: DEMO_USER_ID, email: "demo@salezy.in", aud: "authenticated" },
      },
    },
    error: null,
  }),
  getUser: async () => ({
    data: { user: { id: DEMO_USER_ID, email: "demo@salezy.in", aud: "authenticated" } as any },
    error: null,
  }),
  onAuthStateChange: (_cb: any) => ({
    data: { subscription: { unsubscribe() {} } },
  }),
  signOut: async () => ({ error: null }),
  signInWithPassword: async () => ({ data: { user: null, session: null }, error: null }),
};

export const demoFunctions = {
  invoke: async (_name: string, _opts?: any) => ({ data: { status: "ok" }, error: null }),
};

export const demoStorage = {
  from(_bucket: string) {
    return {
      upload: async (path: string) => ({ data: { path }, error: null }),
      getPublicUrl: (path: string) => ({ data: { publicUrl: `/demo-asset/${path}` } }),
      remove: async () => ({ data: [], error: null }),
      list: async () => ({ data: [], error: null }),
      createSignedUrl: async (path: string) => ({ data: { signedUrl: `/demo-asset/${path}` }, error: null }),
    };
  },
};
