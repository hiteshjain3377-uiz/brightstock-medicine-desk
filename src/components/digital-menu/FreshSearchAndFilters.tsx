import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";

interface Category {
  id: string;
  name: string;
}

interface FreshSearchAndFiltersProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  vegFilter: "all" | "veg" | "nonveg";
  onVegFilterChange: (filter: "all" | "veg" | "nonveg") => void;
  categories: Category[];
  selectedCategory: string | null;
  onCategoryChange: (categoryId: string | null) => void;
  swapped?: boolean;
}

const FreshSearchAndFilters = ({
  searchQuery,
  onSearchChange,
  vegFilter,
  onVegFilterChange,
  categories,
  selectedCategory,
  onCategoryChange,
  swapped = false,
}: FreshSearchAndFiltersProps) => {
  const bg = swapped ? '#fff6d5' : '#134230';
  const fg = swapped ? '#134230' : '#fff6d5';
  const fgAlpha = (a: number) => swapped ? `rgba(19,66,48,${a})` : `rgba(255,246,213,${a})`;

  return (
    <div className="sticky top-0 z-40" style={{ backgroundColor: bg, borderBottom: `1px solid ${fgAlpha(0.3)}` }}>
      <div className="w-full">
        <div className="px-4 md:px-8 lg:px-12 py-3">
          <div className="max-w-xl mx-auto relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5" style={{ color: fgAlpha(0.5) }} />
            <Input
              placeholder="Search catalog..."
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              className="pl-9 pr-8 h-9 rounded-full text-xs focus-visible:ring-1"
              style={{ backgroundColor: fgAlpha(0.1), borderColor: fgAlpha(0.25), color: fg }}
            />
            {searchQuery && (
              <button onClick={() => onSearchChange("")} className="absolute right-3 top-1/2 -translate-y-1/2 transition-colors" style={{ color: fgAlpha(0.5) }}>
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
        <div className="px-4 md:px-8 lg:px-12 pb-2">
          <div className="flex gap-2 justify-center">
            <button onClick={() => onVegFilterChange("all")} className="px-4 py-1.5 rounded-full text-[10px] font-medium tracking-wide uppercase transition-all"
              style={{ backgroundColor: vegFilter === "all" ? fg : 'transparent', color: vegFilter === "all" ? bg : fgAlpha(0.6), border: vegFilter === "all" ? `1px solid ${fg}` : `1px solid ${fgAlpha(0.25)}` }}>
              All
            </button>
            <button onClick={() => onVegFilterChange("veg")} className="px-4 py-1.5 rounded-full text-[10px] font-medium tracking-wide uppercase transition-all flex items-center gap-1.5"
              style={{ backgroundColor: vegFilter === "veg" ? '#16A34A' : 'transparent', color: vegFilter === "veg" ? '#FFFFFF' : fgAlpha(0.6), border: vegFilter === "veg" ? '1px solid #16A34A' : `1px solid ${fgAlpha(0.25)}` }}>
              <span className="w-1.5 h-1.5 rounded-full bg-green-500" />Veg
            </button>
            <button onClick={() => onVegFilterChange("nonveg")} className="px-4 py-1.5 rounded-full text-[10px] font-medium tracking-wide uppercase transition-all flex items-center gap-1.5"
              style={{ backgroundColor: vegFilter === "nonveg" ? '#DC2626' : 'transparent', color: vegFilter === "nonveg" ? '#FFFFFF' : fgAlpha(0.6), border: vegFilter === "nonveg" ? '1px solid #DC2626' : `1px solid ${fgAlpha(0.25)}` }}>
              <span className="w-1.5 h-1.5 rounded-full bg-red-500" />Non-Veg
            </button>
          </div>
        </div>
        <div style={{ borderTop: `1px solid ${fgAlpha(0.15)}` }}>
          <div className="px-4 md:px-8 lg:px-12 overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <div className="flex gap-1 min-w-max py-2 md:flex-wrap md:justify-center">
              <button onClick={() => onCategoryChange(null)} className="px-4 py-1.5 text-[10px] font-medium tracking-wide uppercase rounded-full transition-all whitespace-nowrap"
                style={{ backgroundColor: !selectedCategory ? fg : 'transparent', color: !selectedCategory ? bg : fgAlpha(0.5) }}>
                All
              </button>
              {categories.map((cat) => (
                <button key={cat.id} onClick={() => onCategoryChange(cat.id)} className="px-4 py-1.5 text-[10px] font-medium tracking-wide uppercase rounded-full transition-all whitespace-nowrap"
                  style={{ backgroundColor: selectedCategory === cat.id ? fg : 'transparent', color: selectedCategory === cat.id ? bg : fgAlpha(0.5) }}>
                  {cat.name}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FreshSearchAndFilters;
