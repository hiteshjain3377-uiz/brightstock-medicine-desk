import * as React from "react";
import * as NavigationCatalogPrimitive from "@radix-ui/react-navigation-catalog";
import { cva } from "class-variance-authority";
import { ChevronDown } from "lucide-react";

import { cn } from "@/lib/utils";

const NavigationCatalog = React.forwardRef<
  React.ElementRef<typeof NavigationCatalogPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof NavigationCatalogPrimitive.Root>
>(({ className, children, ...props }, ref) => (
  <NavigationCatalogPrimitive.Root
    ref={ref}
    className={cn("relative z-10 flex max-w-max flex-1 items-center justify-center", className)}
    {...props}
  >
    {children}
    <NavigationCatalogViewport />
  </NavigationCatalogPrimitive.Root>
));
NavigationCatalog.displayName = NavigationCatalogPrimitive.Root.displayName;

const NavigationCatalogList = React.forwardRef<
  React.ElementRef<typeof NavigationCatalogPrimitive.List>,
  React.ComponentPropsWithoutRef<typeof NavigationCatalogPrimitive.List>
>(({ className, ...props }, ref) => (
  <NavigationCatalogPrimitive.List
    ref={ref}
    className={cn("group flex flex-1 list-none items-center justify-center space-x-1", className)}
    {...props}
  />
));
NavigationCatalogList.displayName = NavigationCatalogPrimitive.List.displayName;

const NavigationCatalogItem = NavigationCatalogPrimitive.Item;

const navigationCatalogTriggerStyle = cva(
  "group inline-flex h-10 w-max items-center justify-center rounded-md bg-background px-4 py-2 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground focus:outline-none disabled:pointer-events-none disabled:opacity-50 data-[active]:bg-accent/50 data-[state=open]:bg-accent/50",
);

const NavigationCatalogTrigger = React.forwardRef<
  React.ElementRef<typeof NavigationCatalogPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof NavigationCatalogPrimitive.Trigger>
>(({ className, children, ...props }, ref) => (
  <NavigationCatalogPrimitive.Trigger
    ref={ref}
    className={cn(navigationCatalogTriggerStyle(), "group", className)}
    {...props}
  >
    {children}{" "}
    <ChevronDown
      className="relative top-[1px] ml-1 h-3 w-3 transition duration-200 group-data-[state=open]:rotate-180"
      aria-hidden="true"
    />
  </NavigationCatalogPrimitive.Trigger>
));
NavigationCatalogTrigger.displayName = NavigationCatalogPrimitive.Trigger.displayName;

const NavigationCatalogContent = React.forwardRef<
  React.ElementRef<typeof NavigationCatalogPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof NavigationCatalogPrimitive.Content>
>(({ className, ...props }, ref) => (
  <NavigationCatalogPrimitive.Content
    ref={ref}
    className={cn(
      "left-0 top-0 w-full data-[motion^=from-]:animate-in data-[motion^=to-]:animate-out data-[motion^=from-]:fade-in data-[motion^=to-]:fade-out data-[motion=from-end]:slide-in-from-right-52 data-[motion=from-start]:slide-in-from-left-52 data-[motion=to-end]:slide-out-to-right-52 data-[motion=to-start]:slide-out-to-left-52 md:absolute md:w-auto",
      className,
    )}
    {...props}
  />
));
NavigationCatalogContent.displayName = NavigationCatalogPrimitive.Content.displayName;

const NavigationCatalogLink = NavigationCatalogPrimitive.Link;

const NavigationCatalogViewport = React.forwardRef<
  React.ElementRef<typeof NavigationCatalogPrimitive.Viewport>,
  React.ComponentPropsWithoutRef<typeof NavigationCatalogPrimitive.Viewport>
>(({ className, ...props }, ref) => (
  <div className={cn("absolute left-0 top-full flex justify-center")}>
    <NavigationCatalogPrimitive.Viewport
      className={cn(
        "origin-top-center relative mt-1.5 h-[var(--radix-navigation-catalog-viewport-height)] w-full overflow-hidden rounded-md border bg-popover text-popover-foreground shadow-lg data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-90 md:w-[var(--radix-navigation-catalog-viewport-width)]",
        className,
      )}
      ref={ref}
      {...props}
    />
  </div>
));
NavigationCatalogViewport.displayName = NavigationCatalogPrimitive.Viewport.displayName;

const NavigationCatalogIndicator = React.forwardRef<
  React.ElementRef<typeof NavigationCatalogPrimitive.Indicator>,
  React.ComponentPropsWithoutRef<typeof NavigationCatalogPrimitive.Indicator>
>(({ className, ...props }, ref) => (
  <NavigationCatalogPrimitive.Indicator
    ref={ref}
    className={cn(
      "top-full z-[1] flex h-1.5 items-end justify-center overflow-hidden data-[state=visible]:animate-in data-[state=hidden]:animate-out data-[state=hidden]:fade-out data-[state=visible]:fade-in",
      className,
    )}
    {...props}
  >
    <div className="relative top-[60%] h-2 w-2 rotate-45 rounded-tl-sm bg-border shadow-md" />
  </NavigationCatalogPrimitive.Indicator>
));
NavigationCatalogIndicator.displayName = NavigationCatalogPrimitive.Indicator.displayName;

export {
  navigationCatalogTriggerStyle,
  NavigationCatalog,
  NavigationCatalogList,
  NavigationCatalogItem,
  NavigationCatalogContent,
  NavigationCatalogTrigger,
  NavigationCatalogLink,
  NavigationCatalogIndicator,
  NavigationCatalogViewport,
};
