import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/hooks/use-toast";
import { notifySyncConfigUpdated } from "@/lib/superadmin-sync";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Save, Loader2, CheckCircle2, Wifi, WifiOff, Eye, EyeOff, RefreshCcw, Plug, ArrowUpDown, Clock } from "lucide-react";

const DEFAULT_SUPERADMIN_URL =
  (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ||
  "https://jerguhevyoprhfzlydxi.supabase.co";

interface ParentIntegrationProps {
  storeId: string;
}

interface SyncStatus {
  connected: boolean;
  lastSync: string | null;
  productName: string | null;
}

const sanitizeApiKey = (value: string) =>
  value.replace(/[\r\n\t ]+/g, "").replace(/^['\"]|['\"]$/g, "").trim();

const normalizeTargetUrl = (value: string) => value.trim().replace(/\/+$/, "");

const ParentIntegration = ({ storeId }: ParentIntegrationProps) => {
  const { toast } = useToast();
  const [apiKey, setApiKey] = useState("");
  const [superadminUrl, setSuperadminUrl] = useState(DEFAULT_SUPERADMIN_URL);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>({ connected: false, lastSync: null, productName: null });
  const [savedConfig, setSavedConfig] = useState<{ apiKey: string; superadminUrl?: string } | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem(`parent_integration_${storeId}`);
    if (!saved) return;

    try {
      const config = JSON.parse(saved);
      const normalizedApiKey = sanitizeApiKey(config.apiKey || "");
      const normalizedUrl = normalizeTargetUrl(config.superadminUrl || DEFAULT_SUPERADMIN_URL);

      setApiKey(normalizedApiKey);
      setSuperadminUrl(normalizedUrl);
      setSavedConfig({ apiKey: normalizedApiKey, superadminUrl: normalizedUrl });
    } catch {
      localStorage.removeItem(`parent_integration_${storeId}`);
    }
  }, [storeId]);

  const saveConfig = () => {
    const normalizedApiKey = sanitizeApiKey(apiKey);
    const normalizedUrl = normalizeTargetUrl(superadminUrl);

    if (!normalizedApiKey) {
      toast({ title: "Missing API Key", description: "Please enter the API key first.", variant: "destructive" });
      return;
    }

    if (!normalizedUrl) {
      toast({ title: "Missing URL", description: "Please enter the SuperAdmin backend URL.", variant: "destructive" });
      return;
    }

    setSaving(true);
    try {
      const config = { apiKey: normalizedApiKey, superadminUrl: normalizedUrl };
      localStorage.setItem(`parent_integration_${storeId}`, JSON.stringify(config));
      setApiKey(normalizedApiKey);
      setSuperadminUrl(normalizedUrl);
      setSavedConfig(config);
      notifySyncConfigUpdated(storeId);
      toast({ title: "Configuration saved", description: "API key and URL saved successfully." });
    } finally {
      setSaving(false);
    }
  };

  const testConnection = async () => {
    const normalizedApiKey = sanitizeApiKey(apiKey);
    const targetUrl = normalizeTargetUrl(superadminUrl);

    if (!normalizedApiKey) {
      toast({ title: "Missing API Key", description: "Please enter the API Key from SuperAdmin.", variant: "destructive" });
      return;
    }

    if (!targetUrl) {
      toast({ title: "Missing URL", description: "Please enter the SuperAdmin backend URL.", variant: "destructive" });
      return;
    }

    setTesting(true);
    try {
      const response = await fetch(`${targetUrl}/functions/v1/product-sync/heartbeat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": normalizedApiKey,
        },
        body: JSON.stringify({ timestamp: new Date().toISOString() }),
      });

      let data: any = null;
      try {
        data = await response.json();
      } catch {
        data = null;
      }

      if (response.ok && data?.status === "connected") {
        setSyncStatus({ connected: true, lastSync: data.timestamp, productName: data.product_name });
        toast({ title: "✅ Connected!", description: `Successfully connected to ${data.product_name} on SuperAdmin.` });
      } else {
        setSyncStatus({ connected: false, lastSync: null, productName: null });
        const reason = data?.error || "Invalid or inactive API key.";
        toast({
          title: "Connection failed",
          description: `${reason} Make sure this key was created in the same SuperAdmin backend URL and product is active.`,
          variant: "destructive",
        });
      }
    } catch {
      setSyncStatus({ connected: false, lastSync: null, productName: null });
      toast({ title: "Connection error", description: "Could not reach the SuperAdmin server.", variant: "destructive" });
    } finally {
      setTesting(false);
    }
  };

  const syncAllData = async () => {
    if (!savedConfig?.apiKey) {
      toast({ title: "Not configured", description: "Please save your API key first.", variant: "destructive" });
      return;
    }

    const normalizedApiKey = sanitizeApiKey(savedConfig.apiKey || apiKey);
    const targetUrl = normalizeTargetUrl(savedConfig?.superadminUrl || superadminUrl);

    if (!normalizedApiKey || !targetUrl) {
      toast({
        title: "Configuration missing",
        description: "Please save both API key and SuperAdmin URL before syncing.",
        variant: "destructive",
      });
      return;
    }

    setSyncing(true);
    const headers = {
      "Content-Type": "application/json",
      "x-api-key": normalizedApiKey,
    };

    let successCount = 0;
    let failCount = 0;

    const syncEndpoints = [
      {
        name: "Stores",
        endpoint: "sync-stores",
        getData: async () => {
          const { data } = await supabase.from("medico_stores").select("id, name, slug, status, owner_name, email, address, contact_number, created_at");
          return { stores: data || [] };
        },
      },
      {
        name: "Store Directory",
        endpoint: "sync-store-directory",
        getData: async () => {
          const { data } = await supabase.from("medico_stores").select("*");
          return { directory: data || [] };
        },
      },
      {
        name: "Subscriptions",
        endpoint: "sync-subscriptions",
        getData: async () => {
          const { data: subscriptions } = await supabase.from("medico_store_subscriptions").select("*");
          if (!subscriptions || subscriptions.length === 0) {
            return { subscriptions: [] };
          }

          const storeIds = [...new Set(subscriptions.map((subscription) => subscription.store_id))];
          const { data: stores } = await supabase
            .from("medico_stores")
            .select("id, name, email, access_code")
            .in("id", storeIds);

          const storeMap = new Map((stores || []).map((store) => [store.id, store]));
          const enrichedSubscriptions = subscriptions.map((subscription) => {
            const store = storeMap.get(subscription.store_id);
            return {
              ...subscription,
              store_name: store?.name || null,
              store_email: store?.email || null,
              store_code: store?.access_code || null,
            };
          });

          return { subscriptions: enrichedSubscriptions };
        },
      },
      {
        name: "Tickets",
        endpoint: "sync-tickets",
        getData: async () => {
          const { data } = await supabase.from("medico_support_tickets" as any).select("*");
          return { tickets: data || [] };
        },
      },
      {
        name: "Leads",
        endpoint: "sync-leads",
        getData: async () => {
          const { data } = await supabase.from("medico_contact_queries").select("*");
          return { leads: data || [] };
        },
      },
      {
        name: "Transactions",
        endpoint: "sync-transactions",
        getData: async () => {
          const { data } = await supabase.from("medico_store_subscriptions").select("id, store_id, amount, payment_status, plan_type, created_at");
          return { transactions: data || [] };
        },
      },
    ];

    for (const sync of syncEndpoints) {
      try {
        const body = await sync.getData();
        const res = await fetch(`${targetUrl}/functions/v1/product-sync/${sync.endpoint}`, {
          method: "POST",
          headers,
          body: JSON.stringify(body),
        });
        if (res.ok) {
          successCount++;
        } else {
          failCount++;
        }
      } catch {
        failCount++;
      }
    }

    setSyncing(false);
    toast({
      title: "Sync complete",
      description: `${successCount} synced successfully, ${failCount} failed.`,
      variant: failCount > 0 ? "destructive" : "default",
    });
  };

  return (
    <div className="space-y-6">
      {/* Connection Status Banner */}
      <Card className={syncStatus.connected ? "border-green-500/50 bg-green-50/30 dark:bg-green-950/20" : "border-muted"}>
        <CardContent className="flex items-center gap-3 py-4">
          {syncStatus.connected ? (
            <>
              <CheckCircle2 className="w-5 h-5 text-green-600" />
              <div className="flex-1">
                <p className="font-medium text-green-700 dark:text-green-400">Connected to SuperAdmin</p>
                <p className="text-xs text-muted-foreground">Product: {syncStatus.productName} • Last sync: {syncStatus.lastSync ? new Date(syncStatus.lastSync).toLocaleString() : "Never"}</p>
              </div>
              <Badge variant="outline" className="border-green-300 text-green-700">Active</Badge>
            </>
          ) : (
            <>
              <WifiOff className="w-5 h-5 text-muted-foreground" />
              <div className="flex-1">
                <p className="font-medium">Not Connected</p>
                <p className="text-xs text-muted-foreground">Enter your API key below to connect to the SuperAdmin.</p>
              </div>
              <Badge variant="secondary">Disconnected</Badge>
            </>
          )}
        </CardContent>
      </Card>

      {/* API Key Configuration Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Plug className="w-5 h-5" />
            Parent Integration — API Key
          </CardTitle>
          <CardDescription>
            Paste the API key from the SuperAdmin's Integrations tab to connect this software.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="superadmin-url">SuperAdmin URL</Label>
            <Input
              id="superadmin-url"
              type="url"
              placeholder="https://xxxxx.supabase.co"
              value={superadminUrl}
              onChange={(e) => setSuperadminUrl(e.target.value)}
              className="mt-1 font-mono text-sm"
            />
            <p className="text-xs text-muted-foreground mt-1">
              The published SuperAdmin project's backend URL. Get this from the SuperAdmin owner.
            </p>
          </div>

          <div>
            <Label htmlFor="api-key">API Key</Label>
            <div className="relative mt-1">
              <Input
                id="api-key"
                type={showKey ? "text" : "password"}
                placeholder="bsn_xxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                value={apiKey}
                onChange={(e) => setApiKey(sanitizeApiKey(e.target.value))}
                className="pr-10 font-mono text-sm"
              />
              <Button
                variant="ghost"
                size="icon"
                className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7"
                onClick={() => setShowKey(!showKey)}
              >
                {showKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Get this from SuperAdmin → Integrations → Your Product → Copy API Key
            </p>
          </div>

          <div className="flex gap-2 pt-2">
            <Button onClick={saveConfig} disabled={saving || !sanitizeApiKey(apiKey) || !normalizeTargetUrl(superadminUrl)}>
              {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
              Save
            </Button>
            <Button variant="outline" onClick={testConnection} disabled={testing || !sanitizeApiKey(apiKey) || !normalizeTargetUrl(superadminUrl)}>
              {testing ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Wifi className="w-4 h-4 mr-2" />}
              Test Connection
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Sync Data Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ArrowUpDown className="w-5 h-5" />
            Data Sync
          </CardTitle>
          <CardDescription>
            Push your local data (stores, subscriptions, tickets, leads, etc.) to the SuperAdmin.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-sm">
            {["Stores", "Store Directory", "Subscriptions", "Tickets", "Leads/Queries", "Transactions"].map((item) => (
              <div key={item} className="flex items-center gap-2 p-2 rounded-md bg-muted/50">
                <CheckCircle2 className="w-3.5 h-3.5 text-primary" />
                <span>{item}</span>
              </div>
            ))}
          </div>

          <Button onClick={syncAllData} disabled={syncing || !savedConfig} className="w-full">
            {syncing ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Syncing all data...
              </>
            ) : (
              <>
                <RefreshCcw className="w-4 h-4 mr-2" />
                Sync All Data to SuperAdmin
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* How it works */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="w-5 h-5" />
            How It Works
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ol className="list-decimal list-inside space-y-2 text-sm text-muted-foreground">
            <li><strong>Get the SuperAdmin URL</strong> from the SuperAdmin project owner (the backend URL).</li>
            <li><strong>SuperAdmin generates an API key</strong> for this product in the Integrations tab.</li>
            <li><strong>Paste both the URL and API key</strong> in the fields above.</li>
            <li><strong>Test the connection</strong> to verify everything is linked.</li>
            <li><strong>Sync data</strong> to push stores, subscriptions, tickets, and more to the SuperAdmin.</li>
          </ol>
        </CardContent>
      </Card>
    </div>
  );
};

// This fresh software installation cannot read/reuse another product's integration.
const DisabledParentIntegration = (_props: ParentIntegrationProps) => null;
export default DisabledParentIntegration;
