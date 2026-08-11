import * as React from "react";
import * as ContextCatalogPrimitive from "@radix-ui/react-context-catalog";
import { Check, ChevronRight, Circle } from "lucide-react";

import { cn } from "@/lib/utils";

const ContextCatalog = ContextCatalogPrimitive.Root;

const ContextCatalogTrigger = ContextCatalogPrimitive.Trigger;

const ContextCatalogGroup = ContextCatalogPrimitive.Group;

const ContextCatalogPortal = ContextCatalogPrimitive.Portal;

const ContextCatalogSub = ContextCatalogPrimitive.Sub;

const ContextCatalogRadioGroup = ContextCatalogPrimitive.RadioGroup;

const ContextCatalogSubTrigger = React.forwardRef<
  React.ElementRef<typeof ContextCatalogPrimitive.SubTrigger>,
  React.ComponentPropsWithoutRef<typeof ContextCatalogPrimitive.SubTrigger> & {
    inset?: boolean;
  }
>(({ className, inset, children, ...props }, ref) => (
  <ContextCatalogPrimitive.SubTrigger
    ref={ref}
    className={cn(
      "flex cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none data-[state=open]:bg-accent data-[state=open]:text-accent-foreground focus:bg-accent focus:text-accent-foreground",
      inset && "pl-8",
      className,
    )}
    {...props}
  >
    {children}
    <ChevronRight className="ml-auto h-4 w-4" />
  </ContextCatalogPrimitive.SubTrigger>
));
ContextCatalogSubTrigger.displayName = ContextCatalogPrimitive.SubTrigger.displayName;

const ContextCatalogSubContent = React.forwardRef<
  React.ElementRef<typeof ContextCatalogPrimitive.SubContent>,
  React.ComponentPropsWithoutRef<typeof ContextCatalogPrimitive.SubContent>
>(({ className, ...props }, ref) => (
  <ContextCatalogPrimitive.SubContent
    ref={ref}
    className={cn(
      "z-50 min-w-[8rem] overflow-hidden rounded-md border bg-popover p-1 text-popover-foreground shadow-md data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2",
      className,
    )}
    {...props}
  />
));
ContextCatalogSubContent.displayName = ContextCatalogPrimitive.SubContent.displayName;

const ContextCatalogContent = React.forwardRef<
  React.ElementRef<typeof ContextCatalogPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof ContextCatalogPrimitive.Content>
>(({ className, ...props }, ref) => (
  <ContextCatalogPrimitive.Portal>
    <ContextCatalogPrimitive.Content
      ref={ref}
      className={cn(
        "z-50 min-w-[8rem] overflow-hidden rounded-md border bg-popover p-1 text-popover-foreground shadow-md animate-in fade-in-80 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2",
        className,
      )}
      {...props}
    />
  </ContextCatalogPrimitive.Portal>
));
ContextCatalogContent.displayName = ContextCatalogPrimitive.Content.displayName;

const ContextCatalogItem = React.forwardRef<
  React.ElementRef<typeof ContextCatalogPrimitive.Item>,
  React.ComponentPropsWithoutRef<typeof ContextCatalogPrimitive.Item> & {
    inset?: boolean;
  }
>(({ className, inset, ...props }, ref) => (
  <ContextCatalogPrimitive.Item
    ref={ref}
    className={cn(
      "relative flex cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none data-[disabled]:pointer-events-none data-[disabled]:opacity-50 focus:bg-accent focus:text-accent-foreground",
      inset && "pl-8",
      className,
    )}
    {...props}
  />
));
ContextCatalogItem.displayName = ContextCatalogPrimitive.Item.displayName;

const ContextCatalogCheckboxItem = React.forwardRef<
  React.ElementRef<typeof ContextCatalogPrimitive.CheckboxItem>,
  React.ComponentPropsWithoutRef<typeof ContextCatalogPrimitive.CheckboxItem>
>(({ className, children, checked, ...props }, ref) => (
  <ContextCatalogPrimitive.CheckboxItem
    ref={ref}
    className={cn(
      "relative flex cursor-default select-none items-center rounded-sm py-1.5 pl-8 pr-2 text-sm outline-none data-[disabled]:pointer-events-none data-[disabled]:opacity-50 focus:bg-accent focus:text-accent-foreground",
      className,
    )}
    checked={checked}
    {...props}
  >
    <span className="absolute left-2 flex h-3.5 w-3.5 items-center justify-center">
      <ContextCatalogPrimitive.ItemIndicator>
        <Check className="h-4 w-4" />
      </ContextCatalogPrimitive.ItemIndicator>
    </span>
    {children}
  </ContextCatalogPrimitive.CheckboxItem>
));
ContextCatalogCheckboxItem.displayName = ContextCatalogPrimitive.CheckboxItem.displayName;

const ContextCatalogRadioItem = React.forwardRef<
  React.ElementRef<typeof ContextCatalogPrimitive.RadioItem>,
  React.ComponentPropsWithoutRef<typeof ContextCatalogPrimitive.RadioItem>
>(({ className, children, ...props }, ref) => (
  <ContextCatalogPrimitive.RadioItem
    ref={ref}
    className={cn(
      "relative flex cursor-default select-none items-center rounded-sm py-1.5 pl-8 pr-2 text-sm outline-none data-[disabled]:pointer-events-none data-[disabled]:opacity-50 focus:bg-accent focus:text-accent-foreground",
      className,
    )}
    {...props}
  >
    <span className="absolute left-2 flex h-3.5 w-3.5 items-center justify-center">
      <ContextCatalogPrimitive.ItemIndicator>
        <Circle className="h-2 w-2 fill-current" />
      </ContextCatalogPrimitive.ItemIndicator>
    </span>
    {children}
  </ContextCatalogPrimitive.RadioItem>
));
ContextCatalogRadioItem.displayName = ContextCatalogPrimitive.RadioItem.displayName;

const ContextCatalogLabel = React.forwardRef<
  React.ElementRef<typeof ContextCatalogPrimitive.Label>,
  React.ComponentPropsWithoutRef<typeof ContextCatalogPrimitive.Label> & {
    inset?: boolean;
  }
>(({ className, inset, ...props }, ref) => (
  <ContextCatalogPrimitive.Label
    ref={ref}
    className={cn("px-2 py-1.5 text-sm font-semibold text-foreground", inset && "pl-8", className)}
    {...props}
  />
));
ContextCatalogLabel.displayName = ContextCatalogPrimitive.Label.displayName;

const ContextCatalogSeparator = React.forwardRef<
  React.ElementRef<typeof ContextCatalogPrimitive.Separator>,
  React.ComponentPropsWithoutRef<typeof ContextCatalogPrimitive.Separator>
>(({ className, ...props }, ref) => (
  <ContextCatalogPrimitive.Separator ref={ref} className={cn("-mx-1 my-1 h-px bg-border", className)} {...props} />
));
ContextCatalogSeparator.displayName = ContextCatalogPrimitive.Separator.displayName;

const ContextCatalogShortcut = ({ className, ...props }: React.HTMLAttributes<HTMLSpanElement>) => {
  return <span className={cn("ml-auto text-xs tracking-widest text-muted-foreground", className)} {...props} />;
};
ContextCatalogShortcut.displayName = "ContextCatalogShortcut";

export {
  ContextCatalog,
  ContextCatalogTrigger,
  ContextCatalogContent,
  ContextCatalogItem,
  ContextCatalogCheckboxItem,
  ContextCatalogRadioItem,
  ContextCatalogLabel,
  ContextCatalogSeparator,
  ContextCatalogShortcut,
  ContextCatalogGroup,
  ContextCatalogPortal,
  ContextCatalogSub,
  ContextCatalogSubContent,
  ContextCatalogSubTrigger,
  ContextCatalogRadioGroup,
};
