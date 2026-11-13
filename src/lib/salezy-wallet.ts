import { supabase } from "@/lib/supabase";

export type SALEzyWalletTransactionType = "recharge" | "deduct" | "refund";

export interface SALEzyWalletTransactionInput {
  storeId: string;
  customerPhone: string;
  customerName?: string | null;
  type: SALEzyWalletTransactionType;
  amount: number;
  paymentMethod?: string | null;
  note?: string | null;
  counterName?: string | null;
  orderId?: string | null;
  orderNumber?: string | null;
}

export interface SALEzyWalletTransactionResult {
  status: "ok";
  balance: number;
  previousBalance: number;
  customerId: string;
}

const roundMoney = (value: number) => Math.round(value * 100) / 100;

const isMissingWalletRpc = (error: unknown) => {
  const message = String((error as { message?: string } | null)?.message ?? "").toLowerCase();
  return (
    message.includes("medico_apply_wallet_transaction") &&
    (message.includes("schema cache") || message.includes("could not find the function"))
  );
};

const normalizeRpcResult = (data: unknown): SALEzyWalletTransactionResult => {
  const result = (data ?? {}) as Record<string, unknown>;
  const status = String(result.status ?? "ok");

  if (status === "insufficient_balance") {
    throw new Error("Insufficient wallet balance");
  }
  if (status !== "ok") {
    throw new Error(status.replace(/_/g, " ") || "Wallet transaction failed");
  }

  return {
    status: "ok",
    balance: Number(result.balance ?? result.balance_after ?? 0),
    previousBalance: Number(result.previous_balance ?? 0),
    customerId: String(result.customer_id ?? ""),
  };
};

const insertWalletLedger = async (input: SALEzyWalletTransactionInput, customerId: string, balance: number) => {
  const fullLedgerRow = {
    store_id: input.storeId,
    customer_id: customerId,
    customer_phone: input.customerPhone,
    customer_name: input.customerName || null,
    type: input.type,
    amount: input.amount,
    balance_after: balance,
    order_id: input.orderId || null,
    order_number: input.orderNumber || null,
    payment_method: input.paymentMethod || null,
    note: input.note || null,
    counter_name: input.counterName || null,
  };

  const { error } = await (supabase as any)
    .from("medico_customer_wallet_transactions")
    .insert(fullLedgerRow);

  if (!error) return;

  const legacyLedgerRow = {
    store_id: input.storeId,
    customer_id: customerId,
    type: input.type,
    amount: input.amount,
    balance_after: balance,
    order_id: input.orderId || null,
    payment_method: input.paymentMethod || null,
    note: input.note || null,
    created_by: input.counterName || null,
  };

  const { error: legacyError } = await (supabase as any)
    .from("medico_customer_wallet_transactions")
    .insert(legacyLedgerRow);

  if (legacyError) throw legacyError;
};

const applyWalletTransactionDirectly = async (
  input: SALEzyWalletTransactionInput,
): Promise<SALEzyWalletTransactionResult> => {
  const phone = input.customerPhone.trim();
  if (!input.storeId || phone.length !== 10 || !input.amount || input.amount <= 0) {
    throw new Error("Invalid wallet recharge details");
  }

  const { data: existing, error: lookupError } = await (supabase as any)
    .from("medico_customers")
    .select("id, name, wallet_balance")
    .eq("store_id", input.storeId)
    .eq("phone", phone)
    .maybeSingle();

  if (lookupError) throw lookupError;

  let customer = existing as { id: string; name?: string | null; wallet_balance?: number | string | null } | null;

  if (!customer) {
    const { data: inserted, error: insertError } = await (supabase as any)
      .from("medico_customers")
      .insert({
        store_id: input.storeId,
        phone,
        name: input.customerName || null,
        wallet_balance: 0,
      })
      .select("id, name, wallet_balance")
      .single();

    if (insertError) throw insertError;
    customer = inserted;
  } else if (input.customerName && !customer.name) {
    await (supabase as any)
      .from("medico_customers")
      .update({ name: input.customerName })
      .eq("id", customer.id);
  }

  const previousBalance = roundMoney(Number(customer?.wallet_balance ?? 0) || 0);
  let nextBalance = previousBalance;

  if (input.type === "deduct") {
    if (previousBalance < input.amount) throw new Error("Insufficient wallet balance");
    nextBalance = roundMoney(previousBalance - input.amount);
  } else {
    nextBalance = roundMoney(previousBalance + input.amount);
  }

  const { error: updateError } = await (supabase as any)
    .from("medico_customers")
    .update({ wallet_balance: nextBalance })
    .eq("id", customer.id);

  if (updateError) throw updateError;

  await insertWalletLedger({ ...input, customerPhone: phone }, customer.id, nextBalance);

  return {
    status: "ok",
    balance: nextBalance,
    previousBalance,
    customerId: customer.id,
  };
};

export const applySALEzyWalletTransaction = async (
  input: SALEzyWalletTransactionInput,
): Promise<SALEzyWalletTransactionResult> => {
  const args = {
    _store_id: input.storeId,
    _customer_phone: input.customerPhone.trim(),
    _customer_name: input.customerName || null,
    _type: input.type,
    _amount: input.amount,
    _payment_method: input.paymentMethod || null,
    _note: input.note || null,
    _counter_name: input.counterName || null,
    _order_id: input.orderId || null,
    _order_number: input.orderNumber || null,
  };

  // LINKup grouped wallet (same as per-store when the branch isn't grouped)
  const { data, error } = await (supabase as any).rpc("apply_medico_group_wallet_transaction", args);
  if (!error) {
    const r = (data ?? {}) as Record<string, unknown>;
    if (r.status === "insufficient_balance") {
      throw new Error(`Insufficient wallet balance (available ${Number(r.group_balance ?? r.balance ?? 0).toFixed(2)})`);
    }
    const res = normalizeRpcResult(data);
    if (r.group_balance != null) res.balance = Number(r.group_balance) || 0;
    return res;
  }

  // Fallback for local-plan stores / older backends
  const { data: d2, error: e2 } = await (supabase as any).rpc("medico_apply_wallet_transaction", args);
  if (!e2) return normalizeRpcResult(d2);
  if (!isMissingWalletRpc(e2)) throw e2;
  return applyWalletTransactionDirectly(input);
};