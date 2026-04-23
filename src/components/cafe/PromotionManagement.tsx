import { useState, useEffect } from "react";
import { Plus, X, Percent, Gift, Tag, Trash2, Users, Award, Lock, Settings, ExternalLink, Stamp } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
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
import { useCurrency } from "@/hooks/useCurrency";

interface DiscountMilestone {
  id: string;
  threshold: number;
  discount_percentage: number;
}

interface LoyaltyDiscount {
  id: string;
  visit_threshold: number;
  discount_percentage: number;
}

interface PromoCode {
  id: string;
  code: string;
  description: string | null;
  discount_type: string;
  discount_value: number;
  min_order_value: number | null;
  max_discount: number | null;
  is_active: boolean | null;
  usage_limit: number | null;
  used_count: number | null;
}

interface PromotionManagementProps {
  storeId: string;
  onNavigateToSettings?: () => void;
}

export const PromotionManagement = ({ storeId, onNavigateToSettings }: PromotionManagementProps) => {
  const cs = useCurrency(storeId);

  const [milestones, setMilestones] = useState<DiscountMilestone[]>([]);
  const [loyaltyDiscounts, setLoyaltyDiscounts] = useState<LoyaltyDiscount[]>([]);
  const [promoCodes, setPromoCodes] = useState<PromoCode[]>([]);
  const [newThreshold, setNewThreshold] = useState("");
  const [newDiscount, setNewDiscount] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [customerDetailsEnabled, setCustomerDetailsEnabled] = useState(false);
  const [whatsappBillEnabled, setWhatsappBillEnabled] = useState(false);

  // Loyalty discount form state
  const [newVisitThreshold, setNewVisitThreshold] = useState("");
  const [newLoyaltyDiscount, setNewLoyaltyDiscount] = useState("");
  const [savingLoyalty, setSavingLoyalty] = useState(false);

  // Stamp Card Reward state
  type RewardType = "flat" | "percentage" | "free_item";
  const [stampSettingsId, setStampSettingsId] = useState<string | null>(null);
  const [stampEnabled, setStampEnabled] = useState(false);
  const [stampsRequired, setStampsRequired] = useState("10");
  const [rewardType, setRewardType] = useState<RewardType>("flat");
  const [rewardValue, setRewardValue] = useState("");
  const [rewardMaxDiscount, setRewardMaxDiscount] = useState("");
  const [rewardItemId, setRewardItemId] = useState<string>("");
  const [rewardLabel, setRewardLabel] = useState("");
  const [menuItemsForReward, setMenuItemsForReward] = useState<{ id: string; name: string }[]>([]);
  const [savingStamp, setSavingStamp] = useState(false);

  // New promo code form state
  const [newCode, setNewCode] = useState("");
  const [newCodeDescription, setNewCodeDescription] = useState("");
  const [newCodeDiscount, setNewCodeDiscount] = useState("");
  const [newCodeMinOrder, setNewCodeMinOrder] = useState("");
  const [savingCode, setSavingCode] = useState(false);

  // Delete confirmation state
  const [deleteTarget, setDeleteTarget] = useState<{ type: "promo" | "milestone" | "loyalty"; id: string; label: string } | null>(null);

  useEffect(() => {
    fetchData();
  }, [storeId]);

  const fetchData = async () => {
    await Promise.all([
      fetchMilestones(),
      fetchPromoCodes(),
      fetchLoyaltyDiscounts(),
      fetchStoreSettings(),
      fetchStampSettings(),
      fetchMenuItemsForReward(),
    ]);
    setLoading(false);
  };

  const fetchStampSettings = async () => {
    const { data } = await supabase
      .from("stamp_settings")
      .select("*")
      .eq("store_id", storeId)
      .maybeSingle();

    if (data) {
      setStampSettingsId(data.id);
      setStampEnabled(!!data.is_enabled);
      setStampsRequired(String(data.stamps_required ?? 10));
      setRewardType((data.reward_type as RewardType) || "flat");
      setRewardValue(data.reward_value != null ? String(data.reward_value) : "");
      setRewardMaxDiscount(data.reward_max_discount != null ? String(data.reward_max_discount) : "");
      setRewardItemId(data.reward_item_id || "");
      setRewardLabel(data.reward_label || "");
    }
  };

  const fetchMenuItemsForReward = async () => {
    const { data } = await supabase
      .from("menu_items")
      .select("id, name")
      .eq("store_id", storeId)
      .eq("is_available", true)
      .order("name", { ascending: true });
    setMenuItemsForReward(data || []);
  };

  const fetchStoreSettings = async () => {
    const { data } = await supabase
      .from("stores")
      .select("require_customer_details, whatsapp_bill_enabled")
      .eq("id", storeId)
      .single();
    if (data) {
      setCustomerDetailsEnabled((data as any).require_customer_details || false);
      setWhatsappBillEnabled((data as any).whatsapp_bill_enabled || false);
    }
  };

  const fetchLoyaltyDiscounts = async () => {
    const { data, error } = await supabase
      .from("loyalty_discounts")
      .select("*")
      .eq("store_id", storeId)
      .order("visit_threshold", { ascending: true });

    if (!error) {
      setLoyaltyDiscounts((data || []).map(d => ({
        id: d.id,
        visit_threshold: d.visit_threshold,
        discount_percentage: Number(d.discount_percentage),
      })));
    }
  };

  const fetchMilestones = async () => {
    const { data, error } = await supabase
      .from("discount_milestones")
      .select("*")
      .eq("store_id", storeId)
      .order("threshold", { ascending: true });

    if (error) {
      console.error("Error fetching milestones:", error);
    } else {
      setMilestones(data || []);
    }
  };

  const fetchPromoCodes = async () => {
    const { data, error } = await supabase
      .from("promo_codes")
      .select("*")
      .eq("store_id", storeId)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error fetching promo codes:", error);
    } else {
      setPromoCodes(data || []);
    }
  };

  const addMilestone = () => {
    const threshold = parseFloat(newThreshold);
    const discount = parseFloat(newDiscount);

    if (isNaN(threshold) || threshold <= 0) {
      toast.error("Please enter a valid threshold amount");
      return;
    }
    if (isNaN(discount) || discount <= 0 || discount > 100) {
      toast.error("Please enter a valid discount percentage (1-100)");
      return;
    }

    if (milestones.some(m => m.threshold === threshold)) {
      toast.error("A milestone with this threshold already exists");
      return;
    }

    const newMilestone: DiscountMilestone = {
      id: `temp-${Date.now()}`,
      threshold,
      discount_percentage: discount
    };

    setMilestones(prev => [...prev, newMilestone].sort((a, b) => a.threshold - b.threshold));
    setNewThreshold("");
    setNewDiscount("");
  };

  const removeMilestone = (id: string) => {
    setMilestones(prev => prev.filter(m => m.id !== id));
  };

  const saveMilestones = async () => {
    // Auto-add pending input values before saving
    let allMilestones = [...milestones];
    const pendingThreshold = parseFloat(newThreshold);
    const pendingDiscount = parseFloat(newDiscount);
    if (!isNaN(pendingThreshold) && pendingThreshold > 0 && !isNaN(pendingDiscount) && pendingDiscount > 0 && pendingDiscount <= 100) {
      if (!allMilestones.some(m => m.threshold === pendingThreshold)) {
        allMilestones.push({
          id: `temp-${Date.now()}`,
          threshold: pendingThreshold,
          discount_percentage: pendingDiscount
        });
        allMilestones.sort((a, b) => a.threshold - b.threshold);
      }
    }

    if (allMilestones.length === 0) {
      toast.error("Please add at least one milestone before saving");
      return;
    }

    setSaving(true);
    try {
      // First delete existing milestones
      const { error: deleteError } = await supabase
        .from("discount_milestones")
        .delete()
        .eq("store_id", storeId);

      if (deleteError) throw deleteError;

      // Then insert new ones
      const milestonesToInsert = allMilestones.map(m => ({
        store_id: storeId,
        threshold: m.threshold,
        discount_percentage: m.discount_percentage
      }));

      const { error: insertError } = await supabase
        .from("discount_milestones")
        .insert(milestonesToInsert)
        .select();

      if (insertError) throw insertError;

      toast.success("Milestones saved successfully!");
      setNewThreshold("");
      setNewDiscount("");
      await fetchMilestones();
    } catch (error) {
      console.error("Error saving milestones:", error);
      toast.error("Failed to save milestones");
    } finally {
      setSaving(false);
    }
  };

  const addPromoCode = async () => {
    const code = newCode.trim().toUpperCase();
    const discount = parseFloat(newCodeDiscount);
    const minOrder = newCodeMinOrder ? parseFloat(newCodeMinOrder) : null;

    if (!code || code.length < 3 || code.length > 20) {
      toast.error("Code must be 3-20 characters");
      return;
    }
    if (!/^[A-Z0-9]+$/.test(code)) {
      toast.error("Code can only contain letters and numbers");
      return;
    }
    if (isNaN(discount) || discount <= 0 || discount > 100) {
      toast.error("Please enter a valid discount percentage (1-100)");
      return;
    }

    setSavingCode(true);
    try {
      const { error } = await supabase
        .from("promo_codes")
        .insert({
          store_id: storeId,
          code,
          description: newCodeDescription.trim() || null,
          discount_type: "percentage",
          discount_value: discount,
          min_order_value: minOrder,
          is_active: true
        });

      if (error) {
        if (error.code === "23505") {
          toast.error("This promo code already exists");
        } else {
          throw error;
        }
      } else {
        toast.success("Promo code created!");
        setNewCode("");
        setNewCodeDescription("");
        setNewCodeDiscount("");
        setNewCodeMinOrder("");
        fetchPromoCodes();
      }
    } catch (error) {
      console.error("Error creating promo code:", error);
      toast.error("Failed to create promo code");
    } finally {
      setSavingCode(false);
    }
  };

  const togglePromoCodeActive = async (id: string, isActive: boolean) => {
    try {
      const { error } = await supabase
        .from("promo_codes")
        .update({ is_active: isActive })
        .eq("id", id);

      if (error) throw error;
      
      setPromoCodes(prev => prev.map(p => p.id === id ? { ...p, is_active: isActive } : p));
      toast.success(isActive ? "Promo code activated" : "Promo code deactivated");
    } catch (error) {
      console.error("Error updating promo code:", error);
      toast.error("Failed to update promo code");
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const { type, id } = deleteTarget;
    setDeleteTarget(null);
    if (type === "promo") await deletePromoCode(id);
    else if (type === "milestone") removeMilestone(id);
    else if (type === "loyalty") await deleteLoyaltyDiscount(id);
  };

  const deletePromoCode = async (id: string) => {
    try {
      const { error } = await supabase
        .from("promo_codes")
        .delete()
        .eq("id", id);

      if (error) throw error;
      
      setPromoCodes(prev => prev.filter(p => p.id !== id));
      toast.success("Promo code deleted");
    } catch (error) {
      console.error("Error deleting promo code:", error);
      toast.error("Failed to delete promo code");
    }
  };

  const addLoyaltyDiscount = async () => {
    const threshold = parseInt(newVisitThreshold);
    const discount = parseFloat(newLoyaltyDiscount);

    if (isNaN(threshold) || threshold <= 0) {
      toast.error("Please enter a valid number of visits");
      return;
    }
    if (isNaN(discount) || discount <= 0 || discount > 100) {
      toast.error("Please enter a valid discount percentage (1-100)");
      return;
    }
    if (loyaltyDiscounts.some(ld => ld.visit_threshold === threshold)) {
      toast.error("A loyalty discount for this visit count already exists");
      return;
    }

    setSavingLoyalty(true);
    try {
      const { error } = await supabase
        .from("loyalty_discounts")
        .insert({
          store_id: storeId,
          visit_threshold: threshold,
          discount_percentage: discount,
        });

      if (error) throw error;

      toast.success(`Loyalty discount added: ${discount}% off after ${threshold} visits`);
      setNewVisitThreshold("");
      setNewLoyaltyDiscount("");
      fetchLoyaltyDiscounts();
    } catch (error) {
      console.error("Error adding loyalty discount:", error);
      toast.error("Failed to add loyalty discount");
    } finally {
      setSavingLoyalty(false);
    }
  };

  const deleteLoyaltyDiscount = async (id: string) => {
    try {
      const { error } = await supabase
        .from("loyalty_discounts")
        .delete()
        .eq("id", id);

      if (error) throw error;

      setLoyaltyDiscounts(prev => prev.filter(ld => ld.id !== id));
      toast.success("Loyalty discount removed");
    } catch (error) {
      console.error("Error deleting loyalty discount:", error);
      toast.error("Failed to delete loyalty discount");
    }
  };

  const saveStampSettings = async () => {
    const stamps = parseInt(stampsRequired);
    if (isNaN(stamps) || stamps <= 0) {
      toast.error("Please enter a valid number of stamps required");
      return;
    }

    let value = 0;
    let maxDiscount: number | null = null;
    let itemId: string | null = null;
    const label: string | null = rewardLabel.trim() || null;

    if (rewardType === "flat") {
      value = parseFloat(rewardValue);
      if (isNaN(value) || value <= 0) {
        toast.error(`Enter a valid ${cs} amount for the flat discount`);
        return;
      }
    } else if (rewardType === "percentage") {
      value = parseFloat(rewardValue);
      if (isNaN(value) || value <= 0 || value > 100) {
        toast.error("Enter a valid percentage (1-100)");
        return;
      }
      if (rewardMaxDiscount.trim() !== "") {
        const cap = parseFloat(rewardMaxDiscount);
        if (isNaN(cap) || cap <= 0) {
          toast.error("Max discount cap must be a positive number");
          return;
        }
        maxDiscount = cap;
      }
    } else if (rewardType === "free_item") {
      if (!rewardItemId) {
        toast.error("Please select a free menu item to reward");
        return;
      }
      itemId = rewardItemId;
      value = 0;
    }

    setSavingStamp(true);
    try {
      const payload = {
        store_id: storeId,
        is_enabled: stampEnabled,
        stamps_required: stamps,
        reward_type: rewardType,
        reward_value: value,
        reward_max_discount: maxDiscount,
        reward_item_id: itemId,
        reward_label: label,
      };

      let error;
      if (stampSettingsId) {
        ({ error } = await supabase
          .from("stamp_settings")
          .update(payload)
          .eq("id", stampSettingsId));
      } else {
        const res = await supabase
          .from("stamp_settings")
          .insert(payload)
          .select("id")
          .single();
        error = res.error;
        if (res.data?.id) setStampSettingsId(res.data.id);
      }

      if (error) throw error;
      toast.success("Stamp card reward saved!");
    } catch (err) {
      console.error("Error saving stamp settings:", err);
      toast.error("Failed to save stamp card reward");
    } finally {
      setSavingStamp(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">
          Promotions
        </h2>
        <p className="text-muted-foreground">
          Set up discounts and promo codes to boost sales
        </p>
      </div>

      {/* Promo Codes Section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Tag className="w-5 h-5" />
            Promo Codes
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Create codes like XMAS, DIWALI, etc. for customers to apply at checkout
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Existing Promo Codes */}
          {promoCodes.length > 0 && (
            <div className="space-y-3">
              {promoCodes.map((promo) => (
                <div
                  key={promo.id}
                  className={`flex items-center gap-3 p-3 rounded-lg border ${promo.is_active ? 'bg-green-50 dark:bg-green-950/20 border-green-200 dark:border-green-800' : 'bg-muted/50 border-border'}`}
                >
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <Badge variant={promo.is_active ? "default" : "secondary"} className="font-mono text-sm">
                        {promo.code}
                      </Badge>
                      <span className="font-semibold text-green-600">{promo.discount_value}% OFF</span>
                    </div>
                    {promo.description && (
                      <p className="text-sm text-muted-foreground mt-1">{promo.description}</p>
                    )}
                    {promo.min_order_value && (
                      <p className="text-xs text-muted-foreground">Min order: {cs}{promo.min_order_value}</p>
                    )}
                    <p className="text-xs text-muted-foreground">
                      Used: {promo.used_count || 0} times
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={promo.is_active || false}
                      onCheckedChange={(checked) => togglePromoCodeActive(promo.id, checked)}
                    />
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setDeleteTarget({ type: "promo", id: promo.id, label: `promo code "${promo.code}"` })}
                      className="text-destructive hover:text-destructive hover:bg-destructive/10"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {promoCodes.length === 0 && (
            <div className="text-center py-6 text-muted-foreground">
              <Tag className="w-12 h-12 mx-auto mb-2 opacity-30" />
              <p>No promo codes yet</p>
              <p className="text-sm">Create codes for special offers</p>
            </div>
          )}

          {/* Add New Promo Code */}
          <div className="pt-4 border-t border-border space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-sm font-medium mb-1 block">Code</label>
                <Input
                  placeholder="e.g., XMAS50"
                  value={newCode}
                  onChange={(e) => setNewCode(e.target.value.toUpperCase())}
                  maxLength={20}
                />
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">Discount %</label>
                <Input
                  type="number"
                  placeholder="e.g., 50"
                  value={newCodeDiscount}
                  onChange={(e) => setNewCodeDiscount(e.target.value)}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-sm font-medium mb-1 block">Description (optional)</label>
                <Input
                  placeholder="e.g., Christmas Special"
                  value={newCodeDescription}
                  onChange={(e) => setNewCodeDescription(e.target.value)}
                  maxLength={100}
                />
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">Min Order {cs} (optional)</label>
                <Input
                  type="number"
                  placeholder="e.g., 500"
                  value={newCodeMinOrder}
                  onChange={(e) => setNewCodeMinOrder(e.target.value)}
                />
              </div>
            </div>
            <Button 
              onClick={addPromoCode} 
              disabled={savingCode}
              className="w-full"
            >
              {savingCode ? (
                <span className="flex items-center gap-2">
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Creating...
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  <Plus className="w-4 h-4" />
                  Add Promo Code
                </span>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Discount Milestones Section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Percent className="w-5 h-5" />
            Discount Milestones
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Automatic discounts based on order value (progress bar shown to customers)
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          {milestones.length > 0 ? (
            <div className="space-y-3">
              {milestones.map((milestone) => (
                <div
                  key={milestone.id}
                  className="flex items-center gap-3 p-3 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/40 rounded-lg"
                >
                  <div className="flex-1 grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs text-muted-foreground">Threshold ({cs})</label>
                      <div className="font-semibold">{cs}{milestone.threshold}</div>
                    </div>
                    <div>
                      <label className="text-xs text-muted-foreground">Discount %</label>
                      <div className="font-semibold text-green-600">{milestone.discount_percentage}%</div>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setDeleteTarget({ type: "milestone", id: milestone.id, label: `milestone ${cs}${milestone.threshold}` })}
                    className="text-destructive hover:text-destructive hover:bg-destructive/10"
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-6 text-muted-foreground">
              <Percent className="w-12 h-12 mx-auto mb-2 opacity-30" />
              <p>No discount milestones set</p>
              <p className="text-sm">Add milestones for progressive discounts</p>
            </div>
          )}

          <div className="flex items-end gap-3 pt-4 border-t border-border">
            <div className="flex-1">
              <label className="text-sm font-medium mb-1 block">Threshold ({cs})</label>
              <Input
                type="number"
                placeholder="e.g., 500"
                value={newThreshold}
                onChange={(e) => setNewThreshold(e.target.value)}
              />
            </div>
            <div className="flex-1">
              <label className="text-sm font-medium mb-1 block">Discount %</label>
              <Input
                type="number"
                placeholder="e.g., 10"
                value={newDiscount}
                onChange={(e) => setNewDiscount(e.target.value)}
              />
            </div>
            <Button onClick={addMilestone} variant="outline" className="flex items-center gap-2">
              <Plus className="w-4 h-4" />
              Add
            </Button>
          </div>

          <Button
            onClick={saveMilestones}
            disabled={saving}
            className="w-full"
          >
            {saving ? (
              <span className="flex items-center gap-2">
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Saving...
              </span>
            ) : (
              "Save Milestones"
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Stamp Card Reward Section */}
      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Stamp className="w-5 h-5" />
                Stamp Card Reward
              </CardTitle>
              <p className="text-sm text-muted-foreground mt-1">
                Reward customers after they collect a set number of stamps. Choose how the reward is delivered.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-sm text-muted-foreground">{stampEnabled ? "Active" : "Off"}</span>
              <Switch checked={stampEnabled} onCheckedChange={setStampEnabled} />
            </div>
          </div>
        </CardHeader>
        {stampEnabled && (
        <CardContent className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label className="text-sm font-medium mb-1 block">Stamps required</Label>
              <Input
                type="number"
                min={1}
                placeholder="e.g., 10"
                value={stampsRequired}
                onChange={(e) => setStampsRequired(e.target.value)}
              />
            </div>
            <div>
              <Label className="text-sm font-medium mb-1 block">Reward label (optional)</Label>
              <Input
                placeholder="e.g., Loyalty Reward"
                value={rewardLabel}
                onChange={(e) => setRewardLabel(e.target.value)}
                maxLength={60}
              />
            </div>
          </div>

          <div>
            <Label className="text-sm font-medium mb-2 block">Reward type</Label>
            <RadioGroup
              value={rewardType}
              onValueChange={(v) => setRewardType(v as RewardType)}
              className="grid grid-cols-1 sm:grid-cols-3 gap-3"
            >
              <label
                htmlFor="reward-flat"
                className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${rewardType === "flat" ? "border-primary bg-primary/5" : "border-border hover:bg-muted/50"}`}
              >
                <RadioGroupItem value="flat" id="reward-flat" className="mt-1" />
                <div>
                  <div className="font-medium text-sm">Flat {cs} off</div>
                  <div className="text-xs text-muted-foreground">Fixed amount discount</div>
                </div>
              </label>
              <label
                htmlFor="reward-percentage"
                className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${rewardType === "percentage" ? "border-primary bg-primary/5" : "border-border hover:bg-muted/50"}`}
              >
                <RadioGroupItem value="percentage" id="reward-percentage" className="mt-1" />
                <div>
                  <div className="font-medium text-sm">% off</div>
                  <div className="text-xs text-muted-foreground">Optional max cap</div>
                </div>
              </label>
              <label
                htmlFor="reward-free-item"
                className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${rewardType === "free_item" ? "border-primary bg-primary/5" : "border-border hover:bg-muted/50"}`}
              >
                <RadioGroupItem value="free_item" id="reward-free-item" className="mt-1" />
                <div>
                  <div className="font-medium text-sm">Free menu item</div>
                  <div className="text-xs text-muted-foreground">Pick from your menu</div>
                </div>
              </label>
            </RadioGroup>
          </div>

          {rewardType === "flat" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label className="text-sm font-medium mb-1 block">Discount amount ({cs})</Label>
                <Input
                  type="number"
                  min={1}
                  placeholder="e.g., 100"
                  value={rewardValue}
                  onChange={(e) => setRewardValue(e.target.value)}
                />
              </div>
            </div>
          )}

          {rewardType === "percentage" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label className="text-sm font-medium mb-1 block">Discount %</Label>
                <Input
                  type="number"
                  min={1}
                  max={100}
                  placeholder="e.g., 20"
                  value={rewardValue}
                  onChange={(e) => setRewardValue(e.target.value)}
                />
              </div>
              <div>
                <Label className="text-sm font-medium mb-1 block">Max cap ({cs}) — optional</Label>
                <Input
                  type="number"
                  min={1}
                  placeholder="e.g., 200"
                  value={rewardMaxDiscount}
                  onChange={(e) => setRewardMaxDiscount(e.target.value)}
                />
              </div>
            </div>
          )}

          {rewardType === "free_item" && (
            <div>
              <Label className="text-sm font-medium mb-1 block">Free menu item</Label>
              <Select value={rewardItemId} onValueChange={setRewardItemId}>
                <SelectTrigger>
                  <SelectValue placeholder={menuItemsForReward.length === 0 ? "No menu items available" : "Select an item"} />
                </SelectTrigger>
                <SelectContent>
                  {menuItemsForReward.map((mi) => (
                    <SelectItem key={mi.id} value={mi.id}>
                      {mi.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <Button onClick={saveStampSettings} disabled={savingStamp} className="w-full">
            {savingStamp ? (
              <span className="flex items-center gap-2">
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Saving...
              </span>
            ) : (
              "Save Stamp Card Reward"
            )}
          </Button>
        </CardContent>
        )}
      </Card>

      {/* Loyalty Discounts Section - Only visible when Customer Details is enabled */}
      {customerDetailsEnabled && whatsappBillEnabled ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Award className="w-5 h-5" />
              Loyalty Discounts (Visit-Based)
            </CardTitle>
            <p className="text-sm text-muted-foreground">
              Automatically reward repeat customers — set how many visits trigger a discount percentage. 
              Works by matching the customer's phone number across past orders.
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            {loyaltyDiscounts.length > 0 ? (
              <div className="space-y-3">
                {loyaltyDiscounts.map((ld) => (
                  <div
                    key={ld.id}
                    className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg"
                  >
                    <div className="flex-1 grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-xs text-muted-foreground">After X Visits</label>
                        <div className="font-semibold">{ld.visit_threshold} visits</div>
                      </div>
                      <div>
                        <label className="text-xs text-muted-foreground">Discount %</label>
                        <div className="font-semibold text-green-600">{ld.discount_percentage}%</div>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setDeleteTarget({ type: "loyalty", id: ld.id, label: `loyalty discount (${ld.visit_threshold} visits)` })}
                      className="text-destructive hover:text-destructive hover:bg-destructive/10"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-6 text-muted-foreground">
                <Award className="w-12 h-12 mx-auto mb-2 opacity-30" />
                <p>No loyalty discounts set</p>
                <p className="text-sm">Reward your regular customers with automatic discounts</p>
              </div>
            )}

            <div className="flex items-end gap-3 pt-4 border-t border-border">
              <div className="flex-1">
                <label className="text-sm font-medium mb-1 block">After X Visits</label>
                <Input
                  type="number"
                  placeholder="e.g., 5"
                  value={newVisitThreshold}
                  onChange={(e) => setNewVisitThreshold(e.target.value)}
                />
              </div>
              <div className="flex-1">
                <label className="text-sm font-medium mb-1 block">Discount %</label>
                <Input
                  type="number"
                  placeholder="e.g., 10"
                  value={newLoyaltyDiscount}
                  onChange={(e) => setNewLoyaltyDiscount(e.target.value)}
                />
              </div>
              <Button onClick={addLoyaltyDiscount} variant="outline" disabled={savingLoyalty} className="flex items-center gap-2">
                {savingLoyalty ? (
                  <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                ) : (
                  <Plus className="w-4 h-4" />
                )}
                Add
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card className="border-dashed border-muted-foreground/30 bg-muted/30 relative overflow-hidden">
          <div className="absolute inset-0 bg-background/60 backdrop-blur-[1px] z-10 flex items-center justify-center">
            <div className="text-center px-6 max-w-md">
              <div className="w-14 h-14 rounded-full bg-muted flex items-center justify-center mx-auto mb-3">
                <Lock className="w-7 h-7 text-muted-foreground" />
              </div>
              <p className="font-semibold text-lg mb-1">Loyalty Discounts — Locked</p>
              <p className="text-sm text-muted-foreground mb-4">
                Please enable <strong>Customer Details</strong> & <strong>WhatsApp Billing</strong> in Settings to unlock this feature.
              </p>
              <Button
                onClick={() => {
                  if (onNavigateToSettings) {
                    onNavigateToSettings();
                  }
                }}
                variant="default"
                className="shadow-md"
              >
                <Settings className="w-4 h-4 mr-2" />
                Go to Settings
                <ExternalLink className="w-3 h-3 ml-2" />
              </Button>
            </div>
          </div>
          <CardContent className="pt-6 opacity-40 pointer-events-none">
            <div className="text-center py-8">
              <Award className="w-12 h-12 mx-auto mb-2 opacity-30" />
              <p className="font-medium">Loyalty Discounts (Visit-Based)</p>
              <p className="text-sm text-muted-foreground">Reward your regular customers with automatic discounts</p>
              <div className="mt-4 flex gap-3 justify-center">
                <div className="h-10 w-40 bg-muted rounded-md" />
                <div className="h-10 w-40 bg-muted rounded-md" />
                <div className="h-10 w-24 bg-muted rounded-md" />
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete the {deleteTarget?.label}. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
