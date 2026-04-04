import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Plus, Copy, Check, Trash2, RefreshCw, Plug, Activity,
  Store, Ticket, CreditCard, ExternalLink, Eye, EyeOff, Unplug,
  BarChart3, Receipt, Settings, Tag, Users, FolderOpen, Edit
} from "lucide-react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";

interface ConnectedProduct {
  id: string;
  product_name: string;
  product_slug: string;
  description: string | null;
  api_key: string;
  is_active: boolean;
  last_sync_at: string | null;
  total_stores_synced: number;
  total_tickets_synced: number;
  total_subscriptions_synced: number;
  total_analytics_synced: number;
  total_transactions_synced: number;
  total_plans_synced: number;
  total_promo_codes_synced: number;
  total_leads_synced: number;
  total_store_directory_synced: number;
  webhook_url: string | null;
  dashboard_url: string | null;
  headadmin_supabase_url: string | null;
  created_at: string;
}

interface SyncLog {
  id: string;
  sync_type: string;
  direction: string;
  records_count: number;
  status: string;
  error_message: string | null;
  created_at: string;
}

const generateApiKey = () => {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  const segments = [8, 4, 4, 4, 12];
  return "bsn_" + segments.map(len =>
    Array.from({ length: len }, () => chars[Math.floor(Math.random() * chars.length)]).join("")
  ).join("-");
};

const syncStats = [
  { key: "total_stores_synced" as const, label: "Stores", icon: Store, color: "text-blue-500" },
  { key: "total_store_directory_synced" as const, label: "Directory", icon: FolderOpen, color: "text-indigo-500" },
  { key: "total_analytics_synced" as const, label: "Analytics", icon: BarChart3, color: "text-emerald-500" },
  { key: "total_subscriptions_synced" as const, label: "Subs", icon: CreditCard, color: "text-purple-500" },
  { key: "total_transactions_synced" as const, label: "Transactions", icon: Receipt, color: "text-cyan-500" },
  { key: "total_plans_synced" as const, label: "Plans", icon: Settings, color: "text-amber-500" },
  { key: "total_promo_codes_synced" as const, label: "Promos", icon: Tag, color: "text-pink-500" },
  { key: "total_tickets_synced" as const, label: "Tickets", icon: Ticket, color: "text-orange-500" },
  { key: "total_leads_synced" as const, label: "Leads", icon: Users, color: "text-teal-500" },
];

const ConnectedProductsPanel = () => {
  const { toast } = useToast();
  const [products, setProducts] = useState<ConnectedProduct[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [deleteProduct, setDeleteProduct] = useState<ConnectedProduct | null>(null);
  const [viewLogsProduct, setViewLogsProduct] = useState<ConnectedProduct | null>(null);
  const [syncLogs, setSyncLogs] = useState<SyncLog[]>([]);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [visibleKeys, setVisibleKeys] = useState<Set<string>>(new Set());
  const [newProduct, setNewProduct] = useState({ name: "", description: "", webhookUrl: "", dashboardUrl: "", headadminSupabaseUrl: "", brandColor: "#E53935" });
  const [editProduct, setEditProduct] = useState<ConnectedProduct | null>(null);
  const [editDashboardUrl, setEditDashboardUrl] = useState("");
  const [editHeadadminUrl, setEditHeadadminUrl] = useState("");
  const [editBrandColor, setEditBrandColor] = useState("#E53935");

  useEffect(() => {
    fetchProducts();
  }, []);

  const fetchProducts = async () => {
    setIsLoading(true);
    const { data, error } = await supabase
      .from("connected_products" as any)
      .select("*")
      .order("created_at", { ascending: false });

    if (!error && data) {
      setProducts(data as unknown as ConnectedProduct[]);
    }
    setIsLoading(false);
  };

  const handleAddProduct = async () => {
    if (!newProduct.name.trim()) {
      toast({ title: "Product name is required", variant: "destructive" });
      return;
    }

    const slug = newProduct.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
    const apiKey = generateApiKey();

    const { error } = await supabase
      .from("connected_products" as any)
      .insert({
        product_name: newProduct.name.trim(),
        product_slug: slug,
        description: newProduct.description.trim() || null,
        api_key: apiKey,
        webhook_url: newProduct.webhookUrl.trim() || null,
        dashboard_url: newProduct.dashboardUrl.trim() || null,
        headadmin_supabase_url: newProduct.headadminSupabaseUrl.trim() || null,
        brand_color: newProduct.brandColor.trim() || "#E53935",
      } as any);

    if (error) {
      toast({ title: "Failed to add product", description: error.message, variant: "destructive" });
      return;
    }

    toast({ title: "Software connected!", description: `API key generated for ${newProduct.name}` });
    setNewProduct({ name: "", description: "", webhookUrl: "", dashboardUrl: "", headadminSupabaseUrl: "", brandColor: "#E53935" });
    setIsAddOpen(false);
    fetchProducts();
  };

  const handleToggleActive = async (product: ConnectedProduct) => {
    const { error } = await supabase
      .from("connected_products" as any)
      .update({ is_active: !product.is_active } as any)
      .eq("id", product.id);

    if (!error) {
      toast({ title: product.is_active ? "Product deactivated" : "Product activated" });
      fetchProducts();
    }
  };

  const handleDelete = async () => {
    if (!deleteProduct) return;
    const { error } = await supabase
      .from("connected_products" as any)
      .delete()
      .eq("id", deleteProduct.id);

    if (!error) {
      toast({ title: "Product disconnected", description: `${deleteProduct.product_name} has been removed` });
      setDeleteProduct(null);
      fetchProducts();
    }
  };

  const handleRegenerateKey = async (product: ConnectedProduct) => {
    const newKey = generateApiKey();
    const { error } = await supabase
      .from("connected_products" as any)
      .update({ api_key: newKey } as any)
      .eq("id", product.id);

    if (!error) {
      toast({ title: "API key regenerated", description: "Share the new key with the connected software" });
      fetchProducts();
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(id);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const toggleKeyVisibility = (id: string) => {
    setVisibleKeys(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const fetchSyncLogs = async (productId: string) => {
    const { data } = await supabase
      .from("product_sync_logs" as any)
      .select("*")
      .eq("product_id", productId)
      .order("created_at", { ascending: false })
      .limit(50);

    if (data) setSyncLogs(data as unknown as SyncLog[]);
  };

  const baseUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/product-sync`;

  const apiEndpoints = [
    { num: 1, title: "Heartbeat (test connection)", method: "POST", path: "heartbeat", body: null },
    { num: 2, title: "Sync Stores", method: "POST", path: "sync-stores", body: `{"stores": [{"name": "...", "id": "..."}]}` },
    { num: 3, title: "Sync Store Directory", method: "POST", path: "sync-store-directory", body: `{"directory": [{"name": "...", "address": "...", "owner": "...", "status": "active"}]}` },
    { num: 4, title: "Sync Analytics", method: "POST", path: "sync-analytics", body: `{"analytics": [{"store_id": "...", "total_revenue": 0, "total_orders": 0, "date": "..."}]}` },
    { num: 5, title: "Sync Subscriptions", method: "POST", path: "sync-subscriptions", body: `{"subscriptions": [{"plan": "...", "status": "...", "store_id": "..."}]}` },
    { num: 6, title: "Sync Transactions", method: "POST", path: "sync-transactions", body: `{"transactions": [{"amount": 0, "type": "...", "date": "...", "store_id": "..."}]}` },
    { num: 7, title: "Sync Plan Settings", method: "POST", path: "sync-plans", body: `{"plans": [{"name": "...", "price": 0, "duration_months": 3}]}` },
    { num: 8, title: "Sync Promo Codes", method: "POST", path: "sync-promo-codes", body: `{"promo_codes": [{"code": "...", "discount_type": "percentage", "discount_value": 10}]}` },
    { num: 9, title: "Sync Tickets", method: "POST", path: "sync-tickets", body: `{"tickets": [{"subject": "...", "status": "...", "store_id": "..."}]}` },
    { num: 10, title: "Sync Leads / Queries", method: "POST", path: "sync-leads", body: `{"leads": [{"name": "...", "phone": "...", "business_name": "...", "status": "new"}]}` },
    { num: 11, title: "Get Config", method: "GET", path: "config", body: null },
  ];

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">Connected Software</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Integrate external software products via API keys — all sections synced
          </p>
        </div>
        <Button variant="hero" className="gap-2" onClick={() => setIsAddOpen(true)}>
          <Plus className="w-4 h-4" />
          Connect Software
        </Button>
      </div>

      {/* Stats Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mb-6">
        <Card>
          <CardContent className="p-3 text-center">
            <Plug className="w-4 h-4 mx-auto mb-1 text-primary" />
            <div className="text-xl font-bold text-foreground">{products.length}</div>
            <div className="text-[10px] text-muted-foreground">Products</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3 text-center">
            <Activity className="w-4 h-4 mx-auto mb-1 text-green-500" />
            <div className="text-xl font-bold text-foreground">{products.filter(p => p.is_active).length}</div>
            <div className="text-[10px] text-muted-foreground">Active</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3 text-center">
            <Store className="w-4 h-4 mx-auto mb-1 text-blue-500" />
            <div className="text-xl font-bold text-foreground">{products.reduce((s, p) => s + (p.total_stores_synced || 0), 0)}</div>
            <div className="text-[10px] text-muted-foreground">Stores</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3 text-center">
            <Ticket className="w-4 h-4 mx-auto mb-1 text-orange-500" />
            <div className="text-xl font-bold text-foreground">{products.reduce((s, p) => s + (p.total_tickets_synced || 0), 0)}</div>
            <div className="text-[10px] text-muted-foreground">Tickets</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3 text-center">
            <Users className="w-4 h-4 mx-auto mb-1 text-teal-500" />
            <div className="text-xl font-bold text-foreground">{products.reduce((s, p) => s + (p.total_leads_synced || 0), 0)}</div>
            <div className="text-[10px] text-muted-foreground">Leads</div>
          </CardContent>
        </Card>
      </div>

      {/* Products Grid */}
      {isLoading ? (
        <div className="text-center py-12 text-muted-foreground">Loading...</div>
      ) : products.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Plug className="w-12 h-12 mx-auto mb-4 text-muted-foreground/50" />
            <h3 className="text-lg font-semibold text-foreground mb-2">No software connected yet</h3>
            <p className="text-muted-foreground text-sm mb-4">
              Click "Connect Software" to generate an API key for your external product
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {products.map((product) => (
            <Card key={product.id} className={cn(!product.is_active && "opacity-60")}>
              <CardContent className="p-4 sm:p-6">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="font-semibold text-foreground text-lg">{product.product_name}</h3>
                      <Badge variant={product.is_active ? "default" : "secondary"}>
                        {product.is_active ? "Active" : "Inactive"}
                      </Badge>
                    </div>
                    {product.description && (
                      <p className="text-sm text-muted-foreground mb-2">{product.description}</p>
                    )}
                    <div className="text-xs text-muted-foreground">
                      Slug: <span className="font-mono">{product.product_slug}</span>
                      {product.last_sync_at && (
                        <span className="ml-3">
                          Last sync: {format(new Date(product.last_sync_at), "dd MMM yyyy, HH:mm")}
                        </span>
                      )}
                    </div>

                    {/* API Key display */}
                    <div className="mt-3 flex items-center gap-2">
                      <Label className="text-xs shrink-0">API Key:</Label>
                      <code className="text-xs bg-muted px-2 py-1 rounded font-mono flex-1 truncate">
                        {visibleKeys.has(product.id) ? product.api_key : "bsn_••••••••-••••-••••-••••-••••••••••••"}
                      </code>
                      <Button
                        variant="ghost" size="icon" className="h-7 w-7"
                        onClick={() => toggleKeyVisibility(product.id)}
                      >
                        {visibleKeys.has(product.id) ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </Button>
                      <Button
                        variant="ghost" size="icon" className="h-7 w-7"
                        onClick={() => copyToClipboard(product.api_key, product.id)}
                      >
                        {copiedKey === product.id ? <Check className="w-3.5 h-3.5 text-green-500" /> : <Copy className="w-3.5 h-3.5" />}
                      </Button>
                    </div>

                    {/* Full Stats Grid */}
                    <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-2 mt-3">
                      {syncStats.map(({ key, label, icon: Icon, color }) => (
                        <div key={key} className="flex flex-col items-center bg-muted/50 rounded-md p-1.5">
                          <Icon className={cn("w-3 h-3 mb-0.5", color)} />
                          <span className="text-xs font-semibold text-foreground">{product[key] || 0}</span>
                          <span className="text-[9px] text-muted-foreground">{label}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                   {/* Actions */}
                  <div className="flex flex-wrap gap-2 shrink-0">
                    <Button
                      variant="outline" size="sm"
                      onClick={() => {
                        setEditProduct(product);
                        setEditDashboardUrl(product.dashboard_url || "");
                        setEditHeadadminUrl((product as any).headadmin_supabase_url || "");
                        setEditBrandColor((product as any).brand_color || "#E53935");
                      }}
                    >
                      <Edit className="w-3.5 h-3.5 mr-1" /> Edit
                    </Button>
                    <Button
                      variant="outline" size="sm"
                      onClick={() => {
                        setViewLogsProduct(product);
                        fetchSyncLogs(product.id);
                      }}
                    >
                      <Activity className="w-3.5 h-3.5 mr-1" /> Logs
                    </Button>
                    <Button
                      variant="outline" size="sm"
                      onClick={() => handleRegenerateKey(product)}
                    >
                      <RefreshCw className="w-3.5 h-3.5 mr-1" /> Regenerate
                    </Button>
                    <Button
                      variant={product.is_active ? "secondary" : "default"} size="sm"
                      onClick={() => handleToggleActive(product)}
                    >
                      {product.is_active ? <Unplug className="w-3.5 h-3.5 mr-1" /> : <Plug className="w-3.5 h-3.5 mr-1" />}
                      {product.is_active ? "Deactivate" : "Activate"}
                    </Button>
                    <Button
                      variant="destructive" size="sm"
                      onClick={() => setDeleteProduct(product)}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* API Documentation Section */}
      <Card className="mt-6">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <ExternalLink className="w-4 h-4" /> Full Integration Guide — All Sections
          </CardTitle>
        </CardHeader>
        <CardContent className="text-sm space-y-3">
          <p className="text-muted-foreground">
            Use these endpoints in your child software (e.g., ATTENDANCEfy, SALONfy) to sync <strong>all sections</strong> with the SuperAdmin:
          </p>
          <div className="space-y-2">
            {apiEndpoints.map((ep) => (
              <div key={ep.num} className="bg-muted rounded-lg p-3">
                <div className="font-semibold text-foreground mb-1">{ep.num}. {ep.title}</div>
                <code className="text-xs block text-muted-foreground break-all">
                  {ep.method} {baseUrl}/{ep.path}<br />
                  Header: x-api-key: YOUR_API_KEY
                  {ep.body && (<><br />Body: {ep.body}</>)}
                </code>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Add Product Dialog */}
      <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
        <DialogContent className="bg-card border-border max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Connect New Software</DialogTitle>
            <DialogDescription>
              Add a new external software product. An API key will be generated automatically.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-2">
            <div className="space-y-2">
              <Label>Software Name *</Label>
              <Input
                placeholder="e.g., ATTENDANCEfy, SALONfy, HOTELfy"
                value={newProduct.name}
                onChange={(e) => setNewProduct({ ...newProduct, name: e.target.value })}
                className="bg-background"
              />
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Input
                placeholder="e.g., Attendance management system"
                value={newProduct.description}
                onChange={(e) => setNewProduct({ ...newProduct, description: e.target.value })}
                className="bg-background"
              />
            </div>
            <div className="space-y-2">
              <Label>Webhook URL (optional)</Label>
              <Input
                placeholder="https://your-app.com/api/webhook"
                value={newProduct.webhookUrl}
                onChange={(e) => setNewProduct({ ...newProduct, webhookUrl: e.target.value })}
                className="bg-background"
              />
            </div>
            <div className="space-y-2">
              <Label>Dashboard URL (optional)</Label>
              <Input
                placeholder="https://menufy-superadmin.lovable.app"
                value={newProduct.dashboardUrl}
                onChange={(e) => setNewProduct({ ...newProduct, dashboardUrl: e.target.value })}
                className="bg-background"
              />
              <p className="text-xs text-muted-foreground">The URL of this software's own dashboard. Clicking the sidebar tab will open this URL in a new tab.</p>
            </div>
            <div className="space-y-2">
              <Label>HeadAdmin Supabase URL</Label>
              <Input
                placeholder="https://xyzxyz.supabase.co"
                value={newProduct.headadminSupabaseUrl}
                onChange={(e) => setNewProduct({ ...newProduct, headadminSupabaseUrl: e.target.value })}
                className="bg-background"
              />
              <p className="text-xs text-muted-foreground">The HeadAdmin's backend URL. Used to push stores/tickets/leads created from hierarchy levels directly to this software's database.</p>
            </div>
            <div className="space-y-2">
              <Label>Software Color *</Label>
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  value={newProduct.brandColor}
                  onChange={(e) => setNewProduct({ ...newProduct, brandColor: e.target.value })}
                  className="w-10 h-10 rounded border border-border cursor-pointer"
                />
                <Input
                  placeholder="#E53935 or type color name"
                  value={newProduct.brandColor}
                  onChange={(e) => setNewProduct({ ...newProduct, brandColor: e.target.value })}
                  className="bg-background flex-1"
                />
                <div className="w-8 h-8 rounded-md border border-border shrink-0" style={{ backgroundColor: newProduct.brandColor }} />
              </div>
              <p className="text-xs text-muted-foreground">This color will be used for charts, badges, and visual identification across all dashboards.</p>
            </div>
            <Button variant="hero" className="w-full" onClick={handleAddProduct}>
              <Plug className="w-4 h-4 mr-2" /> Generate API Key & Connect
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Sync Logs Dialog */}
      <Dialog open={!!viewLogsProduct} onOpenChange={() => setViewLogsProduct(null)}>
        <DialogContent className="bg-card border-border max-w-lg max-h-[80vh]">
          <DialogHeader>
            <DialogTitle>Sync Logs — {viewLogsProduct?.product_name}</DialogTitle>
          </DialogHeader>
          <ScrollArea className="max-h-[60vh]">
            {syncLogs.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">No sync logs yet</p>
            ) : (
              <div className="space-y-2">
                {syncLogs.map((log) => (
                  <div key={log.id} className="flex items-center justify-between p-2 rounded-lg bg-muted text-sm">
                    <div>
                      <span className="font-medium text-foreground capitalize">{log.sync_type}</span>
                      <span className="text-muted-foreground ml-2">({log.direction})</span>
                      <span className="text-muted-foreground ml-2">• {log.records_count} records</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={log.status === "success" ? "default" : "destructive"} className="text-xs">
                        {log.status}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        {format(new Date(log.created_at), "dd MMM HH:mm")}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </ScrollArea>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteProduct} onOpenChange={() => setDeleteProduct(null)}>
        <AlertDialogContent className="bg-card border-border">
          <AlertDialogHeader>
            <AlertDialogTitle>Disconnect {deleteProduct?.product_name}?</AlertDialogTitle>
            <AlertDialogDescription>
              This will revoke the API key and disconnect the software. All sync logs will be deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Disconnect
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={!!editProduct} onOpenChange={() => setEditProduct(null)}>
        <DialogContent className="bg-card border-border max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit {editProduct?.product_name}</DialogTitle>
            <DialogDescription>
              Update the Dashboard URL and HeadAdmin Backend URL for this software.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-2">
            <div className="space-y-2">
              <Label>HeadAdmin Dashboard URL</Label>
              <Input
                placeholder="https://your-software-headadmin.lovable.app"
                value={editDashboardUrl}
                onChange={(e) => setEditDashboardUrl(e.target.value)}
                className="bg-background"
              />
              <p className="text-xs text-muted-foreground">This is where the card in Connected Softwares will redirect when clicked.</p>
            </div>
            <div className="space-y-2">
              <Label>HeadAdmin Supabase URL</Label>
              <Input
                placeholder="https://xyzxyz.supabase.co"
                value={editHeadadminUrl}
                onChange={(e) => setEditHeadadminUrl(e.target.value)}
                className="bg-background"
              />
              <p className="text-xs text-muted-foreground">Backend URL for pushing hierarchy-created data (stores/tickets/leads) to this software's database.</p>
            </div>
            <div className="space-y-2">
              <Label>Software Color</Label>
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  value={editBrandColor}
                  onChange={(e) => setEditBrandColor(e.target.value)}
                  className="w-10 h-10 rounded border border-border cursor-pointer"
                />
                <Input
                  placeholder="#E53935"
                  value={editBrandColor}
                  onChange={(e) => setEditBrandColor(e.target.value)}
                  className="bg-background flex-1"
                />
                <div className="w-8 h-8 rounded-md border border-border shrink-0" style={{ backgroundColor: editBrandColor }} />
              </div>
            </div>
            <Button
              variant="hero"
              className="w-full"
              onClick={async () => {
                if (!editProduct) return;
                const { error } = await supabase
                  .from("connected_products" as any)
                  .update({
                    dashboard_url: editDashboardUrl.trim() || null,
                    headadmin_supabase_url: editHeadadminUrl.trim() || null,
                    brand_color: editBrandColor.trim() || "#E53935",
                  } as any)
                  .eq("id", editProduct.id);
                if (!error) {
                  toast({ title: "Settings updated" });
                  setEditProduct(null);
                  fetchProducts();
                } else {
                  toast({ title: "Failed to update", description: error.message, variant: "destructive" });
                }
              }}
            >
              Save Changes
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default ConnectedProductsPanel;
