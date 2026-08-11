import { Search } from "lucide-react";

interface Category {
  id: string;
  name: string;
}

interface ElegantSearchAndFiltersProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  vegFilter: "all" | "veg" | "nonveg";
  onVegFilterChange: (filter: "all" | "veg" | "nonveg") => void;
  categories: Category[];
  selectedCategory: string | null;
  onCategoryChange: (categoryId: string | null) => void;
  swapped?: boolean;
}

const ElegantSearchAndFilters = ({
  searchQuery,
  onSearchChange,
  vegFilter,
  onVegFilterChange,
  categories,
  selectedCategory,
  onCategoryChange,
  swapped = false,
}: ElegantSearchAndFiltersProps) => {
  const bg = swapped ? '#8B7332' : '#FFFDF7';
  const fg = swapped ? '#FFFDF7' : '#8B7332';
  const accent = '#D4AF37';
  const fgMuted = swapped ? 'rgba(255,253,247,0.5)' : 'rgba(0,0,0,0.4)';
  const border = swapped ? 'rgba(255,253,247,0.25)' : 'rgba(212, 175, 55, 0.25)';
  const inputBg = swapped ? 'rgba(255,253,247,0.1)' : '#FFFFFF';
  const inputBorder = swapped ? 'rgba(255,253,247,0.3)' : 'rgba(212, 175, 55, 0.3)';
  const inputColor = swapped ? '#FFFDF7' : '#2D2A24';

  return (
    <div className="sticky top-0 z-20" style={{ backgroundColor: bg, borderBottom: `1px solid ${border}` }}>
      <div className="px-4 md:px-8 lg:px-12 py-3 space-y-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5" style={{ color: swapped ? 'rgba(255,253,247,0.5)' : '#B8962E' }} />
          <input
            type="text"
            placeholder="Search the catalog..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full h-10 pl-9 pr-4 text-xs tracking-wide outline-none"
            style={{ backgroundColor: inputBg, border: `1px solid ${inputBorder}`, borderRadius: '4px', color: inputColor, fontFamily: "'Cormorant Garamond', Georgia, serif" }}
          />
        </div>
        <div className="flex gap-2 justify-center">
          {(["all", "veg", "nonveg"] as const).map((filter) => (
            <button
              key={filter}
              onClick={() => onVegFilterChange(filter)}
              className="flex-shrink-0 px-3 py-1.5 text-[10px] tracking-[0.15em] uppercase transition-all"
              style={{
                fontFamily: "'Cormorant Garamond', Georgia, serif",
                fontWeight: 600,
                borderRadius: '2px',
                border: vegFilter === filter ? `1px solid ${accent}` : `1px solid ${border}`,
                backgroundColor: vegFilter === filter ? (swapped ? 'rgba(212,175,55,0.25)' : 'rgba(212, 175, 55, 0.12)') : 'transparent',
                color: vegFilter === filter ? fg : fgMuted,
              }}
            >
              {filter === "all" ? "All" : filter === "veg" ? "Veg" : "Non-Veg"}
            </button>
          ))}
        </div>
        <div className="flex gap-2 overflow-x-auto scrollbar-thin pb-1">
          <button
            onClick={() => onCategoryChange(null)}
            className="flex-shrink-0 px-3 py-1.5 text-[10px] tracking-[0.15em] uppercase transition-all"
            style={{
              fontFamily: "'Cormorant Garamond', Georgia, serif",
              fontWeight: 600,
              borderRadius: '2px',
              border: !selectedCategory ? `1px solid ${accent}` : `1px solid ${border}`,
              backgroundColor: !selectedCategory ? (swapped ? 'rgba(212,175,55,0.25)' : 'rgba(212, 175, 55, 0.12)') : 'transparent',
              color: !selectedCategory ? fg : fgMuted,
            }}
          >
            All
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => onCategoryChange(selectedCategory === cat.id ? null : cat.id)}
              className="flex-shrink-0 px-3 py-1.5 text-[10px] tracking-[0.15em] uppercase transition-all whitespace-nowrap"
              style={{
                fontFamily: "'Cormorant Garamond', Georgia, serif",
                fontWeight: 600,
                borderRadius: '2px',
                border: selectedCategory === cat.id ? `1px solid ${accent}` : `1px solid ${border}`,
                backgroundColor: selectedCategory === cat.id ? (swapped ? 'rgba(212,175,55,0.25)' : 'rgba(212, 175, 55, 0.12)') : 'transparent',
                color: selectedCategory === cat.id ? fg : fgMuted,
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

export default ElegantSearchAndFilters;
