import { Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getCatalogThemePalette } from "@/lib/catalog-theme-palette";

interface FloatingActionsProps {
  contactNumber: string | null;
  theme?: string | null;
}

const FloatingActions = ({ contactNumber, theme }: FloatingActionsProps) => {
  if (!contactNumber) return null;

  // Always derive button colors from the active catalog theme so the call
  // button matches the rest of the catalog (no more hard-coded red).
  const palette = getCatalogThemePalette(theme);
  const isComic = palette.key === "comic";

  const style: React.CSSProperties = {
    backgroundColor: palette.primary,
    color: palette.primaryFg,
    boxShadow: isComic
      ? "3px 3px 0px #000"
      : `0 4px 20px ${palette.primary}4D, 0 2px 8px rgba(0,0,0,0.15)`,
    border: isComic ? "3px solid #000" : undefined,
  };

  return (
    <div className="fixed bottom-8 right-4 z-50">
      <a href={`tel:${contactNumber}`} aria-label="Call store">
        <Button
          size="icon"
          className="h-14 w-14 rounded-full hover:opacity-90 transition-opacity"
          style={style}
        >
          <Phone className="h-5 w-5" />
        </Button>
      </a>
    </div>
  );
};

export default FloatingActions;
