import { ShoppingCart, ChevronUp } from "lucide-react";
import { useCurrency } from "@/contexts/CurrencyContext";

interface AppliedPromoCode { code: string; discount_value: number; description: string | null; }

interface CoffeeFloatingCartProps {
  cartCount: number; cartTotal: number; discountedTotal: number; currentDiscount: number; totalDiscountAmount: number;
  loyaltyDiscountPercent?: number; appliedPromoCode: AppliedPromoCode | null;
  nextMilestone: { threshold: number; discount: number; remaining: number; progress: number; } | null;
  hasDiscountMilestones: boolean; onOpenCart: () => void; swapped?: boolean;
}

const CoffeeFloatingCart = ({ cartCount, cartTotal, discountedTotal, currentDiscount, totalDiscountAmount, loyaltyDiscountPercent = 0, appliedPromoCode, nextMilestone, hasDiscountMilestones, onOpenCart, swapped = false }: CoffeeFloatingCartProps) => {
  const { formatPrice, currencySymbol } = useCurrency();
  if (cartCount === 0) return null;
  const bg = swapped ? '#5e2c1e' : '#d9bd9c';
  const fg = swapped ? '#d9bd9c' : '#5e2c1e';
  const fgAlpha = (a: number) => swapped ? `rgba(217,189,156,${a})` : `rgba(94,44,30,${a})`;
  const btnBg = swapped ? '#d9bd9c' : '#5e2c1e';
  const btnFg = swapped ? '#5e2c1e' : '#d9bd9c';

  return (
    <div className="fixed bottom-3 left-0 right-0 z-50 px-3 pointer-events-none">
      <div className="max-w-lg mx-auto space-y-1.5 pointer-events-auto">
        {hasDiscountMilestones && nextMilestone && (
          <div className="p-2.5" style={{ backgroundColor: bg, border: `1px solid ${fgAlpha(0.12)}`, borderRadius: '8px' }}>
            <div className="flex items-center justify-between text-[10px] mb-1" style={{ color: fg, fontFamily: "'Cormorant Garamond', Georgia, serif", fontWeight: 600 }}>
              <span>Add {currencySymbol}{nextMilestone.remaining.toFixed(0)} for {nextMilestone.discount}% off</span>
              <span>{nextMilestone.progress.toFixed(0)}%</span>
            </div>
            <div className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: fgAlpha(0.12) }}>
              <div className="h-full rounded-full transition-all duration-700" style={{ width: `${Math.min(nextMilestone.progress, 100)}%`, backgroundColor: fg }} />
            </div>
          </div>
        )}
        {(currentDiscount > 0 || appliedPromoCode || loyaltyDiscountPercent > 0) && (
          <div className="px-3 py-2 text-center" style={{ backgroundColor: fgAlpha(0.06), border: `1px solid ${fgAlpha(0.12)}`, borderRadius: '8px' }}>
            <span className="text-[10px] tracking-wider uppercase font-semibold" style={{ color: fg, fontFamily: "'Cormorant Garamond', Georgia, serif" }}>☕ Saving {currencySymbol}{totalDiscountAmount.toFixed(0)}</span>
          </div>
        )}
        <button onClick={onOpenCart} className="w-full p-3.5 flex items-center justify-between transition-colors active:scale-[0.99]" style={{ backgroundColor: btnBg, color: btnFg, borderRadius: '8px' }}>
          <div className="flex items-center gap-2.5">
            <div className="relative">
              <ShoppingCart className="h-4 w-4" />
              <div className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-bold" style={{ backgroundColor: btnFg, color: btnBg }}>{cartCount}</div>
            </div>
            <span className="text-xs tracking-wider uppercase" style={{ fontFamily: "'Cormorant Garamond', Georgia, serif", fontWeight: 700 }}>{cartCount} {cartCount === 1 ? 'Item' : 'Items'}</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="text-right">
              {(currentDiscount > 0 || appliedPromoCode || loyaltyDiscountPercent > 0) ? (
                <div className="flex items-center gap-1.5">
                  <span className="text-xs line-through opacity-50">{currencySymbol}{cartTotal}</span>
                  <span className="text-sm font-bold" style={{ fontFamily: "'Playfair Display', Georgia, serif" }}>{currencySymbol}{discountedTotal.toFixed(0)}</span>
                </div>
              ) : (
                <span className="text-sm font-bold" style={{ fontFamily: "'Playfair Display', Georgia, serif" }}>{currencySymbol}{cartTotal}</span>
              )}
            </div>
            <ChevronUp className="h-3.5 w-3.5 opacity-60" />
          </div>
        </button>
      </div>
    </div>
  );
};

export default CoffeeFloatingCart;
