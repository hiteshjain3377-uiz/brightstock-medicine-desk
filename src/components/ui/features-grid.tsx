import S5 from "@/assets/features/S5.png";
import { BookOpen, CalendarClock, Pill, Truck, WifiOff } from "lucide-react";

const addonFeatures = [
  {
    icon: CalendarClock,
    title: "Batch & Expiry Tracking",
    description: "Keep every batch with its own MRP and expiry date, sell the earliest-expiring stock first and get alerts before medicines expire.",
  },
  {
    icon: Pill,
    title: "Substitute Suggestions",
    description: "When a medicine is out of stock, see in-stock substitutes with the same composition right at the billing counter.",
  },
  {
    icon: BookOpen,
    title: "Customer Dues & Returns",
    description: "Record credit sales and pending payments per customer, clear dues on the next bill and handle medicine returns with refunds.",
  },
  {
    icon: Truck,
    title: "Vendors, Purchases & GST Accounts",
    description: "Log purchases and vendor payments, and get GST reports, profit and loss and a balance sheet from your own sales.",
  },
  {
    icon: WifiOff,
    title: "Works Offline on Android & Windows",
    description: "Install MEDIco Local on your Android device or Windows computer. Billing keeps working without internet and your data stays on your device.",
  },
];

export const FeaturesGrid = () => {
  return (
    <section className="pt-8 md:pt-12 pb-4 md:pb-6">
      <div className="mx-auto px-2 sm:px-4 md:px-6 lg:px-10">
        <div className="mb-12 text-center">
          <span className="inline-flex items-center rounded-full border border-gray-300 bg-gray-100 px-4 py-1.5 text-[11px] font-bold uppercase tracking-widest text-gray-700 shadow-sm mb-6">
            Features
          </span>
          <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl md:text-5xl">
            Powerful Tools for Modern Pharmacies
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-sm md:text-base text-muted-foreground">
            Fast medicine billing, batch and expiry stock, and GST-ready accounts —
            all in one app that works even when the internet is down.
          </p>
        </div>
        <div className="w-full min-w-0">
          <picture className="block w-full max-w-full">
            {/* Mobile (up to 767px) */}
            <source media="(max-width: 767px)" srcSet="/subida-f5c2a7da.webp" />
            {/* Tablet (768px–1023px) */}
            <source media="(min-width: 768px) and (max-width: 1023px)" srcSet="/subida-a1789a95.webp" />
            {/* Desktop (1024px+) */}
            <img
              src="/subida-ba71ca63.webp"
              alt="MEDIco Local pharmacy features: medicine units, batch stock with expiry, drug licence on bills, dead and slow-moving stock reports, substitute suggestions, and GST and accounting"
              className="block w-full max-w-full h-auto rounded-2xl"
              loading="lazy"
            />
          </picture>
        </div>

        {/* Add-on features left + Monitor mockup right */}
        <div className="grid grid-cols-1 md:grid-cols-[55%_45%] gap-4 mt-10 md:mt-14 items-center">
          {/* Left: Add-on features list */}
          <div className="space-y-0 sm:space-y-0 md:space-y-0 lg:space-y-2 pl-4 sm:pl-8 md:pl-12 lg:pl-40 pr-0 md:pr-4 -mt-4">
            <h3 className="text-xl md:text-[1.35rem] lg:text-2xl font-bold text-foreground mb-2 md:mb-3 lg:mb-5">More Features</h3>
            {addonFeatures.map((feature) => (
              <div key={feature.title} className="flex items-start gap-3 md:gap-3 lg:gap-4 p-2 sm:p-2 md:p-2.5 lg:p-4 rounded-xl hover:bg-muted/50 transition-colors">
                <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center mt-0.5">
                  <feature.icon className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <p className="font-semibold text-foreground text-sm md:text-[0.9rem] lg:text-base">{feature.title}</p>
                  <p className="text-muted-foreground text-xs md:text-[0.8rem] lg:text-sm leading-relaxed">{feature.description}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Right: Monitor mockup */}
          <div className="flex justify-end">
            <img
              src={S5}
              alt="MEDIco Local Pharmacy Management on Desktop"
              className="w-full h-auto"
              loading="lazy"
            />
          </div>
        </div>

      </div>
    </section>
  );
};
