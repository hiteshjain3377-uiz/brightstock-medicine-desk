import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";

interface Category {
  id: string;
  name: string;
}

interface MinimalSearchAndFiltersProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  vegFilter: "all" | "veg" | "nonveg";
  onVegFilterChange: (filter: "all" | "veg" | "nonveg") => void;
  categories: Category[];
  selectedCategory: string | null;
  onCategoryChange: (categoryId: string | null) => void;
  swapped?: boolean;
}

const MinimalSearchAndFilters = ({
  searchQuery,
  onSearchChange,
  vegFilter,
  onVegFilterChange,
  categories,
  selectedCategory,
  onCategoryChange,
  swapped = false,
}: MinimalSearchAndFiltersProps) => {
  const bg = swapped ? '#111111' : '#FFFFFF';
  const fg = swapped ? '#FFFFFF' : '#111111';
  const fgMuted = swapped ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.35)';
  const border = swapped ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.06)';
  const inputBg = swapped ? 'rgba(255,255,255,0.08)' : '#F9FAFB';
  const inputBorder = swapped ? 'rgba(255,255,255,0.1)' : '#F3F4F6';

  return (
    <div className="sticky top-0 z-40" style={{ backgroundColor: bg, borderBottom: `1px solid ${border}` }}>
      <div className="w-full">
        <div className="px-4 md:px-8 lg:px-12 py-3">
          <div className="max-w-xl mx-auto relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5" style={{ color: fgMuted }} />
            <Input
              placeholder="Search..."
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              className="pl-9 pr-8 h-9 rounded-full text-xs focus-visible:ring-1"
              style={{ backgroundColor: inputBg, borderColor: inputBorder, color: fg }}
            />
            {searchQuery && (
              <button onClick={() => onSearchChange("")} className="absolute right-3 top-1/2 -translate-y-1/2 transition-colors" style={{ color: fgMuted }}>
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
        <div className="px-4 md:px-8 lg:px-12 pb-2">
          <div className="flex gap-2 justify-center">
            {(["all", "veg", "nonveg"] as const).map((f) => {
              const isActive = vegFilter === f;
              const isVeg = f === "veg";
              const isNonVeg = f === "nonveg";
              return (
                <button
                  key={f}
                  onClick={() => onVegFilterChange(f)}
                  className="px-4 py-1.5 rounded-full text-[10px] font-medium tracking-wide uppercase transition-all flex items-center gap-1.5"
                  style={{
                    backgroundColor: isActive ? (isVeg ? '#16A34A' : isNonVeg ? '#DC2626' : fg) : 'transparent',
                    color: isActive ? (isVeg || isNonVeg ? '#FFFFFF' : bg) : fgMuted,
                    border: isActive ? 'none' : `1px solid ${border}`,
                  }}
                >
                  {isVeg && <span className="w-1.5 h-1.5 rounded-full bg-green-500" />}
                  {isNonVeg && <span className="w-1.5 h-1.5 rounded-full bg-red-500" />}
                  {f === "all" ? "All" : isVeg ? "Veg" : "Non-Veg"}
                </button>
              );
            })}
          </div>
        </div>
        <div style={{ borderTop: `1px solid ${border}` }}>
          <div className="px-4 md:px-8 lg:px-12 overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <div className="flex gap-1 min-w-max py-2 md:flex-wrap md:justify-center">
              <button
                onClick={() => onCategoryChange(null)}
                className="px-4 py-1.5 text-[10px] font-medium tracking-wide uppercase rounded-full transition-all whitespace-nowrap"
                style={{ backgroundColor: !selectedCategory ? fg : 'transparent', color: !selectedCategory ? bg : fgMuted }}
              >
                All
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => onCategoryChange(cat.id)}
                  className="px-4 py-1.5 text-[10px] font-medium tracking-wide uppercase rounded-full transition-all whitespace-nowrap"
                  style={{ backgroundColor: selectedCategory === cat.id ? fg : 'transparent', color: selectedCategory === cat.id ? bg : fgMuted }}
                >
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

export default MinimalSearchAndFilters;
