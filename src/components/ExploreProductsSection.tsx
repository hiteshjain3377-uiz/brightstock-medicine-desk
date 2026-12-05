import { Activity, Pill, Plus, Stethoscope, Sun, Syringe, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

const scrollToPricing = () => {
  document.getElementById("pricing")?.scrollIntoView({ behavior: "smooth", block: "start" });
};

// Same look as the Help & Guide feature rows: bordered box, icon chip, title.
const ProductTile = ({
  icon: Icon,
  label,
  muted = false,
  className = "",
}: {
  icon: LucideIcon;
  label: string;
  muted?: boolean;
  className?: string;
}) => (
  <div className={`flex min-w-0 items-center gap-3 rounded-xl border bg-background p-4 ${className}`}>
    <div className="shrink-0 rounded-lg bg-primary/10 p-2">
      <Icon className="h-4 w-4 text-primary" />
    </div>
    <span className={`break-words text-sm font-medium ${muted ? "text-muted-foreground" : "text-foreground"}`}>
      {label}
    </span>
  </div>
);

const ExploreProductsSection = () => {
  return (
    <section className="py-10 md:py-14">
      <div className="mx-auto w-full max-w-4xl px-4 md:px-8">
        <div className="mb-6 text-center">
          <h2 className="break-words text-2xl font-bold tracking-tight text-foreground md:text-3xl">
            Explore our key products and achievements
          </h2>
          <Button variant="outline" size="sm" className="mt-4 rounded-full px-5" onClick={scrollToPricing}>
            Explore now
          </Button>
        </div>

        <Card>
          <CardContent className="p-4 md:p-6">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
              {/* Medicines: tall tile on the middle column */}
              <div className="flex min-w-0 flex-col items-center justify-center gap-3 rounded-xl border bg-background p-6 text-center sm:col-span-2 md:col-span-1 md:col-start-2 md:row-span-2 md:row-start-1">
                <div className="rounded-lg bg-primary/10 p-3">
                  <Pill className="h-6 w-6 text-primary" />
                </div>
                <span className="break-words text-base font-semibold text-foreground md:text-lg">Medicines</span>
              </div>

              <ProductTile icon={Activity} label="Biolaboratories" className="md:col-start-1 md:row-start-1" />
              <ProductTile icon={Stethoscope} label="Medical Devices" className="md:col-start-3 md:row-start-1" />
              <ProductTile icon={Syringe} label="Vaccines" className="md:col-start-3 md:row-start-2" />
              <ProductTile icon={Sun} label="Biological Products" muted className="md:col-start-1 md:row-start-2" />

              <div className="flex min-w-0 flex-col items-start gap-3 rounded-xl border bg-muted/30 p-4 text-left sm:col-span-2 md:col-span-1 md:col-start-2 md:row-start-3">
                <span className="flex h-7 w-7 items-center justify-center rounded-full border text-foreground">
                  <Plus className="h-3.5 w-3.5" />
                </span>
                <p className="break-words text-sm leading-relaxed text-muted-foreground">
                  MEDIco develops a variety of products that improve human health and care for the environment.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </section>
  );
};

export default ExploreProductsSection;
