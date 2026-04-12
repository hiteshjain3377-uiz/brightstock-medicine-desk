import multiStoreImg from "@/assets/features/multi-store.png";
import analyticsImg from "@/assets/features/analytics.png";
import chatbotImg from "@/assets/features/chatbot.png";
import promotionsImg from "@/assets/features/promotions.png";
import posBillingImg from "@/assets/features/pos-billing.png";
import qrMenuImg from "@/assets/features/qr-menu.png";

export const FeaturesGrid = () => {
  return (
    <section className="py-16 md:py-24">
      <div className="container mx-auto px-4">
        <div className="mb-12 text-center">
          <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl md:text-5xl">
            Everything You Need to Run Your Café
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-muted-foreground">
            From digital menus to employee management — MENUfy handles it all so
            you can focus on what matters most.
          </p>
        </div>

        {/* Bento Grid */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 max-w-6xl mx-auto">
          {/* Row 1 */}
          {/* Multi-Store Management - spans 4 cols */}
          <div className="md:col-span-4 rounded-2xl bg-[hsl(0,60%,95%)] dark:bg-primary/10 p-6 flex flex-col justify-between min-h-[320px] overflow-hidden">
            <div>
              <h3 className="text-xl font-bold text-primary leading-tight">
                Multi-Store<br />Management
              </h3>
            </div>
            <img
              src={multiStoreImg}
              alt="Multi-Store Management"
              className="w-full h-auto mt-4 object-contain"
              loading="lazy"
              width={800}
              height={600}
            />
            <p className="text-xs text-muted-foreground mt-3 leading-relaxed">
              Link and manage multiple store locations from a single dashboard. Switch between stores instantly.
            </p>
          </div>

          {/* Analytics & Reports - spans 4 cols */}
          <div className="md:col-span-4 rounded-2xl bg-card border border-border p-6 flex flex-col justify-between min-h-[320px] overflow-hidden">
            <div>
              <h3 className="text-xl font-bold text-foreground">
                Analytics & Reports
              </h3>
              <p className="text-xs text-muted-foreground mt-2 leading-relaxed">
                Monitor revenue, top-selling items, peak hours, and cash reports in real time to quickly understand performance and make smarter decisions.
              </p>
            </div>
            <img
              src={analyticsImg}
              alt="Analytics & Reports"
              className="w-full h-auto mt-4 object-contain"
              loading="lazy"
              width={800}
              height={600}
            />
          </div>

          {/* Analytics illustration - spans 4 cols (decorative pink) */}
          <div className="md:col-span-4 rounded-2xl bg-[hsl(0,60%,95%)] dark:bg-primary/10 p-6 flex items-center justify-center min-h-[320px] overflow-hidden">
            <img
              src={analyticsImg}
              alt="Analytics illustration"
              className="w-full h-auto object-contain max-h-[260px]"
              loading="lazy"
              width={800}
              height={600}
            />
          </div>

          {/* Row 2 */}
          {/* Empty spacer on large screens */}
          <div className="hidden md:block md:col-span-4" />

          {/* Chatbot Support - spans 4 cols */}
          <div className="md:col-span-4 rounded-2xl bg-muted p-6 flex flex-col min-h-[280px] overflow-hidden">
            <div className="flex items-start gap-4">
              <img
                src={chatbotImg}
                alt="Chatbot Support"
                className="w-28 h-28 object-contain flex-shrink-0"
                loading="lazy"
                width={600}
                height={600}
              />
              <div>
                <h3 className="text-lg font-bold text-foreground">
                  Chatbot Support
                </h3>
                <p className="text-xs text-muted-foreground mt-2 leading-relaxed">
                  Deliver quick replies to customer queries, support orders, and provide 24/7 assistance to improve experience and ease staff workload.
                </p>
              </div>
            </div>
          </div>

          {/* Promotions & Promo Codes - spans 4 cols */}
          <div className="md:col-span-4 rounded-2xl bg-muted p-6 flex flex-col min-h-[280px] overflow-hidden">
            <div className="flex items-start gap-4">
              <div>
                <h3 className="text-lg font-bold text-primary italic">
                  Promotions &<br />Promo Codes
                </h3>
                <p className="text-xs text-muted-foreground mt-2 leading-relaxed">
                  Create time-limited promotions, discount milestones, and promo codes to drive repeat customers and boost revenue.
                </p>
              </div>
              <img
                src={promotionsImg}
                alt="Promotions & Promo Codes"
                className="w-28 h-28 object-contain flex-shrink-0"
                loading="lazy"
                width={600}
                height={600}
              />
            </div>
          </div>

          {/* Row 3 */}
          {/* POS Billing - spans 8 cols, dark bg */}
          <div className="md:col-span-8 rounded-2xl bg-[hsl(230,40%,15%)] dark:bg-[hsl(230,40%,12%)] p-6 md:p-8 flex flex-col md:flex-row items-center gap-6 min-h-[280px] overflow-hidden">
            <img
              src={posBillingImg}
              alt="POS Billing"
              className="w-40 md:w-52 h-auto object-contain flex-shrink-0"
              loading="lazy"
              width={800}
              height={600}
            />
            <div>
              <h3 className="text-2xl md:text-3xl font-bold text-white">
                POS Billing
              </h3>
              <p className="text-sm text-white/70 mt-3 leading-relaxed">
                Smart built-in POS billing for dine-in, takeaway, and delivery — handling taxes, discounts, and charges smoothly for fast, accurate transactions.
              </p>
            </div>
          </div>

          {/* QR Code Digital Menu - spans 4 cols, red bg */}
          <div className="md:col-span-4 rounded-2xl bg-primary p-6 flex flex-col justify-between min-h-[280px] overflow-hidden">
            <div>
              <h3 className="text-xl font-bold text-primary-foreground leading-tight">
                QR Code Digital<br />Menu
              </h3>
              <p className="text-xs text-primary-foreground/80 mt-2 leading-relaxed">
                Create unique QR codes for every table so customers can instantly scan and view your full menu on their phones — no app required.
              </p>
            </div>
            <img
              src={qrMenuImg}
              alt="QR Code Digital Menu"
              className="w-full h-auto mt-3 object-contain max-h-[160px]"
              loading="lazy"
              width={600}
              height={600}
            />
          </div>
        </div>
      </div>
    </section>
  );
};
