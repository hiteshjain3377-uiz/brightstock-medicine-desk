import { ShoppingCart, ChevronUp } from "lucide-react";
import { useCurrency } from "@/contexts/CurrencyContext";

interface AppliedPromoCode { code: string; discount_value: number; description: string | null; }

interface ElegantFloatingCartProps {
  cartCount: number; cartTotal: number; discountedTotal: number; currentDiscount: number; totalDiscountAmount: number;
  loyaltyDiscountPercent?: number; appliedPromoCode: AppliedPromoCode | null;
  nextMilestone: { threshold: number; discount: number; remaining: number; progress: number; } | null;
  hasDiscountMilestones: boolean; onOpenCart: () => void; swapped?: boolean;
}

const ElegantFloatingCart = ({ cartCount, cartTotal, discountedTotal, currentDiscount, totalDiscountAmount, loyaltyDiscountPercent = 0, appliedPromoCode, nextMilestone, hasDiscountMilestones, onOpenCart, swapped = false }: ElegantFloatingCartProps) => {
  const { formatPrice, currencySymbol } = useCurrency();
  if (cartCount === 0) return null;
  const bg = swapped ? '#8B7332' : '#FFFDF7';
  const fg = swapped ? '#FFFDF7' : '#8B7332';
  const accent = '#D4AF37';
  const border = swapped ? 'rgba(255,253,247,0.3)' : 'rgba(212, 175, 55, 0.3)';

  return (
    <div className="fixed bottom-3 left-0 right-0 z-50 px-3 pointer-events-none">
      <div className="max-w-lg mx-auto space-y-1.5 pointer-events-auto">
        {hasDiscountMilestones && nextMilestone && (
          <div className="p-2.5" style={{ backgroundColor: swapped ? 'rgba(139,115,50,0.95)' : 'rgba(255, 253, 247, 0.95)', border: `1px solid ${border}`, borderRadius: '4px', backdropFilter: 'blur(12px)' }}>
            <div className="flex items-center justify-between text-[10px] mb-1" style={{ color: fg, fontFamily: "'Cormorant Garamond', Georgia, serif", fontWeight: 600, letterSpacing: '0.05em' }}>
              <span>Add {currencySymbol}{nextMilestone.remaining.toFixed(0)} for {nextMilestone.discount}% off</span>
              <span>{nextMilestone.progress.toFixed(0)}%</span>
            </div>
            <div className="h-1 rounded-full overflow-hidden" style={{ backgroundColor: swapped ? 'rgba(255,253,247,0.15)' : 'rgba(212, 175, 55, 0.15)' }}>
              <div className="h-full rounded-full transition-all duration-700" style={{ width: `${Math.min(nextMilestone.progress, 100)}%`, backgroundColor: accent }} />
            </div>
          </div>
        )}
        {(currentDiscount > 0 || appliedPromoCode || loyaltyDiscountPercent > 0) && (
          <div className="px-3 py-2 text-center" style={{ backgroundColor: swapped ? 'rgba(212,175,55,0.15)' : 'rgba(212, 175, 55, 0.08)', border: `1px solid ${border}`, borderRadius: '4px' }}>
            <span className="text-[10px] tracking-[0.15em] uppercase" style={{ color: fg, fontFamily: "'Cormorant Garamond', Georgia, serif", fontWeight: 600 }}>Saving {currencySymbol}{totalDiscountAmount.toFixed(0)}</span>
          </div>
        )}
        <button onClick={onOpenCart} className="w-full p-3.5 flex items-center justify-between transition-all active:scale-[0.99]" style={{ backgroundColor: accent, color: '#FFFFFF', borderRadius: '4px', boxShadow: '0 4px 20px rgba(212, 175, 55, 0.3)' }}>
          <div className="flex items-center gap-2.5">
            <div className="relative">
              <ShoppingCart className="h-4 w-4" />
              <div className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-bold" style={{ backgroundColor: '#FFFFFF', color: '#8B7332' }}>{cartCount}</div>
            </div>
            <span className="text-xs tracking-[0.1em] uppercase" style={{ fontFamily: "'Cormorant Garamond', Georgia, serif", fontWeight: 700 }}>{cartCount} {cartCount === 1 ? 'Item' : 'Items'}</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="text-right">
              {(currentDiscount > 0 || appliedPromoCode || loyaltyDiscountPercent > 0) ? (
                <div className="flex items-center gap-1.5">
                  <span className="text-xs line-through opacity-50">{currencySymbol}{cartTotal}</span>
                  <span className="text-sm font-semibold" style={{ fontFamily: "'Playfair Display', Georgia, serif" }}>{currencySymbol}{discountedTotal.toFixed(0)}</span>
                </div>
              ) : (
                <span className="text-sm font-semibold" style={{ fontFamily: "'Playfair Display', Georgia, serif" }}>{currencySymbol}{cartTotal}</span>
              )}
            </div>
            <ChevronUp className="h-3.5 w-3.5 opacity-60" />
          </div>
        </button>
      </div>
    </div>
  );
};

export default ElegantFloatingCart;
