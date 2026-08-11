import { Search, X } from "lucide-react";

interface Category {
  id: string;
  name: string;
}

interface CoffeeSearchAndFiltersProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  vegFilter: "all" | "veg" | "nonveg";
  onVegFilterChange: (filter: "all" | "veg" | "nonveg") => void;
  categories: Category[];
  selectedCategory: string | null;
  onCategoryChange: (categoryId: string | null) => void;
  swapped?: boolean;
}

const CoffeeSearchAndFilters = ({
  searchQuery,
  onSearchChange,
  vegFilter,
  onVegFilterChange,
  categories,
  selectedCategory,
  onCategoryChange,
  swapped = false,
}: CoffeeSearchAndFiltersProps) => {
  const bg = swapped ? '#5e2c1e' : '#d9bd9c';
  const fg = swapped ? '#d9bd9c' : '#5e2c1e';
  const fgAlpha = (a: number) => swapped ? `rgba(217,189,156,${a})` : `rgba(94,44,30,${a})`;

  return (
    <div className="sticky top-0 z-20" style={{ borderBottom: `1px solid ${fgAlpha(0.12)}` }}>
      <div className="px-3 md:px-8 lg:px-12 py-3 space-y-2.5">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5" style={{ color: fgAlpha(0.5) }} />
          <input
            type="text"
            placeholder="Search catalog..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full pl-9 pr-8 py-2 text-xs focus:outline-none"
            style={{
              backgroundColor: fgAlpha(0.06),
              border: `1px solid ${fgAlpha(0.15)}`,
              borderRadius: '6px',
              color: fg,
              fontFamily: "'Cormorant Garamond', Georgia, serif",
              fontSize: '13px',
            }}
          />
          {searchQuery && (
            <button onClick={() => onSearchChange("")} className="absolute right-3 top-1/2 -translate-y-1/2">
              <X className="h-3 w-3" style={{ color: fg }} />
            </button>
          )}
        </div>
        <div className="flex gap-2 justify-center">
          {[
            { key: "all" as const, label: "All" },
            { key: "veg" as const, label: "Veg" },
            { key: "nonveg" as const, label: "Non-Veg" },
          ].map((f) => (
            <button
              key={f.key}
              onClick={() => onVegFilterChange(f.key)}
              className="px-3 py-1 text-[10px] font-semibold tracking-wide uppercase transition-colors"
              style={{
                backgroundColor: vegFilter === f.key ? fg : 'transparent',
                color: vegFilter === f.key ? bg : fgAlpha(0.85),
                border: `1px solid ${vegFilter === f.key ? fg : fgAlpha(0.4)}`,
                borderRadius: '4px',
                fontFamily: "'Cormorant Garamond', Georgia, serif",
              }}
            >
              {f.label}
            </button>
          ))}
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1" style={{ scrollbarWidth: 'none' }}>
          <button
            onClick={() => onCategoryChange(null)}
            className="flex-shrink-0 px-3 py-1 text-[10px] font-semibold tracking-wide uppercase transition-colors"
            style={{
              backgroundColor: !selectedCategory ? fg : 'transparent',
              color: !selectedCategory ? bg : fgAlpha(0.85),
              border: `1px solid ${!selectedCategory ? fg : fgAlpha(0.4)}`,
              borderRadius: '4px',
              fontFamily: "'Cormorant Garamond', Georgia, serif",
            }}
          >
            All
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => onCategoryChange(cat.id)}
              className="flex-shrink-0 px-3 py-1 text-[10px] font-semibold tracking-wide uppercase transition-colors whitespace-nowrap"
              style={{
                backgroundColor: selectedCategory === cat.id ? fg : 'transparent',
                color: selectedCategory === cat.id ? bg : fgAlpha(0.85),
                border: `1px solid ${selectedCategory === cat.id ? fg : fgAlpha(0.4)}`,
                borderRadius: '4px',
                fontFamily: "'Cormorant Garamond', Georgia, serif",
              }}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export default CoffeeSearchAndFilters;
