import template1 from "@/assets/templates/template-1.webp";
import template2 from "@/assets/templates/template-2.webp";
import template3 from "@/assets/templates/template-3.webp";
import template4 from "@/assets/templates/template-4.webp";
import template5 from "@/assets/templates/template-5.webp";
import template6 from "@/assets/templates/template-6.webp";
import template7 from "@/assets/templates/template-7.webp";

const templates = [
  { src: template1, label: "Elegant" },
  { src: template2, label: "Minimal" },
  { src: template3, label: "Bold" },
  { src: template4, label: "Fresh" },
  { src: template5, label: "Cloud" },
  { src: template6, label: "Coffee" },
  { src: template7, label: "Default" },
];

// Double the array for seamless infinite loop
const doubled = [...templates, ...templates];

export const TemplateCarousel = () => {
  return (
    <section className="py-8 md:py-12 overflow-hidden">
      <div className="mx-auto px-2 sm:px-4 md:px-6 lg:px-10 mb-12 text-center">
        <span className="inline-flex items-center rounded-full border border-border/80 bg-background px-5 py-2 text-[11px] font-bold uppercase tracking-[0.2em] text-foreground shadow-[0_4px_10px_-2px_rgba(0,0,0,0.15)] mb-6">
          Templates
        </span>
        <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl md:text-5xl">
          Choose Your Favourite Template
        </h2>
        <p className="mx-auto mt-4 max-w-2xl text-lg text-muted-foreground">
          Pick from beautifully crafted menu themes that match your brand's personality.
        </p>
      </div>

      <div className="relative w-full">
        <div className="flex gap-6 animate-slide-left w-max">
          {doubled.map((t, i) => (
            <div
              key={`${t.label}-${i}`}
              className="flex-shrink-0 w-[260px] md:w-[300px] group"
            >
              <div className="rounded-2xl overflow-hidden transition-transform duration-300 group-hover:scale-[1.03]">
                <img
                  src={t.src}
                  alt={`${t.label} menu template`}
                  className="w-full h-auto object-cover"
                  loading="lazy"
                />
              </div>
              <p className="mt-3 text-center text-sm font-semibold text-foreground">{t.label}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
