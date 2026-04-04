export const formatSoftwareLabel = (value?: string | null) => {
  if (!value) return "";

  return value
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((segment) => {
      if (segment.length <= 3) return segment.toUpperCase();
      return segment.charAt(0).toUpperCase() + segment.slice(1);
    })
    .join(" ");
};