import { Search, X } from "lucide-react";

interface Category {
  id: string;
  name: string;
}

interface ComicSearchAndFiltersProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  vegFilter: "all" | "veg" | "nonveg";
  onVegFilterChange: (filter: "all" | "veg" | "nonveg") => void;
  categories: Category[];
  selectedCategory: string | null;
  onCategoryChange: (categoryId: string | null) => void;
  swapped?: boolean;
}

const ComicSearchAndFilters = ({
  searchQuery,
  onSearchChange,
  vegFilter,
  onVegFilterChange,
  categories,
  selectedCategory,
  onCategoryChange,
  swapped = false,
}: ComicSearchAndFiltersProps) => {
  const c = swapped
    ? { bg: '#FFE4B5', border: '#3a1a24', primary: '#812d48', accent: '#358484', cardBg: '#FFF', shadow: '#3a1a24', fg: '#2a0f16' }
    : { bg: '#FFECB3', border: '#000', primary: '#FF1744', accent: '#2979FF', cardBg: '#FFF', shadow: '#000', fg: '#000' };

  return (
    <div
      className="sticky top-0 z-40"
      style={{
        backgroundColor: c.bg,
        borderBottom: `3px solid ${c.border}`,
      }}
    >
      <div className="w-full">
        {/* Search Bar */}
        <div className="px-3 md:px-8 lg:px-12 py-3 md:py-4">
          <div className="max-w-2xl mx-auto relative">
            <Search className="absolute left-3 md:left-4 top-1/2 -translate-y-1/2 h-4 w-4" style={{ color: `${c.fg}80` }} />
            <input
              placeholder="Search productes..."
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              className="w-full pl-10 pr-8 h-10 text-sm placeholder:opacity-40 focus:outline-none"
              style={{
                backgroundColor: '#FFF',
                border: `2px solid ${c.border}`,
                borderRadius: '12px',
                boxShadow: `2px 2px 0px ${c.shadow}`,
                fontFamily: 'Comic Sans MS, cursive, sans-serif',
                color: c.fg,
              }}
            />
            {searchQuery && (
              <button
                onClick={() => onSearchChange("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 hover:opacity-80"
                style={{ color: `${c.fg}66` }}
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Filter Pills */}
        <div className="px-3 md:px-8 lg:px-12 pb-2 md:pb-3">
          <div className="flex gap-2 justify-center">
            {[
              { key: "all" as const, label: "All", activeBg: c.accent },
              { key: "veg" as const, label: "🥬 Veg", activeBg: "#4CAF50" },
              { key: "nonveg" as const, label: "🍖 Non-Veg", activeBg: "#F44336" },
            ].map(f => (
              <button
                key={f.key}
                onClick={() => onVegFilterChange(f.key)}
                className="px-4 py-1.5 text-xs font-bold uppercase transition-transform active:scale-95"
                style={{
                  backgroundColor: vegFilter === f.key ? f.activeBg : '#FFF',
                  color: vegFilter === f.key ? '#FFF' : c.fg,
                  border: `2px solid ${c.border}`,
                  borderRadius: '20px',
                  boxShadow: vegFilter === f.key ? `2px 2px 0px ${c.shadow}` : `1px 1px 0px ${c.shadow}`,
                  fontFamily: "'Bangers', cursive",
                  letterSpacing: '1px',
                }}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* Category Tabs */}
        <div style={{ borderTop: `2px solid ${c.border}` }}>
          <div className="px-3 md:px-8 lg:px-12 overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <div className="flex gap-2 min-w-max py-2 md:py-3 md:flex-wrap md:justify-center">
              <button
                onClick={() => onCategoryChange(null)}
                className="px-4 py-1.5 text-xs font-bold uppercase transition-transform active:scale-95 whitespace-nowrap"
                style={{
                  backgroundColor: !selectedCategory ? c.primary : '#FFF',
                  color: !selectedCategory ? '#FFF' : c.fg,
                  border: `2px solid ${c.border}`,
                  borderRadius: '10px',
                  boxShadow: !selectedCategory ? `2px 2px 0px ${c.shadow}` : `1px 1px 0px ${c.shadow}`,
                  fontFamily: "'Bangers', cursive",
                  letterSpacing: '1px',
                }}
              >
                All
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => onCategoryChange(cat.id)}
                  className="px-4 py-1.5 text-xs font-bold uppercase transition-transform active:scale-95 whitespace-nowrap"
                  style={{
                    backgroundColor: selectedCategory === cat.id ? c.primary : '#FFF',
                    color: selectedCategory === cat.id ? '#FFF' : c.fg,
                    border: `2px solid ${c.border}`,
                    borderRadius: '10px',
                    boxShadow: selectedCategory === cat.id ? `2px 2px 0px ${c.shadow}` : `1px 1px 0px ${c.shadow}`,
                    fontFamily: "'Bangers', cursive",
                    letterSpacing: '1px',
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

export default ComicSearchAndFilters;
