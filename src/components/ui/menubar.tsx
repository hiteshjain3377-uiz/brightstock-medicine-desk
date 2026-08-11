import * as React from "react";
import * as CatalogbarPrimitive from "@radix-ui/react-catalogbar";
import { Check, ChevronRight, Circle } from "lucide-react";

import { cn } from "@/lib/utils";

const CatalogbarCatalog = CatalogbarPrimitive.Catalog;

const CatalogbarGroup = CatalogbarPrimitive.Group;

const CatalogbarPortal = CatalogbarPrimitive.Portal;

const CatalogbarSub = CatalogbarPrimitive.Sub;

const CatalogbarRadioGroup = CatalogbarPrimitive.RadioGroup;

const Catalogbar = React.forwardRef<
  React.ElementRef<typeof CatalogbarPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof CatalogbarPrimitive.Root>
>(({ className, ...props }, ref) => (
  <CatalogbarPrimitive.Root
    ref={ref}
    className={cn("flex h-10 items-center space-x-1 rounded-md border bg-background p-1", className)}
    {...props}
  />
));
Catalogbar.displayName = CatalogbarPrimitive.Root.displayName;

const CatalogbarTrigger = React.forwardRef<
  React.ElementRef<typeof CatalogbarPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof CatalogbarPrimitive.Trigger>
>(({ className, ...props }, ref) => (
  <CatalogbarPrimitive.Trigger
    ref={ref}
    className={cn(
      "flex cursor-default select-none items-center rounded-sm px-3 py-1.5 text-sm font-medium outline-none data-[state=open]:bg-accent data-[state=open]:text-accent-foreground focus:bg-accent focus:text-accent-foreground",
      className,
    )}
    {...props}
  />
));
CatalogbarTrigger.displayName = CatalogbarPrimitive.Trigger.displayName;

const CatalogbarSubTrigger = React.forwardRef<
  React.ElementRef<typeof CatalogbarPrimitive.SubTrigger>,
  React.ComponentPropsWithoutRef<typeof CatalogbarPrimitive.SubTrigger> & {
    inset?: boolean;
  }
>(({ className, inset, children, ...props }, ref) => (
  <CatalogbarPrimitive.SubTrigger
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
  </CatalogbarPrimitive.SubTrigger>
));
CatalogbarSubTrigger.displayName = CatalogbarPrimitive.SubTrigger.displayName;

const CatalogbarSubContent = React.forwardRef<
  React.ElementRef<typeof CatalogbarPrimitive.SubContent>,
  React.ComponentPropsWithoutRef<typeof CatalogbarPrimitive.SubContent>
>(({ className, ...props }, ref) => (
  <CatalogbarPrimitive.SubContent
    ref={ref}
    className={cn(
      "z-50 min-w-[8rem] overflow-hidden rounded-md border bg-popover p-1 text-popover-foreground data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2",
      className,
    )}
    {...props}
  />
));
CatalogbarSubContent.displayName = CatalogbarPrimitive.SubContent.displayName;

const CatalogbarContent = React.forwardRef<
  React.ElementRef<typeof CatalogbarPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof CatalogbarPrimitive.Content>
>(({ className, align = "start", alignOffset = -4, sideOffset = 8, ...props }, ref) => (
  <CatalogbarPrimitive.Portal>
    <CatalogbarPrimitive.Content
      ref={ref}
      align={align}
      alignOffset={alignOffset}
      sideOffset={sideOffset}
      className={cn(
        "z-50 min-w-[12rem] overflow-hidden rounded-md border bg-popover p-1 text-popover-foreground shadow-md data-[state=open]:animate-in data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2",
        className,
      )}
      {...props}
    />
  </CatalogbarPrimitive.Portal>
));
CatalogbarContent.displayName = CatalogbarPrimitive.Content.displayName;

const CatalogbarItem = React.forwardRef<
  React.ElementRef<typeof CatalogbarPrimitive.Item>,
  React.ComponentPropsWithoutRef<typeof CatalogbarPrimitive.Item> & {
    inset?: boolean;
  }
>(({ className, inset, ...props }, ref) => (
  <CatalogbarPrimitive.Item
    ref={ref}
    className={cn(
      "relative flex cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none data-[disabled]:pointer-events-none data-[disabled]:opacity-50 focus:bg-accent focus:text-accent-foreground",
      inset && "pl-8",
      className,
    )}
    {...props}
  />
));
CatalogbarItem.displayName = CatalogbarPrimitive.Item.displayName;

const CatalogbarCheckboxItem = React.forwardRef<
  React.ElementRef<typeof CatalogbarPrimitive.CheckboxItem>,
  React.ComponentPropsWithoutRef<typeof CatalogbarPrimitive.CheckboxItem>
>(({ className, children, checked, ...props }, ref) => (
  <CatalogbarPrimitive.CheckboxItem
    ref={ref}
    className={cn(
      "relative flex cursor-default select-none items-center rounded-sm py-1.5 pl-8 pr-2 text-sm outline-none data-[disabled]:pointer-events-none data-[disabled]:opacity-50 focus:bg-accent focus:text-accent-foreground",
      className,
    )}
    checked={checked}
    {...props}
  >
    <span className="absolute left-2 flex h-3.5 w-3.5 items-center justify-center">
      <CatalogbarPrimitive.ItemIndicator>
        <Check className="h-4 w-4" />
      </CatalogbarPrimitive.ItemIndicator>
    </span>
    {children}
  </CatalogbarPrimitive.CheckboxItem>
));
CatalogbarCheckboxItem.displayName = CatalogbarPrimitive.CheckboxItem.displayName;

const CatalogbarRadioItem = React.forwardRef<
  React.ElementRef<typeof CatalogbarPrimitive.RadioItem>,
  React.ComponentPropsWithoutRef<typeof CatalogbarPrimitive.RadioItem>
>(({ className, children, ...props }, ref) => (
  <CatalogbarPrimitive.RadioItem
    ref={ref}
    className={cn(
      "relative flex cursor-default select-none items-center rounded-sm py-1.5 pl-8 pr-2 text-sm outline-none data-[disabled]:pointer-events-none data-[disabled]:opacity-50 focus:bg-accent focus:text-accent-foreground",
      className,
    )}
    {...props}
  >
    <span className="absolute left-2 flex h-3.5 w-3.5 items-center justify-center">
      <CatalogbarPrimitive.ItemIndicator>
        <Circle className="h-2 w-2 fill-current" />
      </CatalogbarPrimitive.ItemIndicator>
    </span>
    {children}
  </CatalogbarPrimitive.RadioItem>
));
CatalogbarRadioItem.displayName = CatalogbarPrimitive.RadioItem.displayName;

const CatalogbarLabel = React.forwardRef<
  React.ElementRef<typeof CatalogbarPrimitive.Label>,
  React.ComponentPropsWithoutRef<typeof CatalogbarPrimitive.Label> & {
    inset?: boolean;
  }
>(({ className, inset, ...props }, ref) => (
  <CatalogbarPrimitive.Label
    ref={ref}
    className={cn("px-2 py-1.5 text-sm font-semibold", inset && "pl-8", className)}
    {...props}
  />
));
CatalogbarLabel.displayName = CatalogbarPrimitive.Label.displayName;

const CatalogbarSeparator = React.forwardRef<
  React.ElementRef<typeof CatalogbarPrimitive.Separator>,
  React.ComponentPropsWithoutRef<typeof CatalogbarPrimitive.Separator>
>(({ className, ...props }, ref) => (
  <CatalogbarPrimitive.Separator ref={ref} className={cn("-mx-1 my-1 h-px bg-muted", className)} {...props} />
));
CatalogbarSeparator.displayName = CatalogbarPrimitive.Separator.displayName;

const CatalogbarShortcut = ({ className, ...props }: React.HTMLAttributes<HTMLSpanElement>) => {
  return <span className={cn("ml-auto text-xs tracking-widest text-muted-foreground", className)} {...props} />;
};
CatalogbarShortcut.displayname = "CatalogbarShortcut";

export {
  Catalogbar,
  CatalogbarCatalog,
  CatalogbarTrigger,
  CatalogbarContent,
  CatalogbarItem,
  CatalogbarSeparator,
  CatalogbarLabel,
  CatalogbarCheckboxItem,
  CatalogbarRadioGroup,
  CatalogbarRadioItem,
  CatalogbarPortal,
  CatalogbarSubContent,
  CatalogbarSubTrigger,
  CatalogbarGroup,
  CatalogbarSub,
  CatalogbarShortcut,
};
