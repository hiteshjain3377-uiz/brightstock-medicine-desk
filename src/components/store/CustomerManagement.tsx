import { openWhatsAppShare } from "@/lib/whatsapp-share";
import { useState, useEffect } from "react";
import { customerKeyForOrder, isNameKey } from "@/lib/customer-name-key";
import { getGroupLoyalty, resolveWalletCustomer } from "@/lib/group-loyalty";
import { useSubscriptionTier } from "@/hooks/useSubscriptionTier";
import { supabase } from "@/lib/supabase";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Search, Users, Phone, ShoppingCart, RefreshCcw, Stamp, MessageCircle, Clock, Copy, IdCard, Crown, Plus, Cake, Gift, Wallet, TrendingUp, BookUser, AlertTriangle, Coins, Eye, ArrowDownCircle, ArrowUpCircle, Pencil } from "lucide-react";
import { Label } from "@/components/ui/label";
import { toast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { getCurrencyIcon } from "@/lib/currency-icons";
import { maskPhoneNumber } from "@/lib/phone-mask";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useCurrency } from "@/hooks/useCurrency";
import { buildLoyaltyCardUrl, encodeCustomerId } from "@/lib/customer-id";
import { buildWalletUrl, encodeWalletId, buildWalletWhatsAppMessage } from "@/lib/customer-wallet";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CustomerEntryActions } from "./CustomerEntryActions";
import { ReminderTemplatesDialog } from "./ReminderTemplatesDialog";
import { SendReminderDialog } from "./SendReminderDialog";
import { DEFAULT_TEMPLATES, loadReminderTemplates, type ReminderTemplate } from "@/lib/reminder-templates";
import { CustomerInsights, type VisitEntry } from "./CustomerInsights";
import { CustomerDirectory } from "./CustomerDirectory";

const formatVisitDate = (iso: string) => new Date(iso).toLocaleDateString();
const visitAgo = (iso: string) => {
  const d = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  return d <= 0 ? "today" : `${d}d ago`;
};

type Tier = "bronze" | "silver" | "gold";
const TIER_STYLES: Record<Tier, string> = {
  bronze: "bg-orange-subtle text-orange-subtle-foreground border-orange-subtle-foreground/30 dark:bg-muted dark:text-foreground dark:border-border",
  silver: "bg-muted text-muted-foreground border-border dark:bg-muted dark:text-foreground dark:border-border",
  gold: "bg-primary/10 text-primary border-primary/30 dark:bg-muted dark:text-foreground dark:border-border",
};

interface Customer {
  name: string;
  phone: string;
  total_orders: number;
  returns_count?: number;
  refunded?: number;
  total_spent: number;
  stamps: number;
  last_reminded_at?: string | null;
  last_reminder_channel?: string | null;
  reminder_count?: number;
  membership_tier?: Tier | null;
  membership_end?: string | null;
  birth_date?: string | null;
  dues_balance?: number;
  wallet_balance?: number;
  wallet_customer_id?: string | null;
  last_visit_at?: string | null;
  first_visit_at?: string | null;
}

interface DueLedgerEntry {
  id: string;
  event_type: string;
  amount: number;
  balance_after: number;
  order_number: string | null;
  created_at: string;
}

const formatRelative = (iso: string) => {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d}d ago`;
  return new Date(iso).toLocaleDateString();
};

interface CustomerManagementProps {
  storeId: string;
}

export const CustomerManagement = ({ storeId }: CustomerManagementProps) => {
  const { isPro } = useSubscriptionTier(storeId);
  const cs = useCurrency(storeId);
  const CurrencyIcon = getCurrencyIcon(cs);

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [view, setView] = useState<"list" | "insights" | "directory">("list");
  const [visitLog, setVisitLog] = useState<VisitEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [storeName, setStoreName] = useState<string>("");
  const [storeSlug, setStoreSlug] = useState("");
  const [reminderTemplates, setReminderTemplates] = useState<ReminderTemplate[]>(DEFAULT_TEMPLATES);
  const [reminderTarget, setReminderTarget] = useState<Customer | null>(null);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [stampsRequired, setStampsRequired] = useState<number>(10);
  const [rewardLabel, setRewardLabel] = useState<string>("");
  const [availablePlans, setAvailablePlans] = useState<{ tier: Tier; price: number; duration_months: number; birthday_discount_percentage?: number; special_discount_percentage?: number }[]>([]);
  const [assignTarget, setAssignTarget] = useState<Customer | null>(null);
  const [assignTier, setAssignTier] = useState<Tier>("bronze");
  const [assigning, setAssigning] = useState(false);
  const [birthdayFilter, setBirthdayFilter] = useState<"all" | "yesterday" | "today" | "tomorrow">("all");
  const [stampEnabled, setStampEnabled] = useState<boolean>(false);
  const [walletEnabled, setWalletEnabled] = useState<boolean>(false);
  const [membershipModuleEnabled, setMembershipModuleEnabled] = useState<boolean>(false);
  const [duesTarget, setDuesTarget] = useState<Customer | null>(null);
  const [duesLedger, setDuesLedger] = useState<DueLedgerEntry[]>([]);
  const [duesLoading, setDuesLoading] = useState(false);
  const [clearingDues, setClearingDues] = useState(false);
  const [clearMethod, setClearMethod] = useState<"cash" | "upi" | "card">("cash");
  const [partialAmount, setPartialAmount] = useState<string>("");
  const [walletTarget, setWalletTarget] = useState<Customer | null>(null);
  const [walletTxns, setWalletTxns] = useState<Array<{ id: string; type: string; amount: number; balance_after: number; payment_method: string | null; note: string | null; created_at: string }>>([]);
  const [walletTxnsLoading, setWalletTxnsLoading] = useState(false);
  const [editTarget, setEditTarget] = useState<Customer | null>(null);
  const [editPhone, setEditPhone] = useState("");
  const [editBirth, setEditBirth] = useState("");
  const [editSaving, setEditSaving] = useState(false);
  const [duesStats, setDuesStats] = useState<{
    clearedToday: number;
    clearedWeek: number;
    addedWeek: number;
    clearanceRate: number;
    ageing: { b1: number; b2: number; b3: number; b4: number };
  }>({ clearedToday: 0, clearedWeek: 0, addedWeek: 0, clearanceRate: 0, ageing: { b1: 0, b2: 0, b3: 0, b4: 0 } });
  const membershipEnabled = membershipModuleEnabled && availablePlans.length > 0;

  useEffect(() => {
    fetchCustomers();
    fetchStoreMeta();
    fetchDuesStats();
    let cancelled = false;
    setReminderTemplates(DEFAULT_TEMPLATES);
    setReminderTarget(null);
    setTemplatesOpen(false);
    setStoreSlug("");
    loadReminderTemplates(storeId).then(list => { if (!cancelled) setReminderTemplates(list); });
    return () => { cancelled = true; };
  }, [storeId]);

  const fetchDuesStats = async () => {
    try {
      const now = new Date();
      const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
      const sevenDaysAgo = new Date(now.getTime() - 7 * 86400000).toISOString();

      // Cleared today + week + added this week from audit log
      const { data: audit } = await (supabase as any)
        .from("medico_dues_audit_log")
        .select("action, amount_paid, previous_dues_cleared, new_due_amount, created_at")
        .eq("store_id", storeId)
        .gte("created_at", sevenDaysAgo);

      let clearedToday = 0;
      let clearedWeek = 0;
      let addedWeek = 0;
      (audit || []).forEach((r: any) => {
        const cleared = Number(r.previous_dues_cleared || 0);
        const added = Number(r.new_due_amount || 0);
        clearedWeek += cleared;
        addedWeek += added;
        if (r.created_at >= startOfToday) clearedToday += cleared;
      });
      const denom = clearedWeek + addedWeek;
      const clearanceRate = denom > 0 ? (clearedWeek / denom) * 100 : 0;

      // Ageing — for each customer with dues > 0, find oldest event in current debt run
      const { data: ledger } = await (supabase as any)
        .from("medico_customer_due_ledger")
        .select("customer_phone, balance_after, created_at")
        .eq("store_id", storeId)
        .order("created_at", { ascending: true });

      const runStart = new Map<string, string>();
      (ledger || []).forEach((row: any) => {
        const phone = row.customer_phone;
        if (!phone) return;
        const bal = Number(row.balance_after || 0);
        if (bal <= 0) {
          runStart.delete(phone);
        } else if (!runStart.has(phone)) {
          runStart.set(phone, row.created_at);
        }
      });

      const ageing = { b1: 0, b2: 0, b3: 0, b4: 0 };
      runStart.forEach((startedAt) => {
        const days = Math.floor((now.getTime() - new Date(startedAt).getTime()) / 86400000);
        if (days <= 7) ageing.b1 += 1;
        else if (days <= 30) ageing.b2 += 1;
        else if (days <= 60) ageing.b3 += 1;
        else ageing.b4 += 1;
      });

      setDuesStats({ clearedToday, clearedWeek, addedWeek, clearanceRate, ageing });
    } catch (e) {
      console.warn("fetchDuesStats failed:", e);
    }
  };

  const fetchStoreMeta = async () => {
    try {
      const [storeRes, settingsRes] = await Promise.all([
        (supabase as any).from("medico_stores").select("name, slug, wallet_enabled").eq("id", storeId).maybeSingle(),
        supabase
          .from("medico_stamp_settings")
          .select("stamps_required, reward_type, reward_value, reward_label, reward_max_discount, is_enabled")
          .eq("store_id", storeId)
          .maybeSingle(),
      ]);
      if (storeRes.data?.name) setStoreName(storeRes.data.name);
      setStoreSlug(storeRes.data?.slug || "");
      setWalletEnabled(!!(storeRes.data as any)?.wallet_enabled);
      if (settingsRes.data) {
        setStampEnabled(!!(settingsRes.data as any).is_enabled);
        setStampsRequired(Number(settingsRes.data.stamps_required) || 10);
        const s: any = settingsRes.data;
        let label = s.reward_label || "";
        if (!label) {
          if (s.reward_type === "percentage") label = `${s.reward_value}% off`;
          else if (s.reward_type === "flat") label = `flat discount`;
          else if (s.reward_type === "free_item") label = `a free item`;
        }
        setRewardLabel(label);
      }
    } catch (e) {
      console.error("Error fetching store meta:", e);
    }
  };

  const fetchCustomers = async () => {
    setLoading(true);
    try {
      // Aggregate customer data from orders + stamps + reminder logs + memberships + dues in parallel
      const [ordersRes, stampsRes, remindersRes, membershipsRes, plansRes, membershipModuleRes, duesRes, walletsRes] = await Promise.all([
        supabase
          .from("medico_orders")
          .select("customer_name, customer_phone, total_amount, payment_status, created_at").neq("status", "deleted")
          .eq("store_id", storeId)
          .or("customer_phone.neq.,customer_name.neq."),
        supabase
          .from("medico_customer_stamps")
          .select("customer_phone, stamps")
          .eq("store_id", storeId),
        (supabase as any)
          .from("medico_stamp_reminder_logs")
          .select("customer_phone, channel, sent_at")
          .eq("store_id", storeId)
          .order("sent_at", { ascending: false }),
        (supabase as any)
          .from("medico_customer_memberships")
          .select("customer_phone, tier, end_date, birth_date")
          .eq("store_id", storeId),
        (supabase as any)
          .from("medico_membership_plans")
          .select("tier, price, duration_months, is_enabled, birthday_discount_percentage, special_discount_percentage")
          .eq("store_id", storeId)
          .eq("is_enabled", true),
        (supabase as any)
          .from("medico_membership_settings")
          .select("is_enabled")
          .eq("store_id", storeId)
          .maybeSingle(),
        (supabase as any)
          .from("medico_customer_dues")
          .select("customer_phone, balance")
          .eq("store_id", storeId),
        (supabase as any)
          .from("medico_customers")
          .select("id, name, phone, wallet_balance")
          .eq("store_id", storeId),
      ]);

      if (ordersRes.error) throw ordersRes.error;
      if (stampsRes.error) throw stampsRes.error;

      setMembershipModuleEnabled(!!(membershipModuleRes as any)?.data?.is_enabled);
      setAvailablePlans((plansRes?.data || []) as any);

      const duesMap = new Map<string, number>();
      ((duesRes as any)?.data || []).forEach((d: any) => {
        if (d.customer_phone) duesMap.set(d.customer_phone, Number(d.balance) || 0);
      });

      const walletMap = new Map<string, { id: string; balance: number }>();
      ((walletsRes as any)?.data || []).forEach((w: any) => {
        if (w.phone) walletMap.set(w.phone, { id: w.id, balance: Number(w.wallet_balance) || 0 });
      });
      const membershipMap = new Map<string, { tier: Tier; end: string | null; birth_date: string | null }>();
      ((membershipsRes as any)?.data || []).forEach((m: any) => {
        if (m.customer_phone) membershipMap.set(m.customer_phone, { tier: m.tier, end: m.end_date, birth_date: m.birth_date });
      });

      const stampsMap = new Map<string, number>();
      (stampsRes.data || []).forEach((s) => {
        if (s.customer_phone) stampsMap.set(s.customer_phone, Number(s.stamps) || 0);
      });

      // Build reminder map: latest sent_at + count per phone
      const reminderMap = new Map<string, { last: string; channel: string; count: number }>();
      (remindersRes.data || []).forEach((r: any) => {
        if (!r.customer_phone) return;
        const existing = reminderMap.get(r.customer_phone);
        if (existing) {
          existing.count += 1;
        } else {
          reminderMap.set(r.customer_phone, { last: r.sent_at, channel: r.channel || "whatsapp", count: 1 });
        }
      });

      // Group by phone number
      const customerMap = new Map<string, Customer>();
      ((walletsRes as any)?.data || []).forEach((contact: { name: string; phone: string }) => {
        if (!contact.phone) return;
        customerMap.set(contact.phone, {
          name: contact.name || "Unknown", phone: contact.phone,
          total_orders: 0, total_spent: 0, stamps: stampsMap.get(contact.phone) || 0,
        });
      });
      (ordersRes.data || []).forEach((order) => {
        const phone = customerKeyForOrder(order.customer_phone, order.customer_name);
        if (!phone) return;
        const existing = customerMap.get(phone);
        if (existing) {
          existing.total_orders += 1;
          existing.total_spent += order.payment_status === "paid" ? Number(order.total_amount) : 0;
          // Use most recent name
          if (order.customer_name) existing.name = order.customer_name;
        } else {
          customerMap.set(phone, {
            name: order.customer_name || "Unknown",
            phone,
            total_orders: 1,
            total_spent: order.payment_status === "paid" ? Number(order.total_amount) : 0,
            stamps: stampsMap.get(phone) || 0,
          });
        }
      });

      // Visit history: last / first bill date per customer
      const visits: VisitEntry[] = [];
      (ordersRes.data || []).forEach((order: any) => {
        const key = customerKeyForOrder(order.customer_phone, order.customer_name);
        if (!key || !order.created_at) return;
        visits.push({ key, at: order.created_at });
        const c = customerMap.get(key);
        if (!c) return;
        if (!c.last_visit_at || order.created_at > c.last_visit_at) c.last_visit_at = order.created_at;
        if (!c.first_visit_at || order.created_at < c.first_visit_at) c.first_visit_at = order.created_at;
      });
      setVisitLog(visits);

      // LINKup shared loyalty: stamps, wallet and membership across grouped branches
      const groupMap = new Map<string, Awaited<ReturnType<typeof getGroupLoyalty>>>();
      await Promise.all(
        Array.from(customerMap.keys()).filter((k) => !isNameKey(k)).map(async (phone) => {
          const g = await getGroupLoyalty(storeId, phone).catch(() => null);
          if (g) groupMap.set(phone, g);
        }),
      );
      groupMap.forEach((g, phone) => {
        stampsMap.set(phone, g.stamps);
        const w = walletMap.get(phone);
        walletMap.set(phone, { id: w?.id ?? "", balance: g.wallet_balance });
        if (g.membership && !membershipMap.has(phone)) {
          membershipMap.set(phone, { tier: g.membership.tier, end: g.membership.end_date ?? null, birth_date: g.membership.birth_date ?? null });
        }
      });

      // Apply latest stamps + reminder + membership + dues info for existing entries
      const now = Date.now();
      customerMap.forEach((c, phone) => {
        c.stamps = stampsMap.get(phone) || 0;
        c.dues_balance = duesMap.get(phone) || 0;
        const w = walletMap.get(phone);
        c.wallet_balance = w?.balance || 0;
        c.wallet_customer_id = w?.id || null;
        const r = reminderMap.get(phone);
        if (r) {
          c.last_reminded_at = r.last;
          c.last_reminder_channel = r.channel;
          c.reminder_count = r.count;
        }
        const m = membershipMap.get(phone);
        if (m && (!m.end || new Date(m.end).getTime() > now)) {
          c.membership_tier = m.tier;
          c.membership_end = m.end;
          c.birth_date = m.birth_date;
        }
      });

      // Customer returns: count + refunded per phone
      try {
        const { data: rets } = await (supabase as any).from("medico_customer_returns")
          .select("customer_phone, refund_amount, return_group_id").eq("store_id", storeId).not("customer_phone", "is", null);
        const seen = new Set<string>();
        (rets || []).forEach((r: any) => {
          const c = customerMap.get(r.customer_phone);
          if (!c) return;
          const g = `${r.customer_phone}:${r.return_group_id}`;
          if (!seen.has(g)) { seen.add(g); c.returns_count = (c.returns_count || 0) + 1; }
          c.refunded = (c.refunded || 0) + (Number(r.refund_amount) || 0);
        });
      } catch { /* returns table optional */ }

      const sorted = Array.from(customerMap.values()).sort((a, b) => b.total_spent - a.total_spent);
      setCustomers(sorted);
    } catch (error) {
      console.error("Error fetching customers:", error);
    } finally {
      setLoading(false);
    }
  };

  const matchesBirthday = (birth: string | null | undefined, offsetDays: number) => {
    if (!birth) return false;
    const m = birth.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return false;
    const target = new Date();
    target.setDate(target.getDate() + offsetDays);
    return Number(m[2]) === target.getMonth() + 1 && Number(m[3]) === target.getDate();
  };

  const yesterdayBirthdayCount = customers.filter((c) => matchesBirthday(c.birth_date, -1)).length;
  const todayBirthdayCount = customers.filter((c) => matchesBirthday(c.birth_date, 0)).length;
  const tomorrowBirthdayCount = customers.filter((c) => matchesBirthday(c.birth_date, 1)).length;

  const filtered = customers.filter((c) => {
    const matchesSearch =
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.phone.includes(searchQuery);
    if (!matchesSearch) return false;
    if (birthdayFilter === "yesterday") return matchesBirthday(c.birth_date, -1);
    if (birthdayFilter === "today") return matchesBirthday(c.birth_date, 0);
    if (birthdayFilter === "tomorrow") return matchesBirthday(c.birth_date, 1);
    return true;
  });

  const openReminder = (c: Customer) => {
    if (isNameKey(c.phone)) return;
    if (!c.phone.replace(/[^0-9]/g, "")) {
      toast({ title: "No phone number", description: "Cannot send reminder.", variant: "destructive" });
      return;
    }
    setReminderTarget(c);
  };

  const reminderContext = (c: Customer) => ({
    customer_name: c.name,
    store_name: storeName,
    stamps: stampEnabled ? c.stamps : null,
    stamps_required: stampEnabled ? stampsRequired : null,
    reward: rewardLabel || undefined,
    loyalty_link: stampEnabled ? buildLoyaltyCardUrl(storeId, c.phone) : "",
    menu_link: storeSlug ? `${window.location.origin}/menu/${storeSlug}` : "",
    dues_amount: c.dues_balance && c.dues_balance > 0 ? `${cs}${c.dues_balance.toFixed(2)}` : "",
    wallet_balance: c.wallet_balance != null ? `${cs}${Number(c.wallet_balance).toFixed(2)}` : "",
  });

  const sendReminder = async (c: Customer, message: string, template?: ReminderTemplate) => {
    const nowIso = new Date().toISOString();
    try {
      const { error: logError } = await (supabase as any).from("medico_stamp_reminder_logs").insert({
        store_id: storeId,
        customer_phone: c.phone,
        customer_name: c.name,
        channel: "whatsapp",
        stamps_at_send: c.stamps,
        stamps_required: stampsRequired,
        message_preview: `${template ? `[${template.name}] ` : ""}${message}`.slice(0, 200),
        sent_at: nowIso,
      });
      if (logError) console.error("Failed to log reminder:", logError);
      setCustomers((prev) =>
        prev.map((cust) =>
          cust.phone === c.phone
            ? { ...cust, last_reminded_at: nowIso, last_reminder_channel: "whatsapp", reminder_count: (cust.reminder_count || 0) + 1 }
            : cust
        )
      );
    } catch (e) {
      console.error("Reminder log error:", e);
    }
    setReminderTarget(null);
    openWhatsAppShare(c.phone, message);
    toast({ title: "Opening WhatsApp", description: `Reminder ready for ${c.name}` });
  };

  const isBirthdayToday = (birth: string | null | undefined) => {
    if (!birth) return false;
    // Parse YYYY-MM-DD safely (timezone-safe)
    const m = birth.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return false;
    const today = new Date();
    return Number(m[2]) === today.getMonth() + 1 && Number(m[3]) === today.getDate();
  };

  const sendBirthdayWish = (c: Customer) => {
    const phone = c.phone.replace(/[^0-9]/g, "");
    if (!phone) {
      toast({ title: "No phone number", variant: "destructive" });
      return;
    }
    const plan = availablePlans.find((p) => p.tier === c.membership_tier);
    const discount = Number(plan?.birthday_discount_percentage || 0);
    const tierLbl = (c.membership_tier || "").toUpperCase();
    const brand = storeName || "our store";
    const cardUrl = c.membership_tier
      ? `${window.location.origin}/membership-card/${encodeCustomerId(storeId, c.phone)}`
      : "";

    const discountLine = discount > 0
      ? `🎁 As our valued ${tierLbl} member, enjoy a special *${discount}% Birthday Discount* on your next visit!\n\n`
      : `🎁 Visit us today and enjoy something special on the house!\n\n`;

    const message =
      `🎂 *Happy Birthday, ${c.name}!* 🎉\n\n` +
      `Wishing you a day full of joy, laughter, and delicious moments from all of us at *${brand}* 💛\n\n` +
      discountLine +
      (cardUrl ? `🎫 Show your membership card to claim:\n${cardUrl}\n\n` : "") +
      `🥳 Come celebrate with us — your treat is waiting!`;

    openWhatsAppShare(c.phone, message);
    toast({ title: "Birthday wish ready", description: `Opening WhatsApp for ${c.name}` });
  };

  const confirmAssignMembership = async () => {
    if (!assignTarget) return;
    const plan = availablePlans.find((p) => p.tier === assignTier);
    if (!plan) return toast({ title: "Plan not found", variant: "destructive" });
    setAssigning(true);
    const start = new Date();
    const end = new Date(start);
    end.setMonth(end.getMonth() + (plan.duration_months || 12));
    const { error } = await (supabase as any)
      .from("medico_customer_memberships")
      .upsert(
        {
          store_id: storeId,
          customer_phone: assignTarget.phone,
          customer_name: assignTarget.name,
          tier: assignTier,
          start_date: start.toISOString(),
          end_date: end.toISOString(),
          amount_paid: plan.price,
          payment_status: "completed",
        },
        { onConflict: "store_id,customer_phone" }
      );
    setAssigning(false);
    if (error) {
      console.error(error);
      toast({ title: "Failed to assign", description: error.message, variant: "destructive" });
      return;
    }
    setCustomers((prev) =>
      prev.map((c) =>
        c.phone === assignTarget.phone ? { ...c, membership_tier: assignTier, membership_end: end.toISOString() } : c
      )
    );
    toast({ title: "Membership assigned", description: `${assignTarget.name} → ${assignTier.toUpperCase()}` });
    setAssignTarget(null);
  };

  const openEdit = (c: Customer) => {
    setEditTarget(c);
    setEditPhone(c.phone || "");
    setEditBirth(c.birth_date ? c.birth_date.slice(0, 10) : "");
  };

  const saveEdit = async () => {
    if (!editTarget) return;
    const oldPhone = editTarget.phone;
    const newPhone = (editPhone || "").replace(/[^0-9]/g, "");
    if (!newPhone || newPhone.length < 7) {
      toast({ title: "Invalid phone", description: "Enter a valid phone number.", variant: "destructive" });
      return;
    }
    const birth = editBirth ? editBirth : null;
    setEditSaving(true);
    try {
      // 1. Propagate phone change across all related SALEzy_* tables
      if (newPhone !== oldPhone) {
        // Ensure no other customer already has this phone
        const { data: clash } = await (supabase as any)
          .from("medico_orders")
          .select("id").neq("status", "deleted")
          .eq("store_id", storeId)
          .eq("customer_phone", newPhone)
          .limit(1);
        if (clash && clash.length > 0) {
          toast({ title: "Phone in use", description: "Another customer already uses this phone.", variant: "destructive" });
          setEditSaving(false);
          return;
        }
        const tables = [
          "medico_orders",
          "medico_customer_memberships",
          "medico_customer_stamps",
          "medico_customer_dues",
          "medico_customer_due_ledger",
          "medico_stamp_reminder_logs",
          "medico_stamp_credit_log",
          "medico_stamp_revert_log",
          "medico_bill_records",
          "medico_table_reservations",
        ];
        for (const t of tables) {
          await (supabase as any)
            .from(t)
            .update({ customer_phone: newPhone })
            .eq("store_id", storeId)
            .eq("customer_phone", oldPhone);
        }
        // medico_customers (wallet) uses "phone" column
        await (supabase as any)
          .from("medico_customers")
          .update({ phone: newPhone })
          .eq("store_id", storeId)
          .eq("phone", oldPhone);
      }

      // 2. Save birthday — update existing membership row first
      if (birth !== (editTarget.birth_date ? editTarget.birth_date.slice(0, 10) : null)) {
        const { data: existing } = await (supabase as any)
          .from("medico_customer_memberships")
          .select("id")
          .eq("store_id", storeId)
          .eq("customer_phone", newPhone)
          .maybeSingle();
        if (existing && (existing as any).id) {
          await (supabase as any)
            .from("medico_customer_memberships")
            .update({ birth_date: birth })
            .eq("id", (existing as any).id);
        } else if (birth) {
          // No membership row — create a minimal placeholder to hold the birthday
          await (supabase as any)
            .from("medico_customer_memberships")
            .insert({
              store_id: storeId,
              customer_phone: newPhone,
              customer_name: editTarget.name,
              tier: "bronze",
              payment_status: "none",
              amount_paid: 0,
              birth_date: birth,
            });
        }
      }

      setCustomers((prev) =>
        prev.map((c) =>
          c.phone === oldPhone ? { ...c, phone: newPhone, birth_date: birth } : c
        )
      );
      toast({ title: "Customer updated" });
      setEditTarget(null);
    } catch (e: any) {
      console.error(e);
      toast({ title: "Failed to save", description: e?.message || String(e), variant: "destructive" });
    } finally {
      setEditSaving(false);
    }
  };


  const reloadLedger = async (phone: string) => {
    const { data } = await (supabase as any)
      .from("medico_customer_due_ledger")
      .select("id, event_type, amount, balance_after, order_number, created_at")
      .eq("store_id", storeId)
      .eq("customer_phone", phone)
      .order("created_at", { ascending: false })
      .limit(100);
    setDuesLedger((data || []) as DueLedgerEntry[]);
  };

  const openDuesDialog = async (c: Customer) => {
    setDuesTarget(c);
    setDuesLedger([]);
    setPartialAmount("");
    setClearMethod("cash");
    setDuesLoading(true);
    await reloadLedger(c.phone);
    setDuesLoading(false);
  };

  const openWalletDialog = async (c: Customer) => {
    if (!c.wallet_customer_id) return;
    setWalletTarget(c);
    setWalletTxns([]);
    setWalletTxnsLoading(true);
    try {
      const { data } = await (supabase as any)
        .from("medico_customer_wallet_transactions")
        .select("id, type, amount, balance_after, payment_method, note, created_at")
        .eq("store_id", storeId)
        .eq("customer_id", c.wallet_customer_id)
        .order("created_at", { ascending: false })
        .limit(200);
      setWalletTxns((data as any[]) || []);
    } catch (e) {
      toast({ title: "Could not load wallet transactions", variant: "destructive" });
    } finally {
      setWalletTxnsLoading(false);
    }
  };

  const clearDues = async (mode: "all" | "partial") => {
    if (!duesTarget) return;
    const balance = Number(duesTarget.dues_balance || 0);
    if (balance <= 0) {
      toast({ title: "No dues to clear", variant: "destructive" });
      return;
    }
    let amount = balance;
    if (mode === "partial") {
      const parsed = Number(partialAmount);
      if (!parsed || parsed <= 0) {
        toast({ title: "Enter a valid amount", variant: "destructive" });
        return;
      }
      if (parsed > balance) {
        toast({ title: "Amount exceeds outstanding", variant: "destructive" });
        return;
      }
      amount = parsed;
    }
    setClearingDues(true);
    try {
      const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "");
      const { data, error } = await (supabase as any).rpc("medico_apply_customer_due", {
        _store_id: storeId,
        _customer_phone: duesTarget.phone,
        _customer_name: duesTarget.name,
        _order_id: null,
        _order_number: `KHATA-${clearMethod.toUpperCase()}-${stamp}`,
        _add: 0,
        _clear: amount,
      });
      if (error) throw error;
      try {
        await (supabase as any).from("medico_dues_audit_log").insert({
          store_id: storeId,
          order_id: null,
          order_number: null,
          customer_phone: duesTarget.phone,
          customer_name: duesTarget.name,
          actor_counter: "admin-customers-tab",
          action: mode === "all" ? "clear_all" : "partial_clear",
          bill_total: 0,
          previous_due_balance: balance,
          previous_dues_cleared: amount,
          new_due_amount: 0,
          amount_paid: amount,
          remaining_dues_after: Math.max(0, balance - amount),
        });
      } catch (e) {
        console.warn("dues audit log skipped:", e);
      }
      const newBalance = Number((data as any)?.balance ?? Math.max(0, balance - amount));
      toast({
        title: mode === "all" ? "All dues cleared" : "Partial dues cleared",
        description: `${duesTarget.name}: ${cs}${amount.toFixed(2)} via ${clearMethod.toUpperCase()} • Outstanding: ${cs}${newBalance.toFixed(2)}`,
      });
      setCustomers((prev) =>
        prev.map((c) => (c.phone === duesTarget!.phone ? { ...c, dues_balance: newBalance } : c))
      );
      setDuesTarget((t) => (t ? { ...t, dues_balance: newBalance } : t));
      setPartialAmount("");
      await reloadLedger(duesTarget.phone);
      fetchDuesStats();
    } catch (err: any) {
      console.error("clearDues failed:", err);
      toast({ title: "Failed to clear dues", description: err.message, variant: "destructive" });
    } finally {
      setClearingDues(false);
    }
  };

  const totalCustomers = customers.length;
  const repeatCustomers = customers.filter((c) => c.total_orders > 1).length;
  const totalRevenue = customers.reduce((sum, c) => sum + c.total_spent, 0);
  const totalDues = customers.reduce((sum, c) => sum + (c.dues_balance || 0), 0);
  const duesCustomersCount = customers.filter((c) => (c.dues_balance || 0) > 0).length;
  const totalWalletBalance = customers.reduce((sum, c) => sum + (c.wallet_balance || 0), 0);
  const walletCustomersCount = customers.filter((c) => (c.wallet_balance || 0) > 0).length;

  return (
    <div className="space-y-6">
      <div data-admin-page-header className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Customers</h2>
          <p className="text-sm text-muted-foreground">{view === "list" ? "Customer data from bills" : view === "insights" ? "Visit trends and customer activity" : "Every customer with their latest service"}</p>
        </div>
      </div>

      <div role="tablist" aria-label="Customer views" className="inline-flex max-w-full flex-wrap items-center gap-1 rounded-xl bg-muted p-1.5 text-foreground">
        <button type="button" role="tab" aria-selected={view === "list"} data-state={view === "list" ? "active" : "inactive"} onClick={() => setView("list")} className="flex h-9 items-center gap-2 whitespace-nowrap rounded-lg px-4 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm">
          <Users className="w-4 h-4" />Customer List
        </button>
        <button type="button" role="tab" aria-selected={view === "insights"} data-state={view === "insights" ? "active" : "inactive"} onClick={() => setView("insights")} className="flex h-9 items-center gap-2 whitespace-nowrap rounded-lg px-4 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm">
          <TrendingUp className="w-4 h-4" />Customer Insights
        </button>
        <button type="button" role="tab" aria-selected={view === "directory"} data-state={view === "directory" ? "active" : "inactive"} onClick={() => setView("directory")} className="flex h-9 items-center gap-2 whitespace-nowrap rounded-lg px-4 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm">
          <BookUser className="w-4 h-4" />Customer Directory
        </button>
      </div>

      {view === "insights" && (
        <>
          <CustomerInsights customers={customers} visits={visitLog} onRemind={(c) => { const full = customers.find((x) => x.phone === c.phone); if (full) openReminder(full); }} />
        </>
      )}

      {view === "directory" && <CustomerDirectory storeId={storeId} />}

      <div className={view === "list" ? "space-y-6" : "hidden"}>
      <div role="toolbar" aria-label="Customer actions" className="flex w-full min-w-0 items-center justify-between gap-2 overflow-x-auto pb-1">
        <CustomerEntryActions key={storeId} storeId={storeId} existingPhones={customers.map(customer => customer.phone)} onSaved={fetchCustomers} />
        <div className="flex shrink-0 items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setTemplatesOpen(true)}>
            <MessageCircle className="w-4 h-4 mr-2" />Reminder Messages
          </Button>
          <Button className="shrink-0" variant="outline" size="sm" onClick={() => { fetchCustomers(); fetchDuesStats(); }}>
            <RefreshCcw className="w-4 h-4 mr-2" />Refresh
          </Button>
        </div>
      </div>
      <ReminderTemplatesDialog open={templatesOpen} onOpenChange={setTemplatesOpen} templates={reminderTemplates} />
      {reminderTarget && (
        <SendReminderDialog
          open={!templatesOpen}
          onOpenChange={(open) => { if (!open) setReminderTarget(null); }}
          customerName={reminderTarget.name}
          templates={reminderTemplates}
          context={reminderContext(reminderTarget)}
          onManage={() => setTemplatesOpen(true)}
          onSend={(message, template) => sendReminder(reminderTarget, message, template)}
        />
      )}

      {/* Stats */}
      <div className={`grid grid-cols-2 sm:grid-cols-3 ${isPro ? (walletEnabled ? "lg:grid-cols-5" : "lg:grid-cols-4") : "lg:grid-cols-3"} gap-4`}>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-lg bg-primary/10 flex items-center justify-center">
                <Users className="w-5 h-5 text-primary" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-base sm:text-xl lg:text-2xl font-bold break-words leading-tight">{totalCustomers}</p>
                <p className="text-xs text-muted-foreground">Total Customers</p>
              </div>
            </div>
          </CardContent>
        </Card>
        {isPro && <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-lg bg-primary/10 flex items-center justify-center">
                <RefreshCcw className="w-5 h-5 text-primary" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-base sm:text-xl lg:text-2xl font-bold break-words leading-tight">{repeatCustomers}</p>
                <p className="text-xs text-muted-foreground">Repeat Customers</p>
              </div>
            </div>
          </CardContent>
        </Card>}
        {isPro && <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-lg bg-primary/10 flex items-center justify-center">
                <CurrencyIcon className="w-5 h-5 text-primary" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-base sm:text-xl lg:text-2xl font-bold break-words leading-tight">{cs}{totalRevenue.toLocaleString()}</p>
                <p className="text-xs text-muted-foreground">Total Revenue</p>
              </div>
            </div>
          </CardContent>
        </Card>}
        <Card className={totalDues > 0 ? "border-primary/30" : ""}>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-lg bg-primary/10 flex items-center justify-center">
                <Wallet className="w-5 h-5 text-primary" />
              </div>
              <div>
                <p className={`text-base sm:text-xl lg:text-2xl font-bold break-words leading-tight ${totalDues > 0 ? "text-primary" : ""}`}>
                  {cs}{totalDues.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </p>
                <p className="text-xs text-muted-foreground">
                  Total Dues{duesCustomersCount > 0 ? ` (${duesCustomersCount})` : ""}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        {walletEnabled && (
          <Card className="border-amber-500/30">
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-lg bg-amber-500/10 flex items-center justify-center">
                  <Coins className="w-5 h-5 text-amber-600" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-base sm:text-xl lg:text-2xl font-bold break-words leading-tight text-amber-600">
                    {cs}{totalWalletBalance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Total Wallet Balance{walletCustomersCount > 0 ? ` (${walletCustomersCount})` : ""}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Dues Clearance KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <Card className="border-green-subtle-foreground/30 dark:border-border">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-lg bg-green-subtle dark:bg-muted flex items-center justify-center">
                <TrendingUp className="w-5 h-5 text-green-subtle-foreground dark:text-foreground" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-base sm:text-xl lg:text-2xl font-bold break-words leading-tight text-green-subtle-foreground dark:text-foreground">
                  {cs}{duesStats.clearedToday.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </p>
                <p className="text-xs text-muted-foreground">Dues Cleared Today</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-green-subtle-foreground/30 dark:border-border">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-lg bg-green-subtle dark:bg-muted flex items-center justify-center">
                <TrendingUp className="w-5 h-5 text-green-subtle-foreground dark:text-foreground" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-base sm:text-xl lg:text-2xl font-bold break-words leading-tight text-green-subtle-foreground dark:text-foreground">
                  {cs}{duesStats.clearedWeek.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </p>
                <p className="text-xs text-muted-foreground">Dues Cleared This Week</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-lg bg-blue-subtle dark:bg-muted flex items-center justify-center">
                <RefreshCcw className="w-5 h-5 text-blue-subtle-foreground dark:text-foreground" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-base sm:text-xl lg:text-2xl font-bold break-words leading-tight">{duesStats.clearanceRate.toFixed(1)}%</p>
                <p className="text-xs text-muted-foreground">
                  Clearance Rate (7d) · +{cs}{duesStats.addedWeek.toFixed(0)} added
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Search + Filter */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search by name or phone..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
        {membershipEnabled && (
          <Select value={birthdayFilter} onValueChange={(v) => setBirthdayFilter(v as any)}>
            <SelectTrigger className="w-full sm:w-[200px]">
              <Cake className="w-4 h-4 mr-2" />
              <SelectValue placeholder="Birthday filter" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Customers</SelectItem>
              <SelectItem value="yesterday">Yesterday's Birthdays</SelectItem>
              <SelectItem value="today">Today's Birthdays</SelectItem>
              <SelectItem value="tomorrow">Tomorrow's Birthdays</SelectItem>
            </SelectContent>
          </Select>
        )}
      </div>

      {/* Table */}
      <CustomerDirectory storeId={storeId} />
      <Card className="hidden">
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin w-6 h-6 border-2 border-primary border-t-transparent rounded-full" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Users className="w-10 h-10 mx-auto mb-2 opacity-50" />
              <p>No customers found</p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-md border border-border">
            <Table className="w-full text-xs border-collapse [&_th]:px-3 [&_th]:py-2.5 [&_th]:text-xs [&_th]:font-semibold [&_th]:whitespace-nowrap [&_th]:border-r [&_th]:border-border [&_th]:last:border-r-0 [&_th]:bg-muted/40 [&_td]:px-3 [&_td]:py-2.5 [&_td]:align-middle [&_td]:text-xs [&_td]:border-r [&_td]:border-border [&_td]:last:border-r-0 [&_td]:whitespace-nowrap">
              <TableHeader>
                <TableRow>
                  <TableHead>Customer Name</TableHead>
                  <TableHead>Phone Number</TableHead>
                  <TableHead className="text-center">Bills</TableHead>
                  <TableHead className="text-center">Last Visit</TableHead>
                  <TableHead className="text-center">Dues</TableHead>
                  {stampEnabled && <TableHead className="text-center">Stamps</TableHead>}
                  {stampEnabled && <TableHead>Stamp Link</TableHead>}
                  {walletEnabled && <TableHead>Wallet Link</TableHead>}
                  {walletEnabled && <TableHead className="text-right">Balance</TableHead>}
                  {isPro && <TableHead className="text-right">Total Spent</TableHead>}
                  {stampEnabled && <TableHead className="text-center">Status</TableHead>}
                  {membershipEnabled && <TableHead className="text-center">Membership</TableHead>}
                  {membershipEnabled && <TableHead className="text-center">Birthday</TableHead>}
                  <TableHead className="text-center">Last Reminded</TableHead>
                  <TableHead className="text-center">Reminder</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((customer) => (
                  <TableRow key={customer.phone}>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2">
                        <span>{customer.name}</span>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-6 w-6"
                          onClick={() => openEdit(customer)}
                          title="Edit phone & birthday"
                        >
                          <Pencil className="w-3 h-3" />
                        </Button>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5">
                        <Phone className="w-3 h-3 text-muted-foreground" />
                        {isNameKey(customer.phone) ? <span className="text-muted-foreground">No phone</span> : <>+91 {customer.phone}</>}
                      </div>
                    </TableCell>
                    <TableCell className="text-center">
                      {customer.total_orders}
                      {(customer.returns_count || 0) > 0 && (
                        <div className="text-[10px] text-muted-foreground whitespace-nowrap">
                          {customer.returns_count} return{customer.returns_count === 1 ? "" : "s"}{(customer.refunded || 0) > 0 ? ` · ₹${customer.refunded!.toFixed(0)}` : ""}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="text-center">
                      {customer.last_visit_at ? (
                        <div className="leading-tight">
                          <div>{formatVisitDate(customer.last_visit_at)}</div>
                          <div className="text-[10px] text-muted-foreground">{visitAgo(customer.last_visit_at)}</div>
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-center">
                      {(customer.dues_balance || 0) > 0 ? (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 gap-1 border-primary/30 text-primary hover:bg-primary/10 dark:hover:bg-muted"
                          onClick={() => openDuesDialog(customer)}
                          title="View khata ledger"
                        >
                          <Wallet className="w-3 h-3" />
                          <span className="font-semibold">{cs}{(customer.dues_balance || 0).toFixed(2)}</span>
                        </Button>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    {stampEnabled && (
                    <TableCell className="text-center">
                      <div className="inline-flex items-center gap-1">
                        <Stamp className="w-3 h-3 text-primary" />
                        <span className="font-medium">{customer.stamps}</span>
                      </div>
                    </TableCell>
                    )}
                    {stampEnabled && (
                    <TableCell>
                      {(() => {
                        const cid = encodeCustomerId(storeId, customer.phone);
                        const cardUrl = buildLoyaltyCardUrl(storeId, customer.phone);
                        const short = `${cid.slice(0, 6)}…${cid.slice(-4)}`;
                        return (
                          <div className="inline-flex items-center gap-1.5">
                            <IdCard className="w-3 h-3 text-primary" />
                            <a
                              href={`/loyalty-card/${cid}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-mono text-xs text-primary hover:underline"
                              title={cid}
                            >
                              {short}
                            </a>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6"
                              title="Copy loyalty card link"
                              onClick={() => {
                                navigator.clipboard.writeText(cardUrl);
                                toast({ title: "Copied", description: "Loyalty card link copied" });
                              }}
                            >
                              <Copy className="w-3 h-3" />
                            </Button>
                          </div>
                        );
                      })()}
                    </TableCell>
                    )}
                    {walletEnabled && (
                    <TableCell>
                      {customer.wallet_customer_id ? (() => {
                        const wid = encodeWalletId(storeId, customer.wallet_customer_id!);
                        const wUrl = buildWalletUrl(storeId, customer.wallet_customer_id!);
                        const short = `${wid.slice(0, 6)}…${wid.slice(-4)}`;
                        return (
                          <div className="inline-flex items-center gap-1.5">
                            <Wallet className="w-3 h-3 text-primary" />
                            <a
                              href={`/wallet/${wid}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-mono text-xs text-primary hover:underline"
                              title={wid}
                            >
                              {short}
                            </a>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6"
                              title="Copy wallet link"
                              onClick={() => {
                                navigator.clipboard.writeText(wUrl);
                                toast({ title: "Copied", description: "Wallet link copied" });
                              }}
                            >
                              <Copy className="w-3 h-3" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6"
                              title="View wallet transactions"
                              onClick={() => openWalletDialog(customer)}
                            >
                              <Eye className="w-3 h-3" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6"
                              title="Share wallet on WhatsApp"
                              onClick={() => {
                                const phone = customer.phone.replace(/[^0-9]/g, "");
                                const msg = buildWalletWhatsAppMessage(
                                  storeName || "our store",
                                  customer.name,
                                  customer.wallet_balance || 0,
                                  wUrl,
                                  cs,
                                );
                                window.open(
                                  `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`,
                                  "_blank",
                                );
                              }}
                            >
                              <MessageCircle className="w-3 h-3 text-primary" />
                            </Button>
                          </div>
                        );
                      })() : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    )}
                    {walletEnabled && (
                    <TableCell className="text-right font-medium">
                      {cs}{(customer.wallet_balance || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </TableCell>
                    )}
                    {isPro && <TableCell className="text-right font-medium">{cs}{customer.total_spent.toLocaleString()}</TableCell>}
                    {stampEnabled && (
                    <TableCell className="text-center">
                      {customer.total_orders > 1 ? (
                        <Badge className="bg-primary/10 text-primary border-0">Repeat</Badge>
                      ) : (
                        <Badge variant="secondary">New</Badge>
                      )}
                    </TableCell>
                    )}
                    {membershipEnabled && (
                    <TableCell className="text-center">
                      {(() => {
                        const cardUrl = `${window.location.origin}/membership-card/${encodeCustomerId(storeId, customer.phone)}`;
                        const shareMembership = () => {
                                                const tierLbl = (customer.membership_tier || "").toUpperCase();
                          const msg =
                            `Hi ${customer.name} 👋\n\n` +
                            `Here's your *${tierLbl}* membership card at *${storeName || "our store"}*:\n${cardUrl}\n\n` +
                            `Show this link on your next visit to enjoy your member benefits 🎁`;
                          openWhatsAppShare(customer.phone, msg);
                        };
                        if (customer.membership_tier) {
                          return (
                            <div className="inline-flex flex-col items-center gap-1">
                              <Badge className={`border ${TIER_STYLES[customer.membership_tier]} capitalize`}>
                                <Crown className="w-3 h-3 mr-1" />
                                {customer.membership_tier}
                              </Badge>
                              {customer.membership_end && (
                                <span className="text-xs text-muted-foreground">
                                  Valid till {new Date(customer.membership_end).toLocaleDateString()}
                                </span>
                              )}
                              <div className="inline-flex items-center gap-1">
                                <a
                                  href={`/membership-card/${encodeCustomerId(storeId, customer.phone)}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-xs text-primary hover:underline inline-flex items-center gap-0.5"
                                >
                                  <IdCard className="w-3 h-3" />
                                  View
                                </a>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-5 w-5"
                                  title="Copy membership card link"
                                  onClick={() => {
                                    navigator.clipboard.writeText(cardUrl);
                                    toast({ title: "Copied", description: "Membership card link copied" });
                                  }}
                                >
                                  <Copy className="w-3 h-3" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-5 w-5"
                                  title="Share via WhatsApp"
                                  onClick={shareMembership}
                                >
                                  <MessageCircle className="w-3 h-3 text-primary" />
                                </Button>
                              </div>
                            </div>
                          );
                        }
                        return (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 gap-1"
                            onClick={() => {
                              setAssignTier((availablePlans[0]?.tier as Tier) || "bronze");
                              setAssignTarget(customer);
                            }}
                            disabled={availablePlans.length === 0}
                            title={availablePlans.length === 0 ? "Create membership plans first" : "Assign membership"}
                          >
                            <Plus className="w-3 h-3" />
                            <span className="hidden sm:inline">No Membership</span>
                          </Button>
                        );
                      })()}
                    </TableCell>
                    )}
                    {membershipEnabled && (
                    <TableCell className="text-center">
                      {(() => {
                        const birth = customer.birth_date;
                        const isToday = isBirthdayToday(birth);
                        const plan = availablePlans.find((p) => p.tier === customer.membership_tier);
                        const discount = Number(plan?.birthday_discount_percentage || 0);
                        if (!birth) {
                          return <span className="text-xs text-muted-foreground">—</span>;
                        }
                        const m = birth.match(/^(\d{4})-(\d{2})-(\d{2})/);
                        const dateLabel = m ? `${m[3]}/${m[2]}` : birth;
                        return (
                          <div className="inline-flex flex-col items-center gap-1">
                            <div className={`inline-flex items-center gap-1 text-xs ${isToday ? "text-primary font-semibold" : "text-foreground"}`}>
                              <Cake className={`w-3 h-3 ${isToday ? "text-primary" : "text-muted-foreground"}`} />
                              {dateLabel}
                              {isToday && <Badge className="bg-primary/10 text-primary border-0 text-xs px-1 py-0">Today</Badge>}
                            </div>
                            <Button
                              size="sm"
                              variant={isToday ? "default" : "outline"}
                              className={`h-7 gap-1 ${isToday ? "animate-pulse shadow-[0_0_15px_hsl(var(--primary)/0.7)] ring-2 ring-primary/60" : ""}`}
                              onClick={() => sendBirthdayWish(customer)}
                              title={isToday ? "Send birthday wish & invite to claim discount" : "Send birthday wish"}
                            >
                              <Gift className="w-3 h-3" />
                              <span className="hidden sm:inline text-xs">
                                {discount > 0 && customer.membership_tier ? `Wish (${discount}% off)` : "Wish"}
                              </span>
                            </Button>
                          </div>
                        );
                      })()}
                    </TableCell>
                    )}
                    <TableCell className="text-center">
                      {customer.last_reminded_at ? (
                        <div
                          className="inline-flex flex-col items-center gap-0.5"
                          title={`Sent ${new Date(customer.last_reminded_at).toLocaleString()} via ${customer.last_reminder_channel || "whatsapp"}`}
                        >
                          <div className="inline-flex items-center gap-1 text-xs text-foreground">
                            <Clock className="w-3 h-3 text-muted-foreground" />
                            {formatRelative(customer.last_reminded_at)}
                          </div>
                          {customer.reminder_count && customer.reminder_count > 1 ? (
                            <span className="text-xs text-muted-foreground">
                              {customer.reminder_count}× sent
                            </span>
                          ) : null}
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-center">
                      <Button
                        size="sm"
                        variant={customer.last_reminded_at ? "ghost" : "outline"}
                        className="h-8 gap-1.5"
                        onClick={() => openReminder(customer)}
                        disabled={isNameKey(customer.phone) || !customer.phone.replace(/[^0-9]/g, "")}
                        title={
                          customer.last_reminded_at
                            ? `Last reminded ${formatRelative(customer.last_reminded_at)} — send again`
                            : "Send WhatsApp reminder"
                        }
                      >
                        <MessageCircle className="w-3.5 h-3.5 text-primary" />
                        <span className="hidden sm:inline">
                          {customer.last_reminded_at ? "Remind again" : "Remind"}
                        </span>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            </div>
          )}
        </CardContent>
      </Card>
      </div>

      <Dialog open={!!editTarget} onOpenChange={(open) => !open && setEditTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Customer</DialogTitle>
          </DialogHeader>
          {editTarget && (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Editing <span className="font-medium text-foreground">{editTarget.name}</span>
              </p>
              <div className="space-y-2">
                <Label htmlFor="edit-phone">Phone Number</Label>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">+91</span>
                  <Input
                    id="edit-phone"
                    inputMode="numeric"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value.replace(/[^0-9]/g, ""))}
                    placeholder="10-digit phone"
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  Changing the phone updates it across bills, dues, stamps, memberships and wallet.
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-birth">Birthday</Label>
                <Input
                  id="edit-birth"
                  type="date"
                  value={editBirth}
                  onChange={(e) => setEditBirth(e.target.value)}
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditTarget(null)} disabled={editSaving}>
              Cancel
            </Button>
            <Button onClick={saveEdit} disabled={editSaving}>
              {editSaving ? "Saving..." : "Save changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!assignTarget} onOpenChange={(open) => !open && setAssignTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Assign Membership</DialogTitle>
          </DialogHeader>
          {assignTarget && (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Assigning membership to <span className="font-medium text-foreground">{assignTarget.name}</span> (+91 {assignTarget.phone})
              </p>
              <div>
                <label className="text-sm font-medium mb-1 block">Choose Tier</label>
                <Select value={assignTier} onValueChange={(v) => setAssignTier(v as Tier)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {availablePlans.map((p) => (
                      <SelectItem key={p.tier} value={p.tier} className="capitalize">
                        {p.tier} — {cs}{p.price} / {p.duration_months}mo
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setAssignTarget(null)}>Cancel</Button>
            <Button onClick={confirmAssignMembership} disabled={assigning}>
              {assigning ? "Assigning..." : "Confirm & Assign"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!duesTarget} onOpenChange={(open) => !open && setDuesTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Wallet className="w-4 h-4 text-primary dark:text-foreground" /> Khata Ledger
            </DialogTitle>
          </DialogHeader>
          {duesTarget && (
            <div className="space-y-3">
              <div className="flex items-center justify-between border rounded-lg p-3 bg-primary/10 dark:bg-muted">
                <div>
                  <div className="text-sm font-semibold">{duesTarget.name}</div>
                  <div className="text-xs text-muted-foreground">{isNameKey(duesTarget.phone) ? "No phone" : `+91 ${duesTarget.phone}`}</div>
                </div>
                <div className="text-right">
                  <div className="text-xs uppercase tracking-wider text-muted-foreground">Outstanding</div>
                  <div className="text-lg font-bold text-primary dark:text-foreground">{cs}{(duesTarget.dues_balance || 0).toFixed(2)}</div>
                </div>
              </div>
              {(duesTarget.dues_balance || 0) > 0 && (
                <div className="border rounded-lg p-3 space-y-3 bg-muted/30">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Collect Payment</span>
                    <Select value={clearMethod} onValueChange={(v) => setClearMethod(v as any)}>
                      <SelectTrigger className="w-32 h-8">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="cash">Cash</SelectItem>
                        <SelectItem value="upi">UPI</SelectItem>
                        <SelectItem value="card">Card</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex gap-2">
                    <Input
                      type="number"
                      min={0}
                      step="0.01"
                      placeholder={`Partial (max ${cs}${(duesTarget.dues_balance || 0).toFixed(2)})`}
                      value={partialAmount}
                      onChange={(e) => setPartialAmount(e.target.value)}
                      className="h-9"
                    />
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={clearingDues || !partialAmount}
                      onClick={() => clearDues("partial")}
                    >
                      Clear Partial
                    </Button>
                  </div>
                  <Button
                    className="w-full bg-green-600 hover:bg-green-700 text-white"
                    disabled={clearingDues}
                    onClick={() => clearDues("all")}
                  >
                    {clearingDues ? "Processing…" : `Clear All Dues (${cs}${(duesTarget.dues_balance || 0).toFixed(2)})`}
                  </Button>
                </div>
              )}
              <div className="max-h-[320px] overflow-y-auto border rounded-lg">
                {duesLoading ? (
                  <div className="text-center py-6 text-sm text-muted-foreground">Loading…</div>
                ) : duesLedger.length === 0 ? (
                  <div className="text-center py-6 text-sm text-muted-foreground">No ledger entries</div>
                ) : (
                  <table className="w-full text-xs">
                    <thead className="bg-muted/50 sticky top-0">
                      <tr>
                        <th className="text-left p-2">When</th>
                        <th className="text-left p-2">Event</th>
                        <th className="text-right p-2">Amount</th>
                        <th className="text-right p-2">Balance</th>
                      </tr>
                    </thead>
                    <tbody>
                      {duesLedger.map((e) => {
                        const isAdd = e.event_type === "add";
                        return (
                          <tr key={e.id} className="border-t">
                            <td className="p-2 whitespace-nowrap">{new Date(e.created_at).toLocaleString()}</td>
                            <td className="p-2">
                              <Badge
                                variant="secondary"
                                className={isAdd ? "bg-primary/10 text-primary dark:bg-muted dark:text-foreground" : "bg-green-subtle text-green-subtle-foreground dark:bg-muted dark:text-foreground"}
                              >
                                {isAdd ? "Added" : e.event_type === "clear_full" ? "Cleared (Full)" : "Cleared (Partial)"}
                              </Badge>
                              {e.order_number && <div className="text-xs text-muted-foreground mt-0.5">#{e.order_number}</div>}
                            </td>
                            <td className={`p-2 text-right font-medium ${isAdd ? "text-primary dark:text-foreground" : "text-green-subtle-foreground dark:text-foreground"}`}>
                              {isAdd ? "+" : "-"}{cs}{Number(e.amount).toFixed(2)}
                            </td>
                            <td className="p-2 text-right tabular-nums">{cs}{Number(e.balance_after).toFixed(2)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDuesTarget(null)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!walletTarget} onOpenChange={(open) => !open && setWalletTarget(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Wallet className="w-4 h-4 text-primary" />
              Wallet Transactions
              {walletTarget ? (
                <span className="text-sm font-normal text-muted-foreground">
                  · {walletTarget.name || "Customer"} · {walletTarget.phone}
                </span>
              ) : null}
            </DialogTitle>
          </DialogHeader>
          {walletTarget && (
            <div className="space-y-3">
              <div className="flex items-center justify-between rounded-lg border bg-muted/40 px-4 py-2">
                <span className="text-sm text-muted-foreground">Current balance</span>
                <span className="text-lg font-semibold tabular-nums">
                  {cs}{(walletTarget.wallet_balance || 0).toFixed(2)}
                </span>
              </div>
              <div className="max-h-[420px] overflow-auto rounded-lg border">
                {walletTxnsLoading ? (
                  <div className="p-6 text-center text-sm text-muted-foreground">Loading…</div>
                ) : walletTxns.length === 0 ? (
                  <div className="p-6 text-center text-sm text-muted-foreground">No transactions yet.</div>
                ) : (
                  <table className="w-full text-sm">
                    <thead className="bg-muted/50 sticky top-0">
                      <tr className="text-left">
                        <th className="p-2">Date</th>
                        <th className="p-2">Type</th>
                        <th className="p-2">Method / Note</th>
                        <th className="p-2 text-right">Amount</th>
                        <th className="p-2 text-right">Balance</th>
                      </tr>
                    </thead>
                    <tbody>
                      {walletTxns.map((t) => {
                        const isAdd = t.type === "recharge" || t.type === "refund";
                        return (
                          <tr key={t.id} className="border-t">
                            <td className="p-2 whitespace-nowrap text-muted-foreground">
                              {new Date(t.created_at).toLocaleString()}
                            </td>
                            <td className="p-2">
                              <span className="inline-flex items-center gap-1 capitalize">
                                {isAdd ? (
                                  <ArrowUpCircle className="w-4 h-4 text-green-600" />
                                ) : (
                                  <ArrowDownCircle className="w-4 h-4 text-red-500" />
                                )}
                                {t.type === "recharge" ? "Top-up" : t.type === "deduct" ? "Payment" : "Refund"}
                              </span>
                            </td>
                            <td className="p-2 text-muted-foreground">
                              {[t.payment_method, t.note].filter(Boolean).join(" · ") || "—"}
                            </td>
                            <td className={`p-2 text-right font-medium tabular-nums ${isAdd ? "text-green-600" : "text-red-600"}`}>
                              {isAdd ? "+" : "-"}{cs}{Number(t.amount).toFixed(2)}
                            </td>
                            <td className="p-2 text-right tabular-nums">
                              {cs}{Number(t.balance_after).toFixed(2)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setWalletTarget(null)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
