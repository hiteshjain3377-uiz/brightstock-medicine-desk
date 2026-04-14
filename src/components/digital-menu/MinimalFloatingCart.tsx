import { ShoppingBag } from "lucide-react";
import { useCurrency } from "@/contexts/CurrencyContext";

interface AppliedPromoCode { code: string; discount_value: number; description: string | null; }

interface MinimalFloatingCartProps {
  cartCount: number; cartTotal: number; discountedTotal: number; currentDiscount: number; totalDiscountAmount: number;
  loyaltyDiscountPercent?: number; appliedPromoCode: AppliedPromoCode | null;
  nextMilestone: { threshold: number; discount: number; remaining: number; progress: number; } | null;
  hasDiscountMilestones: boolean; onOpenCart: () => void; swapped?: boolean;
}

const MinimalFloatingCart = ({ cartCount, cartTotal, discountedTotal, currentDiscount, totalDiscountAmount, loyaltyDiscountPercent, appliedPromoCode, nextMilestone, hasDiscountMilestones, onOpenCart, swapped = false }: MinimalFloatingCartProps) => {
  const { formatPrice, currencySymbol } = useCurrency();
  if (cartCount === 0) return null;
  const bg = swapped ? '#111111' : '#FFFFFF';
  const fg = swapped ? '#FFFFFF' : '#111111';
  const border = swapped ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.06)';
  const hasSaving = currentDiscount > 0 || !!appliedPromoCode || (loyaltyDiscountPercent != null && loyaltyDiscountPercent > 0);

  return (
    <div className="fixed bottom-6 left-4 right-4 z-50 flex flex-col items-center gap-2 md:left-auto md:right-6 md:max-w-xs">
      {hasDiscountMilestones && nextMilestone && (
        <div className="w-full rounded-full px-4 py-2 shadow-sm" style={{ backgroundColor: bg, border: `1px solid ${border}` }}>
          <div className="flex items-center justify-between text-[9px] mb-1" style={{ color: swapped ? 'rgba(255,255,255,0.5)' : 'rgba(0,0,0,0.4)' }}>
            <span>{currencySymbol}{nextMilestone.remaining.toFixed(0)} more → {nextMilestone.discount}% off</span>
            <span>{nextMilestone.progress.toFixed(0)}%</span>
          </div>
          <div className="h-0.5 rounded-full overflow-hidden" style={{ backgroundColor: swapped ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.06)' }}>
            <div className="h-full rounded-full transition-all duration-700" style={{ width: `${Math.min(nextMilestone.progress, 100)}%`, backgroundColor: fg }} />
          </div>
        </div>
      )}
      {hasSaving && (
        <div className="text-[10px] font-medium px-3 py-1 rounded-full" style={{ backgroundColor: '#DCFCE7', border: '1px solid #BBF7D0', color: '#15803D' }}>
          Saving {currencySymbol}{totalDiscountAmount.toFixed(0)}
        </div>
      )}
      <button onClick={onOpenCart} className="w-full flex items-center justify-between rounded-full px-5 py-3.5 shadow-lg transition-all active:scale-[0.98]"
        style={{ backgroundColor: fg, color: bg }}>
        <div className="flex items-center gap-2.5">
          <ShoppingBag className="h-4 w-4" />
          <span className="text-xs font-medium">{cartCount} {cartCount === 1 ? 'item' : 'items'}</span>
        </div>
        <span className="text-sm font-medium">{currencySymbol}{discountedTotal.toFixed(0)}</span>
      </button>
    </div>
  );
};

export default MinimalFloatingCart;
