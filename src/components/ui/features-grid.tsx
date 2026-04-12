import featuresBento from "@/assets/features/features-bento.png";
import S5 from "@/assets/features/S5.png";

export const FeaturesGrid = () => {
  return (
    <section className="py-16 md:py-24 relative">
      <div className="mx-auto px-2 sm:px-4 md:px-6 lg:px-10">
        {/* Image positioned at right side of screen */}
        <div className="absolute right-0 top-1/2 -translate-y-1/2 hidden xl:block pointer-events-none">
          <img
            src={S5}
            alt="MENUfy Cafe Scene"
            className="w-[280px] h-auto opacity-90"
            loading="lazy"
            width={400}
            height={600}
          />
        </div>
        
        <div className="mb-12 text-center">
          <span className="inline-flex items-center rounded-full border border-border bg-background px-4 py-1.5 text-xs font-medium uppercase tracking-wider text-muted-foreground mb-6">
            Features
          </span>
          <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl md:text-5xl">
            Powerful Tools for Modern Cafés
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-muted-foreground">
            Digital menus, smart analytics, and seamless operations — 
            we handle the tech so you can focus on the experience.
          </p>
        </div>
        <div className="w-full">
          <img
            src={featuresBento}
            alt="MENUfy Features - Multi-Store Management, Analytics, Chatbot Support, Promotions, POS Billing, QR Code Digital Menu"
            className="w-full h-auto rounded-2xl"
            loading="lazy"
            width={1500}
            height={800}
          />
        </div>
      </div>
    </section>
  );
};
