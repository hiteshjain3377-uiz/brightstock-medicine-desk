import LoyaltyCardShowcase from "@/components/LoyaltyCardShowcase";
import WhatsAppBillShowcase from "@/components/WhatsAppBillShowcase";
import MembershipShowcase from "@/components/MembershipShowcase";

const AddOnsFeatures = () => {
  return (
    <section className="py-12 md:py-20 bg-background">
      <div className="mx-auto px-4 md:px-8 lg:px-12 max-w-7xl">
        <div className="text-center mb-8 md:mb-12">
          <span className="inline-flex items-center rounded-full border border-destructive/30 bg-destructive/10 px-4 py-1.5 text-[11px] font-bold uppercase tracking-widest text-destructive shadow-sm mb-4">
            Add-Ons
          </span>
          <h2 className="text-3xl md:text-5xl font-extrabold mb-3 text-foreground leading-tight">
            Add-Ons Features
          </h2>
          <p className="text-muted-foreground max-w-xl mx-auto text-sm md:text-base">
            Power up your menu with premium add-ons — Loyalty, WhatsApp Billing, and Memberships.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 lg:gap-6 items-stretch">
          <div className="rounded-2xl border border-border overflow-hidden bg-card">
            <LoyaltyCardShowcase />
          </div>
          <div className="rounded-2xl border border-border overflow-hidden bg-card">
            <WhatsAppBillShowcase />
          </div>
          <div className="rounded-2xl border border-border overflow-hidden bg-card">
            <MembershipShowcase />
          </div>
        </div>
      </div>
    </section>
  );
};

export default AddOnsFeatures;
