import { useEffect, useState } from "react";
import { Save, Tag } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import { DEFAULT_PROMOTION_CODE, type DefaultPromotion } from "@/lib/default-promotion";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

export function DefaultPromotionCard({ storeId, symbol }: { storeId: string; symbol: string }) {
  const [enabled, setEnabled] = useState(false);
  const [promotionId, setPromotionId] = useState<string | null>(null);
  const [type, setType] = useState("percentage");
  const [value, setValue] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(false);
    supabase.from("medico_promo_codes").select("id, is_active, discount_type, discount_value")
      .eq("store_id", storeId).eq("code", DEFAULT_PROMOTION_CODE).maybeSingle()
      .then(({ data, error }) => {
        if (!active) return;
        const promotion = data as DefaultPromotion | null;
        setPromotionId(data?.id ?? null);
        setEnabled(!!promotion?.is_active);
        setType(promotion?.discount_type || "percentage");
        setValue(promotion ? String(promotion.discount_value) : "");
        setLoadError(!!error);
        setLoading(false);
      });
    return () => { active = false; };
  }, [storeId]);

  const save = async () => {
    const amount = Number(value);
    if (!Number.isFinite(amount) || amount < 0 || (enabled && (!value.trim() || amount <= 0)) || (type === "percentage" && amount > 100)) {
      toast.error(type === "percentage" ? "Enter a percentage greater than 0 and up to 100" : "Enter a positive discount amount");
      return;
    }
    setSaving(true);
    const payload = {
      store_id: storeId, code: DEFAULT_PROMOTION_CODE, description: "Default promotion",
      discount_type: type, discount_value: amount, is_active: enabled,
      min_order_value: null, max_discount: null, usage_limit: null,
    };
    const query = promotionId
      ? supabase.from("medico_promo_codes").update(payload).eq("id", promotionId).eq("store_id", storeId)
      : supabase.from("medico_promo_codes").insert(payload);
    const { data, error } = await query.select("id").single();
    setSaving(false);
    if (error) { toast.error("Could not save default promotion", { description: error.message }); return; }
    setPromotionId(data?.id ?? null);
    toast.success("Default promotion saved");
    window.dispatchEvent(new CustomEvent("salezy-promotions-updated", { detail: { storeId } }));
  };

  return (
    <Card>
      <CardHeader><CardTitle className="flex items-center gap-2"><Tag className="h-5 w-5" />Default Promotion Discount</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <Label htmlFor="default-promotion-enabled">Enable default promotion</Label>
          <Switch id="default-promotion-enabled" checked={enabled} onCheckedChange={setEnabled} disabled={loading || saving || loadError} />
        </div>
        <RadioGroup aria-label="Default discount type" value={type} onValueChange={setType} disabled={loading || saving || loadError} className="flex flex-wrap gap-6">
          <div className="flex items-center gap-2"><RadioGroupItem id="default-discount-percentage" value="percentage" /><Label htmlFor="default-discount-percentage">Percentage (%)</Label></div>
          <div className="flex items-center gap-2"><RadioGroupItem id="default-discount-amount" value="flat" /><Label htmlFor="default-discount-amount">Amount ({symbol})</Label></div>
        </RadioGroup>
        <div className="space-y-2 w-full">
          <Label htmlFor="default-discount-value">{type === "percentage" ? "Discount percentage (%)" : `Discount amount (${symbol})`}</Label>
          <Input id="default-discount-value" type="number" min="0" max={type === "percentage" ? 100 : undefined} step="0.01" value={value} onChange={e => setValue(e.target.value)} disabled={loading || saving || loadError} />
        </div>
        {loadError && <p className="text-sm text-destructive">Could not load the default promotion. Please reopen Promotions.</p>}
        <Button className="w-full" onClick={save} disabled={loading || saving || loadError}><Save className="h-4 w-4 mr-2" />{saving ? "Saving…" : "Save Default Promotion"}</Button>
      </CardContent>
    </Card>
  );
}