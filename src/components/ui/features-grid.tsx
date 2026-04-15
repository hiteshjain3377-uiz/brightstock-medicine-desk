import featuresDesktop from "@/assets/features-desktop.webp";
import featuresMobile from "@/assets/features-mobile.webp";
import featuresTablet from "@/assets/features-tablet.webp";

export const FeaturesGrid = () => {
  return (
    <section className="pt-16 md:pt-24 pb-8 md:pb-12">
      <div className="container mx-auto px-4 md:px-8 lg:px-12">
        {/* Mobile */}
        <img
          src={featuresMobile}
          alt="MENUfy Features"
          className="block sm:hidden w-full h-auto"
          loading="lazy"
        />
        {/* Tablet */}
        <img
          src={featuresTablet}
          alt="MENUfy Features"
          className="hidden sm:block lg:hidden w-full h-auto"
          loading="lazy"
        />
        {/* Desktop */}
        <img
          src={featuresDesktop}
          alt="MENUfy Features"
          className="hidden lg:block w-full h-auto"
          loading="lazy"
        />
      </div>
    </section>
  );
};
