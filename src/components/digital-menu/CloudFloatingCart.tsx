import { ShoppingCart, ChevronUp } from "lucide-react";
import { useCurrency } from "@/contexts/CurrencyContext";

interface AppliedPromoCode {
  code: string;
  discount_value: number;
  description: string | null;
}

interface CloudFloatingCartProps {
  cartCount: number;
  cartTotal: number;
  discountedTotal: number;
  currentDiscount: number;
  totalDiscountAmount: number;
  loyaltyDiscountPercent?: number;
  appliedPromoCode: AppliedPromoCode | null;
  nextMilestone: {
    threshold: number;
    discount: number;
    remaining: number;
    progress: number;
  } | null;
  hasDiscountMilestones: boolean;
  onOpenCart: () => void;
  swapped?: boolean;
}

const CloudFloatingCart = ({
  cartCount,
  cartTotal,
  discountedTotal,
  currentDiscount,
  totalDiscountAmount,
  loyaltyDiscountPercent = 0,
  appliedPromoCode,
  nextMilestone,
  hasDiscountMilestones,
  onOpenCart,
  swapped = false,
}: CloudFloatingCartProps) => {
  const { formatPrice, currencySymbol } = useCurrency();
  if (cartCount === 0) return null;

  const accent = '#7CB9E8';
  const yellow = '#F5D76E';
  const fg = swapped ? '#4A6B82' : '#5A4E3C';

  return (
    <div className="fixed bottom-3 left-0 right-0 z-50 px-3 pointer-events-none">
      <div className="max-w-lg mx-auto space-y-1.5 pointer-events-auto">
        {hasDiscountMilestones && nextMilestone && (
          <div className="p-2.5" style={{ backgroundColor: `${yellow}40`, borderRadius: '14px', border: `1px solid ${yellow}60`, backdropFilter: 'blur(8px)' }}>
            <div className="flex items-center justify-between text-[10px] font-semibold mb-1" style={{ color: fg, fontFamily: "'Quicksand', sans-serif" }}>
              <span>Add {currencySymbol}{nextMilestone.remaining.toFixed(0)} for {nextMilestone.discount}% off</span>
              <span>{nextMilestone.progress.toFixed(0)}%</span>
            </div>
            <div className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: '#FFFFFF' }}>
              <div className="h-full rounded-full transition-all duration-700" style={{ width: `${Math.min(nextMilestone.progress, 100)}%`, backgroundColor: accent }} />
            </div>
          </div>
        )}

        {(currentDiscount > 0 || appliedPromoCode || loyaltyDiscountPercent > 0) && (
          <div className="px-3 py-2 text-center" style={{ backgroundColor: `${yellow}60`, borderRadius: '14px', backdropFilter: 'blur(8px)' }}>
            <span className="text-xs font-bold" style={{ color: fg, fontFamily: "'Quicksand', sans-serif" }}>
              ☁️ Saving {currencySymbol}{totalDiscountAmount.toFixed(0)}!
            </span>
          </div>
        )}

        <button
          onClick={onOpenCart}
          className="w-full p-3 flex items-center justify-between transition-transform active:scale-[0.98]"
          style={{
            backgroundColor: accent,
            color: '#FFFFFF',
            borderRadius: '18px',
            boxShadow: `0 4px 20px ${accent}50`,
          }}
        >
          <div className="flex items-center gap-2.5">
            <div className="relative">
              <ShoppingCart className="h-5 w-5" />
              <div
                className="absolute -top-2 -right-2 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold"
                style={{ backgroundColor: yellow, color: fg, fontFamily: "'Quicksand', sans-serif" }}
              >
                {cartCount}
              </div>
            </div>
            <span className="text-sm font-bold" style={{ fontFamily: "'Quicksand', sans-serif" }}>
              {cartCount} items
            </span>
          </div>
          <div className="flex items-center gap-2">
            <div className="text-right">
              {(currentDiscount > 0 || appliedPromoCode || loyaltyDiscountPercent > 0) ? (
                <div className="flex items-center gap-1.5">
                  <span className="text-xs line-through opacity-50">{currencySymbol}{cartTotal}</span>
                  <span className="text-base font-bold" style={{ fontFamily: "'Quicksand', sans-serif" }}>{currencySymbol}{discountedTotal.toFixed(0)}</span>
                </div>
              ) : (
                <span className="text-base font-bold" style={{ fontFamily: "'Quicksand', sans-serif" }}>{currencySymbol}{cartTotal}</span>
              )}
            </div>
            <ChevronUp className="h-4 w-4 opacity-60" />
          </div>
        </button>
      </div>
    </div>
  );
};

export default CloudFloatingCart;
