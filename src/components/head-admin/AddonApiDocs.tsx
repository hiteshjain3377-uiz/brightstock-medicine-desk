import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Copy, Check, Code2, Webhook, KeyRound, ShieldCheck } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const BASE_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/SALEzy-api`;

const ENDPOINTS: Array<{
  path: string;
  perm: string;
  description: string;
  params?: string;
}> = [
  { path: "/verify", perm: "—", description: "Verify the API key and return store info + granted permissions." },
  { path: "/sales", perm: "sales", description: "Daily aggregated sales totals.", params: "from_date, to_date (YYYY-MM-DD)" },
  { path: "/orders", perm: "orders", description: "Raw orders with line items.", params: "from_date, to_date, status, limit (≤500), offset" },
  { path: "/expenses", perm: "expenses", description: "Recorded expenses.", params: "from_date, to_date, category" },
  { path: "/staff", perm: "staff", description: "Store counters / cashier roster." },
  { path: "/cash-register", perm: "cash_register", description: "Cash register sessions and balances.", params: "from_date, to_date" },
  { path: "/inventory", perm: "inventory", description: "Catalog items with stock tracking enabled." },
  { path: "/customers", perm: "customers", description: "Customer directory.", params: "search, limit, offset" },
];

const EVENTS = [
  { name: "order.completed", desc: "Fired when an order is marked as paid." },
  { name: "cash_register.closed", desc: "Fired when a counter report is saved." },
  { name: "expense.created", desc: "Fired when an expense entry is added." },
  { name: "customer.created", desc: "Fired when a new customer record is created." },
];

export default function AddonApiDocs() {
  const { toast } = useToast();
  const [copied, setCopied] = useState<string | null>(null);

  const copy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopied(key);
    toast({ title: "Copied to clipboard" });
    setTimeout(() => setCopied(null), 1500);
  };

  const curlExample = `curl -H "Authorization: Bearer mfy_live_xxx_yyy" \\
  "${BASE_URL}/sales?from_date=2026-04-01&to_date=2026-04-30"`;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Code2 className="h-5 w-5 text-primary" />
          <CardTitle>Add-on Integration API</CardTitle>
        </div>
        <CardDescription>
          Reference for add-on softwares connecting to MEDIco Local. The add-on generates a unique
          API key per store; the store admin pastes it into MEDIco Local. MEDIco Local stores only the
          SHA-256 hash and verifies it on every request.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Auth */}
        <section className="space-y-2">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <KeyRound className="h-4 w-4" /> Authentication
          </div>
          <p className="text-sm text-muted-foreground">
            Pass the API key as a Bearer token. Keys are hashed (SHA-256) at rest and
            verified server-side. Revoked keys return <code className="text-xs">401</code>.
          </p>
          <div className="rounded-md bg-muted p-3 text-xs font-mono flex items-start justify-between gap-2">
            <pre className="whitespace-pre-wrap break-all">Authorization: Bearer mfy_live_&lt;store&gt;_&lt;random&gt;</pre>
          </div>
        </section>

        {/* Base URL */}
        <section className="space-y-2">
          <div className="text-sm font-semibold">Base URL</div>
          <div className="rounded-md bg-muted p-3 text-xs font-mono flex items-center justify-between gap-2">
            <span className="break-all">{BASE_URL}</span>
            <Button variant="ghost" size="sm" onClick={() => copy(BASE_URL, "base")}>
              {copied === "base" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            </Button>
          </div>
        </section>

        {/* Endpoints */}
        <section className="space-y-2">
          <div className="text-sm font-semibold">Endpoints (all GET)</div>
          <div className="rounded-md border divide-y">
            {ENDPOINTS.map((e) => (
              <div key={e.path} className="p-3 text-sm flex flex-col sm:flex-row sm:items-start gap-2">
                <div className="flex items-center gap-2 sm:w-56 shrink-0">
                  <Badge variant="outline" className="font-mono text-xs">{e.path}</Badge>
                  {e.perm !== "—" && <Badge variant="secondary" className="text-[10px]">{e.perm}</Badge>}
                </div>
                <div className="flex-1">
                  <div className="text-foreground">{e.description}</div>
                  {e.params && (
                    <div className="text-xs text-muted-foreground mt-1">
                      Query: <span className="font-mono">{e.params}</span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Example */}
        <section className="space-y-2">
          <div className="text-sm font-semibold">Example request</div>
          <div className="rounded-md bg-muted p-3 text-xs font-mono">
            <div className="flex items-start justify-between gap-2">
              <pre className="whitespace-pre-wrap break-all flex-1">{curlExample}</pre>
              <Button variant="ghost" size="sm" onClick={() => copy(curlExample, "curl")}>
                {copied === "curl" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              </Button>
            </div>
          </div>
        </section>

        {/* Webhooks */}
        <section className="space-y-2">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Webhook className="h-4 w-4" /> Webhooks
          </div>
          <p className="text-sm text-muted-foreground">
            When a software has <code className="text-xs">webhook_endpoint</code> configured and
            <code className="text-xs"> webhook_enabled</code>, MEDIco Local POSTs JSON to that endpoint
            on relevant events. Signed with HMAC-SHA256 (key = stored API-key hash) in
            <code className="text-xs"> X-SALEzy-Signature</code>. Up to 3 retries with 5s delay.
          </p>
          <div className="rounded-md border divide-y">
            {EVENTS.map((ev) => (
              <div key={ev.name} className="p-3 text-sm flex items-start gap-2">
                <Badge variant="outline" className="font-mono text-xs">{ev.name}</Badge>
                <div className="text-muted-foreground">{ev.desc}</div>
              </div>
            ))}
          </div>
          <div className="rounded-md bg-muted p-3 text-xs font-mono mt-2">
            <pre className="whitespace-pre-wrap">{`POST <your endpoint>
Content-Type: application/json
X-SALEzy-Event: order.completed
X-SALEzy-Signature: <hex-hmac-sha256>

{
  "event": "order.completed",
  "store_id": "...",
  "timestamp": "2026-04-29T12:00:00.000Z",
  "data": { ... }
}`}</pre>
          </div>
        </section>

        {/* Security */}
        <section className="space-y-2">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <ShieldCheck className="h-4 w-4" /> Security notes
          </div>
          <ul className="text-sm text-muted-foreground list-disc pl-5 space-y-1">
            <li>API keys are generated on the add-on side, pasted into MEDIco Local once, and only the SHA-256 hash is stored.</li>
            <li>Per-endpoint access is enforced by the software's <code className="text-xs">data_permissions</code> list.</li>
            <li>Toggling a store's software off immediately revokes the key.</li>
            <li>Verify webhook signatures with HMAC-SHA256 using the same hashed key MEDIco Local stored.</li>
          </ul>
        </section>
      </CardContent>
    </Card>
  );
}
