// Shared pill-style tab classes, matching the status tabs on the Bills page.
// Colors come from theme tokens (bg-primary = medico #efefef), so changing the
// palette only needs to happen in the global stylesheet.
export const PILL_TABS_LIST =
  "flex h-auto w-full flex-wrap justify-start gap-1 rounded-2xl border bg-background p-1.5 text-foreground";

export const PILL_TAB_TRIGGER =
  "min-w-fit flex-1 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold text-foreground data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-none sm:text-sm";
