import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export interface TrustedShowcase {
  id: string;
  heading: string;
  highlight: string;
  image_url: string | null;
  display_order: number;
  is_active: boolean;
  logo_urls?: string[] | null;
}

export const DEFAULT_TRUSTED_IMAGE = "/trusted-restaurants-showcase.png";

export const SAMPLE_TRUSTED_IMAGES = [1, 2, 3, 4, 5, 6].map((n) => `/trusted-sample-${n}.svg`);

export const SampleImagesGrid = ({ overrides }: { overrides?: (string | null)[] | null }) => (
  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 md:gap-4">
    {SAMPLE_TRUSTED_IMAGES.map((src, i) => (
      <div key={src} className="aspect-[2/1] w-full overflow-hidden rounded-xl flex items-center justify-center">
        <img
          src={overrides?.[i] || src}
          alt={`Restaurant ${i + 1}`}
          className={`h-full w-full max-w-full ${overrides?.[i] ? "object-contain p-2" : "object-cover"}`}
          loading="lazy"
        />
      </div>
    ))}
  </div>
);

const FALLBACK: TrustedShowcase = {
  id: "fallback",
  heading: "Trusted by",
  highlight: "1,00,000+ restaurants",
  image_url: DEFAULT_TRUSTED_IMAGE,
  display_order: 0,
  is_active: true,
};

const TrustedShowcaseSection = () => {
  const [item, setItem] = useState<TrustedShowcase | null | undefined>(undefined);
  const [sectionVisible, setSectionVisible] = useState(false);

  useEffect(() => {
    (async () => {
      const [{ data: flag }, { data }] = await Promise.all([
        supabase.from("medico_homepage_sections").select("is_visible").eq("section_key", "trusted").maybeSingle(),
        supabase
          .from("medico_trusted_showcase")
          .select("*")
          .eq("is_active", true)
          .order("display_order", { ascending: true })
          .limit(1),
      ]);
      setSectionVisible(flag ? flag.is_visible : true);
      setItem(data && data.length ? (data[0] as TrustedShowcase) : null);
    })();
  }, []);

  if (item === undefined || !sectionVisible) return null;
  const s = item ?? FALLBACK;
  const img = s.image_url || DEFAULT_TRUSTED_IMAGE;

  return (
    <section className="py-8 md:py-12 overflow-hidden" aria-labelledby="trusted-showcase-heading">
      <div className="mx-auto px-4 md:px-8 lg:px-12 max-w-7xl">
        <div className="flex justify-center">
          <span className="inline-block rounded-full border border-primary/30 bg-primary/10 px-4 py-1 text-xs font-bold uppercase tracking-wider text-primary">
            Trusted
          </span>
        </div>
        <h2
          id="trusted-showcase-heading"
          className="mt-3 text-center text-3xl md:text-5xl font-extrabold tracking-tight text-foreground leading-tight break-words"
        >
          {s.heading}
          {s.highlight && <span className="text-primary"> {s.highlight}</span>}
        </h2>
        <div className="mt-8 md:mt-10">
          {img === DEFAULT_TRUSTED_IMAGE ? (
            <SampleImagesGrid overrides={s.logo_urls} />
          ) : (
            <img
              src={img}
              alt={`${s.heading} ${s.highlight}`.trim()}
              className="w-full max-w-full h-auto mx-auto object-contain"
              loading="lazy"
            />
          )}
        </div>
      </div>
    </section>
  );
};

export default TrustedShowcaseSection;
