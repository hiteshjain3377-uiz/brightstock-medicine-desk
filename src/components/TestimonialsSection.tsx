import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export interface Testimonial {
  id: string;
  name: string;
  sub_name: string;
  body: string;
  photo_url: string | null;
  display_order: number;
  is_active: boolean;
}

export const TestimonialAvatar = ({ name, photo, size = 32 }: { name: string; photo: string | null; size?: number }) =>
  photo ? (
    <img src={photo} alt={name} width={size} height={size} className="rounded-full object-cover shrink-0" style={{ width: size, height: size }} />
  ) : (
    <div className="rounded-full bg-primary/10 text-primary font-semibold flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      {name.trim().charAt(0).toUpperCase() || "?"}
    </div>
  );

const ReviewCard = ({ t }: { t: Testimonial }) => (
  <div className="w-64 sm:w-72 shrink-0 rounded-xl border border-border bg-card p-4 flex flex-col gap-2">
    <div className="flex items-center gap-2">
      <TestimonialAvatar name={t.name} photo={t.photo_url} />
      <div className="flex flex-col min-w-0">
        <p className="text-sm font-medium text-foreground truncate">{t.name}</p>
        <p className="text-xs font-medium text-muted-foreground truncate">{t.sub_name}</p>
      </div>
    </div>
    <p className="text-sm text-foreground line-clamp-3 break-words">{t.body}</p>
  </div>
);

const Row = ({ items, reverse }: { items: Testimonial[]; reverse?: boolean }) => {
  // One unit holds at least 8 cards so it always spans the screen; two units make a seamless loop.
  const reps = Math.max(1, Math.ceil(8 / items.length));
  const unit = Array.from({ length: reps }, () => items).flat();
  const loop = [...unit, ...unit];
  return (
    <div className="group flex w-full overflow-hidden">
      <div
        className="testimonial-track flex shrink-0 gap-4 pr-4"
        style={{
          width: "max-content",
          ["--testimonial-duration" as any]: `${Math.max(40, unit.length * 6)}s`,
          ["--testimonial-direction" as any]: reverse ? "reverse" : "normal",
        }}
      >
        {loop.map((t, i) => <ReviewCard key={`${t.id}-${i}`} t={t} />)}
      </div>
    </div>
  );
};

const TestimonialsSection = () => {
  const [items, setItems] = useState<Testimonial[] | null>(null);
  const [sectionVisible, setSectionVisible] = useState(false);

  useEffect(() => {
    (async () => {
      const [{ data: flag }, { data }] = await Promise.all([
        supabase.from("medico_homepage_sections").select("is_visible").eq("section_key", "testimonials").maybeSingle(),
        supabase
          .from("medico_testimonials" as any)
          .select("*")
          .eq("is_active", true)
          .order("display_order", { ascending: true }),
      ]);
      setSectionVisible(flag ? flag.is_visible : true);
      setItems(((data as any) as Testimonial[]) || []);
    })();
  }, []);

  if (!sectionVisible || items === null || items.length === 0) return null;
  const list = items;
  const half = Math.ceil(list.length / 2);
  const first = list.slice(0, half);
  const second = list.length > 1 ? list.slice(half) : list;

  return (
    <section className="py-8 md:py-12 overflow-hidden">
      <style>{`
        @keyframes testimonial-scroll { from { transform: translateX(0); } to { transform: translateX(-50%); } }
        .testimonial-track { animation: testimonial-scroll var(--testimonial-duration, 40s) linear infinite var(--testimonial-direction, normal); }
        .testimonial-track:hover { animation-play-state: paused; }
        @media (prefers-reduced-motion: reduce) { .testimonial-track { animation: none; } }
      `}</style>
      <div className="text-center mb-8 px-4">
        <span className="inline-flex items-center rounded-full border border-primary/30 bg-primary/10 px-4 py-1.5 text-[11px] font-bold uppercase tracking-widest text-primary shadow-sm mb-4">
          Testimonials
        </span>
        <h2 className="text-3xl md:text-5xl font-extrabold text-foreground leading-tight">What Our Customers Say</h2>
      </div>
      <div className="relative flex w-full flex-col gap-4">
        <Row items={first} />
        {second.length > 0 && <Row items={second} reverse />}
        <div className="from-background pointer-events-none absolute inset-y-0 left-0 w-1/6 bg-gradient-to-r" />
        <div className="from-background pointer-events-none absolute inset-y-0 right-0 w-1/6 bg-gradient-to-l" />
      </div>
    </section>
  );
};

export default TestimonialsSection;
