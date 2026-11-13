import { useState, useEffect } from "react";
import {
  Wallet, Smartphone, CreditCard, Save, AlertTriangle, RefreshCw, Coins, BookMarked, Crown, Inbox, AlertCircle, Receipt, Pencil
} from "lucide-react";
import { CounterExpenses } from "./CounterExpenses";
import type { CounterExpense } from "@/lib/counter-expenses";
import { useStoreAddons } from "@/hooks/useStoreAddons";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/lib/supabase";
import { cq, ck, writeCached } from "@/lib/offline/cached-query";
import { upsertCashRegister, getUnsyncedRows } from "@/lib/offline/writes";
import { format } from "date-fns";
import { getBusinessDayRange, fetchStoreOperatingHours, getCurrentBusinessDate } from "@/lib/business-day";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { getCurrencyIcon } from "@/lib/currency-icons";
import { useCurrency } from "@/hooks/useCurrency";

interface CounterCashRegisterProps {
  storeId: string;
  counterName: string;
  storeName: string;
}

export const CounterCashRegister = ({ storeId, counterName, storeName }: CounterCashRegisterProps) => {
  const cs = useCurrency(storeId);
  const CurrencyIcon = getCurrencyIcon(cs);
  const { hasAddon } = useStoreAddons(storeId);
  const hasWalletAddon = hasAddon("virtual_wallet");
  const hasMembershipAddon = hasAddon("membership");

  const { toast } = useToast();
  

  const [cashierName, setCashierName] = useState("");
  const [openingBalance, setOpeningBalance] = useState(0);
  const [actualCash, setActualCash] = useState("");
  const [existingRecord, setExistingRecord] = useState<any>(null);
  const [summary, setSummary] = useState({ cashSales: 0, upiSales: 0, cardSales: 0, walletSales: 0, totalSales: 0, totalOrders: 0, cashOrderCount: 0, upiOrderCount: 0, cardOrderCount: 0, walletOrderCount: 0, duesTotal: 0, duesOrderCount: 0, rechargeTotal: 0, rechargeCount: 0, rechargeCash: 0, rechargeUpi: 0, rechargeCard: 0, rechargeOther: 0, rechargeCashCount: 0, rechargeUpiCount: 0, rechargeCardCount: 0, rechargeOtherCount: 0, membershipBronze: 0, membershipSilver: 0, membershipGold: 0, membershipTotal: 0, membershipBronzeCount: 0, membershipSilverCount: 0, membershipGoldCount: 0, membershipTotalCount: 0 });
  const [showSaveConfirmation, setShowSaveConfirmation] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isSavingOpening, setIsSavingOpening] = useState(false);
  const [editingOpening, setEditingOpening] = useState(false);
  const [storeHours, setStoreHours] = useState<{ catalogOpenTime: string | null; catalogCloseTime: string | null; resetTime: string | null }>({ catalogOpenTime: null, catalogCloseTime: null, resetTime: null });
  const [storeHoursLoaded, setStoreHoursLoaded] = useState(false);
  const [walletEnabled, setWalletEnabled] = useState(false);
  const [membershipEnabled, setMembershipEnabled] = useState(false);
  const [membershipError, setMembershipError] = useState<string | null>(null);
  const [expenses, setExpenses] = useState<CounterExpense[]>([]);
  const expensesTotal = expenses.reduce((s, e) => s + Number(e.amount || 0), 0);
  // Bumped by the rollover tick so the page re-renders on a new business day.
  const [businessDateTick, setBusinessDateTick] = useState<string>("");
  const businessDate = businessDateTick || getCurrentBusinessDate(storeHours.resetTime);
  // Everything on this page — the saved register row, sales window and
  // expenses — keys off the store's business day, not the calendar date.
  const today = businessDate;
  const openingSaved = !!existingRecord;
  const dayClosed = !!existingRecord?.closed_at;
  const walletActive = walletEnabled && hasWalletAddon;
  const membershipActive = membershipEnabled && hasMembershipAddon;

  useEffect(() => {
    let cancelled = false;
    setStoreHoursLoaded(false);
    setBusinessDateTick("");
    fetchStoreOperatingHours(supabase, storeId).then((hours) => {
      if (cancelled) return;
      setStoreHours(hours);
      setBusinessDateTick(getCurrentBusinessDate(hours.resetTime));
      setStoreHoursLoaded(true);
    });
    supabase.from("medico_stores").select("wallet_enabled").eq("id", storeId).maybeSingle()
      .then(({ data }) => setWalletEnabled(!!(data as any)?.wallet_enabled));
    (supabase as any).from("medico_membership_settings").select("is_enabled").eq("store_id", storeId).maybeSingle()
      .then(({ data }: any) => setMembershipEnabled(!!data?.is_enabled));
    return () => { cancelled = true; };
  }, [storeId]);

  useEffect(() => {
    if (!storeHoursLoaded) return;
    loadData();

    const channel = supabase
      .channel('counter-cash-register-realtime')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'medico_orders',
        filter: `store_id=eq.${storeId}`
      }, () => {
        fetchSales();
      })
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'medico_order_items'
      }, () => {
        fetchSales();
      })
      .subscribe();

    // Business-day rollover tick: re-fetch every 30s and force a full reload
    // when the IST business date flips so the register starts a brand-new day
    // (fresh KPIs, unlocked expenses) at the configured Daily Refresh Time.
    let lastBd = getCurrentBusinessDate(storeHours.resetTime);
    const tick = setInterval(() => {
      const bd = getCurrentBusinessDate(storeHours.resetTime);
      if (bd !== lastBd) {
        lastBd = bd;
        setBusinessDateTick(bd);
        loadData(bd);
      } else {
        fetchSales(bd);
      }
    }, 30_000);

    return () => { supabase.removeChannel(channel); clearInterval(tick); };
  }, [storeId, counterName, storeHours, storeHoursLoaded, membershipActive]);

  const cashierStorageKey = `counter_cashier_name:${storeId}:${counterName}`;

  const fetchConfiguredCashier = async () => {
    const { data } = await cq(ck(storeId, "counter:cashier", counterName), () => supabase.from("medico_store_counters")
      .select("cashier_name").eq("store_id", storeId).eq("counter_name", counterName).maybeSingle(), { fresh: true, exact: true });
    return String(data?.cashier_name || "").trim();
  };

  const loadData = async (dayOverride?: string) => {
    const day = dayOverride || today;
    const { data: cachedRecord } = await cq(ck(storeId, "cash_register", `${counterName}|${day}`), () =>
      supabase
        .from("medico_cash_register")
        .select("*")
        .eq("store_id", storeId)
        .eq("date", day)
        .eq("counter_name", counterName)
        .maybeSingle(), { exact: true, fresh: true },
    );
    const pending = (await getUnsyncedRows(storeId, "cash_register")).find(r => r.date === day && r.counter_name === counterName);
    const candidate = pending || cachedRecord;
    const record = candidate?.date === day && candidate?.counter_name === counterName ? candidate : null;

    setEditingOpening(false);
    if (record) {
      setExistingRecord(record);
      const name = (record as any).cashier_name || "";
      setCashierName(name || await fetchConfiguredCashier() || localStorage.getItem(cashierStorageKey) || "");
      if (name) localStorage.setItem(cashierStorageKey, name);
      setOpeningBalance(record.opening_balance || 0);
      setActualCash(record.actual_cash?.toString() || "");
    } else {
      // New business day — clear yesterday's saved report so the counter is
      // unlocked again (opening balance, expenses, final save).
      setExistingRecord(null);
      setOpeningBalance(0);
      setActualCash("");
      // Prefill cashier name from previous day (or localStorage)
      const cached = await fetchConfiguredCashier() || localStorage.getItem(cashierStorageKey);
      if (cached) {
        setCashierName(cached);
      } else {
        const { data: prev } = await supabase
          .from("medico_cash_register")
          .select("cashier_name")
          .eq("store_id", storeId)
          .eq("counter_name", counterName)
          .not("cashier_name", "is", null)
          .order("date", { ascending: false })
          .limit(1)
          .maybeSingle();
        const prevName = (prev as any)?.cashier_name || "";
        if (prevName) {
          setCashierName(prevName);
          localStorage.setItem(cashierStorageKey, prevName);
        }
      }
    }

    await fetchSales(day);
  };


  const fetchSales = async (dayOverride?: string) => {
    const day = dayOverride || today;
    const { start: bdStart, end: bdEnd } = getBusinessDayRange(day, storeHours.catalogOpenTime, storeHours.catalogCloseTime, storeHours.resetTime);
    const { data: orders } = await cq<any[]>(ck(storeId, "cash_register:sales", `${counterName}|${day}`), () =>
      (supabase as any)
        .from("medico_orders")
        .select("total_amount, amount_paid, wallet_paid_amount, payment_method, payment_status, due_amount").neq("status", "deleted")
        .eq("store_id", storeId)
        .gte("created_at", bdStart)
        .lt("created_at", bdEnd)
        .in("status", ["accepted", "completed", "preparing", "ready", "served"])
        .in("payment_status", ["paid", "partial", "due"])
        .eq("counter_name", counterName),
    );

    const s = { cashSales: 0, upiSales: 0, cardSales: 0, walletSales: 0, totalSales: 0, totalOrders: 0, cashOrderCount: 0, upiOrderCount: 0, cardOrderCount: 0, walletOrderCount: 0, duesTotal: 0, duesOrderCount: 0, rechargeTotal: 0, rechargeCount: 0, rechargeCash: 0, rechargeUpi: 0, rechargeCard: 0, rechargeOther: 0, rechargeCashCount: 0, rechargeUpiCount: 0, rechargeCardCount: 0, rechargeOtherCount: 0, membershipBronze: 0, membershipSilver: 0, membershipGold: 0, membershipTotal: 0, membershipBronzeCount: 0, membershipSilverCount: 0, membershipGoldCount: 0, membershipTotalCount: 0 };
    (orders || []).forEach((o: any) => {
      // Total sales counts the full bill regardless of payment status (paid,
      // partial, or fully on khata). Payment-method KPIs still use only what
      // was actually collected at the counter.
      const bill = Number(o.total_amount || 0);
      const paidAmt = o.payment_status === "paid"
        ? bill
        : o.payment_status === "due"
          ? 0
          : Number(o.amount_paid || 0);
      const method = String(o.payment_method || "").toLowerCase();
      let walletPart = Math.min(Number(o.wallet_paid_amount || 0), paidAmt);
      let otherPart = Math.max(0, paidAmt - walletPart);
      if (method === "wallet" && otherPart > 0) {
        walletPart += otherPart;
        otherPart = 0;
      }
      if (walletPart > 0) { s.walletSales += walletPart; s.walletOrderCount++; }
      if (otherPart > 0) {
        switch (method) {
          case "cash": s.cashSales += otherPart; s.cashOrderCount++; break;
          case "upi": s.upiSales += otherPart; s.upiOrderCount++; break;
          case "card": s.cardSales += otherPart; s.cardOrderCount++; break;
        }
      }
      s.totalSales += bill;
      s.totalOrders++;

      const dueAmt = Number(o.due_amount || 0);
      if (dueAmt > 0) { s.duesTotal += dueAmt; s.duesOrderCount++; }
    });


    // Wallet recharges for this counter today
    const { data: recharges } = await (supabase as any)
      .from("medico_customer_wallet_transactions")
      .select("amount, payment_method")
      .eq("store_id", storeId)
      .eq("type", "recharge")
      .eq("counter_name", counterName)
      .gte("created_at", bdStart)
      .lt("created_at", bdEnd);
    (recharges || []).forEach((r: any) => {
      const amt = Number(r.amount || 0);
      s.rechargeTotal += amt;
      s.rechargeCount += 1;
      switch (String(r.payment_method || "").toLowerCase()) {
        case "cash": s.rechargeCash += amt; s.rechargeCashCount++; break;
        case "upi": s.rechargeUpi += amt; s.rechargeUpiCount++; break;
        case "card": s.rechargeCard += amt; s.rechargeCardCount++; break;
        default: s.rechargeOther += amt; s.rechargeOtherCount++;
      }
    });

    // Membership card sales today (store-wide; surfaces sales from any counter)
    if (membershipActive) {
      try {
        const { data: paidOrders, error: orderErr } = await (supabase as any)
          .from("medico_orders")
          .select("id").neq("status", "deleted")
          .eq("store_id", storeId)
          .gte("created_at", bdStart)
          .lt("created_at", bdEnd)
          .in("status", ["accepted", "completed", "preparing", "ready", "served"])
          .in("payment_status", ["paid", "partial"]);
        if (orderErr) throw orderErr;
        const paidOrderIds = (paidOrders || []).map((o: any) => o.id).filter(Boolean);
        const membershipOrderItems: any[] = [];
        for (let i = 0; i < paidOrderIds.length; i += 100) {
          const { data: items, error: itemErr } = await (supabase as any)
            .from("medico_order_items")
            .select("order_id, item_name, total_price")
            .in("order_id", paidOrderIds.slice(i, i + 100))
            .ilike("item_name", "%membership%");
          if (itemErr) throw itemErr;
          membershipOrderItems.push(...(items || []));
        }
        membershipOrderItems.forEach((m: any) => {
          const name = String(m.item_name || "").toLowerCase();
          const amt = Number(m.total_price || 0);
          s.membershipTotal += amt;
          s.membershipTotalCount += 1;
          switch (true) {
            case name.includes("bronze"): s.membershipBronze += amt; s.membershipBronzeCount++; break;
            case name.includes("silver"): s.membershipSilver += amt; s.membershipSilverCount++; break;
            case name.includes("gold"): s.membershipGold += amt; s.membershipGoldCount++; break;
          }
        });
        if (membershipOrderItems.length === 0) {
          const { data: memberships, error: mErr } = await (supabase as any)
            .from("medico_customer_memberships")
            .select("tier, amount_paid, payment_status, start_date, created_at, updated_at")
            .eq("store_id", storeId)
            .in("payment_status", ["completed", "paid"]);
          if (mErr) throw mErr;
          (memberships || []).filter((m: any) => [m.start_date, m.created_at, m.updated_at].some((d) => d && d >= bdStart && d < bdEnd)).forEach((m: any) => {
            const amt = Number(m.amount_paid || 0);
            s.membershipTotal += amt;
            s.membershipTotalCount += 1;
            switch (String(m.tier || "").toLowerCase()) {
              case "bronze": s.membershipBronze += amt; s.membershipBronzeCount++; break;
              case "silver": s.membershipSilver += amt; s.membershipSilverCount++; break;
              case "gold": s.membershipGold += amt; s.membershipGoldCount++; break;
            }
          });
        }
        setMembershipError(null);
      } catch (e: any) {
        setMembershipError(e?.message || "Failed to load membership sales");
      }
    }

    setSummary(s);
  };


  const expectedCash = openingBalance + summary.cashSales - expensesTotal;
  const difference = (parseFloat(actualCash || "0") || 0) - expectedCash;

  const handleSaveClick = () => {
    if (!actualCash) {
      toast({ title: "Please enter actual cash in hand", variant: "destructive" });
      return;
    }
    setShowSaveConfirmation(true);
  };

  const saveOpeningBalance = async () => {
    if (dayClosed || isSavingOpening) return;
    if (!storeHoursLoaded) {
      toast({ title: "Daily refresh time is still loading", description: "Please try again in a moment.", variant: "destructive" });
      return;
    }
    if (!cashierName.trim()) {
      toast({ title: "Please enter the cashier name", variant: "destructive" });
      return;
    }
    setIsSavingOpening(true);
    const res = await upsertCashRegister(
      storeId,
      {
        ...(existingRecord || {}),
        store_id: storeId,
        date: today,
        counter_name: counterName,
        cashier_name: cashierName,
        opening_balance: openingBalance,
      },
      (existingRecord as any)?.updated_at ?? null,
      `Opening balance • ${counterName}`,
    );
    setIsSavingOpening(false);
    if (!res.error) localStorage.setItem(cashierStorageKey, cashierName);

    if (res.error) {
      toast({ title: "Error saving opening balance", description: res.error, variant: "destructive" });
      return;
    }
    toast({
      title: res.queued ? "Opening balance saved offline" : "Opening balance saved!",
      description: res.queued ? "It will upload automatically once you're back online." : undefined,
    });
    if (res.data) {
      setExistingRecord(res.data);
      await writeCached(ck(storeId, "cash_register", `${counterName}|${today}`), res.data);
    }
    setEditingOpening(false);
    void fetchSales(today);
  };


  const saveCashRegister = async () => {
    if (dayClosed || editingOpening || isSaving) return;
    if (!storeHoursLoaded) {
      toast({ title: "Daily refresh time is still loading", description: "Please try again in a moment.", variant: "destructive" });
      return;
    }
    setIsSaving(true);
    const actualCashNum = parseFloat(actualCash) || 0;
    const diff = actualCashNum - expectedCash;

    const res = await upsertCashRegister(
      storeId,
      {
        store_id: storeId,
        date: today,
        counter_name: counterName,
        cashier_name: cashierName || null,
        opening_balance: openingBalance,
        cash_sales: summary.cashSales,
        upi_sales: summary.upiSales,
        card_sales: summary.cardSales,
        online_sales: summary.upiSales + summary.cardSales,
        actual_cash: actualCashNum,
        closing_balance: actualCashNum,
        cash_expenses: expensesTotal,
        difference: diff,
        closed_at: new Date().toISOString(),
      },
      (existingRecord as any)?.updated_at ?? null,
      `Cash register • ${counterName}`,
    );

    setIsSaving(false);
    setShowSaveConfirmation(false);

    if (res.error) {
      toast({ title: "Error saving", description: res.error, variant: "destructive" });
      return;
    }
    toast({
      title: res.queued ? "Cash register saved offline" : "Cash register saved!",
      description: res.queued ? "It will upload automatically once you're back online." : undefined,
    });
    if (res.data) {
      setExistingRecord(res.data);
      await writeCached(ck(storeId, "cash_register", `${counterName}|${today}`), res.data);
    }
    void fetchSales(today);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="text-center space-y-1">
        <p className="text-sm text-muted-foreground">{format(new Date(`${businessDate}T00:00:00`), "dd MMMM yyyy")}</p>
        {existingRecord?.closed_at && (
          <Badge className="bg-green-500/20 text-green-600 border-green-500/30">
            ✓ Saved at {format(new Date(existingRecord.closed_at), "h:mm a")}
          </Badge>
        )}
      </div>

      {/* Sales Summary */}
      {(() => {
        const showWallet = walletActive || summary.walletSales > 0 || summary.walletOrderCount > 0;
        const cols = showWallet ? "md:grid-cols-7" : "md:grid-cols-6";
        return (
      <div className={`grid grid-cols-2 ${cols} gap-3`}>
        <Card className="min-w-0"><CardContent className="pt-4 pb-3 px-2 text-center min-w-0">
          <CurrencyIcon className="w-4 h-4 mx-auto text-muted-foreground" />
          <p className="text-sm lg:text-base font-bold mt-1 leading-tight whitespace-nowrap">{cs}{summary.totalSales.toLocaleString()}</p>
          <p className="text-xs text-muted-foreground">{summary.totalOrders} orders</p>
        </CardContent></Card>
        <Card className="min-w-0"><CardContent className="pt-4 pb-3 px-2 text-center min-w-0">
          <Wallet className="w-4 h-4 mx-auto text-green-600" />
          <p className="text-sm lg:text-base font-bold mt-1 text-green-600 leading-tight whitespace-nowrap">{cs}{summary.cashSales.toLocaleString()}</p>
          <p className="text-xs text-muted-foreground">{summary.cashOrderCount} cash</p>
        </CardContent></Card>
        <Card className="min-w-0"><CardContent className="pt-4 pb-3 px-2 text-center min-w-0">
          <Smartphone className="w-4 h-4 mx-auto text-blue-600" />
          <p className="text-sm lg:text-base font-bold mt-1 text-blue-600 leading-tight whitespace-nowrap">{cs}{summary.upiSales.toLocaleString()}</p>
          <p className="text-xs text-muted-foreground">{summary.upiOrderCount} UPI</p>
        </CardContent></Card>
        <Card className="min-w-0"><CardContent className="pt-4 pb-3 px-2 text-center min-w-0">
          <CreditCard className="w-4 h-4 mx-auto text-purple-600" />
          <p className="text-sm lg:text-base font-bold mt-1 text-purple-600 leading-tight whitespace-nowrap">{cs}{summary.cardSales.toLocaleString()}</p>
          <p className="text-xs text-muted-foreground">{summary.cardOrderCount} card</p>
        </CardContent></Card>
        {showWallet && (
          <Card className="min-w-0"><CardContent className="pt-4 pb-3 px-2 text-center min-w-0">
            <Coins className="w-4 h-4 mx-auto text-amber-600" />
            <p className="text-sm lg:text-base font-bold mt-1 text-amber-600 leading-tight whitespace-nowrap">{cs}{summary.walletSales.toLocaleString()}</p>
            <p className="text-xs text-muted-foreground">{summary.walletOrderCount} wallet</p>
          </CardContent></Card>
        )}
        <Card className="border-red-500/30 min-w-0"><CardContent className="pt-4 pb-3 px-2 text-center min-w-0">
          <BookMarked className="w-4 h-4 mx-auto text-red-600" />
          <p className="text-sm lg:text-base font-bold mt-1 text-red-600 leading-tight whitespace-nowrap">{cs}{summary.duesTotal.toLocaleString()}</p>
          <p className="text-xs text-muted-foreground">{summary.duesOrderCount} dues</p>
        </CardContent></Card>
        <Card className="border-orange-500/30 min-w-0"><CardContent className="pt-4 pb-3 px-2 text-center min-w-0">
          <Receipt className="w-4 h-4 mx-auto text-orange-600" />
          <p className="text-sm lg:text-base font-bold mt-1 text-orange-600 leading-tight whitespace-nowrap">{cs}{expensesTotal.toLocaleString()}</p>
          <p className="text-xs text-muted-foreground">{expenses.length} expenses</p>
        </CardContent></Card>
      </div>
        );
      })()}

      <CounterExpenses
        storeId={storeId}
        counterName={counterName}
        businessDate={businessDate}
        locked={dayClosed}
        cashierName={cashierName}
        onChanged={setExpenses}
      />



      {walletActive && (
        <Card>
          <CardHeader><CardTitle className="text-base">Payment Method Breakdown</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            <div className="flex items-center justify-between p-3 rounded-lg bg-green-500/10">
              <div className="flex items-center gap-2"><Wallet className="w-4 h-4 text-green-600" /><div><p className="text-sm font-medium">Cash</p><p className="text-xs text-muted-foreground">{summary.cashOrderCount} orders</p></div></div>
              <span className="font-bold">{cs}{summary.cashSales.toLocaleString()}</span>
            </div>
            <div className="flex items-center justify-between p-3 rounded-lg bg-blue-500/10">
              <div className="flex items-center gap-2"><Smartphone className="w-4 h-4 text-blue-600" /><div><p className="text-sm font-medium">UPI</p><p className="text-xs text-muted-foreground">{summary.upiOrderCount} orders</p></div></div>
              <span className="font-bold">{cs}{summary.upiSales.toLocaleString()}</span>
            </div>
            <div className="flex items-center justify-between p-3 rounded-lg bg-purple-500/10">
              <div className="flex items-center gap-2"><CreditCard className="w-4 h-4 text-purple-600" /><div><p className="text-sm font-medium">Card</p><p className="text-xs text-muted-foreground">{summary.cardOrderCount} orders</p></div></div>
              <span className="font-bold">{cs}{summary.cardSales.toLocaleString()}</span>
            </div>
            <div className="flex items-center justify-between p-3 rounded-lg bg-amber-500/10">
              <div className="flex items-center gap-2"><Coins className="w-4 h-4 text-amber-600" /><div><p className="text-sm font-medium">Wallet</p><p className="text-xs text-muted-foreground">{summary.walletOrderCount} orders</p></div></div>
              <span className="font-bold">{cs}{summary.walletSales.toLocaleString()}</span>
            </div>
          </CardContent>
        </Card>
      )}

      {walletActive && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Coins className="w-4 h-4 text-amber-600" />Wallet Recharges by Payment Method
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="p-3 rounded-lg bg-green-500/10 text-center">
                <p className="text-xs text-muted-foreground flex items-center justify-center gap-1"><Wallet className="w-3 h-3" />Cash</p>
                <p className="text-lg font-bold text-green-700">{cs}{summary.rechargeCash.toLocaleString()}</p>
                <p className="text-xs text-muted-foreground">{summary.rechargeCashCount} recharges</p>
              </div>
              <div className="p-3 rounded-lg bg-blue-500/10 text-center">
                <p className="text-xs text-muted-foreground flex items-center justify-center gap-1"><Smartphone className="w-3 h-3" />UPI</p>
                <p className="text-lg font-bold text-blue-700">{cs}{summary.rechargeUpi.toLocaleString()}</p>
                <p className="text-xs text-muted-foreground">{summary.rechargeUpiCount} recharges</p>
              </div>
              <div className="p-3 rounded-lg bg-purple-500/10 text-center">
                <p className="text-xs text-muted-foreground flex items-center justify-center gap-1"><CreditCard className="w-3 h-3" />Card</p>
                <p className="text-lg font-bold text-purple-700">{cs}{summary.rechargeCard.toLocaleString()}</p>
                <p className="text-xs text-muted-foreground">{summary.rechargeCardCount} recharges</p>
              </div>
              <div className="p-3 rounded-lg bg-amber-500/10 text-center">
                <p className="text-xs text-muted-foreground">Total Recharged</p>
                <p className="text-lg font-bold text-amber-700">{cs}{summary.rechargeTotal.toLocaleString()}</p>
                <p className="text-xs text-muted-foreground">{summary.rechargeCount} total</p>
              </div>
            </div>
            {summary.rechargeOther > 0 && (
              <p className="text-xs text-muted-foreground mt-2">Other methods: {cs}{summary.rechargeOther.toLocaleString()} ({summary.rechargeOtherCount} recharges)</p>
            )}
          </CardContent>
        </Card>
      )}

      {membershipActive && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Crown className="w-4 h-4 text-amber-600" />Membership Card Sales
            </CardTitle>
          </CardHeader>
          <CardContent>
            {membershipError ? (
              <div className="flex flex-col items-center justify-center gap-2 py-6 text-center">
                <AlertCircle className="w-8 h-8 text-destructive" />
                <p className="text-sm font-medium text-destructive">Couldn't load membership sales</p>
                <p className="text-xs text-muted-foreground">{membershipError}</p>
              </div>
            ) : summary.membershipTotalCount === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 py-6 text-center">
                <Inbox className="w-8 h-8 text-muted-foreground/60" />
                <p className="text-sm font-medium">No membership cards sold today</p>
                <p className="text-xs text-muted-foreground">Bronze, Silver and Gold sales will appear here as they happen.</p>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div className="p-3 rounded-lg bg-orange-500/10 text-center">
                    <p className="text-xs text-muted-foreground flex items-center justify-center gap-1"><Crown className="w-3 h-3 text-orange-700" />Bronze</p>
                    <p className="text-lg font-bold text-orange-700">{cs}{summary.membershipBronze.toLocaleString()}</p>
                    <p className="text-xs text-muted-foreground">{summary.membershipBronzeCount} sold</p>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-400/10 text-center">
                    <p className="text-xs text-muted-foreground flex items-center justify-center gap-1"><Crown className="w-3 h-3 text-slate-500" />Silver</p>
                    <p className="text-lg font-bold text-slate-600">{cs}{summary.membershipSilver.toLocaleString()}</p>
                    <p className="text-xs text-muted-foreground">{summary.membershipSilverCount} sold</p>
                  </div>
                  <div className="p-3 rounded-lg bg-yellow-500/10 text-center">
                    <p className="text-xs text-muted-foreground flex items-center justify-center gap-1"><Crown className="w-3 h-3 text-yellow-600" />Gold</p>
                    <p className="text-lg font-bold text-yellow-700">{cs}{summary.membershipGold.toLocaleString()}</p>
                    <p className="text-xs text-muted-foreground">{summary.membershipGoldCount} sold</p>
                  </div>
                  <div className="p-3 rounded-lg bg-primary/10 text-center">
                    <p className="text-xs text-muted-foreground">Total Sales</p>
                    <p className="text-lg font-bold text-primary">{cs}{summary.membershipTotal.toLocaleString()}</p>
                    <p className="text-xs text-muted-foreground">{summary.membershipTotalCount} total</p>
                  </div>
                </div>
                <p className="text-[10px] text-muted-foreground mt-2 text-center">Includes membership cards sold from any counter today.</p>
              </>
            )}
          </CardContent>
        </Card>
      )}

      {/* Reconciliation Form */}
      <Card>
        <CardHeader><CardTitle className="text-lg">Cash Reconciliation</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-2">
            <Label>Cashier Name</Label>
            <Input placeholder="Your name" value={cashierName} onChange={e => setCashierName(e.target.value)} disabled={dayClosed} />
          </div>
          <div className="grid gap-2">
            <Label className="flex items-center justify-between">
              <span>Opening Balance (start of day)</span>
              {openingSaved && <Badge className="bg-green-500/15 text-green-600 border-green-500/30">Saved</Badge>}
            </Label>
            <Input
              type="text"
              inputMode="decimal"
              placeholder="0"
              value={openingBalance}
              onChange={e => setOpeningBalance(parseFloat(e.target.value.replace(/[^0-9.]/g, "")) || 0)}
              onWheel={e => (e.target as HTMLInputElement).blur()}
              disabled={dayClosed || (openingSaved && !editingOpening)}
            />

            {(!openingSaved || editingOpening) && (
              <Button
                variant="outline"
                onClick={saveOpeningBalance}
                disabled={isSavingOpening || !storeHoursLoaded}
              >
                <Save className="w-4 h-4 mr-2" />
                {isSavingOpening ? "Saving..." : editingOpening ? "Update Opening Balance" : "Save Opening Balance"}
              </Button>
            )}
            {editingOpening && <Button variant="ghost" onClick={() => { setEditingOpening(false); setOpeningBalance(existingRecord?.opening_balance || 0); }}>Cancel</Button>}
            {openingSaved && !editingOpening && !dayClosed && (
              <Button variant="outline" size="sm" onClick={() => setEditingOpening(true)}><Pencil className="w-4 h-4 mr-2" />Edit Opening Balance</Button>
            )}
          </div>
          <div className="p-3 bg-muted rounded-lg space-y-2">
            <div className="flex justify-between text-sm"><span>Opening Balance</span><span>{cs}{openingBalance.toFixed(2)}</span></div>
            <div className="flex justify-between text-sm"><span>+ Cash Sales</span><span className="text-green-600">{cs}{summary.cashSales.toFixed(2)}</span></div>
            <div className="flex justify-between text-sm"><span>− Cash Expenses</span><span className="text-orange-600">{cs}{expensesTotal.toFixed(2)}</span></div>
            <Separator />
            <div className="flex justify-between font-bold"><span>Expected Cash</span><span>{cs}{expectedCash.toFixed(2)}</span></div>
          </div>
          <div className="grid gap-2">
            <Label>Actual Cash in Hand (end of day)</Label>
            <Input
              type="text"
              inputMode="decimal"
              placeholder="Count and enter actual cash"
              value={actualCash}
              onChange={e => setActualCash(e.target.value.replace(/[^0-9.]/g, ""))}
              onWheel={e => (e.target as HTMLInputElement).blur()}
              disabled={!openingSaved || dayClosed}
            />

            {!openingSaved && (
              <p className="text-xs text-muted-foreground">Save the opening balance first.</p>
            )}
          </div>
          {actualCash && (
            <div className={`p-3 rounded-lg ${difference === 0 ? 'bg-muted' : difference > 0 ? 'bg-green-500/10' : 'bg-red-500/10'}`}>
              <div className="flex justify-between items-center">
                <span className="font-medium">
                  {difference === 0 ? "Balanced" : difference > 0 ? "Extra in hand" : "Short in hand"}
                </span>
                <span className={`text-xl font-bold ${difference === 0 ? '' : difference > 0 ? 'text-green-600' : 'text-red-600'}`}>
                  {difference > 0 ? '+' : ''}{cs}{difference.toFixed(2)}
                </span>
              </div>
              <p className="text-sm text-muted-foreground mt-1">
                {difference === 0 && "Opening + cash sales matches actual cash in hand."}
                {difference > 0 && `Cash surplus of ${cs}${difference.toFixed(2)}.`}
                {difference < 0 && `Cash shortage of ${cs}${Math.abs(difference).toFixed(2)}.`}
              </p>
            </div>
          )}
          <div className="flex gap-2">
            <Button className="flex-1" onClick={handleSaveClick} disabled={!storeHoursLoaded || !openingSaved || dayClosed || editingOpening || isSaving}>
              <Save className="w-4 h-4 mr-2" />{dayClosed ? "Report Saved" : "Save Final Report"}
            </Button>
            <Button variant="outline" size="icon" onClick={() => fetchSales()}><RefreshCw className="w-4 h-4" /></Button>
          </div>

        </CardContent>
      </Card>

      {/* Save Confirmation */}
      <AlertDialog open={showSaveConfirmation} onOpenChange={setShowSaveConfirmation}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2"><Save className="w-5 h-5 text-primary" />Confirm Save</AlertDialogTitle>
            <AlertDialogDescription className="space-y-3">
              <p>Saving <strong>{counterName}</strong> for <strong>{format(new Date(`${businessDate}T00:00:00`), "dd MMMM yyyy")}</strong>.</p>
              <div className="bg-muted p-3 rounded-lg space-y-2 text-sm">
                <div className="flex justify-between"><span>Opening:</span><span>{cs}{openingBalance.toLocaleString()}</span></div>
                <div className="flex justify-between"><span>Cash Sales:</span><span className="text-green-600">{cs}{summary.cashSales.toLocaleString()}</span></div>
                <div className="flex justify-between"><span>Cash Expenses:</span><span className="text-orange-600">-{cs}{expensesTotal.toLocaleString()}</span></div>
                <div className="flex justify-between border-t pt-2"><span>Expected:</span><span className="font-bold">{cs}{expectedCash.toLocaleString()}</span></div>
                <div className="flex justify-between"><span>Actual:</span><span>{cs}{parseFloat(actualCash || "0").toLocaleString()}</span></div>
                <div className={`flex justify-between border-t pt-2 ${difference >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                  <span>Difference:</span>
                  <span className="font-bold">{difference >= 0 ? '+' : ''}{cs}{difference.toFixed(2)}</span>
                </div>
              </div>
              {difference !== 0 && (
                <div className={`flex items-center gap-2 p-2 rounded text-sm ${difference > 0 ? 'bg-yellow-500/10 text-yellow-600' : 'bg-red-500/10 text-red-600'}`}>
                  <AlertTriangle className="w-4 h-4" />
                  <span>{difference > 0 ? 'Surplus' : 'Shortage'} detected</span>
                </div>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isSaving}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={saveCashRegister} disabled={isSaving}>
              {isSaving ? "Saving..." : "Confirm & Save"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
