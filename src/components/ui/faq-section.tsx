import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";

const faqs = [
  {
    question: "What is MENUfy and how does it work?",
    answer:
      "MENUfy is an all-in-one digital restaurant management platform. It provides QR code digital menus, a powerful POS billing system, kitchen display, analytics, and more — all accessible from any device with no app download required.",
  },
  {
    question: "Do my customers need to download an app?",
    answer:
      "No. Customers simply scan a QR code at their table to view your full menu, place orders, and even pay — all through their phone's browser. Zero downloads, zero friction.",
  },
  {
    question: "Can I manage multiple stores from one account?",
    answer:
      "Absolutely. MENUfy's multi-store management lets you oversee menus, orders, analytics, and staff across all your locations from a single dashboard.",
  },
  {
    question: "How does the Kitchen Display System (KDS) work?",
    answer:
      "When an order is placed, it instantly appears on your kitchen display screen. Your staff can mark items as preparing or ready, keeping the entire workflow — from order to serve — perfectly in sync.",
  },
  {
    question: "Is there a free trial available?",
    answer:
      "Yes! You can explore MENUfy with a free trial to experience all core features before committing to a subscription plan. No credit card required to get started.",
  },
  {
    question: "How secure is my restaurant data?",
    answer:
      "Your data is protected with enterprise-grade security, including encrypted connections and role-based access controls. Only authorized staff can access your dashboard and sensitive business information.",
  },
];

export const FAQSection = () => {
  return (
    <section className="py-16 md:py-24">
      <div className="mx-auto max-w-7xl px-4 md:px-8 lg:px-12">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-16">
          <div className="lg:min-h-[calc(100vh-6rem)]">
            <div className="self-start lg:sticky lg:top-24 lg:flex lg:min-h-[calc(100vh-6rem)] lg:flex-col lg:justify-center">
              <Badge variant="outline" className="mb-5 rounded-full px-4 py-1.5 text-xs font-semibold uppercase tracking-widest">
                FAQs
              </Badge>
              <h2 className="text-3xl font-extrabold leading-tight text-foreground md:text-4xl lg:text-5xl">
                Have a question?
                <br />
                Here are some
                <br />
                solutions
              </h2>
              <p className="mt-4 text-base text-muted-foreground">
                For more queries, feel free to reach us.
              </p>
            </div>
          </div>

          <div>
            <Accordion type="single" collapsible className="w-full space-y-3">
              {faqs.map((faq, i) => (
                <AccordionItem
                  key={i}
                  value={`item-${i}`}
                  className="rounded-2xl border border-border bg-card px-6 data-[state=open]:shadow-card"
                >
                  <AccordionTrigger className="py-5 text-left text-base font-semibold text-foreground hover:no-underline">
                    {faq.question}
                  </AccordionTrigger>
                  <AccordionContent className="pb-5 text-sm leading-relaxed text-muted-foreground">
                    {faq.answer}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </div>
      </div>
    </section>
  );
};
