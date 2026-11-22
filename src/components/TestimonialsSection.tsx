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

const FALLBACK: Testimonial[] = [
  { id: "f1", name: "Ken Masters", sub_name: "Store Owner", body: "Our productivity has nearly doubled since onboarding. Automation removed repetitive tasks so our team can focus on customers.", photo_url: null, display_order: 0, is_active: true },
  { id: "f2", name: "Kira Athrun", sub_name: "Pharmacy Manager", body: "What surprised us most was how quickly our team adapted. Minimal learning curve and powerful features.", photo_url: null, display_order: 1, is_active: true },
  { id: "f3", name: "Lirael Nassun", sub_name: "Retail Owner", body: "One of the most reliable tools we have adopted. The UI is intuitive and it saves us hours every week.", photo_url: null, display_order: 2, is_active: true },
  { id: "f4", name: "Jessica", sub_name: "Operations Lead", body: "Switching streamlined our entire workflow. Setup was effortless and performance improved instantly.", photo_url: null, display_order: 3, is_active: true },
];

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
  const loop = [...items, ...items, ...items, ...items];
  return (
    <div className="group flex w-full overflow-hidden">
      <div
        className="flex shrink-0 gap-4 pr-4 hover:[animation-play-state:paused]"
        style={{ animation: `testimonial-scroll 40s linear infinite ${reverse ? "reverse" : "normal"}`, width: "max-content" }}
      >
        {loop.map((t, i) => <ReviewCard key={`${t.id}-${i}`} t={t} />)}
      </div>
    </div>
  );
};

const TestimonialsSection = () => {
  const [items, setItems] = useState<Testimonial[] | null>(null);

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("medico_testimonials" as any)
        .select("*")
        .eq("is_active", true)
        .order("display_order", { ascending: true });
      setItems(((data as any) as Testimonial[]) || []);
    })();
  }, []);

  if (items === null) return null;
  const list = items.length ? items : FALLBACK;
  const half = Math.ceil(list.length / 2);
  const first = list.slice(0, half);
  const second = list.length > 1 ? list.slice(half) : list;

  return (
    <section className="py-8 md:py-12 overflow-hidden">
      <style>{`@keyframes testimonial-scroll { from { transform: translateX(0); } to { transform: translateX(-25%); } }`}</style>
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
