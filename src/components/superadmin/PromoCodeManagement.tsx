import { useState, useEffect } from "react";
import { Plus, Trash2, Tag, Percent, IndianRupee, Copy, Check, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";
import { useCurrency } from "@/contexts/CurrencyContext";

interface PromoCode {
  id: string;
  code: string;
  description: string | null;
  discount_type: string;
  discount_value: number;
  max_discount: number | null;
  min_order_value: number | null;
  usage_limit: number | null;
  used_count: number;
  is_active: boolean;
  valid_from: string | null;
  valid_until: string | null;
  applies_to: string;
  applicable_plan_ids: string[] | null;
  created_at: string;
}

interface DbPlan {
  id: string;
  name: string;
  plan_key: string;
  plan_tier: string;
  price: number;
  duration_months: number;
}

const PromoCodeManagement = () => {
  const { formatPrice, currencySymbol } = useCurrency();
  const { toast } = useToast();
  const [codes, setCodes] = useState<PromoCode[]>([]);
  const [plans, setPlans] = useState<DbPlan[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [deleteCode, setDeleteCode] = useState<PromoCode | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Form state
  const [newCode, setNewCode] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newDiscountType, setNewDiscountType] = useState("percentage");
  const [newDiscountValue, setNewDiscountValue] = useState("");
  const [newMaxDiscount, setNewMaxDiscount] = useState("");
  const [newMinOrder, setNewMinOrder] = useState("");
  const [newUsageLimit, setNewUsageLimit] = useState("");
  const [newValidFrom, setNewValidFrom] = useState("");
  const [newValidUntil, setNewValidUntil] = useState("");
  const [newAppliesTo, setNewAppliesTo] = useState("both");
  const [selectedPlanIds, setSelectedPlanIds] = useState<string[]>([]);
  const [allPlansSelected, setAllPlansSelected] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    fetchCodes();
    fetchPlans();
  }, []);

  const fetchCodes = async () => {
    setIsLoading(true);
    const { data, error } = await supabase
      .from("registration_promo_codes")
      .select("*")
      .order("created_at", { ascending: false });

    if (!error && data) setCodes(data as unknown as PromoCode[]);
    setIsLoading(false);
  };

  const fetchPlans = async () => {
    const { data } = await supabase
      .from("subscription_plans")
      .select("id, name, plan_key, plan_tier, price, duration_months")
      .eq("is_active", true)
      .order("plan_tier")
      .order("duration_months");
    if (data) setPlans(data);
  };

  const handleCopy = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const resetForm = () => {
    setNewCode("");
    setNewDescription("");
    setNewDiscountType("percentage");
    setNewDiscountValue("");
    setNewMaxDiscount("");
    setNewMinOrder("");
    setNewUsageLimit("");
    setNewValidFrom("");
    setNewValidUntil("");
    setNewAppliesTo("both");
    setSelectedPlanIds([]);
    setAllPlansSelected(true);
  };

  const handleCreate = async () => {
    if (!newCode.trim() || !newDiscountValue) {
      toast({ title: "Code and discount value are required", variant: "destructive" });
      return;
    }

    setIsSaving(true);
    const { error } = await supabase.from("registration_promo_codes").insert({
      code: newCode.trim().toUpperCase(),
      description: newDescription.trim() || null,
      discount_type: newDiscountType,
      discount_value: parseFloat(newDiscountValue),
      max_discount: newMaxDiscount ? parseFloat(newMaxDiscount) : null,
      min_order_value: newMinOrder ? parseFloat(newMinOrder) : null,
      usage_limit: newUsageLimit ? parseInt(newUsageLimit) : null,
      valid_from: newValidFrom || null,
      valid_until: newValidUntil || null,
      applies_to: newAppliesTo,
      applicable_plan_ids: allPlansSelected ? null : selectedPlanIds.length > 0 ? selectedPlanIds : null,
    } as any);

    if (error) {
      toast({ title: "Error creating promo code", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Promo code created!" });
      setShowAddDialog(false);
      resetForm();
      fetchCodes();
    }
    setIsSaving(false);
  };

  const handleToggle = async (code: PromoCode) => {
    await supabase.from("registration_promo_codes").update({ is_active: !code.is_active }).eq("id", code.id);
    setCodes(codes.map(c => c.id === code.id ? { ...c, is_active: !c.is_active } : c));
  };

  const handleDelete = async () => {
    if (!deleteCode) return;
    await supabase.from("registration_promo_codes").delete().eq("id", deleteCode.id);
    setCodes(codes.filter(c => c.id !== deleteCode.id));
    setDeleteCode(null);
    toast({ title: "Promo code deleted" });
  };

  const togglePlanSelection = (planId: string) => {
    setSelectedPlanIds(prev =>
      prev.includes(planId) ? prev.filter(id => id !== planId) : [...prev, planId]
    );
  };

  const getPlanName = (planId: string) => {
    const plan = plans.find(p => p.id === planId);
    return plan ? plan.name : planId;
  };

  const tierColor = (tier: string) => {
    if (tier === "starter") return "text-emerald-600";
    return "text-purple-600";
  };

  const filtered = codes.filter(c =>
    c.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (c.description || "").toLowerCase().includes(searchQuery.toLowerCase())
  );

  const showPlanSelector = newAppliesTo === "subscription" || newAppliesTo === "both";

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">Promo Codes</h1>
          <p className="text-muted-foreground text-sm mt-1">Manage discount codes for registration & subscriptions</p>
        </div>
        <Button className="gap-2" onClick={() => setShowAddDialog(true)}>
          <Plus className="w-4 h-4" /> Create Promo Code
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card><CardContent className="p-4 text-center">
          <p className="text-2xl font-bold text-foreground">{codes.length}</p>
          <p className="text-xs text-muted-foreground">Total Codes</p>
        </CardContent></Card>
        <Card><CardContent className="p-4 text-center">
          <p className="text-2xl font-bold text-green-500">{codes.filter(c => c.is_active).length}</p>
          <p className="text-xs text-muted-foreground">Active</p>
        </CardContent></Card>
        <Card><CardContent className="p-4 text-center">
          <p className="text-2xl font-bold text-amber-500">{codes.reduce((sum, c) => sum + (c.used_count || 0), 0)}</p>
          <p className="text-xs text-muted-foreground">Total Uses</p>
        </CardContent></Card>
        <Card><CardContent className="p-4 text-center">
          <p className="text-2xl font-bold text-muted-foreground">{codes.filter(c => !c.is_active).length}</p>
          <p className="text-xs text-muted-foreground">Inactive</p>
        </CardContent></Card>
      </div>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input placeholder="Search codes..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} className="pl-9" />
      </div>

      {/* List */}
      {isLoading ? (
        <div className="flex justify-center py-12">
          <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
        </div>
      ) : filtered.length === 0 ? (
        <Card><CardContent className="p-8 text-center text-muted-foreground">
          <Tag className="w-10 h-10 mx-auto mb-3 opacity-50" />
          <p>No promo codes found</p>
        </CardContent></Card>
      ) : (
        <div className="grid gap-3">
          {filtered.map(code => (
            <Card key={code.id} className={`transition-all ${!code.is_active ? "opacity-60" : ""}`}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                      <Tag className="w-5 h-5 text-primary" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <code className="font-mono font-bold text-foreground">{code.code}</code>
                        <button onClick={() => handleCopy(code.code)} className="p-1 hover:bg-muted rounded">
                          {copiedCode === code.code ? <Check className="w-3 h-3 text-green-500" /> : <Copy className="w-3 h-3 text-muted-foreground" />}
                        </button>
                        <Badge variant={code.is_active ? "default" : "secondary"} className="text-xs">
                          {code.is_active ? "Active" : "Inactive"}
                        </Badge>
                        <Badge variant="outline" className="text-xs">
                          {code.applies_to === "registration" ? "Registration" : code.applies_to === "subscription" ? "Subscription" : "Both"}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-muted-foreground mt-1 flex-wrap">
                        <span className="flex items-center gap-1">
                          {code.discount_type === "percentage" ? <Percent className="w-3 h-3" /> : <IndianRupee className="w-3 h-3" />}
                          {code.discount_type === "percentage" ? `${code.discount_value}% off` : `${currencySymbol}${code.discount_value} off`}
                          {code.max_discount && ` (max ${currencySymbol}${code.max_discount})`}
                        </span>
                        <span>Used: {code.used_count || 0}{code.usage_limit ? `/${code.usage_limit}` : ""}</span>
                        {code.valid_until && <span>Expires: {format(new Date(code.valid_until), "dd MMM yyyy")}</span>}
                        {code.description && <span>• {code.description}</span>}
                      </div>
                      {/* Show applicable plans */}
                      {code.applicable_plan_ids && code.applicable_plan_ids.length > 0 && (
                        <div className="flex items-center gap-1 mt-1 flex-wrap">
                          <span className="text-xs text-muted-foreground">Plans:</span>
                          {code.applicable_plan_ids.map(pid => (
                            <Badge key={pid} variant="outline" className="text-[10px] px-1.5 py-0">
                              {getPlanName(pid)}
                            </Badge>
                          ))}
                        </div>
                      )}
                      {(!code.applicable_plan_ids || code.applicable_plan_ids.length === 0) && code.applies_to !== "registration" && (
                        <div className="flex items-center gap-1 mt-1">
                          <Badge variant="outline" className="text-[10px] px-1.5 py-0 text-muted-foreground">All Plans</Badge>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Switch checked={code.is_active} onCheckedChange={() => handleToggle(code)} />
                    <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive" onClick={() => setDeleteCode(code)}>
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Create Dialog */}
      <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Create Promo Code</DialogTitle>
            <DialogDescription>Create a new discount code for store registration or subscriptions</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Code *</Label>
              <Input placeholder="e.g., WELCOME50" value={newCode} onChange={e => setNewCode(e.target.value.toUpperCase())} className="font-mono" />
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Input placeholder="e.g., 50% off for new stores" value={newDescription} onChange={e => setNewDescription(e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Discount Type</Label>
                <Select value={newDiscountType} onValueChange={setNewDiscountType}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="percentage">Percentage (%)</SelectItem>
                    <SelectItem value="flat">Flat ({currencySymbol})</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Discount Value *</Label>
                <Input type="number" placeholder={newDiscountType === "percentage" ? "e.g., 20" : "e.g., 100"} value={newDiscountValue} onChange={e => setNewDiscountValue(e.target.value)} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Max Discount ({currencySymbol})</Label>
                <Input type="number" placeholder="Optional" value={newMaxDiscount} onChange={e => setNewMaxDiscount(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Min Order ({currencySymbol})</Label>
                <Input type="number" placeholder="Optional" value={newMinOrder} onChange={e => setNewMinOrder(e.target.value)} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Usage Limit</Label>
                <Input type="number" placeholder="Unlimited" value={newUsageLimit} onChange={e => setNewUsageLimit(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Applies To</Label>
                <Select value={newAppliesTo} onValueChange={setNewAppliesTo}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="both">Both</SelectItem>
                    <SelectItem value="registration">Registration Only</SelectItem>
                    <SelectItem value="subscription">Subscription Only</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Plan-specific targeting */}
            {showPlanSelector && (
              <div className="space-y-3 border rounded-lg p-3 bg-muted/30">
                <div className="flex items-center justify-between">
                  <Label className="text-sm font-semibold">Applicable Plans</Label>
                  <div className="flex items-center gap-2">
                    <Checkbox
                      id="all-plans"
                      checked={allPlansSelected}
                      onCheckedChange={(checked) => {
                        setAllPlansSelected(!!checked);
                        if (checked) setSelectedPlanIds([]);
                      }}
                    />
                    <label htmlFor="all-plans" className="text-xs text-muted-foreground cursor-pointer">All Plans</label>
                  </div>
                </div>

                {!allPlansSelected && (
                  <div className="space-y-2">
                    {["starter", "pro"].map(tier => {
                      const tierPlans = plans.filter(p => p.plan_tier === tier);
                      if (tierPlans.length === 0) return null;
                      return (
                        <div key={tier}>
                          <p className={`text-xs font-semibold capitalize mb-1 ${tierColor(tier)}`}>
                            {tier === "starter" ? "🟢" : "🟣"} {tier}
                          </p>
                          <div className="grid gap-1.5 pl-4">
                            {tierPlans.map(plan => (
                              <div key={plan.id} className="flex items-center gap-2">
                                <Checkbox
                                  id={`plan-${plan.id}`}
                                  checked={selectedPlanIds.includes(plan.id)}
                                  onCheckedChange={() => togglePlanSelection(plan.id)}
                                />
                                <label htmlFor={`plan-${plan.id}`} className="text-xs cursor-pointer flex-1">
                                  {plan.name} <span className="text-muted-foreground">— {currencySymbol}{plan.price} / {plan.duration_months}mo</span>
                                </label>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                    {selectedPlanIds.length === 0 && (
                      <p className="text-xs text-amber-600">⚠ No plans selected — code won't apply to any subscription plan.</p>
                    )}
                  </div>
                )}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Valid From</Label>
                <Input type="date" value={newValidFrom} onChange={e => setNewValidFrom(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Valid Until</Label>
                <Input type="date" value={newValidUntil} onChange={e => setNewValidUntil(e.target.value)} />
              </div>
            </div>
            <Button className="w-full" onClick={handleCreate} disabled={isSaving}>
              {isSaving ? "Creating..." : "Create Promo Code"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      <AlertDialog open={!!deleteCode} onOpenChange={() => setDeleteCode(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Promo Code?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete the code <strong>{deleteCode?.code}</strong>. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default PromoCodeManagement;
