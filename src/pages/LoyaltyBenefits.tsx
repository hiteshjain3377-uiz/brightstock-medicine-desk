import { useNavigate, useSearchParams } from "react-router-dom";
import { useState } from "react";
import {
  Award, TrendingUp, Users, Heart, Repeat, DollarSign, BarChart3,
  CheckCircle, ArrowLeft, Zap, ShieldCheck, Clock, Star, Sparkles,
  MessageSquare, Receipt, Send, Smartphone
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

const stats = [
  { value: "5×", label: "Cheaper to retain than acquire new customers", icon: DollarSign },
  { value: "67%", label: "More spent by repeat customers vs new ones", icon: TrendingUp },
  { value: "80%", label: "Of future revenue from 20% of existing customers", icon: BarChart3 },
  { value: "3×", label: "Higher conversion from loyalty program members", icon: Repeat },
];

const loyaltyBenefits = [
  {
    icon: Heart,
    title: "Build Unbreakable Customer Loyalty",
    description: "Customers who feel valued come back. Automatic discounts after X visits create a powerful emotional bond that keeps them choosing you over competitors — every single time.",
  },
  {
    icon: TrendingUp,
    title: "Increase Revenue by 25-95%",
    description: "Studies show increasing customer retention by just 5% boosts profits by 25-95%. Your regulars spend more, order more frequently, and bring friends.",
  },
  {
    icon: Zap,
    title: "100% Automatic — Zero Manual Work",
    description: "Once set up, the system tracks visits by phone number and applies discounts automatically at checkout. No coupons, no manual tracking, no extra staff effort.",
  },
  {
    icon: Users,
    title: "Turn Walk-ins into Regulars",
    description: "Give first-time visitors a reason to return. When they know a reward is waiting after their next few visits, they'll choose your café over the one next door.",
  },
  {
    icon: ShieldCheck,
    title: "Compete with Big Chains",
    description: "Starbucks, McDonald's — they all have loyalty programs. Now you can offer the same experience without the corporate budget. Level the playing field.",
  },
  {
    icon: Clock,
    title: "Set Up in Under 60 Seconds",
    description: "Just define your visit thresholds and discount percentages. That's it. The system handles everything else — tracking, calculating, and applying discounts.",
  },
];

const whatsappBenefits = [
  {
    icon: Receipt,
    title: "Professional Digital Bills",
    description: "Send branded, beautiful digital receipts to customers via WhatsApp with one tap. Your logo, order details, and a unique link to view the full bill online.",
  },
  {
    icon: Send,
    title: "Instant Delivery — One Tap",
    description: "No printing, no paper, no waste. After payment, tap 'Send to WhatsApp' and the bill reaches your customer's phone instantly. Fast, green, and modern.",
  },
  {
    icon: Smartphone,
    title: "Customers Love It",
    description: "92% of customers prefer digital receipts. They can access their bill anytime from WhatsApp — no more lost paper receipts or 'can you send it again?' requests.",
  },
  {
    icon: MessageSquare,
    title: "Stay Connected with Customers",
    description: "Every bill shared is a touchpoint. Customers see your brand in their chat, remember the experience, and are more likely to return and recommend you.",
  },
];

const howItWorks = [
  { step: "1", title: "Customer places an order", desc: "Their phone number is captured at checkout" },
  { step: "2", title: "System tracks visits", desc: "Every order with that number counts as a visit" },
  { step: "3", title: "Discount auto-applies", desc: "When they hit your threshold, the discount kicks in instantly" },
  { step: "4", title: "Customer feels rewarded", desc: "They see the savings and keep coming back for more" },
];

const LoyaltyBenefits = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const storeId = searchParams.get("store");
  const [enabling, setEnabling] = useState(false);

  const handleEnable = async () => {
    if (!storeId) {
      toast.error("Store not found");
      return;
    }
    setEnabling(true);
    const { error } = await supabase
      .from("stores")
      .update({ require_customer_details: true, whatsapp_bill_enabled: true } as any)
      .eq("id", storeId);
    setEnabling(false);
    if (error) {
      toast.error("Failed to enable feature");
    } else {
      toast.success("Loyalty Discounts & WhatsApp Billing enabled!");
      navigate("/admin/dashboard");
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Hero */}
      <div className="relative overflow-hidden">
        <div className="absolute inset-0" style={{ backgroundColor: '#001635' }} />
        <div className="relative max-w-5xl mx-auto px-4 py-12 sm:py-20 text-center">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate("/admin/dashboard")}
            className="absolute top-4 left-4 text-primary-foreground/70 hover:text-primary-foreground hover:bg-primary-foreground/10"
          >
            <ArrowLeft className="w-4 h-4 mr-1" /> Back to Dashboard
          </Button>

          <Badge className="mb-4 bg-primary text-primary-foreground border-primary text-sm px-4 py-1">
            <Sparkles className="w-3.5 h-3.5 mr-1.5" />
            Most Requested Feature Bundle
          </Badge>

          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight mb-4 text-primary-foreground">
            Stop Losing Customers.
            <br />
            <span className="text-primary">Start Rewarding Them.</span>
          </h1>

          <p className="text-lg sm:text-xl text-primary-foreground/70 max-w-2xl mx-auto mb-8">
            Loyalty discounts + WhatsApp billing — the ultimate combo to delight customers,
            drive repeat visits, and run a paperless café. All automatic. All free.
          </p>

          <Button
            size="lg"
            onClick={handleEnable}
            disabled={enabling || !storeId}
            className="text-lg px-8 py-6 rounded-xl shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/30 transition-all"
          >
            {enabling ? (
              <div className="w-5 h-5 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin mr-2" />
            ) : (
              <Zap className="w-5 h-5 mr-2" />
            )}
            Enable Loyalty + WhatsApp Billing — Free
          </Button>
          <p className="text-xs text-primary-foreground/60 mt-3">No extra charges. Included in your plan.</p>
        </div>
      </div>

      {/* Stats */}
      <div className="max-w-5xl mx-auto px-4 py-10">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {stats.map((stat) => (
            <Card key={stat.label} className="text-center border-primary/10 bg-primary/5">
              <CardContent className="pt-6 pb-4">
                <stat.icon className="w-6 h-6 mx-auto mb-2 text-primary" />
                <div className="text-2xl sm:text-3xl font-bold text-primary">{stat.value}</div>
                <p className="text-xs sm:text-sm text-muted-foreground mt-1">{stat.label}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* Loyalty Benefits */}
      <div className="max-w-5xl mx-auto px-4 py-10">
        <h2 className="text-2xl sm:text-3xl font-bold text-center mb-2">🎯 Loyalty Discounts — Why Your Café Needs This</h2>
        <p className="text-center text-muted-foreground mb-10">Every successful café has one thing in common — loyal customers who keep coming back.</p>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {loyaltyBenefits.map((b) => (
            <Card key={b.title} className="hover:border-primary/30 transition-colors">
              <CardContent className="pt-6">
                <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
                  <b.icon className="w-5 h-5 text-primary" />
                </div>
                <h3 className="font-semibold text-lg mb-2">{b.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{b.description}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* WhatsApp Benefits */}
      <div className="max-w-5xl mx-auto px-4 py-10">
        <h2 className="text-2xl sm:text-3xl font-bold text-center mb-2">📲 WhatsApp Bill Sharing — Go Paperless</h2>
        <p className="text-center text-muted-foreground mb-10">Ditch paper receipts. Send professional digital bills to your customers' WhatsApp in one tap.</p>
        <div className="grid sm:grid-cols-2 gap-6">
          {whatsappBenefits.map((b) => (
            <Card key={b.title} className="hover:border-primary/30 transition-colors">
              <CardContent className="pt-6">
                <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
                  <b.icon className="w-5 h-5 text-primary" />
                </div>
                <h3 className="font-semibold text-lg mb-2">{b.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{b.description}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* How It Works */}
      <div className="max-w-3xl mx-auto px-4 py-10">
        <h2 className="text-2xl sm:text-3xl font-bold text-center mb-10">How It Works</h2>
        <div className="space-y-6">
          {howItWorks.map((item, i) => (
            <div key={i} className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-bold shrink-0">
                {item.step}
              </div>
              <div>
                <h4 className="font-semibold">{item.title}</h4>
                <p className="text-sm text-muted-foreground">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Testimonial-style quote */}
      <div className="max-w-3xl mx-auto px-4 py-10">
        <Card className="bg-primary/5 border-primary/20">
          <CardContent className="pt-6 text-center">
            <Star className="w-8 h-8 text-yellow-500 mx-auto mb-3" />
            <blockquote className="text-lg italic text-foreground/90 mb-3">
              "Cafés that implement loyalty programs see an average of 35% increase in customer visit frequency within the first 3 months."
            </blockquote>
            <p className="text-sm text-muted-foreground">— Restaurant Industry Research</p>
          </CardContent>
        </Card>
      </div>

      {/* Final CTA */}
      <div className="max-w-3xl mx-auto px-4 py-12 text-center">
        <h2 className="text-2xl sm:text-3xl font-bold mb-3">Ready to Grow Your Business?</h2>
        <p className="text-muted-foreground mb-6">
          Your competitors are already rewarding their customers. Don't get left behind.
        </p>
        <Button
          size="lg"
          onClick={handleEnable}
          disabled={enabling || !storeId}
          className="text-lg px-8 py-6 rounded-xl shadow-lg shadow-primary/25"
        >
          {enabling ? (
            <div className="w-5 h-5 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin mr-2" />
          ) : (
            <CheckCircle className="w-5 h-5 mr-2" />
          )}
          Enable Both — It's Free
        </Button>
        <div className="flex items-center justify-center gap-4 mt-4 text-sm text-muted-foreground">
          <span className="flex items-center gap-1"><CheckCircle className="w-3.5 h-3.5 text-green-500" /> No extra cost</span>
          <span className="flex items-center gap-1"><CheckCircle className="w-3.5 h-3.5 text-green-500" /> Setup in 60s</span>
          <span className="flex items-center gap-1"><CheckCircle className="w-3.5 h-3.5 text-green-500" /> Fully automatic</span>
        </div>
      </div>
    </div>
  );
};

export default LoyaltyBenefits;
