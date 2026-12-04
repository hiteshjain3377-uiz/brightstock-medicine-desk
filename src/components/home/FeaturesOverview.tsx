import {
  Receipt,
  Wallet,
  Calculator,
  Scale,
  FileText,
  Pill,
  BookOpen,
  CreditCard,
  Gift,
  QrCode,
  MessageSquare,
  CalendarClock,
  WifiOff,
  type LucideIcon,
} from "lucide-react";

type Tone = "solid" | "tint" | "plain";

type OverviewItem = {
  icon: LucideIcon;
  title: string;
  description: string;
  tone: Tone;
  /** Tall card: two rows on desktop. */
  tall?: boolean;
  /** Wide card: two columns on tablet and desktop. */
  wide?: boolean;
};

const overviewItems: OverviewItem[] = [
  {
    icon: Receipt,
    title: "POS Billing",
    description: "Fast counter billing with barcode scanning, split payments and printable bills.",
    tone: "solid",
    tall: true,
    wide: true,
  },
  {
    icon: Wallet,
    title: "Expenses",
    description: "Log daily store expenses by category and see where your money goes.",
    tone: "tint",
  },
  {
    icon: Calculator,
    title: "Profit & Loss",
    description: "Live P&L for any period, built from real sales and purchases.",
    tone: "plain",
  },
  {
    icon: Scale,
    title: "Balance Sheet",
    description: "Assets, liabilities and capital in one clear statement.",
    tone: "plain",
  },
  {
    icon: FileText,
    title: "GST Reports",
    description: "GST-ready sales and purchase summaries, exported in a few clicks.",
    tone: "tint",
  },
  {
    icon: Pill,
    title: "Stock, Batches & Expiry",
    description: "Track every batch, get expiry alerts early and sell the oldest stock first.",
    tone: "plain",
    wide: true,
  },
  {
    icon: BookOpen,
    title: "Customer Khata & Dues",
    description: "Record credit sales per customer and clear dues on the next bill.",
    tone: "plain",
  },
  {
    icon: CreditCard,
    title: "Loyalty Cards",
    description: "Reward repeat customers with digital stamp or points cards.",
    tone: "tint",
  },
  {
    icon: Gift,
    title: "Virtual Wallet",
    description: "Customers prepay into a wallet and pay from it at checkout.",
    tone: "plain",
  },
  {
    icon: QrCode,
    title: "Digital Menu",
    description: "A QR menu customers browse and order from their own phones.",
    tone: "plain",
  },
  {
    icon: MessageSquare,
    title: "WhatsApp Bills",
    description: "Send bills and receipts straight to your customer on WhatsApp.",
    tone: "tint",
  },
  {
    icon: WifiOff,
    title: "Works Offline",
    description: "Install it on your computer. Billing works without internet and data stays local.",
    tone: "plain",
  },
  {
    icon: CalendarClock,
    title: "Reservations",
    description: "Take table or service bookings and keep the day's schedule in one place.",
    tone: "tint",
    wide: true,
  },
];

const toneClasses: Record<Tone, { card: string; tile: string; title: string; text: string }> = {
  solid: {
    card: "bg-primary text-primary-foreground",
    tile: "bg-primary-foreground/15 text-primary-foreground",
    title: "text-primary-foreground",
    text: "text-primary-foreground/80",
  },
  tint: {
    card: "bg-primary/10 text-foreground",
    tile: "bg-card text-primary",
    title: "text-foreground",
    text: "text-muted-foreground",
  },
  plain: {
    card: "bg-card text-foreground border border-border",
    tile: "bg-primary/10 text-primary",
    title: "text-foreground",
    text: "text-muted-foreground",
  },
};

export const FeaturesOverview = () => {
  return (
    <section className="py-10 md:py-14">
      <div className="mx-auto w-full max-w-7xl px-4 md:px-8 lg:px-12">
        <div className="mb-10 text-center">
          <span className="mb-4 inline-flex items-center rounded-full border border-primary/30 bg-primary/10 px-4 py-1.5 text-[11px] font-bold uppercase tracking-widest text-primary shadow-sm">
            All Features
          </span>
          <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl md:text-5xl">
            Everything Your Store Needs
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-sm text-muted-foreground md:text-base">
            Billing, expenses, accounts, stock and customer tools, all working together.
          </p>
        </div>

        <div className="rounded-[2rem] bg-muted/50 p-3 sm:p-4 md:p-6">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4 lg:auto-rows-fr">
            {overviewItems.map((item) => {
              const tone = toneClasses[item.tone];
              return (
                <article
                  key={item.title}
                  className={[
                    "flex min-w-0 flex-col gap-6 overflow-hidden rounded-3xl p-5 md:p-6",
                    tone.card,
                    item.wide ? "sm:col-span-2 lg:col-span-2" : "",
                    item.tall ? "sm:col-span-2 lg:col-span-1 lg:row-span-2" : "",
                  ].join(" ")}
                >
                  <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl shadow-sm ${tone.tile}`}>
                    <item.icon className="h-6 w-6" />
                  </div>
                  <div className="mt-auto min-w-0">
                    <h3 className={`break-words text-lg font-semibold md:text-xl ${tone.title}`}>{item.title}</h3>
                    <p className={`mt-2 break-words text-sm leading-relaxed ${tone.text}`}>{item.description}</p>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};

export default FeaturesOverview;
