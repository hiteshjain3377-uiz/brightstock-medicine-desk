import { Search, X } from "lucide-react";

interface Category {
  id: string;
  name: string;
}

interface CloudSearchAndFiltersProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  vegFilter: "all" | "veg" | "nonveg";
  onVegFilterChange: (filter: "all" | "veg" | "nonveg") => void;
  categories: Category[];
  selectedCategory: string | null;
  onCategoryChange: (categoryId: string | null) => void;
  swapped?: boolean;
}

const CloudSearchAndFilters = ({
  searchQuery,
  onSearchChange,
  vegFilter,
  onVegFilterChange,
  categories,
  selectedCategory,
  onCategoryChange,
  swapped = false,
}: CloudSearchAndFiltersProps) => {
  const bg = swapped ? '#E8F4FD' : '#F5F0E8';
  const fg = swapped ? '#4A6B82' : '#5A4E3C';
  const accent = '#7CB9E8';
  const yellow = '#F5D76E';

  return (
    <div className="sticky top-0 z-40" style={{ backgroundColor: bg, borderBottom: `1px solid ${accent}30` }}>
      <div className="w-full">
        <div className="px-3 md:px-8 lg:px-12 py-3 md:py-4">
          <div className="max-w-2xl mx-auto relative">
            <Search className="absolute left-3 md:left-4 top-1/2 -translate-y-1/2 h-4 w-4" style={{ color: `${fg}50` }} />
            <input
              placeholder="Search productes..."
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              className="w-full pl-10 pr-8 h-10 text-sm focus:outline-none"
              style={{
                backgroundColor: '#FFFFFF',
                color: fg,
                border: `1.5px solid ${accent}40`,
                borderRadius: '24px',
                fontFamily: "'Quicksand', sans-serif",
                boxShadow: `0 2px 8px ${accent}15`,
              }}
            />
            {searchQuery && (
              <button onClick={() => onSearchChange("")} className="absolute right-3 top-1/2 -translate-y-1/2" style={{ color: `${fg}60` }}>
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        <div className="px-3 md:px-8 lg:px-12 pb-2 md:pb-3">
          <div className="flex gap-2 justify-center">
            {[
              { key: "all" as const, label: "All", color: accent },
              { key: "veg" as const, label: "🥬 Veg", color: "#66BB6A" },
              { key: "nonveg" as const, label: "🍖 Non-Veg", color: "#EF5350" },
            ].map(f => (
              <button
                key={f.key}
                onClick={() => onVegFilterChange(f.key)}
                className="px-4 py-1.5 text-xs font-semibold transition-all"
                style={{
                  backgroundColor: vegFilter === f.key ? f.color : '#FFFFFF',
                  color: vegFilter === f.key ? '#FFFFFF' : fg,
                  border: `1.5px solid ${vegFilter === f.key ? f.color : `${accent}40`}`,
                  borderRadius: '20px',
                  fontFamily: "'Quicksand', sans-serif",
                  boxShadow: vegFilter === f.key ? `0 2px 8px ${f.color}40` : 'none',
                }}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div style={{ borderTop: `1px solid ${accent}20` }}>
          <div className="px-3 md:px-8 lg:px-12 overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <div className="flex gap-2 min-w-max py-2 md:py-3 md:flex-wrap md:justify-center">
              <button
                onClick={() => onCategoryChange(null)}
                className="px-4 py-1.5 text-xs font-semibold transition-all whitespace-nowrap"
                style={{
                  backgroundColor: !selectedCategory ? accent : '#FFFFFF',
                  color: !selectedCategory ? '#FFFFFF' : fg,
                  border: `1.5px solid ${!selectedCategory ? accent : `${accent}40`}`,
                  borderRadius: '16px',
                  fontFamily: "'Quicksand', sans-serif",
                  boxShadow: !selectedCategory ? `0 2px 8px ${accent}40` : 'none',
                }}
              >
                All
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => onCategoryChange(cat.id)}
                  className="px-4 py-1.5 text-xs font-semibold transition-all whitespace-nowrap"
                  style={{
                    backgroundColor: selectedCategory === cat.id ? accent : '#FFFFFF',
                    color: selectedCategory === cat.id ? '#FFFFFF' : fg,
                    border: `1.5px solid ${selectedCategory === cat.id ? accent : `${accent}40`}`,
                    borderRadius: '16px',
                    fontFamily: "'Quicksand', sans-serif",
                    boxShadow: selectedCategory === cat.id ? `0 2px 8px ${accent}40` : 'none',
                  }}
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

export default CloudSearchAndFilters;
