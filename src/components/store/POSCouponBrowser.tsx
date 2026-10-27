import { TicketPercent } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { activePromoCodes, meetsPromoMinimum } from "@/lib/promo-code-suggestions";
import { round2 } from "@/lib/money";

interface Coupon {
  id: string;
  code: string;
  description?: string | null;
  is_active: boolean | null;
  discount_type: string;
  discount_value: number;
  min_order_value: number | null;
}

interface Props {
  coupons: Coupon[];
  subtotal: number;
  currency: string;
  appliedCode?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onApply: (code: string) => void;
}

export function POSCouponBrowser({ coupons, subtotal, currency, appliedCode, open, onOpenChange, onApply }: Props) {
  const active = activePromoCodes(coupons);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button type="button" variant="ghost" size="sm" className="w-full justify-between px-0 text-primary">
          <span className="flex items-center gap-2"><TicketPercent className="h-4 w-4" />View coupons</span>
          <span className="text-xs text-muted-foreground">{active.length} active</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="w-[calc(100%-2rem)] max-w-lg max-h-[85dvh] flex flex-col rounded-lg p-4 sm:p-6">
        <DialogHeader className="pr-6 text-left">
          <DialogTitle className="flex items-center gap-2"><TicketPercent className="h-5 w-5 text-primary" />Available coupons</DialogTitle>
          <DialogDescription>Order subtotal: {currency}{subtotal.toFixed(2)}</DialogDescription>
        </DialogHeader>
        <div className="min-h-0 overflow-y-auto space-y-3">
          {active.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">No active coupons for this store.</p>}
          {active.map(coupon => {
            const eligible = meetsPromoMinimum(coupon, subtotal);
            const applied = appliedCode === coupon.code;
            const remaining = round2(Math.max(0, Number(coupon.min_order_value) - subtotal));
            return (
              <div key={coupon.id} className="rounded-md border border-border p-3 space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <p className="break-all font-semibold text-primary">{coupon.code}</p>
                    <p className="text-sm font-medium">{coupon.discount_type === "percentage" ? `${coupon.discount_value}%` : `${currency}${Number(coupon.discount_value).toFixed(2)}`} off</p>
                  </div>
                  <Button type="button" size="sm" variant={applied ? "outline" : "default"} className="shrink-0" disabled={!eligible || applied} onClick={() => onApply(coupon.code)} aria-label={`${applied ? "Applied" : "Apply"} ${coupon.code}`}>
                    {applied ? "Applied" : "Apply"}
                  </Button>
                </div>
                {coupon.description && <p className="text-sm text-muted-foreground break-words">{coupon.description}</p>}
                <p className="text-xs text-muted-foreground">{Number(coupon.min_order_value) > 0 ? `Minimum order ${currency}${Number(coupon.min_order_value).toFixed(2)}` : "No minimum order"}</p>
                {!eligible && <p className="text-xs text-muted-foreground">Add {currency}{remaining.toFixed(2)} more to use this coupon</p>}
              </div>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}