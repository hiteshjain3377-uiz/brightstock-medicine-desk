import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  HelpCircle, ChevronRight, ChevronLeft, Check,
  FolderPlus, Plus, ListPlus, Settings2, QrCode, PlayCircle, BookOpen
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";

const steps = [
  {
    title: "Step 1: Create a Category",
    description: "Start by creating a category like **\"Starters\"**, **\"Beverages\"**, or **\"Main Course\"**. Click the **\"+ Add Category\"** button at the top of the Catalog page.",
    icon: FolderPlus,
    tip: "Categories help organize your catalog. Customers will browse items by category on the digital catalog.",
    color: "bg-blue-500/10 text-blue-600",
    image: "/guide/catalog-step-1.png",
  },
  {
    title: "Step 2: Add a Catalog Item",
    description: "Click the **\"+\"** button next to a category, or use the **\"Add Item\"** button at the top. Fill in the **item name**, **price**, and **description** in the dialog.",
    icon: Plus,
    tip: "You can mark items as Vegetarian or Bestseller to highlight them on your digital catalog.",
    color: "bg-green-500/10 text-green-600",
    image: "/guide/catalog-step-2.png",
  },
  {
    title: "Step 3: Add Variants & Add-ons",
    description: "After creating an item, click **\"Edit\"** → scroll to the **Variants/Add-ons** section. Add size options (Small, Medium, Large) or extras (Extra Cheese, etc.).",
    icon: ListPlus,
    tip: "Variants change the base price. Add-ons are optional extras customers can choose at checkout.",
    color: "bg-purple-500/10 text-purple-600",
    image: "/guide/catalog-step-3.png",
  },
  {
    title: "Step 4: Manage Availability",
    description: "Use the **toggle switch** next to each item to mark it as available or unavailable. Out-of-stock items will be hidden from the digital catalog automatically.",
    icon: Settings2,
    tip: "You can also set stock quantities in the Inventory tab for automatic stock tracking.",
    color: "bg-orange-500/10 text-orange-600",
    image: "/guide/catalog-step-4.png",
  },
  {
    title: "Step 5: Preview on Digital Catalog",
    description: "Go to the **\"QR Catalog\"** tab in the sidebar to see your live digital catalog. **Share the QR code** with customers so they can browse and order!",
    icon: QrCode,
    tip: "Customize your catalog theme and colors in Settings → Catalog Appearance.",
    color: "bg-pink-500/10 text-pink-600",
    image: "/guide/catalog-step-5.png",
  },
];

export const CatalogGuide = () => {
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
        <DialogContent className="sm:max-w-lg p-0 overflow-hidden max-h-[90vh] overflow-y-auto">
          <DialogHeader className="p-6 pb-2">
            <DialogTitle className="text-lg">Catalog Setup Guide</DialogTitle>
          </DialogHeader>

          <Tabs defaultValue="video" className="w-full">
            <div className="px-6">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="video" className="gap-2">
                  <PlayCircle className="w-4 h-4" />
                  Watch (20s)
                </TabsTrigger>
                <TabsTrigger value="steps" className="gap-2">
                  <BookOpen className="w-4 h-4" />
                  Step-by-step
                </TabsTrigger>
              </TabsList>
            </div>

            {/* VIDEO TAB */}
            <TabsContent value="video" className="m-0">
              <div className="px-6 py-4 space-y-3">
                <div className="rounded-lg border border-border overflow-hidden bg-black aspect-video">
                  <video
                    src="/guide/catalog-walkthrough.mp4"
                    controls
                    autoPlay
                    muted
                    playsInline
                    className="w-full h-full object-contain"
                  />
                </div>
                <p className="text-xs text-muted-foreground text-center">
                  A 20-second visual walkthrough of all 5 steps. Switch to <span className="font-medium text-foreground">Step-by-step</span> for details.
                </p>
              </div>
              <div className="flex items-center justify-end p-6 pt-2 border-t border-border">
                <Button size="sm" onClick={() => setOpen(false)} className="gap-1">
                  <Check className="w-4 h-4" />
                  Got it!
                </Button>
              </div>
            </TabsContent>

            {/* STEPS TAB */}
            <TabsContent value="steps" className="m-0">
              {/* Progress bar */}
              <div className="px-6 pt-3">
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
                    width={1024}
                    height={640}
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
            </TabsContent>
          </Tabs>
        </DialogContent>
      </Dialog>
    </>
  );
};
