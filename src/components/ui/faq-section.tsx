import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";

const faqs = [
  {
    question: "What is SALEzy and how does it work?",
    answer:
      "SALEzy is an all-in-one retail store management platform. It brings fast POS billing, barcode-based inventory, customer khata and dues, loyalty, GST invoices and analytics together — accessible from any device with no app download required.",
  },
  {
    question: "Can I bill quickly using barcodes?",
    answer:
      "Yes. Scan or paste a barcode to add products to the bill instantly. SALEzy can also generate unique barcodes for your items and print labels in your custom sticker size.",
  },
  {
    question: "Can I manage multiple stores from one account?",
    answer:
      "Absolutely. SALEzy's multi-store management lets you oversee inventory, sales, analytics, and staff across all your branches from a single dashboard.",
  },
  {
    question: "How does SALEzy help me manage stock?",
    answer:
      "Every sale updates your stock automatically. Track units, batches, MFG and expiry dates, HSN and SKU codes, and get a clear view of what's selling and what needs restocking.",
  },
  {
    question: "Is there a free trial available?",
    answer:
      "Yes! You can explore SALEzy with a free trial to experience all core features before committing to a subscription plan. No credit card required to get started.",
  },
  {
    question: "How secure is my store data?",
    answer:
      "Your data is protected with enterprise-grade security, including encrypted connections and role-based access controls. Only authorized staff can access your dashboard and sensitive business information.",
  },
];

export const FAQSection = () => {
  return (
    <section className="py-8 md:py-12">
      <div className="mx-auto max-w-7xl px-4 md:px-8 lg:px-12">
        <div className="grid grid-cols-1 gap-10 items-start lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-16">
          <div className="self-start">
            <span className="inline-flex items-center rounded-full border border-primary/30 bg-primary/10 px-4 py-1.5 text-[11px] font-bold uppercase tracking-widest text-primary shadow-sm mb-5">
              FAQs
            </span>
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
