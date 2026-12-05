import { Activity, Pill, Plus, Stethoscope, Sun, Syringe, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

const scrollToPricing = () => {
  document.getElementById("pricing")?.scrollIntoView({ behavior: "smooth", block: "start" });
};

// Same look as the reference: flat bordered tile with a small teal icon chip and a label.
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
  <div
    className={`flex min-w-0 items-center gap-3 rounded-xl border border-border bg-background px-4 py-3.5 ${className}`}
  >
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10">
      <Icon className="h-4 w-4 text-primary" />
    </div>
    <span
      className={`min-w-0 break-words text-sm font-medium leading-snug ${
        muted ? "text-muted-foreground" : "text-foreground"
      }`}
    >
      {label}
    </span>
  </div>
);

const ExploreProductsSection = () => {
  return (
    <section className="py-10 md:py-14">
      <div className="mx-auto w-full max-w-4xl px-4 md:px-8">
        <div className="mb-5 flex justify-center">
          <Button variant="outline" size="sm" className="rounded-full px-5" onClick={scrollToPricing}>
            Explore now
          </Button>
        </div>

        <div className="rounded-2xl border border-border bg-background p-3 sm:p-4 md:p-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
            {/* Medicines: tall tile on the middle column */}
            <div className="flex min-w-0 flex-col items-center justify-center gap-3 rounded-xl border border-border bg-background p-6 text-center sm:col-span-2 md:col-span-1 md:col-start-2 md:row-span-2 md:row-start-1">
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
                <Pill className="h-6 w-6 text-primary" />
              </div>
              <span className="break-words text-base font-semibold text-foreground md:text-lg">Medicines</span>
            </div>

            <ProductTile icon={Activity} label="Biolaboratories" className="md:col-start-1 md:row-start-1" />
            <ProductTile icon={Stethoscope} label="Medical Devices" className="md:col-start-3 md:row-start-1" />
            <ProductTile icon={Syringe} label="Vaccines" className="md:col-start-3 md:row-start-2" />
            <ProductTile icon={Sun} label="Biological Products" muted className="md:col-start-1 md:row-start-2" />

            <div className="flex min-w-0 flex-col items-start gap-3 rounded-xl border border-border bg-muted/40 p-4 text-left sm:col-span-2 md:col-span-1 md:col-start-2 md:row-start-3">
              <span className="flex h-7 w-7 items-center justify-center rounded-full border border-border bg-background text-foreground">
                <Plus className="h-3.5 w-3.5" />
              </span>
              <p className="break-words text-sm leading-relaxed text-muted-foreground">
                MEDIco develops a variety of products that improve human health and care for the environment.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default ExploreProductsSection;
