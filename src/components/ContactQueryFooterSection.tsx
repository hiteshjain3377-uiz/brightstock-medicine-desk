import { useMemo, useState } from "react";
import { z } from "zod";
import { Loader2, Send } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { syncLeadById } from "@/lib/superadmin-sync";
import callCenterImage from "@/assets/call-center-support.png";

const contactQuerySchema = z.object({
  name: z.string().trim().min(2, "Enter your name").max(100, "Name is too long"),
  email: z.string().trim().email("Enter a valid email").max(255, "Email is too long"),
  phoneNumber: z
    .string()
    .trim()
    .regex(/^[0-9+()\-\s]{7,20}$/, "Enter a valid phone number"),
  city: z.string().trim().min(2, "Enter your city").max(80, "City is too long"),
  businessName: z.string().trim().min(2, "Enter your business name").max(120, "Business name is too long"),
  message: z.string().trim().max(1000, "Message must be under 1000 characters").optional(),
});

type ContactQueryFormValues = z.infer<typeof contactQuerySchema>;
type ContactQueryFormErrors = Partial<Record<keyof ContactQueryFormValues, string>>;

const initialValues: ContactQueryFormValues = {
  name: "",
  email: "",
  phoneNumber: "",
  city: "",
  businessName: "",
  message: "",
};

const ContactQueryFooterSection = () => {
  const { toast } = useToast();
  const [form, setForm] = useState<ContactQueryFormValues>(initialValues);
  const [errors, setErrors] = useState<ContactQueryFormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const messageLength = useMemo(() => form.message?.trim().length ?? 0, [form.message]);

  const setField = <K extends keyof ContactQueryFormValues>(field: K, value: ContactQueryFormValues[K]) => {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const parsed = contactQuerySchema.safeParse({
      ...form,
      message: form.message?.trim() ? form.message : undefined,
    });

    if (!parsed.success) {
      const fieldErrors = parsed.error.flatten().fieldErrors;
      setErrors({
        name: fieldErrors.name?.[0],
        email: fieldErrors.email?.[0],
        phoneNumber: fieldErrors.phoneNumber?.[0],
        city: fieldErrors.city?.[0],
        businessName: fieldErrors.businessName?.[0],
        message: fieldErrors.message?.[0],
      });
      toast({ title: "Please fix the form errors", variant: "destructive" });
      return;
    }

    setIsSubmitting(true);

    const { data: createdLead, error } = await supabase.from("contact_queries").insert({
      name: parsed.data.name,
      email: parsed.data.email,
      phone_number: parsed.data.phoneNumber,
      city: parsed.data.city,
      business_name: parsed.data.businessName,
      message: parsed.data.message || null,
    }).select("id").single();

    setIsSubmitting(false);

    if (error) {
      toast({ title: "Failed to send query", description: error.message, variant: "destructive" });
      return;
    }

    if (createdLead?.id) {
      void syncLeadById("head-admin", createdLead.id);
    }

    setForm(initialValues);
    setErrors({});
    toast({ title: "Query submitted", description: "Our team will reach out soon." });
  };

  return (
    <section className="relative overflow-hidden bg-secondary/70 px-4 py-16 sm:px-6 lg:px-10 lg:py-24">
      <div className="absolute inset-x-0 bottom-0 h-32 bg-primary" aria-hidden="true" />
      <div className="absolute -left-16 top-10 h-40 w-40 rounded-full bg-primary/10 blur-3xl" aria-hidden="true" />
      <div className="absolute right-0 top-0 h-48 w-48 rounded-full bg-primary/10 blur-3xl" aria-hidden="true" />

      <div className="relative mx-auto grid max-w-7xl gap-10 rounded-[2rem] border border-border/70 bg-card px-6 py-8 shadow-card sm:px-8 lg:grid-cols-[1.05fr_1fr] lg:px-12 lg:py-12">
        <div className="max-w-xl space-y-5">
          <img
            src={callCenterImage}
            alt="Customer support team ready to help"
            className="w-full h-auto rounded-xl"
            loading="lazy"
          />
          <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">Contact MENUfy</p>
          <h2 className="text-4xl font-bold leading-tight text-foreground sm:text-5xl lg:text-6xl">
            We&apos;d love to answer your questions
          </h2>
          <p className="max-w-lg text-base leading-8 text-muted-foreground sm:text-lg">
            Get a personalised online demo and see how MENUfy can help run your cafe, restaurant, or food business better.
          </p>
        </div>

        {/* Text content above form */}
        <div className="space-y-5">
          <p className="text-sm font-semibold uppercase tracking-[0.24em] text-primary">Contact MENUfy</p>
          <h2 className="text-3xl font-bold leading-tight text-foreground sm:text-4xl">
            We&apos;d love to answer your questions
          </h2>
          <p className="max-w-lg text-base leading-7 text-muted-foreground">
            Get a personalised online demo and see how MENUfy can help run your cafe, restaurant, or food business better.
          </p>

          <form onSubmit={handleSubmit} className="space-y-5 pt-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="contact-query-name">Name*</Label>
                <Input
                  id="contact-query-name"
                  value={form.name}
                  onChange={(event) => setField("name", event.target.value)}
                  placeholder="Your full name"
                  maxLength={100}
                />
                {errors.name ? <p className="text-sm text-destructive">{errors.name}</p> : null}
              </div>

              <div className="space-y-2">
                <Label htmlFor="contact-query-email">Email*</Label>
                <Input
                  id="contact-query-email"
                  type="email"
                  value={form.email}
                  onChange={(event) => setField("email", event.target.value)}
                  placeholder="you@example.com"
                  maxLength={255}
                />
                {errors.email ? <p className="text-sm text-destructive">{errors.email}</p> : null}
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="contact-query-phone">Phone number*</Label>
                <Input
                  id="contact-query-phone"
                  value={form.phoneNumber}
                  onChange={(event) => setField("phoneNumber", event.target.value)}
                  placeholder="+91 98765 43210"
                  maxLength={20}
                />
                {errors.phoneNumber ? <p className="text-sm text-destructive">{errors.phoneNumber}</p> : null}
              </div>

              <div className="space-y-2">
                <Label htmlFor="contact-query-city">City*</Label>
                <Input
                  id="contact-query-city"
                  value={form.city}
                  onChange={(event) => setField("city", event.target.value)}
                  placeholder="Kolkata"
                  maxLength={80}
                />
                {errors.city ? <p className="text-sm text-destructive">{errors.city}</p> : null}
              </div>

              <div className="space-y-2">
                <Label htmlFor="contact-query-business">Business Name*</Label>
                <Input
                  id="contact-query-business"
                  value={form.businessName}
                  onChange={(event) => setField("businessName", event.target.value)}
                  placeholder="Business name"
                  maxLength={120}
                />
                {errors.businessName ? <p className="text-sm text-destructive">{errors.businessName}</p> : null}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="contact-query-message">Message</Label>
              <Textarea
                id="contact-query-message"
                value={form.message}
                onChange={(event) => setField("message", event.target.value)}
                placeholder="Tell us what you want to know"
                maxLength={1000}
                className="min-h-[120px] resize-none"
              />
              <div className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
                <span>{errors.message ?? "Optional details about your query"}</span>
                <span>{messageLength}/1000</span>
              </div>
            </div>

            <div className="flex justify-end">
              <Button type="submit" disabled={isSubmitting} className="min-w-36 gap-2 rounded-full px-8">
                {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                {isSubmitting ? "Submitting..." : "Submit"}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
};

export default ContactQueryFooterSection;
