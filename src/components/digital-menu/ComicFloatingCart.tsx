import { ShoppingCart, ChevronUp } from "lucide-react";
import { useCurrency } from "@/contexts/CurrencyContext";

interface AppliedPromoCode {
  code: string;
  discount_value: number;
  description: string | null;
}

interface ComicFloatingCartProps {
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

const ComicFloatingCart = ({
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
}: ComicFloatingCartProps) => {
  const { formatPrice, currencySymbol } = useCurrency();
  if (cartCount === 0) return null;

  const c = swapped
    ? { primary: '#812d48', yellow: '#f0ae3a', accent: '#358484', border: '#3a1a24', shadow: '#3a1a24', fg: '#2a0f16', progressBg: '#e8f0f0', progressBar: '#812d48' }
    : { primary: '#FF1744', yellow: '#FFD600', accent: '#2979FF', border: '#000', shadow: '#000', fg: '#000', progressBg: '#E3F2FD', progressBar: '#FF1744' };

  const hasSaving = currentDiscount > 0 || !!appliedPromoCode || (loyaltyDiscountPercent != null && loyaltyDiscountPercent > 0);

  return (
    <div className="fixed bottom-3 left-0 right-0 z-50 px-3 pointer-events-none">
      <div className="max-w-lg mx-auto space-y-1.5 pointer-events-auto">
        {/* Discount Progress */}
        {hasDiscountMilestones && nextMilestone && (
          <div
            className="p-2.5"
            style={{
              backgroundColor: c.progressBg,
              border: `2px solid ${c.border}`,
              borderRadius: '12px',
              boxShadow: `2px 2px 0px ${c.shadow}`,
            }}
          >
            <div className="flex items-center justify-between text-[10px] font-bold mb-1" style={{ fontFamily: "'Bangers', cursive", color: c.fg }}>
              <span>Add {currencySymbol}{nextMilestone.remaining.toFixed(0)} for {nextMilestone.discount}% OFF!</span>
              <span>{nextMilestone.progress.toFixed(0)}%</span>
            </div>
            <div className="h-2 bg-white rounded-full overflow-hidden" style={{ border: `1px solid ${c.border}` }}>
              <div
                className="h-full rounded-full transition-all duration-700"
                style={{
                  width: `${Math.min(nextMilestone.progress, 100)}%`,
                  backgroundColor: c.progressBar,
                }}
              />
            </div>
          </div>
        )}

        {/* Savings Badge */}
        {hasSaving && (
          <div
            className="px-3 py-2 text-center"
            style={{
              backgroundColor: c.yellow,
              border: `2px solid ${c.border}`,
              borderRadius: '12px',
              boxShadow: `2px 2px 0px ${c.shadow}`,
            }}
          >
            <span className="text-xs font-bold" style={{ fontFamily: "'Bangers', cursive", letterSpacing: '1px', color: c.fg }}>
              💥 SAVING {currencySymbol}{totalDiscountAmount.toFixed(0)}! 💥
            </span>
          </div>
        )}

        {/* Main Cart Button */}
        <button
          onClick={onOpenCart}
          className="w-full p-3 flex items-center justify-between transition-transform active:scale-[0.98]"
          style={{
            backgroundColor: c.primary,
            color: '#FFF',
            border: `3px solid ${c.border}`,
            borderRadius: '14px',
            boxShadow: `4px 4px 0px ${c.shadow}`,
          }}
        >
          <div className="flex items-center gap-2.5">
            <div className="relative">
              <ShoppingCart className="h-5 w-5" />
              <div
                className="absolute -top-2 -right-2 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold"
                style={{
                  backgroundColor: c.yellow,
                  color: c.fg,
                  border: `2px solid ${c.border}`,
                  fontFamily: "'Bangers', cursive",
                }}
              >
                {cartCount}
              </div>
            </div>
            <span className="text-sm font-bold" style={{ fontFamily: "'Bangers', cursive", letterSpacing: '1px' }}>
              {cartCount} ITEMS
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div className="text-right">
              {hasSaving ? (
                <div className="flex items-center gap-1.5">
                  <span className="text-xs line-through opacity-50">{currencySymbol}{cartTotal}</span>
                  <span className="text-base font-bold" style={{ fontFamily: "'Bangers', cursive" }}>{currencySymbol}{discountedTotal.toFixed(0)}</span>
                </div>
              ) : (
                <span className="text-base font-bold" style={{ fontFamily: "'Bangers', cursive" }}>{currencySymbol}{cartTotal}</span>
              )}
            </div>
            <ChevronUp className="h-4 w-4 opacity-60" />
          </div>
        </button>
      </div>
    </div>
  );
};

export default ComicFloatingCart;
