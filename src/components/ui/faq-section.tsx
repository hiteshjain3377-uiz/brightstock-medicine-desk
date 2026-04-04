import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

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
      <div className="container mx-auto px-4 max-w-3xl">
        <div className="mb-12 text-center">
          <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl md:text-5xl">
            Frequently Asked Questions
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-muted-foreground">
            Everything you need to know about MENUfy.
          </p>
        </div>
        <Accordion type="single" collapsible className="w-full space-y-3">
          {faqs.map((faq, i) => (
            <AccordionItem
              key={i}
              value={`item-${i}`}
              className="rounded-2xl border border-border bg-card px-6 data-[state=open]:shadow-card"
            >
              <AccordionTrigger className="text-left text-base font-semibold text-foreground hover:no-underline py-5">
                {faq.question}
              </AccordionTrigger>
              <AccordionContent className="text-sm leading-relaxed text-muted-foreground pb-5">
                {faq.answer}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
};
