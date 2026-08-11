import { Heart, Sparkles, Cloud } from "lucide-react";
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

interface CloudCatalogItemCardProps {
  item: CatalogItem;
  modifiers: ItemModifier[];
  totalQuantity: number;
  recommendedItems: CatalogItem[];
  onAddToCart: (item: CatalogItem) => void;
  onAddRecommended: (item: CatalogItem) => void;
  index?: number;
  swapped?: boolean;

  currencySymbol?: string;}

const CloudCatalogItemCard = ({
  item,
  modifiers,
  totalQuantity,
  recommendedItems,
  onAddToCart,
  onAddRecommended,
  index = 0,
  swapped = false,
  currencySymbol = "₹"
}: CloudCatalogItemCardProps) => {
  const animationDelay = Math.min(index * 0.08, 0.5);
  const bg = swapped ? '#E8F4FD' : '#F5F0E8';
  const fg = swapped ? '#4A6B82' : '#5A4E3C';
  const accent = '#7CB9E8';
  const yellow = '#F5D76E';
  const cardBg = '#FFFFFF';

  return (
    <div
      className="group relative animate-fade-in opacity-0 h-full flex"
      style={{ animationDelay: `${animationDelay}s`, animationFillMode: 'forwards' }}
    >
      <div
        className="relative overflow-hidden transition-all duration-200 hover:scale-[1.01] active:scale-[0.99] w-full flex flex-col"
        style={{
          backgroundColor: cardBg,
          border: `1.5px solid ${accent}30`,
          borderRadius: '20px',
          boxShadow: `0 4px 16px ${accent}15`,
        }}
      >
        {/* Bestseller badge */}
        {item.is_bestseller && (
          <div
            className="absolute -top-1 -right-1 z-20 px-2.5 py-1 flex items-center gap-1"
            style={{
              backgroundColor: yellow,
              borderRadius: '0 18px 0 14px',
              boxShadow: `0 2px 8px ${yellow}60`,
            }}
          >
            <Cloud className="h-3 w-3" style={{ color: fg }} />
            <span className="text-[9px] font-bold" style={{ color: fg, fontFamily: "'Quicksand', sans-serif" }}>
              BEST
            </span>
          </div>
        )}

        <div className="relative z-10 p-4 flex-1 flex flex-col">
          <div className="flex items-start justify-between mb-2">
            <div className="flex-1">
              <h3
                className="text-base font-bold leading-tight"
                style={{ fontFamily: "'Quicksand', sans-serif", color: fg }}
                dangerouslySetInnerHTML={{ __html: boldName(item.name) }}
              />
            </div>
            <div className="flex flex-col items-end gap-1">
              <div
                className="flex items-center gap-1 px-2 py-0.5 rounded-full"
                style={{
                  backgroundColor: item.is_vegetarian ? '#E8F5E9' : '#FFEBEE',
                  border: `1px solid ${item.is_vegetarian ? '#81C784' : '#E57373'}`,
                }}
              >
                <div className="w-2 h-2 rounded-full" style={{ backgroundColor: item.is_vegetarian ? '#66BB6A' : '#EF5350' }} />
                <span className="text-[8px] font-semibold" style={{ color: item.is_vegetarian ? '#388E3C' : '#C62828' }}>
                  {item.is_vegetarian ? "VEG" : "NON-VEG"}
                </span>
              </div>
              <div className="px-3 py-1" style={{ backgroundColor: `${accent}20`, borderRadius: '12px' }}>
                <span className="text-base font-bold" style={{ color: accent, fontFamily: "'Quicksand', sans-serif" }}>
                  {currencySymbol}{item.price}
                </span>
              </div>
            </div>
          </div>

          {item.description && (
            <p className="text-xs leading-snug mb-3" style={{ color: `${fg}80`, fontFamily: "'Quicksand', sans-serif" }}>
              {item.description}
            </p>
          )}

          <div className="flex items-center gap-2 mt-auto">
            <button
              className="h-10 w-10 flex items-center justify-center transition-transform active:scale-90"
              style={{ backgroundColor: '#FDEAEA', borderRadius: '12px' }}
            >
              <Heart className="h-4 w-4 text-red-400 fill-red-400" />
            </button>

            {totalQuantity > 0 ? (
              <div className="flex-1 flex items-center gap-2">
                <button
                  onClick={() => onAddToCart(item)}
                  className="flex-1 h-10 text-xs font-bold transition-transform active:scale-95"
                  style={{
                    backgroundColor: accent,
                    color: '#FFFFFF',
                    borderRadius: '12px',
                    fontFamily: "'Quicksand', sans-serif",
                    boxShadow: `0 2px 8px ${accent}40`,
                  }}
                >
                  Add More
                </button>
                <div
                  className="flex items-center gap-1 h-10 px-3"
                  style={{ backgroundColor: `${yellow}80`, borderRadius: '12px' }}
                >
                  <span className="font-bold text-sm" style={{ color: fg, fontFamily: "'Quicksand', sans-serif" }}>{totalQuantity}</span>
                </div>
              </div>
            ) : (
              <button
                onClick={() => onAddToCart(item)}
                className="flex-1 h-10 text-sm font-bold transition-transform active:scale-95"
                style={{
                  backgroundColor: accent,
                  color: '#FFFFFF',
                  borderRadius: '12px',
                  fontFamily: "'Quicksand', sans-serif",
                  boxShadow: `0 2px 8px ${accent}40`,
                }}
              >
                {modifiers.length > 0 ? "Customize" : "Add"}
              </button>
            )}
          </div>
        </div>

        {recommendedItems.length > 0 && (
          <div className="px-4 pb-3">
            <div className="px-3 py-2" style={{ backgroundColor: `${accent}10`, borderRadius: '12px', border: `1px solid ${accent}20` }}>
              <div className="flex items-center justify-between flex-wrap gap-1.5">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="h-3 w-3" style={{ color: yellow }} />
                  <span className="text-[9px] font-bold" style={{ color: fg, fontFamily: "'Quicksand', sans-serif" }}>
                    Pairs Well
                  </span>
                </div>
                {recommendedItems.slice(0, 1).map(rec => (
                  <div key={rec.id} className="flex items-center gap-2">
                    <span className="text-[10px] font-semibold" style={{ color: fg }}>{cleanName(rec.name)}</span>
                    <span className="text-[10px]" style={{ color: `${fg}60` }}>+{currencySymbol}{rec.price}</span>
                    <button
                      onClick={() => onAddRecommended(rec)}
                      className="h-6 w-6 flex items-center justify-center transition-transform active:scale-90"
                      style={{ backgroundColor: `${accent}20`, borderRadius: '8px' }}
                    >
                      <span className="text-sm font-bold" style={{ color: accent }}>+</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default CloudCatalogItemCard;
