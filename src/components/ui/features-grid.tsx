import featuresBento from "@/assets/features/features-bento.png";

export const FeaturesGrid = () => {
  return (
    <section className="py-16 md:py-24">
      <div className="mx-auto px-4 md:px-8 lg:px-12">
        <div className="mb-12 text-center">
          <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl md:text-5xl">
            Everything You Need to Run Your Café
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-muted-foreground">
            From digital menus to employee management — MENUfy handles it all so
            you can focus on what matters most.
          </p>
        </div>
        <div className="max-w-6xl mx-auto">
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
