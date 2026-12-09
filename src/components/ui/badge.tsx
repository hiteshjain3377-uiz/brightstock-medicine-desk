import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
  {
    variants: {
      variant: {
        default:
          "border-gray-300 bg-gray-200 text-gray-800 hover:bg-gray-300 dark:border-white/15 dark:bg-white/10 dark:text-gray-100 dark:hover:bg-white/15",
        secondary:
          "border-gray-200 bg-gray-100 text-gray-700 hover:bg-gray-200 dark:border-white/10 dark:bg-white/[0.07] dark:text-gray-200 dark:hover:bg-white/10",
        destructive:
          "border-gray-300 bg-gray-200 text-gray-800 hover:bg-gray-300 dark:border-white/15 dark:bg-white/10 dark:text-gray-100 dark:hover:bg-white/15",
        outline: "border-gray-300 bg-transparent text-gray-700 dark:border-white/20 dark:text-gray-300",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof badgeVariants> {}

// Colour utilities passed in by individual screens (green, red, bg-primary, text-white...) are dropped
// so every badge keeps the gray look. Sizes (text-xs, text-[10px], border-t, ring-2...) are kept.
const COLOR_CLASS = /^(hover:)?(bg|text|border|ring|from|to|via)-(?!(xs|sm|base|lg|xl|2xl|3xl|\d|t|b|l|r|x|y|s|e|\[\d))/;

function neutralClassName(className?: string) {
  return className
    ?.split(/\s+/)
    .filter((c) => c && !COLOR_CLASS.test(c))
    .join(" ");
}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), neutralClassName(className))} {...props} />;
}

export { Badge, badgeVariants };
