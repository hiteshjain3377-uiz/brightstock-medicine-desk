import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { 
  HelpCircle, X, ChevronRight, ChevronLeft, 
  FolderPlus, Plus, Pencil, Eye, Check, 
  UtensilsCrossed, ListPlus, Settings2, QrCode
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const steps = [
  {
    title: "Step 1: Create a Category",
    description: "Start by creating a category (e.g., \"Starters\", \"Beverages\", \"Main Course\"). Click the \"Add Category\" button at the top of the page.",
    icon: FolderPlus,
    tip: "Categories help organize your menu. Customers will browse items by category.",
    color: "bg-blue-500/10 text-blue-600",
  },
  {
    title: "Step 2: Add a Menu Item",
    description: "Click the \"+\" button next to a category, or use the \"Add Item\" button. Fill in the item name, price, and description.",
    icon: Plus,
    tip: "You can mark items as Vegetarian or Bestseller to highlight them on your digital menu.",
    color: "bg-green-500/10 text-green-600",
  },
  {
    title: "Step 3: Add Variants & Add-ons",
    description: "After creating an item, click \"Edit\" → scroll to Variants/Add-ons section. Add size options (Small, Medium, Large) or extras (Extra Cheese, etc.).",
    icon: ListPlus,
    tip: "Variants change the base price. Add-ons are optional extras customers can choose.",
    color: "bg-purple-500/10 text-purple-600",
  },
  {
    title: "Step 4: Manage Availability",
    description: "Use the toggle switch next to each item to mark it as available or unavailable. Out-of-stock items will be hidden from the digital menu.",
    icon: Settings2,
    tip: "You can also set stock quantities for automatic tracking.",
    color: "bg-orange-500/10 text-orange-600",
  },
  {
    title: "Step 5: Preview on Digital Menu",
    description: "Go to the \"QR Menu\" tab in the sidebar to see your live digital menu. Share the QR code with customers!",
    icon: QrCode,
    tip: "Customize your menu theme and colors in Settings → Menu Appearance.",
    color: "bg-pink-500/10 text-pink-600",
  },
];

export const MenuGuide = () => {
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
        How to Add Items
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg p-0 overflow-hidden">
          <DialogHeader className="p-6 pb-0">
            <DialogTitle className="text-lg">Menu Setup Guide</DialogTitle>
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
                {step.description}
              </p>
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
