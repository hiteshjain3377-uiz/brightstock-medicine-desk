import { Heart, Sparkles, Flame, Zap } from "lucide-react";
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

interface ComicCatalogItemCardProps {
  item: CatalogItem;
  modifiers: ItemModifier[];
  totalQuantity: number;
  recommendedItems: CatalogItem[];
  onAddToCart: (item: CatalogItem) => void;
  onAddRecommended: (item: CatalogItem) => void;
  index?: number;
  swapped?: boolean;

  currencySymbol?: string;}

const ComicCatalogItemCard = ({
  item,
  modifiers,
  totalQuantity,
  recommendedItems,
  onAddToCart,
  onAddRecommended,
  index = 0,
  swapped = false,
  currencySymbol = "₹"
}: ComicCatalogItemCardProps) => {
  const animationDelay = Math.min(index * 0.08, 0.5);
  const rotation = index % 2 === 0 ? '-0.5deg' : '0.5deg';

  const c = swapped
    ? { cardBg: '#FFFBF0', border: '#3a1a24', shadow: '#3a1a24', primary: '#812d48', accent: '#358484', yellow: '#f0ae3a', fg: '#2a0f16', addBg: '#358484', pairBg: '#e8f0f0' }
    : { cardBg: '#FFFDE7', border: '#000', shadow: '#000', primary: '#FF1744', accent: '#2979FF', yellow: '#FFD600', fg: '#000', addBg: '#00E676', pairBg: '#E3F2FD' };

  return (
    <div
      className="group relative animate-fade-in opacity-0 h-full flex"
      style={{
        animationDelay: `${animationDelay}s`,
        animationFillMode: 'forwards',
        transform: `rotate(${rotation})`,
      }}
    >
      <div
        className="relative overflow-hidden transition-all duration-200 hover:scale-[1.02] active:scale-[0.98] w-full flex flex-col"
        style={{
          backgroundColor: c.cardBg,
          border: `3px solid ${c.border}`,
          borderRadius: '16px',
          boxShadow: `4px 4px 0px ${c.shadow}`,
        }}
      >
        {/* Halftone dots overlay */}
        <div
          className="absolute inset-0 opacity-[0.04] pointer-events-none"
          style={{
            backgroundImage: `radial-gradient(circle, ${c.border} 1px, transparent 1px)`,
            backgroundSize: '6px 6px',
          }}
        />

        {/* Bestseller POW badge */}
        {item.is_bestseller && (
          <div className="absolute -top-1 -right-1 z-20 flex items-center justify-center" style={{ width: '56px', height: '56px' }}>
            <div
              className="absolute inset-0"
              style={{
                backgroundColor: c.yellow,
                border: `2px solid ${c.border}`,
                clipPath: 'polygon(50% 0%, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%)',
              }}
            />
            <span className="relative z-10 text-[8px] font-bold" style={{ fontFamily: "'Bangers', cursive", color: c.fg }}>POW!</span>
          </div>
        )}

        {/* Content */}
        <div className="relative z-10 p-4 flex-1 flex flex-col">
          <div className="flex items-start justify-between mb-2">
            <div className="flex-1">
              <h3
                className="text-lg font-bold uppercase leading-tight"
                style={{ fontFamily: "'Bangers', cursive", letterSpacing: '1px', color: c.fg }}
                dangerouslySetInnerHTML={{ __html: boldName(item.name) }}
              />
            </div>

            <div className="flex flex-col items-end gap-1">
              <div
                className="flex items-center gap-1 px-2 py-0.5 rounded-full"
                style={{
                  backgroundColor: item.is_vegetarian ? '#E8F5E9' : '#FFEBEE',
                  border: `2px solid ${item.is_vegetarian ? '#4CAF50' : '#F44336'}`,
                }}
              >
                <div
                  className="w-2.5 h-2.5 rounded-sm"
                  style={{
                    border: `2px solid ${item.is_vegetarian ? '#4CAF50' : '#F44336'}`,
                    backgroundColor: item.is_vegetarian ? '#4CAF50' : '#F44336',
                  }}
                />
                <span className="text-[9px] font-bold uppercase" style={{ color: item.is_vegetarian ? '#2E7D32' : '#C62828' }}>
                  {item.is_vegetarian ? "VEG" : "NON-VEG"}
                </span>
              </div>

              <div
                className="relative px-3 py-1"
                style={{
                  backgroundColor: c.accent,
                  border: `2px solid ${c.border}`,
                  borderRadius: '12px',
                }}
              >
                <span className="text-lg font-bold text-white" style={{ fontFamily: "'Bangers', cursive" }}>
                  {currencySymbol}{item.price}
                </span>
              </div>
            </div>
          </div>

          {item.description && (
            <p className="text-xs leading-snug mb-3 font-medium" style={{ fontFamily: 'Comic Sans MS, cursive, sans-serif', color: swapped ? '#5a3a42' : '#374151' }}>
              {item.description}
            </p>
          )}

          <div className="flex items-center gap-2 mt-auto">
            <button
              className="h-11 w-11 flex items-center justify-center transition-transform active:scale-90"
              style={{
                backgroundColor: swapped ? '#c4647e' : '#FF80AB',
                border: `2px solid ${c.border}`,
                borderRadius: '12px',
                boxShadow: `2px 2px 0px ${c.shadow}`,
              }}
            >
              <Heart className="h-5 w-5 text-white fill-white" />
            </button>

            {totalQuantity > 0 ? (
              <div className="flex-1 flex items-center gap-2">
                <button
                  onClick={() => onAddToCart(item)}
                  className="flex-1 h-11 text-xs font-bold uppercase tracking-wider transition-transform active:scale-95"
                  style={{
                    backgroundColor: c.primary,
                    color: 'white',
                    border: `2px solid ${c.border}`,
                    borderRadius: '12px',
                    boxShadow: `2px 2px 0px ${c.shadow}`,
                    fontFamily: "'Bangers', cursive",
                    letterSpacing: '2px',
                  }}
                >
                  ADD MORE!
                </button>
                <div
                  className="flex items-center gap-1 h-11 px-3"
                  style={{
                    backgroundColor: c.yellow,
                    border: `2px solid ${c.border}`,
                    borderRadius: '12px',
                    boxShadow: `2px 2px 0px ${c.shadow}`,
                  }}
                >
                  <Zap className="w-3 h-3 fill-current" style={{ color: c.fg }} />
                  <span className="font-bold text-sm" style={{ fontFamily: "'Bangers', cursive", color: c.fg }}>{totalQuantity}</span>
                </div>
              </div>
            ) : (
              <button
                onClick={() => onAddToCart(item)}
                className="flex-1 h-11 text-sm font-bold uppercase tracking-wider transition-transform active:scale-95"
                style={{
                  backgroundColor: c.addBg,
                  color: swapped ? '#FFF' : '#000',
                  border: `2px solid ${c.border}`,
                  borderRadius: '12px',
                  boxShadow: `2px 2px 0px ${c.shadow}`,
                  fontFamily: "'Bangers', cursive",
                  letterSpacing: '2px',
                }}
              >
                {modifiers.length > 0 ? "CUSTOMIZE!" : "ADD!"}
              </button>
            )}
          </div>
        </div>

        {/* Recommended pairing */}
        {recommendedItems.length > 0 && (
          <div className="px-4 pb-3">
            <div
              className="px-3 py-2"
              style={{
                backgroundColor: c.pairBg,
                border: `2px solid ${c.border}`,
                borderRadius: '10px',
              }}
            >
              <div className="flex items-center justify-between flex-wrap gap-1.5">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="h-3 w-3" style={{ color: swapped ? c.primary : '#f97316' }} />
                  <span className="text-[9px] font-bold uppercase" style={{ fontFamily: "'Bangers', cursive", letterSpacing: '1px', color: c.fg }}>
                    Pairs Well!
                  </span>
                </div>
                {recommendedItems.slice(0, 1).map(rec => (
                  <div key={rec.id} className="flex items-center gap-2">
                    <span className="text-[11px] font-bold uppercase" style={{ color: c.fg }}>{cleanName(rec.name)}</span>
                    <span className="text-[11px]" style={{ color: swapped ? '#5a3a42' : '#6b7280' }}>+{currencySymbol}{rec.price}</span>
                    <button
                      onClick={() => onAddRecommended(rec)}
                      className="h-6 w-6 flex items-center justify-center transition-transform active:scale-90"
                      style={{
                        backgroundColor: c.yellow,
                        border: `2px solid ${c.border}`,
                        borderRadius: '6px',
                        boxShadow: `1px 1px 0px ${c.shadow}`,
                      }}
                    >
                      <span className="text-sm font-bold" style={{ color: c.fg }}>+</span>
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

export default ComicCatalogItemCard;
