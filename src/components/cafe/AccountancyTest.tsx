// AccountancyTest — a simulated "Accountancy add-on" embedded in MENUfy for
// end-to-end testing of the new reversed connect flow:
//   1. Generate a fresh API key here (as the add-on would).
//   2. Paste it into "My Softwares → Connect" against a software whose
//      Add-on Base URL points back to this same MENUfy project.
//   3. Come back here, paste the same key into "Saved API Key", and hit each
//      endpoint button to confirm the data pull works end-to-end.

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { Copy, KeyRound, RefreshCw, Plug, Loader2, CheckCircle2, XCircle } from "lucide-react";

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
  const [savedKey, setSavedKey] = useState<string>(() =>
    localStorage.getItem(`accountancy_test_key_${storeId}`) || ""
  );
  const [activeEndpoint, setActiveEndpoint] = useState<string>("verify");
  const [results, setResults] = useState<Record<string, CallResult | "loading">>({});

  const handleGenerate = () => {
    const key = generateRawApiKey(storeId);
    setGeneratedKey(key);
    toast({
      title: "API key generated",
      description: "Copy it, then paste it into My Softwares → Connect for the Accountancy software.",
    });
  };

  const handleCopy = async (value: string) => {
    await navigator.clipboard.writeText(value);
    toast({ title: "Copied to clipboard" });
  };

  const handleSaveKey = () => {
    if (savedKey.trim().length < 10) {
      toast({ title: "Invalid key", description: "API key looks too short.", variant: "destructive" });
      return;
    }
    localStorage.setItem(`accountancy_test_key_${storeId}`, savedKey.trim());
    toast({ title: "Saved", description: "This key will be used for all test calls." });
  };

  const callEndpoint = async (key: string, path: string) => {
    if (!savedKey.trim()) {
      toast({ title: "No saved key", description: "Save an API key first.", variant: "destructive" });
      return;
    }
    setResults((r) => ({ ...r, [key]: "loading" }));
    const t0 = performance.now();
    try {
      const res = await fetch(`${MENUFY_API_BASE}${path}`, {
        method: "GET",
        headers: { Authorization: `Bearer ${savedKey.trim()}` },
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
    if (!r) {
      return <p className="text-sm text-muted-foreground">No call yet. Click "Run" above to test.</p>;
    }
    if (r === "loading") {
      return (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="w-4 h-4 animate-spin" /> Calling…
        </div>
      );
    }
    return (
      <div className="space-y-2">
        <div className="flex items-center gap-2 text-sm">
          {r.ok ? (
            <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100">
              <CheckCircle2 className="w-3 h-3 mr-1" />HTTP {r.status}
            </Badge>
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

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold flex items-center gap-2">
          <Plug className="w-5 h-5" /> Accountancy (Test Add-on)
        </h2>
        <p className="text-sm text-muted-foreground">
          Simulates the Accountancy add-on side. Use this to verify the full connect + data-pull
          contract before remixing into a separate project.
        </p>
      </div>

      {/* Step 1: Generate */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <KeyRound className="w-4 h-4" /> Step 1 — Generate an API key for this store
          </CardTitle>
          <CardDescription>
            In production, this happens inside the add-on. Here, we simulate it. The key is shown
            once — copy it now.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Button onClick={handleGenerate} className="gap-2">
            <RefreshCw className="w-4 h-4" /> Generate New API Key
          </Button>
          {generatedKey && (
            <div className="space-y-2">
              <Label className="text-xs">Generated key (copy now, won't be shown again)</Label>
              <div className="flex gap-2">
                <Input value={generatedKey} readOnly className="font-mono text-xs" />
                <Button size="icon" variant="outline" onClick={() => handleCopy(generatedKey)}>
                  <Copy className="w-4 h-4" />
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                Now go to <strong>My Softwares</strong>, click <strong>Connect</strong> on the
                Accountancy software, and paste this key.
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Step 2: Save */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Step 2 — Save the key here for testing</CardTitle>
          <CardDescription>
            Paste the same key you used in My Softwares so this test panel can call the MENUfy API
            as the add-on would.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex gap-2">
            <Input
              value={savedKey}
              onChange={(e) => setSavedKey(e.target.value)}
              placeholder="mfy_live_…"
              className="font-mono text-xs"
            />
            <Button onClick={handleSaveKey}>Save</Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Stored in this browser's localStorage (test only).
          </p>
        </CardContent>
      </Card>

      {/* Step 3: Test endpoints */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Step 3 — Pull data from MENUfy</CardTitle>
          <CardDescription>
            Each tab calls a real MENUfy API endpoint with your saved key. Base URL:&nbsp;
            <code className="text-xs">{MENUFY_API_BASE}</code>
          </CardDescription>
        </CardHeader>
        <CardContent>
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
    </div>
  );
};

export default AccountancyTest;
