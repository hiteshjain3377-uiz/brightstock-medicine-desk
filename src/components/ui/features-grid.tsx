import {
  QrCode,
  LayoutDashboard,
  ShoppingCart,
  BarChart3,
  Users,
  UtensilsCrossed,
  Smartphone,
  CreditCard,
  Bell,
  Clock,
  Store,
  Wifi,
} from "lucide-react";
import { GlowingEffect } from "@/components/ui/glowing-effect";

const features = [
  {
    area: "md:[grid-area:1/1/2/7] [grid-area:auto]",
    icon: <QrCode className="h-5 w-5 text-primary" />,
    title: "QR Code Digital Menu",
    description:
      "Generate unique QR codes for each table. Customers scan and browse your full menu on their phones — no app download needed.",
  },
  {
    area: "md:[grid-area:1/7/2/13] [grid-area:auto]",
    icon: <CreditCard className="h-5 w-5 text-primary" />,
    title: "POS Billing",
    description:
      "Built-in POS billing for dine-in, takeaway, and delivery with tax, discounts, and packing charges.",
  },
  {
    area: "md:[grid-area:2/1/3/5] [grid-area:auto]",
    icon: <BarChart3 className="h-5 w-5 text-primary" />,
    title: "Analytics & Reports",
    description:
      "Track revenue, best-selling items, peak hours, and cash register reports — all in real time.",
  },
  {
    area: "md:[grid-area:2/5/3/9] [grid-area:auto]",
    icon: <Store className="h-5 w-5 text-primary" />,
    title: "Multi-Store Management",
    description:
      "Link and manage multiple store locations from a single dashboard. Switch between stores instantly.",
  },
  {
    area: "md:[grid-area:2/9/3/13] [grid-area:auto]",
    icon: <Bell className="h-5 w-5 text-primary" />,
    title: "Promotions & Promo Codes",
    description:
      "Create time-limited promotions, discount milestones, and promo codes to drive repeat customers and boost revenue.",
  },
];

interface GridItemProps {
  area: string;
  icon: React.ReactNode;
  title: string;
  description: string;
}

const GridItem = ({ area, icon, title, description }: GridItemProps) => {
  return (
    <li className={`min-h-[10rem] list-none ${area}`}>
      <div className="relative h-full rounded-2xl border border-border bg-card p-1">
        <GlowingEffect
          spread={40}
          glow
          disabled={false}
          proximity={64}
          inactiveZone={0.01}
          borderWidth={2}
        />
        <div className="relative flex h-full flex-col justify-between gap-4 overflow-hidden rounded-xl bg-card p-6">
          <div className="flex flex-col gap-3">
            <div className="w-fit rounded-lg border border-border bg-muted p-2.5">
              {icon}
            </div>
            <div className="space-y-1.5">
              <h3 className="text-lg font-semibold text-foreground">
                {title}
              </h3>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {description}
              </p>
            </div>
          </div>
        </div>
      </div>
    </li>
  );
};

export const FeaturesGrid = () => {
  return (
    <section className="py-16 md:py-24">
      <div className="container mx-auto px-4">
        <div className="mb-12 text-center">
          <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl md:text-5xl">
            Everything You Need to Run Your Café
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-muted-foreground">
            From digital menus to employee management — MENUfy handles it all so
            you can focus on what matters most.
          </p>
        </div>
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-12">
          {features.map((feature, i) => (
            <GridItem key={i} {...feature} />
          ))}
        </ul>
      </div>
    </section>
  );
};
