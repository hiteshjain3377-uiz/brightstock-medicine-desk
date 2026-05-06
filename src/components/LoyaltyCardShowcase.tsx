import React, { useRef, useState } from "react";
import { motion, useMotionValue, useSpring, useTransform } from "motion/react";
import { Gift, Check, Play } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import menufyLogo from "@/assets/menufy-logo.png";
import bisionnLogoLight from "@/assets/bisionn-logo-white.png";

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

        <div className="flex justify-center">
          <div
            ref={cardRef}
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
            className="relative w-full max-w-2xl group"
            style={{ perspective: "1500px" }}
          >
            <motion.div
              style={{
                rotateX,
                rotateY,
                transformStyle: "preserve-3d",
              }}
              className="relative aspect-[5/3] w-full bg-destructive/5 rounded-xl shadow-[0_1px_3px_hsl(var(--foreground)/0.05),0_20px_40px_hsl(var(--foreground)/0.08)] overflow-hidden border border-destructive/10 p-6 sm:p-12 flex flex-col"
            >
              {/* Header */}
              <div className="flex justify-between items-start mb-6 sm:mb-10">
                <div className="space-y-2">
                  <img
                    src={menufyLogo}
                    alt="MENUfy logo"
                    className="h-8 sm:h-12 w-auto object-contain"
                  />
                  <div className="h-[3px] w-6 bg-destructive" />
                </div>
                <div className="text-right pt-2">
                  <span className="font-[900] text-[10px] sm:text-[14px] uppercase tracking-[0.3em] text-foreground">
                    Loyalty Card
                  </span>
                </div>
              </div>

              {/* Stamps Grid */}
              <div className="flex-1 flex items-center justify-center">
                <div className="grid grid-cols-5 gap-4 sm:gap-8">
                  {stamps.map((isStamped, i) => (
                    <div key={i} className="relative">
                      <div
                        className={`w-8 h-8 sm:w-16 sm:h-16 rounded-full border-[1.5px] transition-all duration-300 flex items-center justify-center
                          ${
                            isStamped
                              ? "bg-destructive border-destructive"
                              : i === STAMP_COUNT - 1
                              ? "bg-destructive/5 border-destructive/30"
                              : "bg-transparent border-foreground/10"
                          }`}
                      >
                        {!isStamped && i === STAMP_COUNT - 1 && (
                          <Gift
                            className="text-destructive/60 w-1/2 h-1/2"
                            strokeWidth={2}
                          />
                        )}
                        {isStamped && (
                          <motion.div
                            initial={{ scale: 0 }}
                            animate={{ scale: 1 }}
                            className="w-full h-full flex items-center justify-center text-destructive-foreground"
                          >
                            {i === STAMP_COUNT - 1 ? (
                              <Gift className="w-1/2 h-1/2" strokeWidth={2.5} />
                            ) : (
                              <div className="w-[15%] h-[15%] bg-destructive-foreground rounded-full opacity-40" />
                            )}
                          </motion.div>
                        )}
                      </div>

                      <div className="absolute -bottom-4 left-1/2 -translate-x-1/2 text-[6px] sm:text-[8px] font-bold text-foreground/20 uppercase tracking-widest">
                        {String(i + 1).padStart(2, "0")}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Footer */}
              <div className="mt-8 sm:mt-auto flex justify-between items-end pt-4 border-t border-foreground/[0.03]">
                <div className="flex items-center">
                  <img
                    src={bisionnLogo}
                    alt="BISIONN"
                    className="h-4 sm:h-6 object-contain"
                  />
                </div>

                <div className="flex items-baseline gap-4">
                  <div className="flex flex-col items-end">
                    <span className="text-[6px] sm:text-[8px] font-bold text-foreground/30 uppercase tracking-[0.2em] mb-1">
                      Pass No.
                    </span>
                    <span className="text-[8px] sm:text-[10px] font-black text-foreground/40 tabular-nums">
                      #0924-88
                    </span>
                  </div>
                  <div className="h-6 w-[1px] bg-foreground/10" />
                  <div className="flex flex-col items-end">
                    <span className="text-[6px] sm:text-[8px] font-bold text-destructive uppercase tracking-[0.2em] mb-1">
                      Offer
                    </span>
                    <span className="text-[8px] sm:text-[10px] font-black text-foreground/60 uppercase leading-none">
                      9 + 1 Free
                    </span>
                  </div>
                </div>
              </div>

              {/* Glow */}
              <div className="absolute -bottom-12 -right-12 w-48 h-48 bg-destructive/[0.02] rounded-full blur-3xl pointer-events-none" />
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default LoyaltyCardShowcase;
