import { useState, useRef, useEffect } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { X } from "lucide-react";

interface PairingAutocompleteProps {
  value: string;
  onChange: (value: string) => void;
  allItemNames: string[];
  currentItemName?: string;
  placeholder?: string;
}

const PairingAutocomplete = ({
  value,
  onChange,
  allItemNames,
  currentItemName,
  placeholder = "e.g., Coke, Fries — leave empty for auto",
}: PairingAutocompleteProps) => {
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [filteredSuggestions, setFilteredSuggestions] = useState<string[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);

  // Get the current "active" token (the text after the last comma)
  const getActiveToken = () => {
    const parts = value.split(",");
    return parts[parts.length - 1].trim();
  };

  // Get already-selected names
  const getSelectedNames = () => {
    return value
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
  };

  useEffect(() => {
    const token = getActiveToken().toLowerCase();
    if (!token) {
      setFilteredSuggestions([]);
      setShowSuggestions(false);
      return;
    }

    const selected = getSelectedNames();
    const matches = allItemNames.filter(
      (name) =>
        name.toLowerCase().includes(token) &&
        name.toLowerCase() !== (currentItemName || "").toLowerCase() &&
        !selected.includes(name.toLowerCase())
    );
    setFilteredSuggestions(matches.slice(0, 6));
    setShowSuggestions(matches.length > 0);
  }, [value, allItemNames, currentItemName]);

  // Close on click outside
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const selectSuggestion = (name: string) => {
    const parts = value.split(",").map((s) => s.trim()).filter(Boolean);
    parts[parts.length - 1] = name; // replace active token
    onChange(parts.join(", ") + ", ");
    setShowSuggestions(false);
  };

  // Show selected pairings as badges
  const selectedPairings = value
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const removePairing = (index: number) => {
    const parts = value.split(",").map((s) => s.trim()).filter(Boolean);
    parts.splice(index, 1);
    onChange(parts.length > 0 ? parts.join(", ") : "");
  };

  return (
    <div ref={containerRef} className="relative">
      <Label>Recommended Pairings (comma-separated)</Label>

      {/* Selected badges */}
      {selectedPairings.length > 0 && (
        <div className="flex flex-wrap gap-1 mt-1 mb-1.5">
          {selectedPairings.map((p, i) => (
            <Badge
              key={i}
              variant="secondary"
              className="text-xs gap-1 cursor-pointer hover:bg-destructive/20"
              onClick={() => removePairing(i)}
            >
              {p}
              <X className="w-3 h-3" />
            </Badge>
          ))}
        </div>
      )}

      <Input
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => {
          const token = getActiveToken().toLowerCase();
          if (token && filteredSuggestions.length > 0) setShowSuggestions(true);
        }}
      />

      {/* Dropdown suggestions */}
      {showSuggestions && (
        <div className="absolute z-50 w-full mt-1 max-h-40 overflow-y-auto bg-popover border border-border rounded-lg shadow-lg">
          {filteredSuggestions.map((name) => (
            <button
              key={name}
              type="button"
              className="w-full text-left px-3 py-2 text-sm hover:bg-accent hover:text-accent-foreground transition-colors"
              onMouseDown={(e) => {
                e.preventDefault();
                selectSuggestion(name);
              }}
            >
              {name}
            </button>
          ))}
        </div>
      )}

      <p className="text-xs text-muted-foreground mt-1">
        Leave empty to auto-suggest based on similar items
      </p>
    </div>
  );
};

export default PairingAutocomplete;
