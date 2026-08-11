import { Plus, Star } from "lucide-react";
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

interface ElegantCatalogItemCardProps {
  item: CatalogItem;
  modifiers: ItemModifier[];
  totalQuantity: number;
  recommendedItems: CatalogItem[];
  onAddToCart: (item: CatalogItem) => void;
  onAddRecommended: (item: CatalogItem) => void;
  index: number;
  swapped?: boolean;

  currencySymbol?: string;}

const ElegantCatalogItemCard = ({ item, modifiers, totalQuantity, recommendedItems, onAddToCart, onAddRecommended, index, swapped = false ,
  currencySymbol = "₹"
}: ElegantCatalogItemCardProps) => {
  const bg = swapped ? '#8B7332' : '#FFFDF7';
  const cardBg = swapped ? 'rgba(255,253,247,0.1)' : '#FFFFFF';
  const fg = swapped ? '#FFFDF7' : '#2D2A24';
  const fgPrice = swapped ? '#FFFDF7' : '#8B7332';
  const accent = '#D4AF37';
  const fgMuted = swapped ? 'rgba(255,253,247,0.45)' : 'rgba(0, 0, 0, 0.45)';
  const border = swapped ? 'rgba(255,253,247,0.2)' : 'rgba(212, 175, 55, 0.2)';

  return (
    <div className="group relative overflow-hidden transition-all duration-300 hover:translate-y-[-2px] h-full flex flex-col" style={{ backgroundColor: cardBg, border: `1px solid ${border}`, borderRadius: '4px', boxShadow: '0 2px 12px rgba(0, 0, 0, 0.06)' }}>
      {item.image_url && (
        <div className="relative h-40 md:h-48 overflow-hidden">
          <img src={item.image_url} alt={item.name} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
          <div className="absolute inset-0" style={{ background: `linear-gradient(to top, ${cardBg} 0%, transparent 60%)` }} />
          {item.is_bestseller && (
            <div className="absolute top-3 left-3 flex items-center gap-1 px-2 py-1 text-[9px] tracking-[0.15em] uppercase" style={{ backgroundColor: `rgba(212,175,55,0.9)`, color: '#0d0d0d', fontFamily: "'Cormorant Garamond', Georgia, serif", fontWeight: 700, borderRadius: '2px' }}>
              <Star className="h-2.5 w-2.5 fill-current" />Chef's Pick
            </div>
          )}
        </div>
      )}
      <div className="p-4 flex-1 flex flex-col">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <span className={`w-2 h-2 rounded-sm border ${item.is_vegetarian ? "border-green-500 bg-green-500/20" : "border-red-500 bg-red-500/20"}`} />
              <h3 className="text-sm md:text-base font-normal tracking-wide" style={{ fontFamily: "'Playfair Display', Georgia, serif", color: fg }} dangerouslySetInnerHTML={{ __html: boldName(item.name) }} />
            </div>
            {item.description && <p className="text-[11px] mt-1.5 ml-4 leading-relaxed line-clamp-2" style={{ fontFamily: "'Cormorant Garamond', Georgia, serif", color: fgMuted }}>{item.description}</p>}
            {modifiers.length > 0 && <p className="text-[9px] mt-1 ml-4 tracking-[0.1em] uppercase" style={{ color: accent }}>Customizable</p>}
          </div>
          <div className="flex flex-col items-end gap-2">
            <span className="text-sm font-normal tracking-wide" style={{ fontFamily: "'Playfair Display', Georgia, serif", color: fgPrice }}>{currencySymbol}{item.price}</span>
            <button onClick={() => onAddToCart(item)} className="relative flex items-center justify-center w-8 h-8 transition-all duration-200 hover:scale-105" style={{ border: `1px solid ${accent}`, borderRadius: '50%', backgroundColor: totalQuantity > 0 ? 'rgba(212, 175, 55, 0.2)' : 'transparent', color: accent }}>
              <Plus className="h-3.5 w-3.5" />
              {totalQuantity > 0 && <span className="absolute -top-1 -right-1 w-4 h-4 flex items-center justify-center text-[9px] font-semibold rounded-full" style={{ backgroundColor: accent, color: '#FFFFFF' }}>{totalQuantity}</span>}
            </button>
          </div>
        </div>
        {recommendedItems.length > 0 && (
          <div className="mt-auto pt-3" style={{ borderTop: `1px solid ${border}` }}>
            <p className="text-[9px] tracking-[0.15em] uppercase mb-2" style={{ color: swapped ? 'rgba(255,253,247,0.5)' : '#B8962E', fontFamily: "'Cormorant Garamond', Georgia, serif" }}>Pairs well with</p>
            <div className="flex gap-2">
              {recommendedItems.map((rec) => (
                <button key={rec.id} onClick={() => onAddRecommended(rec)} className="px-2 py-1 text-[9px] tracking-wide transition-all hover:opacity-80" style={{ border: `1px solid ${border}`, borderRadius: '2px', color: fgMuted, fontFamily: "'Cormorant Garamond', Georgia, serif" }}>{cleanName(rec.name)}</button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ElegantCatalogItemCard;
