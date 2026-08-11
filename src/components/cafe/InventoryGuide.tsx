import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  HelpCircle, ChevronRight, ChevronLeft, Check,
  Package, Plus, Search, Edit2, AlertTriangle,
  Upload
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const steps = [
  {
    title: "Step 1: View Your Inventory",
    description: "Go to the **Inventory** tab in the sidebar. You'll see all your catalog items with their stock levels, prices, and availability status in a table view.",
    icon: Package,
    tip: "Items are pulled from your Catalog. Add items in Catalog Management first, then manage stock here.",
    color: "bg-blue-500/10 text-blue-600",
    image: "/guide/inventory-step-1.png",
  },
  {
    title: "Step 2: Add a New Item",
    description: "Click the **\"+ Add Item\"** button at the top. Fill in the item name, category, price, cost price, stock quantity, and other details like veg/non-veg and bestseller tags.",
    icon: Plus,
    tip: "Set the stock quantity to enable automatic stock tracking. Leave it empty if you don't want to track stock for that item.",
    color: "bg-green-500/10 text-green-600",
    image: "/guide/inventory-step-2.png",
  },
  {
    title: "Step 3: Update Stock Levels",
    description: "Click the **stock number** next to any item to edit it inline. Type the new quantity and press Enter or click Save. Stock auto-deducts when orders are placed.",
    icon: Edit2,
    tip: "Items automatically become unavailable when stock reaches 0, and won't show on the digital catalog.",
    color: "bg-purple-500/10 text-purple-600",
    image: "/guide/inventory-step-3.png",
  },
  {
    title: "Step 4: Search & Filter",
    description: "Use the **search bar** to find items by name. Filter by **category** or **stock status** (All, Low Stock ≤5, Out of Stock, In Stock) to quickly find what needs attention.",
    icon: Search,
    tip: "The summary cards at the top show total items, low stock count, and out-of-stock count at a glance.",
    color: "bg-orange-500/10 text-orange-600",
    image: "/guide/inventory-step-4.png",
  },
  {
    title: "Step 5: Monitor Low Stock Alerts",
    description: "Items with stock **≤ 5** are flagged as \"Low Stock\" with a yellow badge. Items at **0** show as \"Out of Stock\" in red. Check these regularly to avoid running out.",
    icon: AlertTriangle,
    tip: "Ask the Store Assistant \"Show low stock alerts\" to get a quick summary anytime!",
    color: "bg-red-500/10 text-red-600",
    image: "/guide/inventory-step-5.png",
  },
  {
    title: "Step 6: Bulk Upload via Excel",
    description: "Click the **Upload** button to import inventory from an Excel file (.xlsx). You can also **Download** your current inventory as an Excel file for backup or editing offline.",
    icon: Upload,
    tip: "Download the template first, fill it in, then upload — this ensures the format is correct.",
    color: "bg-teal-500/10 text-teal-600",
    image: "/guide/inventory-step-6.png",
  },
];

export const InventoryGuide = () => {
  const [open, setOpen] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);

  const step = steps[currentStep];
  const Icon = step.icon;

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        onClick={() => { setOpen(true); setCurrentStep(0); }}
        className="gap-2"
      >
        <HelpCircle className="w-4 h-4" />
        How to Manage Inventory
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg p-0 overflow-hidden max-h-[90vh] overflow-y-auto">
          <DialogHeader className="p-6 pb-0">
            <DialogTitle className="text-lg">Inventory Guide</DialogTitle>
          </DialogHeader>

          {/* Progress bar */}
          <div className="px-6 pt-2">
            <div className="flex gap-1.5">
              {steps.map((_, i) => (
                <div
                  key={i}
                  className={cn(
                    "h-1.5 rounded-full flex-1 transition-all duration-300",
                    i <= currentStep ? "bg-primary" : "bg-muted"
                  )}
                />
              ))}
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              Step {currentStep + 1} of {steps.length}
            </p>
          </div>

          {/* Step content */}
          <div className="px-6 py-4 space-y-4 animate-fade-in" key={currentStep}>
            <div className={cn("w-14 h-14 rounded-2xl flex items-center justify-center", step.color)}>
              <Icon className="w-7 h-7" />
            </div>

            <div>
              <h3 className="font-semibold text-base">{step.title}</h3>
              <p className="text-sm text-muted-foreground mt-1.5 leading-relaxed">
                {step.description.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
                  part.startsWith("**") && part.endsWith("**") ? (
                    <strong key={i} className="text-foreground">{part.slice(2, -2)}</strong>
                  ) : (
                    <span key={i}>{part}</span>
                  )
                )}
              </p>
            </div>

            {/* Screenshot */}
            <div className="rounded-lg border border-border overflow-hidden bg-muted/20">
              <img
                src={step.image}
                alt={step.title}
                className="w-full h-auto"
                loading="lazy"
              />
            </div>

            <Card className="bg-muted/50 border-dashed p-3">
              <p className="text-xs text-muted-foreground">
                <span className="font-medium text-foreground">💡 Tip:</span>{" "}
                {step.tip}
              </p>
            </Card>
          </div>

          {/* Navigation */}
          <div className="flex items-center justify-between p-6 pt-2 border-t border-border">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setCurrentStep(Math.max(0, currentStep - 1))}
              disabled={currentStep === 0}
              className="gap-1"
            >
              <ChevronLeft className="w-4 h-4" />
              Back
            </Button>

            {currentStep < steps.length - 1 ? (
              <Button
                size="sm"
                onClick={() => setCurrentStep(currentStep + 1)}
                className="gap-1"
              >
                Next
                <ChevronRight className="w-4 h-4" />
              </Button>
            ) : (
              <Button
                size="sm"
                onClick={() => setOpen(false)}
                className="gap-1"
              >
                <Check className="w-4 h-4" />
                Got it!
              </Button>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};
