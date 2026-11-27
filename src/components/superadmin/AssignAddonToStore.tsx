import { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Loader2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/hooks/use-toast";
import { ADDON_CATALOG, OFFERED_ADDONS, type AddonKey } from "@/lib/subscription-plans";
import { enableStoreAddonFeatures } from "@/lib/addon-activation";

interface StoreRow {
  id: string;
  name: string;
}
interface AddonPlanRow {
  id: string;
  addon_key: string;
  duration_months: number;
  price: number;
  is_active: boolean;
}
interface AssignedRow {
  id: string;
  store_id: string;
  addon_key: string;
  end_date: string | null;
  start_date: string;
  payment_status: string;
  amount: number;
}

const AssignAddonToStore = () => {
  const { toast } = useToast();
  const [stores, setStores] = useState<StoreRow[]>([]);
  const [plans, setPlans] = useState<AddonPlanRow[]>([]);
  const [assigned, setAssigned] = useState<AssignedRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [storeId, setStoreId] = useState<string>("");
  const [addonKey, setAddonKey] = useState<string>("");
  const [planId, setPlanId] = useState<string>("");
  const [saving, setSaving] = useState(false);

  const fetchAll = async () => {
    const [s, p, a] = await Promise.all([
      supabase.from("medico_stores").select("id, name").order("name"),
      supabase.from("medico_addon_plans" as any).select("*").eq("is_active", true),
      supabase
        .from("medico_store_addon_subscriptions" as any)
        .select("id, store_id, addon_key, end_date, start_date, payment_status, amount")
        .order("created_at", { ascending: false }),
    ]);
    if (s.data) setStores(s.data as StoreRow[]);
    if (p.data) setPlans(p.data as any);
    if (a.data) setAssigned(a.data as any);
    setLoading(false);
  };

  useEffect(() => { fetchAll(); }, []);

  const storeMap = useMemo(
    () => Object.fromEntries(stores.map((s) => [s.id, s.name])),
    [stores]
  );
  const filteredStores = useMemo(
    () =>
      stores.filter((s) => s.name.toLowerCase().includes(search.toLowerCase())),
    [stores, search]
  );
  const plansForAddon = plans.filter((p) => p.addon_key === addonKey);

  const handleAssign = async () => {
    if (!storeId || !addonKey || !planId) {
      toast({ title: "Missing fields", description: "Pick store, add-on and duration.", variant: "destructive" });
      return;
    }
    const plan = plans.find((p) => p.id === planId);
    if (!plan) return;
    setSaving(true);
    const start = new Date();
    const end = new Date();
    end.setMonth(end.getMonth() + plan.duration_months);

    const { error } = await supabase.from("medico_store_addon_subscriptions" as any).insert({
      store_id: storeId,
      addon_key: addonKey,
      addon_plan_id: planId,
      start_date: start.toISOString(),
      end_date: end.toISOString(),
      amount: plan.price,
      payment_status: "completed",
    });
    setSaving(false);
    if (error) {
      toast({ title: "Failed to assign", description: error.message, variant: "destructive" });
      return;
    }
    await enableStoreAddonFeatures(storeId, [addonKey as AddonKey]);
    toast({ title: "Add-on assigned", description: `${ADDON_CATALOG.find(a => a.key === addonKey)?.name} → ${storeMap[storeId]}` });
    setStoreId(""); setAddonKey(""); setPlanId("");
    fetchAll();
  };

  const handleRevoke = async (id: string) => {
    const { error } = await supabase
      .from("medico_store_addon_subscriptions" as any)
      .update({ end_date: new Date().toISOString(), payment_status: "revoked" })
      .eq("id", id);
    if (error) {
      toast({ title: "Failed to revoke", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: "Add-on revoked" });
    fetchAll();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-10">
        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const isActive = (row: AssignedRow) =>
    row.payment_status === "completed" &&
    (!row.end_date || new Date(row.end_date) > new Date());

  return (
    <div className="space-y-6">
      <div className="border-b border-border pb-2">
        <h3 className="text-sm font-semibold text-foreground uppercase tracking-wide">
          Assign Add-ons to Stores
        </h3>
        <p className="text-xs text-muted-foreground mt-1">
          Manually grant any add-on subscription to any store.
        </p>
      </div>

      {/* Assign form */}
      <Card className="border border-border">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold">New Assignment</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Store</Label>
              <div className="space-y-2">
                <Input
                  placeholder="Search store..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="h-9 text-sm"
                />
                <Select value={storeId} onValueChange={setStoreId}>
                  <SelectTrigger className="h-9 text-sm">
                    <SelectValue placeholder="Select store" />
                  </SelectTrigger>
                  <SelectContent className="max-h-72">
                    {filteredStores.map((s) => (
                      <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                    ))}
                    {filteredStores.length === 0 && (
                      <div className="py-2 px-3 text-xs text-muted-foreground">No matches</div>
                    )}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Add-on</Label>
              <Select
                value={addonKey}
                onValueChange={(v) => { setAddonKey(v); setPlanId(""); }}
              >
                <SelectTrigger className="h-9 text-sm">
                  <SelectValue placeholder="Select add-on" />
                </SelectTrigger>
                <SelectContent>
                  {OFFERED_ADDONS.map((a) => (
                    <SelectItem key={a.key} value={a.key}>{a.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Duration</Label>
              <Select value={planId} onValueChange={setPlanId} disabled={!addonKey}>
                <SelectTrigger className="h-9 text-sm">
                  <SelectValue placeholder={addonKey ? "Select duration" : "Pick add-on first"} />
                </SelectTrigger>
                <SelectContent>
                  {plansForAddon
                    .sort((a, b) => a.duration_months - b.duration_months)
                    .map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.duration_months} Month{p.duration_months > 1 ? "s" : ""} — ₹{p.price}
                      </SelectItem>
                    ))}
                  {plansForAddon.length === 0 && addonKey && (
                    <div className="py-2 px-3 text-xs text-muted-foreground">No plans</div>
                  )}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex justify-end">
            <Button onClick={handleAssign} disabled={saving} size="sm" variant="outline">
              {saving && <Loader2 className="w-4 h-4 animate-spin mr-1" />}
              Assign Add-on
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Assigned list */}
      <Card className="border border-border">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold">
            Assigned Add-ons{" "}
            <span className="text-xs font-normal text-muted-foreground">
              ({assigned.length})
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="text-xs">Store</TableHead>
                <TableHead className="text-xs">Add-on</TableHead>
                <TableHead className="text-xs">Start</TableHead>
                <TableHead className="text-xs">End</TableHead>
                <TableHead className="text-xs">Status</TableHead>
                <TableHead className="text-xs text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {assigned.map((row) => {
                const active = isActive(row);
                const addonName = ADDON_CATALOG.find((a) => a.key === row.addon_key)?.name || row.addon_key;
                return (
                  <TableRow key={row.id}>
                    <TableCell className="text-sm">{storeMap[row.store_id] || row.store_id}</TableCell>
                    <TableCell className="text-sm">{addonName}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {new Date(row.start_date).toLocaleDateString()}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {row.end_date ? new Date(row.end_date).toLocaleDateString() : "—"}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-[10px]">
                        {active ? "Active" : row.payment_status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      {active && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 text-xs"
                          onClick={() => handleRevoke(row.id)}
                        >
                          Revoke
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
              {assigned.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-sm text-muted-foreground py-6">
                    No add-ons assigned yet.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
};

export default AssignAddonToStore;
