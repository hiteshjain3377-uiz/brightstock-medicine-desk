import { Plus, Star } from "lucide-react";
import { cleanName, boldName } from "@/lib/utils";

interface CatalogItem { id: string; name: string; description: string | null; price: number; image_url: string | null; is_vegetarian: boolean | null; is_available: boolean | null; is_bestseller: boolean | null; category_id: string; recommended_pairing: string[] | null; }
interface ItemModifier { id: string; catalog_item_id: string; name: string; price: number; is_available: boolean; }

interface CoffeeCatalogItemCardProps {
  item: CatalogItem; modifiers: ItemModifier[]; totalQuantity: number; recommendedItems: CatalogItem[];
  onAddToCart: (item: CatalogItem) => void; onAddRecommended: (item: CatalogItem) => void; index: number; swapped?: boolean;

  currencySymbol?: string;}

const CoffeeCatalogItemCard = ({ item, modifiers, totalQuantity, recommendedItems, onAddToCart, onAddRecommended, index, swapped = false ,
  currencySymbol = "₹"
}: CoffeeCatalogItemCardProps) => {
  const bg = swapped ? '#5e2c1e' : '#d9bd9c';
  const fg = swapped ? '#d9bd9c' : '#5e2c1e';
  const fgAlpha = (a: number) => swapped ? `rgba(217,189,156,${a})` : `rgba(94,44,30,${a})`;
  const cardBg = swapped ? 'rgba(217,189,156,0.06)' : '#d4b592';
  const cardBorder = fgAlpha(0.12);

  return (
    <div className="group relative overflow-hidden h-full flex flex-col" style={{ backgroundColor: cardBg, border: `1px solid ${cardBorder}`, borderRadius: '10px' }}>
      {item.image_url && (
        <div className="relative h-40 md:h-48 overflow-hidden" style={{ borderRadius: '10px 10px 0 0' }}>
          <img src={item.image_url} alt={item.name} className="w-full h-full object-cover" style={{ filter: 'saturate(0.85) brightness(0.95)' }} />
          <div className="absolute inset-0" style={{ background: `linear-gradient(to top, ${cardBg} 0%, transparent 50%)` }} />
          {item.is_bestseller && (
            <div className="absolute top-3 left-3 flex items-center gap-1 px-2.5 py-1 text-[9px] tracking-wider uppercase font-bold" style={{ backgroundColor: fg, color: bg, borderRadius: '4px' }}>
              <Star className="h-2.5 w-2.5 fill-current" />Popular
            </div>
          )}
        </div>
      )}
      <div className="p-3.5 flex-1 flex flex-col">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <span className={`w-2 h-2 rounded-full ${item.is_vegetarian ? "bg-green-600" : "bg-red-600"}`} />
              <h3 className="text-sm md:text-base font-bold" style={{ fontFamily: "'Playfair Display', Georgia, serif", color: fg }} dangerouslySetInnerHTML={{ __html: boldName(item.name) }} />
            </div>
            {item.description && <p className="text-[11px] mt-1 ml-4 leading-relaxed line-clamp-2" style={{ fontFamily: "'Cormorant Garamond', Georgia, serif", color: fgAlpha(0.55) }}>{item.description}</p>}
            {modifiers.length > 0 && <p className="text-[9px] mt-1 ml-4 tracking-wider uppercase font-semibold" style={{ color: fgAlpha(0.45) }}>Customize</p>}
          </div>
          <div className="flex flex-col items-end gap-2">
            <span className="text-sm font-bold" style={{ fontFamily: "'Playfair Display', Georgia, serif", color: fg }}>{currencySymbol}{item.price}</span>
            <button onClick={() => onAddToCart(item)} className="relative flex items-center justify-center w-8 h-8 transition-colors"
              style={{ backgroundColor: totalQuantity > 0 ? fg : fgAlpha(0.4), borderRadius: '6px', color: bg }}>
              <Plus className="h-3.5 w-3.5" />
              {totalQuantity > 0 && <span className="absolute -top-1 -right-1 w-4 h-4 flex items-center justify-center text-[9px] font-bold rounded-full" style={{ backgroundColor: bg, color: fg, border: `1px solid ${fgAlpha(0.2)}` }}>{totalQuantity}</span>}
            </button>
          </div>
        </div>
        {recommendedItems.length > 0 && (
          <div className="mt-auto pt-3" style={{ borderTop: `1px solid ${fgAlpha(0.1)}` }}>
            <p className="text-[9px] tracking-wider uppercase mb-2 font-semibold" style={{ color: fgAlpha(0.45), fontFamily: "'Cormorant Garamond', Georgia, serif" }}>Goes well with</p>
            <div className="flex gap-2">
              {recommendedItems.map((rec) => (
                <button key={rec.id} onClick={() => onAddRecommended(rec)} className="px-2 py-1 text-[9px] tracking-wide transition-colors hover:opacity-80"
                  style={{ border: `1px solid ${fgAlpha(0.15)}`, borderRadius: '4px', color: fg, fontFamily: "'Cormorant Garamond', Georgia, serif", backgroundColor: swapped ? 'rgba(217,189,156,0.06)' : 'rgba(255,255,255,0.25)' }}>{cleanName(rec.name)}</button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default CoffeeCatalogItemCard;
