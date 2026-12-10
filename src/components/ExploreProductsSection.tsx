import { Activity, Pill, Plus, Stethoscope, Sun, Syringe } from "lucide-react";
import { Button } from "@/components/ui/button";

const tileBase =
  "flex flex-col items-center justify-center gap-4 rounded-2xl bg-muted/60 p-6 text-center min-w-0 break-words";

const scrollToPricing = () => {
  document.getElementById("pricing")?.scrollIntoView({ behavior: "smooth", block: "start" });
};

const ExploreProductsSection = () => {
  return (
    <section className="py-12 md:py-16 overflow-hidden">
      <div className="mx-auto max-w-7xl px-4 md:px-8 lg:px-12">
        <div className="text-center mb-8 md:mb-12">
          <h2 className="text-3xl md:text-5xl font-semibold tracking-tight text-foreground leading-tight break-words">
            Explore our key products and achievements
          </h2>
          <Button variant="outline" className="mt-6 rounded-full px-6" onClick={scrollToPricing}>
            Explore now
          </Button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          {/* Medicines (large tile, spans two rows on desktop) */}
          <div
            className={`${tileBase} min-h-[200px] sm:col-span-2 md:col-span-1 md:row-span-2 md:col-start-2 md:row-start-1`}
          >
            <Pill className="h-16 w-16 text-foreground" strokeWidth={1.5} />
            <span className="text-xl md:text-2xl font-bold text-foreground">Medicines</span>
          </div>

          {/* Biolaboratories */}
          <div className={`${tileBase} min-h-[160px] md:col-start-1 md:row-start-1`}>
            <Activity className="h-10 w-10 text-foreground" strokeWidth={1.5} />
            <span className="text-sm md:text-base text-foreground">Biolaboratories</span>
          </div>

          {/* Medical Devices */}
          <div className={`${tileBase} min-h-[160px] md:col-start-3 md:row-start-1`}>
            <Stethoscope className="h-10 w-10 text-foreground" strokeWidth={1.5} />
            <span className="text-sm md:text-base text-foreground">Medical Devices</span>
          </div>

          {/* Vaccines */}
          <div className={`${tileBase} min-h-[160px] md:col-start-3 md:row-start-2`}>
            <Syringe className="h-10 w-10 text-foreground" strokeWidth={1.5} />
            <span className="text-sm md:text-base text-foreground">Vaccines</span>
          </div>

          {/* Biological Products */}
          <div className={`${tileBase} min-h-[160px] md:col-start-1 md:row-start-2`}>
            <Sun className="h-10 w-10 text-foreground" strokeWidth={1.5} />
            <span className="text-xs md:text-sm text-muted-foreground">Biological Products</span>
          </div>

          {/* Short description card under Medicines */}
          <div className="flex flex-col items-start gap-4 rounded-2xl bg-muted/40 p-6 text-left min-w-0 break-words sm:col-span-2 md:col-span-1 md:col-start-2 md:row-start-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-full border border-foreground/40 text-foreground">
              <Plus className="h-4 w-4" />
            </span>
            <p className="text-xs md:text-sm leading-relaxed text-muted-foreground">
              MEDIco Local develops a variety of products that improve human health and care for the environment.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};

export default ExploreProductsSection;
