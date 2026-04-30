// AccountancyTest — simulated "Accountancy add-on" embedded in MENUfy.
//
// Three modes:
//   1. Branches  — manage a list of {label, apiKey} entries representing each
//      MENUfy store this Accountancy account is connected to. Saved to
//      localStorage under `accountancy_branches` (global, not per-store).
//   2. Aggregate — fan out /verify and /sales to every saved branch and show
//      combined totals + per-branch breakdown. This is the "Dominos sees all
//      6 branches in one place" view.
//   3. Single Test — original per-endpoint test harness for one key.

import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import {
  Copy, KeyRound, RefreshCw, Plug, Loader2, CheckCircle2, XCircle,
  Plus, Trash2, Building2, BarChart3,
} from "lucide-react";

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

function generateRawApiKey(storeId: string): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  let random = "";
  for (const b of bytes) random += ALPHABET[b % ALPHABET.length];
  const storePrefix = storeId.replace(/-/g, "").slice(0, 8);
  return `mfy_live_${storePrefix}_${random}`;
}

const MENUFY_API_BASE = `https://${import.meta.env.VITE_SUPABASE_PROJECT_ID}.supabase.co/functions/v1/menufy-api`;

const ENDPOINTS = [
  { key: "verify", label: "Verify", path: "/verify" },
  { key: "sales", label: "Sales", path: "/sales" },
  { key: "orders", label: "Orders", path: "/orders?limit=10" },
  { key: "expenses", label: "Expenses", path: "/expenses" },
  { key: "staff", label: "Staff", path: "/staff" },
  { key: "cash-register", label: "Cash Register", path: "/cash-register" },
  { key: "inventory", label: "Inventory", path: "/inventory" },
  { key: "customers", label: "Customers", path: "/customers?limit=10" },
];

interface Branch {
  id: string;
  label: string;
  apiKey: string;
}

interface BranchVerify {
  store_id: string;
  store_name: string | null;
  permissions: string[];
  connected_at: string | null;
}

interface SalesRow {
  date: string;
  total_orders: number;
  gross_revenue: number;
  tax_collected: number;
  discount_given: number;
  net_revenue: number;
}

interface BranchAggregate {
  branch: Branch;
  status: "ok" | "error";
  errorMessage?: string;
  verify?: BranchVerify;
  sales?: SalesRow[];
  totals?: { orders: number; gross: number; tax: number; discount: number; net: number };
}

const BRANCHES_KEY = "accountancy_branches";

function loadBranches(): Branch[] {
  try {
    const raw = localStorage.getItem(BRANCHES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((b: any) => b && typeof b.apiKey === "string");
  } catch {
    return [];
  }
}

function saveBranches(branches: Branch[]) {
  localStorage.setItem(BRANCHES_KEY, JSON.stringify(branches));
}

interface Props {
  storeId: string;
}

interface CallResult {
  status: number;
  ok: boolean;
  body: unknown;
  ms: number;
}

export const AccountancyTest = ({ storeId }: Props) => {
  const { toast } = useToast();

  const [generatedKey, setGeneratedKey] = useState<string>("");

  const [branches, setBranches] = useState<Branch[]>(() => loadBranches());
  const [newLabel, setNewLabel] = useState("");
  const [newKey, setNewKey] = useState("");

  const [aggLoading, setAggLoading] = useState(false);
  const [aggResults, setAggResults] = useState<BranchAggregate[] | null>(null);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const [singleKey, setSingleKey] = useState<string>(() =>
    localStorage.getItem(`accountancy_test_key_${storeId}`) || ""
  );
  const [activeEndpoint, setActiveEndpoint] = useState<string>("verify");
  const [results, setResults] = useState<Record<string, CallResult | "loading">>({});

  const handleGenerate = () => {
    const key = generateRawApiKey(storeId);
    setGeneratedKey(key);
    setNewKey(key);
    toast({ title: "API key generated", description: "Copy it, paste into My Softwares → Connect, then add it as a Branch." });
  };

  const handleCopy = async (value: string) => {
    await navigator.clipboard.writeText(value);
    toast({ title: "Copied" });
  };

  const addBranch = () => {
    const label = newLabel.trim();
    const apiKey = newKey.trim();
    if (label.length < 2) {
      toast({ title: "Label required", description: "Give the branch a name.", variant: "destructive" });
      return;
    }
    if (!apiKey.startsWith("mfy_live_")) {
      toast({ title: "Invalid key", description: "Must start with mfy_live_.", variant: "destructive" });
      return;
    }
    if (branches.some((b) => b.apiKey === apiKey)) {
      toast({ title: "Duplicate", description: "That key is already added.", variant: "destructive" });
      return;
    }
    const next = [...branches, { id: crypto.randomUUID(), label, apiKey }];
    setBranches(next);
    saveBranches(next);
    setNewLabel("");
    setNewKey("");
    toast({ title: "Branch added", description: `${label} is now part of the aggregate view.` });
  };

  const removeBranch = (id: string) => {
    const next = branches.filter((b) => b.id !== id);
    setBranches(next);
    saveBranches(next);
  };

  const callApi = async (key: string, path: string): Promise<{ ok: boolean; status: number; body: any }> => {
    const res = await fetch(`${MENUFY_API_BASE}${path}`, {
      headers: { Authorization: `Bearer ${key}` },
    });
    let body: any = null;
    try { body = await res.json(); } catch { body = await res.text(); }
    return { ok: res.ok, status: res.status, body };
  };

  const buildSalesPath = () => {
    const params = new URLSearchParams();
    if (fromDate) params.set("from_date", fromDate);
    if (toDate) params.set("to_date", toDate);
    const qs = params.toString();
    return qs ? `/sales?${qs}` : "/sales";
  };

  const runAggregate = async () => {
    if (branches.length === 0) {
      toast({ title: "No branches", description: "Add at least one branch first.", variant: "destructive" });
      return;
    }
    setAggLoading(true);
    setAggResults(null);
    const salesPath = buildSalesPath();

    const out: BranchAggregate[] = await Promise.all(
      branches.map(async (b): Promise<BranchAggregate> => {
        try {
          const [verifyRes, salesRes] = await Promise.all([
            callApi(b.apiKey, "/verify"),
            callApi(b.apiKey, salesPath),
          ]);
          if (!verifyRes.ok) {
            return { branch: b, status: "error", errorMessage: `verify HTTP ${verifyRes.status}: ${verifyRes.body?.error ?? "failed"}` };
          }
          if (!salesRes.ok) {
            return {
              branch: b,
              status: "error",
              verify: verifyRes.body as BranchVerify,
              errorMessage: `sales HTTP ${salesRes.status}: ${salesRes.body?.error ?? "failed"}`,
            };
          }
          const sales = (salesRes.body?.data ?? []) as SalesRow[];
          const totals = sales.reduce(
            (acc, r) => ({
              orders: acc.orders + Number(r.total_orders ?? 0),
              gross: acc.gross + Number(r.gross_revenue ?? 0),
              tax: acc.tax + Number(r.tax_collected ?? 0),
              discount: acc.discount + Number(r.discount_given ?? 0),
              net: acc.net + Number(r.net_revenue ?? 0),
            }),
            { orders: 0, gross: 0, tax: 0, discount: 0, net: 0 }
          );
          return { branch: b, status: "ok", verify: verifyRes.body as BranchVerify, sales, totals };
        } catch (e) {
          return { branch: b, status: "error", errorMessage: (e as Error).message };
        }
      })
    );
    setAggResults(out);
    setAggLoading(false);
  };

  const grandTotals = useMemo(() => {
    if (!aggResults) return null;
    return aggResults.reduce(
      (acc, r) => {
        if (r.status !== "ok" || !r.totals) return acc;
        return {
          orders: acc.orders + r.totals.orders,
          gross: acc.gross + r.totals.gross,
          tax: acc.tax + r.totals.tax,
          discount: acc.discount + r.totals.discount,
          net: acc.net + r.totals.net,
        };
      },
      { orders: 0, gross: 0, tax: 0, discount: 0, net: 0 }
    );
  }, [aggResults]);

  const handleSaveSingleKey = () => {
    if (singleKey.trim().length < 10) {
      toast({ title: "Invalid key", variant: "destructive" });
      return;
    }
    localStorage.setItem(`accountancy_test_key_${storeId}`, singleKey.trim());
    toast({ title: "Saved" });
  };

  const callEndpoint = async (key: string, path: string) => {
    if (!singleKey.trim()) {
      toast({ title: "No saved key", variant: "destructive" });
      return;
    }
    setResults((r) => ({ ...r, [key]: "loading" }));
    const t0 = performance.now();
    try {
      const res = await fetch(`${MENUFY_API_BASE}${path}`, {
        headers: { Authorization: `Bearer ${singleKey.trim()}` },
      });
      const ms = Math.round(performance.now() - t0);
      let body: unknown = null;
      try { body = await res.json(); } catch { body = await res.text(); }
      setResults((r) => ({ ...r, [key]: { status: res.status, ok: res.ok, body, ms } }));
    } catch (e) {
      const ms = Math.round(performance.now() - t0);
      setResults((r) => ({ ...r, [key]: { status: 0, ok: false, body: { error: (e as Error).message }, ms } }));
    }
  };

  const renderResult = (key: string) => {
    const r = results[key];
    if (!r) return <p className="text-sm text-muted-foreground">No call yet.</p>;
    if (r === "loading") {
      return <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="w-4 h-4 animate-spin" /> Calling…</div>;
    }
    return (
      <div className="space-y-2">
        <div className="flex items-center gap-2 text-sm">
          {r.ok ? (
            <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100"><CheckCircle2 className="w-3 h-3 mr-1" />HTTP {r.status}</Badge>
          ) : (
            <Badge variant="destructive"><XCircle className="w-3 h-3 mr-1" />HTTP {r.status}</Badge>
          )}
          <span className="text-muted-foreground">{r.ms}ms</span>
        </div>
        <pre className="text-xs bg-muted rounded-lg p-3 overflow-auto max-h-[400px] whitespace-pre-wrap break-all">
{JSON.stringify(r.body, null, 2)}
        </pre>
      </div>
    );
  };

  const fmt = (n: number) => n.toLocaleString(undefined, { maximumFractionDigits: 2 });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold flex items-center gap-2">
          <Plug className="w-5 h-5" /> Accountancy (Test Add-on)
        </h2>
        <p className="text-sm text-muted-foreground">
          Simulates one Accountancy account that aggregates many MENUfy stores. Generate a key per
          store, connect it from <strong>My Softwares</strong>, then add it as a Branch below.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <KeyRound className="w-4 h-4" /> Generate API key for current store
          </CardTitle>
          <CardDescription>
            One key = one MENUfy store. Generate, copy, and connect it from{" "}
            <strong>My Softwares</strong>. Then add it below as a branch.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Button onClick={handleGenerate} className="gap-2">
            <RefreshCw className="w-4 h-4" /> Generate New API Key
          </Button>
          {generatedKey && (
            <div className="space-y-2">
              <Label className="text-xs">Generated key (copy now)</Label>
              <div className="flex gap-2">
                <Input value={generatedKey} readOnly className="font-mono text-xs" />
                <Button size="icon" variant="outline" onClick={() => handleCopy(generatedKey)}>
                  <Copy className="w-4 h-4" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Tabs defaultValue="branches" className="w-full">
        <TabsList>
          <TabsTrigger value="branches" className="gap-2"><Building2 className="w-4 h-4" />Branches</TabsTrigger>
          <TabsTrigger value="aggregate" className="gap-2"><BarChart3 className="w-4 h-4" />Aggregate</TabsTrigger>
          <TabsTrigger value="single" className="gap-2"><Plug className="w-4 h-4" />Single Test</TabsTrigger>
        </TabsList>

        <TabsContent value="branches" className="space-y-4 mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Add a branch</CardTitle>
              <CardDescription>
                Each branch represents one connected MENUfy store. Paste the API key you used in
                My Softwares for that store.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid sm:grid-cols-[1fr_2fr_auto] gap-2">
                <Input
                  placeholder="Label (e.g. Dominos — Bandra)"
                  value={newLabel}
                  onChange={(e) => setNewLabel(e.target.value)}
                />
                <Input
                  placeholder="mfy_live_…"
                  value={newKey}
                  onChange={(e) => setNewKey(e.target.value)}
                  className="font-mono text-xs"
                />
                <Button onClick={addBranch} className="gap-2">
                  <Plus className="w-4 h-4" /> Add
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Connected branches ({branches.length})</CardTitle>
            </CardHeader>
            <CardContent>
              {branches.length === 0 ? (
                <p className="text-sm text-muted-foreground">No branches yet. Add one above.</p>
              ) : (
                <div className="space-y-2">
                  {branches.map((b) => (
                    <div key={b.id} className="flex items-center justify-between gap-3 border rounded-lg p-3">
                      <div className="min-w-0">
                        <p className="font-medium truncate">{b.label}</p>
                        <p className="text-xs text-muted-foreground font-mono truncate">
                          {b.apiKey.slice(0, 18)}…{b.apiKey.slice(-6)}
                        </p>
                      </div>
                      <Button size="icon" variant="ghost" onClick={() => removeBranch(b.id)}>
                        <Trash2 className="w-4 h-4 text-destructive" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="aggregate" className="space-y-4 mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Run aggregate pull</CardTitle>
              <CardDescription>
                Calls <code>/verify</code> and <code>/sales</code> on every branch and combines the totals.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid sm:grid-cols-[1fr_1fr_auto] gap-2 items-end">
                <div>
                  <Label className="text-xs">From date</Label>
                  <Input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
                </div>
                <div>
                  <Label className="text-xs">To date</Label>
                  <Input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
                </div>
                <Button onClick={runAggregate} disabled={aggLoading} className="gap-2">
                  {aggLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                  Run for {branches.length} branch{branches.length === 1 ? "" : "es"}
                </Button>
              </div>
            </CardContent>
          </Card>

          {grandTotals && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Combined totals</CardTitle>
                <CardDescription>Across all branches that responded successfully.</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  {[
                    { label: "Orders", value: grandTotals.orders },
                    { label: "Gross", value: grandTotals.gross },
                    { label: "Tax", value: grandTotals.tax },
                    { label: "Discount", value: grandTotals.discount },
                    { label: "Net", value: grandTotals.net },
                  ].map((s) => (
                    <div key={s.label} className="border rounded-lg p-3">
                      <p className="text-xs text-muted-foreground">{s.label}</p>
                      <p className="text-lg font-semibold">{fmt(s.value)}</p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {aggResults && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Per-branch breakdown</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {aggResults.map((r) => (
                  <div key={r.branch.id} className="border rounded-lg p-3">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="min-w-0">
                        <p className="font-medium truncate">{r.branch.label}</p>
                        <p className="text-xs text-muted-foreground truncate">
                          {r.verify?.store_name ?? "—"}
                          {r.verify?.store_id ? ` · ${r.verify.store_id.slice(0, 8)}…` : ""}
                        </p>
                      </div>
                      {r.status === "ok" ? (
                        <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100">
                          <CheckCircle2 className="w-3 h-3 mr-1" />OK
                        </Badge>
                      ) : (
                        <Badge variant="destructive"><XCircle className="w-3 h-3 mr-1" />Error</Badge>
                      )}
                    </div>
                    {r.status === "ok" && r.totals ? (
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-sm">
                        <div><span className="text-muted-foreground">Orders</span><br />{fmt(r.totals.orders)}</div>
                        <div><span className="text-muted-foreground">Gross</span><br />{fmt(r.totals.gross)}</div>
                        <div><span className="text-muted-foreground">Tax</span><br />{fmt(r.totals.tax)}</div>
                        <div><span className="text-muted-foreground">Discount</span><br />{fmt(r.totals.discount)}</div>
                        <div><span className="text-muted-foreground">Net</span><br />{fmt(r.totals.net)}</div>
                      </div>
                    ) : (
                      <p className="text-xs text-destructive">{r.errorMessage}</p>
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="single" className="space-y-4 mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Single-key endpoint tester</CardTitle>
              <CardDescription>
                Call any MENUfy endpoint with one key. Useful for debugging permissions or schemas.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex gap-2">
                <Input
                  value={singleKey}
                  onChange={(e) => setSingleKey(e.target.value)}
                  placeholder="mfy_live_…"
                  className="font-mono text-xs"
                />
                <Button onClick={handleSaveSingleKey}>Save</Button>
              </div>
              <Tabs value={activeEndpoint} onValueChange={setActiveEndpoint}>
                <TabsList className="flex-wrap h-auto">
                  {ENDPOINTS.map((ep) => (
                    <TabsTrigger key={ep.key} value={ep.key}>{ep.label}</TabsTrigger>
                  ))}
                </TabsList>
                {ENDPOINTS.map((ep) => (
                  <TabsContent key={ep.key} value={ep.key} className="space-y-3 mt-4">
                    <div className="flex items-center justify-between">
                      <code className="text-xs text-muted-foreground">GET {ep.path}</code>
                      <Button size="sm" onClick={() => callEndpoint(ep.key, ep.path)}>Run</Button>
                    </div>
                    {renderResult(ep.key)}
                  </TabsContent>
                ))}
              </Tabs>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default AccountancyTest;
