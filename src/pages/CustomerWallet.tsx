import { useEffect, useState } from "react";
import { getGroupLoyalty, resolveWalletCustomer } from "@/lib/group-loyalty";
import { useParams } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { decodeWalletId } from "@/lib/customer-wallet";
import { fmtMoney } from "@/lib/money";
import { Wallet, Loader2, AlertCircle, ArrowDownCircle, ArrowUpCircle, RefreshCw } from "lucide-react";
import { InteractiveWallet } from "@/components/VirtualWalletShowcase";
import bisionnLogoDark from "@/assets/bisionn-logo.png";

interface WalletTxn {
  id: string;
  type: "recharge" | "deduct" | "refund";
  amount: number;
  balance_after: number;
  note: string | null;
  payment_method: string | null;
  created_at: string;
}

interface WalletData {
  storeName: string;
  storeLogo: string | null;
  customerName: string;
  customerPhone: string | null;
  balance: number;
  transactions: WalletTxn[];
}

const CustomerWallet = () => {
  const { walletId } = useParams<{ walletId: string }>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<WalletData | null>(null);

  useEffect(() => {
    document.title = "My Wallet";
    const meta = document.querySelector('meta[name="description"]');
    if (meta) meta.setAttribute("content", "View your wallet balance and recent transactions.");

    const load = async () => {
      if (!walletId) {
        setError("Invalid wallet link.");
        setLoading(false);
        return;
      }
      const decoded = decodeWalletId(walletId);
      if (!decoded) {
        setError("This wallet link is invalid or expired.");
        setLoading(false);
        return;
      }
      const { storeId, customerId } = decoded;
      try {
        const [storeRes, custRes, txnRes] = await Promise.all([
          supabase.from("medico_stores").select("name, logo_url").eq("id", storeId).maybeSingle(),
          supabase
            .from("medico_customers")
            .select("name, phone, wallet_balance")
            .eq("id", customerId)
            .maybeSingle(),
          supabase
            .from("medico_customer_wallet_transactions")
            .select("id, type, amount, balance_after, note, payment_method, created_at")
            .eq("customer_id", customerId)
            .order("created_at", { ascending: false })
            .limit(50),
        ]);

        if (!custRes.data) {
          setError("Wallet not found.");
          setLoading(false);
          return;
        }

        const phoneForGroup = String((custRes.data as any).phone || "");
        const group = phoneForGroup
          ? await getGroupLoyalty(storeId, phoneForGroup).catch(() => null)
          : null;

        setData({
          storeName: storeRes.data?.name || "Store",
          storeLogo: storeRes.data?.logo_url || null,
          customerName: custRes.data.name || "Customer",
          customerPhone: (custRes.data as any).phone || null,
          balance: group ? group.wallet_balance : Number(custRes.data.wallet_balance || 0),
          transactions: ((txnRes.data as any[]) || []) as WalletTxn[],
        });
        setLoading(false);
      } catch (e) {
        setError("Could not load wallet. Please try again later.");
        setLoading(false);
      }
    };
    load();
  }, [walletId]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-6">
        <div className="max-w-sm w-full text-center space-y-3">
          <AlertCircle className="w-10 h-10 mx-auto text-primary" />
          <p className="text-sm text-muted-foreground">{error || "Wallet unavailable."}</p>
        </div>
      </div>
    );
  }

  const iconFor = (t: WalletTxn["type"]) =>
    t === "recharge" ? (
      <ArrowUpCircle className="w-5 h-5 text-green-600" />
    ) : t === "deduct" ? (
      <ArrowDownCircle className="w-5 h-5 text-red-500" />
    ) : (
      <RefreshCw className="w-5 h-5 text-blue-500" />
    );

  return (
    <div className="min-h-screen bg-muted/30">
      <div className="max-w-md mx-auto p-4 sm:p-6 space-y-5">
        {/* Header */}
        <div className="flex items-center gap-3 pt-2">
          {data.storeLogo ? (
            <img src={data.storeLogo} alt={data.storeName} className="w-10 h-10 rounded-full object-cover border" />
          ) : (
            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
              <Wallet className="w-5 h-5 text-primary" />
            </div>
          )}
          <div>
            <div className="text-sm text-muted-foreground">Wallet at</div>
            <div className="font-semibold text-base">{data.storeName}</div>
          </div>
        </div>

        {/* Interactive wallet visual */}
        <div className="mx-auto w-full max-w-[220px] sm:max-w-[260px]">
          <InteractiveWallet compact />
        </div>

        {/* Balance card */}
        <div className="rounded-2xl bg-gradient-to-br from-primary to-primary/80 text-primary-foreground p-6 shadow-lg">
          <div className="flex items-center gap-2 text-sm opacity-80">
            <Wallet className="w-4 h-4" />
            Current balance
          </div>
          <div className="text-4xl font-bold mt-2">{fmtMoney(data.balance)}</div>
          <div className="mt-4 text-sm opacity-90">
            {data.customerName}
            {data.customerPhone ? ` • ${data.customerPhone}` : null}
          </div>
        </div>

        {/* Transactions */}
        <div className="bg-card rounded-2xl border p-4 space-y-3">
          <div className="text-sm font-semibold">Recent transactions</div>
          {data.transactions.length === 0 ? (
            <div className="text-sm text-muted-foreground text-center py-6">
              No transactions yet.
            </div>
          ) : (
            <div className="space-y-2">
              {data.transactions.map((t) => (
                <div key={t.id} className="flex items-center justify-between gap-3 py-2 border-b last:border-b-0">
                  <div className="flex items-center gap-3 min-w-0">
                    {iconFor(t.type)}
                    <div className="min-w-0">
                      <div className="text-sm capitalize font-medium truncate">
                        {t.type === "recharge" ? "Recharge" : t.type === "deduct" ? "Payment" : "Refund"}
                      </div>
                      <div className="text-xs text-muted-foreground truncate">
                        {new Date(t.created_at).toLocaleString()}
                        {t.payment_method ? ` • ${t.payment_method}` : ""}
                        {t.note ? ` • ${t.note}` : ""}
                      </div>
                    </div>
                  </div>
                  <div
                    className={`text-sm font-semibold tabular-nums ${
                      t.type === "deduct" ? "text-red-600" : "text-green-600"
                    }`}
                  >
                    {t.type === "deduct" ? "-" : "+"}
                    {fmtMoney(Number(t.amount))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <p className="text-xs text-muted-foreground text-center pb-2">
          This wallet is held with {data.storeName}. Visit the store to recharge or pay from your balance.
        </p>

        <div className="flex justify-center pt-2 pb-6">
          <a
            href="http://bleuaiofficial.in/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex flex-col items-center justify-center gap-1.5 opacity-80 hover:opacity-100 transition-opacity text-muted-foreground"
          >
            <img src={bisionnLogoDark} alt="BISIONN" className="h-5 w-auto object-contain" />
            <span className="text-[10px] font-semibold tracking-[0.25em] uppercase">Powered by BLEU</span>
          </a>
        </div>
      </div>
    </div>
  );
};

export default CustomerWallet;
