import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";

const faqs = [
  {
    question: "What is MEDIco Local and who is it for?",
    answer:
      "MEDIco Local is pharmacy billing and inventory software for medical stores. It brings medicine billing, batch and expiry tracking, customer dues, vendors and purchases, GST reports and accounts together in one app installed on your own device.",
  },
  {
    question: "Which devices does MEDIco Local run on?",
    answer:
      "MEDIco Local runs as an installed app on Android phones and tablets and on Windows computers. Install it on the device you use at the counter and start billing.",
  },
  {
    question: "Does it work without the internet?",
    answer:
      "Yes. Billing, stock and reports keep working when the internet is down, and your store data is kept on your device. You only need a connection for things like extending your subscription.",
  },
  {
    question: "How does MEDIco Local handle batches and expiry dates?",
    answer:
      "Every medicine can carry several batches with their own MRP and expiry date. Sales use the earliest-expiring stock first, and you get alerts for near-expiry and low-stock medicines so you can act in time.",
  },
  {
    question: "Can I bill quickly with barcodes and print GST bills?",
    answer:
      "Yes. Scan a barcode to add a medicine to the bill instantly, choose your bill format and print GST-ready invoices. You can also generate barcodes and print labels in your own sticker size.",
  },
  {
    question: "How do I extend my subscription?",
    answer:
      "Open Settings, go to the Subscription tab and choose Extend Subscription. Pick a 3, 6 or 12 month plan and pay securely with Razorpay - your plan is extended as soon as the payment is confirmed.",
  },
];

export const FAQSection = () => {
  return (
    <section className="py-8 md:py-12">
      <div className="mx-auto max-w-7xl px-4 md:px-8 lg:px-12">
        <div className="grid grid-cols-1 gap-10 items-start lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-16">
          <div className="self-start">
            <span className="inline-flex items-center rounded-full border border-gray-300 bg-gray-100 px-4 py-1.5 text-[11px] font-bold uppercase tracking-widest text-gray-700 shadow-sm mb-5">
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
