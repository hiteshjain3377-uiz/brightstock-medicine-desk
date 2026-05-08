import React, { useRef, useState } from "react";
import { motion, useMotionValue, useSpring, useTransform } from "motion/react";
import { ShieldCheck, Sparkles, Trophy, Play, Crown, Gift, Calendar, Percent } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import menufyLogo from "@/assets/menufy-logo.png";
import bisionnLogoLight from "@/assets/bisionn-logo-white.png";

type Tier = "bronze" | "silver" | "gold";

const tierConfigs: Record<Tier, {
  title: string;
  gradient: string;
  base: string;
  border: string;
  accent: string;
  icon: typeof ShieldCheck;
}> = {
  bronze: {
    title: "Bronze Member",
    base: "bg-[#8b4513]",
    gradient: "from-[#8b4513] via-[#cd7f32] to-[#8b4513]",
    border: "border-[#a0522d]/30",
    accent: "text-[#ffd700]",
    icon: ShieldCheck,
  },
  silver: {
    title: "Silver Member",
    base: "bg-[#707070]",
    gradient: "from-[#707070] via-[#c0c0c0] to-[#707070]",
    border: "border-[#808080]/30",
    accent: "text-[#e8e8e8]",
    icon: Sparkles,
  },
  gold: {
    title: "Gold Member",
    base: "bg-[#b8860b]",
    gradient: "from-[#b8860b] via-[#ffd700] to-[#b8860b]",
    border: "border-[#daa520]/30",
    accent: "text-[#fff8dc]",
    icon: Trophy,
  },
};

interface CardProps {
  tier: Tier;
  name: string;
  cardNumber: string;
  memberSince: string;
}

function MembershipCard({ tier, name, cardNumber, memberSince }: CardProps) {
  const config = tierConfigs[tier];
  const Icon = config.icon;
  const cardRef = useRef<HTMLDivElement>(null);

  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const rotateX = useSpring(useTransform(y, [-0.5, 0.5], [15, -15]), { stiffness: 150, damping: 20 });
  const rotateY = useSpring(useTransform(x, [-0.5, 0.5], [-15, 15]), { stiffness: 150, damping: 20 });
  const shineX = useTransform(x, [-0.5, 0.5], ["0%", "100%"]);
  const shineY = useTransform(y, [-0.5, 0.5], ["0%", "100%"]);
  const shineBg = useTransform(
    [shineX, shineY],
    ([sx, sy]) => `radial-gradient(circle at ${sx} ${sy}, rgba(255,255,255,0.4) 0%, transparent 60%)`
  );

  function handleMouseMove(e: React.MouseEvent<HTMLDivElement>) {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    x.set((e.clientX - rect.left) / rect.width - 0.5);
    y.set((e.clientY - rect.top) / rect.height - 0.5);
  }
  function handleMouseLeave() {
    x.set(0);
    y.set(0);
  }

  return (
    <motion.div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{ rotateX, rotateY, transformStyle: "preserve-3d" }}
      className={`relative w-[280px] h-[175px] sm:w-[340px] sm:h-[210px] rounded-2xl p-5 sm:p-6 shadow-2xl overflow-hidden border ${config.border} cursor-pointer group ${config.base}`}
    >
      <div className={`absolute inset-0 bg-gradient-to-br ${config.gradient} z-0`} />
      <div className="absolute inset-0 opacity-10 mix-blend-overlay pointer-events-none z-10 bg-black/30" />
      <motion.div
        className="absolute inset-0 z-20 pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-300"
        style={{ background: shineBg }}
      />

      <div className="relative z-30 h-full flex flex-col justify-between text-white" style={{ transform: "translateZ(50px)" }}>
        <div className="flex justify-between items-start">
          <div className="space-y-1">
            <img src={menufyLogo} alt="MENUfy" className="h-6 sm:h-8 w-auto object-contain brightness-0 invert opacity-90" />
            <p className="text-base sm:text-xl font-bold tracking-tight">{config.title}</p>
          </div>
          <Icon className={`w-8 h-8 sm:w-10 sm:h-10 ${config.accent} drop-shadow-lg opacity-90`} />
        </div>

        <div className="flex flex-col gap-3">
          <div className="flex justify-between items-end">
            <div className="space-y-0.5">
              <p className="text-[8px] sm:text-[9px] font-bold uppercase tracking-[0.1em] opacity-70">Member Name</p>
              <p className="text-xs sm:text-sm font-bold tracking-wide uppercase">{name}</p>
            </div>
            <div className="text-right space-y-0.5">
              <p className="text-[8px] sm:text-[9px] font-bold uppercase tracking-[0.1em] opacity-70">Valid Since</p>
              <p className="text-xs sm:text-sm font-bold">{memberSince}</p>
            </div>
          </div>
          <div className="pt-2 border-t border-white/20 flex justify-between items-center">
            <div className="flex flex-col">
              <p className="text-[7px] sm:text-[8px] font-bold uppercase tracking-[0.1em] opacity-60">Member ID</p>
              <p className="text-[10px] sm:text-xs font-mono font-bold tracking-widest">{cardNumber}</p>
            </div>
            <div className="flex gap-2 items-center">
              <img src={bisionnLogoLight} alt="Bisionn" className="h-3.5 sm:h-5 w-auto object-contain opacity-70" />
              <div className="h-5 w-[1px] bg-white/20" />
              <div className="flex gap-[2px] items-center bg-white/95 p-1 sm:p-1.5 rounded-sm">
                {[2, 4, 1, 3, 2, 5, 2, 1, 4, 2, 3].map((h, i) => (
                  <div key={i} className="w-[1.5px] bg-black" style={{ height: `${h * 3 + 6}px` }} />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="absolute -right-4 -bottom-4 w-24 h-24 bg-white/5 rounded-full blur-2xl z-20 pointer-events-none" />
    </motion.div>
  );
}

const features = [
  { icon: Percent, title: "Special Member Discounts", desc: "Tier-based percentage off on every order, automatically applied at checkout." },
  { icon: Gift, title: "Birthday Rewards", desc: "Surprise your members with a special birthday discount that runs on autopilot." },
  { icon: Crown, title: "Bronze, Silver & Gold Tiers", desc: "Three flexible paid tiers — set your own price, validity and benefits." },
  { icon: Calendar, title: "Time-bound Memberships", desc: "Sell monthly, quarterly or yearly plans with automatic expiry tracking." },
];

const MembershipShowcase = () => {
  const [showVideo, setShowVideo] = useState(false);

  return (
    <section className="py-12 md:py-20 bg-background">
      <div className="mx-auto px-4 md:px-8 lg:px-12 max-w-7xl">
        <div className="text-center mb-10 md:mb-14">
          <span className="inline-flex items-center rounded-full border border-destructive/30 bg-destructive/10 px-4 py-1.5 text-[11px] font-bold uppercase tracking-widest text-destructive shadow-sm mb-4">
            Membership
          </span>
          <h2 className="text-3xl md:text-5xl font-extrabold mb-3 text-foreground leading-tight">
            Premium Membership Cards That Drive Revenue
          </h2>
          <p className="text-muted-foreground max-w-xl mx-auto text-sm md:text-base">
            Launch paid Bronze, Silver and Gold memberships with exclusive perks, birthday rewards and recurring revenue — built right into your menu.
          </p>
          <button
            onClick={() => setShowVideo(true)}
            className="mt-5 inline-flex items-center gap-2 rounded-full border border-destructive/30 bg-destructive/10 hover:bg-destructive/20 transition-colors px-4 py-2 text-xs font-bold uppercase tracking-widest text-destructive"
          >
            <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-destructive text-white">
              <Play className="w-3 h-3 fill-white" />
            </span>
            Watch Demo
          </button>
        </div>

        <Dialog open={showVideo} onOpenChange={setShowVideo}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Membership Cards — Demo</DialogTitle>
            </DialogHeader>
            {showVideo && (
              <video src="/videos/membership-card.mp4" controls autoPlay playsInline className="w-full rounded-lg bg-black" />
            )}
          </DialogContent>
        </Dialog>

        <div className="perspective-1000 py-6 md:py-10 overflow-hidden">
          <div className="relative flex items-center justify-center min-h-[260px] sm:min-h-[340px]">
            <div className="relative flex -space-x-44 sm:-space-x-40 md:-space-x-44 group scale-[0.7] sm:scale-90 md:scale-100 transition-transform duration-500">
              <div className="relative z-10 transform -rotate-12 group-hover:rotate-[-8deg] transition-transform duration-500 hover:!z-50 hover:scale-110">
                <MembershipCard tier="bronze" name="ARJUN SHARMA" cardNumber="LM-8874-001" memberSince="2026" />
              </div>
              <div className="relative z-20 transform translate-y-4 group-hover:translate-y-0 transition-all duration-500 hover:!z-50 hover:scale-110">
                <MembershipCard tier="silver" name="ARJUN SHARMA" cardNumber="LM-1120-442" memberSince="2026" />
              </div>
              <div className="relative z-30 transform rotate-12 group-hover:rotate-[8deg] transition-transform duration-500 hover:!z-50 hover:scale-110">
                <MembershipCard tier="gold" name="ARJUN SHARMA" cardNumber="LM-9902-990" memberSince="2026" />
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-10">
          {features.map((f) => {
            const Icon = f.icon;
            return (
              <div key={f.title} className="rounded-xl border border-border bg-card p-5 hover:border-destructive/40 transition-colors">
                <div className="w-10 h-10 rounded-lg bg-destructive/10 text-destructive flex items-center justify-center mb-3">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="font-bold text-foreground mb-1 text-sm">{f.title}</h3>
                <p className="text-xs text-muted-foreground leading-relaxed">{f.desc}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default MembershipShowcase;
