import { Sparkles, Flame } from "lucide-react";
import { cleanName, boldName } from "@/lib/utils";

interface CatalogItem {
  id: string;
  name: string;
  description: string | null;
  price: number;
  image_url: string | null;
  is_vegetarian: boolean | null;
  is_available: boolean | null;
  is_bestseller: boolean | null;
  category_id: string;
  recommended_pairing: string[] | null;
}

interface ItemModifier {
  id: string;
  catalog_item_id: string;
  name: string;
  price: number;
  is_available: boolean;
}

interface MinimalCatalogItemCardProps {
  item: CatalogItem;
  modifiers: ItemModifier[];
  totalQuantity: number;
  recommendedItems: CatalogItem[];
  onAddToCart: (item: CatalogItem) => void;
  onAddRecommended: (item: CatalogItem) => void;
  index?: number;
  swapped?: boolean;

  currencySymbol?: string;}

const MinimalCatalogItemCard = ({
  item,
  modifiers,
  totalQuantity,
  recommendedItems,
  onAddToCart,
  onAddRecommended,
  index = 0,
  swapped = false,
  currencySymbol = "₹"
}: MinimalCatalogItemCardProps) => {
  const bg = swapped ? '#111111' : '#FFFFFF';
  const fg = swapped ? '#FFFFFF' : '#111111';
  const fgMuted = swapped ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.35)';
  const border = swapped ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.06)';
  const cardBg = swapped ? 'rgba(255,255,255,0.05)' : '#FFFFFF';
  const qtyBg = swapped ? 'rgba(255,255,255,0.15)' : '#F3F4F6';

  return (
    <div className="group animate-fade-in opacity-0 h-full flex" style={{ animationDelay: `${Math.min(index * 0.06, 0.4)}s`, animationFillMode: 'forwards' }}>
      <div className="rounded-lg p-4 md:p-5 transition-all duration-300 w-full flex flex-col" style={{ backgroundColor: cardBg, border: `1px solid ${border}` }}>
        <div className="flex items-start justify-between mb-1">
          <div className="flex items-center gap-2 flex-1">
            <div className={`w-2 h-2 rounded-sm border ${item.is_vegetarian ? "border-green-500 bg-green-500" : "border-red-500 bg-red-500"}`} />
            <h3 className="text-sm md:text-base font-medium leading-tight" style={{ color: fg }}
              dangerouslySetInnerHTML={{ __html: boldName(item.name) }}
            />
            {item.is_bestseller && (
              <div className="flex items-center gap-0.5 text-amber-500">
                <Flame className="w-3 h-3" />
                <span className="text-[9px] font-medium uppercase tracking-wide">Popular</span>
              </div>
            )}
          </div>
          <span className="text-sm md:text-base font-medium ml-3" style={{ color: fg }}>
            {currencySymbol}{item.price}
          </span>
        </div>
        {item.description && (
          <p className="text-xs leading-relaxed mb-3 ml-4" style={{ color: fgMuted }}>
            {item.description}
          </p>
        )}
        <div className="flex items-center justify-end gap-2 mt-auto pt-2">
          {totalQuantity > 0 ? (
            <>
              <button
                onClick={() => onAddToCart(item)}
                className="px-4 py-1.5 text-[10px] font-medium tracking-wide uppercase rounded-full transition-all"
                style={{ border: `1px solid ${fg}`, color: fg }}
              >
                Add More
              </button>
              <span className="text-xs font-medium px-2.5 py-1 rounded-full" style={{ color: bg, backgroundColor: fg }}>
                ×{totalQuantity}
              </span>
            </>
          ) : (
            <button
              onClick={() => onAddToCart(item)}
              className="px-5 py-1.5 text-[10px] font-medium tracking-wide uppercase rounded-full transition-all"
              style={{ border: `1px solid ${border}`, color: fgMuted }}
            >
              {modifiers.length > 0 ? "Customize" : "Add"}
            </button>
          )}
        </div>
        {recommendedItems.length > 0 && (
          <div className="mt-auto pt-3" style={{ borderTop: `1px solid ${border}` }}>
            <div className="flex items-center justify-between flex-wrap gap-1.5">
              <div className="flex items-center gap-1.5">
                <Sparkles className="h-3 w-3" style={{ color: fgMuted }} />
                <span className="text-[9px] font-medium uppercase tracking-wide" style={{ color: fgMuted }}>Pairs with</span>
              </div>
              {recommendedItems.slice(0, 1).map((rec) => (
                <div key={rec.id} className="flex items-center gap-2">
                  <span className="text-[11px] font-medium" style={{ color: fg }}>{cleanName(rec.name)}</span>
                  <span className="text-[11px]" style={{ color: fgMuted }}>+{currencySymbol}{rec.price}</span>
                  <button
                    onClick={() => onAddRecommended(rec)}
                    className="w-5 h-5 rounded-full flex items-center justify-center transition-all text-xs"
                    style={{ border: `1px solid ${border}`, color: fgMuted }}
                  >
                    +
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default MinimalCatalogItemCard;
