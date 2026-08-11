import * as React from "react";
import * as DropdownCatalogPrimitive from "@radix-ui/react-dropdown-catalog";
import { Check, ChevronRight, Circle } from "lucide-react";

import { cn } from "@/lib/utils";

const DropdownCatalog = DropdownCatalogPrimitive.Root;

const DropdownCatalogTrigger = DropdownCatalogPrimitive.Trigger;

const DropdownCatalogGroup = DropdownCatalogPrimitive.Group;

const DropdownCatalogPortal = DropdownCatalogPrimitive.Portal;

const DropdownCatalogSub = DropdownCatalogPrimitive.Sub;

const DropdownCatalogRadioGroup = DropdownCatalogPrimitive.RadioGroup;

const DropdownCatalogSubTrigger = React.forwardRef<
  React.ElementRef<typeof DropdownCatalogPrimitive.SubTrigger>,
  React.ComponentPropsWithoutRef<typeof DropdownCatalogPrimitive.SubTrigger> & {
    inset?: boolean;
  }
>(({ className, inset, children, ...props }, ref) => (
  <DropdownCatalogPrimitive.SubTrigger
    ref={ref}
    className={cn(
      "flex cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none data-[state=open]:bg-accent focus:bg-accent",
      inset && "pl-8",
      className,
    )}
    {...props}
  >
    {children}
    <ChevronRight className="ml-auto h-4 w-4" />
  </DropdownCatalogPrimitive.SubTrigger>
));
DropdownCatalogSubTrigger.displayName = DropdownCatalogPrimitive.SubTrigger.displayName;

const DropdownCatalogSubContent = React.forwardRef<
  React.ElementRef<typeof DropdownCatalogPrimitive.SubContent>,
  React.ComponentPropsWithoutRef<typeof DropdownCatalogPrimitive.SubContent>
>(({ className, ...props }, ref) => (
  <DropdownCatalogPrimitive.SubContent
    ref={ref}
    className={cn(
      "z-50 min-w-[8rem] overflow-hidden rounded-md border bg-popover p-1 text-popover-foreground shadow-lg data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2",
      className,
    )}
    {...props}
  />
));
DropdownCatalogSubContent.displayName = DropdownCatalogPrimitive.SubContent.displayName;

const DropdownCatalogContent = React.forwardRef<
  React.ElementRef<typeof DropdownCatalogPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DropdownCatalogPrimitive.Content>
>(({ className, sideOffset = 4, ...props }, ref) => (
  <DropdownCatalogPrimitive.Portal>
    <DropdownCatalogPrimitive.Content
      ref={ref}
      sideOffset={sideOffset}
      className={cn(
        "z-50 min-w-[8rem] overflow-hidden rounded-md border bg-popover p-1 text-popover-foreground shadow-md data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2",
        className,
      )}
      {...props}
    />
  </DropdownCatalogPrimitive.Portal>
));
DropdownCatalogContent.displayName = DropdownCatalogPrimitive.Content.displayName;

const DropdownCatalogItem = React.forwardRef<
  React.ElementRef<typeof DropdownCatalogPrimitive.Item>,
  React.ComponentPropsWithoutRef<typeof DropdownCatalogPrimitive.Item> & {
    inset?: boolean;
  }
>(({ className, inset, ...props }, ref) => (
  <DropdownCatalogPrimitive.Item
    ref={ref}
    className={cn(
      "relative flex cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none transition-colors data-[disabled]:pointer-events-none data-[disabled]:opacity-50 focus:bg-accent focus:text-accent-foreground",
      inset && "pl-8",
      className,
    )}
    {...props}
  />
));
DropdownCatalogItem.displayName = DropdownCatalogPrimitive.Item.displayName;

const DropdownCatalogCheckboxItem = React.forwardRef<
  React.ElementRef<typeof DropdownCatalogPrimitive.CheckboxItem>,
  React.ComponentPropsWithoutRef<typeof DropdownCatalogPrimitive.CheckboxItem>
>(({ className, children, checked, ...props }, ref) => (
  <DropdownCatalogPrimitive.CheckboxItem
    ref={ref}
    className={cn(
      "relative flex cursor-default select-none items-center rounded-sm py-1.5 pl-8 pr-2 text-sm outline-none transition-colors data-[disabled]:pointer-events-none data-[disabled]:opacity-50 focus:bg-accent focus:text-accent-foreground",
      className,
    )}
    checked={checked}
    {...props}
  >
    <span className="absolute left-2 flex h-3.5 w-3.5 items-center justify-center">
      <DropdownCatalogPrimitive.ItemIndicator>
        <Check className="h-4 w-4" />
      </DropdownCatalogPrimitive.ItemIndicator>
    </span>
    {children}
  </DropdownCatalogPrimitive.CheckboxItem>
));
DropdownCatalogCheckboxItem.displayName = DropdownCatalogPrimitive.CheckboxItem.displayName;

const DropdownCatalogRadioItem = React.forwardRef<
  React.ElementRef<typeof DropdownCatalogPrimitive.RadioItem>,
  React.ComponentPropsWithoutRef<typeof DropdownCatalogPrimitive.RadioItem>
>(({ className, children, ...props }, ref) => (
  <DropdownCatalogPrimitive.RadioItem
    ref={ref}
    className={cn(
      "relative flex cursor-default select-none items-center rounded-sm py-1.5 pl-8 pr-2 text-sm outline-none transition-colors data-[disabled]:pointer-events-none data-[disabled]:opacity-50 focus:bg-accent focus:text-accent-foreground",
      className,
    )}
    {...props}
  >
    <span className="absolute left-2 flex h-3.5 w-3.5 items-center justify-center">
      <DropdownCatalogPrimitive.ItemIndicator>
        <Circle className="h-2 w-2 fill-current" />
      </DropdownCatalogPrimitive.ItemIndicator>
    </span>
    {children}
  </DropdownCatalogPrimitive.RadioItem>
));
DropdownCatalogRadioItem.displayName = DropdownCatalogPrimitive.RadioItem.displayName;

const DropdownCatalogLabel = React.forwardRef<
  React.ElementRef<typeof DropdownCatalogPrimitive.Label>,
  React.ComponentPropsWithoutRef<typeof DropdownCatalogPrimitive.Label> & {
    inset?: boolean;
  }
>(({ className, inset, ...props }, ref) => (
  <DropdownCatalogPrimitive.Label
    ref={ref}
    className={cn("px-2 py-1.5 text-sm font-semibold", inset && "pl-8", className)}
    {...props}
  />
));
DropdownCatalogLabel.displayName = DropdownCatalogPrimitive.Label.displayName;

const DropdownCatalogSeparator = React.forwardRef<
  React.ElementRef<typeof DropdownCatalogPrimitive.Separator>,
  React.ComponentPropsWithoutRef<typeof DropdownCatalogPrimitive.Separator>
>(({ className, ...props }, ref) => (
  <DropdownCatalogPrimitive.Separator ref={ref} className={cn("-mx-1 my-1 h-px bg-muted", className)} {...props} />
));
DropdownCatalogSeparator.displayName = DropdownCatalogPrimitive.Separator.displayName;

const DropdownCatalogShortcut = ({ className, ...props }: React.HTMLAttributes<HTMLSpanElement>) => {
  return <span className={cn("ml-auto text-xs tracking-widest opacity-60", className)} {...props} />;
};
DropdownCatalogShortcut.displayName = "DropdownCatalogShortcut";

export {
  DropdownCatalog,
  DropdownCatalogTrigger,
  DropdownCatalogContent,
  DropdownCatalogItem,
  DropdownCatalogCheckboxItem,
  DropdownCatalogRadioItem,
  DropdownCatalogLabel,
  DropdownCatalogSeparator,
  DropdownCatalogShortcut,
  DropdownCatalogGroup,
  DropdownCatalogPortal,
  DropdownCatalogSub,
  DropdownCatalogSubContent,
  DropdownCatalogSubTrigger,
  DropdownCatalogRadioGroup,
};
