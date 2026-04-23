import { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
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
import { Award, Gift, Plus, Minus, Search, RefreshCcw, Users, Sparkles } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useCurrency } from "@/hooks/useCurrency";
import {
  fetchStampSettings,
  upsertStampSettings,
  fetchAllCustomerStamps,
  awardStamp,
  redeemStampCard,
  type StampSettings,
  type CustomerStamp,
  type StampRewardType,
} from "@/lib/loyalty-stamps";

interface MenuItemLite {
  id: string;
  name: string;
  price: number;
}

interface LoyaltyStampsProps {
  storeId: string;
}

const DEFAULT_SETTINGS: Omit<StampSettings, "id"> = {
  store_id: "",
  is_enabled: false,
  stamps_required: 10,
  reward_type: "flat",
  reward_value: 100,
  reward_max_discount: null,
  reward_item_id: null,
  reward_label: null,
};

export const LoyaltyStamps = ({ storeId }: LoyaltyStampsProps) => {
  const { toast } = useToast();
  const cs = useCurrency(storeId);

  const [settings, setSettings] = useState<StampSettings | null>(null);
  const [draft, setDraft] = useState<Omit<StampSettings, "id">>({ ...DEFAULT_SETTINGS, store_id: storeId });
  const [savingSettings, setSavingSettings] = useState(false);

  const [customers, setCustomers] = useState<CustomerStamp[]>([]);
  const [loadingCustomers, setLoadingCustomers] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [menuItems, setMenuItems] = useState<MenuItemLite[]>([]);
  const [actingPhone, setActingPhone] = useState<string | null>(null);

  useEffect(() => {
    void loadAll();
  }, [storeId]);

  const loadAll = async () => {
    setLoadingCustomers(true);
    const [s, list, miRes] = await Promise.all([
      fetchStampSettings(storeId),
      fetchAllCustomerStamps(storeId),
      supabase.from("menu_items").select("id, name, price").eq("store_id", storeId).order("name"),
    ]);
    if (s) {
      setSettings(s);
      setDraft({
        store_id: s.store_id,
        is_enabled: s.is_enabled,
        stamps_required: s.stamps_required,
        reward_type: s.reward_type,
        reward_value: Number(s.reward_value),
        reward_max_discount: s.reward_max_discount,
        reward_item_id: s.reward_item_id,
        reward_label: s.reward_label,
      });
    } else {
      setDraft({ ...DEFAULT_SETTINGS, store_id: storeId });
    }
    setCustomers(list);
    setMenuItems((miRes.data as MenuItemLite[]) || []);
    setLoadingCustomers(false);
  };

  const saveSettings = async () => {
    if (draft.stamps_required < 1 || draft.stamps_required > 100) {
      toast({ title: "Stamps required must be between 1 and 100", variant: "destructive" });
      return;
    }
    if (draft.reward_type === "free_item" && !draft.reward_item_id) {
      toast({ title: "Pick a free menu item for the reward", variant: "destructive" });
      return;
    }
    if (draft.reward_type !== "free_item" && (draft.reward_value <= 0)) {
      toast({ title: "Reward value must be greater than 0", variant: "destructive" });
      return;
    }
    setSavingSettings(true);
    try {
      const saved = await upsertStampSettings({ ...draft, store_id: storeId });
      setSettings(saved);
      toast({ title: "Loyalty stamp settings saved" });
    } catch (e: any) {
      toast({ title: "Failed to save", description: e?.message, variant: "destructive" });
    } finally {
      setSavingSettings(false);
    }
  };

  const handleAwardManual = async (phone: string, name?: string | null) => {
    setActingPhone(phone);
    const updated = await awardStamp(storeId, phone, name);
    if (updated) {
      setCustomers((prev) => prev.map((c) => (c.customer_phone === phone ? updated : c)));
      toast({ title: "Stamp added" });
    } else {
      toast({ title: "Could not award stamp — make sure feature is enabled", variant: "destructive" });
    }
    setActingPhone(null);
  };

  const handleRedeem = async (c: CustomerStamp) => {
    if (!settings || c.stamps < settings.stamps_required) {
      toast({ title: "Card not full yet", variant: "destructive" });
      return;
    }
    setActingPhone(c.customer_phone);
    const updated = await redeemStampCard(storeId, c.customer_phone);
    if (updated) {
      setCustomers((prev) => prev.map((x) => (x.customer_phone === c.customer_phone ? updated : x)));
      toast({ title: "Reward redeemed", description: `${c.customer_name || c.customer_phone} can now claim their reward.` });
    }
    setActingPhone(null);
  };

  const handleAdjust = async (c: CustomerStamp, delta: number) => {
    if (!settings) return;
    const newStamps = Math.max(0, Math.min(settings.stamps_required, c.stamps + delta));
    if (newStamps === c.stamps) return;
    setActingPhone(c.customer_phone);
    const { data } = await (supabase as any)
      .from("customer_stamps")
      .update({ stamps: newStamps })
      .eq("id", c.id)
      .select()
      .single();
    if (data) {
      setCustomers((prev) => prev.map((x) => (x.id === c.id ? data : x)));
    }
    setActingPhone(null);
  };

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        (c.customer_name || "").toLowerCase().includes(q) ||
        c.customer_phone.includes(q)
    );
  }, [customers, searchQuery]);

  const stats = useMemo(() => {
    const totalCustomers = customers.length;
    const fullCards = settings
      ? customers.filter((c) => c.stamps >= settings.stamps_required).length
      : 0;
    const totalRedeemed = customers.reduce((sum, c) => sum + c.total_redeemed, 0);
    return { totalCustomers, fullCards, totalRedeemed };
  }, [customers, settings]);

  const rewardSummary = useMemo(() => {
    if (draft.reward_type === "flat") return `${cs}${draft.reward_value} off`;
    if (draft.reward_type === "percentage") {
      const cap = draft.reward_max_discount ? ` (max ${cs}${draft.reward_max_discount})` : "";
      return `${draft.reward_value}% off${cap}`;
    }
    const item = menuItems.find((m) => m.id === draft.reward_item_id);
    return item ? `Free: ${item.name}` : "Free item";
  }, [draft, menuItems, cs]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <Award className="w-6 h-6 text-primary" /> Loyalty Stamps
          </h2>
          <p className="text-sm text-muted-foreground">
            Reward repeat customers — every paid order earns a stamp.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={loadAll}>
          <RefreshCcw className="w-4 h-4 mr-2" /> Refresh
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard icon={Users} label="Customers in program" value={stats.totalCustomers.toString()} />
        <StatCard icon={Sparkles} label="Cards ready to redeem" value={stats.fullCards.toString()} />
        <StatCard icon={Gift} label="Rewards redeemed" value={stats.totalRedeemed.toString()} />
      </div>

      {/* Settings */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center justify-between">
            <span>Stamp Card Settings</span>
            <Badge variant={draft.is_enabled ? "default" : "secondary"}>
              {draft.is_enabled ? "Active" : "Disabled"}
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between rounded-lg border p-3">
            <div>
              <p className="font-medium">Enable loyalty stamps</p>
              <p className="text-xs text-muted-foreground">Customers earn 1 stamp per paid order at the POS.</p>
            </div>
            <Switch
              checked={draft.is_enabled}
              onCheckedChange={(v) => setDraft({ ...draft, is_enabled: v })}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Stamps required for reward</Label>
              <Input
                type="number"
                min={1}
                max={100}
                value={draft.stamps_required}
                onChange={(e) => setDraft({ ...draft, stamps_required: parseInt(e.target.value) || 1 })}
              />
              <p className="text-xs text-muted-foreground">e.g. 10 stamps = 1 reward</p>
            </div>

            <div className="space-y-1.5">
              <Label>Reward type</Label>
              <Select
                value={draft.reward_type}
                onValueChange={(v: StampRewardType) =>
                  setDraft({ ...draft, reward_type: v, reward_item_id: v === "free_item" ? draft.reward_item_id : null })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="flat">Flat discount ({cs} off)</SelectItem>
                  <SelectItem value="percentage">Percentage discount (% off)</SelectItem>
                  <SelectItem value="free_item">Free menu item</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {draft.reward_type === "flat" && (
              <div className="space-y-1.5">
                <Label>Discount amount ({cs})</Label>
                <Input
                  type="number"
                  min={0}
                  value={draft.reward_value}
                  onChange={(e) => setDraft({ ...draft, reward_value: parseFloat(e.target.value) || 0 })}
                />
              </div>
            )}

            {draft.reward_type === "percentage" && (
              <>
                <div className="space-y-1.5">
                  <Label>Discount (%)</Label>
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    value={draft.reward_value}
                    onChange={(e) => setDraft({ ...draft, reward_value: parseFloat(e.target.value) || 0 })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Max discount ({cs}) — optional</Label>
                  <Input
                    type="number"
                    min={0}
                    value={draft.reward_max_discount ?? ""}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        reward_max_discount: e.target.value === "" ? null : parseFloat(e.target.value),
                      })
                    }
                  />
                </div>
              </>
            )}

            {draft.reward_type === "free_item" && (
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Pick a menu item</Label>
                <Select
                  value={draft.reward_item_id || ""}
                  onValueChange={(v) => setDraft({ ...draft, reward_item_id: v })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select item" />
                  </SelectTrigger>
                  <SelectContent>
                    {menuItems.map((m) => (
                      <SelectItem key={m.id} value={m.id}>
                        {m.name} — {cs}{Number(m.price).toFixed(2)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="space-y-1.5 sm:col-span-2">
              <Label>Reward label (optional)</Label>
              <Input
                placeholder="e.g. Free coffee on us!"
                value={draft.reward_label || ""}
                onChange={(e) => setDraft({ ...draft, reward_label: e.target.value || null })}
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 pt-2 border-t">
            <div className="text-sm">
              <p className="text-muted-foreground">Preview</p>
              <p className="font-medium">
                Collect <span className="text-primary">{draft.stamps_required}</span> stamps to get{" "}
                <span className="text-primary">{rewardSummary}</span>
              </p>
            </div>
            <Button onClick={saveSettings} disabled={savingSettings}>
              {savingSettings ? "Saving..." : "Save Settings"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Customer list */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <CardTitle className="text-base">Customer Stamp Cards</CardTitle>
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search by name or phone..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {loadingCustomers ? (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin w-6 h-6 border-2 border-primary border-t-transparent rounded-full" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Award className="w-10 h-10 mx-auto mb-2 opacity-50" />
              <p>No customer stamp cards yet</p>
              <p className="text-xs mt-1">
                {settings?.is_enabled
                  ? "Stamps will appear here once customers place paid orders with a phone number."
                  : "Enable loyalty stamps above to start collecting."}
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Customer</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead className="w-[260px]">Progress</TableHead>
                  <TableHead className="text-center">Redeemed</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((c) => {
                  const required = settings?.stamps_required || 10;
                  const pct = Math.min(100, (c.stamps / required) * 100);
                  const ready = c.stamps >= required;
                  const busy = actingPhone === c.customer_phone;
                  return (
                    <TableRow key={c.id}>
                      <TableCell className="font-medium">{c.customer_name || "Unknown"}</TableCell>
                      <TableCell className="text-muted-foreground">+{c.customer_phone}</TableCell>
                      <TableCell>
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium">
                              {c.stamps} / {required}
                            </span>
                            {ready && <Badge className="bg-primary">Ready!</Badge>}
                          </div>
                          <Progress value={pct} className="h-2" />
                        </div>
                      </TableCell>
                      <TableCell className="text-center">{c.total_redeemed}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            size="icon"
                            variant="outline"
                            disabled={busy || c.stamps <= 0}
                            onClick={() => handleAdjust(c, -1)}
                            className="h-8 w-8"
                            title="Remove a stamp"
                          >
                            <Minus className="w-3 h-3" />
                          </Button>
                          <Button
                            size="icon"
                            variant="outline"
                            disabled={busy || c.stamps >= required}
                            onClick={() => handleAdjust(c, 1)}
                            className="h-8 w-8"
                            title="Add a stamp"
                          >
                            <Plus className="w-3 h-3" />
                          </Button>
                          <Button
                            size="sm"
                            disabled={!ready || busy}
                            onClick={() => handleRedeem(c)}
                            className="ml-1"
                          >
                            <Gift className="w-3 h-3 mr-1" /> Redeem
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

const StatCard = ({
  icon: Icon,
  label,
  value,
}: {
  icon: any;
  label: string;
  value: string;
}) => (
  <Card>
    <CardContent className="pt-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
          <Icon className="w-5 h-5 text-primary" />
        </div>
        <div>
          <p className="text-2xl font-bold">{value}</p>
          <p className="text-xs text-muted-foreground">{label}</p>
        </div>
      </div>
    </CardContent>
  </Card>
);
