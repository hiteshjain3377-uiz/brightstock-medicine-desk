import { MessageSquare, Gift } from "lucide-react";
import { GlowingEffect } from "@/components/ui/glowing-effect";

const addOns = [
  {
    icon: <MessageSquare className="h-5 w-5 text-primary" />,
    title: "WhatsApp Bill Sharing",
    description:
      "Send digital bills to customers via WhatsApp with one tap. Professional receipts with your branding, order details, and a link to view the full bill online.",
  },
  {
    icon: <Gift className="h-5 w-5 text-primary" />,
    title: "Loyalty Card",
    description:
      "Reward repeat customers with points, tiers, and digital loyalty cards. Drive retention with automated rewards and a beautiful customer-facing loyalty experience.",
  },
];

export const AddOnFeatures = () => {
  return (
    <section className="py-16 md:py-24">
      <div className="container mx-auto px-4">
        <div className="mb-12 text-center">
          <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl md:text-5xl">
            Add-On Attributes
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-muted-foreground">
            Enhance your operations with these powerful add-on features.
          </p>
        </div>
        <ul className="grid grid-cols-1 gap-6 md:grid-cols-2 max-w-4xl mx-auto">
          {addOns.map((item, i) => (
            <li key={i} className="list-none">
              <div className="relative h-full rounded-2xl border border-border bg-card p-1">
                <GlowingEffect
                  spread={40}
                  glow
                  disabled={false}
                  proximity={64}
                  inactiveZone={0.01}
                  borderWidth={2}
                />
                <div className="relative flex h-full flex-col gap-4 overflow-hidden rounded-xl bg-card p-6">
                  <div className="w-fit rounded-lg border border-border bg-muted p-2.5">
                    {item.icon}
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="text-lg font-semibold text-foreground">
                      {item.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      {item.description}
                    </p>
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
};
