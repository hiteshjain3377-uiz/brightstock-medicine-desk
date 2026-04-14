import { ShoppingCart, ChevronUp } from "lucide-react";
import { useCurrency } from "@/contexts/CurrencyContext";

interface AppliedPromoCode {
  code: string;
  discount_value: number;
  description: string | null;
}

interface FloatingCartProps {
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
}

const FloatingCart = ({
  cartCount,
  cartTotal,
  discountedTotal,
  currentDiscount,
  totalDiscountAmount,
  loyaltyDiscountPercent = 0,
  appliedPromoCode,
  nextMilestone,
  hasDiscountMilestones,
  onOpenCart
}: FloatingCartProps) => {
  const { formatPrice, currencySymbol } = useCurrency();
  if (cartCount === 0) return null;

  return (
    <div className="fixed bottom-3 left-0 right-0 z-50 px-3 pointer-events-none">
      <div className="max-w-lg mx-auto space-y-1.5 pointer-events-auto">
        {/* Discount Progress Bar */}
        {hasDiscountMilestones && nextMilestone && (
          <div className="bg-card/90 backdrop-blur-md rounded-xl p-2.5 border border-border shadow-glow">
            <div className="flex items-center justify-between text-[10px] text-muted-foreground mb-1">
              <span>Add {currencySymbol}{nextMilestone.remaining.toFixed(0)} for {nextMilestone.discount}% off</span>
              <span>{nextMilestone.progress.toFixed(0)}%</span>
            </div>
            <div className="h-1 bg-muted rounded-full overflow-hidden">
              <div
                className="h-full bg-primary rounded-full transition-all duration-700"
                style={{ width: `${Math.min(nextMilestone.progress, 100)}%` }}
              />
            </div>
          </div>
        )}
        
        {/* Current Discount Badge */}
        {(currentDiscount > 0 || appliedPromoCode || loyaltyDiscountPercent > 0) && (
          <div className="bg-primary/10 text-primary rounded-xl px-3 py-2 text-center border border-primary/30">
            <span className="text-[10px] font-medium">
              Saving {currencySymbol}{totalDiscountAmount.toFixed(0)}
            </span>
          </div>
        )}
        
        {/* Main Cart Button */}
        <button
          onClick={onOpenCart}
          className="w-full bg-primary text-primary-foreground rounded-xl p-3 flex items-center justify-between shadow-glow hover:bg-primary/90 transition-all active:scale-[0.99]"
        >
          <div className="flex items-center gap-2.5">
            <div className="relative">
              <ShoppingCart className="h-4 w-4" />
              <div className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-primary-foreground text-primary rounded-full flex items-center justify-center text-[9px] font-semibold">
                {cartCount}
              </div>
            </div>
            <span className="text-xs font-medium">{cartCount} items</span>
          </div>
          
          <div className="flex items-center gap-2">
            <div className="text-right">
              {(currentDiscount > 0 || appliedPromoCode || loyaltyDiscountPercent > 0) ? (
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] line-through opacity-50">{currencySymbol}{cartTotal}</span>
                  <span className="text-sm font-semibold">{currencySymbol}{discountedTotal.toFixed(0)}</span>
                </div>
              ) : (
                <span className="text-sm font-semibold">{currencySymbol}{cartTotal}</span>
              )}
            </div>
            <ChevronUp className="h-3.5 w-3.5 opacity-60" />
          </div>
        </button>
      </div>
    </div>
  );
};

export default FloatingCart;
