import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { RefreshCw, Activity, Webhook, KeyRound } from "lucide-react";
import { format } from "date-fns";

interface Connection {
  id: string;
  store_id: string;
  software_id: string;
  status: string;
  api_key_prefix: string;
  data_permissions: string[];
  connected_at: string;
  last_used_at: string | null;
  revoked_at: string | null;
  store_name?: string;
  software_name?: string;
}

interface WebhookLog {
  id: string;
  store_id: string;
  software_id: string;
  event: string;
  endpoint: string;
  response_status: number | null;
  attempt: number;
  error: string | null;
  delivered_at: string | null;
  created_at: string;
}

const ConnectionMonitoring = () => {
  const [connections, setConnections] = useState<Connection[]>([]);
  const [logs, setLogs] = useState<WebhookLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [storeMap, setStoreMap] = useState<Record<string, string>>({});
  const [softwareMap, setSoftwareMap] = useState<Record<string, string>>({});

  const load = async () => {
    setLoading(true);
    const [{ data: conns }, { data: stores }, { data: sws }, { data: webhookLogs }] = await Promise.all([
      supabase.from("SALEzy_store_addon_connections").select("*").order("connected_at", { ascending: false }),
      supabase.from("SALEzy_stores").select("id, name"),
      supabase.from("SALEzy_platform_softwares").select("id, name"),
      supabase.from("SALEzy_webhook_logs" as any).select("*").order("created_at", { ascending: false }).limit(100),
    ]);
    const sMap: Record<string, string> = {};
    (stores || []).forEach((s: any) => { sMap[s.id] = s.name; });
    const swMap: Record<string, string> = {};
    (sws || []).forEach((s: any) => { swMap[s.id] = s.name; });
    setStoreMap(sMap);
    setSoftwareMap(swMap);
    setConnections((conns as any[]) || []);
    setLogs((webhookLogs as any[]) || []);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const statusColor = (status: string) => {
    if (status === "active" || status === "delivered") return "default";
    if (status === "revoked" || status === "failed") return "destructive";
    return "secondary";
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold">Connection Monitoring</h2>
          <p className="text-sm text-muted-foreground">
            Active store ↔ add-on connections and webhook delivery logs.
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={load} disabled={loading} className="gap-2">
          <RefreshCw className={loading ? "w-4 h-4 animate-spin" : "w-4 h-4"} /> Refresh
        </Button>
      </div>

      <Tabs defaultValue="connections" className="w-full">
        <TabsList>
          <TabsTrigger value="connections" className="gap-2">
            <KeyRound className="w-4 h-4" /> Connections ({connections.length})
          </TabsTrigger>
          <TabsTrigger value="logs" className="gap-2">
            <Webhook className="w-4 h-4" /> Webhook Logs ({logs.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="connections" className="space-y-3">
          {connections.length === 0 ? (
            <Card><CardContent className="py-8 text-center text-sm text-muted-foreground">No connections yet.</CardContent></Card>
          ) : connections.map((c) => (
            <Card key={c.id}>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm flex items-center gap-2">
                    {softwareMap[c.software_id] || "Unknown software"}
                    <span className="text-muted-foreground font-normal">→</span>
                    {storeMap[c.store_id] || "Unknown store"}
                  </CardTitle>
                  <Badge variant={statusColor(c.status) as any}>{c.status}</Badge>
                </div>
                <CardDescription className="text-xs font-mono">{c.api_key_prefix}…</CardDescription>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground space-y-1">
                <div>Connected: {format(new Date(c.connected_at), "PPp")}</div>
                {c.last_used_at && <div>Last used: {format(new Date(c.last_used_at), "PPp")}</div>}
                {c.revoked_at && <div>Revoked: {format(new Date(c.revoked_at), "PPp")}</div>}
                <div className="flex flex-wrap gap-1 pt-1">
                  {(c.data_permissions || []).map((p) => (
                    <Badge key={p} variant="outline" className="text-[10px]">{p}</Badge>
                  ))}
                </div>
              </CardContent>
            </Card>
          ))}
        </TabsContent>

        <TabsContent value="logs" className="space-y-2">
          {logs.length === 0 ? (
            <Card><CardContent className="py-8 text-center text-sm text-muted-foreground">No webhook deliveries yet.</CardContent></Card>
          ) : logs.map((l) => {
            const status = l.delivered_at ? "delivered" : (l.attempt >= 3 ? "failed" : "pending");
            return (
              <Card key={l.id}>
                <CardContent className="py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium flex items-center gap-2">
                      <Activity className="w-3.5 h-3.5" /> {l.event}
                      <span className="text-xs text-muted-foreground font-normal">
                        → {softwareMap[l.software_id] || "?"} / {storeMap[l.store_id] || "?"}
                      </span>
                    </div>
                    <div className="text-[11px] text-muted-foreground mt-0.5">
                      {format(new Date(l.created_at), "PPp")} • attempt {l.attempt}
                      {l.response_status ? ` • HTTP ${l.response_status}` : ""}
                    </div>
                    {l.error && (
                      <div className="text-[11px] text-destructive mt-1 truncate">{l.error}</div>
                    )}
                  </div>
                  <Badge variant={statusColor(status) as any}>{status}</Badge>
                </CardContent>
              </Card>
            );
          })}
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default ConnectionMonitoring;
