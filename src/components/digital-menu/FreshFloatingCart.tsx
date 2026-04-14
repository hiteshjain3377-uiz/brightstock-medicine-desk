import { ShoppingBag } from "lucide-react";
import { useCurrency } from "@/contexts/CurrencyContext";

interface AppliedPromoCode { code: string; discount_value: number; description: string | null; }

interface FreshFloatingCartProps {
  cartCount: number; cartTotal: number; discountedTotal: number; currentDiscount: number; totalDiscountAmount: number;
  loyaltyDiscountPercent?: number; appliedPromoCode: AppliedPromoCode | null;
  nextMilestone: { threshold: number; discount: number; remaining: number; progress: number; } | null;
  hasDiscountMilestones: boolean; onOpenCart: () => void; swapped?: boolean;
}

const FreshFloatingCart = ({ cartCount, cartTotal, discountedTotal, currentDiscount, totalDiscountAmount, loyaltyDiscountPercent, appliedPromoCode, nextMilestone, hasDiscountMilestones, onOpenCart, swapped = false }: FreshFloatingCartProps) => {
  const { formatPrice, currencySymbol } = useCurrency();
  if (cartCount === 0) return null;
  const bg = swapped ? '#fff6d5' : '#134230';
  const fg = swapped ? '#134230' : '#fff6d5';
  const fgAlpha = (a: number) => swapped ? `rgba(19,66,48,${a})` : `rgba(255,246,213,${a})`;
  const hasSaving = currentDiscount > 0 || !!appliedPromoCode || (loyaltyDiscountPercent != null && loyaltyDiscountPercent > 0);

  return (
    <div className="fixed bottom-6 left-4 right-4 z-50 flex flex-col items-center gap-2 md:left-auto md:right-6 md:max-w-xs">
      {hasDiscountMilestones && nextMilestone && (
        <div className="w-full rounded-full px-4 py-2 shadow-sm" style={{ backgroundColor: bg, border: `1px solid ${fg}` }}>
          <div className="flex items-center justify-between text-[9px] mb-1" style={{ color: fg }}>
            <span>{currencySymbol}{nextMilestone.remaining.toFixed(0)} more → {nextMilestone.discount}% off</span>
            <span>{nextMilestone.progress.toFixed(0)}%</span>
          </div>
          <div className="h-0.5 rounded-full overflow-hidden" style={{ backgroundColor: fgAlpha(0.2) }}>
            <div className="h-full rounded-full transition-all duration-700" style={{ width: `${Math.min(nextMilestone.progress, 100)}%`, backgroundColor: fg }} />
          </div>
        </div>
      )}
      {hasSaving && (
        <div className="text-[10px] font-medium px-3 py-1 rounded-full" style={{ backgroundColor: bg, border: `1px solid ${fg}`, color: fg }}>Saving {currencySymbol}{totalDiscountAmount.toFixed(0)}</div>
      )}
      <button onClick={onOpenCart} className="w-full flex items-center justify-between rounded-full px-5 py-3.5 shadow-lg transition-all active:scale-[0.98]" style={{ backgroundColor: fg, color: bg }}>
        <div className="flex items-center gap-2.5">
          <ShoppingBag className="h-4 w-4" />
          <span className="text-xs font-medium">{cartCount} {cartCount === 1 ? 'item' : 'items'}</span>
        </div>
        <span className="text-sm font-medium">{currencySymbol}{discountedTotal.toFixed(0)}</span>
      </button>
    </div>
  );
};

export default FreshFloatingCart;
