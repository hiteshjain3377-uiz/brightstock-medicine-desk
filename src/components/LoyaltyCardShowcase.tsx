import React, { useRef, useState } from "react";
import { motion, useMotionValue, useSpring, useTransform } from "motion/react";
import { Gift, Check, Play } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import menufyLogo from "@/assets/menufy-logo.png";
import bisionnLogoLight from "@/assets/bisionn-logo-white.png";
import { AddonTermsDialog, LOYALTY_TERMS } from "@/components/AddonTermsDialog";

const STAMP_COUNT = 10;
const STAMPED_INDEXES = [0, 1, 2];

const LoyaltyCardShowcase = () => {
  const [showVideo, setShowVideo] = useState(false);
  const stamps = new Array(STAMP_COUNT)
    .fill(false)
    .map((_, i) => STAMPED_INDEXES.includes(i));

  const cardRef = useRef<HTMLDivElement>(null);

  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const mouseXSpring = useSpring(x);
  const mouseYSpring = useSpring(y);

  const rotateX = useTransform(mouseYSpring, [-0.5, 0.5], ["15deg", "-15deg"]);
  const rotateY = useTransform(mouseXSpring, [-0.5, 0.5], ["-10deg", "10deg"]);

  const handleMouseMove = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const mouseX = event.clientX - rect.left;
    const mouseY = event.clientY - rect.top;
    x.set(mouseX / rect.width - 0.5);
    y.set(mouseY / rect.height - 0.5);
  };

  const handleMouseLeave = () => {
    x.set(0);
    y.set(0);
  };

  return (
    <section className="py-12 md:py-20 bg-background">
      <div className="mx-auto px-4 md:px-8 lg:px-12 max-w-7xl">
        <div className="text-center mb-10 md:mb-14">
          <span className="inline-flex items-center rounded-full border border-destructive/30 bg-destructive/10 px-4 py-1.5 text-[11px] font-bold uppercase tracking-widest text-destructive shadow-sm mb-4">
            Loyalty
          </span>
          <h2 className="text-3xl md:text-5xl font-extrabold mb-3 text-foreground leading-tight">
            Reward Every Visit, Build Lifelong Customers
          </h2>
          <p className="text-muted-foreground max-w-lg mx-auto text-sm md:text-base">
            Turn one-time guests into regulars with a beautiful digital stamp card built into your menu.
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
          <AddonTermsDialog title={LOYALTY_TERMS.title} sections={LOYALTY_TERMS.sections} />

        </div>

        <Dialog open={showVideo} onOpenChange={setShowVideo}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Loyalty Card — Demo</DialogTitle>
            </DialogHeader>
            {showVideo && (
              <video
                src="/videos/loyalty-card.mp4"
                controls
                autoPlay
                playsInline
                className="w-full rounded-lg bg-black"
              />
            )}
          </DialogContent>
        </Dialog>

        <div className="flex justify-center" style={{ perspective: "1000px" }}>
          <motion.div
            ref={cardRef}
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
            style={{ rotateX, rotateY, transformStyle: "preserve-3d" }}
            className="group relative w-full max-w-2xl aspect-[1.5/1] sm:aspect-[1.6/1] rounded-3xl px-4 sm:px-10 py-4 sm:py-8 shadow-2xl overflow-hidden border border-white/10 cursor-pointer bg-[#c12534]"
          >
            {/* Background gradient */}
            <div className="absolute inset-0 bg-gradient-to-br from-[#c12534] via-[#e03548] to-[#9a1d2a] z-0" />
            <div className="absolute inset-0 opacity-10 mix-blend-overlay pointer-events-none z-10 bg-black/20" />

            {/* Content */}
            <div className="relative z-30 h-full flex flex-col justify-between text-white" style={{ transform: "translateZ(50px)" }}>
              {/* Header */}
              <div className="flex justify-between items-start">
                <div className="space-y-0.5 sm:space-y-1">
                  <img
                    src={menufyLogo}
                    alt="SALEzy"
                    className="h-6 sm:h-10 w-auto object-contain brightness-0 invert opacity-90"
                  />
                  <p className="text-sm sm:text-lg font-bold tracking-tight text-white/90">Loyalty Card</p>
                </div>
                <div className="flex flex-col items-end">
                  <p className="text-[9px] sm:text-[10px] font-bold uppercase tracking-[0.25em] text-white/40">Validated</p>
                  <p className="text-[10px] sm:text-xs font-mono font-bold tracking-widest text-white/60">#0924-88</p>
                </div>
              </div>

              {/* Stamps */}
              <div className="flex-1 flex items-center justify-center py-1.5 sm:py-4">
                <div className="grid grid-cols-5 gap-2 sm:gap-5 w-full max-w-[260px] sm:max-w-md mx-auto">
                  {stamps.map((isStamped, i) => {
                    const isReward = i === STAMP_COUNT - 1;
                    return (
                      <div
                        key={i}
                        className={`aspect-square rounded-full border-2 flex items-center justify-center transition-all duration-300 ${
                          isStamped
                            ? "bg-white/20 border-white/40 shadow-inner"
                            : "bg-white/5 border-white/20"
                        }`}
                      >
                        {isStamped ? (
                          <Check className="w-1/2 h-1/2 text-white" strokeWidth={2.5} />
                        ) : isReward ? (
                          <Gift className="w-1/2 h-1/2 text-white/60 group-hover:text-amber-400 group-hover:scale-110 transition-all" strokeWidth={2} />
                        ) : (
                          <div className="w-1.5 h-1.5 rounded-full bg-white/10" />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Footer */}
              <div className="flex justify-between items-end gap-2">
                <div className="space-y-0.5 sm:space-y-1 min-w-0">
                  <p className="text-[8px] sm:text-[10px] font-bold uppercase tracking-[0.1em] text-white/40">Card Holder</p>
                  <p className="text-[11px] sm:text-sm font-bold tracking-wide uppercase text-white/80 truncate">Valued Guest</p>
                </div>
                <div className="flex gap-1.5 sm:gap-3 items-center shrink-0">
                  <img src={bisionnLogoLight} alt="BISIONN" className="h-3.5 sm:h-5 w-auto object-contain opacity-50" />
                  <div className="h-3.5 sm:h-5 w-[1px] bg-white/10" />
                  <div className="text-[8px] sm:text-[10px] font-bold text-white/40 uppercase tracking-[0.15em] whitespace-nowrap">9 + 1 FREE</div>
                </div>
              </div>
            </div>

            {/* Decorative glow */}
            <div className="absolute -right-4 -bottom-4 w-32 h-32 bg-white/5 rounded-full blur-2xl z-20 pointer-events-none" />
          </motion.div>
        </div>
      </div>
    </section>
  );
};

export default LoyaltyCardShowcase;
