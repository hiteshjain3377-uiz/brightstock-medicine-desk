import { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Award, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useCurrency } from "@/hooks/useCurrency";
import {
  fetchStampSettings,
  upsertStampSettings,
  type StampSettings,
  type StampRewardType,
} from "@/lib/loyalty-stamps";

interface MenuItemLite {
  id: string;
  name: string;
  price: number;
}

interface LoyaltyStampSettingsCardProps {
  storeId: string;
}

const DEFAULT_DRAFT: Omit<StampSettings, "id"> = {
  store_id: "",
  is_enabled: false,
  stamps_required: 10,
  reward_type: "flat",
  reward_value: 100,
  reward_max_discount: null,
  reward_item_id: null,
  reward_label: null,
};

export const LoyaltyStampSettingsCard = ({ storeId }: LoyaltyStampSettingsCardProps) => {
  const cs = useCurrency(storeId);
  const [draft, setDraft] = useState<Omit<StampSettings, "id">>({
    ...DEFAULT_DRAFT,
    store_id: storeId,
  });
  const [menuItems, setMenuItems] = useState<MenuItemLite[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      const [s, miRes] = await Promise.all([
        fetchStampSettings(storeId),
        supabase.from("menu_items").select("id, name, price").eq("store_id", storeId).order("name"),
      ]);
      if (!active) return;
      if (s) {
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
        setDraft({ ...DEFAULT_DRAFT, store_id: storeId });
      }
      setMenuItems((miRes.data as MenuItemLite[]) || []);
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [storeId]);

  const handleSave = async () => {
    if (draft.stamps_required < 1 || draft.stamps_required > 100) {
      toast.error("Stamps required must be between 1 and 100");
      return;
    }
    if (draft.reward_type === "free_item" && !draft.reward_item_id) {
      toast.error("Pick a free menu item for the reward");
      return;
    }
    if (draft.reward_type !== "free_item" && draft.reward_value <= 0) {
      toast.error("Reward value must be greater than 0");
      return;
    }
    setSaving(true);
    try {
      await upsertStampSettings({ ...draft, store_id: storeId });
      toast.success("Loyalty stamp settings saved");
    } catch (e: any) {
      toast.error(e?.message || "Failed to save");
    } finally {
      setSaving(false);
    }
  };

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
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Award className="w-5 h-5" />
              Loyalty Stamp Card
            </CardTitle>
            <p className="text-sm text-muted-foreground mt-1">
              Reward repeat customers — every paid order earns 1 stamp. Once full, customers redeem for a discount or free item.
            </p>
          </div>
          <Badge variant={draft.is_enabled ? "default" : "secondary"}>
            {draft.is_enabled ? "Active" : "Disabled"}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {loading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between rounded-lg border p-4">
              <div>
                <p className="font-medium">Enable loyalty stamps</p>
                <p className="text-xs text-muted-foreground">
                  Customers earn 1 stamp per paid order at the POS.
                </p>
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
                  onChange={(e) =>
                    setDraft({ ...draft, stamps_required: parseInt(e.target.value) || 1 })
                  }
                />
                <p className="text-xs text-muted-foreground">e.g. 10 stamps = 1 reward</p>
              </div>

              <div className="space-y-1.5">
                <Label>Reward type</Label>
                <Select
                  value={draft.reward_type}
                  onValueChange={(v: StampRewardType) =>
                    setDraft({
                      ...draft,
                      reward_type: v,
                      reward_item_id: v === "free_item" ? draft.reward_item_id : null,
                    })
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
                    onChange={(e) =>
                      setDraft({ ...draft, reward_value: parseFloat(e.target.value) || 0 })
                    }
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
                      onChange={(e) =>
                        setDraft({ ...draft, reward_value: parseFloat(e.target.value) || 0 })
                      }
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
                          reward_max_discount:
                            e.target.value === "" ? null : parseFloat(e.target.value),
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
                          {m.name} — {cs}
                          {Number(m.price).toFixed(2)}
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
                  onChange={(e) =>
                    setDraft({ ...draft, reward_label: e.target.value || null })
                  }
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 pt-2 border-t flex-wrap">
              <div className="text-sm">
                <p className="text-muted-foreground">Preview</p>
                <p className="font-medium">
                  Collect <span className="text-primary">{draft.stamps_required}</span> stamps to get{" "}
                  <span className="text-primary">{rewardSummary}</span>
                </p>
              </div>
              <Button onClick={handleSave} disabled={saving}>
                {saving ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Saving...
                  </>
                ) : (
                  "Save Settings"
                )}
              </Button>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
};

export default LoyaltyStampSettingsCard;
