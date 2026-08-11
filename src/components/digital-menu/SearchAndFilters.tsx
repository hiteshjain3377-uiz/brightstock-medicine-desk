import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";

interface Category {
  id: string;
  name: string;
}

interface SearchAndFiltersProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  vegFilter: "all" | "veg" | "nonveg";
  onVegFilterChange: (filter: "all" | "veg" | "nonveg") => void;
  categories: Category[];
  selectedCategory: string | null;
  onCategoryChange: (categoryId: string | null) => void;
  catalogBgColor?: string | null;
}

const SearchAndFilters = ({
  searchQuery,
  onSearchChange,
  vegFilter,
  onVegFilterChange,
  categories,
  selectedCategory,
  onCategoryChange,
  catalogBgColor
}: SearchAndFiltersProps) => {
  return (
    <div className="sticky top-0 z-40 backdrop-blur-sm border-b border-white/10" style={{ backgroundColor: catalogBgColor ? `${catalogBgColor}ee` : 'rgba(0, 22, 53, 0.95)' }}>
      <div className="w-full">
        {/* Search Bar */}
        <div className="px-3 md:px-8 lg:px-12 py-3 md:py-4">
          <div className="max-w-2xl mx-auto relative">
            <Search className="absolute left-3 md:left-4 top-1/2 -translate-y-1/2 h-3.5 w-3.5 md:h-4 md:w-4 text-white/40" />
            <Input
              placeholder="Search productes..."
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              className="pl-9 md:pl-11 pr-8 h-9 md:h-10 bg-white/10 border-white/10 rounded-xl text-xs md:text-sm text-white placeholder:text-white/40 focus-visible:ring-1 focus-visible:ring-primary/50"
            />
            {searchQuery && (
              <button
                onClick={() => onSearchChange("")}
                className="absolute right-3 md:right-4 top-1/2 -translate-y-1/2 text-white/40 hover:text-white transition-colors"
              >
                <X className="h-3.5 w-3.5 md:h-4 md:w-4" />
              </button>
            )}
          </div>
        </div>
        
        {/* Filter Pills */}
        <div className="px-3 md:px-8 lg:px-12 pb-2 md:pb-3">
          <div className="flex gap-1.5 md:gap-2 justify-center">
            <button
              onClick={() => onVegFilterChange("all")}
              className={`px-3 md:px-4 py-1.5 md:py-2 rounded-full text-[10px] md:text-xs font-medium transition-all ${
                vegFilter === "all"
                  ? "bg-primary text-white shadow-glow"
                  : "bg-white/10 border border-white/10 text-white/60 hover:text-white hover:border-primary/50"
              }`}
            >
              All
            </button>
            <button
              onClick={() => onVegFilterChange("veg")}
              className={`px-3 md:px-4 py-1.5 md:py-2 rounded-full text-[10px] md:text-xs font-medium transition-all flex items-center gap-1 md:gap-1.5 ${
                vegFilter === "veg"
                  ? "bg-green-500 text-white shadow-md"
                  : "bg-white/10 border border-white/10 text-white/60 hover:text-white hover:border-green-400"
              }`}
            >
              <span className="w-2 h-2 md:w-2.5 md:h-2.5 rounded-full bg-green-500" />
              Veg
            </button>
            <button
              onClick={() => onVegFilterChange("nonveg")}
              className={`px-3 md:px-4 py-1.5 md:py-2 rounded-full text-[10px] md:text-xs font-medium transition-all flex items-center gap-1 md:gap-1.5 ${
                vegFilter === "nonveg"
                  ? "bg-red-500 text-white shadow-md"
                  : "bg-white/10 border border-white/10 text-white/60 hover:text-white hover:border-red-400"
              }`}
            >
              <span className="w-2 h-2 md:w-2.5 md:h-2.5 rounded-full bg-red-500" />
              Non-Veg
            </button>
          </div>
        </div>
        
        {/* Category Tabs */}
        <div className="border-t border-white/10">
          <div className="px-3 md:px-8 lg:px-12 overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <div className="flex gap-1 md:gap-2 min-w-max py-2 md:py-3 md:flex-wrap md:justify-center">
              <button
                onClick={() => onCategoryChange(null)}
                className={`px-3 md:px-4 py-1.5 md:py-2 text-[10px] md:text-xs font-medium rounded-lg transition-all whitespace-nowrap ${
                  !selectedCategory
                    ? "bg-primary text-white shadow-glow"
                    : "text-white/60 hover:text-white hover:bg-white/10"
                }`}
              >
                All
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => onCategoryChange(cat.id)}
                  className={`px-3 md:px-4 py-1.5 md:py-2 text-[10px] md:text-xs font-medium rounded-lg transition-all whitespace-nowrap ${
                    selectedCategory === cat.id
                      ? "bg-primary text-white shadow-glow"
                      : "text-white/60 hover:text-white hover:bg-white/10"
                  }`}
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

export default SearchAndFilters;
