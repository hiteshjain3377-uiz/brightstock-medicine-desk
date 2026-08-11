import { Heart, Sparkles, Flame } from "lucide-react";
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

interface CatalogItemCardProps {
  item: CatalogItem;
  modifiers: ItemModifier[];
  totalQuantity: number;
  recommendedItems: CatalogItem[];
  onAddToCart: (item: CatalogItem) => void;
  onAddRecommended: (item: CatalogItem) => void;
  index?: number;

  currencySymbol?: string;}

const CatalogItemCard = ({
  item,
  modifiers,
  totalQuantity,
  recommendedItems,
  onAddToCart,
  onAddRecommended,
  index = 0
,
  currencySymbol = "₹"
}: CatalogItemCardProps) => {
  const animationDelay = Math.min(index * 0.08, 0.5);
  
  return (
    <div 
      className="group relative animate-fade-in opacity-0 h-full flex"
      style={{ 
        animationDelay: `${animationDelay}s`,
        animationFillMode: 'forwards',
        perspective: '1000px'
      }}
    >
      {/* Card with glow-border like homepage */}
      <div 
        className="relative border border-primary-foreground/10 rounded-xl md:rounded-2xl overflow-hidden transition-all duration-300 hover:border-primary/50 w-full flex flex-col"
        style={{
          backgroundColor: '#001635',
          transform: 'translateZ(0)',
          transformStyle: 'preserve-3d'
        }}
      >
        {/* Gradient overlay on hover like homepage */}
        <div className="absolute inset-0 bg-primary/5 rounded-xl md:rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
        
        {/* Content Container */}
        <div className="relative z-10 p-4 md:p-5 flex-1 flex flex-col">
          {/* Top Row - Item Name with Bestseller & Price with Veg Tag */}
          <div className="flex items-start justify-between mb-0">
            <div className="flex items-center gap-2 md:gap-2.5 flex-1">
              <h3 className="text-sm md:text-base lg:text-lg font-bold text-primary-foreground uppercase tracking-wide"
                dangerouslySetInnerHTML={{ __html: boldName(item.name) }}
              />
              {item.is_bestseller && (
                <div className="flex items-center gap-1 border border-primary/30 rounded-full px-2 py-1 bg-primary/10">
                  <Flame className="w-3 h-3 text-primary" />
                  <span className="text-[9px] font-bold text-primary uppercase tracking-wide">
                    Best
                  </span>
                </div>
              )}
            </div>
            
            <div className="flex flex-col items-end gap-1">
              <div className="flex items-center gap-1.5 border border-primary-foreground/20 rounded-full px-2 py-1 bg-primary-foreground/10">
                <div
                  className={`w-2 h-2 rounded-full ${
                    item.is_vegetarian 
                      ? "bg-green-500" 
                      : "bg-red-500"
                  }`}
                />
                <span className="text-[9px] md:text-[10px] font-semibold text-primary-foreground/60 uppercase tracking-wide">
                  {item.is_vegetarian ? "VEG" : "NON-VEG"}
                </span>
              </div>
              <span className="text-base md:text-lg lg:text-xl font-bold text-primary-foreground">
                {currencySymbol}{item.price}
              </span>
            </div>
          </div>
          
          {/* Description */}
          {item.description && (
            <p className="mt-0 text-primary-foreground/60 text-xs md:text-sm leading-tight mb-1">
              {item.description}
            </p>
          )}
          
          {/* Action Row - Heart & Button */}
          <div className="flex items-center gap-3 md:gap-4 mt-auto">
            {/* Heart Button */}
            <button className="h-11 w-11 md:h-12 md:w-12 rounded-xl 
              bg-primary-foreground/10
              border border-primary-foreground/20
              flex items-center justify-center 
              text-primary-foreground/60 hover:text-primary 
              hover:border-primary/50
              transition-all duration-300 
              active:scale-95"
            >
              <Heart className="h-5 w-5 md:h-5 md:w-5" />
            </button>
            
            {totalQuantity > 0 ? (
              <div className="flex-1 flex items-center gap-3">
                {/* Add More Button - Active State */}
                <button
                  onClick={() => onAddToCart(item)}
                  className="flex-1 h-11 md:h-12 
                    bg-primary-foreground/10
                    border border-primary/50
                    text-primary-foreground text-xs md:text-sm font-bold 
                    rounded-xl 
                    hover:border-primary hover:bg-primary/10
                    transition-all duration-300 
                    active:scale-[0.98] 
                    uppercase tracking-wider"
                >
                  Add More
                </button>
                <div className="flex items-center gap-2 
                  bg-primary/10
                  border border-primary/30 
                  h-11 md:h-12 px-4 rounded-xl"
                >
                  <div className="w-2 h-2 bg-primary rounded-full animate-pulse" />
                  <span className="font-bold text-primary text-sm">{totalQuantity}</span>
                </div>
              </div>
            ) : (
              <button
                onClick={() => onAddToCart(item)}
                className="flex-1 h-11 md:h-12 
                  bg-primary-foreground/10
                  border border-primary-foreground/20
                  text-primary-foreground text-xs md:text-sm font-bold 
                  rounded-xl 
                  hover:border-primary/50 hover:bg-primary/10
                  transition-all duration-300 
                  active:scale-[0.98] 
                  uppercase tracking-wider"
              >
                {modifiers.length > 0 ? "Customize" : "Add"}
              </button>
            )}
          </div>
        </div>
        
        {recommendedItems.length > 0 && (
          <div className="relative px-4 md:px-5 pb-3 md:pb-4">
            <div className="bg-primary-foreground/5 border border-primary-foreground/10 rounded-lg px-3 md:px-4 py-2">
              <div className="flex items-center justify-between flex-wrap gap-1.5">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="h-3 w-3 text-primary" />
                  <span className="text-[9px] md:text-[10px] font-semibold text-primary-foreground/60 uppercase tracking-wide">Pairs Well</span>
                </div>
                {recommendedItems.slice(0, 1).map(rec => (
                  <div key={rec.id} className="flex items-center gap-2">
                    <span className="text-[11px] md:text-xs font-semibold text-primary-foreground uppercase">{cleanName(rec.name)}</span>
                    <span className="text-[11px] md:text-xs text-primary-foreground/60">+{currencySymbol}{rec.price}</span>
                    <button
                      onClick={() => onAddRecommended(rec)}
                      className="h-6 w-6 md:h-7 md:w-7 rounded-md 
                        bg-primary-foreground/10
                        border border-primary-foreground/20 
                        flex items-center justify-center 
                        text-primary-foreground 
                        hover:border-primary/50 hover:text-primary
                        transition-all duration-300
                        active:scale-95"
                    >
                      <span className="text-sm font-bold">+</span>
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

export default CatalogItemCard;
