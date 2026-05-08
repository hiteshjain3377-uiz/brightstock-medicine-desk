import LoyaltyCardShowcase from "@/components/LoyaltyCardShowcase";
import WhatsAppBillShowcase from "@/components/WhatsAppBillShowcase";
import MembershipShowcase from "@/components/MembershipShowcase";

const AddOnsFeatures = () => {
  return (
    <section className="py-10 md:py-16 bg-background w-full">
      <div className="w-full px-4 md:px-8">
        <div className="text-center mb-8 md:mb-10">
          <span className="inline-flex items-center rounded-full border border-destructive/30 bg-destructive/10 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-destructive mb-3">
            Add-Ons
          </span>
          <h2 className="text-2xl md:text-3xl font-bold mb-2 text-foreground leading-tight">
            Add-Ons Features
          </h2>
          <p className="text-muted-foreground max-w-xl mx-auto text-sm">
            Power up your menu with premium add-ons — Loyalty, WhatsApp Billing, and Memberships.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-0 items-center w-full overflow-visible">
          <div className="w-full flex items-center justify-center"><LoyaltyCardShowcase /></div>
          <div className="w-full flex items-center justify-center"><WhatsAppBillShowcase /></div>
          <div className="w-full flex items-center justify-center"><MembershipShowcase /></div>
        </div>
      </div>
    </section>
  );
};

export default AddOnsFeatures;
