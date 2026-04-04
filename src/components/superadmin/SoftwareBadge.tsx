import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { formatSoftwareLabel } from "@/lib/software-label";
import { useSoftwareColors } from "@/hooks/useSoftwareColors";

interface SoftwareBadgeProps {
  slug?: string | null;
  className?: string;
}

export const SoftwareBadge = ({ slug, className }: SoftwareBadgeProps) => {
  const { getColor } = useSoftwareColors();

  if (!slug) return null;

  const brandColor = getColor(slug);
  const label = formatSoftwareLabel(slug);

  return (
    <Badge
      variant="outline"
      className={cn("text-[10px] py-0 px-1.5 font-semibold border", className)}
      style={{
        backgroundColor: `${brandColor}20`,
        color: brandColor,
        borderColor: `${brandColor}50`,
      }}
    >
      {label}
    </Badge>
  );
};
